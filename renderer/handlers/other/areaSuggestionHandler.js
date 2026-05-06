(function() {
  'use strict';
  function setupAreaSuggestions() {
    setupAreaToLandTypeSuggestions();
    setupLandTypeToAreaSuggestions();
    setupAreaInputDropdown();
  }

  function setupAreaToLandTypeSuggestions() {
    const areaInputs = document.querySelectorAll('input[data-type="compass"]');
    
    areaInputs.forEach(areaInput => {
      const ph = areaInput.getAttribute('data-ph');
      if (!ph) return;
      
      let targetSizePh = null;
      let targetDetailPh = null;
      
      if (ph === 'DTich_dat_c') {
        targetSizePh = 'MDSD_dat_C_S';
        targetDetailPh = 'MDSD_dat_C_D';
      } else if (ph === 'S') {
        targetSizePh = 'MDSD_dat_S';
        targetDetailPh = 'MDSD_dat_D';
      } 

      else if (ph.match(/^DTich_dat_c\d+$/)) {
        const suffix = ph.replace('DTich_dat_c', '');
        targetSizePh = `MDSD_dat_C_S${suffix}`;
        targetDetailPh = `MDSD_dat_C_D${suffix}`;
      } else if (ph.match(/^S\d+$/) && !ph.match(/^S[A-Z]/)) {
        const suffix = ph.replace('S', '');
        targetSizePh = `MDSD_dat_S${suffix}`;
        targetDetailPh = `MDSD_dat_D${suffix}`;
      }

      else if (ph.match(/^DTich_dat_[a-z]+$/)) {
        return;
      } else if (ph.match(/^S_[a-z]+$/)) {
        return;
      }
      
      if (!targetSizePh && !targetDetailPh) return;
      if (areaInput.dataset.areaSuggestionSetup === 'true') return;
      areaInput.dataset.areaSuggestionSetup = 'true';
      areaInput.addEventListener('input', () => {
        const areaValue = areaInput.value.trim();
        if (!areaValue) return;
        areaInput.dataset.suggestedArea = areaValue;
        const event = new CustomEvent('area-value-changed', {
          detail: {
            sourcePh: ph,
            areaValue: areaValue,
            targetSizePh: targetSizePh,
            targetDetailPh: targetDetailPh
          },
          bubbles: true
        });
        document.dispatchEvent(event);
      });
    });
  }

  function setupAreaInputDropdown() {
    let clickHandlerAdded = false;
    document.addEventListener('focus', (e) => {
      const target = e.target;
      if (!target || !target.id) return;
      if (!target.id.endsWith('_area')) return;
      const containerId = target.id.replace('_area', '');
      const container = document.getElementById(`${containerId}_container`);
      if (!container) return;    
      const ph = container.getAttribute('data-ph');
      if (!ph) return;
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
      const totalArea = parseFloat(sourceAreaInput.value.trim());
      if (!totalArea || isNaN(totalArea)) return;
      const tagsWrapper = document.getElementById(`${containerId}_tags`);
      let usedArea = 0;
      if (tagsWrapper) {
        const tags = tagsWrapper.querySelectorAll('.land-type-tag:not(.editing)');
        tags.forEach(tag => {
          const areaSpan = tag.querySelector('.tag-area');
          if (areaSpan && areaSpan.textContent) {
            const match = areaSpan.textContent.match(/[\d,]+(?:\.\d+)?/);
            if (match) {
              const areaStr = match[0].replace(/,/g, '');
              const area = parseFloat(areaStr);
              if (!isNaN(area)) {usedArea += area;}
            }
          }
        });
      }
      
      if (usedArea === 0) {
        const hiddenInput = document.getElementById(containerId);
        if (hiddenInput) {
          const currentValue = hiddenInput.value;
          if (currentValue && currentValue.trim()) {
            const entries = currentValue.split(';').map(e => e.trim()).filter(Boolean);
            entries.forEach(entry => {
              const parts = entry.split('|');
              let area = 0;
              if (parts.length >= 3) {
                area = parts[2] ? parseFloat(parts[2]) : 0;
              } else {
                area = parts[1] ? parseFloat(parts[1]) : 0;
              }
              if (!isNaN(area)) {usedArea += area;}
            });
          }
        }
      }
      
      const remainingArea = totalArea - usedArea;
      showAreaDropdown(target, totalArea, remainingArea, usedArea);
      if (!clickHandlerAdded) {
        setTimeout(() => {
          document.addEventListener('click', handleClickOutside);
          clickHandlerAdded = true;
        }, 100);
      }
    }, true);
    
    function handleClickOutside(e) {
      const dropdown = document.querySelector('.area-suggestion-dropdown-custom');
      if (!dropdown) return;
      if (!e.target.closest('.area-suggestion-dropdown-custom') && !e.target.id.endsWith('_area')) {
        removeAreaDropdown();
      }
    }
  }

  function showAreaDropdown(targetInput, totalArea, remainingArea, usedArea) {
    removeAreaDropdown();
    const dropdown = document.createElement('div');
    dropdown.className = 'area-suggestion-dropdown-custom';
    dropdown.style.cssText = `
      position: absolute;
      background: #fff;
      border: 2px solid #4CAF50;
      border-radius: 6px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.15);
      z-index: 10000;
      min-width: 200px;
      max-height: 200px;
      overflow-y: auto;
    `;
    
    dropdown.addEventListener('click', (e) => { e.stopPropagation();});
    const options = [];
    options.push({
      label: `Tổng: ${totalArea} m²`,
      value: totalArea,
      description: 'Toàn bộ diện tích'
    });
    
    if (remainingArea > 0) {
      options.push({
        label: `Còn lại: ${remainingArea} m²`,
        value: remainingArea,
        description: `Đã dùng: ${usedArea} m²`,
        highlight: true
      });
    }
    
    options.forEach(option => {
      const optionEl = document.createElement('div');
      optionEl.className = 'area-dropdown-option';
      if (option.highlight) {optionEl.classList.add('highlight');}
      optionEl.style.cssText = `
        padding: 10px 12px;
        cursor: pointer;
        border-bottom: 1px solid #e5e7eb;
        transition: background 0.2s;
      `;
      
      optionEl.innerHTML = `
        <div style="font-weight: 600; color: ${option.highlight ? '#4CAF50' : '#333'}; margin-bottom: 2px;">
          ${option.label}
        </div>
        <div style="font-size: 11px; color: #666;">
          ${option.description}
        </div>
      `;
      
      optionEl.addEventListener('mouseenter', () => {optionEl.style.background = '#f3f4f6';});
      optionEl.addEventListener('mouseleave', () => {optionEl.style.background = '';});
      optionEl.addEventListener('click', (e) => {
        e.stopPropagation();
        targetInput.value = option.value;
        targetInput.dispatchEvent(new Event('input', { bubbles: true }));
        removeAreaDropdown();
        setTimeout(() => {targetInput.focus();}, 50);
      });
      dropdown.appendChild(optionEl);
    });
    
    document.body.appendChild(dropdown);
    const rect = targetInput.getBoundingClientRect();
    dropdown.style.top = `${rect.bottom + window.scrollY + 2}px`;
    dropdown.style.left = `${rect.left + window.scrollX}px`;
    dropdown.style.width = `${rect.width}px`;
    targetInput.dataset.hasAreaDropdown = 'true';
  }

  function removeAreaDropdown() {
    const existingDropdown = document.querySelector('.area-suggestion-dropdown-custom');
    if (existingDropdown) { existingDropdown.remove();}
    document.querySelectorAll('[data-has-area-dropdown="true"]').forEach(el => {delete el.dataset.hasAreaDropdown;});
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
    if (oldValue === newValue) return;
    if (oldValueNum > 0 && oldValueNum > totalArea) {return;}
    if (oldValueNum === totalArea) {return;}
    if (oldValueNum === 0 || oldValueNum < totalArea) {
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
      removeAreaSuggestionTooltip, applyAreaSuggestion, setupAreaInputDropdown, showAreaDropdown, removeAreaDropdown
    };
    
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
