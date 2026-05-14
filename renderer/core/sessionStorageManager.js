(function () {
  function normalizeDataForComparison(data) {
    const normalized = {};
    const isEmpty = (val) => {
      if (val === undefined || val === null) return true;
      if (typeof val === "string" && val.trim() === "") return true;
      return false;
    };
    
    Object.keys(data).forEach((key) => {
      let value = data[key];
      if (isEmpty(value)) return;
      if (typeof value === "string") {value = value.trim();}
      if (key.includes("CCCD") && typeof value === "string") {
        value = value.replace(/\./g, "");
      } else if (key.includes("Money") && typeof value === "string") {
        value = value.replace(/,/g, "");
      } else if (key.includes("SDT") && typeof value === "string") {
        value = value.replace(/\./g, "");
      } else if (key.includes("MST") && typeof value === "string") {
        value = value.replace(/\./g, "");
      }
      normalized[key] = value;
    });
    return normalized;
  }

  function generateTimestamp(includeMilliseconds = false) {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");
    if (includeMilliseconds) {
      const milliseconds = String(now.getMilliseconds()).padStart(3, "0");
      return `${year}${month}${day}_${hours}${minutes}${seconds}${milliseconds}`;
    }
    return `${year}${month}${day}_${hours}${minutes}${seconds}`;
  }

  function generateVersionedKey(baseKey, existingGroups) {
    const MAX_KEY_LENGTH = 255;
    const TIMESTAMP_WITH_MS_LENGTH = 18;
    let truncatedBaseKey = baseKey;
    if (baseKey.length + TIMESTAMP_WITH_MS_LENGTH + 1 > MAX_KEY_LENGTH) {
      const maxBaseLength = MAX_KEY_LENGTH - TIMESTAMP_WITH_MS_LENGTH - 1;
      truncatedBaseKey = baseKey.substring(0, maxBaseLength);
    }
    let timestamp = generateTimestamp(false);
    let versionedKey = `${truncatedBaseKey}_${timestamp}`;
    if (existingGroups[versionedKey]) {
      timestamp = generateTimestamp(true);
      versionedKey = `${truncatedBaseKey}_${timestamp}`;
    }
    return versionedKey;
  }

  function formatTimestampForDisplay(timestamp) {
    const year = timestamp.substring(0, 4);
    const month = timestamp.substring(4, 6);
    const day = timestamp.substring(6, 8);
    const hours = timestamp.substring(9, 11);
    const minutes = timestamp.substring(11, 13);
    if (timestamp.length > 15) {
      const seconds = timestamp.substring(13, 15);
      const milliseconds = timestamp.substring(15);
      return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}.${milliseconds}`;
    }
    return `${day}/${month}/${year} ${hours}:${minutes}`;
  }

  function getGroupType(groupKey) {
    const withoutTimestamp = groupKey.replace(/_\d{8}_\d{6,9}$/, "");
    return withoutTimestamp;
  }

  function extractCoreFieldsFromConfig() {
    const coreFields = {};
    try {
      const config = window.stateManager?.getRenderParams?.()?.config;
      if (!config || !config.fieldSchemas) {
        console.warn('[SessionStorage] Config not available, using fallback core fields');
        return {
          'INFO': ['GCN_so', 'S_vaoso','TDS', 'TBD', 'Dchi_dat_m', 'Dchi_dat_c', 'S'],
          'MEN': ['Name', 'CCCD', 'Date', 'Ngay_cap'],
          'CONTRACT': ['CTDV', 'Money', 'Tong_st', 'GTTT'],
          'ASSET': ['TSGLVD', 'MDSD_nha','Loai_ctrong', 'Csau_vt_CMD'],
          'HOME': ['NamePG', 'Chuc_Vu']
        };
      }
      
      const schemaToGroupType = {
        'LandInfo': 'INFO',
        'PersonalInfo': 'MEN',
        'ContractInfo': 'CONTRACT',
        'AssetInfo': 'ASSET',
        'PageInfo': 'HOME'
      };
      
      for (const [schemaName, schemaData] of Object.entries(config.fieldSchemas)) {
        const groupType = schemaToGroupType[schemaName];
        if (!groupType) continue;
        const requiredFields = schemaData.fields.filter(field => field.required === true).map(field => field.name);
        if (requiredFields.length === 0) {
          const importantFields = schemaData.fields.filter(field => !field.hidden && field.order <= 5).slice(0, 3).map(field => field.name);
          coreFields[groupType] = importantFields;
        } else {
          coreFields[groupType] = requiredFields;
        }
      }
      return coreFields;
    } catch (error) {
      console.error('[SessionStorage] Error extracting core fields:', error);
      return {
        'INFO': ['GCN_so', 'S_vaoso','TDS', 'TBD', 'Dchi_dat_m', 'Dchi_dat_c'],
        'MEN': ['Name', 'CCCD', 'Date'],
        'CONTRACT': ['CTDV', 'Money'],
        'ASSET': ['Ten_TS', 'Loai_TS'],
        'HOME': ['NamePG', 'Chuc_Vu']
      };
    }
  }

  function getGroupTypeFromKey(groupKey) {
    const withoutTimestamp = groupKey.replace(/_\d{8}_\d{6,9}$/, '');
    if (withoutTimestamp.startsWith('INFO')) return 'INFO';
    if (withoutTimestamp.startsWith('MEN')) return 'MEN';
    if (withoutTimestamp.startsWith('CONTRACT')) return 'CONTRACT';
    if (withoutTimestamp.startsWith('ASSET')) return 'ASSET';
    return null;
  }

  function isSameEntity(data1, data2, groupType) {
    const CORE_IDENTITY_FIELDS = extractCoreFieldsFromConfig();
    if (!groupType || !CORE_IDENTITY_FIELDS[groupType]) {return false;}
    const coreFields = CORE_IDENTITY_FIELDS[groupType];
    const normalized1 = normalizeDataForComparison(data1 || {});
    const normalized2 = normalizeDataForComparison(data2 || {});
    let hasAnyCommonValue = false;
    for (const field of coreFields) {
      const val1 = normalized1[field];
      const val2 = normalized2[field];
      if (val1 && val2) {
        hasAnyCommonValue = true;
        if (val1 !== val2) {
          return false;
        }
      }
    }
    return hasAnyCommonValue;
  }

  function compareData(oldData, newData, excludeSpecialFields = false) {
    const normalizedOld = normalizeDataForComparison(oldData || {});
    const normalizedNew = normalizeDataForComparison(newData || {});
    let hasAdditions = false;
    let hasChanges = false;
    for (const key of Object.keys(normalizedNew)) {
      if (excludeSpecialFields) {
        const isHTSD = key.match(/^HTSD_dat[A-Z]*\d*$/);
        const isTHSD = key.match(/^THSD_dat[A-Z]*\d*$/);
        const isLandType = key.match(/^MDSD_dat(?:_([A-Z]))?(?:_[SD])?(\d*)$/);
        const isSV = key.match(/^SV\d*$/);
        const isConditionalField = key.match(/^(Cnhat_CG_Gthong|Tdoi_DV_Hchinh)\d*$/);
        if (isHTSD || isTHSD || isLandType || isSV || isConditionalField) continue;
      }
      const oldValue = normalizedOld[key];
      const newValue = normalizedNew[key];
      if (oldValue === undefined || oldValue === null || oldValue === '') {
        hasAdditions = true;
      } else if (oldValue !== newValue) {
        hasChanges = true;
      }
    }
    if (hasChanges) return "HAS_CHANGES";
    if (hasAdditions) return "ONLY_ADDITIONS";
    return "IDENTICAL";
  }

  function onlySpecialFieldsChanged(oldData, newData) {
    const normalizedOld = normalizeDataForComparison(oldData || {});
    const normalizedNew = normalizeDataForComparison(newData || {});
    let hasSpecialFieldChange = false;
    let hasNormalFieldChange = false;
    for (const key of Object.keys(normalizedNew)) {
      if (normalizedOld[key] === normalizedNew[key]) continue;
      const isHTSD = key.match(/^HTSD_dat[A-Z]*\d*$/);
      const isTHSD = key.match(/^THSD_dat[A-Z]*\d*$/);
      const isLandType = key.match(/^MDSD_dat(?:_([A-Z]))?(?:_[SD])?(\d*)$/);
      const isSV = key.match(/^SV\d*$/);
      const isConditionalField = key.match(/^(Cnhat_CG_Gthong|Tdoi_DV_Hchinh)\d*$/);
      if (isHTSD || isTHSD || isLandType || isSV || isConditionalField) {
        hasSpecialFieldChange = true;
      } else {
        hasNormalFieldChange = true;
      }
    }
    return hasSpecialFieldChange && !hasNormalFieldChange;
  }

  function parseFormDataToGroups(formData, config) {
    const groups = {};
    const suffixToGroupMap = {};
    const fieldToGroupMap = {};
    const schemaToSuffixMap = {};
    if (config?.fieldMappings) {
      config.fieldMappings.forEach((mapping) => {
        if (mapping.subgroups) {
          mapping.subgroups.forEach((subgroupDef, index) => {
            const subgroupId = typeof subgroupDef === "string" ? subgroupDef : subgroupDef.id;
            const suffix = mapping.suffixes && mapping.suffixes[index] ? mapping.suffixes[index] : "";
            if (mapping.schema) {
              if (!schemaToSuffixMap[mapping.schema]) {schemaToSuffixMap[mapping.schema] = {};}
              schemaToSuffixMap[mapping.schema][suffix] = subgroupId;
            }
            if (!suffixToGroupMap[suffix]) {suffixToGroupMap[suffix] = [];}
            suffixToGroupMap[suffix].push({
              groupId: subgroupId,
              schema: mapping.schema,
            });
          });
        }
        
        if (mapping.schema && config.fieldSchemas && config.fieldSchemas[mapping.schema]) {
          const schemaFields = config.fieldSchemas[mapping.schema].fields || [];
          schemaFields.forEach((field) => {
            if (!fieldToGroupMap[field.name]) {fieldToGroupMap[field.name] = [];}
            fieldToGroupMap[field.name].push({
              schema: mapping.schema,
              suffixes: mapping.suffixes || [""],
            });
          });
        }
      });
    }
    
    Object.keys(formData).forEach((key) => {
      let groupKey = null;
      let storageKey = key;
      if (key.match(/^MDSD_dat_[SD]_[SD]/) || key.match(/^MDSD_dat_[A-Z]_[SD]_[SD]/)) {
        console.warn(`[parseFormDataToGroups] Skipping invalid variant of variant: ${key}`);
        return;
      }
      const exactFieldSchemas = fieldToGroupMap[key];
      if (exactFieldSchemas && exactFieldSchemas.length > 0) {
        for (const fieldSchema of exactFieldSchemas) {
          if (schemaToSuffixMap[fieldSchema.schema] && schemaToSuffixMap[fieldSchema.schema][""]) {
            groupKey = schemaToSuffixMap[fieldSchema.schema][""];
            break;
          }
        }
      }
      
      if (!groupKey) {
        const letterSizeDetailMatch = key.match(/^(MDSD_dat_[A-Z])_([SD])(\d+)$/);
        if (letterSizeDetailMatch) {
          const baseField = letterSizeDetailMatch[1];
          const variant = letterSizeDetailMatch[2];
          const suffix = letterSizeDetailMatch[3];
          storageKey = `${baseField}_${variant}`;
          const fieldSchemas = fieldToGroupMap[baseField];
          if (fieldSchemas && fieldSchemas.length > 0) {
            for (const fieldSchema of fieldSchemas) {
              if (fieldSchema.schema === 'AssetInfo' && schemaToSuffixMap[fieldSchema.schema] && schemaToSuffixMap[fieldSchema.schema][suffix]) {
                groupKey = schemaToSuffixMap[fieldSchema.schema][suffix];
                break;
              }
            }
          }
          if (!groupKey && suffixToGroupMap[suffix] && suffixToGroupMap[suffix].length > 0) {
            for (const groupInfo of suffixToGroupMap[suffix]) {
              if (groupInfo.schema === 'AssetInfo') {
                groupKey = groupInfo.groupId;
                break;
              }
            }
          }
          if (!groupKey) {groupKey = `UNKNOWN_${suffix}`;}
          if (!groups[groupKey]) groups[groupKey] = {};
          groups[groupKey][storageKey] = formData[key];
          return;
        }

        const letterNumberMatch = key.match(/^(MDSD_dat_[A-Z])(\d+)$/);
        if (letterNumberMatch) {
          const baseField = letterNumberMatch[1];
          const suffix = letterNumberMatch[2];
          storageKey = baseField;
          const fieldSchemas = fieldToGroupMap[baseField];
          if (fieldSchemas && fieldSchemas.length > 0) {
            for (const fieldSchema of fieldSchemas) {
              if (schemaToSuffixMap[fieldSchema.schema] && schemaToSuffixMap[fieldSchema.schema][suffix]) {
                groupKey = schemaToSuffixMap[fieldSchema.schema][suffix];
                break;
              }
            }
          }
          if (!groupKey && suffixToGroupMap[suffix] && suffixToGroupMap[suffix].length > 0) {
            for (const groupInfo of suffixToGroupMap[suffix]) {
              if (groupInfo.schema && fieldToGroupMap[baseField]) {
                const baseFieldSchemas = fieldToGroupMap[baseField];
                if (baseFieldSchemas.some(fs => fs.schema === groupInfo.schema)) {
                  groupKey = groupInfo.groupId;
                  break;
                }
              }
            }
            if (!groupKey) {groupKey = suffixToGroupMap[suffix][0].groupId;}
          }
          if (!groupKey) {groupKey = `UNKNOWN_${suffix}`;}
          if (!groups[groupKey]) groups[groupKey] = {};
          groups[groupKey][storageKey] = formData[key];
          return;
        }
        
        const variantNumberMatch = key.match(/^MDSD_dat_([SD])(\d+)$/);
        if (variantNumberMatch) {
          const variant = variantNumberMatch[1];
          const suffix = variantNumberMatch[2];
          storageKey = key;
          const baseField = 'MDSD_dat';
          const fieldSchemas = fieldToGroupMap[baseField];
          if (fieldSchemas && fieldSchemas.length > 0) {
            for (const fieldSchema of fieldSchemas) {
              if (fieldSchema.schema === 'LandInfo' && schemaToSuffixMap[fieldSchema.schema] && schemaToSuffixMap[fieldSchema.schema][suffix]) {
                groupKey = schemaToSuffixMap[fieldSchema.schema][suffix];
                break;
              }
            }
          }
          if (!groupKey) {
            if (suffixToGroupMap[suffix] && suffixToGroupMap[suffix].length > 0) {
              for (const groupInfo of suffixToGroupMap[suffix]) {
                if (groupInfo.schema === 'LandInfo') {
                  groupKey = groupInfo.groupId;
                  break;
                }
              }
            }
          }
          if (!groupKey) {groupKey = `UNKNOWN_${suffix}`;}
          if (!groups[groupKey]) groups[groupKey] = {};
          groups[groupKey][storageKey] = formData[key];
          return;
        }
        
        const variantMatch = key.match(/^MDSD_dat_([SD])$/);
        if (variantMatch) {
          const variant = variantMatch[1];
          storageKey = key;
          const baseField = 'MDSD_dat';
          const fieldSchemas = fieldToGroupMap[baseField];
          if (fieldSchemas && fieldSchemas.length > 0) {
            for (const fieldSchema of fieldSchemas) {
              if (fieldSchema.schema === 'LandInfo' && schemaToSuffixMap[fieldSchema.schema] && schemaToSuffixMap[fieldSchema.schema][""]) {
                groupKey = schemaToSuffixMap[fieldSchema.schema][""];
                break;
              }
            }
          }
          if (!groupKey) {groupKey = "INFO";}
          if (!groups[groupKey]) groups[groupKey] = {};
          groups[groupKey][storageKey] = formData[key];
          return;
        }
        
        const htsdMatch = key.match(/^(HTSD_dat[A-Z]*)(\d+)$/);
        if (htsdMatch) {
          const baseField = htsdMatch[1];
          const suffix = htsdMatch[2];
          storageKey = baseField;
          const fieldSchemas = fieldToGroupMap[baseField];
          if (fieldSchemas && fieldSchemas.length > 0) {
            for (const fieldSchema of fieldSchemas) {
              if (schemaToSuffixMap[fieldSchema.schema] && schemaToSuffixMap[fieldSchema.schema][suffix]) {
                groupKey = schemaToSuffixMap[fieldSchema.schema][suffix];
                break;
              }
            }
          }
          if (!groupKey && suffixToGroupMap[suffix] && suffixToGroupMap[suffix].length > 0) { groupKey = suffixToGroupMap[suffix][0].groupId;}
          if (!groupKey) { groupKey = `UNKNOWN_${suffix}`;}
          if (!groups[groupKey]) groups[groupKey] = {};
          groups[groupKey][storageKey] = formData[key];
          return;
        }
        
        const match = key.match(/^([A-Za-z_]+?)(\d+)$/);
        if (match) {
          const fieldName = match[1];
          const suffix = match[2];
          if (fieldName === 'MDSD_dat_S' || fieldName === 'MDSD_dat_D') {return;}
          const fieldSchemas = fieldToGroupMap[key];
          if (fieldSchemas && fieldSchemas.length > 0) {
            for (const fieldSchema of fieldSchemas) {
              if (schemaToSuffixMap[fieldSchema.schema] && schemaToSuffixMap[fieldSchema.schema][suffix]) {
                groupKey = schemaToSuffixMap[fieldSchema.schema][suffix];
                break;
              }
            }
            
            if (!groupKey && suffixToGroupMap[suffix] && suffixToGroupMap[suffix].length > 0) { groupKey = suffixToGroupMap[suffix][0].groupId;}
            if (!groupKey) { groupKey = `UNKNOWN_${suffix}`;}
            if (!groups[groupKey]) groups[groupKey] = {};
            groups[groupKey][key] = formData[key];
            return;
          }
          
          const baseFieldSchemas = fieldToGroupMap[fieldName];
          if (baseFieldSchemas && baseFieldSchemas.length > 0) {
            for (const fieldSchema of baseFieldSchemas) {
              if (schemaToSuffixMap[fieldSchema.schema] && schemaToSuffixMap[fieldSchema.schema][suffix]) {
                groupKey = schemaToSuffixMap[fieldSchema.schema][suffix];
                break;
              }
            }
          }
          
          if (!groupKey && suffixToGroupMap[suffix] && suffixToGroupMap[suffix].length > 0) { groupKey = suffixToGroupMap[suffix][0].groupId;}
          if (!groupKey) { groupKey = `UNKNOWN_${suffix}`;}
          if (!groups[groupKey]) groups[groupKey] = {};
          groups[groupKey][fieldName] = formData[key];
        } else {
          const fieldSchemas = fieldToGroupMap[key];
          if (fieldSchemas && fieldSchemas.length > 0) {
            for (const fieldSchema of fieldSchemas) {
              if (schemaToSuffixMap[fieldSchema.schema] && schemaToSuffixMap[fieldSchema.schema][""]) {
                groupKey = schemaToSuffixMap[fieldSchema.schema][""];
                break;
              }
            }
          }
          
          if (!groupKey && (!fieldSchemas || fieldSchemas.length === 0)) {
            if (suffixToGroupMap[""] && suffixToGroupMap[""].length > 0) {
              groupKey = suffixToGroupMap[""][0].groupId;
            }
          }
          if (!groupKey) { groupKey = "OTHER";}
          if (!groups[groupKey]) groups[groupKey] = {};
          groups[groupKey][key] = formData[key];
        }
      } else {
        if (!groups[groupKey]) groups[groupKey] = {};
        groups[groupKey][key] = formData[key];
      }
    });
    return groups;
  }

  function updateHTSDFields(groupKey, targetData) {
    return false;
    const baseGroupType = groupKey.replace(/_\d{8}_\d{6,9}$/, '');
    if (!baseGroupType.startsWith('INFO')) {return false;}
    const hasRealData = Object.keys(targetData).some(key => {
      if (key === 'HTSD_dat' || (key.startsWith('HTSD_dat') && /^[A-Z]*\d*$/.test(key.replace('HTSD_dat', '')))) return false;
      if (key === 'Ngay_Full') {
        const value = targetData[key];
        const currentYear = new Date().getFullYear();
        const defaultPattern = new RegExp(`^[.\s,]*ngày[.\s]*tháng[.\s]*năm\\s*${currentYear}$`);
        if (defaultPattern.test(value)) return false;
      }
      return true;
    });
    
    if (!hasRealData) return false;
    const groupMatch = groupKey.match(/^([A-Z]+)(\d*)$/);
    const groupSuffix = groupMatch ? groupMatch[2] : '';
    const inputFieldName = groupSuffix ? `HTSD_dat${groupSuffix}` : 'HTSD_dat';
    const htsdInput = document.querySelector(`[data-ph="${inputFieldName}"]`);
    if (!htsdInput) return false;
    const htsdContainer = htsdInput.closest('[data-field-type="htsd_custom"]');
    if (!htsdContainer) return false;
    const loai1Active = htsdContainer.querySelector(".htsd-toggle-loai1")?.classList.contains("active") || false;
    const loai2Active = htsdContainer.querySelector(".htsd-toggle-loai2")?.classList.contains("active") || false;
    let printMode = null;
    if (loai1Active && !loai2Active) printMode = "loai1";
    else if (loai2Active && !loai1Active) printMode = "loai2";
    else if (loai1Active && loai2Active) printMode = "both";
    const htsdValue = htsdInput.value.trim();
    if (!loai1Active && !loai2Active && !htsdValue) return false;
    const htsdData =  {value: htsdValue || "", printMode: printMode,};
    const htsdFieldName = groupSuffix ? `HTSD_dat${groupSuffix}` : 'HTSD_dat';
    targetData[htsdFieldName] = htsdData;
    return true;
  }

  function syncLandTypes(targetGroup, changedFields = [], oldData = null) {return;}
  
  function normalizeValue(val) {
    if (val === undefined || val === null || val === "") return null;
    if (typeof val === "object") return JSON.stringify(val);
    return String(val);
  }

  function preserveLocationInD(oldD, newD) {
    if (!oldD || !newD) return newD;
    try {
      const oldEntries = oldD.split(';').map(e => e.trim()).filter(Boolean);
      const oldLocations = {};
      oldEntries.forEach(entry => {
        const parts = entry.split('|');
        if (parts.length >= 2) {
          const code = parts[0].trim();
          const location = parts[1].trim();
          if (location) {oldLocations[code] = location;}
        }
      });
      const newEntries = newD.split(';').map(e => e.trim()).filter(Boolean);
      const result = newEntries.map(entry => {
        const parts = entry.split('|');
        if (parts.length >= 1) {
          const code = parts[0].trim();
          const location = parts[1]?.trim() || oldLocations[code] || '';
          const area = parts[2]?.trim() || '';
          return `${code}|${location}|${area}`;
        }
        return entry;
      });
      return result.join(';');
    } catch (error) {
      return newD;
    }
  }

  function saveFormData(fileName, formData, reusedGroups, reusedGroupSources, config) {
    try {
      const filteredFormData = {};
      const phMapping = window.stateManager?.getRenderDataStructures?.()?.phMapping || {};
      Object.keys(formData).forEach(key => {
        if (key.endsWith('TXT')) return;
        if (key.endsWith('Text') || key.endsWith('_Text')) return;
        if (key === 'Dia_chi' || key.match(/^Dia_chi\d+$/)) return;
        if (key === 'Ngay_Full' || key.match(/^Ngay_Full\d+$/)) return;
        if (key === 'Ngay_Xnhan' || key.match(/^Ngay_Xnhan\d+$/)) return;
        const fieldDef = phMapping[key];
        if (fieldDef && (fieldDef.hidden === true || fieldDef.hidden === "true")) return;
        filteredFormData[key] = formData[key];
      });
      const slFields = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG'];
      const suffixes = new Set(['']);
      Object.keys(filteredFormData).forEach(key => {
        slFields.forEach(field => {
          if (key.startsWith(field)) {
            const suffix = key.replace(field, '');
            if (suffix === '' || /^\d+$/.test(suffix)) {
              suffixes.add(suffix);
            }
          }
        });
      });
      
      suffixes.forEach(suffix => {
        let total = 0;
        let hasAnyValue = false;
        slFields.forEach(field => {
          const fieldKey = `${field}${suffix}`;
          if (filteredFormData[fieldKey]) {
            const value = parseFloat(String(filteredFormData[fieldKey]).replace(/,/g, '.')) || 0;
            if (value > 0) {
              total += value;
              hasAnyValue = true;
            }
          }
        });
        if (hasAnyValue && total > 0) {
          const tongStKey = `Tong_st${suffix}`;
          filteredFormData[tongStKey] = total.toString();
        }
      });
      
      const allDataGroups = getAllSessionData();
      let dataGroups = parseFormDataToGroups(filteredFormData, config);
      const actuallyReusedLocalStorageGroups = new Set();
      const allSubgroupsToExclude = new Set();
      if (reusedGroups && reusedGroups.size > 0) {
        reusedGroups.forEach((reusedKey) => {
          if (reusedKey.startsWith("localStorage:")) {
            const groupKey = reusedKey.replace("localStorage:", "");
            actuallyReusedLocalStorageGroups.add(groupKey);
            if (config?.fieldMappings) {
              const mapping = config.fieldMappings.find(m => m.group === groupKey && m.source === "localStorage");
              if (mapping && mapping.subgroups) {
                mapping.subgroups.forEach((subgroup) => {
                  const subgroupId = typeof subgroup === "string" ? subgroup : subgroup.id;
                  allSubgroupsToExclude.add(subgroupId);
                });
              }
            }
          }
        });
      }
      
      allSubgroupsToExclude.forEach(subgroupId => {if (dataGroups[subgroupId]) {delete dataGroups[subgroupId];}});
      actuallyReusedLocalStorageGroups.forEach(groupId => {if (dataGroups[groupId]) {delete dataGroups[groupId];}});
      const currentProfileId = window.profileManager?.getSelectedProfileId?.();
      const processedGroups = new Set(); 
      if (reusedGroups && reusedGroups.size > 0) {
        reusedGroups.forEach((reusedKey) => {
          const isFromLocalStorage = reusedKey.startsWith("localStorage:");
          if (isFromLocalStorage) {
            const groupKey = reusedKey.replace("localStorage:", "");
            if (dataGroups[groupKey]) {delete dataGroups[groupKey];}
            processedGroups.add(groupKey);
            return;
          }
          const groupKey = reusedKey;
          const sourceInfo = reusedGroupSources?.get?.(reusedKey);
          if (!sourceInfo || !sourceInfo.sourceData) {
            processedGroups.add(groupKey);
            return;
          }
          let sourceData = sourceInfo.sourceData;
          let sourceGroupKey = sourceInfo.sourceGroupKey;
          let sourceFileName = sourceInfo.sourceFileName;
          if (typeof sourceFileName === 'object' && sourceFileName !== null) {
            if (sourceFileName.commune && sourceFileName.profile) {
              sourceFileName = `${sourceFileName.commune}/${sourceFileName.profile}`;
            } else {
              sourceFileName = JSON.stringify(sourceFileName);
            }
          }
          if (sourceData.fromProfile && sourceData.sourceGroup) {
            const refProfile = sourceData.fromProfile;
            const refGroup = sourceData.sourceGroup;
            if (refProfile.commune === currentProfileId.commune && refProfile.profile === currentProfileId.profile) {
              sourceData = allDataGroups[refGroup];
            } else {
              const refProfileData = window.profileManager?.getProfileData?.(refProfile.commune, refProfile.profile);
              sourceData = refProfileData?.[refGroup];
            }
            sourceFileName = `${refProfile.commune}/${refProfile.profile}`;
            sourceGroupKey = refGroup;
          }
          if (!sourceData) {processedGroups.add(groupKey); return;}
          const isSameProfile = !sourceFileName || sourceFileName === `${currentProfileId.commune}/${currentProfileId.profile}`;
          const newData = dataGroups[groupKey];
          if (!newData) {
            updateHTSDFields(groupKey, allDataGroups[sourceGroupKey] || {});
            processedGroups.add(groupKey);
            return;
          }
          const comparisonResult = isSameProfile ? compareData(sourceData, newData, false) : compareData(sourceData, newData, true);  
          const onlySpecialChanged = onlySpecialFieldsChanged(sourceData, newData);
          if (isSameProfile) {
            if (comparisonResult === "IDENTICAL") {
              delete dataGroups[groupKey];
              processedGroups.add(groupKey);
            } else if (comparisonResult === "ONLY_ADDITIONS" || onlySpecialChanged) {
              const oldSessionData = JSON.parse(JSON.stringify(allDataGroups[sourceGroupKey]));
              Object.keys(newData).forEach(key => {allDataGroups[sourceGroupKey][key] = newData[key];});
              updateHTSDFields(groupKey, allDataGroups[sourceGroupKey]);
              syncLandTypes(allDataGroups[sourceGroupKey], Object.keys(newData), oldSessionData);
              delete dataGroups[groupKey];
              processedGroups.add(groupKey);
            }
          } else {
            if (onlySpecialChanged) {
              const [commune, profile] = sourceFileName.split('/');
              const targetProfileData = window.profileManager?.getProfileData?.(commune, profile);
              if (targetProfileData && targetProfileData[sourceGroupKey]) {
                const oldSessionData = JSON.parse(JSON.stringify(targetProfileData[sourceGroupKey]));
                Object.keys(newData).forEach(key => {targetProfileData[sourceGroupKey][key] = newData[key];});
                updateHTSDFields(groupKey, targetProfileData[sourceGroupKey]);
                syncLandTypes(targetProfileData[sourceGroupKey], Object.keys(newData), oldSessionData);
                window.profileManager?.saveToProfile?.(commune, profile, targetProfileData);
              }
              
              const existingReference = Object.entries(allDataGroups).find(([key, data]) => {
                return data && data.fromProfile && data.fromProfile.commune === commune && data.fromProfile.profile === profile && data.sourceGroup === sourceGroupKey;
              });
              
              if (!existingReference) {
                const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
                allDataGroups[newGroupKey] = {
                  fromProfile: { commune, profile },
                  sourceGroup: sourceGroupKey
                };
                // Update mapping so word_file_mapping uses the new group key
                if (!window.subgroupToSavedGroupKeyMap) {window.subgroupToSavedGroupKeyMap = new Map();}
                window.subgroupToSavedGroupKeyMap.set(groupKey, newGroupKey);
              } else {
                // Use existing reference
                if (!window.subgroupToSavedGroupKeyMap) {window.subgroupToSavedGroupKeyMap = new Map();}
                window.subgroupToSavedGroupKeyMap.set(groupKey, existingReference[0]);
              }
              delete dataGroups[groupKey];
              processedGroups.add(groupKey);
            } else if (comparisonResult === "IDENTICAL") {
              const [commune, profile] = sourceFileName.split('/');
              const existingReference = Object.entries(allDataGroups).find(([key, data]) => {
                return data && data.fromProfile && data.fromProfile.commune === commune && data.fromProfile.profile === profile && data.sourceGroup === sourceGroupKey;
              });
              
              if (!existingReference) {
                const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
                allDataGroups[newGroupKey] = {
                  fromProfile: { commune, profile },
                  sourceGroup: sourceGroupKey
                };
                // Update mapping so word_file_mapping uses the new group key
                if (!window.subgroupToSavedGroupKeyMap) {window.subgroupToSavedGroupKeyMap = new Map();}
                window.subgroupToSavedGroupKeyMap.set(groupKey, newGroupKey);
              } else {
                // Use existing reference
                if (!window.subgroupToSavedGroupKeyMap) {window.subgroupToSavedGroupKeyMap = new Map();}
                window.subgroupToSavedGroupKeyMap.set(groupKey, existingReference[0]);
              }
              delete dataGroups[groupKey];
              processedGroups.add(groupKey);
            } else if (comparisonResult === "ONLY_ADDITIONS") {
              const [commune, profile] = sourceFileName.split('/');
              const targetProfileData = window.profileManager?.getProfileData?.(commune, profile);
              if (targetProfileData && targetProfileData[sourceGroupKey]) {
                const oldSessionData = JSON.parse(JSON.stringify(targetProfileData[sourceGroupKey]));
                Object.keys(newData).forEach(key => {targetProfileData[sourceGroupKey][key] = newData[key];});
                updateHTSDFields(groupKey, targetProfileData[sourceGroupKey]);
                syncLandTypes(targetProfileData[sourceGroupKey], Object.keys(newData), oldSessionData);
                window.profileManager?.saveToProfile?.(commune, profile, targetProfileData);
              }
              
              const existingReference = Object.entries(allDataGroups).find(([key, data]) => {
                return data && data.fromProfile && data.fromProfile.commune === commune && data.fromProfile.profile === profile && data.sourceGroup === sourceGroupKey;
              });
              
              if (!existingReference) {
                const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
                allDataGroups[newGroupKey] = {
                  fromProfile: { commune, profile },
                  sourceGroup: sourceGroupKey
                };
                // Update mapping so word_file_mapping uses the new group key
                if (!window.subgroupToSavedGroupKeyMap) {window.subgroupToSavedGroupKeyMap = new Map();}
                window.subgroupToSavedGroupKeyMap.set(groupKey, newGroupKey);
              } else {
                // Use existing reference
                if (!window.subgroupToSavedGroupKeyMap) {window.subgroupToSavedGroupKeyMap = new Map();}
                window.subgroupToSavedGroupKeyMap.set(groupKey, existingReference[0]);
              }
              
              delete dataGroups[groupKey];
              processedGroups.add(groupKey);
            } else if (comparisonResult === "HAS_CHANGES") {
              const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
              allDataGroups[newGroupKey] = newData;
              updateHTSDFields(groupKey, allDataGroups[newGroupKey]);
              syncLandTypes(allDataGroups[newGroupKey], Object.keys(newData), null);
              // Update mapping so word_file_mapping uses the new group key
              if (!window.subgroupToSavedGroupKeyMap) {window.subgroupToSavedGroupKeyMap = new Map();}
              window.subgroupToSavedGroupKeyMap.set(groupKey, newGroupKey);
              delete dataGroups[groupKey];
              processedGroups.add(groupKey);
            } else {
              const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
              allDataGroups[newGroupKey] = newData;
              updateHTSDFields(groupKey, allDataGroups[newGroupKey]);
              syncLandTypes(allDataGroups[newGroupKey], Object.keys(newData), null);
              // Update mapping so word_file_mapping uses the new group key
              if (!window.subgroupToSavedGroupKeyMap) {window.subgroupToSavedGroupKeyMap = new Map();}
              window.subgroupToSavedGroupKeyMap.set(groupKey, newGroupKey);
              delete dataGroups[groupKey];
              processedGroups.add(groupKey);
            }
          }
        });
      }
      
      for (const groupKey of Object.keys(dataGroups)) {
        if (processedGroups.has(groupKey)) continue;
        const newData = dataGroups[groupKey];
        const hasRealData = Object.keys(newData).some(key => {
          if (key === 'HTSD_dat' || key.startsWith('HTSD_dat') && /^[A-Z]*\d*$/.test(key.replace('HTSD_dat', ''))) return false;
          if (key === 'Ngay_Full') {
            const value = newData[key];
            const currentYear = new Date().getFullYear();
            const defaultPattern = new RegExp(`^[.\s,]*ngày[.\s]*tháng[.\s]*năm\\s*${currentYear}$`);
            if (defaultPattern.test(value)) return false;
          }
          return true;
        });
        
        if (!hasRealData) {delete dataGroups[groupKey]; continue;}
        const currentType = getGroupType(groupKey);
        let foundMatch = false;
        
        for (const [existingGroupKey, existingGroupData] of Object.entries(allDataGroups)) {
          if (existingGroupData && existingGroupData.fromProfile && existingGroupData.sourceGroup) {continue;}
          const existingType = getGroupType(existingGroupKey);
          if (currentType !== existingType) continue;
          const currentGroupType = getGroupTypeFromKey(groupKey);
          if (currentGroupType) {
            const sameEntity = isSameEntity(existingGroupData, newData, currentGroupType);
            if (sameEntity) {
              const oldSessionData = JSON.parse(JSON.stringify(existingGroupData));
              Object.keys(newData).forEach(key => {existingGroupData[key] = newData[key];});
              updateHTSDFields(groupKey, existingGroupData);
              syncLandTypes(existingGroupData, Object.keys(newData), oldSessionData);
              foundMatch = true;
              delete dataGroups[groupKey];
              break;
            }
          }
          
          const comparisonResult = compareData(existingGroupData, newData, true);
          if (comparisonResult === "IDENTICAL" || comparisonResult === "ONLY_ADDITIONS") {
            const oldSessionData = JSON.parse(JSON.stringify(existingGroupData));
            Object.keys(newData).forEach(key => {existingGroupData[key] = newData[key];});
            updateHTSDFields(groupKey, existingGroupData);
            syncLandTypes(existingGroupData, Object.keys(newData), oldSessionData);
            foundMatch = true;
            delete dataGroups[groupKey];
            break;
          }
        }
        
        if (!foundMatch) {
          const versionedKey = generateVersionedKey(groupKey, allDataGroups);
          allDataGroups[versionedKey] = newData;
          updateHTSDFields(groupKey, allDataGroups[versionedKey]);
          syncLandTypes(allDataGroups[versionedKey], Object.keys(newData), null);
          if (!window.subgroupToSavedGroupKeyMap) {window.subgroupToSavedGroupKeyMap = new Map();}
          window.subgroupToSavedGroupKeyMap.set(groupKey, versionedKey);
          delete dataGroups[groupKey];
        } else {
          const matchedKey = Object.keys(allDataGroups).find(existingGroupKey => {
            if (allDataGroups[existingGroupKey] && allDataGroups[existingGroupKey].fromProfile) return false;
            const existingType = getGroupType(existingGroupKey);
            const currentType = getGroupType(groupKey);
            if (currentType !== existingType) return false;
            const comparisonResult = compareData(allDataGroups[existingGroupKey], newData, false);
            return comparisonResult === "IDENTICAL" || comparisonResult === "ONLY_ADDITIONS";
          });
          if (matchedKey) {
            if (!window.subgroupToSavedGroupKeyMap) {window.subgroupToSavedGroupKeyMap = new Map();}
            window.subgroupToSavedGroupKeyMap.set(groupKey, matchedKey);
          }
        }
      }
      
      if (window.profileManager && currentProfileId) {
        const selectedId = window.profileManager.getSelectedProfileId();
        if (selectedId.commune && selectedId.profile) {
          window.profileManager.saveToProfile(selectedId.commune, selectedId.profile, allDataGroups);
          if (window.profileManager.updateLastUsed) {
            window.profileManager.updateLastUsed(selectedId.commune, selectedId.profile);
          }
          
          // Optimize word_file_mapping IDs with conditions
          const mappingCount = Object.keys(allDataGroups).length;
          if (mappingCount > 100 && Math.random() < 0.1) { // Only when > 100 records AND 10% chance
            window.ipcRenderer?.invoke("optimize-word-file-mapping-ids")
              .then(result => {
                if (result?.success && result?.count > 0) {
                  console.log(`✅ ${result.message}`);
                }
              })
              .catch(err => console.error('❌ Error optimizing word file mapping IDs:', err));
          }
          
          return true;
        }
      }
      return false;
    } catch (err) {
      return false;
    }
  }

  function getAllSessionData() {
    try {
      if (window.profileManager) {
        const selectedProfile = window.profileManager.getSelectedProfile();
        if (selectedProfile) {return selectedProfile;}
      }
      return {};
    } catch {
      return {};
    }
  }

  function getAvailableMenGroups() {
    const allData = getAllSessionData();
    const available = [];
    const currentProfileId = window.profileManager?.getSelectedProfileId?.();
    Object.keys(allData).forEach((groupKey) => {
      const groupData = allData[groupKey];
      if (!groupData || typeof groupData !== "object") return;
      let displayData = groupData;
      let isReference = false;
      if (groupData.fromProfile && groupData.sourceGroup) {
        isReference = true;
        const sourceProfile = groupData.fromProfile;
        const sourceGroup = groupData.sourceGroup;
        let sourceData = null;
        if (sourceProfile.commune === currentProfileId.commune && sourceProfile.profile === currentProfileId.profile) {
          sourceData = allData[sourceGroup];
        } else {
          const profileData = window.profileManager?.getProfileData?.(sourceProfile.commune, sourceProfile.profile);
          sourceData = profileData?.[sourceGroup];
        }
        if (sourceData) {displayData = sourceData;}
      }
      const timestampMatch = groupKey.match(/^(.+)_(\d{8}_\d{6,9})$/);
      let displayName;
      if (timestampMatch) {
        const baseKey = timestampMatch[1];
        const timestamp = timestampMatch[2];
        const formattedTime = formatTimestampForDisplay(timestamp);
        if (baseKey.startsWith("MEN")) {
          displayName = `${displayData.Name || displayData.CCCD || "Chưa có tên"} (${formattedTime})`;
        } else if (baseKey.startsWith("INFO")) {
          const gcn_so = displayData.GCN_so || '';
          const tds = displayData.TDS || '';
          const tbd = displayData.TBD || '';
          const landInfo = [gcn_so, tds, tbd].filter(Boolean).join('/') || 'Thông tin thửa đất';
          displayName = `${landInfo} (${formattedTime})`;
        } else if (baseKey.startsWith("CONTRACT")) {
          displayName = `Thông tin Hợp đồng (${formattedTime})`;
        } else if (baseKey.startsWith("ASSET")) {
          displayName = `Tài sản gắn liền với đất (${formattedTime})`;  
        } else if (baseKey.startsWith("HOME")) {
          const homeInfo = displayData.Mso_hoso || displayData.Tluc_so || displayData.So_Tr || displayData.Dmuc_canXDNVTchinh || 'Thông tin cơ quan';
          displayName = `${homeInfo} (${formattedTime})`;
        } else {
          displayName = `${baseKey} (${formattedTime})`;
        }
      } else {
        if (groupKey.startsWith("MEN")) {
          displayName = `${displayData.Name || displayData.CCCD || "Chưa có tên"}`;
        } else if (groupKey.startsWith("INFO")) {
          const gcn_so = displayData.GCN_so || '';
          const tds = displayData.TDS || '';
          const tbd = displayData.TBD || '';
          const landInfo = [gcn_so, tds, tbd].filter(Boolean).join('/') || 'Thông tin thửa đất';
          displayName = landInfo;
        } else if (groupKey.startsWith("CONTRACT")) {
          displayName = `Thông tin Hợp đồng`;
        } else if (groupKey.startsWith("ASSET")) {
          displayName = `Tài sản gắn liền với đất`;
        } else if (groupKey.startsWith("HOME")) {
          const homeInfo = displayData.Mso_hoso || displayData.Tluc_so || displayData.So_Tr || displayData.Dmuc_canXDNVTchinh || 'Thông tin cơ quan';
          displayName = homeInfo;
        } else {
          displayName = groupKey;
        }
      }
      if (isReference) {displayName += " 🔗";}
      available.push({
        groupKey, 
        menKey: groupKey, 
        fileName: `${currentProfileId.commune}/${currentProfileId.profile}`, 
        data: displayData, 
        displayName, 
        timestamp: timestampMatch ? timestampMatch[2] : null,
        isReference: isReference
      });
    });
    available.sort((a, b) => {
      if (a.timestamp && b.timestamp) {return b.timestamp.localeCompare(a.timestamp);}
      if (a.timestamp) return -1;
      if (b.timestamp) return 1;
      return a.displayName.localeCompare(b.displayName);
    });
    return available;
  }

  function getMenGroupData(fileName, menKey) {
    const allData = getAllSessionData();
    if (allData && allData[menKey]) {
      const data = allData[menKey];
      if (data.fromProfile && data.sourceGroup) {
        const sourceProfile = data.fromProfile;
        const sourceGroup = data.sourceGroup;
        let sourceData = null;
        const currentProfileId = window.profileManager?.getSelectedProfileId?.();
        if (sourceProfile.commune === currentProfileId.commune && sourceProfile.profile === currentProfileId.profile) {
          sourceData = allData[sourceGroup];
        } else {
          const profileData = window.profileManager?.getProfileData?.(sourceProfile.commune, sourceProfile.profile);
          sourceData = profileData?.[sourceGroup];
        }
        if (sourceData) {return sourceData;}
      }
      return data;
    }
    return null;
  }

  function clearAllSessionData() {
    if (window.profileManager) {
      const selectedProfileId = window.profileManager.getSelectedProfileId();
      if (selectedProfileId.commune && selectedProfileId.profile) {
        window.profileManager.saveToProfile(selectedProfileId.commune, selectedProfileId.profile, {});
      }
    }
  }

  function hasPersistedSession() {
    try {
      const sessionData = getAllSessionData();
      return !!sessionData && Object.keys(sessionData).length > 0;
    } catch (error) {
      return false;
    }
  }

  if (typeof window !== "undefined") {
    window.sessionStorageManager = {
      saveFormData,
      getAllSessionData,
      getAvailableMenGroups,
      getMenGroupData,
      clearAllSessionData,
      hasPersistedSession,
      parseFormDataToGroups,
      generateVersionedKey,
      compareData,
      onlySpecialFieldsChanged,
      isSameEntity,
      getGroupType,
      getGroupTypeFromKey,
      updateHTSDFields,
      syncLandTypes
    };
  }
})();