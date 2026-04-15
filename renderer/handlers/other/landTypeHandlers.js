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
    const suffix = detailPh.replace('MDSD_dat_D', '');
    const sizePh = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
    const basicPh = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
    const thsdPh = suffix ? `THSD_dat${suffix}` : 'THSD_dat';
    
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
        loaiDatSInput.dispatchEvent(new Event('change', { bubbles: true }));
        loaiDatSInput.dispatchEvent(new Event('input', { bubbles: true }));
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
        loaiDatInput.dispatchEvent(new Event('change', { bubbles: true }));
      };
      loaiDatSInput.addEventListener('input', syncFtoBasic);
      loaiDatSInput.addEventListener('change', syncFtoBasic);
    }
    
    const syncToTHSD = (event) => {
      const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
      if (!thsdInput) return;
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
        // Nếu là ONT hoặc ODT, thay khoảng trắng bằng "lâu dài"
        if (code === 'ONT' || code === 'ODT') {
          return name ? `${name}: lâu dài` : `${code}: lâu dài`;
        }
        return name ? `${name}:     ` : `${code}:     `;
      });
      
      thsdInput.value = landNames.join('; ');
      thsdInput.dispatchEvent(new Event('input', { bubbles: true }));
      thsdInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    
    const syncToVTTD = (event) => {
      const vttdPh = suffix ? `VTTD_NN${suffix}` : 'VTTD_NN';
      const vttdInput = document.querySelector(`[data-ph="${vttdPh}"]`);
      if (!vttdInput) return;
      if (isDataFilling && vttdInput.value && vttdInput.value.trim()) {return;}
      if (!loaiDatDInput || !loaiDatDInput.value) {return;}
      
      const entries = loaiDatDInput.value.split(';').map(e => e.trim()).filter(Boolean);
      const landTypes = window.landTypeMap || {};
      const vttdParts = entries.map(entry => {
        const parts = entry.split('|');
        const code = parts[0] ? parts[0].trim() : '';
        const location = parts[1] ? parts[1].trim() : '';
        if (!code || !location) return null;
        const name = landTypes[code] || code;
        return `${name}: ${location}`;
      }).filter(Boolean);
      
      if (vttdParts.length === 0) {
        vttdInput.value = '';
        return;
      }
      
      vttdInput.value = vttdParts.join('; ');
      vttdInput.dispatchEvent(new Event('input', { bubbles: true }));
      vttdInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    
    loaiDatDInput.addEventListener('input', syncToTHSD);
    loaiDatDInput.addEventListener('change', syncToTHSD);
    
    loaiDatDInput.addEventListener('input', syncToVTTD);
    loaiDatDInput.addEventListener('change', syncToVTTD);
    
    if (loaiDatSInput) {
      loaiDatSInput.addEventListener('input', syncToTHSD);
      loaiDatSInput.addEventListener('change', syncToTHSD);
    }
    
    if (loaiDatInput) {
      loaiDatInput.addEventListener('input', syncToTHSD);
      loaiDatInput.addEventListener('change', syncToTHSD);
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
    const suffix = sizePh.replace('MDSD_dat_S', '');
    const detailPh = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
    const basicPh = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
    const thsdPh = suffix ? `THSD_dat${suffix}` : 'THSD_dat';
    const loaiDatDInput = document.querySelector(`[data-ph="${detailPh}"]`);
    if (loaiDatDInput) return;
    const loaiDatInput = document.querySelector(`[data-ph="${basicPh}"]`);
    const syncToTHSD = (event) => {
      const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
      if (!thsdInput) return;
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
        // Nếu là ONT hoặc ODT, thay khoảng trắng bằng "lâu dài"
        if (code === 'ONT' || code === 'ODT') {
          return name ? `${name}: lâu dài` : `${code}: lâu dài`;
        }
        return name ? `${name}:     ` : `${code}:     `;
      });
      thsdInput.value = landNames.join('; ');
      thsdInput.dispatchEvent(new Event('input', { bubbles: true }));
      thsdInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    loaiDatSInput.addEventListener('input', syncToTHSD);
    loaiDatSInput.addEventListener('change', syncToTHSD);
    if (loaiDatInput) {
      loaiDatInput.addEventListener('input', syncToTHSD);
      loaiDatInput.addEventListener('change', syncToTHSD);
    }
  });
  
  const allLoaiDatInputs = document.querySelectorAll('input[data-type="land_type"]');
  allLoaiDatInputs.forEach(loaiDatInput => {
    const basicPh = loaiDatInput.getAttribute('data-ph');
    const suffix = basicPh.replace('MDSD_dat', '');
    const detailPh = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
    const sizePh = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
    const thsdPh = suffix ? `THSD_dat${suffix}` : 'THSD_dat';
    const loaiDatDInput = document.querySelector(`[data-ph="${detailPh}"]`);
    const loaiDatSInput = document.querySelector(`[data-ph="${sizePh}"]`);
    if (loaiDatDInput || loaiDatSInput) return;
    
    const syncToTHSD = (event) => {
      const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
      if (!thsdInput) return;
      
      if (event && !event.isTrusted) {
        if (thsdInput.value && thsdInput.value.trim()) {return;}
      }
      
      let landCodes = [];
      
      if (loaiDatInput && loaiDatInput.value) {
        landCodes = loaiDatInput.value.split('+').map(c => c.trim()).filter(Boolean);
      }
      
      if (landCodes.length === 0) {
        if (event && event.isTrusted) {thsdInput.value = '';}
        return;
      }
      
      const landTypes = window.landTypeMap || {};
      const landNames = landCodes.map(code => {
        const name = landTypes[code];
        // Nếu là ONT hoặc ODT, thay khoảng trắng bằng "lâu dài"
        if (code === 'ONT' || code === 'ODT') {
          return name ? `${name}: lâu dài` : `${code}: lâu dài`;
        }
        return name ? `${name}:     ` : `${code}:     `;
      });
      
      thsdInput.value = landNames.join('; ');
      thsdInput.dispatchEvent(new Event('input', { bubbles: true }));
      thsdInput.dispatchEvent(new Event('change', { bubbles: true }));
    };
    
    loaiDatInput.addEventListener('input', syncToTHSD);
    loaiDatInput.addEventListener('change', syncToTHSD);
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

function convertLoaiDatDtoF(loaiDatD) {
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

function convertLoaiDatFtoD(loaiDatS) {
  const entries = loaiDatS.split(';').map(e => e.trim()).filter(Boolean);
  return entries.map(entry => {
    const pipeMatch = entry.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/i);
    if (pipeMatch) {return `${pipeMatch[1]}||${pipeMatch[2]}`;}
    const codeMatch = entry.match(/^([A-Z]+)$/i);
    if (codeMatch) {return `${codeMatch[1]}||`;}
    return `${entry}||`;
  }).join(';');
}

function convertLoaiDatFtoBasic(loaiDatS) {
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

function convertLoaiDatBasicToF(loaiDat) {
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
  const loaiDatKey = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
  const loaiDatSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
  const loaiDatDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
  const hasLoaiDat = data.hasOwnProperty(loaiDatKey);
  const hasLoaiDatF = data.hasOwnProperty(loaiDatSKey);
  const hasLoaiDatD = data.hasOwnProperty(loaiDatDKey);
  if (!hasLoaiDat && !hasLoaiDatF && !hasLoaiDatD) {return;}
  const loaiDat = data[loaiDatKey];
  const loaiDatS = data[loaiDatSKey];
  const loaiDatD = data[loaiDatDKey];
  const hasDetailInD = loaiDatD && loaiDatD.includes('|') && loaiDatD.split(';').some(e => {
    const parts = e.split('|');
    return (parts[1] && parts[1].trim()) || (parts[2] && parts[2].trim());
  });
  
  const hasDetailInF = loaiDatS && loaiDatS.match(/\d+(?:\.\d+)?/);
  let sourceValue = null;
  let sourceType = null;
  
  if (hasDetailInD) {
    sourceValue = loaiDatD;
    sourceType = 'D';
  } else if (hasDetailInF) {
    sourceValue = loaiDatS;
    sourceType = 'F';
  } else if (loaiDatD && loaiDatD.trim()) {
    sourceValue = loaiDatD;
    sourceType = 'D';
  } else if (loaiDatS && loaiDatS.trim()) {
    sourceValue = loaiDatS;
    sourceType = 'F';
  } else if (loaiDat && loaiDat.trim()) {
    sourceValue = loaiDat;
    sourceType = 'basic';
  }
  
  if (!sourceValue) return;
  
  if (!loaiDat || !loaiDat.trim()) {
    if (sourceType === 'D') {
      data[loaiDatKey] = convertLoaiDatDtoBasic(sourceValue);
    } else if (sourceType === 'F') {
      data[loaiDatKey] = convertLoaiDatFtoBasic(sourceValue);
    }
  }
  
  if (!loaiDatS || !loaiDatS.trim()) {
    if (sourceType === 'D') {
      data[loaiDatSKey] = convertLoaiDatDtoF(sourceValue);
    } else if (sourceType === 'basic') {
      data[loaiDatSKey] = convertLoaiDatBasicToF(sourceValue);
    }
  }
  
  if (!loaiDatD || !loaiDatD.trim()) {
    if (sourceType === 'F') {
      data[loaiDatDKey] = convertLoaiDatFtoD(sourceValue);
    } else if (sourceType === 'basic') {
      data[loaiDatDKey] = convertLoaiDatBasicToD(sourceValue);
    }
  }
}

function generateAllLandTypeFormats(data) {
  const suffixes = new Set(['']); 
  Object.keys(data).forEach(key => {
    const match = key.match(/^MDSD_dat(_[SD])?(\d+)$/);
    if (match && match[2]) {suffixes.add(match[2]);}
  });
  suffixes.forEach(suffix => {generateLandTypeFormatsForSuffix(data, suffix);});
}

window.LandTypeHandlers = {
  setupLandTypeSync,
  populateDynamicOptions,
  fillLandTypeFields,
  fillLandTypeDetailField,
  fillLandTypeSizeField,
  generateAllLandTypeFormats,
  convertLoaiDatDtoF,
  convertLoaiDatDtoBasic,
  convertLoaiDatFtoD,
  convertLoaiDatFtoBasic,
  convertLoaiDatBasicToD,
  convertLoaiDatBasicToF,
};