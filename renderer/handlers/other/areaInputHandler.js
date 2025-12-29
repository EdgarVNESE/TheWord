(function() {
  function setupAreaInput(input) {
    const container = input.closest('.area-input-container');
    if (!container) return;
    const dropdown = container.querySelector('.area-suggestions-dropdown');
    if (!dropdown) return;
    let selectedIndex = -1;
    let programmaticChange = false;
    
    const ph = input.getAttribute('data-ph');
    const match = ph ? ph.match(/^SV(\d*)$/) : null;
    const suffix = match ? match[1] : '';
    
    loadValueFromSession(input);
   
    input.addEventListener('change', (e) => {
      if (!e.isTrusted) {
        programmaticChange = true;
        setTimeout(() => {
          programmaticChange = false;
        }, 500);
      }
    });
   
    input.addEventListener('focus', () => {
      if (programmaticChange) {
        return;
      }
      const suggestions = getAreaSuggestions(suffix);
      renderSuggestions(dropdown, suggestions, input);
      dropdown.style.display = 'block';
      selectedIndex = -1;
    });
    
    input.addEventListener('click', (e) => {
      e.stopPropagation();
      programmaticChange = false;
      const suggestions = getAreaSuggestions(suffix);
      renderSuggestions(dropdown, suggestions, input);
      dropdown.style.display = 'block';
      selectedIndex = -1;
    });
    
    document.addEventListener('click', (e) => {
      if (!container.contains(e.target)) {
        dropdown.style.display = 'none';
        selectedIndex = -1;
      }
    });
    
    input.addEventListener('input', (e) => {
      if (!e.isTrusted) return;
      
      const value = e.target.value.trim();
      if (value) {
        const suggestions = getAreaSuggestions(suffix);
        const filtered = suggestions.filter(s => s.value.includes(value));
        renderSuggestions(dropdown, filtered, input);
        dropdown.style.display = 'block';
        selectedIndex = -1;
      }
    });
    
    input.addEventListener('keydown', (e) => {
      if (dropdown.style.display !== 'block') return;
      
      const items = dropdown.querySelectorAll('.area-suggestion-item');
      if (items.length === 0) return;
      
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        selectedIndex = (selectedIndex + 1) % items.length;
        updateSelection(items, selectedIndex);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        selectedIndex = selectedIndex <= 0 ? items.length - 1 : selectedIndex - 1;
        updateSelection(items, selectedIndex);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < items.length) {
          const value = items[selectedIndex].getAttribute('data-value');
          if (value) {
            input.value = value;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
            dropdown.style.display = 'none';
            selectedIndex = -1;
          }
        }
      } else if (e.key === 'Escape') {
        dropdown.style.display = 'none';
        selectedIndex = -1;
      }
    });
    
    function updateSelection(items, index) {
      items.forEach((item, i) => {
        if (i === index) {
          item.classList.add('selected');
          item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } else {
          item.classList.remove('selected');
        }
      });
    }
  }
  
  function loadValueFromSession(input) {
    return;
  }
  
  function getAreaSuggestions(suffix = '') {
    const suggestions = [];
    const seenAreas = new Set();
    const loaiDatFKey = suffix ? `Loai_Dat_F${suffix}` : 'Loai_Dat_F';
    const loaiDatDKey = suffix ? `Loai_Dat_D${suffix}` : 'Loai_Dat_D';
    const loaiDatFInput = document.querySelector(`[data-ph="${loaiDatFKey}"]`);
    const loaiDatDInput = document.querySelector(`[data-ph="${loaiDatDKey}"]`);
    
    if (loaiDatFInput && loaiDatFInput.value) {
      const entries = loaiDatFInput.value.split(';').map(e => e.trim()).filter(Boolean);
      entries.forEach(entry => {
        const match = entry.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/i);
        if (match) {
          const area = match[2];
          if (!seenAreas.has(area)) {
            seenAreas.add(area);
            suggestions.push({ value: area });
          }
        }
      });
    }
    
    if (loaiDatDInput && loaiDatDInput.value) {
      const entries = loaiDatDInput.value.split(';').map(e => e.trim()).filter(Boolean);
      entries.forEach(entry => {
        const match = entry.match(/^([A-Z]+)\|[^|]*\|(\d+(?:\.\d+)?)/i);
        if (match) {
          const area = match[2];
          if (!seenAreas.has(area)) {
            seenAreas.add(area);
            suggestions.push({ value: area });
          }
        }
      });
    }
    
    if (suggestions.length === 0) {
      const formData = collectFormFieldData();
      const sessionData = getSessionDataForCurrentGroup(formData, suffix);
      
      if (sessionData[loaiDatFKey]) {
        const entries = sessionData[loaiDatFKey].split(';').map(e => e.trim()).filter(Boolean);
        entries.forEach(entry => {
          const match = entry.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/i);
          if (match) {
            const area = match[2];
            if (!seenAreas.has(area)) {
              seenAreas.add(area);
              suggestions.push({ value: area });
            }
          }
        });
      }
      
      if (sessionData[loaiDatDKey]) {
        const entries = sessionData[loaiDatDKey].split(';').map(e => e.trim()).filter(Boolean);
        entries.forEach(entry => {
          const match = entry.match(/^([A-Z]+)\|[^|]*\|(\d+(?:\.\d+)?)/i);
          if (match) {
            const area = match[2];
            if (!seenAreas.has(area)) {
              seenAreas.add(area);
              suggestions.push({ value: area });
            }
          }
        });
      }
    }
    
    suggestions.sort((a, b) => parseFloat(a.value) - parseFloat(b.value));
    
    return suggestions;
  }
  
  function getSessionDataForCurrentGroup(formData, suffix) {
    const qshKey = suffix ? `QSH${suffix}` : 'QSH';
    const tdsKey = suffix ? `TDS${suffix}` : 'TDS';
    const tbdKey = suffix ? `TBD${suffix}` : 'TBD';
  
    const qshValue = formData[qshKey];
    const tdsValue = formData[tdsKey];
    const tbdValue = formData[tbdKey];
    
    if (!qshValue && !tdsValue && !tbdValue) {
      return {};
    }
    
    if (window.profileManager) {
      const selectedProfile = window.profileManager.getSelectedProfile();
      if (selectedProfile && typeof selectedProfile === 'object') {
        for (const groupKey of Object.keys(selectedProfile)) {
          const groupData = selectedProfile[groupKey];
          if (!groupData || typeof groupData !== 'object') continue;
          let actualData = groupData;
          if (groupData.fromProfile && groupData.sourceGroup) {
            const sourceProfile = groupData.fromProfile;
            const sourceGroup = groupData.sourceGroup;
            
            if (sourceProfile === window.profileManager.getSelectedProfileId()) {
              actualData = selectedProfile[sourceGroup];
            } else {
              const profileData = window.profileManager.getProfileData(sourceProfile);
              actualData = profileData?.[sourceGroup];
            }
            
            if (!actualData) continue;
          }
          
          let matches = 0;
          
          if (qshValue && actualData[qshKey] === qshValue) matches++;
          if (tdsValue && actualData[tdsKey] === tdsValue) matches++;
          if (tbdValue && actualData[tbdKey] === tbdValue) matches++;
          if (matches >= 2) {
            return actualData;
          }
        }
      }
    }
    
    return {};
  }
  
  function collectFormFieldData() {
    const data = {};
    document.querySelectorAll('[data-ph]').forEach(field => {
      const ph = field.getAttribute('data-ph');
      const value = field.value;
      if (ph && value) {
        data[ph] = value;
      }
    });
    return data;
  }
  
  function renderSuggestions(dropdown, suggestions, input) {
    if (suggestions.length === 0) {
      dropdown.innerHTML = `
        <div class="area-suggestion-item" style="text-align: center; color: #64748b; cursor: default;">
          Không có dữ liệu
        </div>
      `;
      return;
    }
    
    dropdown.innerHTML = suggestions.map(suggestion => `
      <div class="area-suggestion-item" data-value="${suggestion.value}">
        <div class="area-suggestion-value">${suggestion.value} m²</div>
      </div>
    `).join('');
    
    dropdown.querySelectorAll('.area-suggestion-item').forEach(item => {
      item.addEventListener('click', () => {
        const value = item.getAttribute('data-value');
        if (value) {
          input.value = value;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
          dropdown.style.display = 'none';
        }
      });
    });
  }
  
  function initAreaInputs() {
    const areaInputs = document.querySelectorAll('[data-type="area-input"]');
    areaInputs.forEach(input => {
      setupAreaInput(input);
    });
  }
  

  function refreshAreaInputSuggestions() {
    document.querySelectorAll('[data-type="area-input"]').forEach(input => {
      const container = input.closest('.area-input-container');
      if (!container) return;
      
      const dropdown = container.querySelector('.area-suggestions-dropdown');
      if (!dropdown) return;
      
      const ph = input.getAttribute('data-ph');
      const match = ph ? ph.match(/^SV(\d*)$/) : null;
      const suffix = match ? match[1] : '';
      
      const suggestions = getAreaSuggestions(suffix);
      renderSuggestions(dropdown, suggestions, input);
      
      if (dropdown.style.display === 'block') {
        dropdown.style.display = 'block';
      }
    });
  }
  
  if (typeof window !== 'undefined') {
    window.setupAreaInput = setupAreaInput;
    window.initAreaInputs = initAreaInputs;
    window.refreshAreaInputSuggestions = refreshAreaInputSuggestions;
    window.addEventListener('form-rendered', () => {
      initAreaInputs();
    });
    window.addEventListener('subgroup-added', () => {
      initAreaInputs();
    });
    
    window.addEventListener('data-filled', refreshAreaInputSuggestions);
    
    document.addEventListener('input', (e) => {
      const target = e.target;
      if (target && target.hasAttribute && target.hasAttribute('data-ph')) {
        const ph = target.getAttribute('data-ph');
        if (ph && (ph.includes('Loai_Dat_F') || ph.includes('Loai_Dat_D') || ph.match(/^Loai_Dat\d*$/))) {
          setTimeout(refreshAreaInputSuggestions, 100);
        }
      }
    });
  }
  
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAreaInputs);
  } else {
    initAreaInputs();
  }
  
  if (typeof window !== 'undefined' && typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver((mutations) => {
      let hasNewAreaInputs = false;
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            if (node.getAttribute && node.getAttribute('data-type') === 'area-input') {
              hasNewAreaInputs = true;
            }
            if (node.querySelectorAll) {
              const areaInputs = node.querySelectorAll('[data-type="area-input"]');
              if (areaInputs.length > 0) {
                hasNewAreaInputs = true;
              }
            }
          }
        });
      });
      
      if (hasNewAreaInputs) {
        setTimeout(initAreaInputs, 100);
      }
    });
    
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }
})();
