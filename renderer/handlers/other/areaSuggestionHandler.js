(function() {
  'use strict';
  function setupAreaSuggestions() {
    setupLandTypeToAreaSuggestions();
  }



  function setupLandTypeToAreaSuggestions() {
    document.addEventListener('focus', (e) => {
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
      } 
      else if (ph.match(/^MDSD_dat_C_[SD]\d+$/)) {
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
      showAreaSuggestionTooltip(target, areaValue, sourceAreaPh);
    }, true);
  }

  function showAreaSuggestionTooltip(targetElement, areaValue, sourcePh) {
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
    applyBtn.addEventListener('click', () => {
      applyAreaSuggestion(targetElement, areaValue);
      removeAreaSuggestionTooltip();
    });
    
    const closeBtn = tooltip.querySelector('.area-suggestion-close-btn');
    closeBtn.addEventListener('click', () => {removeAreaSuggestionTooltip();});
    setTimeout(() => {document.addEventListener('click', handleOutsideClick);}, 100);
    
    function handleOutsideClick(e) {
      if (!tooltip.contains(e.target) && e.target !== targetElement) {
        removeAreaSuggestionTooltip();
        document.removeEventListener('click', handleOutsideClick);
      }
    }
    targetElement.dataset.hasAreaTooltip = 'true';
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

  function setupAutoFillRemainingArea() {
    document.addEventListener('input', (e) => {
      const target = e.target;
      if (!target) return;
      const ph = target.getAttribute('data-ph');
      if (!ph) return;
      const dataType = target.getAttribute('data-type');
      if (dataType !== 'land_type_size' && dataType !== 'land_type_detail') return;
      clearTimeout(target._areaUpdateTimeout);
      target._areaUpdateTimeout = setTimeout(() => {updateAreaFromLandType(target, ph, dataType);}, 500);
    });
    
    document.addEventListener('change', (e) => {
      const target = e.target;
      if (!target) return;
      const ph = target.getAttribute('data-ph');
      if (!ph) return;
      const dataType = target.getAttribute('data-type');
      if (dataType !== 'land_type_size' && dataType !== 'land_type_detail') return;
      clearTimeout(target._areaUpdateTimeout);
      updateAreaFromLandType(target, ph, dataType);
    });
  }
  
  function updateAreaFromLandType(target, ph, dataType) {
    const value = target.value;
    if (!value || !value.trim()) return;
    let totalArea = 0;
    const entries = value.split(';').map(e => e.trim()).filter(Boolean);
    entries.forEach(entry => {
      const parts = entry.split('|');
      let area = 0;
      if (dataType === 'land_type_detail') {
        area = parts[2] ? parseFloat(parts[2]) : 0;
      } else {
        area = parts[1] ? parseFloat(parts[1]) : 0;
      }
      if (!isNaN(area)) {totalArea += area;}
    });
    
    if (totalArea === 0) return;
    let targetAreaPh = null;
    if (ph === 'MDSD_dat_C_S' || ph === 'MDSD_dat_C_D') {
      targetAreaPh = 'DTich_dat_c';
    } else if (ph === 'MDSD_dat_S' || ph === 'MDSD_dat_D') {
      targetAreaPh = 'S';
    } 
    else if (ph.match(/^MDSD_dat_C_[SD]\d+$/)) {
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
    
    // Always update if values are different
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
    setupAreaSuggestions();
    setupAutoFillRemainingArea();
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            if (node.tagName === 'INPUT') {
              const dataType = node.getAttribute('data-type');
              if (dataType === 'compass' || dataType === 'land_type_size' || dataType === 'land_type_detail') {
                setupAreaSuggestions();
              }
            }
            if (node.querySelectorAll) {
              const compassInputs = node.querySelectorAll('input[data-type="compass"]');
              const landTypeInputs = node.querySelectorAll('input[data-type="land_type_size"], input[data-type="land_type_detail"]');
              if (compassInputs.length > 0 || landTypeInputs.length > 0) {
                setupAreaSuggestions();
              }
            }
          }
        });
      });
    });
    
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (typeof window !== 'undefined') {
    window.AreaSuggestionHandler = {init, setupAreaSuggestions, setupAutoFillRemainingArea, showAreaSuggestionTooltip,
      removeAreaSuggestionTooltip, applyAreaSuggestion
    };
    
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
