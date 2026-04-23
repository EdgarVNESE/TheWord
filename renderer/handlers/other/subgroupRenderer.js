// Helper function to check if current file has history
function checkFileHasHistory() {
  try {
    // Get current profile info
    const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
    if (!currentProfile) return false;
    
    const { commune, profile } = currentProfile;
    
    // Get current file name
    const currentFileName = window.mainAppInstance?.selectedFile;
    if (!currentFileName) return false;
    
    // Get metadata
    const metadata = window.profileManager?.getProfileMetadata?.() || {};
    const profileMeta = metadata[commune]?.[profile];
    
    if (!profileMeta || !profileMeta.wordFiles) return false;
    
    // Check if current file has history
    const fileHistory = profileMeta.wordFiles[currentFileName];
    return fileHistory && Object.keys(fileHistory).length > 0;
  } catch (error) {
    console.error('[History Button] Error checking file history:', error);
    return false;
  }
}

function renderSingleSubgroup(groupKey, subKey, config, phMapping, grouped, groupLabels, subgroupLabels) {
  const subgroupDiv = document.createElement("div");
  subgroupDiv.className = "form-subgroup";
  subgroupDiv.setAttribute('data-subgroup-id', subKey);
  
  const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
  const allSubgroups = groupMapping && groupMapping.subgroups ? groupMapping.subgroups : [];
  const subgroupKeys = allSubgroups.map(sg => typeof sg === 'string' ? sg : sg.id);
  const isDefaultVisible = window.defaultVisibleSubgroups && window.defaultVisibleSubgroups.has(subKey);
  const visibleSubgroupsInGroup = subgroupKeys.filter(sk => window.visibleSubgroups.has(sk));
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
  
  const hiddenSubgroups = availableSubgroups.filter(sg => {
    const subId = typeof sg === 'string' ? sg : sg.id;
    return !window.visibleSubgroups.has(subId);
  });
  
  const currentVisibleSubgroups = availableSubgroups.filter(sg => {
    const subId = typeof sg === 'string' ? sg : sg.id;
    return window.visibleSubgroups.has(subId);
  });
  
  const isLastVisibleSubgroup = currentVisibleSubgroups.length > 0 && 
    (typeof currentVisibleSubgroups[currentVisibleSubgroups.length - 1] === 'string' ? 
     currentVisibleSubgroups[currentVisibleSubgroups.length - 1] : 
     currentVisibleSubgroups[currentVisibleSubgroups.length - 1].id) === subKey;
  
  // Check if this is the first visible subgroup in the first group
  // History button should only appear once per file, on the very first subgroup
  const isFirstVisibleSubgroup = currentVisibleSubgroups.length > 0 && 
    (typeof currentVisibleSubgroups[0] === 'string' ? 
     currentVisibleSubgroups[0] : 
     currentVisibleSubgroups[0].id) === subKey;
  
  // Check if this is the first group in the file (sorted by order)
  const allGroups = config.groups || [];
  const sortedGroups = [...allGroups].sort((a, b) => {
    const orderA = typeof a === 'object' && a.order !== undefined ? a.order : 999;
    const orderB = typeof b === 'object' && b.order !== undefined ? b.order : 999;
    return orderA - orderB;
  });
  const firstGroupId = sortedGroups.length > 0 ? 
    (typeof sortedGroups[0] === 'string' ? sortedGroups[0] : sortedGroups[0].id) : null;
  const isFirstGroup = firstGroupId === groupKey;
  
  // Check if current file has history
  const hasFileHistory = checkFileHasHistory();
  
  const shouldShowAddButton = hiddenSubgroups.length > 0 && isLastVisibleSubgroup;
  
  let buttonLabel = subgroupLabels[subKey] || subKey;
  if (buttonLabel) {
    buttonLabel = buttonLabel.replace(/\s*\d+$/, '').trim();
    if (!buttonLabel) {buttonLabel = subgroupLabels[subKey] || subKey;}
  }
  
  // History button - only show on first visible subgroup of first group, and only if file has history
  const historyButtonHtml = (isFirstVisibleSubgroup && isFirstGroup && hasFileHistory) ? `
    <button class="load-history-subgroup-btn" data-group="${groupKey}" data-subgroup="${subKey}" title="Load dữ liệu từ lịch sử xuất Word">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="1 4 1 10 7 10"></polyline>
        <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
      </svg>
      <span>Lịch sử</span>
    </button>
  ` : '';
  
  const addButtonHtml = shouldShowAddButton ? `
    <button class="add-subgroup-btn-inline" data-group="${groupKey}" data-subgroup="${subKey}" title="Thêm ${buttonLabel} mới">
      ➕ ${buttonLabel}
    </button>
  ` : '';
  
  subgroupDiv.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
      <h4 style="margin: 0; color: #1976D2;">${subgroupLabels[subKey] || subKey}</h4>
      <div style="display: flex; gap: 8px;">
        ${historyButtonHtml}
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
  const filteredItems = sortedItems.filter(({ ph, def }) => {
    if (skipLandFields.has(ph)) return false;
    if (def && (def.hidden === true || def.hidden === "true")) return false;
    return true;
  });
  
  let i = 0;
  while (i < filteredItems.length) {
    const rowDiv = document.createElement("div");
    rowDiv.className = "form-row";
    const { ph, def } = filteredItems[i];
    const isFullWidth = def.type === 'land_type_detail' || def.type === 'textarea';
    if (isFullWidth) {
      const { inputHtml } = renderGenericInputField(ph, def, groupKey, subKey);
      const cellDiv = document.createElement("div");
      cellDiv.className = "form-cell form-field";
      cellDiv.innerHTML = inputHtml;
      rowDiv.appendChild(cellDiv);
      i++;
    } else {
      for (let j = 0; j < 3 && i < filteredItems.length; j++) {
        const { ph: currentPh, def: currentDef } = filteredItems[i];
        if (currentDef.type === 'land_type_detail' || currentDef.type === 'textarea') {break;}
        const { inputHtml } = renderGenericInputField(currentPh, currentDef, groupKey, subKey);
        const cellDiv = document.createElement("div");
        cellDiv.className = "form-cell form-field";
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
      const subgroupIndex = mapping.subgroups ? 
        mapping.subgroups.findIndex(sg => (typeof sg === 'string' ? sg : sg.id) === subKey) : -1;
      if (subgroupIndex >= 0 && subgroupIndex < mapping.suffixes.length) {targetSuffix = mapping.suffixes[subgroupIndex];}
    }
  }
  
  const allGroups = window.sessionStorageManager ? window.sessionStorageManager.getAvailableMenGroups() : [];
  if (allGroups.length === 0) return null;
  const isLandGroup = groupKey === 'LAND';
  const isLegalGroup = groupKey === 'CSPL';
  const isAssetGroup = groupKey === 'ASSET';
  const isContractGroup = groupKey === 'CTI';
  const isPageGroup = groupKey === 'PAGE';
  const availableGroups = allGroups.filter(group => {
    if (group.groupKey === 'OTHER') return false;
    if (isLandGroup) {
      return group.groupKey.startsWith('INFO');
    } else if (isLegalGroup) {
      return group.groupKey.startsWith('LEGAL');
    } else if (isAssetGroup){
      return group.groupKey.startsWith('ASSET');
    } else if (isContractGroup) {
      return group.groupKey.startsWith('CONTRACT');
    } else if (isPageGroup) {
      return group.groupKey.startsWith('HOME');
    } else {
      return group.groupKey.startsWith('MEN');
    }
  }).map(group => {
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
  
  if (availableGroups.length === 0) return null;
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
          ${availableGroups.map(group => `
            <div class="reuse-option" data-value="${group.fileName}|${group.menKey}" data-file-name="${group.fileName}" data-group-key="${group.menKey}">
              <span>${group.displayName}</span>
              <div class="reuse-option-actions">
                <button class="transfer-reuse-btn" data-file-name="${group.fileName}" data-group-key="${group.menKey}" title="Chuyển dữ liệu sang hồ sơ khác" onclick="event.stopPropagation();">
                  🔄
                </button>
                <button class="delete-reuse-btn" data-file-name="${group.fileName}" data-group-key="${group.menKey}" title="Xóa dữ liệu này" onclick="event.stopPropagation();">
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