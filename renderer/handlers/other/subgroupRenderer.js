function checkFileHasHistory() {
  try {
    const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
    if (!currentProfile) return false;
    const { commune, profile } = currentProfile;
    const currentFileName = window.mainAppInstance?.selectedFile;
    if (!currentFileName) return false;
    const metadata = window.profileManager?.getProfileMetadata?.() || {};
    const profileMeta = metadata[commune]?.[profile];
    if (!profileMeta || !profileMeta.wordFiles) return false;
    const fileHistory = profileMeta.wordFiles[currentFileName];
    return fileHistory && Object.keys(fileHistory).length > 0;
  } catch (error) {
    console.error('[History Button] Error checking file history:', error);
    return false;
  }
}

function isFullWidthFieldType(type) { return type === 'textarea' || type === 'ht_field';}

function renderSingleSubgroup(groupKey, subKey, config, phMapping, grouped, groupLabels, subgroupLabels) {
  const subgroupDiv = document.createElement("div");
  subgroupDiv.className = "form-subgroup";
  subgroupDiv.setAttribute('data-subgroup-id', subKey);
  const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
  const allSubgroups = groupMapping && groupMapping.subgroups ? groupMapping.subgroups : [];
  const subgroupKeys = allSubgroups.map(sg => typeof sg === 'string' ? sg : sg.id);
  const isDefaultVisible = window.defaultVisibleSubgroups && window.defaultVisibleSubgroups.has(subKey);
  const isWorkflowMode = typeof window !== 'undefined' && window.localStorage?.getItem('genericFormLayoutMode') === 'workflow';
  const visibleSubgroupsInGroup = subgroupKeys.filter(sk => window.visibleSubgroups.has(sk));
  const isLandGroup = groupKey === 'LAND';
  const isAssetGroup = groupKey === 'ASSET';
  const isPageGroup = groupKey === 'PAGE';
    const workflowGroupVisibleSubgroups = isWorkflowMode && (isLandGroup || isAssetGroup || groupKey === 'CTI')
    ? subgroupKeys.filter(sk => window.visibleSubgroups.has(sk) && (
        (isLandGroup && /^INFO(\d+)?$/.test(sk)) ||
        (isAssetGroup && /^ASSET(\d+)?$/.test(sk)) ||
        (groupKey === 'CTI' && /^CONTRACT(\d+)?$/.test(sk))
      ))
    : isWorkflowMode && isPageGroup
      ? subgroupKeys.filter(sk => window.visibleSubgroups.has(sk) && /^HOME(\d*)$/.test(sk))
      : visibleSubgroupsInGroup;
  const canDelete = !isDefaultVisible && visibleSubgroupsInGroup.length > 1;
  const deleteButtonHtml = canDelete ? `
    <button class="remove-subgroup-btn" data-group="${groupKey}" data-subgroup="${subKey}" title="Xóa ${subgroupLabels[subKey] || subKey}">
      ❌ Xóa
    </button>
  ` : '';
  
  const schema = groupMapping ? groupMapping.schema : null;
  const isPersonalInfoSubgroup = schema === 'PersonalInfo' || subKey.startsWith('MEN');
  const ocrButtonHtml = isPersonalInfoSubgroup ? `
    <button class="scan-cccd-subgroup-btn" s
      data-group="${groupKey}" 
      data-subgroup="${subKey}"
      title="Quét CCCD">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
        <circle cx="12" cy="13" r="4"></circle>
      </svg>
      <span>Quét CCCD</span>
    </button>
  ` : '';

  const availableSubgroups = allSubgroups.filter(sg => {
    const subId = typeof sg === 'string' ? sg : sg.id;
    const subIndex = allSubgroups.findIndex(s => {
      const sId = typeof s === 'string' ? s : s.id;
      return sId === subId;
    });
    const suffix = groupMapping && groupMapping.suffixes && groupMapping.suffixes[subIndex] ? groupMapping.suffixes[subIndex] : '';
    const hasPlaceholder = window.stateManager && window.stateManager.getRenderDataStructures() ? 
      Object.keys(window.stateManager.getRenderDataStructures().phMapping || {}).some(ph => {
        const phDef = window.stateManager.getRenderDataStructures().phMapping[ph];
        if (!phDef) return false;
        if (phDef.group !== groupKey) return false;
        if (suffix && suffix !== '') {
          const match = ph.match(/^([A-Za-z_]+?)(\d+)$/);
          if (match) {
            const phSuffix = match[2];
            return phSuffix === String(suffix) && phDef.subgroup === subId;
          }
          return false;
        } else {
          const hasNumericSuffix = /\d+$/.test(ph);
          const matches = !hasNumericSuffix && phDef.subgroup === subId;
          if (!hasNumericSuffix && phDef.subgroup === subId) {return true;}
          return false;
        }
      }) : false;
    return hasPlaceholder;
  });
  const orderedAvailableSubgroups = isWorkflowMode
    ? availableSubgroups.sort((a, b) => {
        const aId = typeof a === 'string' ? a : a.id;
        const bId = typeof b === 'string' ? b : b.id;
        const aMen = /^MEN(\d+)$/.test(aId);
        const bMen = /^MEN(\d+)$/.test(bId);
        const aInfo = /^INFO\d*$/.test(aId);
        const bInfo = /^INFO\d*$/.test(bId);
        const aHome = /^HOME\d*$/.test(aId);
        const bHome = /^HOME\d*$/.test(bId);
        const aAsset = /^ASSET\d*$/.test(aId);
        const bAsset = /^ASSET\d*$/.test(bId);
        const orderOf = (id) => {
          if (/^MEN\d+$/.test(id)) return 1;
          if (/^INFO\d*$/.test(id)) return 2;
          if (/^HOME\d*$/.test(id)) return 3;
          if (/^ASSET\d*$/.test(id)) return 4;
          return 99;
        };
        const oa = orderOf(aId);
        const ob = orderOf(bId);
        if (oa !== ob) return oa - ob;

        if (aInfo && bInfo) {
          const na = aId === 'INFO' ? 1 : (parseInt(aId.replace('INFO', ''), 10) || 0);
          const nb = bId === 'INFO' ? 1 : (parseInt(bId.replace('INFO', ''), 10) || 0);
          return na - nb;
        }
        if (aAsset && bAsset) {
          const na = aId === 'ASSET' ? 1 : (parseInt(aId.replace('ASSET', ''), 10) || 0);
          const nb = bId === 'ASSET' ? 1 : (parseInt(bId.replace('ASSET', ''), 10) || 0);
          return na - nb;
        }
        return 0;
      })
    : availableSubgroups;
  
  const hiddenSubgroups = orderedAvailableSubgroups.filter(sg => {
    const subId = typeof sg === 'string' ? sg : sg.id;
    return !window.visibleSubgroups.has(subId);
  });
  
  const currentVisibleSubgroups = orderedAvailableSubgroups.filter(sg => {
    const subId = typeof sg === 'string' ? sg : sg.id;
    return window.visibleSubgroups.has(subId);
  });

  const workflowVisibleSubgroups = isWorkflowMode
    ? [...currentVisibleSubgroups].sort((a, b) => {
        const aId = typeof a === 'string' ? a : a.id;
        const bId = typeof b === 'string' ? b : b.id;
        const aMen = /^MEN(\d+)$/.test(aId);
        const bMen = /^MEN(\d+)$/.test(bId);
        const aInfo = /^INFO\d*$/.test(aId);
        const bInfo = /^INFO\d*$/.test(bId);
        const aHome = /^HOME\d*$/.test(aId);
        const bHome = /^HOME\d*$/.test(bId);
        const aAsset = /^ASSET\d*$/.test(aId);
        const bAsset = /^ASSET\d*$/.test(bId);
        const orderOf = (id) => {
          if (/^MEN\d+$/.test(id)) return 1;
          if (/^INFO\d*$/.test(id)) return 2;
          if (/^HOME\d*$/.test(id)) return 3;
          if (/^ASSET\d*$/.test(id)) return 4;
          return 99;
        };
        const oa = orderOf(aId);
        const ob = orderOf(bId);
        if (oa !== ob) return oa - ob;

        if (aInfo && bInfo) {
          const na = aId === 'INFO' ? 1 : (parseInt(aId.replace('INFO', ''), 10) || 0);
          const nb = bId === 'INFO' ? 1 : (parseInt(bId.replace('INFO', ''), 10) || 0);
          return na - nb;
        }
        if (aAsset && bAsset) {
          const na = aId === 'ASSET' ? 1 : (parseInt(aId.replace('ASSET', ''), 10) || 0);
          const nb = bId === 'ASSET' ? 1 : (parseInt(bId.replace('ASSET', ''), 10) || 0);
          return na - nb;
        }
        return 0;
      })
    : currentVisibleSubgroups;
  
  const isLastVisibleSubgroup = workflowVisibleSubgroups.length > 0 && 
    (typeof workflowVisibleSubgroups[workflowVisibleSubgroups.length - 1] === 'string' ? 
     workflowVisibleSubgroups[workflowVisibleSubgroups.length - 1] : 
     workflowVisibleSubgroups[workflowVisibleSubgroups.length - 1].id) === subKey;
  const isFirstVisibleSubgroup = currentVisibleSubgroups.length > 0 && 
    (typeof currentVisibleSubgroups[0] === 'string' ? 
     currentVisibleSubgroups[0] : 
     currentVisibleSubgroups[0].id) === subKey;
  const allGroups = config.groups || [];

  const sortedGroups = [...allGroups].sort((a, b) => {
    const orderA = typeof a === 'object' && a.order !== undefined ? a.order : 999;
    const orderB = typeof b === 'object' && b.order !== undefined ? b.order : 999;
    return orderA - orderB;
  });

  const firstGroupId = sortedGroups.length > 0 ? (typeof sortedGroups[0] === 'string' ? sortedGroups[0] : sortedGroups[0].id) : null;
  const isFirstGroup = firstGroupId === groupKey;
  const hasFileHistory = checkFileHasHistory();
  const shouldShowAddButton = hiddenSubgroups.length > 0 && (groupKey === 'LAND' || groupKey === 'ASSET' || groupKey === 'PAGE' || groupKey === 'CTI') && isWorkflowMode ? isLastVisibleSubgroup : hiddenSubgroups.length > 0 && isLastVisibleSubgroup;
  
  let buttonLabel = subgroupLabels[subKey] || subKey;
  if (buttonLabel) {
    buttonLabel = buttonLabel.replace(/\s*\d+$/, '').trim();
    if (!buttonLabel) {buttonLabel = subgroupLabels[subKey] || subKey;}
  }
  
  const historyButtonHtml = (isFirstVisibleSubgroup && isFirstGroup && hasFileHistory) ? `
    <button class="load-history-subgroup-btn" data-group="${groupKey}" data-subgroup="${subKey}" title="Load dữ liệu từ lịch sử xuất Word">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="1 4 1 10 7 10"></polyline>
        <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
      </svg>
      <span>File đã nhập</span>
    </button>
  ` : '';
  
  const addButtonHtml = shouldShowAddButton ? `
    <button class="add-subgroup-btn-inline" data-group="${groupKey}" data-subgroup="${subKey}" title="Thêm ${buttonLabel} mới">
      ➕ ${buttonLabel}
    </button>
  ` : '';
  
  // Nút gộp thửa đất - chỉ hiện cho INFO subgroup đầu tiên VÀ khi có >= 2 INFO trong profile
  const isInfoSubgroup = subKey.match(/^INFO\d*$/);
  let shouldShowMergeButton = false;
  
  if (isInfoSubgroup && isFirstVisibleSubgroup) {
    // Check số lượng INFO trong profile
    const allSessionData = window.sessionStorageManager?.getAllSessionData?.() || {};
    const infoCount = Object.keys(allSessionData).filter(key => key.match(/^INFO\d*_\d{8}_\d{6,9}$/)).length;
    shouldShowMergeButton = infoCount >= 2;
  }
  
  const mergeInfoButtonHtml = shouldShowMergeButton ? `
    <button class="merge-info-btn" data-group="${groupKey}" data-subgroup="${subKey}" 
            title="Gộp dữ liệu thửa đất từ nhiều file trong profile (${Object.keys(window.sessionStorageManager?.getAllSessionData?.() || {}).filter(k => k.match(/^INFO\d*_\d{8}_\d{6,9}$/)).length} thửa)"
            style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                   color: white; 
                   border: none; 
                   padding: 6px 12px; 
                   border-radius: 6px; 
                   font-size: 13px; 
                   font-weight: 500;
                   cursor: pointer;
                   transition: all 0.3s ease;
                   box-shadow: 0 2px 4px rgba(102, 126, 234, 0.3);"
            onmouseover="this.style.transform='translateY(-1px)'; this.style.boxShadow='0 4px 8px rgba(102, 126, 234, 0.4)';"
            onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 4px rgba(102, 126, 234, 0.3)';">
      🔗 Gộp thửa
    </button>
  ` : '';
  
  subgroupDiv.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
      <h4 style="margin: 0; color: #1976D2;">${subgroupLabels[subKey] || subKey}</h4>
      <div style="display: flex; gap: 8px;">
        ${historyButtonHtml}
        ${mergeInfoButtonHtml}
        ${ocrButtonHtml}
        ${addButtonHtml}
        ${deleteButtonHtml}
      </div>
    </div>
  `;
  
  const reuseDropdownHtml = renderReuseDataDropdown(groupKey, subKey, config);
  if (reuseDropdownHtml) {subgroupDiv.innerHTML += reuseDropdownHtml;}
  const items = (grouped[groupKey] && grouped[groupKey][subKey]) ? grouped[groupKey][subKey] : [];
  const sortedItems = sortGenericFields(items);
  const skipLandFields = window.stateManager.getRenderDataStructures()?.skipLandFields || new Set();
  const autoUpdateFields = new Set(['Tang_giamDT', 'DTich_Tgiam', 'TDTich_dat_c', 'TDTich_dat', 'Tgiam_TDTich', 'TDTich_TG']);
  const filteredItems = sortedItems.filter(({ ph, def }) => {
    if (skipLandFields.has(ph)) return false;
    if (def && (def.hidden === true || def.hidden === "true") && !autoUpdateFields.has(ph)) return false;
    return true;
  });
  
  let i = 0;
  while (i < filteredItems.length) {
    const rowDiv = document.createElement("div");
    rowDiv.className = "form-row";
    const { ph, def } = filteredItems[i];
    const isFullWidth = isFullWidthFieldType(def.type);
    const isHidden = def && (def.hidden === true || def.hidden === "true");
    const isOldField = ph && ph.match(/^(Noi_tt_c|Dchi_dat_c)(\d*)$/);
    const shouldHide = isHidden || isOldField;
    
    if (isFullWidth) {
      const { inputHtml } = renderGenericInputField(ph, def, groupKey, subKey);
      const cellDiv = document.createElement("div");
      cellDiv.className = "form-cell form-field form-cell-full";
      if (shouldHide) cellDiv.classList.add("hidden-field-cell");
      cellDiv.innerHTML = inputHtml;
      rowDiv.appendChild(cellDiv);
      i++;
    } else {
      for (let j = 0; j < 3 && i < filteredItems.length; j++) {
        const { ph: currentPh, def: currentDef } = filteredItems[i];
        if (isFullWidthFieldType(currentDef.type)) {break;}
        const currentIsHidden = currentDef && (currentDef.hidden === true || currentDef.hidden === "true");
        const currentIsOldField = currentPh && currentPh.match(/^(Noi_tt_c|Dchi_dat_c)(\d*)$/);
        const currentShouldHide = currentIsHidden || currentIsOldField;
        const { inputHtml } = renderGenericInputField(currentPh, currentDef, groupKey, subKey);
        const cellDiv = document.createElement("div");
        cellDiv.className = "form-cell form-field";
        if (currentShouldHide) cellDiv.classList.add("hidden-field-cell");
        cellDiv.innerHTML = inputHtml;
        rowDiv.appendChild(cellDiv);
        i++;
      }
    }
    subgroupDiv.appendChild(rowDiv);
  }
  return subgroupDiv;
}

function renderReuseDataDropdown(groupKey, subKey, config) {
  let targetSuffix = '';
  if (config.fieldMappings) {
    const mapping = config.fieldMappings.find(m => m.group === groupKey);
    if (mapping && mapping.suffixes && mapping.suffixes.length > 0) {
      const subgroupIndex = mapping.subgroups ? mapping.subgroups.findIndex(sg => (typeof sg === 'string' ? sg : sg.id) === subKey) : -1;
      if (subgroupIndex >= 0 && subgroupIndex < mapping.suffixes.length) {targetSuffix = mapping.suffixes[subgroupIndex];}
    }
  }
  
  const allGroups = window.sessionStorageManager ? window.sessionStorageManager.getAvailableMenGroups() : [];
  if (allGroups.length === 0) return null;
  const isLandGroup = groupKey === 'LAND';
  const isAssetGroup = groupKey === 'ASSET';
  const isContractGroup = groupKey === 'CTI';
  const isPageGroup = groupKey === 'PAGE';
  const availableGroups = allGroups
    .filter(group => {
      if (group.groupKey === 'OTHER') return false;
      if (isLandGroup) {
        return group.groupKey.startsWith('INFO');
      } else if (isAssetGroup){
        return group.groupKey.startsWith('ASSET');
      } else if (isContractGroup) {
        return group.groupKey.startsWith('CONTRACT');
      } else if (isPageGroup) {
        return group.groupKey.startsWith('HOME');
      } else {
        return group.groupKey.startsWith('MEN');
      }
    })
    .map(group => {
      let finalDisplayName = group.displayName;
      if (!group.groupKey.startsWith('MEN') && !group.groupKey.startsWith('HOME')) {
        let groupLabel = null;
        if (config.groups) {
          const groupDef = config.groups.find(g => g.id === group.groupKey);
          if (groupDef && groupDef.label) {groupLabel = groupDef.label;}
        }
        if (!groupLabel && config.fieldMappings) {
          const mapping = config.fieldMappings.find(m => m.subgroups && m.subgroups.includes(group.groupKey));
          if (mapping && mapping.label) {groupLabel = mapping.label;}
        }
        if (groupLabel) {finalDisplayName = group.displayName.replace(group.groupKey, groupLabel);}
      }
      return {...group, displayName: finalDisplayName};
    });
  const sortedGroups = window.sessionStorageManager?.sortReuseGroups
    ? window.sessionStorageManager.sortReuseGroups(availableGroups)
    : availableGroups.sort((a, b) => {
        const aTime = a.timestamp || '';
        const bTime = b.timestamp || '';
        if (aTime && bTime) {return aTime.localeCompare(bTime);}
        if (aTime) return -1;
        if (bTime) return 1;
        return String(a.displayName || a.fileName || '').localeCompare(String(b.displayName || b.fileName || ''), 'vi');
      });
  
  if (sortedGroups.length === 0) return null;
  const dropdownId = `reuse-${groupKey}-${subKey}-${Date.now()}`;
  
  return `
    <div class="reuse-data-section">
      <label>🔄Dữ liệu:</label>
      <div class="custom-reuse-dropdown">
        <div class="reuse-dropdown-trigger" data-dropdown-id="${dropdownId}">
          <span class="selected-text">-- Nhập mới --</span>
          <span>▼</span>
        </div>
        <div class="reuse-dropdown-menu" id="${dropdownId}" data-target-group="${groupKey}" data-target-subgroup="${subKey}" data-target-suffix="${targetSuffix}">
          <div class="reuse-option" data-value="">
            <span>-- Nhập mới --</span>
          </div>
          ${sortedGroups.map(group => `
            <div class="reuse-option" data-value="${group.fileName}|${group.menKey}" data-file-name="${group.fileName}" data-group-key="${group.menKey}">
              <span>${group.displayName}</span>
              <div class="reuse-option-actions">
                <button class="edit-reuse-btn" data-file-name="${group.fileName}" data-group-key="${group.menKey}" title="Chỉnh sửa dữ liệu này">
                  ✏️
                </button>
                <button class="transfer-reuse-btn" data-file-name="${group.fileName}" data-group-key="${group.menKey}" title="Chuyển dữ liệu sang hồ sơ khác">
                  🔄
                </button>
                <button class="delete-reuse-btn" data-file-name="${group.fileName}" data-group-key="${group.menKey}" title="Xóa dữ liệu này">
                  🗑️
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function sortGenericFields(items) {
  return items.sort((a, b) => {
    const aOrder = a.def?.order || 999;
    const bOrder = b.def?.order || 999;
    return aOrder - bOrder;
  });
}

window.SubgroupRenderer = {renderSingleSubgroup, renderReuseDataDropdown, sortGenericFields};