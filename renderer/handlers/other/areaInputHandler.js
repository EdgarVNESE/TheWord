(function() {
  const AREA_INPUT_STATE_KEY = '__areaInputHandlerState';

  function getAreaInputState() {
    if (!window[AREA_INPUT_STATE_KEY]) {
      window[AREA_INPUT_STATE_KEY] = {
        cleanup: null,
      };
    }
    return window[AREA_INPUT_STATE_KEY];
  }

  function createDisposerBag() {
    const disposers = [];
    return {
      add(disposer) {
        if (typeof disposer === 'function') disposers.push(disposer);
        return disposer;
      },
      dispose() {
        while (disposers.length) {
          const disposer = disposers.pop();
          try {
            disposer();
          } catch (error) {
            console.error('areaInputHandler cleanup error:', error);
          }
        }
      }
    };
  }

  function registerListener(target, type, handler, options, bag) {
    if (!target || !target.addEventListener) return;
    target.addEventListener(type, handler, options);
    bag.add(() => {
      try {
        target.removeEventListener(type, handler, options);
      } catch (error) {
        console.error('areaInputHandler removeEventListener error:', error);
      }
    });
  }

  function registerTimeout(handler, delay, bag) {
    const id = setTimeout(handler, delay);
    bag.add(() => clearTimeout(id));
    return id;
  }

  function registerObserver(observer, bag) {
    if (!observer || typeof observer.disconnect !== 'function') return observer;
    bag.add(() => {
      try {
        observer.disconnect();
      } catch (error) {
        console.error('areaInputHandler observer cleanup error:', error);
      }
    });
    return observer;
  }

  function setupAreaInput(input, bag) {
    const container = input.closest('.area-input-container');
    if (!container) return;
    const dropdown = container.querySelector('.area-suggestions-dropdown');
    if (!dropdown) return;

    let programmaticChange = false;
    const ph = input.getAttribute('data-ph');
    const suffix = window.OtherHelpers.SuffixHelpers.extractNumericSuffix(ph);

    loadValueFromSession(input);

    const onChange = (e) => {
      if (!e.isTrusted) {
        programmaticChange = true;
        registerTimeout(() => { programmaticChange = false; }, 500, bag);
      }
    };

    const onFocus = () => {
      if (programmaticChange) return;
      const suggestions = getAreaSuggestions(suffix);
      renderSuggestions(dropdown, suggestions, input);
      dropdown.style.display = 'block';
    };

    const onClick = (e) => {
      e.stopPropagation();
      programmaticChange = false;
      const suggestions = getAreaSuggestions(suffix);
      renderSuggestions(dropdown, suggestions, input);
      dropdown.style.display = 'block';
    };

    const onDocumentClick = (e) => {
      if (!container.contains(e.target)) {
        dropdown.style.display = 'none';
      }
    };

    const onInput = (e) => {
      if (!e.isTrusted) return;
      const value = e.target.value.trim();
      if (value) {
        const suggestions = getAreaSuggestions(suffix);
        const filtered = suggestions.filter(s => s.value.includes(value));
        renderSuggestions(dropdown, filtered, input);
        dropdown.style.display = 'block';
      }
    };

    registerListener(input, 'change', onChange, false, bag);
    registerListener(input, 'focus', onFocus, false, bag);
    registerListener(input, 'click', onClick, false, bag);
    registerListener(document, 'click', onDocumentClick, false, bag);
    registerListener(input, 'input', onInput, false, bag);

    if (window.OtherHelpers.DropdownNavigator && typeof window.OtherHelpers.DropdownNavigator.setup === 'function') {
      const navigatorCleanup = window.OtherHelpers.DropdownNavigator.setup(input, dropdown, (value) => {
        input.value = value;
        window.OtherHelpers.EventHelpers.dispatchInputChange(input);
      }, '.area-suggestion-item');
      if (typeof navigatorCleanup === 'function') {
        bag.add(() => {
          try {
            navigatorCleanup();
          } catch (error) {
            console.error('areaInputHandler dropdown navigator cleanup error:', error);
          }
        });
      }
    }
  }
  
  function loadValueFromSession(input) {return;}
  
  function getAreaSuggestions(suffix = '') {
    const suggestions = [];
    const seenAreas = new Set();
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
    const state = getAreaInputState();
    if (typeof state.cleanup === 'function') state.cleanup();

    const bag = createDisposerBag();
    const areaInputs = document.querySelectorAll('[data-type="area-input"]');
    areaInputs.forEach(input => { setupAreaInput(input, bag); });

    const onFormRendered = () => initAreaInputs();
    const onSubgroupAdded = () => initAreaInputs();
    const onDataFilled = () => refreshAreaInputSuggestions();
    const onDocumentInput = (e) => {
      const target = e.target;
      if (target && target.hasAttribute && target.hasAttribute('data-ph')) {
        const ph = target.getAttribute('data-ph');
        if (ph && (ph.includes('MDSD_dat_S') || ph.includes('MDSD_dat_D') || ph.match(/^MDSD_dat\d*$/))) {
          registerTimeout(refreshAreaInputSuggestions, 100, bag);
        }
      }
    };

    registerListener(window, 'form-rendered', onFormRendered, false, bag);
    registerListener(window, 'subgroup-added', onSubgroupAdded, false, bag);
    registerListener(window, 'data-filled', onDataFilled, false, bag);
    registerListener(document, 'input', onDocumentInput, false, bag);

    if (typeof MutationObserver !== 'undefined' && document.body) {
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
        if (hasNewAreaInputs) {registerTimeout(initAreaInputs, 100, bag);}
      });
      registerObserver(observer, bag).observe(document.body, { childList: true, subtree: true });
    }

    state.cleanup = () => {
      bag.dispose();
      const dropdowns = document.querySelectorAll('.area-suggestions-dropdown');
      dropdowns.forEach(dropdown => {
        dropdown.style.display = 'none';
      });
      document.querySelectorAll('[data-type="area-input"]').forEach(input => {
        if (input && input._areaUpdateTimeout) {
          clearTimeout(input._areaUpdateTimeout);
          delete input._areaUpdateTimeout;
        }
      });
    };

    return state.cleanup;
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
    window.cleanupAreaInputs = function() {
      const state = getAreaInputState();
      if (typeof state.cleanup === 'function') state.cleanup();
      state.cleanup = null;
    };
  }
  
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAreaInputs, { once: true });
  } else {
    initAreaInputs();
  }
})();