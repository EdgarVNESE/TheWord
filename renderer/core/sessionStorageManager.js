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

  function saveFormData(
    fileName,
    formData,
    reusedGroups,
    reusedGroupSources,
    config
  ) {
    try {
      console.log('[SaveFormData] Called with:', {
        fileName,
        formDataKeys: Object.keys(formData),
        reusedGroups: Array.from(reusedGroups || []),
        hasReusedGroupSources: !!(reusedGroupSources && reusedGroupSources.size > 0)
      });
      console.trace('[SaveFormData] Stack trace');
      
      const allDataGroups = getAllSessionData();
      let dataGroups = parseFormDataToGroups(formData, config);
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
      const groupsToRemove = [];
      const hasReusedGroups = reusedGroups && reusedGroups.size > 0;
      if (hasReusedGroups) {
        console.log('[SessionStorage] Processing reused groups:', Array.from(reusedGroups));
      }
      
      if (hasReusedGroups) {
        reusedGroups.forEach((reusedKey) => {
          try {
            const isFromLocalStorage = reusedKey.startsWith("localStorage:");
            const groupKey = isFromLocalStorage
              ? reusedKey.replace("localStorage:", "")
              : reusedKey;

            console.log(`[SessionStorage] Processing reused key: ${reusedKey}, groupKey: ${groupKey}`);
            console.log(`[SessionStorage] dataGroups has ${groupKey}:`, !!dataGroups[groupKey]);

            if (!dataGroups[groupKey]) {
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
            
            const sourceInfo = reusedGroupSources?.get?.(reusedKey);
            if (!sourceInfo || !sourceInfo.sourceData) return;
            let sourceData = sourceInfo.sourceData;
            let sourceGroupKey = sourceInfo.sourceGroupKey;
            let sourceFileName = sourceInfo.sourceFileName;
            
            if (sourceData.fromProfile && sourceData.sourceGroup) {
              console.log(`[SessionStorage] sourceData is a reference, resolving...`);
              const refProfile = sourceData.fromProfile;
              const refGroup = sourceData.sourceGroup;
              if (refProfile === window.profileManager?.getSelectedProfileId?.()) {
                sourceData = allDataGroups[refGroup];
                console.log(`[SessionStorage] Getting from current profile, allDataGroups[${refGroup}]`);
              } else {
                const refProfileData = window.profileManager?.getProfileData?.(refProfile);
                sourceData = refProfileData?.[refGroup];
                console.log(`[SessionStorage] Getting from profile ${refProfile}, data found:`, !!sourceData);
              }
              sourceFileName = refProfile;
              sourceGroupKey = refGroup;
              
              console.log(`[SessionStorage] Resolved to profile "${sourceFileName}", group "${sourceGroupKey}"`);
              console.log(`[SessionStorage] Resolved sourceData keys:`, Object.keys(sourceData || {}));
            }
            
            if (!sourceData) {
              console.log(`[SessionStorage] Could not resolve sourceData`);
              return;
            }
            
            const currentProfileId = window.profileManager?.getSelectedProfileId?.();
            const isSameProfile = !sourceFileName || sourceFileName === currentProfileId || sourceFileName === 'undefined' || sourceFileName === undefined;
            
            updateHTSDFields(groupKey, sourceGroupKey, allDataGroups, dataGroups[groupKey]);
            const normalizedCurrent = normalizeDataForComparison(
              dataGroups[groupKey]
            );
            const normalizedSource = normalizeDataForComparison(sourceData);
            
            console.log(`[SessionStorage] Analyzing changes for ${groupKey}`);
            console.log(`[SessionStorage] normalizedCurrent keys:`, Object.keys(normalizedCurrent));
            console.log(`[SessionStorage] normalizedSource keys:`, Object.keys(normalizedSource));
            
            const changeAnalysis = analyzeChanges(
              normalizedSource,
              normalizedCurrent
            );
            
            console.log(`[SessionStorage] changeAnalysis.type: ${changeAnalysis.type}`);

            if (changeAnalysis.type === "NO_CHANGE") {
              if (isSameProfile) {
                console.log(`[SessionStorage] NO_CHANGE (same profile), deleting ${groupKey}`);
                delete dataGroups[groupKey];
              } else {
                const reusedSession = allDataGroups[reusedKey.replace('localStorage:', '')];
                const isReusingReference = reusedSession && reusedSession.fromProfile && reusedSession.sourceGroup;
                
                if (isReusingReference) {
                  console.log(`[SessionStorage] NO_CHANGE, reusing existing reference ${reusedKey}, no action needed`);
                  delete dataGroups[groupKey];
                } else {
                  const existingReference = Object.entries(allDataGroups).find(([key, data]) => {
                    return data && 
                           data.fromProfile === sourceFileName && 
                           data.sourceGroup === sourceGroupKey;
                  });
                  
                  if (existingReference) {
                    console.log(`[SessionStorage] NO_CHANGE, reference to same source already exists: ${existingReference[0]}, no action needed`);
                    delete dataGroups[groupKey];
                  } else {
                    const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
                    console.log(`[SessionStorage] NO_CHANGE (diff profile), creating reference ${newGroupKey}`);
                    allDataGroups[newGroupKey] = {
                      fromProfile: sourceFileName,
                      sourceGroup: sourceGroupKey
                    };
                    delete dataGroups[groupKey];
                  }
                }
              }
            } else if (changeAnalysis.type === "ONLY_ADDITIONS") {
              Object.keys(dataGroups[groupKey]).forEach((key) => {
                if (!sourceData[key] || sourceData[key] !== dataGroups[groupKey][key]) {
                  if (isSameProfile) {
                    allDataGroups[sourceGroupKey][key] = dataGroups[groupKey][key];
                  } else {
                    const targetProfileData = window.profileManager?.getProfileData?.(sourceFileName);
                    if (targetProfileData && targetProfileData[sourceGroupKey]) {
                      targetProfileData[sourceGroupKey][key] = dataGroups[groupKey][key];
                    }
                  }
                }
              });
              
              if (isSameProfile) {
                delete dataGroups[groupKey];
              } else {
                const reusedSession = allDataGroups[reusedKey.replace('localStorage:', '')];
                const isReusingReference = reusedSession && reusedSession.fromProfile && reusedSession.sourceGroup;
                
                if (isReusingReference) {
                  console.log(`[SessionStorage] ONLY_ADDITIONS, reusing existing reference ${reusedKey}, no new reference needed`);
                  delete dataGroups[groupKey];
                } else {
                  const existingReference = Object.entries(allDataGroups).find(([key, data]) => {
                    return data && 
                           data.fromProfile === sourceFileName && 
                           data.sourceGroup === sourceGroupKey;
                  });
                  
                  if (existingReference) {
                    console.log(`[SessionStorage] ONLY_ADDITIONS, reference to same source already exists: ${existingReference[0]}, no action needed`);
                    delete dataGroups[groupKey];
                  } else {
                    const targetProfileData = window.profileManager?.getProfileData?.(sourceFileName);
                    if (targetProfileData) {
                      window.profileManager?.saveToProfile?.(sourceFileName, targetProfileData);
                    }
                    
                    const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
                    allDataGroups[newGroupKey] = {
                      fromProfile: sourceFileName,
                      sourceGroup: sourceGroupKey
                    };
                    delete dataGroups[groupKey];
                  }
                }
              }
            } else {
              let comparisonData = sourceData;         
              const onlySpecialFieldsChanged = onlyLandTypesOrHTSDChanged(
                dataGroups[groupKey],
                comparisonData
              );  
              
              if (onlySpecialFieldsChanged) {
                console.log(`[SessionStorage] Only land types/HTSD changed for ${groupKey}`);
                const actualChangedFields = [];
                Object.keys(dataGroups[groupKey]).forEach((key) => {
                  const oldValue = comparisonData?.[key];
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
                
                const targetProfileData = window.profileManager?.getProfileData?.(sourceFileName);
                if (targetProfileData && targetProfileData[sourceGroupKey]) {
                  Object.keys(dataGroups[groupKey]).forEach((key) => {
                    targetProfileData[sourceGroupKey][key] = dataGroups[groupKey][key];
                  });
                  syncLandTypes(targetProfileData[sourceGroupKey], actualChangedFields, sourceGroupKey);
                  
                  console.log(`[SessionStorage] Saving profile ${sourceFileName}`);
                  window.profileManager?.saveToProfile?.(sourceFileName, targetProfileData);
                  
                  if (isSameProfile && allDataGroups[sourceGroupKey]) {
                    Object.keys(dataGroups[groupKey]).forEach((key) => {
                      allDataGroups[sourceGroupKey][key] = dataGroups[groupKey][key];
                    });
                    syncLandTypes(allDataGroups[sourceGroupKey], actualChangedFields, sourceGroupKey);
                  }
                } else {
                  console.log(`[SessionStorage] ERROR: Could not find target profile data for profile ${sourceFileName}, group ${sourceGroupKey}`);
                }
                
                if (!isSameProfile) {
                  const existingReference = Object.entries(allDataGroups).find(([key, data]) => {
                    return data && 
                           data.fromProfile === sourceFileName && 
                           data.sourceGroup === sourceGroupKey;
                  });
                  
                  if (!existingReference) {
                    const newGroupKey = generateVersionedKey(groupKey, allDataGroups);
                    console.log(`[SessionStorage] Creating reference ${newGroupKey} to profile ${sourceFileName}, group ${sourceGroupKey}`);
                    allDataGroups[newGroupKey] = {
                      fromProfile: sourceFileName,
                      sourceGroup: sourceGroupKey
                    };
                  } else {
                    console.log(`[SessionStorage] Reference already exists: ${existingReference[0]}`);
                  }
                }
                
                delete dataGroups[groupKey];
              } else {
                console.log(`[SessionStorage] Has other modifications besides land types/HTSD, will create new session`);
              }
            }
          } catch (err) {
            console.error(`Error processing reused group ${reusedKey}:`, err);
          }
        });
      }

      groupsToRemove.forEach((g) => delete dataGroups[g]);

      console.log('[SessionStorage] After processing reused, remaining dataGroups:', Object.keys(dataGroups));

      const processedReusedKeys = new Set(
        Array.from(reusedGroups || []).map((k) =>
          k.startsWith("localStorage:") ? k.replace("localStorage:", "") : k
        )
      );

      for (const groupKey of Object.keys(dataGroups)) {
        console.log(`[SessionStorage] Comparing ${groupKey} with existing data`);
        if (processedReusedKeys.has(groupKey)) {
          console.log(`[SessionStorage] ${groupKey} is in processedReusedKeys, skipping`);
          continue;
        }
        
        const normalizedCurrent = normalizeDataForComparison(
          dataGroups[groupKey]
        );

        for (const [existingGroupKey, existingGroupData] of Object.entries(
          allDataGroups
        )) {
          if (existingGroupKey === groupKey) continue;
          if (existingGroupData && existingGroupData.fromProfile && existingGroupData.sourceGroup) {
            console.log(`[SessionStorage] ${existingGroupKey} is a reference, skipping comparison`);
            continue;
          }

          const normalizedExisting =
            normalizeDataForComparison(existingGroupData);
          const changeAnalysis = analyzeChanges(
            normalizedExisting,
            normalizedCurrent
          );

          if (changeAnalysis.type === "NO_CHANGE") {
            console.log(`[SessionStorage] ${groupKey} matches ${existingGroupKey} (NO_CHANGE), deleting`);
            delete dataGroups[groupKey];
            break;
          } else if (changeAnalysis.type === "ONLY_ADDITIONS") {
            console.log(`[SessionStorage] ${groupKey} matches ${existingGroupKey} (ONLY_ADDITIONS), merging`);
            allDataGroups[existingGroupKey] = {
              ...existingGroupData,
              ...dataGroups[groupKey],
            };
            delete dataGroups[groupKey];
            break;
          }
        }
      }

      const mergedDataGroups = { ...allDataGroups };

      console.log('[SessionStorage] Before merge, mergedDataGroups keys:', Object.keys(mergedDataGroups));
      console.log('[SessionStorage] dataGroups to process:', Object.keys(dataGroups));

      Object.keys(dataGroups).forEach((groupKey) => {
        const newData = dataGroups[groupKey];
        const currentBase = groupKey.replace(/_\d{8}_\d{6,9}$/, "");
        let matchedKey = null;
        let isExactMatch = false;
        let bestMatchScore = -1;
        const candidates = [];
        if (mergedDataGroups[groupKey]) {
          candidates.push({ key: groupKey, isExact: true });
        }

        const currentType = getGroupType(currentBase);
        for (const oldKey of Object.keys(mergedDataGroups)) {
          if (oldKey === groupKey) continue;
          const oldData = mergedDataGroups[oldKey];
          if (oldData && oldData.fromProfile && oldData.sourceGroup) {
            continue;
          }
          
          const oldBase = oldKey.replace(/_\d{8}_\d{6,9}$/, "");
          const oldType = getGroupType(oldBase);
          if (currentType === oldType) {
            candidates.push({ key: oldKey, isExact: false });
          }
        }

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
          console.log(`[SessionStorage] No match for ${groupKey}, creating new session`);
          mergedDataGroups[groupKey] = newData;
        } else {
          console.log(`[SessionStorage] Found match for ${groupKey} -> ${matchedKey}, score: ${bestMatchScore}`);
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

  function updateHTSDFields(groupKey, sourceGroupKey, allDataGroups, newGroupData) {
    if (!newGroupData) {
      return false;
    }
    
    const groupMatch = groupKey.match(/^([A-Z]+)(\d*)$/);
    const groupSuffix = groupMatch ? groupMatch[2] : '';
    const htsdUpdates = {};
    let htsdUpdated = false;
    const relevantHTSDFields = new Set();
    
    Object.keys(newGroupData).forEach(key => {
      if (key.match(/^HTSD\d*$/)) {
        relevantHTSDFields.add(key);
      }
    });
    
    if (relevantHTSDFields.size === 0) {
      return false;
    }
    relevantHTSDFields.forEach((htsdFieldName) => {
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
      if (allDataGroups[sourceGroupKey]) {
        Object.keys(htsdUpdates).forEach((htsdFieldName) => {
          allDataGroups[sourceGroupKey][htsdFieldName] = htsdUpdates[htsdFieldName];
        });
      }
      Object.keys(htsdUpdates).forEach((htsdFieldName) => {
        newGroupData[htsdFieldName] = htsdUpdates[htsdFieldName];
      });
    }
    
    return htsdUpdated;
  }

  function onlyLandTypesOrHTSDChanged(newData, oldData) {
    if (!oldData) return false;
    const oldKeys = Object.keys(oldData || {});
    let hasNonLandTypeNonHtsdChanges = false;
    let hasChanges = false;
    const changedFields = [];

    oldKeys.forEach((key) => {
      const oldValue = oldData[key];
      const newValue = newData[key];
      const normalizeValue = (val) => {
        if (val === undefined || val === null || val === "") return null;
        if (typeof val === "object") return JSON.stringify(val);
        return String(val);
      };
      
      const normalizedOld = normalizeValue(oldValue);
      const normalizedNew = normalizeValue(newValue);
      if (normalizedOld === normalizedNew) return;
      if (normalizedOld === null && normalizedNew !== null) return;
      if (normalizedOld !== null && normalizedNew === null) return;
      hasChanges = true;
      const isLandType = key.match(/^(Loai_Dat)(_[FD])?(\d*)$/);
      const isHTSD = key.match(/^HTSD\d*$/);
      const isSV = key.match(/^SV\d*$/);

      if (!isLandType && !isHTSD && !isSV) {
        console.log(`[onlyLandTypesOrHTSDChanged] Non-special field changed: ${key}`);
        console.log(`  Old value:`, oldValue);
        console.log(`  New value:`, newValue);
        hasNonLandTypeNonHtsdChanges = true;
        changedFields.push(key);
      }
    });

    console.log(`[onlyLandTypesOrHTSDChanged] hasChanges: ${hasChanges}, hasNonLandTypeNonHtsdChanges: ${hasNonLandTypeNonHtsdChanges}`);
    if (changedFields.length > 0) {
      console.log(`[onlyLandTypesOrHTSDChanged] Non-special fields that changed:`, changedFields);
    }

    return hasChanges && !hasNonLandTypeNonHtsdChanges;
  }

  function syncLandTypes(targetGroup, changedFields = [], groupKey) {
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

      if (changedFields.includes(loaiDatDKey) && loaiDatD) {
        targetGroup[loaiDatKey] =
          window.LandTypeHandlers.convertLoaiDatDtoBasic(loaiDatD);
        targetGroup[loaiDatFKey] =
          window.LandTypeHandlers.convertLoaiDatDtoF(loaiDatD);
        
      } else if (changedFields.includes(loaiDatFKey) && loaiDatF) {
        targetGroup[loaiDatKey] =
          window.LandTypeHandlers.convertLoaiDatFtoBasic(loaiDatF);
        
        const oldD = loaiDatD;
        const newD = window.LandTypeHandlers.convertLoaiDatFtoD(loaiDatF);
        targetGroup[loaiDatDKey] = preserveLocationInD(oldD, newD);
        
      } else if (changedFields.includes(loaiDatKey) && loaiDat) {
        targetGroup[loaiDatFKey] =
          window.LandTypeHandlers.convertLoaiDatBasicToF(loaiDat);
        
        const oldD = loaiDatD;
        const newD = window.LandTypeHandlers.convertLoaiDatBasicToD(loaiDat);
        targetGroup[loaiDatDKey] = preserveLocationInD(oldD, newD);
      }
    });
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

  function parseFormDataToGroups(formData, config) {
    const groups = {};
    const suffixToGroupMap = {};
    const fieldToGroupMap = {};
    const schemaToSuffixMap = {};

    console.log('[ParseFormData] Input formData keys:', Object.keys(formData));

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

    console.log('[ParseFormData] Output groups:', Object.keys(groups), groups);
    return groups;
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
        if (sourceProfile === window.profileManager?.getSelectedProfileId?.()) {
          sourceData = allData[sourceGroup];
        } else {
          const profileData = window.profileManager?.getProfileData?.(sourceProfile);
          sourceData = profileData?.[sourceGroup];
        }
        
        if (sourceData) {
          displayData = sourceData;
        }
      }

      const timestampMatch = groupKey.match(/^(.+)_(\d{8}_\d{6,9})$/);
      let displayName;

      if (timestampMatch) {
        const baseKey = timestampMatch[1];
        const timestamp = timestampMatch[2];
        const formattedTime = formatTimestampForDisplay(timestamp);

        if (baseKey.startsWith("MEN")) {
          displayName = `${
            displayData.Name || displayData.name || "Chưa có tên"
          } (${formattedTime})`;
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
      const data = allData[menKey];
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
