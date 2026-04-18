function clearFormFieldsSilently(targetSuffix, groupData) {
  const preservedState = {
    reusedGroups: window.stateManager ? new Set(window.stateManager.getReusedGroups()) : new Set(),
    reusedGroupSources: window.stateManager ? new Map(window.stateManager.getReusedGroupSources()) : new Map()
  };
  
  let groupType = null;
  if (groupData) {
    if (groupData.Name || groupData.CCCD || groupData.GT) {
      groupType = 'MEN';
    } else if (groupData.GCN_so && (groupData.S_vaoso || groupData.Noi_capG)) {
      groupType = 'LEGAL';
    } else if (groupData.GCN_so || groupData.TDS || groupData.TBD) {
      groupType = 'INFO';
    } else if (groupData.SLA || groupData.CTDV || groupData.Money) {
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
    
    if (fieldType === 'htsd_custom' || fieldType === 'land_type_detail' || fieldType === 'land_type_size' || fieldType === 'land_type') {
      return;
    }
    
    // Clear land_price_ref fields
    if (fieldType === 'land_price_ref') {
      field.value = '';
      // Clear display container
      const displayContainer = document.getElementById(`${field.id}_display`);
      if (displayContainer) {
        displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Click để chọn từ bảng giá đất...</span>';
      }
      // Clear dataset
      if (field.dataset.landPriceData) {
        field.dataset.landPriceData = JSON.stringify([]);
      }
      // Trigger change event to update display
      field.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    
    // Clear price_land fields
    if (fieldType === 'price_land') {
      field.value = '';
      // Clear display container
      const displayContainer = document.getElementById(`${field.id}_display`);
      if (displayContainer) {
        displayContainer.innerHTML = '<span class="price-land-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Giá trị tự động từ bảng giá đất</span>';
      }
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    
    // Clear multi-date fields
    if (fieldType === 'multi-date') {
      field.value = '[]'; // Reset to empty array
      const chipsContainer = document.getElementById(`${field.id}_chips`);
      if (chipsContainer) {
        chipsContainer.innerHTML = '';
      }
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
  
  // Explicitly clear land_price_ref fields if they don't exist in groupData
  // This ensures they don't retain old values when reusing data
  const landPriceRefFields = ['DDKV_ont_odt', 'VTTD_NN'];
  const priceLandFields = ['Gia1m2_ont_odt', 'Gia1m2_NN'];
  
  landPriceRefFields.forEach(fieldName => {
    if (groupData[fieldName] === undefined || groupData[fieldName] === null || groupData[fieldName] === '') {
      const placeholder = targetSuffix ? `${fieldName}${targetSuffix}` : fieldName;
      const fieldInput = document.querySelector(`[data-ph="${placeholder}"]`);
      if (fieldInput) {
        fieldInput.value = '';
        // Trigger change event to update display
        fieldInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  });
  
  priceLandFields.forEach(fieldName => {
    if (groupData[fieldName] === undefined || groupData[fieldName] === null || groupData[fieldName] === '') {
      const placeholder = targetSuffix ? `${fieldName}${targetSuffix}` : fieldName;
      const fieldInput = document.querySelector(`[data-ph="${placeholder}"]`);
      if (fieldInput) {
        fieldInput.value = '';
        fieldInput.dispatchEvent(new Event('input', { bubbles: true }));
        fieldInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  });
  
  Object.keys(groupData).forEach(fieldName => {
    const value = groupData[fieldName];
    const placeholder = targetSuffix ? `${fieldName}${targetSuffix}` : fieldName;
    
    if (fieldName.includes('Address') && value && typeof value === 'string') {
      fillAddressField(placeholder, value);
      return;
    }
    
    if (fieldName === 'HTSD_dat' || fieldName.match(/^HTSD_dat[A-Z]*\d*$/)) {return;}
    const fieldInput = document.querySelector(`[data-ph="${placeholder}"]`);
    const fieldType = fieldInput?.getAttribute('data-type');
    
    // Skip land_price_ref fields - they will be filled by fillLandPriceRefFields()
    if (fieldType === 'land_price_ref') {
      return;
    }
    
    // Handle price_land fields separately
    if (fieldType === 'price_land') {
      if (fieldInput) {
        fieldInput.value = value || '';
        fieldInput.dispatchEvent(new Event('input', { bubbles: true }));
        fieldInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return;
    }
    
    if (fieldType === 'land_type_detail' || fieldType === 'land_type_size' || fieldType === 'land_type') {return;}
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
        const isYearOnly = /^\d{4}$/.test(cleanValue);
        if (isYearOnly && element._flatpickr) {
          element._flatpickr.destroy();
          delete element._flatpickr;
        }
      }
      
      // Handle multi-date fields
      if (fieldType === 'multi-date') {
        // Value might be comma-separated string or JSON array
        let dates = [];
        if (typeof cleanValue === 'string') {
          if (cleanValue.startsWith('[')) {
            // Already JSON array
            try {
              dates = JSON.parse(cleanValue);
            } catch (e) {
              dates = cleanValue.split(',').map(d => d.trim()).filter(Boolean);
            }
          } else {
            // Comma-separated string
            dates = cleanValue.split(',').map(d => d.trim()).filter(Boolean);
          }
        } else if (Array.isArray(cleanValue)) {
          dates = cleanValue;
        }
        
        // Update hidden input with JSON array
        element.value = JSON.stringify(dates);
        
        // Re-render chips
        const containerId = `${element.id}_container`;
        const ph = element.getAttribute('data-ph');
        if (window.setupMultiDateField) {
          // Force re-setup to render chips
          setTimeout(() => {
            window.setupMultiDateField(containerId, element.id, ph);
          }, 50);
        }
        return; // Skip normal event dispatching
      }
      
      if (fieldType === 'select-or-textarea') {
        const wrapper = element.closest('.editable-select-wrapper');
        if (wrapper) {
          const dropdown = wrapper.querySelector('.editable-select-dropdown');
          if (dropdown) {dropdown.style.display = 'none';}
        }
        element.dispatchEvent(new Event('change', { bubbles: true }));
        element.dispatchEvent(new Event('blur', { bubbles: true }));
      } else {
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
        element.dispatchEvent(new Event('blur', { bubbles: true }));
      }
    }
  });
  
  setTimeout(() => {
    if (window.LandTypeHandlers && window.LandTypeHandlers.fillLandTypeFields) {window.LandTypeHandlers.fillLandTypeFields(groupData, targetSuffix);}
    if (window.LandTypeHandlers && window.LandTypeHandlers.populateDynamicOptions) {window.LandTypeHandlers.populateDynamicOptions(groupData, targetSuffix);}
    if (window.fillHTSDField) {window.fillHTSDField(groupData, targetSuffix);}
    
    // Fill land_price_ref fields using the dedicated function
    // This will handle both filling and clearing based on groupData
    if (window.fillLandPriceRefFields) {
      window.fillLandPriceRefFields(groupData, targetSuffix);
    }
    
    // Also explicitly clear land_price_ref fields if they don't exist in groupData
    // This ensures proper clearing when switching between data
    const landPriceRefFields = ['DDKV_ont_odt', 'VTTD_NN'];
    landPriceRefFields.forEach(fieldName => {
      if (!groupData[fieldName] || groupData[fieldName] === '' || groupData[fieldName] === null) {
        const placeholder = targetSuffix ? `${fieldName}${targetSuffix}` : fieldName;
        const hiddenInput = document.querySelector(`input[data-ph="${placeholder}"][data-type="land_price_ref"]`);
        if (hiddenInput) {
          const inputId = hiddenInput.id;
          const displayContainer = document.getElementById(`${inputId}_display`);
          
          // Clear hidden input
          hiddenInput.value = '';
          if (hiddenInput.dataset.landPriceData) {
            hiddenInput.dataset.landPriceData = JSON.stringify([]);
          }
          
          // Clear display
          if (displayContainer) {
            displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Click để chọn từ bảng giá đất...</span>';
          }
        }
      }
    });
    
    // Fill THSD_dat fields AFTER land type fields to prevent overwriting
    setTimeout(() => {
      Object.keys(groupData).forEach(key => {
        if (key.match(/^THSD_dat[A-Z]*$/)) {
          const thsdPh = targetSuffix ? `${key}${targetSuffix}` : key;
          const thsdInput = document.querySelector(`[data-ph="${thsdPh}"]`);
          if (thsdInput && groupData[key]) {
            thsdInput.value = groupData[key];
            // Mark as manually filled to prevent auto-sync from overwriting
            thsdInput.setAttribute('data-manual-filled', 'true');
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
  const villageInput = addressGroup.querySelector('input[data-level="village"]')
  if (!window.addressData) return;
  const provinceName = parts[parts.length - 1];
  const cleanProvinceName = provinceName.replace(/^(T\.|TP\.|Tỉnh|Thành phố)\s*/i, '').trim();
  const province = window.addressData.find(p => {
    const cleanPName = p.name.replace(/^(T\.|TP\.|Tỉnh|Thành phố)\s*/i, '').trim();
    return cleanPName.toLowerCase().includes(cleanProvinceName.toLowerCase()) || cleanProvinceName.toLowerCase().includes(cleanPName.toLowerCase());
  });
  
  if (!province) {return;}
  if (!provinceInput._addressSetup) {return;}
  
  provinceInput.value = province.name;
  provinceInput.dispatchEvent(new Event('input', { bubbles: true }));
  provinceInput.dispatchEvent(new Event('change', { bubbles: true }));
  if (provinceInput._addressSetup) {provinceInput._addressSetup.selectedProvince = province;}
  if (wardInput) {wardInput.disabled = false;}
  
  setTimeout(() => {
    if (parts.length < 2) return;
    const wardName = parts[parts.length - 2];
    const cleanWardName = wardName.replace(/^(Xã|Phường|TT\.|Thị trấn|P\.|X\.)\s*/i, '').trim();
    const ward = province.wards?.find(w => {
      const cleanWName = w.name.replace(/^(Xã|Phường|TT\.|Thị trấn|P\.|X\.)\s*/i, '').trim();
      return cleanWName.toLowerCase().includes(cleanWardName.toLowerCase()) || cleanWardName.toLowerCase().includes(cleanWName.toLowerCase());
    });
    
    if (!ward) {return;}
    if (!wardInput) return;
    wardInput.value = ward.name;
    wardInput.dispatchEvent(new Event('input', { bubbles: true }));
    wardInput.dispatchEvent(new Event('change', { bubbles: true }));
    if (wardInput._addressSetup) {wardInput._addressSetup.selectedWard = ward;}
    if (villageInput) {villageInput.disabled = false;}
    if (parts.length >= 3 && villageInput) {
      setTimeout(() => {
        const addressParts = parts.slice(0, parts.length - 2);
        const fullAddress = addressParts.join(', ');
        if (ward.villages && ward.villages.length > 0) {
          const lastPart = addressParts[addressParts.length - 1] || '';
          const cleanLastPart = lastPart.replace(/^(Thôn|Buôn|Xóm|TDP|Tổ)\s*/i, '').trim();
          const village = ward.villages.find(v => {
            const cleanVName = v.replace(/^(Thôn|Buôn|Xóm|TDP|Tổ)\s*/i, '').trim();
            return cleanVName.toLowerCase().includes(cleanLastPart.toLowerCase()) || cleanLastPart.toLowerCase().includes(cleanVName.toLowerCase());
          });
          if (village) {
            villageInput.value = village;
          } else {
            villageInput.value = fullAddress;
          }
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