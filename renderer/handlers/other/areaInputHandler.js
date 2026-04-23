(function() {
  function setupAreaInput(input) {
    const container = input.closest('.area-input-container');
    if (!container) return;
    const dropdown = container.querySelector('.area-suggestions-dropdown');
    if (!dropdown) return;
    let programmaticChange = false;
    const ph = input.getAttribute('data-ph');
    const suffix = window.OtherHelpers.SuffixHelpers.extractNumericSuffix(ph);
    
    loadValueFromSession(input);
    
    input.addEventListener('change', (e) => {
      if (!e.isTrusted) {
        programmaticChange = true;
        setTimeout(() => {programmaticChange = false;}, 500);
      }
    });
   
    input.addEventListener('focus', () => {
      if (programmaticChange) {return;}
      const suggestions = getAreaSuggestions(suffix);
      renderSuggestions(dropdown, suggestions, input);
      dropdown.style.display = 'block';
    });
    
    input.addEventListener('click', (e) => {
      e.stopPropagation();
      programmaticChange = false;
      const suggestions = getAreaSuggestions(suffix);
      renderSuggestions(dropdown, suggestions, input);
      dropdown.style.display = 'block';
    });
    
    document.addEventListener('click', (e) => {
      if (!container.contains(e.target)) {
        dropdown.style.display = 'none';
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
      }
    });
    
    // Setup keyboard navigation for dropdown using helper
    window.OtherHelpers.DropdownNavigator.setup(input, dropdown, (value) => {
      input.value = value;
      window.OtherHelpers.EventHelpers.dispatchInputChange(input);
    }, '.area-suggestion-item');
  }
  
  function loadValueFromSession(input) {return;}
  
  function getAreaSuggestions(suffix = '') {
    const suggestions = [];
    const seenAreas = new Set();
    
    // Use helper to build placeholder keys
    const { loaiDatSKey, loaiDatDKey } = window.OtherHelpers.PlaceholderKeyHelpers.buildLandTypeKeys(suffix);
    const loaiDatSInput = document.querySelector(`[data-ph="${loaiDatSKey}"]`);
    const loaiDatDInput = document.querySelector(`[data-ph="${loaiDatDKey}"]`);
    
    if (loaiDatSInput && loaiDatSInput.value) {
      const entries = loaiDatSInput.value.split(';').map(e => e.trim()).filter(Boolean);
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
      if (sessionData[loaiDatSKey]) {
        const entries = sessionData[loaiDatSKey].split(';').map(e => e.trim()).filter(Boolean);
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
    // Use helper to build session keys
    const { qshKey, tdsKey, tbdKey } = window.OtherHelpers.PlaceholderKeyHelpers.buildSessionKeys(suffix);
    const qshValue = formData[qshKey];
    const tdsValue = formData[tdsKey];
    const tbdValue = formData[tbdKey];
    
    if (!qshValue && !tdsValue && !tbdValue) {return {};}
    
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
          if (matches >= 2) {return actualData;}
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
      if (ph && value) {data[ph] = value;}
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
          window.OtherHelpers.EventHelpers.dispatchInputChange(input);
          dropdown.style.display = 'none';
        }
      });
    });
  }
  
  function initAreaInputs() {
    const areaInputs = document.querySelectorAll('[data-type="area-input"]');
    areaInputs.forEach(input => {setupAreaInput(input);});
  }
  
  function refreshAreaInputSuggestions() {
    document.querySelectorAll('[data-type="area-input"]').forEach(input => {
      const container = input.closest('.area-input-container');
      if (!container) return;
      const dropdown = container.querySelector('.area-suggestions-dropdown');
      if (!dropdown) return;
      const ph = input.getAttribute('data-ph');
      const suffix = window.OtherHelpers.SuffixHelpers.extractNumericSuffix(ph);
      const suggestions = getAreaSuggestions(suffix);
      renderSuggestions(dropdown, suggestions, input);
      if (dropdown.style.display === 'block') {dropdown.style.display = 'block';}
    });
  }
  
  if (typeof window !== 'undefined') {
    window.setupAreaInput = setupAreaInput;
    window.initAreaInputs = initAreaInputs;
    window.refreshAreaInputSuggestions = refreshAreaInputSuggestions;
    window.addEventListener('form-rendered', () => {initAreaInputs();});
    window.addEventListener('subgroup-added', () => {initAreaInputs();});
    window.addEventListener('data-filled', refreshAreaInputSuggestions);
    document.addEventListener('input', (e) => {
      const target = e.target;
      if (target && target.hasAttribute && target.hasAttribute('data-ph')) {
        const ph = target.getAttribute('data-ph');
        if (ph && (ph.includes('MDSD_dat_S') || ph.includes('MDSD_dat_D') || ph.match(/^MDSD_dat\d*$/))) {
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
            if (node.getAttribute && node.getAttribute('data-type') === 'area-input') {hasNewAreaInputs = true;}
            if (node.querySelectorAll) {
              const areaInputs = node.querySelectorAll('[data-type="area-input"]');
              if (areaInputs.length > 0) {hasNewAreaInputs = true;}
            }
          }
        });
      });
      if (hasNewAreaInputs) {setTimeout(initAreaInputs, 100);}
    });
    observer.observe(document.body, {childList: true,subtree: true});
  }
})();
