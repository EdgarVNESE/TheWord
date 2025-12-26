(function () {
  // ============================================================================
  // UTILITY FUNCTIONS
  // ============================================================================
  
  /**
   * Chuẩn hóa dữ liệu để so sánh (loại bỏ format, khoảng trắng)
   */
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
      
      // Loại bỏ format để so sánh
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

  /**
   * Tạo timestamp cho versioned key
   */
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

  /**
   * Tạo versioned key (thêm timestamp vào key)
   */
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

  /**
   * Format timestamp để hiển thị
   */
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

  /**
   * Lấy loại group (MEN, INFO, HOME...) từ key
   */
  function getGroupType(groupKey) {
    const withoutTimestamp = groupKey.replace(/_\d{8}_\d{6,9}$/, "");
    return withoutTimestamp;
  }

  // ============================================================================
  // COMPARISON FUNCTIONS
  // ============================================================================

  /**
   * So sánh 2 data objects, chỉ so sánh các field có trong newData
   * Trả về: 
   * - "IDENTICAL": Tất cả field giống nhau
   * - "ONLY_ADDITIONS": Chỉ thêm field mới (field cũ không thay đổi)
   * - "HAS_CHANGES": Có field cũ bị thay đổi
   */
  function compareData(oldData, newData, excludeSpecialFields = false) {
    const normalizedOld = normalizeDataForComparison(oldData || {});
    const normalizedNew = normalizeDataForComparison(newData || {});
    
    let hasAdditions = false;
    let hasChanges = false;
    
    for (const key of Object.keys(normalizedNew)) {
      // Bỏ qua HTSD, loại đất và SV nếu excludeSpecialFields = true
      if (excludeSpecialFields) {
        const isHTSD = key.match(/^HTSD\d*$/);
        const isLandType = key.match(/^(Loai_Dat)(_[FD])?(\d*)$/);
        const isSV = key.match(/^SV\d*$/);
        if (isHTSD || isLandType || isSV) continue;
      }
      
      const oldValue = normalizedOld[key];
      const newValue = normalizedNew[key];
      
      if (oldValue === undefined || oldValue === null || oldValue === '') {
        // Field mới
        hasAdditions = true;
      } else if (oldValue !== newValue) {
        // Field cũ bị thay đổi
        hasChanges = true;
      }
    }
    
    if (hasChanges) return "HAS_CHANGES";
    if (hasAdditions) return "ONLY_ADDITIONS";
    return "IDENTICAL";
  }

  /**
   * Kiểm tra xem chỉ có HTSD, loại đất và SV thay đổi hay không
   */
  function onlySpecialFieldsChanged(oldData, newData) {
    const normalizedOld = normalizeDataForComparison(oldData || {});
    const normalizedNew = normalizeDataForComparison(newData || {});
    
    let hasSpecialFieldChange = false;
    let hasNormalFieldChange = false;
    
    for (const key of Object.keys(normalizedNew)) {
      if (normalizedOld[key] === normalizedNew[key]) continue;
      
      const isHTSD = key.match(/^HTSD\d*$/);
      const isLandType = key.match(/^(Loai_Dat)(_[FD])?(\d*)$/);
      const isSV = key.match(/^SV\d*$/);
      
      if (isHTSD || isLandType || isSV) {
        hasSpecialFieldChange = true;
      } else {
        hasNormalFieldChange = true;
      }
    }
    
    return hasSpecialFieldChange && !hasNormalFieldChange;
  }

  // ============================================================================
  // DATA PARSING
  // ============================================================================

  /**
   * Parse form data thành các groups theo config
   */
  function parseFormDataToGroups(formData, config) {
    const groups = {};
    const suffixToGroupMap = {};
    const fieldToGroupMap = {};
    const schemaToSuffixMap = {};
    
    // Build mapping từ config
    if (config?.fieldMappings) {
      config.fieldMappings.forEach((mapping) => {
        if (mapping.subgroups) {
          mapping.subgroups.forEach((subgroupDef, index) => {
            const subgroupId = typeof subgroupDef === "string" ? subgroupDef : subgroupDef.id;
            const suffix = mapping.suffixes && mapping.suffixes[index] ? mapping.suffixes[index] : "";
            
            if (mapping.schema) {
              if (!schemaToSuffixMap[mapping.schema]) {
                schemaToSuffixMap[mapping.schema] = {};
              }
              schemaToSuffixMap[mapping.schema][suffix] = subgroupId;
            }
            
            if (!suffixToGroupMap[suffix]) {
              suffixToGroupMap[suffix] = [];
            }
            suffixToGroupMap[suffix].push({
              groupId: subgroupId,
              schema: mapping.schema,
            });
          });
        }
        
        if (mapping.schema && config.fieldSchemas && config.fieldSchemas[mapping.schema]) {
          const schemaFields = config.fieldSchemas[mapping.schema].fields || [];
          schemaFields.forEach((field) => {
            if (!fieldToGroupMap[field.name]) {
              fieldToGroupMap[field.name] = [];
            }
            fieldToGroupMap[field.name].push({
              schema: mapping.schema,
              suffixes: mapping.suffixes || [""],
            });
          });
        }
      });
    }
    
    // Parse form data vào groups
    Object.keys(formData).forEach((key) => {
      const match = key.match(/^([A-Za-z_]+?)(\d+)$/);
      
      if (match) {
        const fieldName = match[1];
        const suffix = match[2];
        const fieldSchemas = fieldToGroupMap[fieldName];
        let groupKey = null;
        
        if (fieldSchemas && fieldSchemas.length > 0) {
          for (const fieldSchema of fieldSchemas) {
            if (schemaToSuffixMap[fieldSchema.schema] && schemaToSuffixMap[fieldSchema.schema][suffix]) {
              groupKey = schemaToSuffixMap[fieldSchema.schema][suffix];
              break;
            }
          }
        }
        
        if (!groupKey && suffixToGroupMap[suffix] && suffixToGroupMap[suffix].length > 0) {
          groupKey = suffixToGroupMap[suffix][0].groupId;
        }
        
        if (!groupKey) {
          groupKey = `UNKNOWN_${suffix}`;
        }
        
        if (!groups[groupKey]) groups[groupKey] = {};
        groups[groupKey][fieldName] = formData[key];
      } else {
        let groupKey = null;
        const fieldSchemas = fieldToGroupMap[key];
        
        if (fieldSchemas && fieldSchemas.length > 0) {
          for (const fieldSchema of fieldSchemas) {
            if (schemaToSuffixMap[fieldSchema.schema] && schemaToSuffixMap[fieldSchema.schema][""]) {
              groupKey = schemaToSuffixMap[fieldSchema.schema][""];
              break;
            }
          }
        }
        
        if (!groupKey && suffixToGroupMap[""] && suffixToGroupMap[""].length > 0) {
          groupKey = suffixToGroupMap[""][0].groupId;
        }
        
        if (!groupKey) {
          groupKey = "OTHER";
        }
        
        if (!groups[groupKey]) groups[groupKey] = {};
        groups[groupKey][key] = formData[key];
      }
    });
    
    return groups;
  }

  // ============================================================================
  // SPECIAL FIELDS HANDLING (HTSD & LAND TYPES)
  // ============================================================================

  /**
   * Cập nhật HTSD fields từ form vào session
   */
  function updateHTSDFields(groupKey, targetData) {
    const groupMatch = groupKey.match(/^([A-Z]+)(\d*)$/);
    const groupSuffix = groupMatch ? groupMatch[2] : '';
    
    const inputFieldName = groupSuffix ? `HTSD${groupSuffix}` : 'HTSD';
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
    
    const htsdData = {
      value: htsdValue || "",
      printMode: printMode,
    };
    
    const htsdFieldName = groupSuffix ? `HTSD${groupSuffix}` : 'HTSD';
    targetData[htsdFieldName] = htsdData;
    
    return true;
  }

  /**
   * Sync các loại đất (Loai_Dat, Loai_Dat_F, Loai_Dat_D)
   * So sánh giá trị cũ và mới để xác định field nào thực sự thay đổi
   */
  function syncLandTypes(targetGroup, changedFields = [], oldData = null) {
    if (!window.LandTypeHandlers || !targetGroup) return;
    
    const suffixes = new Set();
    Object.keys(targetGroup).forEach((key) => {
      const match = key.match(/^(Loai_Dat)(_[FD])?(\d*)$/);
      if (match) {
        suffixes.add(match[3] || "");
      }
    });
    
    suffixes.forEach((suffix) => {
      const loaiDatKey = suffix ? `Loai_Dat${suffix}` : "Loai_Dat";
      const loaiDatFKey = suffix ? `Loai_Dat_F${suffix}` : "Loai_Dat_F";
      const loaiDatDKey = suffix ? `Loai_Dat_D${suffix}` : "Loai_Dat_D";
      
      const loaiDat = targetGroup[loaiDatKey];
      const loaiDatF = targetGroup[loaiDatFKey];
      const loaiDatD = targetGroup[loaiDatDKey];
      
      // So sánh với giá trị cũ để xác định field nào thực sự thay đổi
      let loaiDatChanged = false;
      let loaiDatFChanged = false;
      let loaiDatDChanged = false;
      
      if (oldData) {
        const oldLoaiDat = oldData[loaiDatKey];
        const oldLoaiDatF = oldData[loaiDatFKey];
        const oldLoaiDatD = oldData[loaiDatDKey];
        
        loaiDatChanged = normalizeValue(oldLoaiDat) !== normalizeValue(loaiDat);
        loaiDatFChanged = normalizeValue(oldLoaiDatF) !== normalizeValue(loaiDatF);
        loaiDatDChanged = normalizeValue(oldLoaiDatD) !== normalizeValue(loaiDatD);
      } else {
        // Fallback: dùng changedFields nếu không có oldData
        loaiDatChanged = changedFields.includes(loaiDatKey);
        loaiDatFChanged = changedFields.includes(loaiDatFKey);
        loaiDatDChanged = changedFields.includes(loaiDatDKey);
      }
      
      console.log('[syncLandTypes] Debug:', {
        suffix,
        loaiDatKey,
        loaiDatChanged,
        loaiDatFChanged,
        loaiDatDChanged,
        loaiDat,
        loaiDatF,
        loaiDatD,
        oldLoaiDat: oldData?.[loaiDatKey],
        oldLoaiDatF: oldData?.[loaiDatFKey],
        oldLoaiDatD: oldData?.[loaiDatDKey]
      });
      
      // Nếu có nhiều field thay đổi, ưu tiên: D > F > Basic
      if (loaiDatDChanged && loaiDatD) {
        console.log('[syncLandTypes] Converting from Loai_Dat_D');
        targetGroup[loaiDatKey] = window.LandTypeHandlers.convertLoaiDatDtoBasic(loaiDatD);
        targetGroup[loaiDatFKey] = window.LandTypeHandlers.convertLoaiDatDtoF(loaiDatD);
      } else if (loaiDatFChanged && loaiDatF) {
        console.log('[syncLandTypes] Converting from Loai_Dat_F');
        targetGroup[loaiDatKey] = window.LandTypeHandlers.convertLoaiDatFtoBasic(loaiDatF);
        const oldD = loaiDatD;
        const newD = window.LandTypeHandlers.convertLoaiDatFtoD(loaiDatF);
        targetGroup[loaiDatDKey] = preserveLocationInD(oldD, newD);
      } else if (loaiDatChanged && loaiDat) {
        console.log('[syncLandTypes] Converting from Loai_Dat');
        targetGroup[loaiDatFKey] = window.LandTypeHandlers.convertLoaiDatBasicToF(loaiDat);
        const oldD = loaiDatD;
        const newD = window.LandTypeHandlers.convertLoaiDatBasicToD(loaiDat);
        targetGroup[loaiDatDKey] = preserveLocationInD(oldD, newD);
      } else {
        console.log('[syncLandTypes] No conversion needed');
      }
    });
  }
  
  /**
   * Normalize value để so sánh
   */
  function normalizeValue(val) {
    if (val === undefined || val === null || val === "") return null;
    if (typeof val === "object") return JSON.stringify(val);
    return String(val);
  }

  /**
   * Giữ lại location trong Loai_Dat_D khi convert
   */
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
          if (location) {
            oldLocations[code] = location;
          }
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

  // ============================================================================
  // MAIN SAVE FUNCTION
  // ============================================================================

  /**
   * Lưu form data vào session storage
   * 
   * Logic:
   * 1. Nhập tay (không có key trong reusedGroups): Luôn so sánh và merge/tạo mới
   * 2. Dùng tái data (có key từ profile hiện tại): So sánh và merge/tạo mới
   * 3. Suggestion (có key từ profile khác): So sánh với gốc, nếu thay đổi lưu data thật, không thì map reference
   */
  function saveFormData(fileName, formData, reusedGroups, reusedGroupSources, config) {
    try {
      const allDataGroups = getAllSessionData();
      let dataGroups = parseFormDataToGroups(formData, config);
      
      // Loại bỏ localStorage groups khỏi dataGroups
      if (config?.fieldMappings) {
        config.fieldMappings.forEach((mapping) => {
          if (mapping.source === "localStorage" && mapping.subgroups) {
            mapping.subgroups.forEach((subgroup) => {
              const groupId = typeof subgroup === "string" ? subgroup : subgroup.id;
              if (dataGroups[groupId]) delete dataGroups[groupId];
            });
          }
        });
      }
      
      const currentProfileId = window.profileManager?.getSelectedProfileId?.();
      
      // ========================================================================
      // BƯỚC 1: Xử lý các reused groups (dùng tái data và suggestion)
      // ========================================================================
      
      const processedGroups = new Set(); // Các group đã xử lý xong
      
      if (reusedGroups && reusedGroups.size > 0) {
        reusedGroups.forEach((reusedKey) => {
          const isFromLocalStorage = reusedKey.startsWith("localStorage:");
          if (isFromLocalStorage) {
            const groupKey = reusedKey.replace("localStorage:", "");
            delete dataGroups[groupKey];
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
          
          // Resolve reference nếu sourceData là reference
          if (sourceData.fromProfile && sourceData.sourceGroup) {
            const refProfile = sourceData.fromProfile;
            const refGroup = sourceData.sourceGroup;
            
            if (refProfile === currentProfileId) {
              sourceData = allDataGroups[refGroup];
            } else {
              const refProfileData = window.profileManager?.getProfileData?.(refProfile);
              sourceData = refProfileData?.[refGroup];
            }
            
            sourceFileName = refProfile;
            sourceGroupKey = refGroup;
          }
          
          if (!sourceData) {
            processedGroups.add(groupKey);
            return;
          }
          
          const isSameProfile = !sourceFileName || sourceFileName === currentProfileId;
          const newData = dataGroups[groupKey];
          
          if (!newData) {
            // Không có data mới, chỉ update HTSD
            updateHTSDFields(groupKey, allDataGroups[sourceGroupKey] || {});
            processedGroups.add(groupKey);
            return;
          }
          
          // So sánh data mới với data gốc
          // Với suggestion, bỏ qua special fields khi so sánh để xác định ONLY_ADDITIONS
          const comparisonResult = isSameProfile 
            ? compareData(sourceData, newData, false)  // Same profile: so sánh tất cả
            : compareData(sourceData, newData, true);  // Cross profile: bỏ qua special fields
          
          const onlySpecialChanged = comparisonResult !== "IDENTICAL" && onlySpecialFieldsChanged(sourceData, newData);
          
          if (isSameProfile) {
            // ============================================================
            // DÙNG TÁI DATA (cùng profile)
            // ============================================================
            
            if (comparisonResult === "IDENTICAL") {
              // Không thay đổi gì, giữ nguyên
              delete dataGroups[groupKey];
              processedGroups.add(groupKey);
            } else if (comparisonResult === "ONLY_ADDITIONS" || onlySpecialChanged) {
              // Chỉ thêm field mới HOẶC chỉ thay đổi HTSD/loại đất
              // → Merge vào session cũ
              const oldSessionData = JSON.parse(JSON.stringify(allDataGroups[sourceGroupKey]));
              Object.keys(newData).forEach(key => {
                allDataGroups[sourceGroupKey][key] = newData[key];
              });
              updateHTSDFields(groupKey, allDataGroups[sourceGroupKey]);
              syncLandTypes(allDataGroups[sourceGroupKey], Object.keys(newData), oldSessionData);
              delete dataGroups[groupKey];
              processedGroups.add(groupKey);
            } else {
              // Có thay đổi field thường (HAS_CHANGES), để logic merge ở bước 2 xử lý
              // Không xóa khỏi dataGroups
            }
          } else {
            // ============================================================
            // SUGGESTION (khác profile)
            // ============================================================
            
            if (comparisonResult === "IDENTICAL") {
              // Không thay đổi, tạo/giữ reference
              const existingReference = Object.entries(allDataGroups).find(([key, data]) => {
                return data && data.fromProfile === sourceFileName && data.sourceGroup === sourceGroupKey;
              });
              
              if (!existingReference) {
                const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
                allDataGroups[newGroupKey] = {
                  fromProfile: sourceFileName,
                  sourceGroup: sourceGroupKey
                };
              }
              
              delete dataGroups[groupKey];
              processedGroups.add(groupKey);
            } else if (comparisonResult === "ONLY_ADDITIONS" || onlySpecialChanged) {
              // Chỉ thêm field mới HOẶC chỉ thay đổi HTSD/loại đất/SV
              // → Update vào profile gốc
              const targetProfileData = window.profileManager?.getProfileData?.(sourceFileName);
              if (targetProfileData && targetProfileData[sourceGroupKey]) {
                // Backup old data trước khi update
                const oldSessionData = JSON.parse(JSON.stringify(targetProfileData[sourceGroupKey]));
                
                // Update tất cả fields từ newData
                Object.keys(newData).forEach(key => {
                  targetProfileData[sourceGroupKey][key] = newData[key];
                });
                updateHTSDFields(groupKey, targetProfileData[sourceGroupKey]);
                syncLandTypes(targetProfileData[sourceGroupKey], Object.keys(newData), oldSessionData);
                window.profileManager?.saveToProfile?.(sourceFileName, targetProfileData);
              }
              
              // Tạo/giữ reference
              const existingReference = Object.entries(allDataGroups).find(([key, data]) => {
                return data && data.fromProfile === sourceFileName && data.sourceGroup === sourceGroupKey;
              });
              
              if (!existingReference) {
                const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
                allDataGroups[newGroupKey] = {
                  fromProfile: sourceFileName,
                  sourceGroup: sourceGroupKey
                };
              }
              
              delete dataGroups[groupKey];
              processedGroups.add(groupKey);
            } else {
              // Có thay đổi field thường (HAS_CHANGES), lưu data thật vào profile hiện tại
              // Để logic merge ở bước 2 xử lý
              // Không xóa khỏi dataGroups
            }
          }
        });
      }
      
      // ========================================================================
      // BƯỚC 2: Xử lý data mới (nhập tay hoặc reused có thay đổi)
      // ========================================================================
      
      for (const groupKey of Object.keys(dataGroups)) {
        if (processedGroups.has(groupKey)) continue;
        
        const newData = dataGroups[groupKey];
        const currentType = getGroupType(groupKey);
        
        let foundMatch = false;
        
        // Tìm session có tất cả field giống nhau (chỉ so sánh field có trong newData, trừ HTSD và loại đất)
        for (const [existingGroupKey, existingGroupData] of Object.entries(allDataGroups)) {
          // Bỏ qua reference
          if (existingGroupData && existingGroupData.fromProfile && existingGroupData.sourceGroup) {
            continue;
          }
          
          // Chỉ so sánh với group cùng loại
          const existingType = getGroupType(existingGroupKey);
          if (currentType !== existingType) continue;
          
          // So sánh (trừ HTSD và loại đất)
          const comparisonResult = compareData(existingGroupData, newData, true);
          
          if (comparisonResult === "IDENTICAL" || comparisonResult === "ONLY_ADDITIONS") {
            // Tìm thấy session giống hoặc chỉ thêm field mới
            // → Merge/update vào session đó
            const oldSessionData = JSON.parse(JSON.stringify(existingGroupData));
            Object.keys(newData).forEach(key => {
              existingGroupData[key] = newData[key];
            });
            updateHTSDFields(groupKey, existingGroupData);
            syncLandTypes(existingGroupData, Object.keys(newData), oldSessionData);
            
            foundMatch = true;
            delete dataGroups[groupKey];
            break;
          }
        }
        
        // Không tìm thấy session giống, tạo mới
        if (!foundMatch) {
          const versionedKey = generateVersionedKey(groupKey, allDataGroups);
          allDataGroups[versionedKey] = newData;
          updateHTSDFields(groupKey, allDataGroups[versionedKey]);
          syncLandTypes(allDataGroups[versionedKey], Object.keys(newData), null);
          delete dataGroups[groupKey];
        }
      }
      
      // ========================================================================
      // BƯỚC 3: Lưu vào profile
      // ========================================================================
      
      if (window.profileManager && currentProfileId) {
        window.profileManager.saveToProfile(currentProfileId, allDataGroups);
        return true;
      }
      
      return false;
    } catch (err) {
      console.error('[sessionStorageManager] Error saving form data:', err);
      return false;
    }
  }

  // ============================================================================
  // HELPER FUNCTIONS
  // ============================================================================

  /**
   * Lấy tất cả session data từ profile hiện tại
   */
  function getAllSessionData() {
    try {
      if (window.profileManager) {
        const selectedProfile = window.profileManager.getSelectedProfile();
        if (selectedProfile) {
          return selectedProfile;
        }
      }
      return {};
    } catch {
      return {};
    }
  }

  /**
   * Lấy danh sách các groups có sẵn để hiển thị
   */
  function getAvailableMenGroups() {
    const allData = getAllSessionData();
    const available = [];
    const currentProfileId = window.profileManager?.getSelectedProfileId?.();
    
    Object.keys(allData).forEach((groupKey) => {
      const groupData = allData[groupKey];
      if (!groupData || typeof groupData !== "object") return;
      
      let displayData = groupData;
      let isReference = false;
      
      // Resolve reference
      if (groupData.fromProfile && groupData.sourceGroup) {
        isReference = true;
        const sourceProfile = groupData.fromProfile;
        const sourceGroup = groupData.sourceGroup;
        let sourceData = null;
        
        if (sourceProfile === currentProfileId) {
          sourceData = allData[sourceGroup];
        } else {
          const profileData = window.profileManager?.getProfileData?.(sourceProfile);
          sourceData = profileData?.[sourceGroup];
        }
        
        if (sourceData) {
          displayData = sourceData;
        }
      }
      
      // Tạo display name
      const timestampMatch = groupKey.match(/^(.+)_(\d{8}_\d{6,9})$/);
      let displayName;
      
      if (timestampMatch) {
        const baseKey = timestampMatch[1];
        const timestamp = timestampMatch[2];
        const formattedTime = formatTimestampForDisplay(timestamp);
        
        if (baseKey.startsWith("MEN")) {
          displayName = `${displayData.Name || displayData.name || "Chưa có tên"} (${formattedTime})`;
        } else if (baseKey.startsWith("INFO")) {
          displayName = `${displayData.QSH || "TT thửa đất"} (${formattedTime})`;
        } else if (baseKey.startsWith("HOME")) {
          displayName = `Thông tin khác (${formattedTime})`;
        } else {
          displayName = `${baseKey} (${formattedTime})`;
        }
      } else {
        if (groupKey.startsWith("MEN")) {
          displayName = `${displayData.Name || displayData.name || "Chưa có tên"}`;
        } else if (groupKey.startsWith("INFO")) {
          displayName = `${displayData.QSH || "TT thửa đất"}`;
        } else if (groupKey.startsWith("HOME")) {
          displayName = `Thông tin khác`;
        } else {
          displayName = groupKey;
        }
      }
      
      if (isReference) {
        displayName += " 🔗";
      }
      
      available.push({
        groupKey,
        menKey: groupKey,
        fileName: currentProfileId,
        data: displayData,
        displayName,
        timestamp: timestampMatch ? timestampMatch[2] : null,
        isReference: isReference
      });
    });
    
    // Sort by timestamp
    available.sort((a, b) => {
      if (a.timestamp && b.timestamp) {
        return b.timestamp.localeCompare(a.timestamp);
      }
      if (a.timestamp) return -1;
      if (b.timestamp) return 1;
      return a.displayName.localeCompare(b.displayName);
    });
    
    return available;
  }

  /**
   * Lấy data của một group cụ thể
   */
  function getMenGroupData(fileName, menKey) {
    const allData = getAllSessionData();
    
    if (allData && allData[menKey]) {
      const data = allData[menKey];
      
      // Resolve reference
      if (data.fromProfile && data.sourceGroup) {
        const sourceProfile = data.fromProfile;
        const sourceGroup = data.sourceGroup;
        let sourceData = null;
        
        if (sourceProfile === window.profileManager?.getSelectedProfileId?.()) {
          sourceData = allData[sourceGroup];
        } else {
          const profileData = window.profileManager?.getProfileData?.(sourceProfile);
          sourceData = profileData?.[sourceGroup];
        }
        
        if (sourceData) {
          return sourceData;
        }
      }
      
      return data;
    }
    
    return null;
  }

  /**
   * Xóa tất cả session data
   */
  function clearAllSessionData() {
    if (window.profileManager) {
      const selectedProfileId = window.profileManager.getSelectedProfileId();
      if (selectedProfileId) {
        window.profileManager.saveToProfile(selectedProfileId, {});
      }
    }
  }

  /**
   * Kiểm tra có session data hay không
   */
  function hasPersistedSession() {
    try {
      const sessionData = getAllSessionData();
      return !!sessionData && Object.keys(sessionData).length > 0;
    } catch (error) {
      return false;
    }
  }

  // ============================================================================
  // EXPORT
  // ============================================================================

  if (typeof window !== "undefined") {
    window.sessionStorageManager = {
      saveFormData,
      getAllSessionData,
      getAvailableMenGroups,
      getMenGroupData,
      clearAllSessionData,
      hasPersistedSession,
    };
  }
})();
