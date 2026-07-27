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

  function getReuseGroupSortKey(group) { return String(group?.timestamp || "");}

  function sortReuseGroups(groups) {
    return [...groups].sort((a, b) => {
      const aTime = getReuseGroupSortKey(a);
      const bTime = getReuseGroupSortKey(b);
      if (aTime && bTime) {return aTime.localeCompare(bTime);}
      if (aTime) return -1;
      if (bTime) return 1;
      return String(a?.displayName || a?.fileName || '').localeCompare(String(b?.displayName || b?.fileName || ''), 'vi');
    });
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
        if (val1 !== val2) { return false;}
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
        const isChiaLD = key.match(/^Chia_LD\d*$/);
        const isSV = key.match(/^SV\d*$/);
        const isConditionalField = key.match(/^(Cnhat_CG_Gthong|Tdoi_DV_Hchinh)\d*$/);
        if (isHTSD || isTHSD || isLandType || isChiaLD || isSV || isConditionalField) continue;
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
      const isChiaLD = key.match(/^Chia_LD\d*$/);
      const isSV = key.match(/^SV\d*$/);
      const isConditionalField = key.match(/^(Cnhat_CG_Gthong|Tdoi_DV_Hchinh)\d*$/);
      if (isHTSD || isTHSD || isLandType || isChiaLD || isSV || isConditionalField) {
        hasSpecialFieldChange = true;
      } else {
        hasNormalFieldChange = true;
      }
    }
    return hasSpecialFieldChange && !hasNormalFieldChange;
  }

  function parseFormDataToGroups(formData, config) {
    const groups = {};
    const schemaToSuffixMap = {};
    const fieldToSchemaMap = {};
    const schemaOrderMap = {};
    const isAutoGeneratedField = (fieldName) => {
      const match = fieldName.match(/^([A-Za-z_]+?)(\d*)$/);
      if (!match) return false;
      const baseName = match[1];
      const autoGeneratedBaseFields = ['gt', 'NameT', 'Sex', 'Ngay_Full', 'TDTich_LD', 'TDTich_LDC', 'LD_VT', 'Tgiam_TLD'];
      if (autoGeneratedBaseFields.includes(baseName)) return true;
      if (baseName.endsWith('TXT') || baseName.endsWith('VND')) {
        const fieldInTemplate = config?.fieldSchemas && Object.values(config.fieldSchemas).some(schema => 
          schema.fields && schema.fields.some(f => f.name === baseName)
        );
        return !fieldInTemplate;
      }
      return false;
    };

    if (config?.fieldMappings) {
      config.fieldMappings.forEach((mapping, mappingIndex) => {
        if (!mapping.schema) return;
        schemaOrderMap[mapping.schema] = mappingIndex;
        const schemaDef = config.fieldSchemas?.[mapping.schema];
        (schemaDef?.fields || []).forEach((field) => {
          if (!fieldToSchemaMap[field.name]) fieldToSchemaMap[field.name] = new Set();
          fieldToSchemaMap[field.name].add(mapping.schema);
        });
        if (mapping.subgroups) {
          mapping.subgroups.forEach((subgroupDef, index) => {
            const subgroupId = typeof subgroupDef === "string" ? subgroupDef : subgroupDef.id;
            const suffix = mapping.suffixes && mapping.suffixes[index] ? mapping.suffixes[index] : "";
            if (!schemaToSuffixMap[mapping.schema]) schemaToSuffixMap[mapping.schema] = {};
            schemaToSuffixMap[mapping.schema][suffix] = subgroupId;
          });
        }
      });
    }

    const resolveGroupKey = (fieldName, suffix = "") => {
      const schemas = Array.from(fieldToSchemaMap[fieldName] || []).sort((a, b) => (schemaOrderMap[a] ?? 999) - (schemaOrderMap[b] ?? 999));
      for (const schema of schemas) {
        const suffixMap = schemaToSuffixMap[schema] || {};
        if (suffix in suffixMap) return suffixMap[suffix];
        if (suffix !== "" && "" in suffixMap) return suffixMap[""];
      }
      return null;
    };

    const normalizeMdsdStorageKey = (key) => {
      if (key === 'MDSD_dat_C_S' || key === 'MDSD_dat_C_D' || key === 'MDSD_dat_C' || key === 'MDSD_dat_S' || key === 'MDSD_dat_D' || key === 'MDSD_dat') {
        return key;
      }
      const match = key.match(/^(MDSD_dat(?:_[A-Z])?)(?:_([SD]))?(\d+)?$/);
      if (!match) return key;
      const baseField = match[1];
      const variant = match[2] || '';
      if (variant) return `${baseField}_${variant}`;
      return baseField;
    };

    const addValue = (groupKey, storageKey, value) => {
      if (!groupKey) return;
      if (!groups[groupKey]) groups[groupKey] = {};
      groups[groupKey][storageKey] = value;
    };

    Object.keys(formData).forEach((key) => {
      if (isAutoGeneratedField(key)) { return;}
      if (key.match(/^MDSD_dat_[SD]_[SD]/) || key.match(/^MDSD_dat_[A-Z]_[SD]_[SD]/)) return;
      let groupKey = null;
      let storageKey = key;
      const mdsdMatch = key.match(/^(MDSD_dat(?:_[A-Z])?)(?:_([SD]))?(\d+)?$/);
      if (mdsdMatch) {
        let baseField = mdsdMatch[1];
        let variant = mdsdMatch[2] || "";
        const suffix = mdsdMatch[3] || "";
        const misparsed = baseField.match(/^(.+)_([SD])$/);
        if (misparsed && !variant) {
          baseField = misparsed[1];
          variant = misparsed[2];
        }
        storageKey = normalizeMdsdStorageKey(variant ? `${baseField}_${variant}${suffix}` : `${baseField}${suffix}`);
        groupKey = resolveGroupKey(baseField, suffix) || resolveGroupKey(baseField, "");
      }
      if (!groupKey) {
        const htsdMatch = key.match(/^(HTSD_dat[A-Z]*)(\d+)$/);
        if (htsdMatch) {
          storageKey = htsdMatch[1];
          groupKey = resolveGroupKey(htsdMatch[1], htsdMatch[2]);
        }
      }
      if (!groupKey) {
        const suffixMatch = key.match(/^([A-Za-z_]+?)(\d+)$/);
        if (suffixMatch) {
          const fieldName = suffixMatch[1];
          const suffix = suffixMatch[2];
          if (fieldName === 'MDSD_dat_S' || fieldName === 'MDSD_dat_D') return;
          groupKey = resolveGroupKey(fieldName, suffix) || resolveGroupKey(fieldName, "");
          storageKey = normalizeMdsdStorageKey(fieldName);
        } else {
          groupKey = resolveGroupKey(key, "");
        }
      }
      if (key === 'MDSD_dat_C' || key === 'MDSD_dat_S' || key === 'MDSD_dat_D' || key === 'MDSD_dat_C_S' || key === 'MDSD_dat_C_D') {
        storageKey = key;
      }
      if (!groupKey && formData[key] && formData[key] !== '') { groupKey = 'INFO';}
      addValue(groupKey, storageKey, formData[key]);
    });
    return groups;
  }

  function updateHTSDFields(groupKey, targetData) {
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
    if (inputFieldName === 'HTSD_dat' || inputFieldName.match(/^HTSD_dat\d+$/)) { return false;}
    if (targetData[inputFieldName]) { return true;}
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

  function syncLandTypes(targetGroup, changedFields = [], oldData = null, preserveAllDLocations = false) {
    if (!targetGroup || typeof targetGroup !== 'object') return;
    const hasMdsdFields = Object.keys(targetGroup).some(key => key.startsWith('MDSD_dat'));
    if (!hasMdsdFields) return;
    if (changedFields.length > 0) {
      const hasMdsdChanges = changedFields.some(field => field.startsWith('MDSD_dat'));
      if (!hasMdsdChanges) return;
    }
    const mdsdData = {};
    const originalDValues = {};
    const shouldSyncFromS = {};
    Object.keys(targetGroup).forEach(key => {
      if (key.startsWith('MDSD_dat')) { mdsdData[key] = targetGroup[key];}
    });
    const changedDFields = changedFields.filter(f => /^(MDSD_dat(?:_[A-Z])?)_D(\d*)$/.test(f) || f === 'MDSD_dat_D');
    const changedSFields = changedFields.filter(f => /^(MDSD_dat(?:_[A-Z])?)_S(\d*)$/.test(f));
    changedSFields.forEach(sField => {
      const match = sField.match(/^(MDSD_dat(?:_[A-Z])?)_S(\d*)$/);
      const base = match[1];
      const numSuffix = match[2] || '';
      const suffix = base === 'MDSD_dat' ? numSuffix : base.replace('MDSD_dat', '_') + numSuffix;
      const correspondingD = suffix ? `MDSD_dat_D${suffix.replace(/^_/, '')}` : 'MDSD_dat_D';
      if (changedDFields.includes(correspondingD)) return;
      shouldSyncFromS[suffix] = true;
    });
    Object.keys(targetGroup).forEach(key => {
      if (!key.startsWith('MDSD_dat')) return;
      const isD = /^(MDSD_dat(?:_[A-Z])?)_D(\d*)$/.test(key) || key === 'MDSD_dat_D';
      if (!isD || !targetGroup[key]) return;
      const dMatch = key.match(/^(MDSD_dat(?:_[A-Z])?)_D(\d*)$/);
      const base = dMatch ? dMatch[1] : 'MDSD_dat';
      const numSuffix = dMatch ? (dMatch[2] || '') : '';
      const suffix = base === 'MDSD_dat' ? numSuffix : base.replace('MDSD_dat', '_') + numSuffix;
      const wasDExplicitlyChanged = changedFields.includes(key);
      if (preserveAllDLocations || !wasDExplicitlyChanged) { originalDValues[key] = targetGroup[key];}
      if (shouldSyncFromS[suffix]) { delete originalDValues[key];}
    });
    if (Object.keys(mdsdData).length === 0) return;
    if (window.LandTypeHandlers?.generateAllLandTypeFormats) {
      const originalSValues = {};
      Object.keys(mdsdData).forEach(key => {
        if (/^MDSD_dat(?:_[A-Z])?_S\d*$/.test(key) && mdsdData[key]) {
          originalSValues[key] = mdsdData[key];
        }
      });
      window.LandTypeHandlers.generateAllLandTypeFormats(mdsdData);
      Object.keys(originalSValues).forEach(key => {
        if (originalSValues[key]) {
          mdsdData[key] = originalSValues[key];
        }
      });
      Object.keys(shouldSyncFromS).forEach(suffix => {
        const sKey = suffix ? `MDSD_dat_S${suffix.replace(/^_/, '')}` : 'MDSD_dat_S';
        const dKey = suffix ? `MDSD_dat_D${suffix.replace(/^_/, '')}` : 'MDSD_dat_D';
        if (mdsdData[sKey] && mdsdData[dKey]) {
          const sValue = mdsdData[sKey];
          const dOldValue = mdsdData[dKey];
          const dEntries = dOldValue.split(';').map(e => e.trim()).filter(Boolean);
          const dLocations = {};
          dEntries.forEach(entry => {
            const parts = entry.split('|');
            if (parts.length >= 3) {
              dLocations[parts[0]] = parts[1];
            } else if (parts.length === 2) {
              dLocations[parts[0]] = parts[1];
            }
          });
          const sEntries = sValue.split(';').map(e => e.trim()).filter(Boolean);
          const newD = sEntries.map(entry => {
            const codeMatch = entry.match(/^([A-Z]+)\|?(\d+(?:\.\d+)?)?/i);
            if (codeMatch) {
              const code = codeMatch[1];
              const area = codeMatch[2] || '';
              const loc = dLocations[code] || '';
              return `${code}|${loc}|${area}`.replace(/\|\|/g, '|').replace(/\|$/, '');
            }
            return entry;
          }).join(';');
          mdsdData[dKey] = newD;
        }
      });
      Object.keys(originalDValues).forEach(key => {
        if (mdsdData[key]) {
          mdsdData[key] = preserveLocationInD(originalDValues[key], mdsdData[key]);
        }
      });
      Object.keys(mdsdData).forEach(key => { targetGroup[key] = mdsdData[key];});
    }
  }
  
  function normalizeValue(val) {
    if (val === undefined || val === null || val === "") return null;
    if (typeof val === "object") return JSON.stringify(val);
    return String(val);
  }

  function preserveLocationInD(oldD, newD) {
    if (!oldD || !newD) { return newD;}
    try {
      const oldEntries = oldD.split(';').map(e => e.trim()).filter(Boolean);
      const oldLocations = {};
      oldEntries.forEach(entry => {
        const parts = entry.split('|');
        if (parts.length >= 2) {
          const code = parts[0].trim();
          const location = parts[1].trim();
          if (location) { oldLocations[code] = location; }
        }
      });
      const newEntries = newD.split(';').map(e => e.trim()).filter(Boolean);
      const result = newEntries.map((entry) => {
        const parts = entry.split('|');
        if (parts.length >= 1) {
          const code = parts[0].trim();
          const currentLocation = parts[1]?.trim() || '';
          const location = currentLocation || oldLocations[code] || '';
          const area = parts[2]?.trim() || '';
          return `${code}|${location}|${area}`;
        }
        return entry;
      });
      const finalResult = result.join(';');
      return finalResult;
    } catch (error) {
      console.error('[preserveLocationInD] ERROR:', error);
      return newD;
    }
  }

  function buildNormalizedFormData(formData, phMapping, config) {
    const normalizedFormData = {};
    Object.keys(formData).forEach(key => {
      if (key.endsWith('TXT')) return;
      if (key.endsWith('Text') || key.endsWith('_Text')) return;
      if (key === 'Ngay_Full' || key.match(/^Ngay_Full\d+$/)) return;
      if (key === 'TDTich_LD' || key === 'TDTich_LDC') return;
      if (key === 'Tgiam_TDTich' || key === 'TDTich_TG') return;
      if (key === 'LD_VT' || key === 'Tgiam_TLD') return;
      const fieldDef = phMapping[key];
      if (fieldDef && (fieldDef.hidden === true || fieldDef.hidden === "true")) return;
      normalizedFormData[key] = formData[key];
    });

    const slFields = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG'];
    const suffixes = new Set(['']);
    Object.keys(normalizedFormData).forEach(key => {
      slFields.forEach(field => {
        if (key.startsWith(field)) {
          const suffix = key.replace(field, '');
          if (suffix === '' || /^\d+$/.test(suffix)) suffixes.add(suffix);
        }
      });
    });

    suffixes.forEach(suffix => {
      let total = 0;
      let hasAnyValue = false;
      slFields.forEach(field => {
        const fieldKey = `${field}${suffix}`;
        if (normalizedFormData[fieldKey]) {
          const value = parseFloat(String(normalizedFormData[fieldKey]).replace(/,/g, '.')) || 0;
          if (value > 0) {
            total += value;
            hasAnyValue = true;
          }
        }
      });
      if (hasAnyValue && total > 0) { normalizedFormData[`Tong_st${suffix}`] = total.toString();}
    });

    const landTypeSuffixes = new Set();
    Object.keys(normalizedFormData).forEach(key => {
      const match = key.match(/^MDSD_dat(?:_([A-Z]))?(_[SD])?(\d*)$/);
      if (match) {
        const letter = match[1] || '';
        const variant = match[2] || '';
        const number = match[3] || '';
        const suffix = letter ? `_${letter}${number}` : number;
        landTypeSuffixes.add(suffix);
      }
    });

    landTypeSuffixes.forEach(suffix => {
      const baseKey = suffix.startsWith('_') ? `MDSD_dat${suffix}` : suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
      const sKey = suffix.startsWith('_') ? `MDSD_dat${suffix}_S` : suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
      const dKey = suffix.startsWith('_') ? `MDSD_dat${suffix}_D` : suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
      const skipLandFields = window.stateManager?.getRenderDataStructures?.()?.skipLandFields || new Set();
      const dVisible = !skipLandFields.has(dKey) && document.querySelector(`[data-ph="${dKey}"]`);
      const sVisible = !skipLandFields.has(sKey) && document.querySelector(`[data-ph="${sKey}"]`);
      const baseVisible = !skipLandFields.has(baseKey) && document.querySelector(`[data-ph="${baseKey}"]`);

      let locationMap = {};
      if (normalizedFormData[dKey]) {
        normalizedFormData[dKey].split(';').forEach(entry => {
          const parts = entry.split('|');
          if (parts.length >= 2 && parts[0]) {
            locationMap[parts[0].trim()] = parts[1] ? parts[1].trim() : '';
          }
        });
      }

      if (dVisible && !sVisible && !baseVisible) {
        delete normalizedFormData[sKey];
        delete normalizedFormData[baseKey];
      } else if (sVisible && !dVisible && !baseVisible) {
        const sValue = normalizedFormData[sKey];
        if (sValue) {
          const codes = sValue.split(';').map(e => e.trim()).filter(Boolean).map(entry => {
            const match = entry.match(/^([A-Z]+)/);
            return match ? match[1] : '';
          }).filter(Boolean);
          normalizedFormData[dKey] = codes.map(code => `${code}||`).join(';');
        }
        delete normalizedFormData[baseKey];
      } else if (baseVisible && !dVisible && !sVisible) {
        delete normalizedFormData[dKey];
        delete normalizedFormData[sKey];
      }

      if (Object.keys(locationMap).length > 0) {
        if (!normalizedFormData.__locationMaps) {
          normalizedFormData.__locationMaps = {};
        }
        normalizedFormData.__locationMaps[dKey] = locationMap;
      }
    });

    if (window.LandTypeHandlers?.generateAllLandTypeFormats) { 
      window.LandTypeHandlers.generateAllLandTypeFormats(normalizedFormData);
    }

    if (normalizedFormData.__locationMaps) {
      Object.keys(normalizedFormData.__locationMaps).forEach(dKey => {
        const locationMap = normalizedFormData.__locationMaps[dKey];
        const dValue = normalizedFormData[dKey];
        if (dValue) {
          const entries = dValue.split(';').map(e => e.trim()).filter(Boolean);
          const updatedEntries = entries.map(entry => {
            const parts = entry.split('|');
            const code = parts[0] ? parts[0].trim() : '';
            const location = locationMap[code] !== undefined ? locationMap[code] : '';
            const area = parts[2] ? parts[2].trim() : '';
            return `${code}|${location}|${area}`;
          });
          normalizedFormData[dKey] = updatedEntries.join(';');
        }
      });
      delete normalizedFormData.__locationMaps;
    }

    return normalizedFormData;
  }

  function resolveSourceContext(reusedKey, reusedGroupSources, allDataGroups, currentProfileId) {
    const sourceInfo = reusedGroupSources?.get?.(reusedKey);
    if (!sourceInfo || !sourceInfo.sourceData) return null;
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
      if (refProfile.commune === currentProfileId?.commune && refProfile.profile === currentProfileId?.profile) {
        sourceData = allDataGroups[refGroup];
      } else {
        const refProfileData = window.profileManager?.getProfileData?.(refProfile.commune, refProfile.profile);
        sourceData = refProfileData?.[refGroup];
      }
      sourceFileName = `${refProfile.commune}/${refProfile.profile}`;
      sourceGroupKey = refGroup;
    }

    if (!sourceData) return null;
    return { sourceData, sourceGroupKey, sourceFileName };
  }

  async function applyReusedGroupUpdate({ reusedKey, groupKey, sourceContext, allDataGroups, dataGroups, processedGroups, currentProfileId }) {
    const { sourceData, sourceGroupKey, sourceFileName } = sourceContext;
    const isSameProfile = !sourceFileName || sourceFileName === `${currentProfileId?.commune}/${currentProfileId?.profile}`;
    const newData = dataGroups[groupKey];
    if (!newData) {
      syncLandTypes(allDataGroups[sourceGroupKey] || {}, [], null);
      updateHTSDFields(groupKey, allDataGroups[sourceGroupKey] || {});
      processedGroups.add(groupKey);
      return;
    }
    const comparisonResult = isSameProfile ? compareData(sourceData, newData, false) : compareData(sourceData, newData, true);
    const onlySpecialChanged = onlySpecialFieldsChanged(sourceData, newData);
    const [commune, profile] = sourceFileName.split('/');
    if (isSameProfile) {
      if (comparisonResult === 'IDENTICAL') {
        syncLandTypes(allDataGroups[sourceGroupKey], [], null);
        delete dataGroups[groupKey];
        processedGroups.add(groupKey);
        return;
      }
      if (comparisonResult === 'ONLY_ADDITIONS' || onlySpecialChanged) {
        const oldSessionData = JSON.parse(JSON.stringify(allDataGroups[sourceGroupKey]));
        Object.keys(newData).forEach(key => { allDataGroups[sourceGroupKey][key] = newData[key]; });
        updateHTSDFields(groupKey, allDataGroups[sourceGroupKey]);
        syncLandTypes(allDataGroups[sourceGroupKey], Object.keys(newData), oldSessionData, true);
        delete dataGroups[groupKey];
        processedGroups.add(groupKey);
      }
      return;
    }

    if (comparisonResult === 'HAS_CHANGES') {
      const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
      allDataGroups[newGroupKey] = newData;
      updateHTSDFields(groupKey, allDataGroups[newGroupKey]);
      syncLandTypes(allDataGroups[newGroupKey], Object.keys(newData), null, true);
      if (!window.subgroupToSavedGroupKeyMap) { window.subgroupToSavedGroupKeyMap = new Map(); }
      window.subgroupToSavedGroupKeyMap.set(groupKey, newGroupKey);
      delete dataGroups[groupKey];
      processedGroups.add(groupKey);
      return;
    }

    if (onlySpecialChanged || comparisonResult === 'IDENTICAL' || comparisonResult === 'ONLY_ADDITIONS') {
      if (window.profileManager?.ensureProfileDataLoaded) {
        await window.profileManager.ensureProfileDataLoaded(commune, profile);
      }

      const targetProfileData = window.profileManager?.getProfileData?.(commune, profile);
      if (targetProfileData && targetProfileData[sourceGroupKey]) {
        const oldSessionData = JSON.parse(JSON.stringify(targetProfileData[sourceGroupKey]));
        Object.keys(newData).forEach(key => { targetProfileData[sourceGroupKey][key] = newData[key]; });
        updateHTSDFields(groupKey, targetProfileData[sourceGroupKey]);
        syncLandTypes(targetProfileData[sourceGroupKey], Object.keys(newData), oldSessionData, true);
        await window.profileManager?.saveToProfile?.(commune, profile, targetProfileData);
      }

      const existingReference = Object.entries(allDataGroups).find(([key, data]) => {
        return data && data.fromProfile && data.fromProfile.commune === commune && data.fromProfile.profile === profile && data.sourceGroup === sourceGroupKey;
      });

      if (!existingReference) {
        const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
        allDataGroups[newGroupKey] = { fromProfile: { commune, profile }, sourceGroup: sourceGroupKey };
        if (!window.subgroupToSavedGroupKeyMap) { window.subgroupToSavedGroupKeyMap = new Map(); }
        window.subgroupToSavedGroupKeyMap.set(groupKey, newGroupKey);
      } else {
        if (!window.subgroupToSavedGroupKeyMap) { window.subgroupToSavedGroupKeyMap = new Map(); }
        window.subgroupToSavedGroupKeyMap.set(groupKey, existingReference[0]);
      }
      delete dataGroups[groupKey];
      processedGroups.add(groupKey);
    }
  }

  function applyRemainingGroupUpdate(groupKey, newData, allDataGroups, dataGroups, processedGroups) {
    const persistedGroupKey = window.subgroupToSavedGroupKeyMap?.get?.(groupKey) || groupKey;
    if (persistedGroupKey !== groupKey && allDataGroups[persistedGroupKey]) {
      const existingData = allDataGroups[persistedGroupKey];
      const currentGroupType = getGroupTypeFromKey(groupKey);
      if (currentGroupType && !isSameEntity(existingData, newData, currentGroupType)) {
        const versionedKey = generateVersionedKey(groupKey, allDataGroups);
        allDataGroups[versionedKey] = newData;
        updateHTSDFields(groupKey, allDataGroups[versionedKey]);
        syncLandTypes(allDataGroups[versionedKey], Object.keys(newData), null, true);
        window.subgroupToSavedGroupKeyMap.set(groupKey, versionedKey);
        delete dataGroups[groupKey];
        processedGroups.add(groupKey);
        return true;
      }
      
      const oldSessionData = JSON.parse(JSON.stringify(allDataGroups[persistedGroupKey]));
      const mergedData = { ...allDataGroups[persistedGroupKey] };
      Object.keys(newData).forEach(key => {
        const newValue = newData[key];
        if (key.startsWith('MDSD_dat')) {
          mergedData[key] = newValue;
        } else if (newValue !== undefined && newValue !== null && newValue !== '') {
          mergedData[key] = newValue;
        } else if (!(key in mergedData)) {
          mergedData[key] = newValue;
        }
      });
      allDataGroups[persistedGroupKey] = mergedData;
      updateHTSDFields(persistedGroupKey, allDataGroups[persistedGroupKey]);
      syncLandTypes(allDataGroups[persistedGroupKey], Object.keys(newData), oldSessionData, true);
      delete dataGroups[groupKey];
      processedGroups.add(groupKey);
      return true;
    }

    const currentType = getGroupType(groupKey);
    let scopedEntries = Object.entries(allDataGroups);
    if (currentType) {
      scopedEntries = scopedEntries.filter(([existingGroupKey, existingGroupData]) => {
        if (existingGroupData && existingGroupData.fromProfile && existingGroupData.sourceGroup) return false;
        return getGroupType(existingGroupKey) === currentType;
      });
    }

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

    if (!hasRealData) {
      delete dataGroups[groupKey];
      return true;
    }

    let foundMatch = false;
    for (const [existingGroupKey, existingGroupData] of scopedEntries) {
      const existingType = getGroupType(existingGroupKey);
      if (currentType !== existingType) continue;
      const currentGroupType = getGroupTypeFromKey(groupKey);
      if (currentGroupType) {
        const sameEntity = isSameEntity(existingGroupData, newData, currentGroupType);
        if (sameEntity) {
          const oldSessionData = JSON.parse(JSON.stringify(existingGroupData));
          Object.keys(newData).forEach(key => { 
            const newValue = newData[key];
            if (newValue !== undefined && newValue !== null && newValue !== '') {
              existingGroupData[key] = newValue;
            } else if (!(key in existingGroupData)) {
              existingGroupData[key] = newValue;
            }
          });
          updateHTSDFields(groupKey, existingGroupData);
          syncLandTypes(existingGroupData, Object.keys(newData), oldSessionData, true);
          foundMatch = true;
          delete dataGroups[groupKey];
          break;
        }
      }

      const comparisonResult = compareData(existingGroupData, newData, true);
      if (comparisonResult === 'IDENTICAL' || comparisonResult === 'ONLY_ADDITIONS') {
        const oldSessionData = JSON.parse(JSON.stringify(existingGroupData));
        Object.keys(newData).forEach(key => { 
          const newValue = newData[key];
          if (newValue !== undefined && newValue !== null && newValue !== '') {
            existingGroupData[key] = newValue;
          } else if (!(key in existingGroupData)) {
            existingGroupData[key] = newValue;
          }
        });
        updateHTSDFields(groupKey, existingGroupData);
        syncLandTypes(existingGroupData, Object.keys(newData), oldSessionData, true);
        foundMatch = true;
        delete dataGroups[groupKey];
        break;
      }
    }
    if (!foundMatch) {
      if (groupKey.startsWith('INFO') && window.subgroupToSavedGroupKeyMap?.get?.(groupKey)) {
        const mappedKey = window.subgroupToSavedGroupKeyMap.get(groupKey);
        allDataGroups[mappedKey] = newData;
        updateHTSDFields(mappedKey, allDataGroups[mappedKey]);
        syncLandTypes(allDataGroups[mappedKey], Object.keys(newData), null, true);
        delete dataGroups[groupKey];
        processedGroups.add(groupKey);
        return true;
      }
      const versionedKey = generateVersionedKey(groupKey, allDataGroups);
      allDataGroups[versionedKey] = newData;
      updateHTSDFields(groupKey, allDataGroups[versionedKey]);
      syncLandTypes(allDataGroups[versionedKey], Object.keys(newData), null, true);
      if (!window.subgroupToSavedGroupKeyMap) { window.subgroupToSavedGroupKeyMap = new Map(); }
      window.subgroupToSavedGroupKeyMap.set(groupKey, versionedKey);
      delete dataGroups[groupKey];
      return true;
    }
    if (foundMatch) {
      const matchedKey = Object.keys(allDataGroups).find(existingGroupKey => {
        if (allDataGroups[existingGroupKey] && allDataGroups[existingGroupKey].fromProfile) return false;
        const existingType = getGroupType(existingGroupKey);
        const scopedCurrentType = getGroupType(groupKey);
        if (scopedCurrentType !== existingType) return false;
        const comparisonResult = compareData(allDataGroups[existingGroupKey], newData, false);
        return comparisonResult === 'IDENTICAL' || comparisonResult === 'ONLY_ADDITIONS';
      });
      if (matchedKey) {
        if (!window.subgroupToSavedGroupKeyMap) { window.subgroupToSavedGroupKeyMap = new Map(); }
        window.subgroupToSavedGroupKeyMap.set(groupKey, matchedKey);
      }
    }
    return true;
  }

  function buildReusedGroupExclusions(reusedGroups, config) {
    const actuallyReusedLocalStorageGroups = new Set();
    const allSubgroupsToExclude = new Set();
    if (!reusedGroups || reusedGroups.size === 0) { return { actuallyReusedLocalStorageGroups, allSubgroupsToExclude };}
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
      } else {
        allSubgroupsToExclude.add(reusedKey);
      }
    });
    return { actuallyReusedLocalStorageGroups, allSubgroupsToExclude };
  }

  function removeReferencedGroupVariants(allDataGroups, deletedGroupKey) {
    if (!allDataGroups || !deletedGroupKey) return [];
    const deletedBase = deletedGroupKey.replace(/_\d{8}_\d{6,9}$/, '');
    const deletedKeys = [];
    Object.keys(allDataGroups).forEach(key => {
      const data = allDataGroups[key];
      if (!data || !data.fromProfile || !data.sourceGroup) return;
      const sourceBase = String(data.sourceGroup).replace(/_\d{8}_\d{6,9}$/, '');
      if (sourceBase !== deletedBase) return;
      delete allDataGroups[key];
      deletedKeys.push(key);
    });
    return deletedKeys;
  }

  async function persistCurrentProfileData(allDataGroups, currentProfileId) {
    if (!window.profileManager || !currentProfileId) return false;
    const selectedId = window.profileManager.getSelectedProfileId();
    if (!selectedId?.commune || !selectedId?.profile) return false;
    await window.profileManager.saveToProfile(selectedId.commune, selectedId.profile, allDataGroups);
    if (window.profileManager.updateLastUsed) { window.profileManager.updateLastUsed(selectedId.commune, selectedId.profile);}
    const mappingCount = Object.keys(allDataGroups).length;
    if (mappingCount > 100 && Math.random() < 0.1) {
      window.ipcRenderer?.invoke("optimize-word-file-mapping-ids")
        .then(result => {
          if (result?.success && result?.count > 0) {}
        })
        .catch(err => console.error('❌ Error optimizing word file mapping IDs:', err));
    }
    return true;
  }

  async function saveFormData(fileName, formData, reusedGroups, reusedGroupSources, config) {
    try {
      const phMapping = window.stateManager?.getRenderDataStructures?.()?.phMapping || {};
      const filteredFormData = buildNormalizedFormData(formData, phMapping, config);
      const allDataGroups = getAllSessionData();
      let dataGroups = parseFormDataToGroups(filteredFormData, config);
      const { actuallyReusedLocalStorageGroups, allSubgroupsToExclude } = buildReusedGroupExclusions(reusedGroups, config);
      const newFieldsFromReusedGroups = {};
      allSubgroupsToExclude.forEach(subgroupId => { 
        if (dataGroups[subgroupId]) {
          const newGroupData = dataGroups[subgroupId];
          Object.keys(newGroupData).forEach(fieldKey => {
            const newValue = newGroupData[fieldKey];
            if (!newFieldsFromReusedGroups[subgroupId]) {
              newFieldsFromReusedGroups[subgroupId] = {};
            }
            newFieldsFromReusedGroups[subgroupId][fieldKey] = newValue;
          });
          delete dataGroups[subgroupId]; 
        } 
      });
      
      Object.keys(newFieldsFromReusedGroups).forEach(groupId => {
        if (Object.keys(newFieldsFromReusedGroups[groupId]).length > 0) {
          let isLocalStorageSubgroup = false;
          if (config?.fieldMappings) {
            for (const mapping of config.fieldMappings) {
              if (mapping.source === 'localStorage' && mapping.subgroups) {
                const subgroupIds = mapping.subgroups.map(sg => typeof sg === 'string' ? sg : sg.id);
                if (subgroupIds.includes(groupId)) {
                  isLocalStorageSubgroup = true;
                  break;
                }
              }
            }
          }
          if (!isLocalStorageSubgroup) { 
            dataGroups[groupId] = newFieldsFromReusedGroups[groupId];
          }
        }
      });
      
      actuallyReusedLocalStorageGroups.forEach(groupId => { 
        if (dataGroups[groupId]) { delete dataGroups[groupId]; } 
      });
      
      const currentProfileId = window.profileManager?.getSelectedProfileId?.();
      const processedGroups = new Set();
      
      if (reusedGroups && reusedGroups.size > 0) {
        for (const reusedKey of reusedGroups) {
          const isFromLocalStorage = reusedKey.startsWith("localStorage:");
          if (isFromLocalStorage) {
            const groupKey = reusedKey.replace("localStorage:", "");
            if (dataGroups[groupKey]) { delete dataGroups[groupKey]; }
            processedGroups.add(groupKey);
            continue;
          }

          const groupKey = reusedKey;
          const sourceContext = resolveSourceContext(reusedKey, reusedGroupSources, allDataGroups, currentProfileId);
          if (!sourceContext) {
            processedGroups.add(groupKey);
            continue;
          }
          await applyReusedGroupUpdate({ reusedKey, groupKey, sourceContext, allDataGroups, dataGroups, processedGroups, currentProfileId });
        }
      }
      
      for (const groupKey of Object.keys(dataGroups)) {
        if (processedGroups.has(groupKey)) continue;
        const newData = dataGroups[groupKey];
        applyRemainingGroupUpdate(groupKey, newData, allDataGroups, dataGroups, processedGroups);
      }

      if (dataGroups.__deletedSourceGroupKey) {
        removeReferencedGroupVariants(allDataGroups, dataGroups.__deletedSourceGroupKey);
      }
      const result = await persistCurrentProfileData(allDataGroups, currentProfileId);
      return result;
    } catch (err) {
      console.error('❌ saveFormData error:', err);
      return false;
    }
  }

  function getAllSessionData() {
    try {
      if (window.profileManager) {
        const selectedProfile = window.profileManager.getSelectedProfile();
        if (selectedProfile) { return selectedProfile;}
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
        if (currentProfileId && sourceProfile.commune === currentProfileId.commune && sourceProfile.profile === currentProfileId.profile) {
          sourceData = allData[sourceGroup];
        } else {
          window.profileManager?.ensureProfileDataLoaded?.(sourceProfile.commune, sourceProfile.profile);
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
    return sortReuseGroups(available);
  }

  async function getMenGroupData(fileName, menKey) {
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
          if (window.profileManager?.ensureProfileDataLoaded) {
            await window.profileManager.ensureProfileDataLoaded(sourceProfile.commune, sourceProfile.profile);
          }
          const profileData = window.profileManager?.getProfileData?.(sourceProfile.commune, sourceProfile.profile);
          sourceData = profileData?.[sourceGroup];
        }
        if (sourceData) {return sourceData;}
      }
      return data;
    }
    return null;
  }

  async function clearAllSessionData() {
    if (window.profileManager) {
      const selectedProfileId = window.profileManager.getSelectedProfileId();
      if (selectedProfileId.commune && selectedProfileId.profile) {
        await window.profileManager.saveToProfile(selectedProfileId.commune, selectedProfileId.profile, {});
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
    window.sessionStorageManager = { saveFormData, getAllSessionData, getAvailableMenGroups, getMenGroupData, clearAllSessionData,
      hasPersistedSession, parseFormDataToGroups, generateVersionedKey, compareData, onlySpecialFieldsChanged, isSameEntity,
      getGroupType, getGroupTypeFromKey, getReuseGroupSortKey, sortReuseGroups, updateHTSDFields, syncLandTypes
    };
  }
})();