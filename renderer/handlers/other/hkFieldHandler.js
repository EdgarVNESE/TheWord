/**
 * HK Field Handler
 * Xử lý field HK (Hiện trạng sử dụng đất) với cấu trúc: Mã loại đất - Diện tích - Thời hạn - Nguồn gốc
 */

function setupHKField() {
  console.log('[HK Field] Starting setup...');
  const hkContainers = document.querySelectorAll('.hk-field-container[data-ph="HK"], .hk-field-container[data-ph^="HK"]');
  console.log('[HK Field] Found containers:', hkContainers.length);
  
  hkContainers.forEach(container => {
    console.log('[HK Field] Processing container:', container);
    if (container.dataset.hkSetup === 'true') {
      console.log('[HK Field] Container already setup, skipping');
      return;
    }
    container.dataset.hkSetup = 'true';
    
    const ph = container.getAttribute('data-ph');
    const suffix = ph === 'HK' ? '' : ph.replace('HK', '');
    const containerId = container.id.replace('_container', '');
    
    console.log('[HK Field] Container ID:', containerId, 'PH:', ph, 'Suffix:', suffix);
    
    const hiddenInput = document.getElementById(containerId);
    const tagsWrapper = document.getElementById(`${containerId}_tags`);
    const typeInput = document.getElementById(`${containerId}_type`);
    const dropdown = document.getElementById(`${containerId}_dropdown`);
    const areaInput = document.getElementById(`${containerId}_area`);
    const thsdInput = document.getElementById(`${containerId}_thsd`);
    const ngInput = document.getElementById(`${containerId}_ng`);
    const addBtn = document.getElementById(`${containerId}_addBtn`);
    
    console.log('[HK Field] Elements found:', {
      hiddenInput: !!hiddenInput,
      tagsWrapper: !!tagsWrapper,
      typeInput: !!typeInput,
      dropdown: !!dropdown,
      areaInput: !!areaInput,
      thsdInput: !!thsdInput,
      ngInput: !!ngInput,
      addBtn: !!addBtn
    });
    
    const inputWrapper = document.getElementById(`${containerId}_input_wrapper`);
    const areaWrapper = document.getElementById(`${containerId}_area_wrapper`);
    const thsdWrapper = document.getElementById(`${containerId}_thsd_wrapper`);
    const ngWrapper = document.getElementById(`${containerId}_ng_wrapper`);
    
    if (!tagsWrapper || !typeInput || !areaInput || !thsdInput || !ngInput || !addBtn) {
      console.error('[HK Field] Missing required elements!');
      return;
    }
    
    const landTypes = window.landTypeMap || {};
    const landKeys = Object.keys(landTypes).sort();
    console.log('[HK Field] Land types loaded:', landKeys.length);
    
    // Hiển thị dropdown loại đất
    const showDropdown = () => {
      const query = typeInput.value.toUpperCase();
      const filtered = landKeys.filter(key => !query || key.includes(query));
      
      console.log('[HK Field] Showing dropdown, filtered:', filtered.length);
      
      dropdown.innerHTML = filtered.map(key => 
        `<div class="land-type-dropdown-item" data-code="${key}">${key} - ${landTypes[key]}</div>`
      ).join('');
      
      dropdown.style.display = filtered.length > 0 ? 'block' : 'none';
      
      dropdown.querySelectorAll('.land-type-dropdown-item').forEach(item => {
        item.addEventListener('click', () => {
          console.log('[HK Field] Dropdown item clicked:', item.dataset.code);
          typeInput.value = item.dataset.code;
          dropdown.style.display = 'none';
          areaWrapper.style.display = 'flex';
          inputWrapper.style.display = 'none';
          areaInput.focus();
        });
      });
    };
    
    typeInput.addEventListener('input', showDropdown);
    typeInput.addEventListener('focus', showDropdown);
    
    typeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && typeInput.value.trim()) {
        console.log('[HK Field] Type input Enter pressed');
        e.preventDefault();
        dropdown.style.display = 'none';
        areaWrapper.style.display = 'flex';
        inputWrapper.style.display = 'none';
        areaInput.focus();
      }
    });
    
    areaInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && areaInput.value.trim()) {
        console.log('[HK Field] Area input Enter pressed');
        e.preventDefault();
        thsdWrapper.style.display = 'flex';
        areaWrapper.style.display = 'none';
        thsdInput.focus();
      }
    });
    
    thsdInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        console.log('[HK Field] THSD input Enter pressed');
        e.preventDefault();
        ngWrapper.style.display = 'flex';
        thsdWrapper.style.display = 'none';
        ngInput.focus();
      }
    });
    
    ngInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        console.log('[HK Field] NG input Enter pressed');
        e.preventDefault();
        addTag();
      }
    });
    
    addBtn.addEventListener('click', () => {
      console.log('[HK Field] Add button clicked');
      addTag();
    });
    
    function addTag() {
      const code = typeInput.value.trim().toUpperCase();
      const area = areaInput.value.trim();
      const thsd = thsdInput.value.trim();
      const ng = ngInput.value.trim();
      
      console.log('[HK Field] Adding tag:', { code, area, thsd, ng });
      
      if (!code || !area) {
        console.warn('[HK Field] Missing code or area');
        if (window.showWarning) window.showWarning('Vui lòng nhập loại đất và diện tích');
        return;
      }
      
      const landName = landTypes[code] || code;
      const tag = document.createElement('span');
      tag.className = 'land-type-tag';
      tag.dataset.code = code;
      tag.dataset.area = area;
      tag.dataset.thsd = thsd;
      tag.dataset.ng = ng;
      
      let displayText = `${code} - ${area}m²`;
      if (thsd) displayText += ` - ${thsd}`;
      if (ng) displayText += ` - ${ng}`;
      
      console.log('[HK Field] Tag display text:', displayText);
      
      tag.innerHTML = `
        ${displayText}
        <button type="button" class="tag-remove-btn" title="Xóa">×</button>
      `;
      
      tag.querySelector('.tag-remove-btn').addEventListener('click', () => {
        console.log('[HK Field] Removing tag');
        tag.remove();
        updateHiddenValue();
      });
      
      tagsWrapper.appendChild(tag);
      updateHiddenValue();
      resetInputs();
    }
    
    function resetInputs() {
      console.log('[HK Field] Resetting inputs');
      typeInput.value = '';
      areaInput.value = '';
      thsdInput.value = '';
      ngInput.value = '';
      dropdown.style.display = 'none';
      inputWrapper.style.display = 'flex';
      areaWrapper.style.display = 'none';
      thsdWrapper.style.display = 'none';
      ngWrapper.style.display = 'none';
      addBtn.style.display = 'none';
      typeInput.focus();
    }
    
    function updateHiddenValue() {
      const tags = tagsWrapper.querySelectorAll('.land-type-tag');
      const entries = Array.from(tags).map(tag => {
        const code = tag.dataset.code;
        const area = tag.dataset.area;
        const thsd = tag.dataset.thsd || '';
        const ng = tag.dataset.ng || '';
        
        let entry = `${code}|${area}`;
        if (thsd) entry += `|${thsd}`;
        if (ng) entry += `|${ng}`;
        return entry;
      });
      
      hiddenInput.value = entries.join('; ');
      console.log('[HK Field] Updated hidden value:', hiddenInput.value);
      hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
      hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    
    // Load existing value
    if (hiddenInput.value) {
      console.log('[HK Field] Loading existing value:', hiddenInput.value);
      loadExistingTags(hiddenInput.value);
    }
    
    function loadExistingTags(value) {
      console.log('[HK Field] Loading existing tags from:', value);
      const entries = value.split(';').map(e => e.trim()).filter(Boolean);
      tagsWrapper.innerHTML = '';
      
      entries.forEach(entry => {
        const parts = entry.split('|').map(p => p.trim());
        console.log('[HK Field] Processing entry parts:', parts);
        if (parts.length < 2) return;
        
        const code = parts[0];
        const area = parts[1];
        const thsd = parts[2] || '';
        const ng = parts[3] || '';
        
        const tag = document.createElement('span');
        tag.className = 'land-type-tag';
        tag.dataset.code = code;
        tag.dataset.area = area;
        tag.dataset.thsd = thsd;
        tag.dataset.ng = ng;
        
        let displayText = `${code} - ${area}m²`;
        if (thsd) displayText += ` - ${thsd}`;
        if (ng) displayText += ` - ${ng}`;
        
        tag.innerHTML = `
          ${displayText}
          <button type="button" class="tag-remove-btn" title="Xóa">×</button>
        `;
        
        tag.querySelector('.tag-remove-btn').addEventListener('click', () => {
          tag.remove();
          updateHiddenValue();
        });
        
        tagsWrapper.appendChild(tag);
      });
    }
    
    // Auto-sync from MDSD_dat_S and THSD_dat
    console.log('[HK Field] Setting up auto-sync');
    
    // Listen for hk-data-filled event (from dataFiller)
    const hkDataFilledHandler = (event) => {
      console.log('[HK Field] hk-data-filled event received');
      const { groupData, targetSuffix } = event.detail || {};
      
      if (!groupData) {
        console.log('[HK Field] No groupData in event');
        return;
      }
      
      console.log('[HK Field] Group data:', groupData);
      console.log('[HK Field] Target suffix:', targetSuffix);
      
      // Check if this event is for our suffix
      const ourSuffix = suffix || '';
      const eventSuffix = targetSuffix || '';
      
      if (ourSuffix !== eventSuffix) {
        console.log('[HK Field] Suffix mismatch, skipping');
        return;
      }
      
      if (hiddenInput.value) {
        console.log('[HK Field] HK already has value, skipping auto-fill');
        return;
      }
      
      // Get MDSD and THSD from groupData
      const mdsdValue = groupData.MDSD_dat_S || groupData.MDSD_dat_D || groupData.MDSD_dat || '';
      const thsdValue = groupData.THSD_dat || '';
      
      console.log('[HK Field] From groupData - MDSD:', mdsdValue, 'THSD:', thsdValue);
      
      if (mdsdValue) {
        processAndFillHK(mdsdValue, thsdValue);
      } else {
        console.log('[HK Field] No MDSD value in groupData');
      }
    };
    
    window.addEventListener('hk-data-filled', hkDataFilledHandler);
    console.log('[HK Field] Added hk-data-filled listener');
    
    syncFromMDSDAndTHSD();
    
    function processAndFillHK(mdsdValue, thsdValue) {
      console.log('[HK Field] Processing HK from:', mdsdValue, thsdValue);
      
      const mdsdEntries = mdsdValue.split(';').map(e => e.trim()).filter(Boolean);
      const thsdParts = thsdValue.split(';').map(e => e.trim()).filter(Boolean);
      
      console.log('[HK Field] MDSD entries:', mdsdEntries);
      console.log('[HK Field] THSD parts:', thsdParts);
      
      const hkEntries = [];
      
      mdsdEntries.forEach((entry, index) => {
        let landCode = '';
        let area = '';
        
        // Try pipe format: ONT|400
        const pipeMatch = entry.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)$/i);
        if (pipeMatch) {
          landCode = pipeMatch[1].toUpperCase();
          area = pipeMatch[2];
          console.log('[HK Field] Pipe format matched:', { landCode, area });
        } else {
          // Try space format: 400m²: ONT or 400 m² ONT
          const spaceMatch = entry.match(/^(\d+(?:\.\d+)?)\s*m²\s*:?\s*([A-Z]+)$/i);
          if (spaceMatch) {
            area = spaceMatch[1];
            landCode = spaceMatch[2].toUpperCase();
            console.log('[HK Field] Space format matched:', { landCode, area });
          }
        }
        
        if (!landCode || !area) {
          console.log('[HK Field] Could not parse entry:', entry);
          return;
        }
        
        let thsd = '';
        if (thsdParts[index]) {
          // Extract time after colon: "Đất ở tại nông thôn: lâu dài" -> "lâu dài"
          const thsdMatch = thsdParts[index].match(/:\s*(.+)$/);
          if (thsdMatch) {
            thsd = thsdMatch[1].trim();
            console.log('[HK Field] THSD matched:', thsd);
          }
        }
        
        hkEntries.push(`${landCode}|${area}|${thsd}`);
      });
      
      console.log('[HK Field] Generated HK entries:', hkEntries);
      
      if (hkEntries.length > 0) {
        hiddenInput.value = hkEntries.join('; ');
        console.log('[HK Field] Setting HK value:', hiddenInput.value);
        loadExistingTags(hiddenInput.value);
      }
    }
    
    function syncFromMDSDAndTHSD() {
      const mdsdSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
      const mdsdDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
      const thsdKey = suffix ? `THSD_dat${suffix}` : 'THSD_dat';
      
      console.log('[HK Field] Sync keys:', { mdsdSKey, mdsdDKey, thsdKey });
      
      const mdsdSInput = document.querySelector(`[data-ph="${mdsdSKey}"]`);
      const mdsdDInput = document.querySelector(`[data-ph="${mdsdDKey}"]`);
      const thsdInputField = document.querySelector(`[data-ph="${thsdKey}"]`);
      
      console.log('[HK Field] Sync inputs found:', {
        mdsdSInput: !!mdsdSInput,
        mdsdDInput: !!mdsdDInput,
        thsdInputField: !!thsdInputField
      });
      
      const syncHandler = () => {
        console.log('[HK Field] Sync handler triggered');
        console.log('[HK Field] Current HK value:', hiddenInput.value);
        
        if (hiddenInput.value) {
          console.log('[HK Field] HK already has value, skipping auto-sync');
          return;
        }
        
        const mdsdValue = mdsdSInput?.value || mdsdDInput?.value || '';
        const thsdValue = thsdInputField?.value || '';
        
        console.log('[HK Field] MDSD value:', mdsdValue);
        console.log('[HK Field] THSD value:', thsdValue);
        
        if (!mdsdValue) {
          console.log('[HK Field] No MDSD value, skipping sync');
          return;
        }
        
        processAndFillHK(mdsdValue, thsdValue);
      };
      
      if (mdsdSInput) {
        mdsdSInput.addEventListener('change', syncHandler);
        console.log('[HK Field] Added change listener to MDSD_S');
      }
      if (mdsdDInput) {
        mdsdDInput.addEventListener('change', syncHandler);
        console.log('[HK Field] Added change listener to MDSD_D');
      }
      if (thsdInputField) {
        thsdInputField.addEventListener('change', syncHandler);
        console.log('[HK Field] Added change listener to THSD');
      }
      
      // Try immediate sync
      console.log('[HK Field] Attempting immediate sync...');
      syncHandler();
    }
    
    // Show add button when appropriate
    typeInput.addEventListener('input', () => {
      addBtn.style.display = typeInput.value.trim() ? 'inline-flex' : 'none';
    });
    
    areaInput.addEventListener('input', () => {
      addBtn.style.display = areaInput.value.trim() ? 'inline-flex' : 'none';
    });
    
    thsdInput.addEventListener('input', () => {
      addBtn.style.display = 'inline-flex';
    });
    
    ngInput.addEventListener('input', () => {
      addBtn.style.display = 'inline-flex';
    });
    
    console.log('[HK Field] Setup complete for container:', containerId);
  });
}

// Auto setup on DOM ready
if (document.readyState === 'loading') {
  console.log('[HK Field] Waiting for DOMContentLoaded...');
  document.addEventListener('DOMContentLoaded', () => {
    console.log('[HK Field] DOMContentLoaded fired, waiting for form render...');
    // Chờ form được render
    setTimeout(setupHKField, 500);
  });
} else {
  console.log('[HK Field] DOM already loaded, waiting for form render...');
  setTimeout(setupHKField, 500);
}

// Observer để bắt khi container được thêm động
const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    mutation.addedNodes.forEach((node) => {
      if (node.nodeType === 1) {
        if (node.classList && node.classList.contains('hk-field-container')) {
          console.log('[HK Field] HK container added to DOM, setting up...');
          setupHKField();
        }
        if (node.querySelectorAll) {
          const hkContainers = node.querySelectorAll('.hk-field-container');
          if (hkContainers.length > 0) {
            console.log('[HK Field] Found', hkContainers.length, 'HK containers in added node');
            setupHKField();
          }
        }
      }
    });
  });
});

// Bắt đầu observe
if (document.body) {
  observer.observe(document.body, { childList: true, subtree: true });
  console.log('[HK Field] Started observing DOM for HK containers');
}

// Export for use
if (typeof window !== 'undefined') {
  window.setupHKField = setupHKField;
  console.log('[HK Field] Exported to window.setupHKField');
}
