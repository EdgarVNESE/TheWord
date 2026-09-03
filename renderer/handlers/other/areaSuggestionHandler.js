(function() {
  'use strict';
  const AREA_SUGGESTION_STATE_KEY = '__areaSuggestionHandlerState';
  function getAreaSuggestionState() {
    if (!window[AREA_SUGGESTION_STATE_KEY]) {
      window[AREA_SUGGESTION_STATE_KEY] = { cleanup: null,};
    }
    return window[AREA_SUGGESTION_STATE_KEY];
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
            console.error('areaSuggestionHandler cleanup error:', error);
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
        console.error('areaSuggestionHandler removeEventListener error:', error);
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
        console.error('areaSuggestionHandler observer cleanup error:', error);
      }
    });
    return observer;
  }

  function setupAreaSuggestions(bag) { setupLandTypeToAreaSuggestions(bag);}

  function setupLandTypeToAreaSuggestions(bag) {
    const onFocus = (e) => {
      const target = e.target;
      if (!target) return;

      const ph = target.getAttribute('data-ph');
      if (!ph) return;
      const dataType = target.getAttribute('data-type');
      if (dataType !== 'land_type_size' && dataType !== 'land_type_detail') return;
      let sourceAreaPh = null;

      if (ph === 'MDSD_dat_C_S' || ph === 'MDSD_dat_C_D') {
        sourceAreaPh = 'DTich_dat_c';
      } else if (ph === 'MDSD_dat_S' || ph === 'MDSD_dat_D') {
        sourceAreaPh = 'S';
      } else if (ph.match(/^MDSD_dat_C_[SD]\d+$/)) {
        const suffix = ph.replace(/^MDSD_dat_C_[SD]/, '');
        sourceAreaPh = `DTich_dat_c${suffix}`;
      } else if (ph.match(/^MDSD_dat_[SD]\d+$/)) {
        const suffix = ph.replace(/^MDSD_dat_[SD]/, '');
        sourceAreaPh = `S${suffix}`;
      }

      if (!sourceAreaPh) return;
      const sourceAreaInput = document.querySelector(`[data-ph="${sourceAreaPh}"]`);
      if (!sourceAreaInput) return;
      const areaValue = sourceAreaInput.value.trim();
      if (!areaValue) return;
      showAreaSuggestionTooltip(target, areaValue, sourceAreaPh, bag);
    };
    registerListener(document, 'focus', onFocus, true, bag);
  }

  function showAreaSuggestionTooltip(targetElement, areaValue, sourcePh, bag) {
    removeAreaSuggestionTooltip();
    const tooltip = document.createElement('div');
    tooltip.className = 'area-suggestion-tooltip';
    tooltip.innerHTML = `
      <div class="area-suggestion-content">
        <span class="area-suggestion-icon">💡</span>
        <span class="area-suggestion-text">Gợi ý diện tích: <strong>${areaValue} m²</strong></span>
        <button class="area-suggestion-apply-btn" type="button">Áp dụng</button>
        <button class="area-suggestion-close-btn" type="button">×</button>
      </div>
    `;

    tooltip.style.cssText = `
      position: absolute;
      background: #fff;
      border: 2px solid #4CAF50;
      border-radius: 6px;
      padding: 8px 12px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.15);
      z-index: 10000;
      font-size: 13px;
      white-space: nowrap;
    `;

    document.body.appendChild(tooltip);
    const rect = targetElement.getBoundingClientRect();
    tooltip.style.top = `${rect.bottom + window.scrollY + 5}px`;
    tooltip.style.left = `${rect.left + window.scrollX}px`;
    const applyBtn = tooltip.querySelector('.area-suggestion-apply-btn');
    const closeBtn = tooltip.querySelector('.area-suggestion-close-btn');

    const onApply = () => {
      applyAreaSuggestion(targetElement, areaValue);
      removeAreaSuggestionTooltip();
    };

    const onClose = () => { removeAreaSuggestionTooltip();};

    applyBtn.addEventListener('click', onApply, { once: true });
    closeBtn.addEventListener('click', onClose, { once: true });
    if (bag) {
      bag.add(() => {
        try {
          applyBtn.removeEventListener('click', onApply);
          closeBtn.removeEventListener('click', onClose);
        } catch (error) {
          console.error('areaSuggestionHandler tooltip cleanup error:', error);
        }
      });
    }

    const handleOutsideClick = (e) => {
      if (!tooltip.contains(e.target) && e.target !== targetElement) {
        removeAreaSuggestionTooltip();
        document.removeEventListener('click', handleOutsideClick);
      }
    };

    const onOutsideClickTimer = registerTimeout(() => {
      document.addEventListener('click', handleOutsideClick);
      if (bag) {
        bag.add(() => document.removeEventListener('click', handleOutsideClick));
      }
    }, 100, bag);

    targetElement.dataset.hasAreaTooltip = 'true';
    if (bag) {
      bag.add(() => clearTimeout(onOutsideClickTimer));
    }
  }

  function removeAreaSuggestionTooltip() {
    const existingTooltip = document.querySelector('.area-suggestion-tooltip');
    if (existingTooltip) {existingTooltip.remove();}
    document.querySelectorAll('[data-has-area-tooltip="true"]').forEach(el => {delete el.dataset.hasAreaTooltip;});
  }

  function applyAreaSuggestion(targetElement, areaValue) {
    const ph = targetElement.getAttribute('data-ph');
    const dataType = targetElement.getAttribute('data-type');
    if (dataType === 'land_type_size') {
      const container = document.querySelector(`.land-type-size-container[data-ph="${ph}"]`);
      if (!container) return;
      const areaInput = container.querySelector(`input[id$="_area"]`);
      if (areaInput) {
        areaInput.value = areaValue;
        areaInput.dispatchEvent(new Event('input', { bubbles: true }));
        areaInput.focus();
      }
    } else if (dataType === 'land_type_detail') {
      const container = document.querySelector(`.land-type-size-container[data-ph="${ph}"]`);
      if (!container) return;
      const areaInput = container.querySelector(`input[id$="_area"]`);
      if (areaInput) {
        areaInput.value = areaValue;
        areaInput.dispatchEvent(new Event('input', { bubbles: true }));
        areaInput.focus();
      }
    }
  }

  function setupAutoFillRemainingArea(bag) {
    const onInput = (e) => {
      const target = e.target;
      if (!target) return;
      const ph = target.getAttribute('data-ph');
      if (!ph) return;
      const dataType = target.getAttribute('data-type');
      if (dataType !== 'land_type_size' && dataType !== 'land_type_detail') return;
      clearTimeout(target._areaUpdateTimeout);
      target._areaUpdateTimeout = registerTimeout(() => { updateAreaFromLandType(target, ph, dataType);}, 500, bag);
    };

    const onChange = (e) => {
      const target = e.target;
      if (!target) return;
      const ph = target.getAttribute('data-ph');
      if (!ph) return;
      const dataType = target.getAttribute('data-type');
      if (dataType !== 'land_type_size' && dataType !== 'land_type_detail') return;
      clearTimeout(target._areaUpdateTimeout);
      updateAreaFromLandType(target, ph, dataType);
    };
    registerListener(document, 'input', onInput, false, bag);
    registerListener(document, 'change', onChange, false, bag);
  }
  
  function updateAreaFromLandType(target, ph, dataType) {
    const value = target.value;
    if (!value || !value.trim()) return;
    const SCALE = 10000;
    let totalAreaScaled = 0;
    const entries = value.split(';').map(e => e.trim()).filter(Boolean);
    entries.forEach(entry => {
      const parts = entry.split('|');
      let area = 0;
      if (dataType === 'land_type_detail') {
        area = parts[2] ? parseFloat(parts[2]) : 0;
      } else {
        area = parts[1] ? parseFloat(parts[1]) : 0;
      }
      if (!isNaN(area)) {
        totalAreaScaled += Math.round(area * SCALE);
      }
    });
    const totalArea = totalAreaScaled / SCALE;
    
    if (totalArea === 0) return;
    let targetAreaPh = null;
    if (ph === 'MDSD_dat_C_S' || ph === 'MDSD_dat_C_D') {
      targetAreaPh = 'DTich_dat_c';
    } else if (ph === 'MDSD_dat_S' || ph === 'MDSD_dat_D') {
      targetAreaPh = 'S';
    } else if (ph.match(/^MDSD_dat_C_[SD]\d+$/)) {
      const suffix = ph.replace(/^MDSD_dat_C_[SD]/, '');
      targetAreaPh = `DTich_dat_c${suffix}`;
    } else if (ph.match(/^MDSD_dat_[SD]\d+$/)) {
      const suffix = ph.replace(/^MDSD_dat_[SD]/, '');
      targetAreaPh = `S${suffix}`;
    }
    
    if (!targetAreaPh) return;
    const targetAreaInput = document.querySelector(`[data-ph="${targetAreaPh}"]`);
    if (!targetAreaInput) return;
    const oldValue = targetAreaInput.value ? targetAreaInput.value.trim() : '';
    const oldValueNum = oldValue ? parseFloat(oldValue) : 0;
    const newValue = totalArea.toString();
    if (oldValue !== newValue) {
      targetAreaInput.value = newValue;
      targetAreaInput.dispatchEvent(new Event('input', { bubbles: true }));
      targetAreaInput.dispatchEvent(new Event('change', { bubbles: true }));
      if (oldValueNum === 0) {
        if (window.showSuccess) { window.showSuccess(`Đã tự động điền diện tích: ${newValue} m²`);}
      } else {
        if (window.showInfo) {window.showInfo(`Đã cập nhật diện tích: ${newValue} m²`);}
      }
    }
  }

  function init() {
    const state = getAreaSuggestionState();
    if (typeof state.cleanup === 'function') state.cleanup();
    const bag = createDisposerBag();
    setupAreaSuggestions(bag);
    setupAutoFillRemainingArea(bag);
    const observer = new MutationObserver((mutations) => {
      let shouldRebind = false;
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            if (node.tagName === 'INPUT') {
              const dataType = node.getAttribute('data-type');
              if (dataType === 'compass' || dataType === 'land_type_size' || dataType === 'land_type_detail') {
                shouldRebind = true;
              }
            }
            if (node.querySelectorAll) {
              const compassInputs = node.querySelectorAll('input[data-type="compass"]');
              const landTypeInputs = node.querySelectorAll('input[data-type="land_type_size"], input[data-type="land_type_detail"]');
              if (compassInputs.length > 0 || landTypeInputs.length > 0) {
                shouldRebind = true;
              }
            }
          }
        });
      });
      if (shouldRebind) { registerTimeout(() => setupAreaSuggestions(bag), 0, bag);}
    });
    registerObserver(observer, bag).observe(document.body, { childList: true, subtree: true });
    state.cleanup = () => {
      bag.dispose();
      removeAreaSuggestionTooltip();
      document.querySelectorAll('[data-type="land_type_size"], [data-type="land_type_detail"]').forEach(input => {
        if (input && input._areaUpdateTimeout) {
          clearTimeout(input._areaUpdateTimeout);
          delete input._areaUpdateTimeout;
        }
      });
    };
    return state.cleanup;
  }

  if (typeof window !== 'undefined') {
    window.AreaSuggestionHandler = {
      init,
      setupAreaSuggestions,
      setupAutoFillRemainingArea,
      showAreaSuggestionTooltip,
      removeAreaSuggestionTooltip,
      applyAreaSuggestion,
      cleanupAreaSuggestionHandler() {
        const state = getAreaSuggestionState();
        if (typeof state.cleanup === 'function') state.cleanup();
        state.cleanup = null;
      }
    };
    
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
      init();
    }
  }
})();