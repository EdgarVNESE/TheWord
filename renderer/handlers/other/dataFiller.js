function clearFormFieldsSilently(targetSuffix, groupData) {
  const preservedState = {
    reusedGroups: window.stateManager ? new Set(window.stateManager.getReusedGroups()) : new Set(),
    reusedGroupSources: window.stateManager ? new Map(window.stateManager.getReusedGroupSources()) : new Map()
  };
  
  let groupType = null;
  if (groupData) {
    if (groupData.Name || groupData.CCCD || groupData.GT) {
      groupType = 'MEN';
    } else if (groupData.GCN_so || groupData.S_vaoso || groupData.TDS || groupData.TBD) {
      groupType = 'INFO';
    } else if (groupData.Loai_ctrong || groupData.MDSD_nha || groupData.TSGLVD) {
      groupType = 'ASSET';
    } else if (groupData.SLA || groupData.CTDV) {
      groupType = 'CONTRACT';
    } else if (groupData.Kinh_Gui || groupData.NamePG || groupData.Chuc_Vu) {
      groupType = 'HOME';
    }
  }
  
  if (!groupType) {return;}
  
  let subgroupContainer = null;
  const allSubgroups = document.querySelectorAll('.form-subgroup');
  for (const subgroup of allSubgroups) {
    const subgroupId = subgroup.getAttribute('data-subgroup-id');
    const expectedId = targetSuffix ? `${groupType}${targetSuffix}` : groupType;
    if (subgroupId === expectedId) {subgroupContainer = subgroup;break;}
  }
  
  if (!subgroupContainer) {return;}
  
  const fields = subgroupContainer.querySelectorAll('[data-ph]');
  fields.forEach(field => {
    const fieldType = field.getAttribute('data-type');
    const placeholder = field.getAttribute('data-ph');
    
    if (targetSuffix) {
      if (!placeholder.endsWith(targetSuffix)) {return;}
    } else {
      if (/\d+$/.test(placeholder)) {return;}
    }
    
    if (window.OtherHelpers.FieldTypeHelpers.isSkippableField(fieldType)) {return;}
    if (fieldType === 'land_price_ref') {
      field.value = '';
      const displayContainer = document.getElementById(`${field.id}_display`);
      if (displayContainer) {
        displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Click để chọn từ bảng giá đất...</span>';
      }
      if (field.dataset.landPriceData) {field.dataset.landPriceData = JSON.stringify([]);}
      window.OtherHelpers.EventHelpers.dispatchChange(field);
      return;
    }
    
    if (fieldType === 'price_land') {
      field.value = '';
      const displayContainer = document.getElementById(`${field.id}_display`);
      if (displayContainer) {
        displayContainer.innerHTML = '<span class="price-land-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Giá trị tự động từ bảng giá đất</span>';
      }
      window.OtherHelpers.EventHelpers.dispatchInputChange(field);
      return;
    }
    
    if (fieldType === 'multi-date') {
      field.value = '[]';
      const chipsContainer = document.getElementById(`${field.id}_chips`);
      if (chipsContainer) {chipsContainer.innerHTML = '';}
      return;
    }
  
    if (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA') {
      field.value = '';
      if (field._flatpickr) {field._flatpickr.clear();}
    } else if (field.tagName === 'SELECT') {
      field.selectedIndex = 0;
    }
  });
  
  const addressGroups = subgroupContainer.querySelectorAll('.address-group');
  addressGroups.forEach(group => {
    const inputs = group.querySelectorAll('input');
    inputs.forEach(input => {
      input.value = '';
      input.disabled = input.getAttribute('data-level') !== 'province';
      if (input._addressSetup) {
        input._addressSetup.selectedProvince = null;
        input._addressSetup.selectedWard = null;
      }
    });
  });
  
  if (window.stateManager) {
    window.stateManager.state.reusedGroups = preservedState.reusedGroups;
    window.stateManager.state.reusedGroupSources = preservedState.reusedGroupSources;
  }
}

function fillFormWithMenData(groupData, targetSuffix) {
  clearFormFieldsSilently(targetSuffix, groupData);
  const fillEvent = new CustomEvent('ht-data-filled', { detail: { groupData, targetSuffix } });
  window.dispatchEvent(fillEvent);
  
  Object.keys(groupData).forEach(fieldName => {
    const value = groupData[fieldName];
    const placeholder = window.OtherHelpers.SuffixHelpers.buildPlaceholder(fieldName, targetSuffix);
    const addressGroup = document.querySelector(`.address-group[data-ph="${placeholder}"]`);
    if (addressGroup && value && typeof value === 'string') {
      fillAddressField(placeholder, value);
      return;
    }
    
    const fieldInput = document.querySelector(`[data-ph="${placeholder}"]`);
    const fieldType = fieldInput?.getAttribute('data-type');
    
    if (window.OtherHelpers.FieldTypeHelpers.isLandTypeField(fieldType)) {return;}
    if (fieldType === 'ht_field') {
      if (window.fillChiaLDField && value) window.fillChiaLDField(placeholder, value);
      return;
    }
    if (fieldType === 'land_price_ref') {return;}
    if (fieldType === 'price_land') {
      if (fieldInput) {
        fieldInput.value = value || '';
        window.OtherHelpers.EventHelpers.dispatchInputChange(fieldInput);
      }
      return;
    }
    const element = document.querySelector(`[data-ph="${placeholder}"]`);
    
    if (element) {
      let cleanValue = value;
      if (fieldName.includes('MST') && typeof value === 'string') {
        cleanValue = value.replace(/\./g, '');
      } else if (fieldName.includes('SDT') && typeof value === 'string') {
        cleanValue = value.replace(/\./g, '');
      }
      
      if (element.classList.contains('datetime-picker')) {
        const match = cleanValue.match(/^(\d{1,2}):(\d{1,2})\s*-\s*(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (match) {
          const [, hour, minute, day, month, year] = match;
          element.value = cleanValue;
          if (element._flatpickr) {
            const date = new Date(year, parseInt(month) - 1, day, hour, minute);
            element._flatpickr.setDate(date, false);
          }
        }
      } else {
        element.value = cleanValue;
      }
      
      if (element.classList.contains('date-picker')) {
        const cv = String(cleanValue ?? '').trim();
        const isYearOnly = /^\d{4}$/.test(cv);
        if (isYearOnly && element._flatpickr) {
          element._flatpickr.destroy();
          delete element._flatpickr;
        } else if (!isYearOnly) {
          const dm = cv.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
          if (dm && element._flatpickr) {
            const d = new Date(parseInt(dm[3], 10), parseInt(dm[2], 10) - 1, parseInt(dm[1], 10));
            if (!isNaN(d.getTime())) {
              element._flatpickr.setDate(d, false);
            }
          }
        }
      }

      if (fieldType === 'multi-date') {
        let dates = [];
        if (typeof cleanValue === 'string') {
          if (cleanValue.startsWith('[')) {
            try {
              dates = JSON.parse(cleanValue);
            } catch (e) {
              dates = cleanValue.split(',').map(d => d.trim()).filter(Boolean);
            }
          } else {
            dates = cleanValue.split(',').map(d => d.trim()).filter(Boolean);
          }
        } else if (Array.isArray(cleanValue)) {
          dates = cleanValue;
        }
        element.value = JSON.stringify(dates);
        const containerId = `${element.id}_container`;
        const ph = element.getAttribute('data-ph');
        if (window.setupMultiDateField) { setTimeout(() => { window.setupMultiDateField(containerId, element.id, ph);}, 50);}
        return;
      }
      
      if (fieldType === 'select-or-textarea') {
        element.dataset.fillingData = 'true';
        const wrapper = element.closest('.editable-select-wrapper');
        if (wrapper) {
          const dropdown = wrapper.querySelector('.editable-select-dropdown');
          if (dropdown) {dropdown.style.display = 'none';}
        }
        setTimeout(() => {
          delete element.dataset.fillingData;
        }, 100);
        element.dispatchEvent(new Event('change', { bubbles: true }));
        element.dispatchEvent(new Event('blur', { bubbles: true }));
      } else {
        window.OtherHelpers.EventHelpers.dispatchInputChangeBlur(element);
      }
    }
  });
  
  setTimeout(async () => {
    if (window.LandTypeHandlers && window.LandTypeHandlers.fillLandTypeFields) {window.LandTypeHandlers.fillLandTypeFields(groupData, targetSuffix);}
    if (window.LandTypeHandlers && window.LandTypeHandlers.populateDynamicOptions) {window.LandTypeHandlers.populateDynamicOptions(groupData, targetSuffix);}
    if (window.fillHTSDField) {window.fillHTSDField(groupData, targetSuffix);}
    if (window.fillLandPriceRefFields) {await window.fillLandPriceRefFields(groupData, targetSuffix);}

    setTimeout(() => {
      Object.keys(groupData).forEach(key => {
        if (key.match(/^THSD_dat[A-Z]*$/)) {
          const thsdPh = targetSuffix ? `${key}${targetSuffix}` : key;
          const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
          if (thsdInput && groupData[key]) {
            thsdInput.value = groupData[key];
            thsdInput.setAttribute('data-manual-filled', 'true');
          }
        }
        if (key.match(/^THan_canXnhan[A-Z]*$/)) {
          const thanCanXnhanPh = targetSuffix ? `${key}${targetSuffix}` : key;
          const thanCanXnhanInput = document.querySelector(`[data-ph="${thanCanXnhanPh}"]`);
          if (thanCanXnhanInput && groupData[key]) {
            thanCanXnhanInput.value = groupData[key];
            thanCanXnhanInput.setAttribute('data-manual-filled', 'true');
          }
        }
      });
    }, 100);
    document.querySelectorAll('.editable-select-dropdown').forEach(dropdown => {dropdown.style.display = 'none';});
    window.dispatchEvent(new Event('data-filled'));
  }, 50);
}

function fillAddressField(placeholder, addressString) {
  let provinceInput = null;
  const allProvinceInputs = document.querySelectorAll('input[data-level="province"]');
  for (const input of allProvinceInputs) {
    const dataMain = input.getAttribute('data-main');
    if (dataMain && dataMain.includes(`-${placeholder}-`)) {
      provinceInput = input;
      break;
    }
  }
  
  if (!provinceInput) return;
  const addressGroup = provinceInput.closest('.address-group');
  if (!addressGroup) return;
  const parts = addressString.split(',').map(p => p.trim());
  if (parts.length < 2) return;
  const wardInput = addressGroup.querySelector('input[data-level="ward"]');
  const villageInput = addressGroup.querySelector('input[data-level="village"]');
  
  if (!window.addressData) {
    provinceInput.value = parts[parts.length - 1] || '';
    if (wardInput) {
      wardInput.value = parts.length >= 2 ? parts[parts.length - 2] : '';
      wardInput.disabled = false;
    }
    if (villageInput) {
      villageInput.value = parts.length >= 3 ? parts.slice(0, parts.length - 2).join(', ') : '';
      villageInput.disabled = false;
    }
    return;
  }
  const provinceName = parts[parts.length - 1];
  const cleanProvinceName = provinceName.replace(/^(T\.|TP\.|Tỉnh|Thành phố)\s*/i, '').trim();
  const province = window.addressData.find(p => {
    const cleanPName = p.name.replace(/^(T\.|TP\.|Tỉnh|Thành phố)\s*/i, '').trim();
    return cleanPName.toLowerCase().includes(cleanProvinceName.toLowerCase()) || cleanProvinceName.toLowerCase().includes(cleanPName.toLowerCase());
  });
  
  if (!province) {
    provinceInput.value = provinceName;
    if (wardInput) {
      wardInput.value = parts.length >= 2 ? parts[parts.length - 2] : '';
      wardInput.disabled = false;
    }
    if (villageInput) {
      villageInput.value = parts.length >= 3 ? parts.slice(0, parts.length - 2).join(', ') : '';
      villageInput.disabled = false;
    }
    return;
  }
  if (!provinceInput._addressSetup) {return;}
  provinceInput.value = province.name;
  provinceInput.dispatchEvent(new Event('input', { bubbles: true }));
  provinceInput.dispatchEvent(new Event('change', { bubbles: true }));
  if (provinceInput._addressSetup) {provinceInput._addressSetup.selectedProvince = province;}
  if (wardInput) {wardInput.disabled = false;}
  
  setTimeout(() => {
    if (parts.length < 2) return;
    
    let wardName = null;
    let wardIndex = -1;
    const districtPrefixes = /^(Huyện|Quận|Thành phố|Thị xã|TP\.|TX\.|H\.|Q\.)\s*/i;
    const communePrefixes = /^(Xã|Phường|TT\.|Thị trấn|P\.|X\.)\s*/i;
    
    for (let i = parts.length - 2; i >= 0; i--) {
      if (districtPrefixes.test(parts[i])) {
        wardName = parts[i];
        wardIndex = i;
        break;
      }
    }
    
    if (!wardName) {
      for (let i = parts.length - 2; i >= 0; i--) {
        if (communePrefixes.test(parts[i])) {
          wardName = parts[i];
          wardIndex = i;
          break;
        }
      }
    }

    if (!wardName && parts.length >= 2) {
      wardName = parts[parts.length - 2];
      wardIndex = parts.length - 2;
    }
    
    if (!wardName) return;
    
    const ward = province.wards?.find(w => {
      if (w.name.toLowerCase() === wardName.toLowerCase()) {return true;}
      const cleanWardName = wardName.replace(/^(Huyện|Quận|Thành phố|Thị xã|TP\.|TX\.|H\.|Q\.|Xã|Phường|TT\.|Thị trấn|P\.|X\.)\s*/i, '').trim();
      const cleanWName = w.name.replace(/^(Huyện|Quận|Thành phố|Thị xã|TP\.|TX\.|H\.|Q\.|Xã|Phường|TT\.|Thị trấn|P\.|X\.)\s*/i, '').trim();
      const wardPrefix = wardName.match(/^(Huyện|Quận|Thành phố|Thị xã|TP\.|TX\.|H\.|Q\.|Xã|Phường|TT\.|Thị trấn|P\.|X\.)\s*/i)?.[0] || '';
      const wPrefix = w.name.match(/^(Huyện|Quận|Thành phố|Thị xã|TP\.|TX\.|H\.|Q\.|Xã|Phường|TT\.|Thị trấn|P\.|X\.)\s*/i)?.[0] || '';
      const wardPrefixType = wardPrefix.toLowerCase().replace(/\./g, '').trim();
      const wPrefixType = wPrefix.toLowerCase().replace(/\./g, '').trim();
      const districtTypes = ['huyện', 'quận', 'thành phố', 'thị xã', 'tp', 'tx', 'h', 'q'];
      const wardTypes = ['xã', 'phường', 'thị trấn', 'tt', 'p', 'x'];
      const wardIsDistrict = districtTypes.includes(wardPrefixType);
      const wIsDistrict = districtTypes.includes(wPrefixType);
      const wardIsWard = wardTypes.includes(wardPrefixType);
      const wIsWard = wardTypes.includes(wPrefixType);
      if ((wardIsDistrict && wIsDistrict) || (wardIsWard && wIsWard) || (!wardPrefix && !wPrefix)) {
        return cleanWName.toLowerCase().includes(cleanWardName.toLowerCase()) || cleanWardName.toLowerCase().includes(cleanWName.toLowerCase());
      }
      return false;
    });
    
    if (!ward) {
      if (wardInput) {
        wardInput.value = wardName;
      }

      if (villageInput && wardIndex > 0) {
        villageInput.value = parts.slice(0, wardIndex).join(', ');
        villageInput.disabled = false;
      }
      return;
    }

    if (!wardInput) return;
    wardInput.value = ward.name;
    wardInput.dispatchEvent(new Event('input', { bubbles: true }));
    wardInput.dispatchEvent(new Event('change', { bubbles: true }));
    if (wardInput._addressSetup) {wardInput._addressSetup.selectedWard = ward;}
    if (villageInput) {villageInput.disabled = false;}
    
    if (villageInput) {
      setTimeout(() => {
        if (wardIndex === 0) {
          villageInput.value = '';
          return;
        }
        
        const villageParts = parts.slice(0, wardIndex);
        const fullAddress = villageParts.join(', ');
        
        if (ward.villages && ward.villages.length > 0 && villageParts.length > 0) {
          const lastPart = villageParts[villageParts.length - 1] || '';
          const cleanLastPart = lastPart.replace(/^(Thôn|Buôn|Xóm|TDP|Tổ|Xã|Phường|TT\.|Thị trấn|P\.|X\.)\s*/i, '').trim();
        
          let village = ward.villages.find(v => {
            const cleanVName = v.replace(/^(Thôn|Buôn|Xóm|TDP|Tổ|Xã|Phường|TT\.|Thị trấn|P\.|X\.)\s*/i, '').trim();
            return cleanVName.toLowerCase() === cleanLastPart.toLowerCase();
          });
          
          if (!village) {
            const matches = ward.villages.filter(v => {
              const cleanVName = v.replace(/^(Thôn|Buôn|Xóm|TDP|Tổ|Xã|Phường|TT\.|Thị trấn|P\.|X\.)\s*/i, '').trim();
              return cleanVName.toLowerCase().includes(cleanLastPart.toLowerCase()) || cleanLastPart.toLowerCase().includes(cleanVName.toLowerCase());
            });
            if (matches.length > 0) {
              matches.sort((a, b) => b.length - a.length);
              village = matches[0];
            }
          }
          
          villageInput.value = village || fullAddress;
        } else {
          villageInput.value = fullAddress;
        }
        
        villageInput.dispatchEvent(new Event('input', { bubbles: true }));
        villageInput.dispatchEvent(new Event('change', { bubbles: true }));
      }, 100);
    }
  }, 100);
}
window.DataFiller = {fillFormWithMenData, fillAddressField};