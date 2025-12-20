(function () {
  // ============================================
  // Helper Functions
  // ============================================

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

      // Normalize special fields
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

  function analyzeChanges(sourceData, currentData) {
    const isEmpty = (val) => {
      if (val === undefined || val === null) return true;
      if (typeof val === "string" && val.trim() === "") return true;
      return false;
    };

    let hasModifications = false;
    let hasAdditions = false;
    const allKeys = new Set([
      ...Object.keys(sourceData || {}),
      ...Object.keys(currentData || {}),
    ]);

    for (const key of allKeys) {
      const sourceValue = sourceData?.[key];
      const currentValue = currentData?.[key];
      const sourceEmpty = isEmpty(sourceValue);
      const currentEmpty = isEmpty(currentValue);

      if (sourceEmpty && currentEmpty) continue;

      // Skip HTSD fields in comparison
      const fieldInput = document.querySelector(`[data-ph="${key}"]`);
      const fieldType = fieldInput?.getAttribute("data-type");
      if (fieldType === "htsd_custom") continue;

      if (!sourceEmpty && !currentEmpty) {
        if (sourceValue !== currentValue) {
          hasModifications = true;
        }
      } else if (sourceEmpty && !currentEmpty) {
        hasAdditions = true;
      }
    }

    const result =
      !hasModifications && !hasAdditions
        ? "NO_CHANGE"
        : !hasModifications && hasAdditions
        ? "ONLY_ADDITIONS"
        : "HAS_MODIFICATIONS";

    return { type: result };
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

  function isSubgroupInConfig(groupKey, config) {
    if (!config || !config.fieldMappings) return false;

    for (const mapping of config.fieldMappings) {
      if (mapping.subgroups && Array.isArray(mapping.subgroups)) {
        for (const subgroup of mapping.subgroups) {
          const subgroupId =
            typeof subgroup === "string" ? subgroup : subgroup.id;
          if (subgroupId === groupKey) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function getGroupType(groupKey) {
    if (groupKey.startsWith("MEN")) return "MEN";
    if (groupKey.startsWith("INFO")) return "INFO";
    if (groupKey.startsWith("HOME")) return "HOME";
    return groupKey;
  }

  // ============================================
  // Main Save Function
  // ============================================

  function saveFormData(
    fileName,
    formData,
    reusedGroups,
    reusedGroupSources,
    config
  ) {
    try {
      // Lấy dữ liệu từ profile
      const allDataGroups = getAllSessionData();
      let dataGroups = parseFormDataToGroups(formData, config);

      // Xóa các groups từ localStorage (không lưu vào session)
      if (config?.fieldMappings) {
        config.fieldMappings.forEach((mapping) => {
          if (mapping.source === "localStorage" && mapping.subgroups) {
            mapping.subgroups.forEach((subgroup) => {
              const groupId =
                typeof subgroup === "string" ? subgroup : subgroup.id;
              if (dataGroups[groupId]) delete dataGroups[groupId];
            });
          }
        });
      }

      // Xử lý reused groups
      const groupsToRemove = [];
      if (reusedGroups?.size > 0) {
        reusedGroups.forEach((reusedKey) => {
          try {
            const isFromLocalStorage = reusedKey.startsWith("localStorage:");
            const groupKey = isFromLocalStorage
              ? reusedKey.replace("localStorage:", "")
              : reusedKey;

            if (!dataGroups[groupKey]) {
              // Group không có trong form mới, chỉ update HTSD nếu có thay đổi
              const sourceInfo = reusedGroupSources?.get?.(reusedKey);
              if (!sourceInfo || !sourceInfo.sourceData) return;

              const sourceGroupKey = sourceInfo.sourceGroupKey;
              updateHTSDFields(groupKey, sourceGroupKey, allDataGroups);
              return;
            }

            if (isFromLocalStorage) {
              groupsToRemove.push(groupKey);
              return;
            }

            // Group có trong form mới, xử lý merge
            const sourceInfo = reusedGroupSources?.get?.(reusedKey);
            if (!sourceInfo || !sourceInfo.sourceData) return;

            const sourceData = sourceInfo.sourceData;
            const sourceGroupKey = sourceInfo.sourceGroupKey;

            // Update HTSD fields TRƯỚC KHI analyze changes
            updateHTSDFields(groupKey, sourceGroupKey, allDataGroups, dataGroups[groupKey]);

            // Analyze changes (sau khi HTSD đã được update vào dataGroups[groupKey])
            const normalizedCurrent = normalizeDataForComparison(
              dataGroups[groupKey]
            );
            const normalizedSource = normalizeDataForComparison(sourceData);
            const changeAnalysis = analyzeChanges(
              normalizedSource,
              normalizedCurrent
            );

            if (
              changeAnalysis.type === "NO_CHANGE" ||
              changeAnalysis.type === "ONLY_ADDITIONS"
            ) {
              // Merge data
              const mergedData = { ...sourceData };
              Object.keys(dataGroups[groupKey]).forEach((key) => {
                mergedData[key] = dataGroups[groupKey][key];
              });
              dataGroups[groupKey] = mergedData;
            } else {
              // Has modifications - check if only land types or HTSD changed
              const onlySpecialFieldsChanged = onlyLandTypesOrHTSDChanged(
                dataGroups[groupKey],
                allDataGroups[sourceGroupKey]
              );
              
              if (onlySpecialFieldsChanged) {
                // Tìm field nào thực sự thay đổi (so sánh old vs new)
                const actualChangedFields = [];
                Object.keys(dataGroups[groupKey]).forEach((key) => {
                  const oldValue = allDataGroups[sourceGroupKey]?.[key];
                  const newValue = dataGroups[groupKey][key];
                  
                  const normalizeValue = (val) => {
                    if (val === undefined || val === null || val === "") return null;
                    if (typeof val === "object") return JSON.stringify(val);
                    return String(val);
                  };
                  
                  if (normalizeValue(oldValue) !== normalizeValue(newValue)) {
                    actualChangedFields.push(key);
                  }
                });
                
                // Update existing group in allDataGroups
                Object.keys(dataGroups[groupKey]).forEach((key) => {
                  allDataGroups[sourceGroupKey][key] = dataGroups[groupKey][key];
                });

                // Sync land types dựa trên field thực sự thay đổi
                syncLandTypes(allDataGroups[sourceGroupKey], actualChangedFields, sourceGroupKey);

                // Remove from dataGroups vì đã update vào allDataGroups
                delete dataGroups[groupKey];
              }
            }
          } catch (err) {
            console.error(`Error processing reused group ${reusedKey}:`, err);
          }
        });
      }

      // Remove localStorage groups
      groupsToRemove.forEach((g) => delete dataGroups[g]);

      // Remove subgroups from config
      const processedReusedKeys = new Set(
        Array.from(reusedGroups || []).map((k) =>
          k.startsWith("localStorage:") ? k.replace("localStorage:", "") : k
        )
      );

      for (const groupKey of Object.keys(dataGroups)) {
        if (processedReusedKeys.has(groupKey)) continue;
        if (isSubgroupInConfig(groupKey, config)) continue;

        // Check for duplicates in existing data
        const normalizedCurrent = normalizeDataForComparison(
          dataGroups[groupKey]
        );

        for (const [existingGroupKey, existingGroupData] of Object.entries(
          allDataGroups
        )) {
          if (existingGroupKey === groupKey) continue;

          const normalizedExisting =
            normalizeDataForComparison(existingGroupData);
          const changeAnalysis = analyzeChanges(
            normalizedExisting,
            normalizedCurrent
          );

          if (changeAnalysis.type === "NO_CHANGE") {
            delete dataGroups[groupKey];
            break;
          } else if (changeAnalysis.type === "ONLY_ADDITIONS") {
            allDataGroups[existingGroupKey] = {
              ...existingGroupData,
              ...dataGroups[groupKey],
            };
            delete dataGroups[groupKey];
            break;
          }
        }
      }

      // Start with existing data (đã được update từ reused groups)
      const mergedDataGroups = { ...allDataGroups };

      Object.keys(dataGroups).forEach((groupKey) => {
        const newData = dataGroups[groupKey];
        const currentBase = groupKey.replace(/_\d{8}_\d{6,9}$/, "");
        let matchedKey = null;
        let isExactMatch = false;
        let bestMatchScore = -1;

        // Find candidates
        const candidates = [];
        if (mergedDataGroups[groupKey]) {
          candidates.push({ key: groupKey, isExact: true });
        }

        const currentType = getGroupType(currentBase);
        for (const oldKey of Object.keys(mergedDataGroups)) {
          if (oldKey === groupKey) continue;
          const oldBase = oldKey.replace(/_\d{8}_\d{6,9}$/, "");
          const oldType = getGroupType(oldBase);
          if (currentType === oldType) {
            candidates.push({ key: oldKey, isExact: false });
          }
        }

        // Score candidates
        for (const candidate of candidates) {
          const oldData = mergedDataGroups[candidate.key];
          const normalizedOld = normalizeDataForComparison(oldData);
          const normalizedNew = normalizeDataForComparison(newData);
          const analysis = analyzeChanges(normalizedOld, normalizedNew);

          let score =
            analysis.type === "NO_CHANGE"
              ? 100
              : analysis.type === "ONLY_ADDITIONS"
              ? 50
              : 0;
          if (candidate.isExact) score += 10;

          if (score > bestMatchScore) {
            bestMatchScore = score;
            matchedKey = candidate.key;
            isExactMatch = candidate.isExact;
          }
        }

        if (!matchedKey) {
          mergedDataGroups[groupKey] = newData;
        } else {
          const oldData = mergedDataGroups[matchedKey];
          const normalizedOld = normalizeDataForComparison(oldData);
          const normalizedNew = normalizeDataForComparison(newData);
          const changeAnalysis = analyzeChanges(normalizedOld, normalizedNew);

          if (!isExactMatch && changeAnalysis.type === "HAS_MODIFICATIONS") {
            mergedDataGroups[groupKey] = newData;
          } else if (changeAnalysis.type === "NO_CHANGE") {
            if (!isExactMatch && matchedKey !== groupKey) {
              delete dataGroups[groupKey];
            }
          } else if (changeAnalysis.type === "ONLY_ADDITIONS") {
            mergedDataGroups[matchedKey] = {
              ...oldData,
              ...newData,
            };
            if (!isExactMatch && matchedKey !== groupKey) {
              delete dataGroups[groupKey];
            }
          } else {
            // HAS_MODIFICATIONS
            if (isExactMatch) {
              const versionedKey = generateVersionedKey(
                groupKey,
                mergedDataGroups
              );
              mergedDataGroups[versionedKey] = newData;
              mergedDataGroups[groupKey] = oldData;
            } else {
              mergedDataGroups[groupKey] = newData;
            }
          }
        }
      });

      // Save to profile
      if (window.profileManager) {
        const selectedProfileId = window.profileManager.getSelectedProfileId();
        if (selectedProfileId) {
          window.profileManager.saveToProfile(selectedProfileId, mergedDataGroups);
          return true;
        }
      }

      return false;
    } catch (err) {
      console.error("Error saving form data:", err);
      return false;
    }
  }

  // ============================================
  // Helper Functions for Update
  // ============================================

  function updateHTSDFields(groupKey, sourceGroupKey, allDataGroups, newGroupData) {
    // CHỈ update HTSD nếu newGroupData được cung cấp
    // Tức là chỉ update khi group CÓ TRONG FORM hiện tại (đang được edit)
    // Không update cho reused groups không có trong form
    if (!newGroupData) {
      return false;
    }
    
    // Tìm suffix của groupKey để biết input nào trong form tương ứng với group này
    // VD: INFO → suffix = "", INFO2 → suffix = "2"
    const groupMatch = groupKey.match(/^([A-Z]+)(\d*)$/);
    const groupSuffix = groupMatch ? groupMatch[2] : '';
    
    const htsdUpdates = {};
    let htsdUpdated = false;
    
    // Chỉ lấy HTSD fields có trong newGroupData (data từ form hiện tại)
    const relevantHTSDFields = new Set();
    
    Object.keys(newGroupData).forEach(key => {
      if (key.match(/^HTSD\d*$/)) {
        relevantHTSDFields.add(key);
      }
    });
    
    // Nếu không có HTSD field nào trong newGroupData, return
    if (relevantHTSDFields.size === 0) {
      return false;
    }

    // Loop qua các HTSD fields và lấy giá trị từ DOM
    relevantHTSDFields.forEach((htsdFieldName) => {
      // Tạo field name với suffix của group hiện tại
      // VD: groupSuffix = "2" → tìm input HTSD2
      const inputFieldName = groupSuffix ? `HTSD${groupSuffix}` : 'HTSD';
      
      const htsdInput = document.querySelector(`[data-ph="${inputFieldName}"]`);
      if (!htsdInput) {
        return;
      }

      const htsdContainer = htsdInput.closest('[data-field-type="htsd_custom"]');
      if (!htsdContainer) return;

      const loai1Active =
        htsdContainer
          .querySelector(".htsd-toggle-loai1")
          ?.classList.contains("active") || false;
      const loai2Active =
        htsdContainer
          .querySelector(".htsd-toggle-loai2")
          ?.classList.contains("active") || false;

      let printMode = null;
      if (loai1Active && !loai2Active) printMode = "loai1";
      else if (loai2Active && !loai1Active) printMode = "loai2";
      else if (loai1Active && loai2Active) printMode = "both";

      const htsdValue = htsdInput.value.trim();
      if (!loai1Active && !loai2Active && !htsdValue) return;

      const htsdData = {
        value: htsdValue || "",
        printMode: printMode,
      };

      htsdUpdates[htsdFieldName] = htsdData;
      htsdUpdated = true;
    });

    if (htsdUpdated) {
      // Update vào allDataGroups nếu group tồn tại
      if (allDataGroups[sourceGroupKey]) {
        Object.keys(htsdUpdates).forEach((htsdFieldName) => {
          allDataGroups[sourceGroupKey][htsdFieldName] = htsdUpdates[htsdFieldName];
        });
      }
      
      // Update vào newGroupData
      Object.keys(htsdUpdates).forEach((htsdFieldName) => {
        newGroupData[htsdFieldName] = htsdUpdates[htsdFieldName];
      });
    }
    
    return htsdUpdated;
  }

  function onlyLandTypesOrHTSDChanged(newData, oldData) {
    if (!oldData) return false;

    // CHỈ kiểm tra các fields ĐÃ TỒN TẠI trong oldData
    // Fields mới thêm vào không tính là modification
    const oldKeys = Object.keys(oldData || {});

    let hasNonLandTypeNonHtsdChanges = false;
    let hasChanges = false;

    oldKeys.forEach((key) => {
      const oldValue = oldData[key];
      const newValue = newData[key];
      
      // Normalize for comparison
      const normalizeValue = (val) => {
        if (val === undefined || val === null || val === "") return null;
        if (typeof val === "object") return JSON.stringify(val);
        return String(val);
      };
      
      const normalizedOld = normalizeValue(oldValue);
      const normalizedNew = normalizeValue(newValue);

      // Nếu giá trị không đổi, bỏ qua
      if (normalizedOld === normalizedNew) return;

      // Nếu oldValue empty và newValue có giá trị → Tính là addition, không phải modification
      if (normalizedOld === null && normalizedNew !== null) return;

      // Nếu oldValue có giá trị và newValue empty → Xóa field, không tính là modification
      if (normalizedOld !== null && normalizedNew === null) return;

      // Đến đây là oldValue có giá trị và newValue khác → Modification thực sự
      hasChanges = true;

      // Check if it's land type or HTSD or SV
      const isLandType = key.match(/^(Loai_Dat)(_[FD])?(\d*)$/);
      const isHTSD = key.match(/^HTSD\d*$/);
      const isSV = key.match(/^SV\d*$/);

      if (!isLandType && !isHTSD && !isSV) {
        hasNonLandTypeNonHtsdChanges = true;
      }
    });

    return hasChanges && !hasNonLandTypeNonHtsdChanges;
  }

  function syncLandTypes(targetGroup, changedFields = [], groupKey) {
    if (!window.LandTypeHandlers || !targetGroup) return;

    // Find all land type suffixes
    const suffixes = new Set();
    Object.keys(targetGroup).forEach((key) => {
      const match = key.match(/^(Loai_Dat)(_[FD])?(\d*)$/);
      if (match) {
        suffixes.add(match[3] || "");
      }
    });

    // Sync each suffix
    suffixes.forEach((suffix) => {
      const loaiDatKey = suffix ? `Loai_Dat${suffix}` : "Loai_Dat";
      const loaiDatFKey = suffix ? `Loai_Dat_F${suffix}` : "Loai_Dat_F";
      const loaiDatDKey = suffix ? `Loai_Dat_D${suffix}` : "Loai_Dat_D";

      const loaiDat = targetGroup[loaiDatKey];
      const loaiDatF = targetGroup[loaiDatFKey];
      const loaiDatD = targetGroup[loaiDatDKey];

      // Ưu tiên sync từ field chi tiết nhất: D > F > Basic
      // Vì khi user edit D (có vị trí + diện tích), đó là nguồn chính xác nhất
      if (changedFields.includes(loaiDatDKey) && loaiDatD) {
        // D thay đổi → sync basic và F
        targetGroup[loaiDatKey] =
          window.LandTypeHandlers.convertLoaiDatDtoBasic(loaiDatD);
        targetGroup[loaiDatFKey] =
          window.LandTypeHandlers.convertLoaiDatDtoF(loaiDatD);
        
      } else if (changedFields.includes(loaiDatFKey) && loaiDatF) {
        // F thay đổi → sync basic và D (giữ vị trí từ D cũ)
        targetGroup[loaiDatKey] =
          window.LandTypeHandlers.convertLoaiDatFtoBasic(loaiDatF);
        
        const oldD = loaiDatD;
        const newD = window.LandTypeHandlers.convertLoaiDatFtoD(loaiDatF);
        targetGroup[loaiDatDKey] = preserveLocationInD(oldD, newD);
        
      } else if (changedFields.includes(loaiDatKey) && loaiDat) {
        // Basic thay đổi → sync F và D (giữ vị trí từ D cũ)
        targetGroup[loaiDatFKey] =
          window.LandTypeHandlers.convertLoaiDatBasicToF(loaiDat);
        
        const oldD = loaiDatD;
        const newD = window.LandTypeHandlers.convertLoaiDatBasicToD(loaiDat);
        targetGroup[loaiDatDKey] = preserveLocationInD(oldD, newD);
      }
    });
  }

  // Helper: Giữ lại vị trí từ D cũ khi sync
  function preserveLocationInD(oldD, newD) {
    if (!oldD || !newD) return newD;
    
    try {
      // Parse old D để lấy thông tin vị trí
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
      
      // Parse new D và thêm vị trí từ old D nếu có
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

  // ============================================
  // Parse Form Data
  // ============================================

  function parseFormDataToGroups(formData, config) {
    const groups = {};
    const suffixToGroupMap = {};
    const fieldToGroupMap = {};
    const schemaToSuffixMap = {};

    if (config?.fieldMappings) {
      config.fieldMappings.forEach((mapping) => {
        if (mapping.subgroups) {
          mapping.subgroups.forEach((subgroupDef, index) => {
            const subgroupId =
              typeof subgroupDef === "string" ? subgroupDef : subgroupDef.id;
            const suffix =
              mapping.suffixes && mapping.suffixes[index]
                ? mapping.suffixes[index]
                : "";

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

        if (
          mapping.schema &&
          config.fieldSchemas &&
          config.fieldSchemas[mapping.schema]
        ) {
          const schemaFields =
            config.fieldSchemas[mapping.schema].fields || [];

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

    Object.keys(formData).forEach((key) => {
      const match = key.match(/^([A-Za-z_]+?)(\d+)$/);
      if (match) {
        const fieldName = match[1];
        const suffix = match[2];
        const fieldSchemas = fieldToGroupMap[fieldName];
        let groupKey = null;

        if (fieldSchemas && fieldSchemas.length > 0) {
          for (const fieldSchema of fieldSchemas) {
            if (
              schemaToSuffixMap[fieldSchema.schema] &&
              schemaToSuffixMap[fieldSchema.schema][suffix]
            ) {
              groupKey = schemaToSuffixMap[fieldSchema.schema][suffix];
              break;
            }
          }
        }

        if (
          !groupKey &&
          suffixToGroupMap[suffix] &&
          suffixToGroupMap[suffix].length > 0
        ) {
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
            if (
              schemaToSuffixMap[fieldSchema.schema] &&
              schemaToSuffixMap[fieldSchema.schema][""]
            ) {
              groupKey = schemaToSuffixMap[fieldSchema.schema][""];
              break;
            }
          }
        }

        if (
          !groupKey &&
          suffixToGroupMap[""] &&
          suffixToGroupMap[""].length > 0
        ) {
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

  // ============================================
  // Get Data Functions
  // ============================================

  function getAvailableMenGroups() {
    const allData = getAllSessionData();
    const available = [];

    Object.keys(allData).forEach((groupKey) => {
      const groupData = allData[groupKey];
      if (!groupData || typeof groupData !== "object") return;

      const timestampMatch = groupKey.match(/^(.+)_(\d{8}_\d{6,9})$/);
      let displayName;

      if (timestampMatch) {
        const baseKey = timestampMatch[1];
        const timestamp = timestampMatch[2];
        const formattedTime = formatTimestampForDisplay(timestamp);

        if (baseKey.startsWith("MEN")) {
          displayName = `${
            groupData.Name || groupData.name || "Chưa có tên"
          } (${formattedTime})`;
        } else if (baseKey.startsWith("INFO")) {
          displayName = `${groupData.QSH || "TT thửa đất"} (${formattedTime})`;
        } else if (baseKey.startsWith("HOME")) {
          displayName = `Thông tin khác (${formattedTime})`;
        } else {
          displayName = `${baseKey} (${formattedTime})`;
        }
      } else {
        if (groupKey.startsWith("MEN")) {
          displayName = `${groupData.Name || groupData.name || "Chưa có tên"}`;
        } else if (groupKey.startsWith("INFO")) {
          displayName = `${groupData.QSH || "TT thửa đất"}`;
        } else if (groupKey.startsWith("HOME")) {
          displayName = `Thông tin khác`;
        } else {
          displayName = groupKey;
        }
      }

      available.push({
        groupKey,
        menKey: groupKey,
        data: groupData,
        displayName,
        timestamp: timestampMatch ? timestampMatch[2] : null,
      });
    });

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

  function getMenGroupData(fileName, menKey) {
    const allData = getAllSessionData();
    if (allData && allData[menKey]) {
      return allData[menKey];
    }
    return null;
  }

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

  function clearAllSessionData() {
    if (window.profileManager) {
      const selectedProfileId = window.profileManager.getSelectedProfileId();
      if (selectedProfileId) {
        window.profileManager.saveToProfile(selectedProfileId, {});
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

  // ============================================
  // Export to Window
  // ============================================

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
