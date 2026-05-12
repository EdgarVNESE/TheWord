function setupLandTypeSync() {
  const skipLandFields = window.stateManager.getRenderDataStructures()?.skipLandFields || new Set();
  const phMapping = window.stateManager.getRenderDataStructures()?.phMapping || {};
  const allLoaiDatDInputs = document.querySelectorAll('input[data-type="land_type_detail"]');
  
  let isDataFilling = false;
  window.addEventListener('data-filled', () => {
    isDataFilling = true;
    setTimeout(() => { isDataFilling = false; }, 200);
  });
  
  allLoaiDatDInputs.forEach(loaiDatDInput => {
    const detailPh = loaiDatDInput.getAttribute('data-ph');
    const { suffix, sizePh, basicPh, thsdPh } = window.OtherHelpers.SuffixHelpers.extractLandTypeSuffix(detailPh);
    
    loaiDatDInput.addEventListener('focus', () => {loaiDatDInput.removeAttribute('data-synced-from');});
    let loaiDatSInput = document.querySelector(`[data-ph="${sizePh}"]`);
    let loaiDatInput = document.querySelector(`[data-ph="${basicPh}"]`);
    if (!loaiDatSInput && skipLandFields.has(sizePh)) {
      loaiDatSInput = document.createElement('input');
      loaiDatSInput.type = 'hidden';
      loaiDatSInput.setAttribute('data-ph', sizePh);
      loaiDatSInput.setAttribute('data-type', 'land_type_size');
      loaiDatSInput.id = `hidden-${sizePh}`;
      document.body.appendChild(loaiDatSInput);
    }
    
    if (!loaiDatInput && skipLandFields.has(basicPh)) {
      loaiDatInput = document.createElement('input');
      loaiDatInput.type = 'hidden';
      loaiDatInput.setAttribute('data-ph', basicPh);
      loaiDatInput.setAttribute('data-type', 'land_type');
      loaiDatInput.id = `hidden-${basicPh}`;
      document.body.appendChild(loaiDatInput);
    }
    
    if (loaiDatSInput) {
      loaiDatSInput.addEventListener('focus', () => {loaiDatSInput.removeAttribute('data-synced-from');});
      
      const syncDtoF = () => {
        const value = loaiDatDInput.value;
        if (!value) return;
        
        const entries = value.split(';').map(e => e.trim()).filter(Boolean);
        const converted = entries.map(entry => {
          const parts = entry.split('|');
          const code = parts[0] ? parts[0].trim() : '';
          const area = parts[2] ? parts[2].trim() : '';
          return code && area ? `${code}|${area}` : code;
        }).filter(Boolean);
        
        loaiDatSInput.value = converted.join(';');
        loaiDatSInput.setAttribute('data-synced-from', detailPh);
        window.OtherHelpers.EventHelpers.dispatchInputChange(loaiDatSInput);
      };
      
      loaiDatDInput.addEventListener('input', syncDtoF);
      loaiDatDInput.addEventListener('change', syncDtoF);
    }
    
    if (loaiDatSInput && loaiDatInput) {
      loaiDatInput.addEventListener('focus', () => {loaiDatInput.removeAttribute('data-synced-from');});
      
      const syncFtoBasic = () => {
        const value = loaiDatSInput.value;
        if (!value) return;
        
        const entries = value.split(';').map(e => e.trim()).filter(Boolean);
        const codes = entries.map(entry => {
          const match = entry.match(/^([A-Z]+)/);
          return match ? match[1] : '';
        }).filter(Boolean);
        
        const syncSource = loaiDatSInput.getAttribute('data-synced-from') || sizePh;
        loaiDatInput.value = codes.join('+');
        loaiDatInput.setAttribute('data-synced-from', syncSource);
        window.OtherHelpers.EventHelpers.dispatchChange(loaiDatInput);
      };
      loaiDatSInput.addEventListener('input', syncFtoBasic);
      loaiDatSInput.addEventListener('change', syncFtoBasic);
    }
    
    const syncToTHSD = (event) => {
      const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
      if (!thsdInput) return;
      if (thsdInput.getAttribute('data-manual-filled') === 'true') {return;}
      if (isDataFilling && thsdInput.value && thsdInput.value.trim()) {return;}
      let landCodes = [];
      if (loaiDatDInput && loaiDatDInput.value) {
        const entries = loaiDatDInput.value.split(';').map(e => e.trim()).filter(Boolean);
        landCodes = entries.map(entry => {
          const parts = entry.split('|');
          return parts[0] ? parts[0].trim() : '';
        }).filter(Boolean);
      }
      
      if (landCodes.length === 0 && loaiDatSInput && loaiDatSInput.value) {
        const entries = loaiDatSInput.value.split(';').map(e => e.trim()).filter(Boolean);
        landCodes = entries.map(entry => {
          const match = entry.match(/^([A-Z]+)/);
          return match ? match[1] : '';
        }).filter(Boolean);
      }
      
      if (landCodes.length === 0 && loaiDatInput && loaiDatInput.value) {
        landCodes = loaiDatInput.value.split('+').map(c => c.trim()).filter(Boolean);
      }
      
      if (landCodes.length === 0) {
        thsdInput.value = '';
        return;
      }
      
      const landTypes = window.landTypeMap || {};
      const landNames = landCodes.map(code => {
        const name = landTypes[code];
        if (code === 'ONT' || code === 'ODT') {
          return name ? `${name}: lâu dài` : `${code}: lâu dài`;
        }
        return name ? `${name}:     ` : `${code}:     `;
      });
      
      thsdInput.value = landNames.join('; ');
      thsdInput.dispatchEvent(new Event('input', { bubbles: true }));
      thsdInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    
    const syncToTHanCanXnhan = (event) => {
      // Determine THan_canXnhan placeholder based on suffix
      let thanCanXnhanPh = 'THan_canXnhan';
      if (suffix && suffix.startsWith('_')) {
        thanCanXnhanPh = `THan_canXnhan${suffix.replace('_', '')}`;
      } else if (suffix) {
        thanCanXnhanPh = `THan_canXnhan${suffix}`;
      }
      
      const thanCanXnhanInput = document.querySelector(`[data-ph="${thanCanXnhanPh}"]`);
      if (!thanCanXnhanInput) return;
      if (thanCanXnhanInput.getAttribute('data-manual-filled') === 'true') {return;}
      if (isDataFilling && thanCanXnhanInput.value && thanCanXnhanInput.value.trim()) {return;}
      
      let entries = [];
      
      // Get data from MDSD_dat_D (detail format with area)
      if (loaiDatDInput && loaiDatDInput.value) {
        const detailEntries = loaiDatDInput.value.split(';').map(e => e.trim()).filter(Boolean);
        entries = detailEntries.map(entry => {
          const parts = entry.split('|');
          const code = parts[0] ? parts[0].trim() : '';
          const area = parts[2] ? parts[2].trim() : '';
          return { code, area };
        }).filter(e => e.code);
      }
      
      // Fallback to MDSD_dat_S (size format)
      if (entries.length === 0 && loaiDatSInput && loaiDatSInput.value) {
        const sizeEntries = loaiDatSInput.value.split(';').map(e => e.trim()).filter(Boolean);
        entries = sizeEntries.map(entry => {
          const match = entry.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/);
          if (match) {
            return { code: match[1], area: match[2] };
          }
          const codeMatch = entry.match(/^([A-Z]+)$/);
          return { code: codeMatch ? codeMatch[1] : '', area: '' };
        }).filter(e => e.code);
      }
      
      // Fallback to MDSD_dat (basic format, no area)
      if (entries.length === 0 && loaiDatInput && loaiDatInput.value) {
        const codes = loaiDatInput.value.split('+').map(c => c.trim()).filter(Boolean);
        entries = codes.map(code => ({ code, area: '' }));
      }
      
      if (entries.length === 0) {
        thanCanXnhanInput.value = '';
        return;
      }
      
      const result = entries.map(entry => {
        if (entry.area) {
          return `${entry.area}m² ${entry.code} đến ngày    `;
        }
        return `${entry.code} đến ngày    `;
      });
      
      thanCanXnhanInput.value = result.join('; ');
      thanCanXnhanInput.dispatchEvent(new Event('input', { bubbles: true }));
      thanCanXnhanInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    
    loaiDatDInput.addEventListener('input', syncToTHSD);
    loaiDatDInput.addEventListener('change', syncToTHSD);
    loaiDatDInput.addEventListener('input', () => {
      const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
      if (thsdInput) {
        thsdInput.removeAttribute('data-manual-filled');
      }
      const thanCanXnhanPh = suffix && suffix.startsWith('_') ? `THan_canXnhan${suffix.replace('_', '')}` : (suffix ? `THan_canXnhan${suffix}` : 'THan_canXnhan');
      const thanCanXnhanInput = document.querySelector(`[data-ph="${thanCanXnhanPh}"]`);
      if (thanCanXnhanInput) {
        thanCanXnhanInput.removeAttribute('data-manual-filled');
      }
    });
    
    loaiDatDInput.addEventListener('input', syncToTHanCanXnhan);
    loaiDatDInput.addEventListener('change', syncToTHanCanXnhan);
    
    if (loaiDatSInput) {
      loaiDatSInput.addEventListener('input', syncToTHSD);
      loaiDatSInput.addEventListener('change', syncToTHSD);
      loaiDatSInput.addEventListener('input', () => {
        const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
        if (thsdInput) {
          thsdInput.removeAttribute('data-manual-filled');
        }
        const thanCanXnhanPh = suffix && suffix.startsWith('_') ? `THan_canXnhan${suffix.replace('_', '')}` : (suffix ? `THan_canXnhan${suffix}` : 'THan_canXnhan');
        const thanCanXnhanInput = document.querySelector(`[data-ph="${thanCanXnhanPh}"]`);
        if (thanCanXnhanInput) {
          thanCanXnhanInput.removeAttribute('data-manual-filled');
        }
      });
      
      loaiDatSInput.addEventListener('input', syncToTHanCanXnhan);
      loaiDatSInput.addEventListener('change', syncToTHanCanXnhan);
    }
    
    if (loaiDatInput) {
      loaiDatInput.addEventListener('input', syncToTHSD);
      loaiDatInput.addEventListener('change', syncToTHSD);
      loaiDatInput.addEventListener('input', () => {
        const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
        if (thsdInput) {
          thsdInput.removeAttribute('data-manual-filled');
        }
        const thanCanXnhanPh = suffix && suffix.startsWith('_') ? `THan_canXnhan${suffix.replace('_', '')}` : (suffix ? `THan_canXnhan${suffix}` : 'THan_canXnhan');
        const thanCanXnhanInput = document.querySelector(`[data-ph="${thanCanXnhanPh}"]`);
        if (thanCanXnhanInput) {
          thanCanXnhanInput.removeAttribute('data-manual-filled');
        }
      });
      
      loaiDatInput.addEventListener('input', syncToTHanCanXnhan);
      loaiDatInput.addEventListener('change', syncToTHanCanXnhan);
    }
  });
  setupStandaloneLandTypeToTHSD();
}

function setupStandaloneLandTypeToTHSD() {
  let isDataFilling = false;
  window.addEventListener('data-filled', () => {
    isDataFilling = true;
    setTimeout(() => { isDataFilling = false; }, 200);
  });
  
  const allLoaiDatFInputs = document.querySelectorAll('input[data-type="land_type_size"]');
  
  allLoaiDatFInputs.forEach(loaiDatSInput => {
    const sizePh = loaiDatSInput.getAttribute('data-ph');
    if (loaiDatSInput.dataset.thsdSetup === 'true') {return;}
    let suffix = '';
    let thsdPh = 'THSD_dat';
    let detailPh = 'MDSD_dat_D';
    let basicPh = 'MDSD_dat';
    const letterMatch = sizePh.match(/^MDSD_dat_([A-Z])_S(\d*)$/);
    if (letterMatch) {
      const letter = letterMatch[1];
      const number = letterMatch[2];
      suffix = `_${letter}${number}`;
      thsdPh = `THSD_dat${letter}${number}`;
      detailPh = `MDSD_dat${suffix}_D`;
      basicPh = `MDSD_dat${suffix}`;
    }
    else if (sizePh.startsWith('MDSD_dat_S')) {
      suffix = sizePh.replace('MDSD_dat_S', '');
      thsdPh = suffix ? `THSD_dat${suffix}` : 'THSD_dat';
      detailPh = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
      basicPh = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
    } 
    else if (sizePh.match(/^MDSD_dat_([A-Z]+)(\d*)$/)) {
      const match = sizePh.match(/^MDSD_dat_([A-Z]+)(\d*)$/);
      if (match) {
        const letterSuffix = match[1];
        const numberSuffix = match[2];
        thsdPh = `THSD_dat${letterSuffix}${numberSuffix}`;
        detailPh = `MDSD_dat_D_${letterSuffix}${numberSuffix}`;
        basicPh = `MDSD_dat_${letterSuffix}${numberSuffix}`;
      }
    }
    
    const loaiDatDInput = document.querySelector(`[data-ph="${detailPh}"]`);
    if (loaiDatDInput) {return;}
    const loaiDatInput = document.querySelector(`[data-ph="${basicPh}"]`);
    const syncToTHSD = (event) => {
      const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
      if (!thsdInput) {return;}
      if (thsdInput.getAttribute('data-manual-filled') === 'true') {return;}
      if (isDataFilling && thsdInput.value && thsdInput.value.trim()) {return;}
      let landCodes = [];

      if (loaiDatSInput && loaiDatSInput.value) {
        const entries = loaiDatSInput.value.split(';').map(e => e.trim()).filter(Boolean);
        landCodes = entries.map(entry => {
          const match = entry.match(/^([A-Z]+)/);
          return match ? match[1] : '';
        }).filter(Boolean);
      }
      
      if (landCodes.length === 0 && loaiDatInput && loaiDatInput.value) {
        landCodes = loaiDatInput.value.split('+').map(c => c.trim()).filter(Boolean);
      }
      
      if (landCodes.length === 0) {
        thsdInput.value = '';
        return;
      }
      
      const landTypes = window.landTypeMap || {};
      const landNames = landCodes.map(code => {
        const name = landTypes[code];
        if (code === 'ONT' || code === 'ODT') {
          return name ? `${name}: lâu dài` : `${code}: lâu dài`;
        }
        return name ? `${name}:     ` : `${code}:     `;
      });
      thsdInput.value = landNames.join('; ');
      thsdInput.dispatchEvent(new Event('input', { bubbles: true }));
      thsdInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    
    const syncToTHanCanXnhan = (event) => {
      // Determine THan_canXnhan placeholder based on suffix
      let thanCanXnhanPh = 'THan_canXnhan';
      if (suffix && suffix.startsWith('_')) {
        thanCanXnhanPh = `THan_canXnhan${suffix.replace('_', '')}`;
      } else if (suffix) {
        thanCanXnhanPh = `THan_canXnhan${suffix}`;
      }
      
      const thanCanXnhanInput = document.querySelector(`[data-ph="${thanCanXnhanPh}"]`);
      if (!thanCanXnhanInput) return;
      if (thanCanXnhanInput.getAttribute('data-manual-filled') === 'true') {return;}
      if (isDataFilling && thanCanXnhanInput.value && thanCanXnhanInput.value.trim()) {return;}
      
      let entries = [];
      
      // Get data from MDSD_dat_S (size format)
      if (loaiDatSInput && loaiDatSInput.value) {
        const sizeEntries = loaiDatSInput.value.split(';').map(e => e.trim()).filter(Boolean);
        entries = sizeEntries.map(entry => {
          const match = entry.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/);
          if (match) {
            return { code: match[1], area: match[2] };
          }
          const codeMatch = entry.match(/^([A-Z]+)$/);
          return { code: codeMatch ? codeMatch[1] : '', area: '' };
        }).filter(e => e.code);
      }
      
      // Fallback to MDSD_dat (basic format, no area)
      if (entries.length === 0 && loaiDatInput && loaiDatInput.value) {
        const codes = loaiDatInput.value.split('+').map(c => c.trim()).filter(Boolean);
        entries = codes.map(code => ({ code, area: '' }));
      }
      
      if (entries.length === 0) {
        thanCanXnhanInput.value = '';
        return;
      }
      
      const result = entries.map(entry => {
        if (entry.area) {
          return `${entry.area}m² ${entry.code} đến ngày    `;
        }
        return `${entry.code} đến ngày    `;
      });
      
      thanCanXnhanInput.value = result.join('; ');
      thanCanXnhanInput.dispatchEvent(new Event('input', { bubbles: true }));
      thanCanXnhanInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    loaiDatSInput.addEventListener('input', syncToTHSD);
    loaiDatSInput.addEventListener('change', syncToTHSD);
    loaiDatSInput.addEventListener('input', () => {
      const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
      if (thsdInput) {
        thsdInput.removeAttribute('data-manual-filled');
      }
      const thanCanXnhanPh = suffix && suffix.startsWith('_') ? `THan_canXnhan${suffix.replace('_', '')}` : (suffix ? `THan_canXnhan${suffix}` : 'THan_canXnhan');
      const thanCanXnhanInput = document.querySelector(`[data-ph="${thanCanXnhanPh}"]`);
      if (thanCanXnhanInput) {
        thanCanXnhanInput.removeAttribute('data-manual-filled');
      }
    });
    
    loaiDatSInput.addEventListener('input', syncToTHanCanXnhan);
    loaiDatSInput.addEventListener('change', syncToTHanCanXnhan);
    
    if (loaiDatInput) {
      loaiDatInput.addEventListener('input', syncToTHSD);
      loaiDatInput.addEventListener('change', syncToTHSD);
      loaiDatInput.addEventListener('input', () => {
        const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
        if (thsdInput) {
          thsdInput.removeAttribute('data-manual-filled');
        }
        const thanCanXnhanPh = suffix && suffix.startsWith('_') ? `THan_canXnhan${suffix.replace('_', '')}` : (suffix ? `THan_canXnhan${suffix}` : 'THan_canXnhan');
        const thanCanXnhanInput = document.querySelector(`[data-ph="${thanCanXnhanPh}"]`);
        if (thanCanXnhanInput) {
          thanCanXnhanInput.removeAttribute('data-manual-filled');
        }
      });
      
      loaiDatInput.addEventListener('input', syncToTHanCanXnhan);
      loaiDatInput.addEventListener('change', syncToTHanCanXnhan);
    }
    loaiDatSInput.dataset.thsdSetup = 'true';
  });
  
  const allLoaiDatInputs = document.querySelectorAll('input[data-type="land_type"]');
  allLoaiDatInputs.forEach(loaiDatInput => {
    const basicPh = loaiDatInput.getAttribute('data-ph');
    let suffix = '';
    let detailPh = 'MDSD_dat_D';
    let sizePh = 'MDSD_dat_S';
    let thsdPh = 'THSD_dat';
    const letterMatch = basicPh.match(/^MDSD_dat_([A-Z])(\d*)$/);
    if (letterMatch) {
      const letter = letterMatch[1];
      const number = letterMatch[2];
      suffix = `_${letter}${number}`;
      detailPh = `MDSD_dat${suffix}_D`;
      sizePh = `MDSD_dat${suffix}_S`;
      thsdPh = `THSD_dat${letter}${number}`;
    } 
    else if (basicPh.startsWith('MDSD_dat')) {
      suffix = basicPh.replace('MDSD_dat', '');
      detailPh = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
      sizePh = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
      thsdPh = suffix ? `THSD_dat${suffix}` : 'THSD_dat';
    }
    
    const loaiDatDInput = document.querySelector(`[data-ph="${detailPh}"]`);
    const loaiDatSInput = document.querySelector(`[data-ph="${sizePh}"]`);
    if (loaiDatDInput || loaiDatSInput) return;
    
    const syncToTHSD = (event) => {
      const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
      if (!thsdInput) return;
      if (thsdInput.getAttribute('data-manual-filled') === 'true') {return;}
      let landCodes = [];
      if (loaiDatInput && loaiDatInput.value) {
        landCodes = loaiDatInput.value.split('+').map(c => c.trim()).filter(Boolean);
      }
      
      if (landCodes.length === 0) {thsdInput.value = ''; return;}
      
      const landTypes = window.landTypeMap || {};
      const landNames = landCodes.map(code => {
        const name = landTypes[code];
        if (code === 'ONT' || code === 'ODT') {
          return name ? `${name}: lâu dài` : `${code}: lâu dài`;
        }
        return name ? `${name}:     ` : `${code}:     `;
      });
      
      thsdInput.value = landNames.join('; ');
      thsdInput.dispatchEvent(new Event('input', { bubbles: true }));
      thsdInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    
    const syncToTHanCanXnhan = (event) => {
      // Determine THan_canXnhan placeholder based on suffix
      let thanCanXnhanPh = 'THan_canXnhan';
      if (suffix && suffix.startsWith('_')) {
        thanCanXnhanPh = `THan_canXnhan${suffix.replace('_', '')}`;
      } else if (suffix) {
        thanCanXnhanPh = `THan_canXnhan${suffix}`;
      }
      
      const thanCanXnhanInput = document.querySelector(`[data-ph="${thanCanXnhanPh}"]`);
      if (!thanCanXnhanInput) return;
      if (thanCanXnhanInput.getAttribute('data-manual-filled') === 'true') {return;}
      if (isDataFilling && thanCanXnhanInput.value && thanCanXnhanInput.value.trim()) {return;}
      
      let entries = [];
      
      // Get data from MDSD_dat (basic format, no area)
      if (loaiDatInput && loaiDatInput.value) {
        const codes = loaiDatInput.value.split('+').map(c => c.trim()).filter(Boolean);
        entries = codes.map(code => ({ code, area: '' }));
      }
      
      if (entries.length === 0) {
        thanCanXnhanInput.value = '';
        return;
      }
      
      const result = entries.map(entry => {
        if (entry.area) {
          return `${entry.area}m² ${entry.code} đến ngày    `;
        }
        return `${entry.code} đến ngày    `;
      });
      
      thanCanXnhanInput.value = result.join('; ');
      thanCanXnhanInput.dispatchEvent(new Event('input', { bubbles: true }));
      thanCanXnhanInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    loaiDatInput.addEventListener('input', syncToTHSD);
    loaiDatInput.addEventListener('change', syncToTHSD);
    loaiDatInput.addEventListener('input', () => {
      const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
      if (thsdInput) {
        thsdInput.removeAttribute('data-manual-filled');
      }
      const thanCanXnhanPh = suffix && suffix.startsWith('_') ? `THan_canXnhan${suffix.replace('_', '')}` : (suffix ? `THan_canXnhan${suffix}` : 'THan_canXnhan');
      const thanCanXnhanInput = document.querySelector(`[data-ph="${thanCanXnhanPh}"]`);
      if (thanCanXnhanInput) {
        thanCanXnhanInput.removeAttribute('data-manual-filled');
      }
    });
    
    loaiDatInput.addEventListener('input', syncToTHanCanXnhan);
    loaiDatInput.addEventListener('change', syncToTHanCanXnhan);

    if (loaiDatInput.value && loaiDatInput.value.trim()) {
      syncToTHSD();
      syncToTHanCanXnhan();
    }
  });
}

function populateDynamicOptions(groupData, targetSuffix) {
  if (!groupData) {
    const loaiDatDPh = targetSuffix ? `MDSD_dat_D${targetSuffix}` : 'MDSD_dat_D';
    const loaiDatSPh = targetSuffix ? `MDSD_dat_S${targetSuffix}` : 'MDSD_dat_S';
    const loaiDatDInput = document.querySelector(`[data-ph="${loaiDatDPh}"]`);
    const loaiDatSInput = document.querySelector(`[data-ph="${loaiDatSPh}"]`);
    
    groupData = {};
    if (loaiDatDInput && loaiDatDInput.value) {
      groupData[loaiDatDPh] = loaiDatDInput.value;
    } else if (loaiDatSInput && loaiDatSInput.value) {
      groupData[loaiDatSPh] = loaiDatSInput.value;
    }
    if (Object.keys(groupData).length === 0) {return;}
  }
  
  const areas = [];
  const detailField = Object.keys(groupData).find(key => {
    const input = document.querySelector(`[data-ph="${key}"]`);
    return input && input.getAttribute('data-type') === 'land_type_detail';
  });
  
  if (detailField && groupData[detailField]) {
    const entries = groupData[detailField].split(';').map(e => e.trim()).filter(Boolean);
    entries.forEach(entry => {
      const parts = entry.split('|');
      if (parts[2] && parts[2].trim()) {
        const area = parts[2].trim();
        if (!areas.includes(area)) {areas.push(area);}
      }
    });
  }
  
  const sizeField = Object.keys(groupData).find(key => {
    const input = document.querySelector(`[data-ph="${key}"]`);
    return input && input.getAttribute('data-type') === 'land_type_size';
  });
  
  if (areas.length === 0 && sizeField && groupData[sizeField]) {
    const entries = groupData[sizeField].split(';').map(e => e.trim()).filter(Boolean);
    entries.forEach(entry => {
      const pipeMatch = entry.match(/^[A-Z]+\|(\d+(?:\.\d+)?)/i);
      if (pipeMatch) {
        const area = pipeMatch[1];
        if (!areas.includes(area)) {areas.push(area);}
      }
    });
  }
  
  if (areas.length === 0) {return;}
  
  const svPlaceholder = targetSuffix ? `SV${targetSuffix}` : 'SV';
  const svSelect = document.querySelector(`select[data-ph="${svPlaceholder}"]`);
  const svInput = document.querySelector(`input[data-ph="${svPlaceholder}"]`);
  if (svSelect && svSelect.classList.contains('dynamic-options-field')) {
    const currentValue = svSelect.value;
    svSelect.innerHTML = '<option value="">-- Chọn --</option>';
    areas.forEach(area => {
      const option = document.createElement('option');
      option.value = area;
      option.textContent = `${area}m²`;
      if (area === currentValue) {option.selected = true;}
      svSelect.appendChild(option);
    });
  }
}

function fillLandTypeFields(groupData, targetSuffix) {
  if (!groupData || Object.keys(groupData).length === 0) {return;}
  Object.keys(groupData).forEach(fieldName => {
    const value = groupData[fieldName];
    if (!value || typeof value !== 'string') return;
    const placeholder = targetSuffix ? `${fieldName}${targetSuffix}` : fieldName;
    const targetInput = document.querySelector(`[data-ph="${placeholder}"]`);
    if (!targetInput) return;
    const fieldType = targetInput.getAttribute('data-type');
    if (fieldType === 'land_type') {
      setTimeout(() => {
        const freshInput = document.querySelector(`[data-ph="${placeholder}"]`);
        if (freshInput) {
          freshInput.value = value;
          freshInput.setAttribute('value', value);
          freshInput.dispatchEvent(new Event('input', { bubbles: true }));
          freshInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, 100);
    } else if (fieldType === 'land_type_detail') {
      fillLandTypeDetailField(placeholder, value);
    } else if (fieldType === 'land_type_size') {
      fillLandTypeSizeField(placeholder, value);
    }
  });
}

function convertLoaiDatDtoS(loaiDatD) {
  const entries = loaiDatD.split(';').map(e => e.trim()).filter(Boolean);
  return entries.map(entry => {
    const parts = entry.split('|');
    const code = parts[0] ? parts[0].trim() : '';
    const area = parts[2] ? parts[2].trim() : '';
    return area ? `${code}|${area}` : code;
  }).filter(Boolean).join(';');
}

function convertLoaiDatDtoBasic(loaiDatD) {
  const entries = loaiDatD.split(';').map(e => e.trim()).filter(Boolean);
  const codes = entries.map(entry => {
    const parts = entry.split('|');
    return parts[0] ? parts[0].trim() : '';
  }).filter(Boolean);
  return codes.join('+');
}

function convertLoaiDatStoD(loaiDatS) {
  const entries = loaiDatS.split(';').map(e => e.trim()).filter(Boolean);
  return entries.map(entry => {
    const pipeMatch = entry.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/i);
    if (pipeMatch) {
      return `${pipeMatch[1]}||${pipeMatch[2]}`;
    }
    const codeMatch = entry.match(/^([A-Z]+)$/i);
    if (codeMatch) {
      return `${codeMatch[1]}||`;
    }
    return `${entry}||`;
  }).join(';');
}

function convertLoaiDatStoBasic(loaiDatS) {
  const entries = loaiDatS.split(';').map(e => e.trim()).filter(Boolean);
  const codes = entries.map(entry => {
    const pipeMatch = entry.match(/^([A-Z]+)\|/i);
    if (pipeMatch) return pipeMatch[1];
    const codeMatch = entry.match(/^([A-Z]+)$/i);
    return codeMatch ? codeMatch[1] : '';
  }).filter(Boolean);
  return codes.join('+');
}

function convertLoaiDatBasicToD(loaiDat) {
  const codes = loaiDat.split('+').map(c => c.trim()).filter(Boolean);
  return codes.map(code => `${code}||`).join(';');
}

function convertLoaiDatBasicToS(loaiDat) {
  const codes = loaiDat.split('+').map(c => c.trim()).filter(Boolean);
  return codes.join(';');
}

function fillLandTypeDetailField(placeholder, valueString) {
  if (!valueString || !valueString.trim()) return;
  const hiddenInput = document.querySelector(`input[data-ph="${placeholder}"]`);
  if (!hiddenInput) {return;}
  const container = document.querySelector(`.land-type-size-container[data-ph="${placeholder}"]`);
  if (!container) {return;}
  const isSetup = container.dataset.landTypeDetailSetup === 'true';
  if (!isSetup) {
    hiddenInput.value = valueString;
    if (window.setupLandTypeDetailInput && typeof window.setupLandTypeDetailInput === 'function') {
      const containerId = hiddenInput.id;
      if (containerId) {
        window.setupLandTypeDetailInput(container, containerId);
        container.dataset.landTypeDetailSetup = 'true';
      }
    }
  } else {
    hiddenInput.value = valueString;
    if (container.reloadLandTypeDetailValue && typeof container.reloadLandTypeDetailValue === 'function') {
      container.reloadLandTypeDetailValue();
    } else {
      hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
      hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
}

function fillLandTypeSizeField(placeholder, valueString) {
  if (!valueString || !valueString.trim()) return;
  const hiddenInput = document.querySelector(`input[data-ph="${placeholder}"]`);
  if (!hiddenInput) return;
  const container = document.querySelector(`.land-type-size-container[data-ph="${placeholder}"]`);
  if (!container) return;
  const isSetup = container.dataset.landTypeSizeSetup === 'true';
  if (!isSetup) {
    hiddenInput.value = valueString;
    if (window.setupLandTypeSizeInput && typeof window.setupLandTypeSizeInput === 'function') {
      const containerId = hiddenInput.id;
      if (containerId) {
        window.setupLandTypeSizeInput(container, containerId);
        container.dataset.landTypeSizeSetup = 'true';
      }
    }
  } else {
    hiddenInput.value = valueString;
    if (container.reloadLandTypeSizeValue && typeof container.reloadLandTypeSizeValue === 'function') {
      container.reloadLandTypeSizeValue();
    } else {
      hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
      hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
}

function generateLandTypeFormatsForSuffix(data, suffix) {
  let loaiDatKey, loaiDatSKey, loaiDatDKey;
  
  if (suffix.startsWith('_')) {
    loaiDatKey = `MDSD_dat${suffix}`;
    loaiDatSKey = `MDSD_dat${suffix}_S`;
    loaiDatDKey = `MDSD_dat${suffix}_D`;
  } else if (suffix === '') {
    loaiDatKey = 'MDSD_dat';
    loaiDatSKey = 'MDSD_dat_S';
    loaiDatDKey = 'MDSD_dat_D';
  } else {
    loaiDatKey = `MDSD_dat${suffix}`;
    loaiDatSKey = `MDSD_dat_S${suffix}`;
    loaiDatDKey = `MDSD_dat_D${suffix}`;
  }
  
  const hasLoaiDat = data.hasOwnProperty(loaiDatKey);
  const hasLoaiDatS = data.hasOwnProperty(loaiDatSKey);
  const hasLoaiDatD = data.hasOwnProperty(loaiDatDKey);
  if (!hasLoaiDat && !hasLoaiDatS && !hasLoaiDatD) {return;}
  const loaiDat = data[loaiDatKey];
  const loaiDatS = data[loaiDatSKey];
  const loaiDatD = data[loaiDatDKey];
  const hasDetailInD = loaiDatD && loaiDatD.includes('|') && loaiDatD.split(';').some(e => {
    const parts = e.split('|');
    return (parts[1] && parts[1].trim()) || (parts[2] && parts[2].trim());
  });
  
  const hasDetailInS = loaiDatS && loaiDatS.match(/\d+(?:\.\d+)?/);
  
  let sourceValue = null;
  let sourceType = null;
  
  if (hasDetailInD) {
    sourceValue = loaiDatD;
    sourceType = 'D';
  } else if (hasDetailInS) {
    sourceValue = loaiDatS;
    sourceType = 'S';
  } else if (loaiDatD && loaiDatD.trim()) {
    sourceValue = loaiDatD;
    sourceType = 'D';
  } else if (loaiDatS && loaiDatS.trim()) {
    sourceValue = loaiDatS;
    sourceType = 'S';
  } else if (loaiDat && loaiDat.trim()) {
    sourceValue = loaiDat;
    sourceType = 'basic';
  }
  
  if (!sourceValue) return;

  if (!loaiDat || !loaiDat.trim()) {
    if (sourceType === 'D') {
      data[loaiDatKey] = convertLoaiDatDtoBasic(sourceValue);
    } else if (sourceType === 'S') {
      data[loaiDatKey] = convertLoaiDatStoBasic(sourceValue);
    }
  }
  
  if (!loaiDatS || !loaiDatS.trim()) {
    if (sourceType === 'D') {
      data[loaiDatSKey] = convertLoaiDatDtoS(sourceValue);
    } else if (sourceType === 'basic') {
      data[loaiDatSKey] = convertLoaiDatBasicToS(sourceValue);
    }
  }
  
  if (!loaiDatD || !loaiDatD.trim()) {
    if (sourceType === 'S') {
      data[loaiDatDKey] = convertLoaiDatStoD(sourceValue);
    } else if (sourceType === 'basic') {
      data[loaiDatDKey] = convertLoaiDatBasicToD(sourceValue);
    }
  }
}

function generateAllLandTypeFormats(data) {
  const suffixes = new Set(); 
  
  Object.keys(data).forEach(key => {
    if (key.match(/^MDSD_dat_[SD]_[SD]/)) {return;}

    const letterSizeDetailMatch = key.match(/^MDSD_dat_([A-Z])_([SD])(\d+)$/);
    if (letterSizeDetailMatch) {
      const letter = letterSizeDetailMatch[1];
      const number = letterSizeDetailMatch[3];
      suffixes.add(`_${letter}${number}`);
      return;
    }
    
    const letterNumberMatch = key.match(/^MDSD_dat_([A-Z])(\d+)$/);
    if (letterNumberMatch) {
      const letter = letterNumberMatch[1];
      const number = letterNumberMatch[2];
      suffixes.add(`_${letter}${number}`);
      return;
    }
    
    const numericVariantMatch = key.match(/^MDSD_dat_([SD])(\d+)$/);
    if (numericVariantMatch) {
      const number = numericVariantMatch[2];
      suffixes.add(number);
      return;
    }
    
    const numericMatch = key.match(/^MDSD_dat(\d+)$/);
    if (numericMatch) {
      suffixes.add(numericMatch[1]);
      return;
    }
    
    const letterOnlyMatch = key.match(/^MDSD_dat_([A-Z])$/);
    if (letterOnlyMatch) {
      const letter = letterOnlyMatch[1];
      suffixes.add(`_${letter}`);
      return;
    }
    
    const baseVariantMatch = key.match(/^MDSD_dat_([SD])$/);
    if (baseVariantMatch) {
      suffixes.add('');
      return;
    }
    
    const noSuffixMatch = key.match(/^MDSD_dat$/);
    if (noSuffixMatch) {
      suffixes.add('');
      return;
    }
  });
  
  suffixes.forEach(suffix => {generateLandTypeFormatsForSuffix(data, suffix);});
  
  Object.keys(data).forEach(key => {
    if (key.match(/^MDSD_dat_[SD]_[SD]/)) {delete data[key];}
  });
}

window.LandTypeHandlers = {
  setupLandTypeSync,
  populateDynamicOptions,
  fillLandTypeFields,
  fillLandTypeDetailField,
  fillLandTypeSizeField,
  generateAllLandTypeFormats,
  convertLoaiDatDtoS,
  convertLoaiDatDtoBasic,
  convertLoaiDatStoD,
  convertLoaiDatStoBasic,
  convertLoaiDatBasicToD,
  convertLoaiDatBasicToS,
  convertLoaiDatDtoF: convertLoaiDatDtoS,
  convertLoaiDatFtoD: convertLoaiDatStoD,
  convertLoaiDatFtoBasic: convertLoaiDatStoBasic,
  convertLoaiDatBasicToF: convertLoaiDatBasicToS,
};