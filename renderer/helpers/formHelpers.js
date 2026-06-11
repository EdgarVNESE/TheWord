function processGTField(data, key, value, suffix = '') {
  if (!value) return;
  const sexPh = suffix ? `Sex${suffix}` : 'Sex';
  const gtPh = suffix ? `gt${suffix}` : 'gt';
  const normalizedValue = value.toLowerCase().trim();
  if (normalizedValue === 'ông') {
    data[sexPh] = 'Nam';
    data[gtPh] = 'ông';
  } else if (normalizedValue === 'bà') {
    data[sexPh] = 'Nữ';
    data[gtPh] = 'bà';
  }
}

function attachClickHandler(element, handler) {
  if (!element) return;
  const oldHandler = element._clickHandler;
  if (oldHandler) {element.removeEventListener('click', oldHandler);}
  element._clickHandler = handler;
  element.addEventListener('click', handler);
}

async function confirmAction(message) {
  return new Promise((resolve) => {
    if (typeof showConfirm === 'function') {
      showConfirm( message, () => resolve(true), () => resolve(false));
    } else {
      resolve(confirm(message));
    }
  });
}

const SKIP_FIELD_TYPES = new Set(['htsd_custom', 'land_type_detail', 'land_type_size', 'land_type', 'land_price_ref', 'price_land']);
function shouldSkipField(fieldType) {return SKIP_FIELD_TYPES.has(fieldType);}
function clearFieldValue(field) {
  if (!field) return;
  const fieldType = field.getAttribute('data-type');
  if (shouldSkipField(fieldType)) return;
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
}

function clearSubgroupFields(subgroupId) {
  const subgroupContainer = document.querySelector(`.form-subgroup[data-subgroup-id="${subgroupId}"]`);
  if (!subgroupContainer) return;
  const fields = subgroupContainer.querySelectorAll('[data-ph]');
  fields.forEach(field => clearFieldValue(field));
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
  const personButtons = subgroupContainer.querySelectorAll('.person-buttons');
  personButtons.forEach(buttonContainer => {
    const buttons = buttonContainer.querySelectorAll('.person-btn');
    buttons.forEach(btn => btn.classList.remove('active'));
  });
  resetSubgroupInteractionState(subgroupContainer);
}

function resetSubgroupInteractionState(subgroupContainer) {
  if (!subgroupContainer) return;
  subgroupContainer.querySelectorAll('[data-manual-filled]').forEach(el => {
    el.removeAttribute('data-manual-filled');
  });
  subgroupContainer.querySelectorAll('.editable-select-input').forEach(el => {
    delete el._suppressNextDropdownOpen;
    const dropdown = el.closest('.editable-select-wrapper')?.querySelector('.editable-select-dropdown');
    if (dropdown) dropdown.style.display = 'none';
  });
}

function attachHandlers(elements, handlerFactory) {
  elements.forEach(element => {
    const handler = handlerFactory(element);
    attachClickHandler(element, handler);
  });
}

function getFieldValue(field) {
  if (!field) return '';
  if (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA') {
    return (field.value || '').trim();
  } else if (field.tagName === 'SELECT') {
    return field.value || '';
  }
  return '';
}

function setFieldValue(field, value) {
  if (!field) return;
  if (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA' || field.tagName === 'SELECT') {
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    if (field._flatpickr && value) {
      const dateMatch = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (dateMatch) {
        const [, day, month, year] = dateMatch;
        const date = new Date(year, parseInt(month) - 1, day);
        field._flatpickr.setDate(date, false);
      }
    }
  }
}

function refreshAllReuseDropdowns() {
  if (window.sessionStorageManager && window.sessionStorageManager.refreshCache) {
    window.sessionStorageManager.refreshCache();
  }
  
  if (window.ipcRenderer) {
    window.ipcRenderer.invoke('reload-session-data').then(() => {
      if (window.sessionStorageManager && window.sessionStorageManager.refreshCache) {
        window.sessionStorageManager.refreshCache();
      }
      updateDropdownsUI();
    }).catch(err => {
      console.error('Error reloading session data:', err);
      updateDropdownsUI();
    });
  } else {
    updateDropdownsUI();
  }
}

function buildReuseDropdownOptions(filteredGroups, config) {
  let optionsHtml = `
    <div class="reuse-option" data-value="">
      <span>-- Nhập mới --</span>
    </div>
  `;

  filteredGroups.forEach(group => {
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
    const actualFileName = group.fileName || '';
    const actualSourceGroupKey = group.sourceGroupKey || group.groupKey;
    optionsHtml += `
      <div class="reuse-option" data-value="${actualFileName}|${actualSourceGroupKey}" data-file-name="${actualFileName}" data-group-key="${actualSourceGroupKey}">
        <span>${finalDisplayName}</span>
        <div class="reuse-option-actions">
          <button class="edit-reuse-btn" data-file-name="${actualFileName}" data-group-key="${actualSourceGroupKey}" title="Chỉnh sửa dữ liệu này">✏️</button>
          <button class="transfer-reuse-btn" data-file-name="${actualFileName}" data-group-key="${actualSourceGroupKey}" title="Chuyển">🔄</button>
          <button class="delete-reuse-btn" data-file-name="${actualFileName}" data-group-key="${actualSourceGroupKey}" title="Xóa">🗑️</button>
        </div>
      </div>
    `;
  });
  return optionsHtml;
}

function invalidateReuseDropdownCache() {
  if (!window.stateManager) return;
  window.stateManager.clearDOMCache?.();
  window.stateManager.invalidateDOMCache?.();
}

function updateDropdownsUI() {
  invalidateReuseDropdownCache();
  const activeSection = document.querySelector('.form-section.active');
  if (!activeSection) return;
  const allDropdowns = activeSection.querySelectorAll('.reuse-dropdown-menu');
  allDropdowns.forEach(menu => {
    const targetGroup = menu.getAttribute('data-target-group');
    const targetSubgroup = menu.getAttribute('data-target-subgroup');
    if (targetGroup && targetSubgroup) {
      const availableGroups = window.sessionStorageManager ? window.sessionStorageManager.getAvailableMenGroups() : [];
      const renderParams = window.stateManager ? window.stateManager.getRenderParams() : null;
      const config = renderParams ? renderParams.config : null;
      if (!config) return;
      let filteredGroups = [];
      if (targetSubgroup.startsWith('MEN')) {
        filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('MEN'));
      } else if (targetSubgroup.startsWith('INFO')) {
        filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('INFO'));
      } else if (targetSubgroup.startsWith('CONTRACT')) {
        filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('CONTRACT'));
      } else if (targetSubgroup.startsWith('ASSET')) {
        filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('ASSET'));
      } else if (targetSubgroup.startsWith('HOME')) {
        filteredGroups = availableGroups.filter(g => g.groupKey.startsWith('HOME'));
      }
      menu.innerHTML = buildReuseDropdownOptions(filteredGroups, config);
    }
  });
  if (window.setupReuseDataListeners) {window.setupReuseDataListeners();}
}

function refreshDropdownsAfterReuseMutation() {
  if (window.FormHelpers?.refreshAllReuseDropdowns) {
    window.FormHelpers.refreshAllReuseDropdowns();
  } else {
    updateDropdownsUI();
  }
}

if (typeof window !== 'undefined') {
  window.FormHelpers = {processGTField, attachClickHandler, confirmAction, shouldSkipField,
    clearFieldValue, clearSubgroupFields, resetSubgroupInteractionState, attachHandlers, getFieldValue, setFieldValue,
    refreshAllReuseDropdowns, refreshDropdownsAfterReuseMutation, invalidateReuseDropdownCache, SKIP_FIELD_TYPES
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    processGTField, attachClickHandler, confirmAction, shouldSkipField, clearFieldValue,
    clearSubgroupFields, resetSubgroupInteractionState, attachHandlers, getFieldValue, setFieldValue, refreshAllReuseDropdowns, refreshDropdownsAfterReuseMutation, invalidateReuseDropdownCache, SKIP_FIELD_TYPES
  };
}
