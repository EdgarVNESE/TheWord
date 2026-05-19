const THAN_CAN_XNHAN_SKIP_CODES = new Set(['ONT', 'ODT']);

function formatThanCanXnhanValue(entries) {
  const filtered = entries.filter(e => e.code && !THAN_CAN_XNHAN_SKIP_CODES.has(e.code));
  if (filtered.length === 0) return '';
  const parts = filtered.map(entry => entry.area ? `${entry.area}m² ${entry.code}` : entry.code);
  return `${parts.join(' + ')} đến ngày    `;
}

function thanCanXnhanPlaceholderFromSuffix(suffix) {
  if (!suffix) return 'THan_canXnhan';
  if (suffix.startsWith('_')) return `THan_canXnhan${suffix.replace('_', '')}`;
  return `THan_canXnhan${suffix}`;
}

function landCodesFromDetailValue(detailValue) {
  if (!detailValue) return [];
  return detailValue.split(';').map(e => e.trim()).filter(Boolean).map(entry => {
    const parts = entry.split('|');
    return parts[0] ? parts[0].trim() : '';
  }).filter(Boolean);
}

function landCodesFromSizeValue(sizeValue) {
  if (!sizeValue) return [];
  return sizeValue.split(';').map(e => e.trim()).filter(Boolean).map(entry => {
    const match = entry.match(/^([A-Z]+)/);
    return match ? match[1] : '';
  }).filter(Boolean);
}

function landCodesFromBasicValue(basicValue) {
  if (!basicValue) return [];
  return basicValue.split('+').map(c => c.trim()).filter(Boolean);
}

function collectLandCodesDetailSizeBasic(loaiDatDInput, loaiDatSInput, loaiDatInput) {
  let landCodes = [];
  if (loaiDatDInput?.value) {
    landCodes = landCodesFromDetailValue(loaiDatDInput.value);
  }
  if (landCodes.length === 0 && loaiDatSInput?.value) {
    landCodes = landCodesFromSizeValue(loaiDatSInput.value);
  }
  if (landCodes.length === 0 && loaiDatInput?.value) {
    landCodes = landCodesFromBasicValue(loaiDatInput.value);
  }
  return landCodes;
}

function collectLandCodesSizeBasic(loaiDatSInput, loaiDatInput) {
  let landCodes = [];
  if (loaiDatSInput?.value) {
    landCodes = landCodesFromSizeValue(loaiDatSInput.value);
  }
  if (landCodes.length === 0 && loaiDatInput?.value) {
    landCodes = landCodesFromBasicValue(loaiDatInput.value);
  }
  return landCodes;
}

function formatThsdValueFromLandCodes(landCodes) {
  const landTypes = window.landTypeMap || {};
  return landCodes.map(code => {
    const name = landTypes[code];
    if (code === 'ONT' || code === 'ODT') {
      return name ? `${name}: lâu dài` : `${code}: lâu dài`;
    }
    return name ? `${name}:     ` : `${code}:     `;
  }).join('; ');
}

function writeThsdField(thsdPh, landCodes, { isDataFilling, gateOnDataFilling }) {
  const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
  if (!thsdInput) return;
  if (thsdInput.getAttribute('data-manual-filled') === 'true') return;
  if (gateOnDataFilling && isDataFilling && thsdInput.value && thsdInput.value.trim()) return;
  if (!landCodes.length) {
    thsdInput.value = '';
    return;
  }
  thsdInput.value = formatThsdValueFromLandCodes(landCodes);
  thsdInput.dispatchEvent(new Event('input', { bubbles: true }));
  thsdInput.dispatchEvent(new Event('change', { bubbles: true }));
}

function parseDetailFormatToThanEntries(detailValue) {
  if (!detailValue) return [];
  return detailValue.split(';').map(e => e.trim()).filter(Boolean).map(entry => {
    const parts = entry.split('|');
    const code = parts[0] ? parts[0].trim() : '';
    const area = parts[2] ? parts[2].trim() : '';
    return { code, area };
  }).filter(e => e.code);
}

function parseSizeFormatToThanEntries(sizeValue) {
  if (!sizeValue) return [];
  return sizeValue.split(';').map(e => e.trim()).filter(Boolean).map(entry => {
    const match = entry.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/);
    if (match) return { code: match[1], area: match[2] };
    const codeMatch = entry.match(/^([A-Z]+)$/);
    return { code: codeMatch ? codeMatch[1] : '', area: '' };
  }).filter(e => e.code);
}

function parseBasicFormatToThanEntries(basicValue) {
  if (!basicValue) return [];
  return basicValue.split('+').map(c => c.trim()).filter(Boolean).map(code => ({ code, area: '' }));
}

function collectThanEntriesDetailSizeBasic(loaiDatDInput, loaiDatSInput, loaiDatInput) {
  let entries = [];
  if (loaiDatDInput?.value) {
    entries = parseDetailFormatToThanEntries(loaiDatDInput.value);
  }
  if (entries.length === 0 && loaiDatSInput?.value) {
    entries = parseSizeFormatToThanEntries(loaiDatSInput.value);
  }
  if (entries.length === 0 && loaiDatInput?.value) {
    entries = parseBasicFormatToThanEntries(loaiDatInput.value);
  }
  return entries;
}

function collectThanEntriesSizeBasic(loaiDatSInput, loaiDatInput) {
  let entries = [];
  if (loaiDatSInput?.value) {
    entries = parseSizeFormatToThanEntries(loaiDatSInput.value);
  }
  if (entries.length === 0 && loaiDatInput?.value) {
    entries = parseBasicFormatToThanEntries(loaiDatInput.value);
  }
  return entries;
}

function writeThanCanXnhanField({ suffix, isDataFilling, entries }) {
  const thanCanXnhanInput = document.querySelector(`[data-ph="${thanCanXnhanPlaceholderFromSuffix(suffix)}"]`);
  if (!thanCanXnhanInput) return;
  if (thanCanXnhanInput.getAttribute('data-manual-filled') === 'true') return;
  if (isDataFilling && thanCanXnhanInput.value && thanCanXnhanInput.value.trim()) return;
  if (!entries.length) {
    thanCanXnhanInput.value = '';
    return;
  }
  thanCanXnhanInput.value = formatThanCanXnhanValue(entries);
  thanCanXnhanInput.dispatchEvent(new Event('input', { bubbles: true }));
  thanCanXnhanInput.dispatchEvent(new Event('change', { bubbles: true }));
}

function clearThsdAndThanManualFlags(thsdPh, suffix) {
  const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
  if (thsdInput) thsdInput.removeAttribute('data-manual-filled');
  const thanInput = document.querySelector(`[data-ph="${thanCanXnhanPlaceholderFromSuffix(suffix)}"]`);
  if (thanInput) thanInput.removeAttribute('data-manual-filled');
}

function attachLandTypeDerivedFieldListeners(element, { thsdPh, suffix, isDataFilling, getLandCodes, getThanEntries, gateThsdOnDataFilling }) {
  if (!element) return;
  const syncToTHSD = () => writeThsdField(thsdPh, getLandCodes(), { isDataFilling, gateOnDataFilling: gateThsdOnDataFilling });
  const syncToTHanCanXnhan = () => writeThanCanXnhanField({ suffix, isDataFilling, entries: getThanEntries() });
  const clearManual = () => clearThsdAndThanManualFlags(thsdPh, suffix);
  element.addEventListener('input', syncToTHSD);
  element.addEventListener('change', syncToTHSD);
  element.addEventListener('input', clearManual);
  element.addEventListener('input', syncToTHanCanXnhan);
  element.addEventListener('change', syncToTHanCanXnhan);
}

function setupLandTypeSync() {
  const skipLandFields = window.stateManager.getRenderDataStructures()?.skipLandFields || new Set();
  const allLoaiDatDInputs = document.querySelectorAll('input[data-type="land_type_detail"]');
  let isDataFilling = false;
  let isSyncing = false; // Global flag to prevent circular sync
  
  window.addEventListener('data-filled', () => {
    isDataFilling = true;
    setTimeout(() => { isDataFilling = false; }, 200);
  });

  allLoaiDatDInputs.forEach(loaiDatDInput => {
    const detailPh = loaiDatDInput.getAttribute('data-ph');
    const { suffix, sizePh, basicPh, thsdPh } = window.OtherHelpers.SuffixHelpers.extractLandTypeSuffix(detailPh);

    loaiDatDInput.addEventListener('focus', () => { loaiDatDInput.removeAttribute('data-synced-from'); });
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
      loaiDatSInput.addEventListener('focus', () => { loaiDatSInput.removeAttribute('data-synced-from'); });

      const syncDtoS = () => {
        if (isSyncing) return; // Prevent circular sync
        const value = loaiDatDInput.value;
        if (!value) return;
        
        // Prevent circular sync
        const syncedFrom = loaiDatDInput.getAttribute('data-synced-from');
        if (syncedFrom === sizePh) {
          loaiDatDInput.removeAttribute('data-synced-from');
          return;
        }

        isSyncing = true;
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
        setTimeout(() => { isSyncing = false; }, 0);
      };

      const syncStoBasicAndDetail = () => {
        if (isSyncing) return; // Prevent circular sync
        const value = loaiDatSInput.value;
        if (!value) return;
        
        // Prevent circular sync
        const syncedFrom = loaiDatSInput.getAttribute('data-synced-from');
        if (syncedFrom === basicPh || syncedFrom === detailPh) {
          loaiDatSInput.removeAttribute('data-synced-from');
          return;
        }

        isSyncing = true;
        const entries = value.split(';').map(e => e.trim()).filter(Boolean);
        const codes = entries.map(entry => {
          const match = entry.match(/^([A-Z]+)/);
          return match ? match[1] : '';
        }).filter(Boolean);
        const syncSource = loaiDatSInput.getAttribute('data-synced-from') || sizePh;
        const basicValue = codes.join('+');
        if (loaiDatInput) {
          loaiDatInput.value = basicValue;
          loaiDatInput.setAttribute('data-synced-from', syncSource);
          window.OtherHelpers.EventHelpers.dispatchChange(loaiDatInput);
        }
        if (loaiDatDInput) {
          const detailValue = entries.map(entry => {
            const pipeMatch = entry.match(/^([A-Z]+)\|?(\d+(?:\.\d+)?)?$/);
            if (pipeMatch) {
              const code = pipeMatch[1];
              const area = pipeMatch[2] || '';
              return area ? `${code}||${area}` : `${code}||`;
            }
            return `${entry}||`;
          }).join(';');
          loaiDatDInput.value = detailValue;
          loaiDatDInput.setAttribute('data-synced-from', syncSource);
          window.OtherHelpers.EventHelpers.dispatchInputChange(loaiDatDInput);
        }
        setTimeout(() => { isSyncing = false; }, 0);
      };

      const syncDtoBasic = () => {
        if (isSyncing) return; // Prevent circular sync
        const value = loaiDatDInput.value;
        if (!value) return;
        
        // Prevent circular sync
        const syncedFrom = loaiDatDInput.getAttribute('data-synced-from');
        if (syncedFrom === basicPh) {
          loaiDatDInput.removeAttribute('data-synced-from');
          return;
        }
        
        isSyncing = true;
        const entries = value.split(';').map(e => e.trim()).filter(Boolean);
        const codes = entries.map(entry => {
          const parts = entry.split('|');
          return parts[0] ? parts[0].trim() : '';
        }).filter(Boolean);
        
        if (loaiDatInput) {
          loaiDatInput.value = codes.join('+');
          loaiDatInput.setAttribute('data-synced-from', detailPh);
          window.OtherHelpers.EventHelpers.dispatchChange(loaiDatInput);
        }
        setTimeout(() => { isSyncing = false; }, 0);
      };

      loaiDatDInput.addEventListener('input', syncDtoS);
      loaiDatDInput.addEventListener('change', syncDtoS);
      loaiDatDInput.addEventListener('input', syncDtoBasic);
      loaiDatDInput.addEventListener('change', syncDtoBasic);
      loaiDatSInput.addEventListener('input', syncStoBasicAndDetail);
      loaiDatSInput.addEventListener('change', syncStoBasicAndDetail);
    }

    if (loaiDatSInput && loaiDatInput) {
      loaiDatInput.addEventListener('focus', () => { loaiDatInput.removeAttribute('data-synced-from'); });

      const syncBasicToS = () => {
        if (isSyncing) return; // Prevent circular sync
        const value = loaiDatInput.value;
        if (!value) return;
        
        // Prevent circular sync
        const syncedFrom = loaiDatInput.getAttribute('data-synced-from');
        if (syncedFrom === sizePh) {
          loaiDatInput.removeAttribute('data-synced-from');
          return;
        }

        isSyncing = true;
        const codes = value.split('+').map(c => c.trim()).filter(Boolean);
        loaiDatSInput.value = codes.join(';');
        loaiDatSInput.setAttribute('data-synced-from', basicPh);
        window.OtherHelpers.EventHelpers.dispatchInputChange(loaiDatSInput);
        setTimeout(() => { isSyncing = false; }, 0);
      };

      const syncBasicToD = () => {
        if (isSyncing) return; // Prevent circular sync
        const value = loaiDatInput.value;
        if (!value) return;
        
        // Prevent circular sync
        const syncedFrom = loaiDatInput.getAttribute('data-synced-from');
        if (syncedFrom === detailPh) {
          loaiDatInput.removeAttribute('data-synced-from');
          return;
        }

        isSyncing = true;
        const codes = value.split('+').map(c => c.trim()).filter(Boolean);
        const detailValue = codes.map(code => `${code}||`).join(';');
        if (loaiDatDInput) {
          loaiDatDInput.value = detailValue;
          loaiDatDInput.setAttribute('data-synced-from', basicPh);
          window.OtherHelpers.EventHelpers.dispatchInputChange(loaiDatDInput);
        }
        setTimeout(() => { isSyncing = false; }, 0);
      };

      loaiDatInput.addEventListener('input', syncBasicToS);
      loaiDatInput.addEventListener('change', syncBasicToS);
      loaiDatInput.addEventListener('input', syncBasicToD);
      loaiDatInput.addEventListener('change', syncBasicToD);
    }

    const getLandCodes = () => collectLandCodesDetailSizeBasic(loaiDatDInput, loaiDatSInput, loaiDatInput);
    const getThanEntries = () => collectThanEntriesDetailSizeBasic(loaiDatDInput, loaiDatSInput, loaiDatInput);
    const syncOpts = { thsdPh, suffix, isDataFilling, getLandCodes, getThanEntries, gateThsdOnDataFilling: true };
    attachLandTypeDerivedFieldListeners(loaiDatDInput, syncOpts);
    if (loaiDatSInput) attachLandTypeDerivedFieldListeners(loaiDatSInput, syncOpts);
    if (loaiDatInput) attachLandTypeDerivedFieldListeners(loaiDatInput, syncOpts);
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
    if (loaiDatSInput.dataset.thsdSetup === 'true') { return; }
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
    } else if (sizePh.startsWith('MDSD_dat_S')) {
      suffix = sizePh.replace('MDSD_dat_S', '');
      thsdPh = suffix ? `THSD_dat${suffix}` : 'THSD_dat';
      detailPh = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
      basicPh = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
    } else if (sizePh.match(/^MDSD_dat_([A-Z]+)(\d*)$/)) {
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
    if (loaiDatDInput) { return; }
    const loaiDatInput = document.querySelector(`[data-ph="${basicPh}"]`);
    const getLandCodes = () => collectLandCodesSizeBasic(loaiDatSInput, loaiDatInput);
    const getThanEntries = () => collectThanEntriesSizeBasic(loaiDatSInput, loaiDatInput);
    const syncOpts = { thsdPh, suffix, isDataFilling, getLandCodes, getThanEntries, gateThsdOnDataFilling: true };
    attachLandTypeDerivedFieldListeners(loaiDatSInput, syncOpts);
    if (loaiDatInput) attachLandTypeDerivedFieldListeners(loaiDatInput, syncOpts);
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
    } else if (basicPh.startsWith('MDSD_dat')) {
      suffix = basicPh.replace('MDSD_dat', '');
      detailPh = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
      sizePh = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
      thsdPh = suffix ? `THSD_dat${suffix}` : 'THSD_dat';
    }

    const loaiDatDInput = document.querySelector(`[data-ph="${detailPh}"]`);
    const loaiDatSInput = document.querySelector(`[data-ph="${sizePh}"]`);
    if (loaiDatDInput || loaiDatSInput) return;

    const getLandCodes = () => (loaiDatInput.value ? landCodesFromBasicValue(loaiDatInput.value) : []);
    const getThanEntries = () => (loaiDatInput.value ? parseBasicFormatToThanEntries(loaiDatInput.value) : []);
    const syncOpts = { thsdPh, suffix, isDataFilling, getLandCodes, getThanEntries, gateThsdOnDataFilling: false };
    attachLandTypeDerivedFieldListeners(loaiDatInput, syncOpts);

    if (loaiDatInput.value && loaiDatInput.value.trim()) {
      writeThsdField(thsdPh, getLandCodes(), { isDataFilling, gateOnDataFilling: false });
      writeThanCanXnhanField({ suffix, isDataFilling, entries: getThanEntries() });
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
    if (Object.keys(groupData).length === 0) { return; }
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
        if (!areas.includes(area)) { areas.push(area); }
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
        if (!areas.includes(area)) { areas.push(area); }
      }
    });
  }

  if (areas.length === 0) { return; }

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
      if (area === currentValue) { option.selected = true; }
      svSelect.appendChild(option);
    });
  }
}

function fillLandTypeFields(groupData, targetSuffix) {
  if (!groupData || Object.keys(groupData).length === 0) { return; }
  
  Object.keys(groupData).forEach(fieldName => {
    const value = groupData[fieldName];
    if (!value || typeof value !== 'string') return;
    
    // Storage already has no suffix, just apply targetSuffix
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
      setTimeout(() => {
        const freshInput = document.querySelector(`[data-ph="${placeholder}"]`);
        if (freshInput) {
          freshInput.dispatchEvent(new Event('input', { bubbles: true }));
          freshInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, 0);
    } else if (fieldType === 'land_type_size') {
      fillLandTypeSizeField(placeholder, value);
      setTimeout(() => {
        const freshInput = document.querySelector(`[data-ph="${placeholder}"]`);
        if (freshInput) {
          freshInput.dispatchEvent(new Event('input', { bubbles: true }));
          freshInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, 0);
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
  return landCodesFromDetailValue(loaiDatD).join('+');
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
  if (!hiddenInput) return;
  const container = document.querySelector(`.land-type-size-container[data-ph="${placeholder}"]`);
  if (!container) return;
  const isSetup = container.dataset.landTypeDetailSetup === 'true';
  hiddenInput.value = valueString;
  hiddenInput.setAttribute('value', valueString);
  const dispatchDerive = () => {
    hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
    hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
    if (container.reloadLandTypeDetailValue && typeof container.reloadLandTypeDetailValue === 'function') {
      container.reloadLandTypeDetailValue();
    }
  };
  if (!isSetup) {
    if (window.setupLandTypeDetailInput && typeof window.setupLandTypeDetailInput === 'function') {
      const containerId = hiddenInput.id;
      if (containerId) {
        window.setupLandTypeDetailInput(container, containerId);
        container.dataset.landTypeDetailSetup = 'true';
      }
    }
    dispatchDerive();
  } else {
    dispatchDerive();
  }
}

function fillLandTypeSizeField(placeholder, valueString) {
  if (!valueString || !valueString.trim()) return;
  const hiddenInput = document.querySelector(`input[data-ph="${placeholder}"]`);
  if (!hiddenInput) return;
  const container = document.querySelector(`.land-type-size-container[data-ph="${placeholder}"]`);
  if (!container) return;
  const isSetup = container.dataset.landTypeSizeSetup === 'true';
  hiddenInput.value = valueString;
  hiddenInput.setAttribute('value', valueString);
  const dispatchDerive = () => {
    hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
    hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
    if (container.reloadLandTypeSizeValue && typeof container.reloadLandTypeSizeValue === 'function') {
      container.reloadLandTypeSizeValue();
    }
  };
  if (!isSetup) {
    if (window.setupLandTypeSizeInput && typeof window.setupLandTypeSizeInput === 'function') {
      const containerId = hiddenInput.id;
      if (containerId) {
        window.setupLandTypeSizeInput(container, containerId);
        container.dataset.landTypeSizeSetup = 'true';
      }
    }
    dispatchDerive();
  } else {
    dispatchDerive();
  }
}

function generateLandTypeFormatsForSuffix(data, suffix) {
  const isNumericSuffix = /^\d+$/.test(suffix);
  const loaiDatKey = isNumericSuffix ? `MDSD_dat${suffix}` : suffix.startsWith('_') ? `MDSD_dat${suffix}` : 'MDSD_dat';
  const loaiDatSKey = isNumericSuffix ? `MDSD_dat_S${suffix}` : suffix.startsWith('_') ? `MDSD_dat${suffix}_S` : 'MDSD_dat_S';
  const loaiDatDKey = isNumericSuffix ? `MDSD_dat_D${suffix}` : suffix.startsWith('_') ? `MDSD_dat${suffix}_D` : 'MDSD_dat_D';

  const hasLoaiDat = Object.prototype.hasOwnProperty.call(data, loaiDatKey);
  const hasLoaiDatS = Object.prototype.hasOwnProperty.call(data, loaiDatSKey);
  const hasLoaiDatD = Object.prototype.hasOwnProperty.call(data, loaiDatDKey);
  if (!hasLoaiDat && !hasLoaiDatS && !hasLoaiDatD) return;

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
  // Prioritize S format when it has area information (most detailed)
  if (hasDetailInS) {
    sourceValue = loaiDatS;
    sourceType = 'S';
  } else if (hasDetailInD) {
    sourceValue = loaiDatD;
    sourceType = 'D';
  } else if (loaiDatS && loaiDatS.trim()) {
    sourceValue = loaiDatS;
    sourceType = 'S';
  } else if (loaiDatD && loaiDatD.trim()) {
    sourceValue = loaiDatD;
    sourceType = 'D';
  } else if (loaiDat && loaiDat.trim()) {
    sourceValue = loaiDat;
    sourceType = 'basic';
  }

  if (!sourceValue) return;

  // Always regenerate from source to ensure consistency
  if (sourceType === 'S') {
    data[loaiDatKey] = convertLoaiDatStoBasic(sourceValue);
    data[loaiDatDKey] = convertLoaiDatStoD(sourceValue);
  } else if (sourceType === 'D') {
    data[loaiDatKey] = convertLoaiDatDtoBasic(sourceValue);
    data[loaiDatSKey] = convertLoaiDatDtoS(sourceValue);
  } else if (sourceType === 'basic') {
    data[loaiDatSKey] = convertLoaiDatBasicToS(sourceValue);
    if (!isNumericSuffix) {
      data[loaiDatDKey] = convertLoaiDatBasicToD(sourceValue);
    }
  }
}

function generateAllLandTypeFormats(data) {
  const suffixes = new Set();

  Object.keys(data).forEach((key) => {
    if (key.match(/^MDSD_dat_[SD]_[SD]/)) return;
    
    // Check base fields first (no suffix)
    if (key === 'MDSD_dat' || key === 'MDSD_dat_S' || key === 'MDSD_dat_D') {
      suffixes.add('');
      return;
    }
    
    const numericVariantMatch = key.match(/^MDSD_dat_([SD])(\d+)$/);
    if (numericVariantMatch) {
      suffixes.add(numericVariantMatch[2]);
       return;
    }

    const numericMatch = key.match(/^MDSD_dat(\d+)$/);
    if (numericMatch) {
      suffixes.add(numericMatch[1]);
      return;
    }
   
   const letterSizeDetailMatch = key.match(/^MDSD_dat_([A-Z])_([SD])(\d+)$/);
    if (letterSizeDetailMatch) {
      suffixes.add(`_${letterSizeDetailMatch[1]}${letterSizeDetailMatch[3]}`);
      return;
    }

    const letterNumberMatch = key.match(/^MDSD_dat_([A-Z])(\d+)$/);
    if (letterNumberMatch) {
      suffixes.add(`_${letterNumberMatch[1]}${letterNumberMatch[2]}`);
       return;
    }

    const letterOnlyMatch = key.match(/^MDSD_dat_([A-Z])$/);
    if (letterOnlyMatch) {
      suffixes.add(`_${letterOnlyMatch[1]}`);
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

  // Sort suffixes to process base fields ('') first, then numeric suffixes in order
  const sortedSuffixes = Array.from(suffixes).sort((a, b) => {
    if (a === '') return -1;  // Base fields first
    if (b === '') return 1;
    // For numeric suffixes, sort numerically
    const aNum = parseInt(a.replace(/^_[A-Z]/, ''), 10);
    const bNum = parseInt(b.replace(/^_[A-Z]/, ''), 10);
    if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum;
    return a.localeCompare(b);
  });

  sortedSuffixes.forEach((suffix) => {
    generateLandTypeFormatsForSuffix(data, suffix);
  });

  Object.keys(data).forEach((key) => {
    if (key.match(/^MDSD_dat_[SD]_[SD]/)) delete data[key];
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
