function clearFormFieldsSilently(targetSuffix, groupData) {
  const preservedState = {
    reusedGroups: window.stateManager ? new Set(window.stateManager.getReusedGroups()) : new Set(),
    reusedGroupSources: window.stateManager ? new Map(window.stateManager.getReusedGroupSources()) : new Map()
  };
  
  let groupType = null;
  if (groupData) {
    if (groupData.Name || groupData.CCCD || groupData.GT) {
      groupType = 'MEN';
    } else if (groupData.QSH || groupData.TDS || groupData.TBD) {
      groupType = 'INFO';
    } else if (groupData.Kinh_Gui || groupData.NamePG || groupData.Chuc_Vu) {
      groupType = 'HOME';
    }
  }
  
  let subgroupContainer = null;
  const allSubgroups = document.querySelectorAll('.form-subgroup');
  for (const subgroup of allSubgroups) {
    const subgroupId = subgroup.getAttribute('data-subgroup-id');
    let isMatch = false;
    
    if (groupType) {
      const expectedId = targetSuffix ? `${groupType}${targetSuffix}` : groupType;
      isMatch = subgroupId === expectedId;
    } else {
      if (targetSuffix) {
        isMatch = subgroupId === `MEN${targetSuffix}` || subgroupId === `INFO${targetSuffix}` || subgroupId === `HOME${targetSuffix}`;
      } else {
        isMatch = subgroupId === 'MEN' || subgroupId === 'INFO' || subgroupId === 'HOME';
      }
    }
    
    if (isMatch) {
      subgroupContainer = subgroup;
      break;
    }
  }
  
  if (!subgroupContainer) {return;}
  
  const fields = subgroupContainer.querySelectorAll('[data-ph]');
  fields.forEach(field => {
    const fieldType = field.getAttribute('data-type');
    const placeholder = field.getAttribute('data-ph');
    
    if (targetSuffix) {
      if (!placeholder.endsWith(targetSuffix)) {
        return;
      }
    } else {
      if (/\d+$/.test(placeholder)) {
        return;
      }
    }
    
    if (fieldType === 'htsd_custom' || fieldType === 'land_type_detail' || 
        fieldType === 'land_type_size' || fieldType === 'land_type') {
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
  Object.keys(groupData).forEach(fieldName => {
    const value = groupData[fieldName];
    const placeholder = targetSuffix ? `${fieldName}${targetSuffix}` : fieldName;
    
    if (fieldName.includes('Address') && value && typeof value === 'string') {
      fillAddressField(placeholder, value);
      return;
    }
    
    if (fieldName === 'HTSD' || fieldName.match(/^HTSD\d*$/)) {return;}
    
    const fieldInput = document.querySelector(`[data-ph="${fieldName}"]`);
    const fieldType = fieldInput?.getAttribute('data-type');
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
      
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      element.dispatchEvent(new Event('blur', { bubbles: true }));
    }
  });
  
  setTimeout(() => {
    if (window.LandTypeHandlers && window.LandTypeHandlers.fillLandTypeFields) {
      window.LandTypeHandlers.fillLandTypeFields(groupData, targetSuffix);
    }
    
    if (window.LandTypeHandlers && window.LandTypeHandlers.populateDynamicOptions) {
      window.LandTypeHandlers.populateDynamicOptions(groupData, targetSuffix);
    }
    
    if (window.fillHTSDField) {
      window.fillHTSDField(groupData, targetSuffix);
    }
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
  
  if (!window.addressData) return;
  
  const provinceName = parts[parts.length - 1];
  const cleanProvinceName = provinceName.replace(/^(T\.|TP\.|Tỉnh|Thành phố)\s*/i, '').trim();
  const province = window.addressData.find(p => {
    const cleanPName = p.name.replace(/^(T\.|TP\.|Tỉnh|Thành phố)\s*/i, '').trim();
    return cleanPName.toLowerCase().includes(cleanProvinceName.toLowerCase()) ||
           cleanProvinceName.toLowerCase().includes(cleanPName.toLowerCase());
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
      return cleanWName.toLowerCase().includes(cleanWardName.toLowerCase()) ||
             cleanWardName.toLowerCase().includes(cleanWName.toLowerCase());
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
        // Ghép tất cả phần trước ward thành địa chỉ chi tiết
        const addressParts = parts.slice(0, parts.length - 2); // Lấy tất cả trừ 2 phần cuối (ward + province)
        const fullAddress = addressParts.join(', ');
        
        if (ward.villages && ward.villages.length > 0) {
          // Thử tìm village khớp với phần cuối của địa chỉ
          const lastPart = addressParts[addressParts.length - 1] || '';
          const cleanLastPart = lastPart.replace(/^(Thôn|Buôn|Xóm|TDP|Tổ)\s*/i, '').trim();
          
          const village = ward.villages.find(v => {
            const cleanVName = v.replace(/^(Thôn|Buôn|Xóm|TDP|Tổ)\s*/i, '').trim();
            return cleanVName.toLowerCase().includes(cleanLastPart.toLowerCase()) ||
                   cleanLastPart.toLowerCase().includes(cleanVName.toLowerCase());
          });
          
          if (village) {
            villageInput.value = village;
          } else {
            // Nếu không tìm thấy village khớp, lưu toàn bộ địa chỉ chi tiết
            villageInput.value = fullAddress;
          }
        } else {
          // Không có danh sách villages, lưu toàn bộ địa chỉ chi tiết
          villageInput.value = fullAddress;
        }
        villageInput.dispatchEvent(new Event('input', { bubbles: true }));
        villageInput.dispatchEvent(new Event('change', { bubbles: true }));
      }, 100);
    }
  }, 100);
}

window.DataFiller = {fillFormWithMenData, fillAddressField};