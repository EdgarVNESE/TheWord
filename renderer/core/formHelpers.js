const LAND_TYPE_ORDER = [
  'ODT', 'ONT', 'CLN', 'CHN', 'NTS', 'LUA', 'LUC', 'LUK', 'RSX',
  'LNP', 'RDD', 'RPH', 'RSN', 'CNT', 'LMU', 'NKH', 'HNK',
  'OTC', 'TSC', 'CQA', 'CQP', 'CAN', 'DSN', 'DVH', 'DXH', 'DYT',
  'DGD', 'DTT', 'DKH', 'DMT', 'DKT', 'DNG', 'DSK', 'CSK', 'SCC',
  'SKK', 'SKN', 'SCT', 'TMD', 'SKC', 'SKS', 'CCC', 'DGT', 'DTL',
  'DCT', 'DPC', 'DDD', 'DRA', 'DNL', 'DBV', 'DCH', 'DKV', 'TON',
  'TIN', 'NTD', 'TVC', 'MNC', 'SON', 'PNK', 'CSD', 'CGT', 'BCS',
  'DCS', 'NCS', 'MCS', 'NHK'
];

function sortLandTypeKeys(keys) {
  return keys.sort((a, b) => {
    const indexA = LAND_TYPE_ORDER.indexOf(a);
    const indexB = LAND_TYPE_ORDER.indexOf(b);
    if (indexA !== -1 && indexB !== -1) {return indexA - indexB;}
    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;
    return a.localeCompare(b);
  });
}

const extractSuffix = (ph, pattern) => ph?.match(pattern)?.[2] || ph?.match(pattern)?.[1] || '';
const preciseCalc = {
  multiplier: 10000,
  add: (a, b) => (Math.round(a * preciseCalc.multiplier) + Math.round(b * preciseCalc.multiplier)) / preciseCalc.multiplier,
  subtract: (a, b) => (Math.round(a * preciseCalc.multiplier) - Math.round(b * preciseCalc.multiplier)) / preciseCalc.multiplier,
  multiply: (a, b) => (Math.round(a * preciseCalc.multiplier) * Math.round(b * preciseCalc.multiplier)) / (preciseCalc.multiplier * preciseCalc.multiplier),
  divide: (a, b) => b === 0 ? 0 : (Math.round(a * preciseCalc.multiplier) / Math.round(b * preciseCalc.multiplier)),
  sum: (numbers) => numbers.reduce((acc, n) => preciseCalc.add(acc, n), 0)
};

function cleanDecimalValue(value) {
  if (!value) return '';
  let cleaned = value.replace(/[^\d.,]/g, '').replace(/,/g, '.');
  const parts = cleaned.split('.');
  return parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : cleaned;
}

function cleanNumberValue(value) {
  if (!value) return '';
  let cleaned = value.replace(/[^\d.,]/g, '');
  const hasComma = cleaned.includes(','), hasDot = cleaned.includes('.');
  if (hasComma && hasDot) cleaned = cleaned.indexOf(',') < cleaned.indexOf('.') ? cleaned.replace(/,/g, '') : cleaned.replace(/\./g, '');
  const parts = cleaned.split(/[.,]/);
  if (parts.length > 2) {
    const sep = hasComma && !hasDot ? ',' : hasDot && !hasComma ? '.' : cleaned.indexOf(',') < cleaned.indexOf('.') ? '.' : ',';
    cleaned = parts[0] + sep + parts.slice(1).join('');
  }
  return cleaned;
}

function setupDecimalInputHandlers(el, onBlurCallback) {
  el.addEventListener("input", (e) => e.target.value = cleanDecimalValue(e.target.value));
  el.addEventListener("focus", (e) => e.target.value = cleanDecimalValue(e.target.value));
  el.addEventListener("blur", (e) => {
    let val = cleanDecimalValue(e.target.value);
    if (!val || val === '.') { e.target.value = ''; onBlurCallback?.(''); return; }
    if (val.endsWith('.')) val = val.slice(0, -1);
    e.target.value = val;
    onBlurCallback?.(val);
  });
}

function setupNumberOnlyInput(el) {
  el.addEventListener("input", (e) => e.target.value = cleanNumberValue(e.target.value));
  el.addEventListener("blur", (e) => {
    let val = cleanNumberValue(e.target.value);
    if (!val || val === '.' || val === ',') { e.target.value = ''; return; }
    e.target.value = val.replace(/[.,]$/, '');
  });
}

function setupNumericInput(el, maxLength) {
  el.addEventListener("input", (e) => {
    const v = window.REGEX_HELPERS.removeNonDigits(e.target.value).slice(0, maxLength);
    if (e.target.value !== v) {
      const pos = Math.max(0, e.target.selectionStart - (e.target.value.length - v.length));
      e.target.value = v;
      e.target.selectionStart = e.target.selectionEnd = pos;
    }
  });
  el.addEventListener("paste", (e) => {
    e.preventDefault();
    document.execCommand("insertText", false, window.REGEX_HELPERS.removeNonDigits((e.clipboardData || window.clipboardData).getData("text")).slice(0, maxLength));
  });
}

const setInputValidation = (el, isValid, msg) => {
  el.style.borderColor = isValid ? '' : '#dc3545';
  el.style.borderWidth = isValid ? '' : '2px';
  el.title = isValid ? '' : msg;
};
const setInputWarning = (el, msg) => { el.style.borderColor = '#ffa500'; el.title = msg; };
const clearInputStyle = (el) => { el.style.borderColor = ''; el.title = ''; };
const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

function setupCCCDInput(el) {
  const clean = (v) => window.REGEX_HELPERS.removeNonDigits(v).slice(0, 12);
  el.addEventListener("input", (e) => {
    const val = clean(e.target.value);
    e.target.value = val;
    val.length > 0 && !window.REGEX.CCCD_PATTERN.test(val) ? setInputWarning(e.target, 'CCCD phải là 9 hoặc 12 số') : clearInputStyle(e.target);
  });
  el.addEventListener("focus", (e) => e.target.value = clean(e.target.value));
  el.addEventListener("blur", (e) => {
    const val = clean(e.target.value);
    if (!val) return;
    if (!window.REGEX.CCCD_PATTERN.test(val)) { setInputValidation(e.target, false, 'CCCD phải là 9 hoặc 12 số'); return; }
    e.target.value = window.formatCCCD?.(val) || val;
    clearInputStyle(e.target);
  });
  el.addEventListener("paste", (e) => {
    e.preventDefault();
    document.execCommand("insertText", false, clean((e.clipboardData || window.clipboardData).getData("text")));
  });
}

function setupCMNDInput(el) {
  const clean = (v) => window.REGEX_HELPERS.removeNonDigits(v).slice(0, 12);
  el.addEventListener("input", (e) => {
    const val = clean(e.target.value);
    e.target.value = val;
    val.length > 0 && !window.REGEX.CMND_PATTERN.test(val) ? setInputWarning(e.target, 'CMND phải là 9 hoặc 12 số') : clearInputStyle(e.target);
  });
  el.addEventListener("focus", (e) => e.target.value = clean(e.target.value));
  el.addEventListener("blur", (e) => {
    const val = clean(e.target.value);
    if (!val) return;
    if (!window.REGEX.CMND_PATTERN.test(val)) { setInputValidation(e.target, false, 'CMND phải là 9 hoặc 12 số'); return; }
    e.target.value = window.formatCMND?.(val) || val;
    clearInputStyle(e.target);
  });
  el.addEventListener("paste", (e) => {
    e.preventDefault();
    document.execCommand("insertText", false, clean((e.clipboardData || window.clipboardData).getData("text")));
  });
}

function setupPhoneInput(el) {
  const clean = (v) => window.REGEX_HELPERS.removeNonDigits(v).slice(0, 10);
  el.addEventListener("input", (e) => e.target.value = clean(e.target.value));
  el.addEventListener("focus", (e) => e.target.value = clean(e.target.value));
  el.addEventListener("blur", (e) => {
    const val = clean(e.target.value);
    if (val) e.target.value = window.REGEX.PHONE_PATTERN.test(val) && window.formatPhoneNumber ? window.formatPhoneNumber(val) || val : val;
  });
  el.addEventListener("paste", (e) => {
    e.preventDefault();
    document.execCommand("insertText", false, clean((e.clipboardData || window.clipboardData).getData("text")));
  });
}

function setupMSTInput(el) {
  const clean = (v) => window.REGEX_HELPERS.removeNonDigits(v).slice(0, 13);
  el.addEventListener("input", (e) => {
    const val = clean(e.target.value);
    e.target.value = val;
    val.length > 0 && !window.REGEX.MST_PATTERN.test(val) ? setInputWarning(e.target, 'MST phải là 10, 12 hoặc 13 số') : clearInputStyle(e.target);
  });
  el.addEventListener("focus", (e) => e.target.value = clean(e.target.value));
  el.addEventListener("blur", (e) => {
    const val = clean(e.target.value);
    if (!val) return;
    if (!window.REGEX.MST_PATTERN.test(val)) { setInputValidation(e.target, false, 'MST phải là 10, 12 hoặc 13 số'); return; }
    e.target.value = window.formatMST?.(val) || val;
    clearInputStyle(e.target);
  });
  el.addEventListener("paste", (e) => {
    e.preventDefault();
    document.execCommand("insertText", false, clean((e.clipboardData || window.clipboardData).getData("text")));
  });
}

function setupEmailInput(el) {
  el.addEventListener("blur", (e) => {
    const email = e.target.value.trim();
    if (email && !isValidEmail(email)) {
      e.target.style.borderColor = "#ffa500";
      setTimeout(() => e.target.style.borderColor = "", 2000);
    }
  });
}

const setupUppercaseInput = (el, updateCallback) => {
  el.addEventListener("input", (e) => {
    const start = e.target.selectionStart, end = e.target.selectionEnd, upper = e.target.value.toUpperCase();
    if (e.target.value !== upper) {
      e.target.value = upper;
      try { e.target.selectionStart = start; e.target.selectionEnd = end; } catch {}
    }
    updateCallback?.(upper);
  });
};

function setupNameInput(el) {
  const ph = el.getAttribute('data-ph');
  const nameMatch = ph?.match(/^Name(\d+)$/);
  const updateNameT = nameMatch ? (val) => {
    const field = document.querySelector(`[data-ph="NameT${nameMatch[1]}"]`);
    if (field) field.value = val && window.toTitleCase ? window.toTitleCase(val) : '';
  } : null;
  setupUppercaseInput(el, updateNameT ? (v) => updateNameT(v.trim()) : null);
  if (updateNameT) el.addEventListener('blur', (e) => updateNameT(e.target.value.trim()));
}

function setupDiaChiInput(el) {}

function setupEditableSelectInput(textarea) {
  const wrapper = textarea.closest('.editable-select-wrapper');
  if (!wrapper) return;
  const dropdown = wrapper.querySelector('.editable-select-dropdown');
  if (!dropdown) return;
  const fieldName = textarea.getAttribute('data-field-name') || textarea.getAttribute('data-ph');
  if (!fieldName) return;
  if (textarea._editableSelectCleanup) { textarea._editableSelectCleanup();}

  const cleanupBag = createCleanupBag();
  const getCurrentOptions = () => JSON.parse(textarea.getAttribute('data-options') || '[]');
  const updateBaseConfigOptions = async (newOptions) => {
    try {
      if (!window.ipcRenderer) return false;
      const baseFieldName = fieldName.replace(/\d+$/, '');
      await window.ipcRenderer.invoke('update-field-options', { fieldName: baseFieldName, newOptions });
      textarea.setAttribute('data-options', JSON.stringify(newOptions));
      return true;
    } catch (error) {
      console.error('Failed to update options:', error);
      return false;
    }
  };

  let options = getCurrentOptions();
  let selectedIndex = -1;
  let searchDebounce = null;
  const isDarkTheme = () => document.documentElement.classList.contains('dark-mode') || document.body.classList.contains('dark-mode');
  const hideDropdown = (suppressReopen = false) => {
    dropdown.style.display = 'none';
    selectedIndex = -1;
    if (suppressReopen) textarea._suppressNextDropdownOpen = true;
  };

  const updateSelection = (items) => {
    const dark = isDarkTheme();
    const selectedBg = dark ? '#1d4ed8' : '#dbeafe';
    const selectedColor = dark ? '#ffffff' : '#0f172a';
    const selectedBorder = dark ? '#1e40af' : '#60a5fa';
    const selectedShadow = dark ? 'inset 0 0 0 1px rgba(255,255,255,0.12)' : 'inset 0 0 0 1px rgba(15,23,42,0.08)';

    items.forEach((item, index) => {
      const isSelected = index === selectedIndex;
      item.classList.toggle('selected', isSelected);
      if (isSelected) {
        item.style.backgroundColor = selectedBg;
        item.style.color = selectedColor;
        item.style.border = `1px solid ${selectedBorder}`;
        item.style.boxShadow = selectedShadow;
        item.style.textShadow = dark ? '0 1px 1px rgba(0,0,0,0.35)' : 'none';
      } else {
        item.style.textShadow = '';
        item.style.backgroundColor = '';
        item.style.color = '';
        item.style.border = '';
        item.style.boxShadow = '';
      }
    });
    const selected = items[selectedIndex];
    if (selected) selected.scrollIntoView({ block: 'nearest' });
  };

  const deleteOption = async (optionValue) => {
    const confirmed = await window.notificationManager.confirm(`Bạn có chắc muốn xóa "${optionValue}"?`);
    if (!confirmed) return false;
    const newOptions = options.filter(opt => opt !== optionValue);
    const success = await updateBaseConfigOptions(newOptions);
    if (success) {
      options = newOptions;
      window.notificationManager.success('Đã xóa tùy chọn');
      if (window.FormHelpers?.refreshAllReuseDropdowns) {
        window.FormHelpers.refreshAllReuseDropdowns();
      }
      return true;
    }
    return false;
  };

  const onDropdownClick = async (e) => {
    const item = e.target.closest('.dropdown-item');
    const deleteBtn = e.target.closest('.delete-option-btn');
    if (item) {
      textarea.value = item.getAttribute('data-value');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.dispatchEvent(new Event('change', { bubbles: true }));
      hideDropdown();
      return;
    }
    if (deleteBtn) {
      e.stopPropagation();
      const optionValue = deleteBtn.getAttribute('data-value');
      const success = await deleteOption(optionValue);
      if (success) showDropdown();
    }
  };

  const showDropdown = () => {
    const searchText = textarea.value.toLowerCase();
    const filteredOptions = options.filter(opt => opt.toLowerCase().includes(searchText));
    if (filteredOptions.length === 0) return hideDropdown();
    dropdown.innerHTML = filteredOptions.map((opt, index) => `
      <div class="dropdown-item-wrapper" style="display: flex; align-items: center; justify-content: space-between;">
        <div class="dropdown-item" data-value="${opt}" data-index="${index}" style="flex: 1;">${opt}</div>
        <button class="delete-option-btn" data-value="${opt}" style="margin-left: 8px; padding: 2px 8px; background: #dc3545; color: white; border: none; border-radius: 3px; cursor: pointer; font-size: 12px;" title="Xóa">×</button>
      </div>
    `).join('');
    dropdown.style.display = 'block';
    selectedIndex = -1;
    dropdown.addEventListener('click', onDropdownClick);
  };

  const showContextMenuDropdown = (e) => {
    e.preventDefault();
    const currentValue = textarea.value.trim();
    if (!currentValue) {
      showDropdown();
      return;
    }
    
    const allOptions = [...options];
    dropdown.innerHTML = allOptions.map((opt, index) => `
      <div class="dropdown-item-wrapper" style="display: flex; align-items: center; justify-content: space-between;">
        <div class="dropdown-item append-mode" data-value="${opt}" data-index="${index}" style="flex: 1;">${opt}</div>
      </div>
    `).join('');
    
    dropdown.style.display = 'block';
    selectedIndex = -1;
    const onAppendClick = (e) => {
      const item = e.target.closest('.dropdown-item.append-mode');
      if (item) {
        const newValue = item.getAttribute('data-value');
        const currentValues = textarea.value.split(',').map(v => v.trim()).filter(Boolean);
        if (!currentValues.includes(newValue)) {
          textarea.value = [...currentValues, newValue].join(', ');
          textarea.dispatchEvent(new Event('input', { bubbles: true }));
          textarea.dispatchEvent(new Event('change', { bubbles: true }));
        }
        
        hideDropdown();
        dropdown.removeEventListener('click', onAppendClick);
      }
    };
    
    dropdown.removeEventListener('click', onDropdownClick);
    dropdown.addEventListener('click', onAppendClick);
    const originalHideDropdown = hideDropdown;
    hideDropdown = (suppressReopen = false) => {
      dropdown.removeEventListener('click', onAppendClick);
      originalHideDropdown(suppressReopen);
      hideDropdown = originalHideDropdown;
    };
  };

  const onFocus = () => {
    if (textarea._suppressNextDropdownOpen) {
      textarea._suppressNextDropdownOpen = false;
      return;
    }
    if (textarea.dataset.fillingData === 'true') {
      return;
    }
    showDropdown();
  };
  const onInput = () => {
    if (textarea._suppressNextDropdownOpen) return;
    if (textarea.dataset.fillingData === 'true') {
      return;
    }
    showDropdown();
  };
  const onBlur = () => { textarea._suppressNextDropdownOpen = true;};

  const onKeydown = async (e) => {
    const items = dropdown.querySelectorAll('.dropdown-item:not(.delete-btn)');
    const isDropdownVisible = dropdown.style.display === 'block';
    
    if (e.ctrlKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      e.stopPropagation();
      const value = textarea.value.trim();
      if (value && !options.includes(value)) {
        const newOptions = [...options, value];
        const success = await updateBaseConfigOptions(newOptions);
        if (success) {
          options = newOptions;
          window.notificationManager?.success('Đã thêm tùy chọn mới');
          const baseFieldName = fieldName.replace(/\d+$/, '');
          document.querySelectorAll('textarea.editable-select-textarea').forEach(otherTextarea => {
            const otherFieldName = otherTextarea.getAttribute('data-field-name');
            if (otherFieldName && otherFieldName.replace(/\d+$/, '') === baseFieldName) {
              otherTextarea.setAttribute('data-options', JSON.stringify(newOptions));
            }
          });
          showDropdown();
        } else {
          window.notificationManager?.error('Không thể thêm tùy chọn');
        }
      } else if (value && options.includes(value)) {
        window.notificationManager?.info('Tùy chọn này đã tồn tại');
      } else {
        window.notificationManager?.warning('Vui lòng nhập giá trị');
      }
      return;
    }
    
    if (e.key === 'Tab') {
      e.preventDefault();
      hideDropdown(true);
      setTimeout(() => {
        const focusableInputs = Array.from(document.querySelectorAll('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])'))
          .filter(el => el.offsetParent !== null || el.getClientRects().length > 0);
        const currentIndex = focusableInputs.indexOf(textarea);
        const nextInput = focusableInputs[currentIndex + 1];
        nextInput?.focus();
      }, 0);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (isDropdownVisible && items.length > 0) {
        selectedIndex = Math.min(selectedIndex + 1, items.length - 1);
        updateSelection(items);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (isDropdownVisible && items.length > 0) {
        selectedIndex = Math.max(selectedIndex - 1, -1);
        updateSelection(items);
      }
    } else if (e.key === 'Enter' && selectedIndex >= 0) {
      e.preventDefault();
      items[selectedIndex]?.click();
    } else if (e.key === 'Escape') {
      hideDropdown();
    }
  };

  const handleDocumentClick = (e) => { if (!wrapper.contains(e.target)) hideDropdown();};
  textarea.addEventListener('focus', onFocus);
  textarea.addEventListener('input', onInput);
  textarea.addEventListener('blur', onBlur);
  textarea.addEventListener('keydown', onKeydown);
  textarea.addEventListener('contextmenu', showContextMenuDropdown);
  document.addEventListener('click', handleDocumentClick);
  textarea._editableSelectCleanup = () => {
    clearTimeout(searchDebounce);
    dropdown.removeEventListener('click', onDropdownClick);
    textarea.removeEventListener('focus', onFocus);
    textarea.removeEventListener('input', onInput);
    textarea.removeEventListener('blur', onBlur);
    textarea.removeEventListener('keydown', onKeydown);
    textarea.removeEventListener('contextmenu', showContextMenuDropdown);
    document.removeEventListener('click', handleDocumentClick);
    textarea._editableSelectCleanup = null;
  };

  cleanupBag.add(() => textarea._editableSelectCleanup?.());
}

function setupCustomSelectInput(input) {
  const wrapper = input.closest('.custom-select-wrapper');
  if (!wrapper) return;
  const dropdown = wrapper.querySelector('.custom-select-dropdown');
  if (!dropdown) return;
  const options = JSON.parse(input.getAttribute('data-options') || '[]');
  let selectedIndex = -1;
  let isOpen = false;

  if (input._customSelectCleanup) { input._customSelectCleanup();}
  const isDarkTheme = () => document.documentElement.classList.contains('dark-mode') || document.body.classList.contains('dark-mode');
  const hideDropdown = () => {
    dropdown.style.display = 'none';
    wrapper.classList.remove('open');
    isOpen = false;
    selectedIndex = -1;
  };

  const updateSelection = (items) => {
    const dark = isDarkTheme();
    const selectedBg = dark ? '#1d4ed8' : '#dbeafe';
    const selectedColor = dark ? '#ffffff' : '#0f172a';
    const selectedBorder = dark ? '#1e40af' : '#60a5fa';
    const selectedShadow = dark ? 'inset 0 0 0 1px rgba(255,255,255,0.12)' : 'inset 0 0 0 1px rgba(15,23,42,0.08)';

    items.forEach((item, index) => {
      const isSelected = index === selectedIndex;
      item.classList.toggle('active', isSelected);
      if (isSelected) {
        item.style.backgroundColor = selectedBg;
        item.style.color = selectedColor;
        item.style.border = `1px solid ${selectedBorder}`;
        item.style.boxShadow = selectedShadow;
        item.style.textShadow = dark ? '0 1px 1px rgba(0,0,0,0.35)' : 'none';
      } else {
        item.style.textShadow = '';
        item.style.backgroundColor = '';
        item.style.color = '';
        item.style.border = '';
        item.style.boxShadow = '';
      }
    });
    const selected = items[selectedIndex];
    if (selected) selected.scrollIntoView({ block: 'nearest' });
  };

  const onDropdownClick = (e) => {
    const option = e.target.closest('.select-option');
    if (!option) return;
    const value = option.getAttribute('data-value');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    hideDropdown();
  };

  const showDropdown = () => {
    const currentValue = input.value;
    dropdown.innerHTML = options.map((opt, index) => {
      const isSelected = opt === currentValue;
      return `
        <div class="select-option ${isSelected ? 'selected' : ''}" data-value="${opt}" data-index="${index}">
          ${opt}
        </div>
      `;
    }).join('');
    dropdown.style.display = 'block';
    wrapper.classList.add('open');
    isOpen = true;
    selectedIndex = Math.max(0, options.findIndex(opt => opt === currentValue));
    const items = dropdown.querySelectorAll('.select-option');
    if (items[selectedIndex]) items[selectedIndex].scrollIntoView({ block: 'nearest' });
    dropdown.addEventListener('click', onDropdownClick);
  };

  const onClick = (e) => {
    e.stopPropagation();
    isOpen ? hideDropdown() : showDropdown();
  };

  const onKeydown = (e) => {
    if (!isOpen && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      showDropdown();
      return;
    }
    const items = dropdown.querySelectorAll('.select-option');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIndex = Math.min(selectedIndex + 1, items.length - 1);
      updateSelection(items);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIndex = Math.max(selectedIndex - 1, 0);
      updateSelection(items);
    } else if (e.key === 'Enter' && selectedIndex >= 0) {
      e.preventDefault();
      items[selectedIndex]?.click();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      hideDropdown();
    }
  };

  const handleDocumentClick = (e) => { if (!wrapper.contains(e.target)) hideDropdown();};
  input.addEventListener('click', onClick);
  input.addEventListener('keydown', onKeydown);
  document.addEventListener('click', handleDocumentClick);
  input._customSelectCleanup = () => {
    dropdown.removeEventListener('click', onDropdownClick);
    input.removeEventListener('click', onClick);
    input.removeEventListener('keydown', onKeydown);
    document.removeEventListener('click', handleDocumentClick);
    input._customSelectCleanup = null;
  };
}

const getOrCreateHiddenField = (key) => {
  let field = document.querySelector(`[data-ph="${key}"]`);
  if (!field) {
    field = document.createElement('input');
    field.type = 'hidden';
    field.setAttribute('data-ph', key);
    field.className = 'input-field';
    document.body.appendChild(field);
  }
  return field;
};

function setupCurrencyLikeInput(el, textKey) {
  el.addEventListener("input", (e) => e.target.value = window.REGEX_HELPERS.removeNonDigits(e.target.value));
  el.addEventListener("focus", (e) => e.target.value = window.REGEX_HELPERS.removeNonDigits(e.target.value));
  el.addEventListener("blur", (e) => {
    const val = window.REGEX_HELPERS.removeNonDigits(e.target.value);
    const textField = document.querySelector(`[data-ph="${textKey}"]`);
    if (!val) { if (textField) textField.value = ""; return; }
    e.target.value = window.formatWithCommas?.(val) || val;
    if (window.numberToVietnameseWords && textField) {
      const text = window.numberToVietnameseWords(val);
      if (text) textField.value = text;
    }
  });
}

function setupCurrencyInput(el) {
  const ph = el.getAttribute('data-ph');
  const textKey = `${ph}TXT`;
  getOrCreateHiddenField(textKey);
  setupCurrencyLikeInput(el, textKey);
  const phMapping = window.stateManager?.getRenderDataStructures()?.phMapping || {};
  const fieldDef = phMapping[ph];
  if (fieldDef?.aliases) {
    const suffix = ph.match(/^([A-Za-z_]+?)(\d*)$/)?.[2] || '';
    const aliasTextKey = `${fieldDef.aliases}${suffix}TXT`;
    const aliasTextField = getOrCreateHiddenField(aliasTextKey);
    const textField = document.querySelector(`[data-ph="${textKey}"]`);
    el.addEventListener('blur', () => { if (textField && aliasTextField) aliasTextField.value = textField.value; });
  }
}

function setupMoneyInput(el) {
  const suffix = el.getAttribute('data-ph')?.match(/^Money(\d*)$/)?.[1] || '';
  setupCurrencyLikeInput(el, suffix ? `MoneyText${suffix}` : 'MoneyText');
}

function setupCompassInput(el) {
  const ph = el.getAttribute('data-ph');
  const textKey = `${ph}TXT`;
  const textField = getOrCreateHiddenField(textKey);
  setupDecimalInputHandlers(el, (value) => {
    textField.value = value && window.numberToAreaWords ? window.numberToAreaWords(value) || '' : '';
    const phMapping = window.stateManager?.getRenderDataStructures()?.phMapping || {};
    const fieldDef = phMapping[ph];
    if (fieldDef?.aliases) {
      const suffix = ph.match(/^([A-Za-z_]+?)(\d*)$/)?.[2] || '';
      const aliasTextField = getOrCreateHiddenField(`${fieldDef.aliases}${suffix}TXT`);
      aliasTextField.value = textField.value;
    }
  });
}

function setupSFieldInput(el) {
  const suffix = el.getAttribute('data-ph')?.match(/^S(\d*)$/)?.[1] || '';
  const sTextKey = suffix ? `S_Text${suffix}` : 'S_Text';
  setupDecimalInputHandlers(el, (val) => {
    const field = document.querySelector(`[data-ph="${sTextKey}"]`);
    if (!field) return;
    const numericValue = Number(String(val || '').replace(/,/g, ''));
    field.value = Number.isFinite(numericValue) && numericValue > 0 ? window.numberToAreaWords?.(val) || "" : "";
  });
}

function createDropdownNavigator(dropdown, onSelect) {
  let selectedIndex = -1;
  const updateSelection = (items, index) => {
    items.forEach((item, i) => {
      if (i === index) {
        item.classList.add('selected');
        item.scrollIntoView({ block: 'nearest' });
      } else {
        item.classList.remove('selected');
      }
    });
  };
  const handleKeydown = (e, nextFocusElement) => {
    const items = dropdown.querySelectorAll('.suggestion-item');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length > 0) {
        selectedIndex = (selectedIndex + 1) % items.length;
        updateSelection(items, selectedIndex);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length > 0) {
        selectedIndex = selectedIndex <= 0 ? items.length - 1 : selectedIndex - 1;
        updateSelection(items, selectedIndex);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && items[selectedIndex]) {
        items[selectedIndex].click();
      } else if (items.length === 1 && onSelect) {
        onSelect(items[0], nextFocusElement);
      }
    } else if (e.key === 'Escape') {
      dropdown.style.display = 'none';
      selectedIndex = -1;
    } else if (e.key === 'Tab') {
      if (items.length === 1 && onSelect) {
        e.preventDefault();
        onSelect(items[0], nextFocusElement);
      }
      dropdown.style.display = 'none';
    }
  };
  const reset = () => {selectedIndex = -1;};
  const hide = () => {dropdown.style.display = 'none'; selectedIndex = -1;};
  return { handleKeydown, reset, hide, updateSelection };
}

function setupLandTypeInput(el, id) {
  if (el.dataset.landTypeSetup === 'true') return;
  const dropdown = document.getElementById(`${id}_dropdown`);
  if (!dropdown) {
    requestAnimationFrame(() => {
      setTimeout(() => {
        const retryDropdown = document.getElementById(`${id}_dropdown`);
        if (retryDropdown && !el.dataset.landTypeSetup) {setupLandTypeInput(el, id);}
      }, 50);
    });
    return;
  }
  el.dataset.landTypeSetup = 'true';
  const landKeys = window.landTypeMap ? sortLandTypeKeys(Object.keys(window.landTypeMap)) : [];
  const getSelectedCodes = (value) => value.split("+").map(s => s.trim().toUpperCase()).filter(Boolean);
  const getCurrentQuery = (value, cursorPos) => {
    const beforeCursor = value.slice(0, cursorPos);
    return (beforeCursor.split("+").pop() || "").toUpperCase();
  };
  const navigator = createDropdownNavigator(dropdown);
  const updateDropdown = (query) => {
    if (!dropdown || !el) return;
    navigator.reset();
    const selected = getSelectedCodes(el.value);
    const filtered = landKeys.filter(key => !selected.includes(key) && (!query || key.toUpperCase().includes(query)));
    dropdown.innerHTML = filtered.map(key => {
      const desc = window.landTypeMap?.[key] || key;
      return `<div class="suggestion-item" data-key="${key}">${key}: ${desc}</div>`;
    }).join("");
    dropdown.style.display = filtered.length ? "block" : "none";
  };
  el.addEventListener("input", (e) => {
    const query = getCurrentQuery(e.target.value, e.target.selectionStart);
    updateDropdown(query);
  });
  el.addEventListener("focus", (e) => {
    const query = getCurrentQuery(e.target.value, e.target.selectionStart);
    updateDropdown(query);
  });
  el.addEventListener("keydown", (e) => {
    if (e.key === "+" && !el.value.endsWith("+")) {
      e.preventDefault();
      const cursorPos = e.target.selectionStart;
      const newValue = el.value.slice(0, cursorPos) + "+" + el.value.slice(cursorPos);
      el.value = newValue;
      e.target.selectionStart = e.target.selectionEnd = cursorPos + 1;
      updateDropdown("");
    } else {
      navigator.handleKeydown(e);
    }
  });
  dropdown.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.target.classList.contains("suggestion-item")) {
      const key = e.target.dataset.key;
      const currentValue = el.value.trim();
      const lastPlusIndex = currentValue.lastIndexOf('+');
      el.value = !currentValue ? key : lastPlusIndex >= 0 ? currentValue.substring(0, lastPlusIndex + 1) + key : key;
      dropdown.style.display = "none";
    }
  });
  const handleClickOutside = (e) => {if (!el?.contains(e.target) && !dropdown?.contains(e.target)) {dropdown.style.display = "none";}};
  document.addEventListener("click", handleClickOutside);
  if (!el._cleanupFunctions) el._cleanupFunctions = [];
  el._cleanupFunctions.push(() => document.removeEventListener("click", handleClickOutside));
}

function setupHTSDInput(fieldWrapper, inputId) {
  if (fieldWrapper.dataset.htsdSetup === 'true') return;
  fieldWrapper.dataset.htsdSetup = 'true';
  const hiddenInput = fieldWrapper.querySelector('input[type="hidden"]');
  const loai1Toggle = fieldWrapper.querySelector('.htsd-toggle-loai1');
  const loai2Toggle = fieldWrapper.querySelector('.htsd-toggle-loai2');
  const loai1Content = fieldWrapper.querySelector('.htsd-loai1-content');
  const loai2Content = fieldWrapper.querySelector('.htsd-loai2-content');
  const selectInput = fieldWrapper.querySelector('.htsd-select');
  const commonInput = fieldWrapper.querySelector('input[data-htsd-type="common"]');
  const privateInput = fieldWrapper.querySelector('input[data-htsd-type="private"]');
  if (!hiddenInput || !loai1Toggle || !loai2Toggle || !loai1Content || !loai2Content || !selectInput || !commonInput || !privateInput) {return;}
  if (selectInput && selectInput.classList.contains('editable-select-input')) {window.setupEditableSelectInput(selectInput);}
  const updateHiddenValue = () => {
    const loai1Value = selectInput.value.trim();
    const parts = [loai1Value, commonInput.value, privateInput.value].filter(Boolean);
    hiddenInput.value = parts.join('|');
    hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
    hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const toggleContent = (toggle, content, otherToggle, otherContent) => {
    const wasActive = toggle.classList.contains('active');
    if (!wasActive) {
      toggle.classList.add('active');
      content.classList.remove('hidden');
      otherToggle.classList.remove('active');
      otherContent.classList.add('hidden');
    } else {
      toggle.classList.remove('active');
      content.classList.add('hidden');
    }
    updateHiddenValue();
  };
  loai1Toggle.addEventListener('click', () => toggleContent(loai1Toggle, loai1Content, loai2Toggle, loai2Content));
  loai2Toggle.addEventListener('click', () => toggleContent(loai2Toggle, loai2Content, loai1Toggle, loai1Content));
  selectInput.addEventListener('input', updateHiddenValue);
  selectInput.addEventListener('change', updateHiddenValue);
  commonInput.addEventListener('input', updateHiddenValue);
  privateInput.addEventListener('input', updateHiddenValue);
}

function invalidateGenericFormCaches() {
  if (window.stateManager?.invalidateDOMCache) { window.stateManager.invalidateDOMCache(); }
  if (window.stateManager?.clearDOMCache) { window.stateManager.clearDOMCache(); }
}

async function rerenderAllOpenFormSections() {
  invalidateGenericFormCaches();
  if (window.mainAppInstance?.selectedFile && typeof window.mainAppInstance.loadFormForFile === 'function') {
    await window.mainAppInstance.loadFormForFile(window.mainAppInstance.selectedFile);
    return true;
  }
  if (window.FormHelpers?.refreshAllReuseDropdowns) {
    window.FormHelpers.refreshAllReuseDropdowns();
  }
  return false;
}

if (typeof window !== 'undefined') {
  window.invalidateGenericFormCaches = invalidateGenericFormCaches;
  window.rerenderAllOpenFormSections = rerenderAllOpenFormSections;
}

function fillHTSDField(groupData, targetSuffix) {
  const htsdFields = Object.keys(groupData).filter(key => key.match(/^HTSD_dat[A-Z]*\d*$/));
  const isNumericToken = (token) => {
    const normalized = String(token || '').trim();
    return normalized !== '' && Number.isFinite(Number(normalized));
  };
  htsdFields.forEach(sourceFieldName => {
    let htsdData = groupData[sourceFieldName];
    if (!htsdData) return;
    let value, printMode;
    if (typeof htsdData === 'object' && htsdData !== null) {
      value = htsdData.value;
      if (typeof value === 'object' && value !== null) {
        value = value.value || '';
      }
      printMode = htsdData.printMode;
    } else if (typeof htsdData === 'string') {
      value = htsdData;
      printMode = null;
    } else {return;}
    if (!value) return;
    value = String(value);
    let fieldName;
    const match = sourceFieldName.match(/^(HTSD_dat[A-Z]*)(\d*)$/);
    if (match) {
      const baseName = match[1];
      const existingSuffix = match[2];
      if (targetSuffix && !existingSuffix) {
        fieldName = `${baseName}${targetSuffix}`;
      } else {
        fieldName = sourceFieldName;
      }
    } else {
      fieldName = sourceFieldName;
    }
    const htsdContainer = document.querySelector(`[data-field-name="${fieldName}"]`);
    if (!htsdContainer) return;
    const loai1Toggle = htsdContainer.querySelector('.htsd-toggle-loai1');
    const loai2Toggle = htsdContainer.querySelector('.htsd-toggle-loai2');
    const loai1Content = htsdContainer.querySelector('.htsd-loai1-content');
    const loai2Content = htsdContainer.querySelector('.htsd-loai2-content');
    const selectInput = htsdContainer.querySelector('.htsd-select');
    const commonInput = htsdContainer.querySelector('input[data-htsd-type="common"]');
    const privateInput = htsdContainer.querySelector('input[data-htsd-type="private"]');
    if (!selectInput || !commonInput || !privateInput) return;
    const parts = value.split('|');
    const textPart = parts.find(p => !isNumericToken(p) && p.trim() !== '');
    const numbers = parts.filter(p => isNumericToken(p));
    if (textPart) {
      selectInput.value = textPart;
      selectInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (numbers[0]) {
      commonInput.value = numbers[0];
      commonInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (numbers[1]) {
      privateInput.value = numbers[1];
      privateInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const hiddenInput = htsdContainer.querySelector('input[type="hidden"]');
    if (hiddenInput) hiddenInput.value = value;
    const toggleMap = {
      'loai1': [loai1Toggle, loai1Content, true, loai2Toggle, loai2Content, false],
      'loai2': [loai2Toggle, loai2Content, true, loai1Toggle, loai1Content, false],
      'both': [loai1Toggle, loai1Content, true, loai2Toggle, loai2Content, true]
    };
    if (printMode && toggleMap[printMode]) {
      const [t1, c1, s1, t2, c2, s2] = toggleMap[printMode];
      t1?.classList.toggle('active', s1);
      c1?.classList.toggle('hidden', !s1);
      t2?.classList.toggle('active', s2);
      c2?.classList.toggle('hidden', !s2);
    } else {
      if (textPart) {
        loai1Toggle?.classList.add('active');
        loai1Content?.classList.remove('hidden');
      }
      if (numbers.length > 0) {
        loai2Toggle?.classList.add('active');
        loai2Content?.classList.remove('hidden');
      }
    }
  });
}

function setupFlatpickr(selector, config = {}) {
  try {
    if (typeof flatpickr === "undefined") return;
    const inputs = document.querySelectorAll(selector);
    if (inputs.length === 0) return;
    const defaultLocale = {
      firstDayOfWeek: 1,
      weekdays: {
        shorthand: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'],
        longhand: ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'],
      },
      months: {
        shorthand: ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12'],
        longhand: ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'],
      },
    };
    
    inputs.forEach((input) => {
      if (input._flatpickr) input._flatpickr.destroy();
      const flatpickrConfig = {allowInput: true, locale: defaultLocale, ...config};
      if (config.enableTime) {
        input._flatpickr = flatpickr(input, flatpickrConfig);
      } else {
        const createFlatpickr = () => {return flatpickr(input, flatpickrConfig);};
        const currentValue = input.value.trim();
        const isYearOnly = /^\d{4}$/.test(currentValue);
        if (!isYearOnly) {createFlatpickr();}
        input.addEventListener('input', function(e) {
          const val = e.target.value.trim();
          const isYearOnly = /^\d{4}$/.test(val);
          if (isYearOnly) {
            if (input._flatpickr) {
              input._flatpickr.destroy();
              delete input._flatpickr;
            }
          } else {
            if (!input._flatpickr) createFlatpickr();
          }
        });
      }
    });
  } catch (err) {}
}

function setupDatePickers() {
  setupFlatpickr(".date-input, .date-picker", {
    dateFormat: "d/m/Y",
    onClose: function (selectedDates, dateStr, instance) {
      if (selectedDates?.length) {
        instance.input.value = instance.formatDate(selectedDates[0], "d/m/Y");
        return;
      }
      const raw = (instance.input.value || "").trim();
      const yearOnly = raw.match(/^(\d{4})$/);
      if (yearOnly) {instance.input.value = yearOnly[1]; return;}
      const m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) {
        const dd = m[1].padStart(2, "0");
        const mm = m[2].padStart(2, "0");
        const yyyy = m[3];
        instance.input.value = `${dd}/${mm}/${yyyy}`;
      }
    },
  });
}

function setupDatetimeInputs() {
  setupFlatpickr(".datetime-picker", {
    enableTime: true,
    time_24hr: true,
    dateFormat: "H:i - d/m/Y",
    minuteIncrement: 1,
    onClose: function(selectedDates, dateStr, instance) {
      if (selectedDates?.length) {
        const date = selectedDates[0];
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        const formattedValue = `${hours}:${minutes} - ${day}/${month}/${year}`;
        instance.input.value = formattedValue;
        instance.input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    },
    onReady: function(selectedDates, dateStr, instance) {
      setTimeout(() => {
        const timeContainer = instance.calendarContainer.querySelector('.flatpickr-time');
        if (!timeContainer) return;
        const hourWrapper = timeContainer.querySelector('.flatpickr-hour');
        const minuteWrapper = timeContainer.querySelector('.flatpickr-minute');
        if (hourWrapper && !hourWrapper.parentNode.querySelector('.time-label-hour')) {
          hourWrapper.type = 'number';
          hourWrapper.addEventListener('focus', function() {this.select();});
          const hourLabel = document.createElement('span');
          hourLabel.className = 'time-label time-label-hour';
          hourLabel.textContent = 'giờ';
          hourLabel.style.cssText = 'display: inline-block !important; visibility: visible !important; opacity: 1 !important;';
          hourWrapper.parentNode.appendChild(hourLabel);
        }
        if (minuteWrapper && !minuteWrapper.parentNode.querySelector('.time-label-minute')) {
          minuteWrapper.type = 'number';
          minuteWrapper.addEventListener('focus', function() {this.select();});
          const minuteLabel = document.createElement('span');
          minuteLabel.className = 'time-label time-label-minute';
          minuteLabel.textContent = 'phút';
          minuteLabel.style.cssText = 'display: inline-block !important; visibility: visible !important; opacity: 1 !important;';
          minuteWrapper.parentNode.appendChild(minuteLabel);
        }
        if (!timeContainer.classList.contains('time-labeled')) {timeContainer.classList.add('time-labeled');}
      }, 100);
    }
  });
}

function findNextInput(currentInput) {
  const allInputs = Array.from(document.querySelectorAll('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])'));
  const currentIndex = allInputs.indexOf(currentInput);
  return (currentIndex >= 0 && currentIndex < allInputs.length - 1) ? allInputs[currentIndex + 1] : null;
}

function setupAddressSelects() {
  document.querySelectorAll(".address-group").forEach((group) => {
    const groupId = group.id.replace('_address_group', '');
    const provinceInput = document.getElementById(`${groupId}_province`);
    const wardInput = document.getElementById(`${groupId}_ward`);
    const villageInput = document.getElementById(`${groupId}_village`);
    if (provinceInput && wardInput && villageInput) {setupAddressSearchInput(provinceInput, wardInput, villageInput, groupId);}
  });
}

function setupAddressSearchInput(provinceInput, wardInput, villageInput, groupId) {
  const provinceDropdown = document.getElementById(`${groupId}_province_dropdown`);
  const wardDropdown = document.getElementById(`${groupId}_ward_dropdown`);
  const villageDropdown = document.getElementById(`${groupId}_village_dropdown`);
  if (!provinceInput || !wardInput || !villageInput || !provinceDropdown || !wardDropdown || !villageDropdown) return;
  if (provinceInput._addressSearchCleanup) provinceInput._addressSearchCleanup();
  const cleanupBag = createCleanupBag();
  const addressSetup = { selectedProvince: null, selectedWard: null };
  provinceInput._addressSetup = addressSetup;
  wardInput._addressSetup = addressSetup;
  villageInput._addressSetup = addressSetup;
  const filterProvinces = (query) => window.addressData?.filter(p => p.name.toLowerCase().includes(query.toLowerCase())) || [];
  const filterWards = (query) => addressSetup.selectedProvince?.wards?.filter(w => w.name.toLowerCase().includes(query.toLowerCase())) || [];
  const filterVillages = (query) => addressSetup.selectedWard?.villages?.filter(v => v.toLowerCase().includes(query.toLowerCase())) || [];
  const hideDropdown = (dropdown) => { dropdown.style.display = 'none'; };
  const setInputValueFromDropdown = (input, value, onComplete) => {
    input._programmaticChange = true;
    input.value = value;
    input._selectedFromDropdown = true;
    const timer = setTimeout(() => {
      input._programmaticChange = false;
      onComplete?.();
    }, 0);
    cleanupBag.add(() => clearTimeout(timer));
  };

  const createInputHandler = (input, handler) => {
    const onInput = (e) => {
      if (input._programmaticChange) return;
      input._selectedFromDropdown = false;
      if (document.activeElement === e.target) handler();
    };
    input._selectedFromDropdown = false;
    input._programmaticChange = false;
    input.addEventListener('input', onInput);
    cleanupBag.add(() => input.removeEventListener('input', onInput));
  };

  const createNavigationHandler = (dropdown, input, nextInput) => {
    let selectedIndex = -1;
    const syncSelection = (items) => items.forEach((item, i) => item.classList.toggle('selected', i === selectedIndex));
    return (e) => {
      const items = dropdown.querySelectorAll('.suggestion-item');
      if (['Backspace', 'Delete'].includes(e.key) || e.key.length === 1) selectedIndex = -1;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (items.length) {
          selectedIndex = selectedIndex < 0 ? 0 : (selectedIndex + 1) % items.length;
          syncSelection(items);
          items[selectedIndex]?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (items.length) {
          selectedIndex = selectedIndex <= 0 ? items.length - 1 : selectedIndex - 1;
          syncSelection(items);
          items[selectedIndex]?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const targetItem = selectedIndex >= 0 ? items[selectedIndex] : items[0];
        if (dropdown.style.display !== 'none' && targetItem) {
          targetItem.click();
          selectedIndex = -1;
        } else if (input.value.trim() && nextInput) {
          hideDropdown(dropdown);
          nextInput.focus();
        }
      } else if (e.key === 'Escape') {
        hideDropdown(dropdown);
        selectedIndex = -1;
      } else if (e.key === 'Tab') {
        hideDropdown(dropdown);
        selectedIndex = -1;
      }
    };
  };

  const showDropdown = (dropdown, items, onSelect, itemType = 'generic') => {
    if (!dropdown) return;
    if (dropdown._onMouseDown) { dropdown.removeEventListener('mousedown', dropdown._onMouseDown);}
    if (dropdown._onClick) { dropdown.removeEventListener('click', dropdown._onClick);}
    
    dropdown.innerHTML = items.map((item, idx) => {
      const value = typeof item === 'string' ? item : item.name;
      const cls = itemType === 'generic' ? '' : ` ${itemType}-item`;
      const nameClass = itemType === 'generic' ? '' : `${itemType}-name`;
      const deleteClass = itemType === 'generic' ? '' : `${itemType}-delete-btn`;
      const deleteAttr = itemType === 'province' ? 'data-province' : itemType === 'ward' ? 'data-ward' : 'data-village';
      const deleteTitle = itemType === 'province' ? 'Xóa tỉnh này' : itemType === 'ward' ? 'Xóa xã này' : itemType === 'village' ? 'Xóa thôn này' : '';
      return `<div class="suggestion-item${cls}" data-index="${idx}" data-value="${value}"><span class="${nameClass}">${value}</span>${itemType === 'generic' ? '' : `<button type="button" class="${deleteClass}" ${deleteAttr}="${value}" title="${deleteTitle}">×</button>`}</div>`;
    }).join('');

    dropdown.style.display = items.length ? 'block' : 'none';
    if (!items.length) return;

    const inputElement = dropdown.parentElement?.querySelector('input');
    if (inputElement) {
      const rect = inputElement.getBoundingClientRect();
      const dropdownHeight = 300;
      dropdown.classList.remove('open-upward', 'open-downward');
      dropdown.classList.add((window.innerHeight - rect.bottom < dropdownHeight && rect.top > (window.innerHeight - rect.bottom)) ? 'open-upward' : 'open-downward');
    }

    const onMouseDown = (e) => {
      const item = e.target.closest('.suggestion-item');
      if (!item) return;
      if (itemType === 'village') villageInput._selectedFromDropdown = true;
      if (itemType === 'province') provinceInput._selectedFromDropdown = true;
      if (itemType === 'ward') wardInput._selectedFromDropdown = true;
    };

    const onClick = async (e) => {
      const deleteBtn = e.target.closest('.province-delete-btn, .ward-delete-btn, .village-delete-btn');
      if (deleteBtn) {
        e.preventDefault();
        e.stopPropagation();
        
        const itemValue = deleteBtn.getAttribute('data-province') || deleteBtn.getAttribute('data-ward') || deleteBtn.getAttribute('data-village');
        if (!itemValue) return;
        
        const confirmMsg = itemType === 'province' ? `Xóa tỉnh "${itemValue}"?` : 
                          itemType === 'ward' ? `Xóa xã "${itemValue}"?` : 
                          `Xóa thôn "${itemValue}"?`;
        let confirmed = false;
        try {
          if (window.showConfirm) {
            confirmed = await window.showConfirm(confirmMsg);
          } else if (window.notificationManager?.confirm) {
            confirmed = await window.notificationManager.confirm(confirmMsg);
          } else {
            confirmed = confirm(confirmMsg);
          }
          
          if (!confirmed) return;
          const addressData = await window.ipcRenderer.invoke('address-read');
          if (itemType === 'province') {
            const index = addressData.findIndex(p => p.name === itemValue);
            if (index !== -1) {
              addressData.splice(index, 1);
              await window.ipcRenderer.invoke('address-write', addressData);
              window.addressData = addressData;
              if (window.notificationManager) {
                window.notificationManager.success(`Đã xóa tỉnh: "${itemValue}"`);
              }
              provinceHandler();
            }
          } else if (itemType === 'ward' && addressSetup.selectedProvince) {
            const province = addressData.find(p => p.name === addressSetup.selectedProvince.name);
            if (province) {
              const index = province.wards.findIndex(w => w.name === itemValue);
              if (index !== -1) {
                province.wards.splice(index, 1);
                await window.ipcRenderer.invoke('address-write', addressData);
                window.addressData = addressData;
                addressSetup.selectedProvince.wards = province.wards;
                if (window.notificationManager) {
                  window.notificationManager.success(`Đã xóa xã: "${itemValue}"`);
                }
                wardHandler();
              }
            }
          } else if (itemType === 'village' && addressSetup.selectedProvince && addressSetup.selectedWard) {
            const province = addressData.find(p => p.name === addressSetup.selectedProvince.name);
            if (province) {
              const ward = province.wards.find(w => w.name === addressSetup.selectedWard.name);
              if (ward) {
                const index = ward.villages.findIndex(v => v === itemValue);
                if (index !== -1) {
                  ward.villages.splice(index, 1);
                  await window.ipcRenderer.invoke('address-write', addressData);
                  window.addressData = addressData;
                  addressSetup.selectedWard.villages = ward.villages;
                  if (window.notificationManager) {
                    window.notificationManager.success(`Đã xóa thôn: "${itemValue}"`);
                  }
                  villageHandler();
                }
              }
            }
          }
        } catch (error) {
          console.error('Error deleting item:', error);
          if (window.notificationManager) {
            window.notificationManager.error('Không thể xóa mục này');
          }
        }
        return;
      }
      const item = e.target.closest('.suggestion-item');
      if (!item) return;
      onSelect(items[Number(item.dataset.index)]);
    };

    dropdown.addEventListener('mousedown', onMouseDown);
    dropdown.addEventListener('click', onClick);
    dropdown._onMouseDown = onMouseDown;
    dropdown._onClick = onClick;
    cleanupBag.add(() => {
      dropdown.removeEventListener('mousedown', onMouseDown);
      dropdown.removeEventListener('click', onClick);
      dropdown._onMouseDown = null;
      dropdown._onClick = null;
    });
  };

  const provinceHandler = () => showDropdown(provinceDropdown, filterProvinces(provinceInput.value.trim()), (province) => {
    addressSetup.selectedProvince = province;
    setInputValueFromDropdown(provinceInput, province.name, () => {
      wardInput.value = '';
      wardInput.disabled = false;
      villageInput.value = '';
      villageInput.disabled = false;
      hideDropdown(provinceDropdown);
      wardInput.focus();
      wardHandler();
    });
  }, 'province');

  const wardHandler = () => {
    if (!addressSetup.selectedProvince) return;
    showDropdown(wardDropdown, filterWards(wardInput.value.trim()), (ward) => {
      addressSetup.selectedWard = ward;
      setInputValueFromDropdown(wardInput, ward.name, () => {
        villageInput.value = '';
        villageInput.disabled = false;
        hideDropdown(wardDropdown);
        villageInput.focus();
      });
    }, 'ward');
  };

  const villageHandler = () => {
    if (!addressSetup.selectedWard) return;
    const filtered = filterVillages(villageInput.value.trim());
    const allVillages = addressSetup.selectedWard.villages || [];
    const displayItems = filtered.length > 0 ? filtered : allVillages;
    if (!displayItems.length) return hideDropdown(villageDropdown);
    showDropdown(villageDropdown, displayItems, (village) => {
      setInputValueFromDropdown(villageInput, village, () => {
        hideDropdown(villageDropdown);
        findNextInput(villageInput)?.focus();
      });
    }, 'village');
  };

  createInputHandler(provinceInput, provinceHandler);
  createInputHandler(wardInput, wardHandler);
  createInputHandler(villageInput, villageHandler);
  const onProvinceKeydown = createNavigationHandler(provinceDropdown, provinceInput, wardInput);
  const onWardKeydown = createNavigationHandler(wardDropdown, wardInput, villageInput);
  const onVillageKeydown = createNavigationHandler(villageDropdown, villageInput, null);
  provinceInput.addEventListener('focus', provinceHandler);
  provinceInput.addEventListener('keydown', onProvinceKeydown);
  wardInput.addEventListener('focus', wardHandler);
  wardInput.addEventListener('click', wardHandler);
  wardInput.addEventListener('keydown', onWardKeydown);
  villageInput.addEventListener('focus', villageHandler);
  villageInput.addEventListener('click', villageHandler);
  villageInput.addEventListener('keydown', onVillageKeydown);
  const onProvinceBlur = () => {
    const timer = setTimeout(async () => {
      const enteredValue = provinceInput.value.trim();
      if (!enteredValue || provinceInput._selectedFromDropdown) {
        provinceInput._selectedFromDropdown = false;
        return;
      }
      const existingProvince = window.addressData?.find(p => p.name.toLowerCase() === enteredValue.toLowerCase());
      if (existingProvince) {
        addressSetup.selectedProvince = existingProvince;
        provinceInput.value = existingProvince.name;
        return;
      }
      if (addressSetup.selectedProvince?.name.toLowerCase() === enteredValue.toLowerCase() || !window.ipcRenderer) return;
      try {
        const addressData = await window.ipcRenderer.invoke('address-read');
        if (!addressData.some(p => p.name.toLowerCase() === enteredValue.toLowerCase())) {
          const newProvince = { name: enteredValue, wards: [] };
          addressData.push(newProvince);
          await window.ipcRenderer.invoke('address-write', addressData);
          window.addressData = addressData;
          addressSetup.selectedProvince = newProvince;
          window.showSuccess?.(`Lưu tỉnh mới: "${enteredValue}"`);
          wardInput.disabled = false;
        }
      } catch (error) {
        console.error('Error saving province:', error);
        window.showError?.('Không thể lưu tỉnh mới');
      }
    }, 100);
    cleanupBag.add(() => clearTimeout(timer));
  };

  const onWardBlur = () => {
    const timer = setTimeout(async () => {
      const enteredValue = wardInput.value.trim();
      if (!enteredValue || !addressSetup.selectedProvince || wardInput._selectedFromDropdown) {
        wardInput._selectedFromDropdown = false;
        return;
      }
      const existingWard = addressSetup.selectedProvince.wards?.find(w => w.name.toLowerCase() === enteredValue.toLowerCase());
      if (existingWard) {
        addressSetup.selectedWard = existingWard;
        wardInput.value = existingWard.name;
        return;
      }
      if (addressSetup.selectedWard?.name.toLowerCase() === enteredValue.toLowerCase() || !window.ipcRenderer) return;
      try {
        const addressData = await window.ipcRenderer.invoke('address-read');
        const province = addressData.find(p => p.name === addressSetup.selectedProvince.name);
        if (province && !province.wards.some(w => w.name.toLowerCase() === enteredValue.toLowerCase())) {
          const newWard = { name: enteredValue, villages: [] };
          province.wards.push(newWard);
          await window.ipcRenderer.invoke('address-write', addressData);
          window.addressData = addressData;
          addressSetup.selectedProvince.wards = province.wards;
          addressSetup.selectedWard = newWard;
          window.showSuccess?.(`Lưu phường/xã mới: "${enteredValue}"`);
          villageInput.disabled = false;
        }
      } catch (error) {
        console.error('Error saving ward:', error);
        window.showError?.('Không thể lưu phường/xã mới');
      }
    }, 100);
    cleanupBag.add(() => clearTimeout(timer));
  };

  const onVillageBlur = async () => {
    const enteredValue = villageInput.value.trim();
    if (!enteredValue || !addressSetup.selectedWard) return;
    const existingVillages = addressSetup.selectedWard.villages || [];
    if (villageInput._selectedFromDropdown || existingVillages.some(v => v.toLowerCase() === enteredValue.toLowerCase())) return;
    if (!window.ipcRenderer) return;
    try {
      const addressData = await window.ipcRenderer.invoke('address-read');
      const province = addressData.find(p => p.name === addressSetup.selectedProvince.name);
      if (province) {
        const ward = province.wards.find(w => w.name === addressSetup.selectedWard.name);
        if (ward && !ward.villages.some(v => v.toLowerCase() === enteredValue.toLowerCase())) {
          ward.villages.push(enteredValue);
          await window.ipcRenderer.invoke('address-write', addressData);
          window.addressData = addressData;
          addressSetup.selectedWard.villages = ward.villages;
          window.showSuccess?.(`Lưu thôn mới: "${enteredValue}"`);
        }
      }
    } catch (error) {
      console.error('Error saving new village:', error);
      window.showError?.('Không thể lưu thôi mới');
    }
  };

  provinceInput.addEventListener('blur', onProvinceBlur);
  wardInput.addEventListener('blur', onWardBlur);
  villageInput.addEventListener('blur', onVillageBlur);
  const onDocumentClick = (e) => {
    if (!provinceInput.contains(e.target) && !provinceDropdown.contains(e.target)) hideDropdown(provinceDropdown);
    if (!wardInput.contains(e.target) && !wardDropdown.contains(e.target)) hideDropdown(wardDropdown);
    if (!villageInput.contains(e.target) && !villageDropdown.contains(e.target)) hideDropdown(villageDropdown);
  };
  document.addEventListener('click', onDocumentClick);
  cleanupBag.add(() => document.removeEventListener('click', onDocumentClick));
  cleanupBag.add(() => {
    provinceInput.removeEventListener('focus', provinceHandler);
    provinceInput.removeEventListener('keydown', onProvinceKeydown);
    wardInput.removeEventListener('focus', wardHandler);
    wardInput.removeEventListener('click', wardHandler);
    wardInput.removeEventListener('keydown', onWardKeydown);
    villageInput.removeEventListener('focus', villageHandler);
    villageInput.removeEventListener('click', villageHandler);
    villageInput.removeEventListener('keydown', onVillageKeydown);
    provinceInput.removeEventListener('blur', onProvinceBlur);
    wardInput.removeEventListener('blur', onWardBlur);
    villageInput.removeEventListener('blur', onVillageBlur);
    provinceInput._addressSetup = null;
    wardInput._addressSetup = null;
    villageInput._addressSetup = null;
    provinceInput._addressSearchCleanup = null;
  });
  provinceInput._addressSearchCleanup = () => cleanupBag.dispose();
}

function setupTabNavigation() {
  const isNavigableField = (el) => {
    if (!el || el.disabled || el.readOnly) return false;
    if (el.type === 'hidden') return false;
    return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT';
  };

  const isCompositeControl = (el) => {
    if (!el) return false;
    return Boolean(
      el.closest('.address-group') ||
      el.closest('.editable-select-wrapper') ||
      el.closest('.custom-select-wrapper') ||
      el.closest('[data-field-type="htsd_custom"]') ||
      el.closest('.land-type-size-container') ||
      el.closest('.land-price-ref-chips-container') ||
      el.closest('.price-land-display-container')
    );
  };

  const getFocusableInputsInSection = (section) => Array.from(section.querySelectorAll('input:not([disabled]):not([type="hidden"]):not([readonly]), select:not([disabled]), textarea:not([disabled]):not([readonly])'))
    .filter(el => el.offsetParent !== null || el.getClientRects().length > 0);

  const focusByOffset = (currentInput, offset) => {
    const section = currentInput.closest('.form-section');
    if (!section) return false;
    const focusables = getFocusableInputsInSection(section).filter(isNavigableField);
    const currentIndex = focusables.indexOf(currentInput);
    if (currentIndex === -1 || focusables.length === 0) return false;
    let nextIndex = currentIndex + offset;
    if (nextIndex < 0) nextIndex = focusables.length - 1;
    if (nextIndex >= focusables.length) nextIndex = 0;
    const nextInput = focusables[nextIndex];
    if (nextInput && nextInput !== currentInput) {
      nextInput.focus();
      if (typeof nextInput.select === 'function' && nextInput.tagName === 'INPUT') {
        try { nextInput.select(); } catch {}
      }
      return true;
    }
    return false;
  };

  const moveToNextSection = (section, triggerInfo = {}) => {
    const allSections = Array.from(document.querySelectorAll('.form-section'));
    const visibleSections = allSections.filter(sec => sec.offsetParent !== null || sec.getClientRects().length > 0);
    const currentSectionIndex = visibleSections.indexOf(section);
    const fallbackIndex = allSections.indexOf(section);
    const sectionIndex = currentSectionIndex >= 0 ? currentSectionIndex : fallbackIndex;
    if (sectionIndex < 0) { return false;}
    const nextSection = visibleSections[sectionIndex + 1] || allSections[fallbackIndex + 1];
    if (!nextSection) { return false;}
    const nextSectionKey = (nextSection.id || '').replace(/^section-/, '');
    const nextTab = nextSectionKey ? Array.from(document.querySelectorAll('.taskbar-btn')).find(btn => btn.dataset.section === nextSectionKey) : null;
    if (nextTab) { nextTab.click();}

    setTimeout(() => {
      const activeSection = document.querySelector('.form-section.active') || nextSection;
      const focusableInActive = activeSection ? getFocusableInputsInSection(activeSection).filter(isNavigableField) : [];
      const firstInput = focusableInActive[0] || activeSection?.querySelector('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])') || null;
      if (firstInput) {
        firstInput.focus();
        if (typeof firstInput.select === 'function' && firstInput.tagName === 'INPUT') {
          try { firstInput.select(); } catch {}
        }
      }
    }, 120);
    return true;
  }

  document.querySelectorAll('.form-section').forEach(section => {
    const allInputs = Array.from(section.querySelectorAll('input:not([type="hidden"]), select, textarea'));
    allInputs.forEach(input => {
      if (input._tabNavigationHandler) {input.removeEventListener('keydown', input._tabNavigationHandler);}
      const handler = (e) => {
        if (!isNavigableField(input)) return;
        const isAddressGroupInput = Boolean(input.closest('.address-group'));
        const isComposite = isCompositeControl(input);
        if (isComposite && !isAddressGroupInput) return;
        if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
          const target = e.target;
          const hasSelectionApi = typeof target.selectionStart === 'number' && typeof target.selectionEnd === 'number';
          const isTextInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
          const isSelect = target.tagName === 'SELECT';
          if (isSelect) {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              if (!focusByOffset(input, 1)) moveToNextSection(section);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              if (!focusByOffset(input, -1)) focusByOffset(input, -1);
            }
            return;
          }

          if (isTextInput && hasSelectionApi) {
            const isAtStart = target.selectionStart === 0 && target.selectionEnd === 0;
            const isAtEnd = target.selectionStart === String(target.value || '').length && target.selectionEnd === String(target.value || '').length;
            if ((e.key === 'ArrowLeft' && !isAtStart) || (e.key === 'ArrowRight' && !isAtEnd)) {
              return;
            }
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              if (!focusByOffset(input, -1)) focusByOffset(input, -1);
              return;
            }
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              if (!focusByOffset(input, 1)) moveToNextSection(section);
              return;
            }
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            if (e.key === 'ArrowLeft') {
              if (!focusByOffset(input, -1)) focusByOffset(input, -1);
            } else {
              if (!focusByOffset(input, 1)) moveToNextSection(section);
            }
            return;
          }
        }

        if (e.key === 'Tab' && !e.shiftKey) {
          const focusableInputs = getFocusableInputsInSection(section).filter(isNavigableField);
          const currentIndex = focusableInputs.indexOf(input);
          const isLastField = currentIndex === focusableInputs.length - 1;
          const inputPh = input.getAttribute('data-ph') || '';
          const addressGroupPh = input.closest('.address-group')?.getAttribute('data-ph') || '';
          const isNoiTtCField = inputPh === 'Noi_tt_c' || addressGroupPh === 'Noi_tt_c' || input.id?.includes('Noi_tt_c');
          if (isLastField) {
            e.preventDefault();
            moveToNextSection(section, {
              reason: isNoiTtCField ? 'tab-at-end-noi_tt_c' : 'tab-at-end-last-field',
              inputId: input.id,
              inputPh,
              addressGroupPh,
              inputTag: input.tagName,
              sectionId: section?.id,
              currentIndex,
              focusableCount: focusableInputs.length,
              isNoiTtCField
            });
          }
        }
      };
      input._tabNavigationHandler = handler;
      input.addEventListener('keydown', handler);
    });
  });
}

function setupLandTypeDropdown(typeInput, dropdown, onSelect) {
  let selectedIndex = -1;
  const getLandKeys = () => window.landTypeMap ? sortLandTypeKeys(Object.keys(window.landTypeMap)) : [];
  function updateDropdown(query, excludeCodes = []) {
    if (!dropdown) return;
    selectedIndex = -1;
    const landKeys = getLandKeys();
    const filtered = landKeys.filter(key => !excludeCodes.includes(key) && (!query || key.toUpperCase().includes(query.toUpperCase())));
    dropdown.innerHTML = filtered.map(key => {
      const desc = window.landTypeMap?.[key] || key;
      return `<div class="suggestion-item" data-key="${key}">${key}: ${desc}</div>`;
    }).join("");
    dropdown.style.display = filtered.length ? "block" : "none";
    return filtered;
  }

  function handleKeydown(e, nextFocusElement) {
    const items = dropdown.querySelectorAll('.suggestion-item');
    if (e.key === 'Tab') {
      dropdown.style.display = 'none';
      selectedIndex = -1;
      if (nextFocusElement) { requestAnimationFrame(() => nextFocusElement.focus());}
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length > 0) {
        selectedIndex = (selectedIndex + 1) % items.length;
        items.forEach((item, i) => {
          item.classList.toggle('selected', i === selectedIndex);
          if (i === selectedIndex) item.scrollIntoView({ block: 'nearest' });
        });
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length > 0) {
        selectedIndex = selectedIndex <= 0 ? items.length - 1 : selectedIndex - 1;
        items.forEach((item, i) => {
          item.classList.toggle('selected', i === selectedIndex);
          if (i === selectedIndex) item.scrollIntoView({ block: 'nearest' });
        });
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && items[selectedIndex]) {
        onSelect(items[selectedIndex].dataset.key, nextFocusElement);
      } else if (items.length === 1) {
        onSelect(items[0].dataset.key, nextFocusElement);
      }
    } else if (e.key === 'Escape') {
      dropdown.style.display = 'none';
      selectedIndex = -1;
    } else if (e.key === 'Tab' && items.length === 1) {
      e.preventDefault();
      onSelect(items[0].dataset.key, nextFocusElement);
    }
  }
  return { updateDropdown, handleKeydown, getSelectedIndex: () => selectedIndex };
}

function setupLandTypeTagInput(container, inputId, hasLocation) {
  const typeInput = document.getElementById(`${inputId}_type`);
  const locationInput = hasLocation ? document.getElementById(`${inputId}_location`) : null;
  const areaInput = document.getElementById(`${inputId}_area`);
  const dropdown = document.getElementById(`${inputId}_dropdown`);
  const addBtn = document.getElementById(`${inputId}_addBtn`);
  const tagsWrapper = document.getElementById(`${inputId}_tags`);
  if (!typeInput || !areaInput || !dropdown || !addBtn || !tagsWrapper || (hasLocation && !locationInput)) return;
  const registryKey = hasLocation ? '_landTypeDetailRegistry' : '_landTypeSizeRegistry';
  const cleanupBag = createSetupRegistry(container, registryKey);
  if (!cleanupBag) return;
  let tags = [];
  let currentTagIndex = -1;
  const dropdownHelper = setupLandTypeDropdown(typeInput, dropdown, (key, nextFocus) => {
    typeInput.value = key;
    dropdown.style.display = 'none';
    showAllInputs();
    const timer = setTimeout(() => nextFocus?.focus(), 50);
    cleanupBag.add(() => clearTimeout(timer));
  });

  const toggleWrapper = (wrapperId, show) => {
    const wrapper = document.getElementById(wrapperId);
    if (wrapper) wrapper.style.display = show ? 'block' : 'none';
  };

  const showAllInputs = () => {
    document.getElementById(`${inputId}_input_wrapper`)?.classList.add('show');
    if (hasLocation) toggleWrapper(`${inputId}_location_wrapper`, true);
    toggleWrapper(`${inputId}_area_wrapper`, true);
    addBtn.style.display = 'inline-flex';
  };

  const hideExtraInputs = () => {
    document.getElementById(`${inputId}_input_wrapper`)?.classList.add('show');
    if (hasLocation) toggleWrapper(`${inputId}_location_wrapper`, false);
    toggleWrapper(`${inputId}_area_wrapper`, false);
    addBtn.style.display = 'none';
    if (locationInput) locationInput.value = '';
    areaInput.value = '';
    typeInput.value = '';
    currentTagIndex = -1;
    tagsWrapper.querySelectorAll('.land-type-tag').forEach(t => t.classList.remove('editing'));
  };

  const updateHiddenValue = () => {
    const hiddenInput = document.getElementById(inputId);
    if (!hiddenInput) return;
    hiddenInput.value = tags.length === 0 ? '' : tags.map(t => hasLocation ? `${t.code}|${t.location || ''}|${t.area || ''}` : `${t.code}|${t.area || ''}`).join(';');
    hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
    hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const renderTags = () => {
    tagsWrapper.innerHTML = '';
    tags.forEach((tag, idx) => {
      const tagEl = document.createElement('div');
      tagEl.className = 'land-type-tag';
      tagEl.dataset.tagIndex = idx;
      tagEl.innerHTML = `<span class="tag-code">${tag.code}</span>${hasLocation && tag.location ? `<span class="tag-location"> - VT${tag.location}</span>` : ''}${tag.area ? `<span class="tag-area"> - ${tag.area}m²</span>` : ''}<button class="tag-delete" title="Xóa chỗ này ?">×</button>`;
      const deleteBtn = tagEl.querySelector('.tag-delete');
      const onDelete = (e) => {
        e.stopPropagation();
        tags.splice(idx, 1);
        renderTags();
        updateHiddenValue();
      };
      const onEdit = () => {
        currentTagIndex = idx;
        showAllInputs();
        typeInput.value = tag.code;
        if (locationInput) locationInput.value = tag.location || '';
        areaInput.value = tag.area || '';
        typeInput.focus();
        dropdownHelper.updateDropdown(tag.code, tags.map(t => t.code));
        tagsWrapper.querySelectorAll('.land-type-tag').forEach(t => t.classList.remove('editing'));
        tagEl.classList.add('editing');
      };
      deleteBtn.addEventListener('click', onDelete);
      tagEl.addEventListener('click', (e) => {
        if (e.target === deleteBtn || e.target.parentElement === deleteBtn) return;
        onEdit();
      });
      cleanupBag.add(() => {
        deleteBtn.removeEventListener('click', onDelete);
        tagEl.removeEventListener('click', onEdit);
      });
      tagsWrapper.appendChild(tagEl);
    });
    updateHiddenValue();
  };

  const nextInput = hasLocation ? locationInput : areaInput;
  const onTypeInput = (e) => dropdownHelper.updateDropdown(e.target.value.trim().toUpperCase(), tags.map(t => t.code));
  const onTypeFocus = () => dropdownHelper.updateDropdown(typeInput.value.trim().toUpperCase(), tags.map(t => t.code));
  const onTypeKeydown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      dropdown.style.display = 'none';
      if (nextInput) { requestAnimationFrame(() => nextInput.focus());}
      return;
    }
    dropdownHelper.handleKeydown(e, nextInput);
  };
  const onDropdownClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const item = e.target.closest('.suggestion-item');
    if (!item) return;
    typeInput.value = item.dataset.key;
    dropdown.style.display = 'none';
    showAllInputs();
    const timer = setTimeout(() => nextInput.focus(), 50);
    cleanupBag.add(() => clearTimeout(timer));
  };
  const onLocationInput = (e) => {
    // Allow only numbers, commas, and spaces
    let value = e.target.value.replace(/[^\d,\s]/g, '');
    // Normalize multiple spaces to single space
    value = value.replace(/\s+/g, ' ');
    // Remove spaces around commas (but keep the comma)
    value = value.replace(/\s*,\s*/g, ', ');
    // Remove duplicate commas
    value = value.replace(/,+/g, ',');
    // Only remove leading commas/spaces, NOT trailing (allow user to type)
    value = value.replace(/^[,\s]+/g, '');
    e.target.value = value;
  };
  const onLocationKeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); areaInput.focus(); } };
  const onAreaInput = (e) => {
    let value = e.target.value.replace(/[^\d.]/g, '');
    const parts = value.split('.');
    if (parts.length > 2) value = parts[0] + '.' + parts.slice(1).join('');
    e.target.value = value;
  };
  const onAreaKeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addBtn.click(); } };
  const onAddClick = () => {
    const code = typeInput.value.trim().toUpperCase();
    const location = locationInput?.value.trim() || '';
    const area = areaInput.value.trim();
    if (!code) { typeInput.focus(); return; }
    const tag = hasLocation ? { code, location, area } : { code, area };
    if (currentTagIndex >= 0) {
      tags[currentTagIndex] = tag;
      currentTagIndex = -1;
    } else {
      tags.push(tag);
    }
    renderTags();
    hideExtraInputs();
    dropdown.style.display = 'none';
  };

  const onDocumentClick = (e) => { if (!container.contains(e.target)) dropdown.style.display = 'none'; };
  typeInput.addEventListener('input', onTypeInput);
  typeInput.addEventListener('focus', onTypeFocus);
  typeInput.addEventListener('keydown', onTypeKeydown);
  dropdown.addEventListener('click', onDropdownClick);
  if (locationInput) {
    locationInput.addEventListener('input', onLocationInput);
    locationInput.addEventListener('keydown', onLocationKeydown);
  }
  areaInput.addEventListener('input', onAreaInput);
  areaInput.addEventListener('keydown', onAreaKeydown);
  addBtn.addEventListener('click', onAddClick);
  document.addEventListener('click', onDocumentClick);
  cleanupBag.add(() => {
    typeInput.removeEventListener('input', onTypeInput);
    typeInput.removeEventListener('focus', onTypeFocus);
    typeInput.removeEventListener('keydown', onTypeKeydown);
    dropdown.removeEventListener('click', onDropdownClick);
    if (locationInput) {
      locationInput.removeEventListener('input', onLocationInput);
      locationInput.removeEventListener('keydown', onLocationKeydown);
    }
    areaInput.removeEventListener('input', onAreaInput);
    areaInput.removeEventListener('keydown', onAreaKeydown);
    addBtn.removeEventListener('click', onAddClick);
    document.removeEventListener('click', onDocumentClick);
  });

  const hiddenInput = document.getElementById(inputId);
  if (hiddenInput?.value) {
    hiddenInput.value.trim().split(';').map(p => p.trim()).filter(Boolean).forEach(part => {
      const parts = part.split('|');
      if (parts[0]) {
        tags.push(hasLocation
          ? { code: parts[0].trim(), location: parts[1]?.trim() || '', area: parts[2]?.trim() || '' }
          : { code: parts[0].trim(), area: parts[1]?.trim() || '' });
      }
    });
    renderTags();
  }

  const reloadFn = function() {
    tags.length = 0;
    const currentValue = hiddenInput?.value?.trim() || '';
    if (currentValue) {
      currentValue.split(';').map(p => p.trim()).filter(Boolean).forEach(part => {
        const parts = part.split('|');
        if (parts[0]) {
          tags.push(hasLocation
            ? { code: parts[0].trim(), location: parts[1]?.trim() || '', area: parts[2]?.trim() || '' }
            : { code: parts[0].trim(), area: parts[1]?.trim() || '' });
        }
      });
    }
    renderTags();
    if (locationInput) locationInput.value = '';
    areaInput.value = '';
    typeInput.value = '';
    currentTagIndex = -1;
  };
  container[hasLocation ? 'reloadLandTypeDetailValue' : 'reloadLandTypeSizeValue'] = reloadFn;
}

function setupLandTypeDetailInput(container, inputId) { setupLandTypeTagInput(container, inputId, true);}
function setupLandTypeSizeInput(container, inputId) { setupLandTypeTagInput(container, inputId, false);}
window._formHelperListeners = window._formHelperListeners || [];
window._documentListeners = window._documentListeners || [];

function removeAllFormListeners() {
  window._formHelperListeners.forEach(({ element, event, handler }) => { if (element && element.removeEventListener) { element.removeEventListener(event, handler);}});
  window._formHelperListeners = [];
  window._documentListeners.forEach(({ event, handler, options }) => { document.removeEventListener(event, handler, options);});
  window._documentListeners = [];
}

function addTrackedListener(element, event, handler, options) {
  element.removeEventListener(event, handler, options);
  element.addEventListener(event, handler, options);
  window._formHelperListeners.push({ element, event, handler, options });
}

function addTrackedDocumentListener(event, handler, options) {
  document.removeEventListener(event, handler, options);
  document.addEventListener(event, handler, options);
  window._documentListeners.push({ event, handler, options });
}

let reSetupTimeout;
function debouncedReSetupAllInputs(delay = 100) {
  clearTimeout(reSetupTimeout);
  reSetupTimeout = setTimeout(() => { reSetupAllInputs();}, delay);
}

function createCleanupBag() {
  const disposers = [];
  return {
    add(disposer) {
      if (typeof disposer === 'function') disposers.push(disposer);
      return disposer;
    },
    dispose() {
      while (disposers.length) {
        const disposer = disposers.pop();
        try {
          disposer();
        } catch (error) {
          console.error('formHelpers cleanup error:', error);
        }
      }
    }
  };
}

function createSetupRegistry(target, key) {
  if (!target) return null;
  if (target[key] && typeof target[key].dispose === 'function') {
    try {
      target[key].dispose();
    } catch (error) {
      console.error('formHelpers setup registry dispose error:', error);
    }
  }
  const bag = createCleanupBag();
  target[key] = bag;
  return bag;
}

function disposeSetupRegistry(target, key) {
  if (!target || !target[key]) return;
  try {
    target[key].dispose?.();
  } catch (error) {
    console.error('formHelpers setup registry cleanup error:', error);
  }
  target[key] = null;
}

function reSetupAllInputs() {
  removeAllFormListeners();
  setupDatePickers();
  setupDatetimeInputs();
  setupAddressSelects();
  setupTabNavigation();
  
  document.querySelectorAll('input[data-type="multi-date"]').forEach(hiddenInput => {
    const inputId = hiddenInput.id;
    const containerId = `${inputId}_container`;
    const ph = hiddenInput.getAttribute('data-ph');
    if (window.setupMultiDateField) {window.setupMultiDateField(containerId, inputId, ph);}
  });
  
  if (typeof window.setupAddressCopyPaste === 'function') {window.setupAddressCopyPaste();}
  document.querySelectorAll('input.number-only').forEach(input => {setupNumberOnlyInput(input);});
  document.querySelectorAll('input[data-ph*="CCCD"]').forEach(input => {
    input.removeAttribute('maxlength');
    setupCCCDInput(input);
  });
  document.querySelectorAll('input[data-ph*="CMND"]').forEach(input => {
    input.removeAttribute('maxlength');
    setupCMNDInput(input);
  });

  document.querySelectorAll('input[data-ph*="SDT"], input[data-ph*="Phone"]').forEach(input => {setupPhoneInput(input);});
  document.querySelectorAll('input[data-ph*="MST"]').forEach(input => {
    input.removeAttribute('maxlength');
    setupMSTInput(input);
  });

  document.querySelectorAll('input[data-ph*="Email"], input[data-ph*="EMAIL"]').forEach(input => {setupEmailInput(input);});
  document.querySelectorAll('input[data-ph*="Name"]').forEach(input => {
    const ph = input.getAttribute('data-ph');
    if (ph && ph.includes('NamePG')) return;
    setupNameInput(input);
  });
  
  document.querySelectorAll('input[data-ph="Ten_xa"]').forEach(input => {setupDiaChiInput(input);});
  document.querySelectorAll('input[data-ph^="Money"]').forEach(input => {
    const ph = input.getAttribute('data-ph');
    if (ph?.match(/^Money\d*$/)) setupMoneyInput(input);
  });

  document.querySelectorAll('input[data-type="compass"]').forEach(input => {setupCompassInput(input);});
  document.querySelectorAll('input[data-type="currency"]').forEach(input => {setupCurrencyInput(input);});
  document.querySelectorAll('input[data-ph^="S"]').forEach(input => {
    const ph = input.getAttribute('data-ph');
    if (ph?.match(/^S\d*$/)) setupSFieldInput(input);
  });
  
  document.querySelectorAll('input[data-type="land_type"]').forEach(input => {
    delete input.dataset.landTypeSetup;
    const id = input.id;
    if (id) setupLandTypeInput(input, id);
  });
  
  document.querySelectorAll('input[data-type="land_price_ref"]').forEach(input => {
    const id = input.id;
    if (id) {
      if (!input.dataset.landPriceRefSetup) {
        setupLandPriceRefInput(input, id);
        input.dataset.landPriceRefSetup = 'true';
      } else {
        const displayContainer = document.getElementById(`${id}_display`);
        if (displayContainer && input.value) {
          try {
            let dataArray = [];
            if (input.value.startsWith('[')) {
              const parsed = JSON.parse(input.value);
              if (parsed.length > 0) {
                if (typeof parsed[0] === 'string') {
                  dataArray = parsed.map((id, index) => ({ id, position: index + 1 }));
                } else if (parsed[0].id) {
                  dataArray = parsed;
                }
              }
            } else if (input.value.startsWith('lp_')) {
              dataArray = [{ id: input.value, position: 1 }];
            }
            const landPrices = dataArray.map(item => {
              const lp = window.landPriceManager?.getLandPriceById(item.id);
              return lp ? { ...lp, position: item.position } : null;
            }).filter(Boolean);
            if (landPrices.length > 0) {
              input.dataset.landPriceData = JSON.stringify(landPrices);
              const chipsHtml = landPrices.map((lp, index) => {
                const text = window.getLandPriceDescription ? window.getLandPriceDescription(lp) : (lp.subUnit || 'Đất NN');
                const position = lp.position || 1;
                return `
                  <div class="land-price-chip">
                    <span style="font-weight: 600;">VT${position}:</span>
                    <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
                    <button class="chip-delete-btn"
                      onclick="event.stopPropagation(); window.removeLandPriceChipByIndex('${id}', ${index})" 
                      title="Xóa vị trí này">×</button>
                  </div>
                `;
              }).join('');
              displayContainer.innerHTML = chipsHtml;
              input.dispatchEvent(new Event('change', { bubbles: true }));
            } else {
              displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click để chọn từ bảng giá đất...</span>';
            }
          } catch (e) {
            displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click để chọn từ bảng giá đất...</span>';
          }
        }
      }
    }
  });
  
  document.querySelectorAll('.editable-select-input').forEach(textarea => {
    if (!textarea.dataset.editableSelectSetup) {
      setupEditableSelectInput(textarea);
      textarea.dataset.editableSelectSetup = 'true';
    }
  });
  
  document.querySelectorAll('.custom-select-input').forEach(input => {
    if (!input.dataset.customSelectSetup) {
      setupCustomSelectInput(input);
      input.dataset.customSelectSetup = 'true';
    }
  });
  
  document.querySelectorAll('.land-type-size-container').forEach(container => {
    const type = container.dataset.type;
    if (type === 'land_type_detail') {
      const containerId = container.id.replace('_container', '');
      if (!container.dataset.landTypeDetailSetup) {
        setupLandTypeDetailInput(container, containerId);
        container.dataset.landTypeDetailSetup = 'true';
      }
    } else if (type === 'land_type_size') {
      const containerId = container.id.replace('_container', '');
      if (containerId && !container.dataset.landTypeSizeSetup) {
        setupLandTypeSizeInput(container, containerId);
        container.dataset.landTypeSizeSetup = 'true';
      }
    }
  });
  
  document.querySelectorAll('.land-type-size-container[data-type="ht_field"]').forEach(container => {
    if (window.setupChiaLDField && !container.dataset.htSetup) { window.setupChiaLDField();}
  });
  
  document.querySelectorAll('[data-field-type="htsd_custom"]').forEach(fieldWrapper => {
    if (!fieldWrapper.dataset.htsdSetup) {
      const hiddenInput = fieldWrapper.querySelector('input[type="hidden"]');
      const inputId = hiddenInput?.id;
      if (inputId) setupHTSDInput(fieldWrapper, inputId);
    }
  });
  if (typeof window.setupAutoCalculation === 'function') {window.setupAutoCalculation();}
  if (typeof window.setupAreaComparisonAutoUpdate === 'function') {window.setupAreaComparisonAutoUpdate();}
  if (typeof window.setupPriceLandAutoUpdate === 'function') {window.setupPriceLandAutoUpdate();}
}

function cleanupAllEventListeners() {
  document.querySelectorAll('input[data-type="land_type"]').forEach(input => {
    if (input._cleanupFunctions) {
      input._cleanupFunctions.forEach(fn => fn());
      input._cleanupFunctions = [];
    }
    delete input.dataset.landTypeSetup;
  });
  document.querySelectorAll('.land-type-dropdown').forEach(dropdown => {dropdown.style.display = 'none';});
}

function formatInputValue(value, ph, map) {
  if (!value || !map) return value || '';
  let formatted = value;
  if (map.type === "date" || map.type === "date_vn_legal") {
    const yearOnly = value.match(/^(\d{4})$/);
    if (yearOnly) return yearOnly[1];
    const dmMatch = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const isoMatch = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (dmMatch) {
      const dd = dmMatch[1].padStart(2, "0");
      const mm = dmMatch[2].padStart(2, "0");
      const yyyy = dmMatch[3];
      formatted = `${dd}/${mm}/${yyyy}`;
    } else if (isoMatch) {
      const yyyy = isoMatch[1];
      const mm = isoMatch[2].padStart(2, "0");
      const dd = isoMatch[3].padStart(2, "0");
      formatted = `${dd}/${mm}/${yyyy}`;
    } else if (window.formatDate) {
      formatted = window.formatDate(value);
    }
  } else if (map.type === "number") {
    if (ph.includes('CCCD') && value) {
      const digits = window.REGEX_HELPERS.removeNonDigits(value);
      if (window.REGEX.CCCD_PATTERN.test(digits)) {
        formatted = window.formatCCCD?.(digits) || digits;
      } else {
        formatted = digits;
      }
    } else if (ph.includes('CMND') && value) {
      const digits = window.REGEX_HELPERS.removeNonDigits(value);
      if (window.REGEX.CMND_PATTERN.test(digits)) {
        formatted = window.formatCMND?.(digits) || digits;
      } else {
        formatted = digits;
      }
    }
  }
  return formatted;
}

if (typeof window !== 'undefined') {
  window.cleanupAllEventListeners = cleanupAllEventListeners;
  window.setupNumericInput = setupNumericInput;
  window.setupCCCDInput = setupCCCDInput;
  window.setupCMNDInput = setupCMNDInput;
  window.setupPhoneInput = setupPhoneInput;
  window.setupMSTInput = setupMSTInput;
  window.setupEmailInput = setupEmailInput;
  window.isValidEmail = isValidEmail;
  window.setupNameInput = setupNameInput;
  window.setupLandTypeInput = setupLandTypeInput;
  window.setupCurrencyInput = setupCurrencyInput;
  window.setupMoneyInput = setupMoneyInput;
  window.setupCompassInput = setupCompassInput;
  window.setupSFieldInput = setupSFieldInput;
  window.setupDatePickers = setupDatePickers;
  window.setupAddressSelects = setupAddressSelects;
  window.setupLandTypeDetailInput = setupLandTypeDetailInput;
  window.setupLandTypeSizeInput = setupLandTypeSizeInput;
  window.reSetupAllInputs = reSetupAllInputs;
  window.debouncedReSetupAllInputs = debouncedReSetupAllInputs;
  window.removeAllFormListeners = removeAllFormListeners;
  window.debugPerformance = window.debugPerformance;
  window.formatInputValue = formatInputValue;
  window.fillHTSDField = fillHTSDField;
}

function setupLandPriceRefInput(input, inputId) {
  const displayContainer = document.getElementById(`${inputId}_display`);
  if (!displayContainer) return;
  const cleanupBag = createSetupRegistry(input, '_landPriceRefRegistry');
  if (!cleanupBag) return;
  if (!input.dataset.landPriceData) input.dataset.landPriceData = JSON.stringify([]);
  const updateDisplay = () => {
    try {
      const landPrices = JSON.parse(input.dataset.landPriceData || '[]');
      if (!landPrices || landPrices.length === 0) {
        displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click chọn từ bảng giá đất...</span>';
        return;
      }
      displayContainer.innerHTML = landPrices.map((lp, index) => {
        const text = window.getLandPriceDescription ? window.getLandPriceDescription(lp) : (lp.subUnit || '??t NN');
        const position = lp.position || 1;
        return `
          <div class="land-price-chip">
            <span style="font-weight: 600;">VT${position}:</span>
            <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
            <button class="chip-delete-btn" onclick="event.stopPropagation(); window.removeLandPriceChipByIndex('${inputId}', ${index})" title="Xóa vị trí này">×</button>
          </div>
        `;
      }).join('');
    } catch (e) {
      displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click chọn từ bảng giá đất...</span>';
    }
  };

  const saveLandPriceSelection = (landPrices) => {
    landPrices.sort((a, b) => a.position - b.position);
    input.dataset.landPriceData = JSON.stringify(landPrices);
    input.value = JSON.stringify(landPrices.map(lp => ({ id: lp.id, position: lp.position })));
    updateDisplay();
    input.dispatchEvent(new Event('change', { bubbles: true }));
    window.landPriceUI?.updateSelectedItemsList?.();
    showSuccess(`Thêm vị trí ${landPrices[landPrices.length - 1]?.position || 1}`);
  };

  const handleModalSelection = (e) => {
    const copyBtn = e.target.closest('.btn-copy-id');
    const editBtn = e.target.closest('.btn-edit');
    if (!copyBtn && !editBtn) return;
    e.preventDefault();
    e.stopPropagation();
    const source = copyBtn || editBtn;
    const onclick = source.getAttribute('onclick') || '';
    const match = onclick.match(/'([^']+)'/);
    const landPriceId = match?.[1];
    if (!landPriceId) return;
    const landPrice = window.landPriceManager?.getLandPriceById(landPriceId);
    if (!landPrice) return;
    showPositionInputModal((position) => {
      if (!position || position < 1) return;
      let landPrices = [];
      try { landPrices = JSON.parse(input.dataset.landPriceData || '[]'); } catch { landPrices = []; }
      landPrices.push({ ...landPrice, position });
      saveLandPriceSelection(landPrices);
    });
  };

  const handleClick = async (e) => {
    if (e.target.closest('button')) return;
    if (!window.landPriceUI) {
      showError('Land Price UI chưa được khởi tạo');
      return;
    }
    window._landPriceRefSelectMode = true;
    window._landPriceRefTargetInput = input;
    await window.landPriceUI.open();
    const modal = document.getElementById('landPriceModal');
    if (!modal) return;
    modal.addEventListener('click', handleModalSelection);
    cleanupBag.add(() => modal.removeEventListener('click', handleModalSelection));
    const originalHide = window.landPriceUI.hide.bind(window.landPriceUI);
    window.landPriceUI.hide = function() {
      modal.removeEventListener('click', handleModalSelection);
      window._landPriceRefSelectMode = false;
      window._landPriceRefTargetInput = null;
      originalHide();
      window.landPriceUI.hide = originalHide;
    };
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      input.value = '';
      input.dataset.landPriceData = JSON.stringify([]);
      updateDisplay();
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  displayContainer.addEventListener('click', handleClick);
  displayContainer.addEventListener('keydown', handleKeyDown);
  displayContainer.setAttribute('tabindex', '0');
  cleanupBag.add(() => {
    displayContainer.removeEventListener('click', handleClick);
    displayContainer.removeEventListener('keydown', handleKeyDown);
  });

  if (input.value) {
    try {
      let dataArray = [];
      if (input.value.startsWith('[')) {
        const parsed = JSON.parse(input.value);
        if (parsed.length > 0) dataArray = typeof parsed[0] === 'string' ? parsed.map((id, index) => ({ id, position: index + 1 })) : parsed[0].id ? parsed : [];
      } else if (input.value.startsWith('lp_')) {
        dataArray = [{ id: input.value, position: 1 }];
      }
      const landPrices = dataArray.map(item => {
        const lp = window.landPriceManager?.getLandPriceById(item.id);
        return lp ? { ...lp, position: item.position } : null;
      }).filter(Boolean);
      if (landPrices.length > 0) {
        input.dataset.landPriceData = JSON.stringify(landPrices);
        updateDisplay();
      }
    } catch (e) {
      console.error('Error loading land price data:', e);
    }
  }

  cleanupBag.add(() => { input._landPriceRefRegistry = null;});
}

window.removeLandPriceChipByIndex = function(inputId, index) {
  const input = document.getElementById(inputId);
  if (!input) return;
  try {
    let landPrices = JSON.parse(input.dataset.landPriceData || '[]');
    landPrices.splice(index, 1);
    input.dataset.landPriceData = JSON.stringify(landPrices);
    const dataToSave = landPrices.map(lp => ({ id: lp.id, position: lp.position }));
    input.value = JSON.stringify(dataToSave);
    const displayContainer = document.getElementById(`${inputId}_display`);
    if (displayContainer) {
      if (landPrices.length === 0) {
        displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click để chọn từ bảng giá đất...</span>';
      } else {
        const chipsHtml = landPrices.map((lp, idx) => {
          const text = window.getLandPriceDescription ? window.getLandPriceDescription(lp) : (lp.subUnit || 'Đất NN');
          const pos = lp.position || 1;
          return `
            <div class="land-price-chip">
              <span style="font-weight: 600;">VT${pos}:</span>
              <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
              <button onclick="event.stopPropagation(); window.removeLandPriceChipByIndex('${inputId}', ${idx})" 
                class="chip-delete-btn" title="Xóa">×</button>
            </div>
          `;
        }).join('');
        displayContainer.innerHTML = chipsHtml;
      }
    }
    input.dispatchEvent(new Event('change', { bubbles: true }));
    if (window.landPriceUI && window.landPriceUI.updateSelectedItemsList) {window.landPriceUI.updateSelectedItemsList();}
  } catch (e) {
    console.error('Error removing chip:', e);
  }
};

window.removeLandPriceChipByPosition = function(inputId, position) {
  const input = document.getElementById(inputId);
  if (!input) return;
  try {
    let landPrices = JSON.parse(input.dataset.landPriceData || '[]');
    landPrices = landPrices.filter(lp => lp.position !== position);
    input.dataset.landPriceData = JSON.stringify(landPrices);
    const dataToSave = landPrices.map(lp => ({ id: lp.id, position: lp.position }));
    input.value = JSON.stringify(dataToSave);
    const displayContainer = document.getElementById(`${inputId}_display`);
    if (displayContainer) {
      if (landPrices.length === 0) {
        displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click để chọn từ bảng giá đất...</span>';
      } else {
        const chipsHtml = landPrices.map((lp, idx) => {
          const text = window.getLandPriceDescription ? window.getLandPriceDescription(lp) : (lp.subUnit || 'Đất NN');
          const pos = lp.position || 1;
          return `
            <div class="land-price-chip">
              <span style="font-weight: 600;">VT${pos}:</span>
              <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
              <button onclick="event.stopPropagation(); window.removeLandPriceChipByIndex('${inputId}', ${idx})" 
                class="chip-delete-btn" title="Xóa">×</button>
            </div>
          `;
        }).join('');
        displayContainer.innerHTML = chipsHtml;
      }
    }
    input.dispatchEvent(new Event('change', { bubbles: true }));
    if (window.landPriceUI && window.landPriceUI.updateSelectedItemsList) {window.landPriceUI.updateSelectedItemsList();}
  } catch (e) {
    console.error('Error removing chip:', e);
  }
};

function formatLandPriceDisplay(landPrice) {
  const parts = [];
  if (landPrice.subUnit) {parts.push(landPrice.subUnit);}
  if (landPrice.roadFrom && landPrice.roadFrom.trim() && landPrice.roadFrom !== '-') {parts.push(`đoạn từ ${landPrice.roadFrom}`);}
  if (landPrice.roadTo && landPrice.roadTo.trim() && landPrice.roadTo !== '-') {parts.push(`đến ${landPrice.roadTo}`);}
  return parts.join(' ');
}

function formatMultipleLandPrices(landPrices) {
  if (!Array.isArray(landPrices) || landPrices.length === 0) return '';
  return landPrices.map((lp, index) => {
    const text = formatLandPriceDisplay(lp);
    return `Vị trí ${index + 1}: ${text}`;
  }).join('\n');
}

async function fillLandPriceRefFields(groupData, targetSuffix) {
  if (window.landPriceManager?.ensureReady) {
    await window.landPriceManager.ensureReady();
  }
  Object.keys(groupData).forEach(fieldName => {
    const value = groupData[fieldName];
    const placeholder = targetSuffix ? `${fieldName}${targetSuffix}` : fieldName;
    const hiddenInput = document.querySelector(`input[data-ph="${placeholder}"][data-type="land_price_ref"]`);
    if (!hiddenInput) return;
    const inputId = hiddenInput.id;
    const displayContainer = document.getElementById(`${inputId}_display`);
    if (!displayContainer) return;
    if (!window.landPriceManager) {console.warn('landPriceManager not available'); return;}
    let dataArray = [];
    if (!value) {
      dataArray = [];
    } else if (typeof value === 'string') {
      if (value.startsWith('[')) {
        try {
          const parsed = JSON.parse(value);
          if (parsed.length > 0) {
            if (typeof parsed[0] === 'string') {
              dataArray = parsed.map((id, index) => ({ id, position: index + 1 }));
            } else if (parsed[0].id) {
              dataArray = parsed;
            }
          }
        } catch (e) {
          dataArray = value.startsWith('lp_') ? [{ id: value, position: 1 }] : [];
        }
      } else if (value.startsWith('lp_')) {
        dataArray = [{ id: value, position: 1 }];
      }
    } else if (Array.isArray(value)) {
      if (value.length > 0 && typeof value[0] === 'object' && value[0].id) {
        dataArray = value;
      } else {
        dataArray = value.map((id, index) => ({ id, position: index + 1 }));
      }
    }
    
    if (dataArray.length === 0) {
      hiddenInput.value = '';
      hiddenInput.dataset.landPriceData = JSON.stringify([]);
      displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Click để chọn từ bảng giá đất...</span>';
      return;
    }
    
    const landPrices = dataArray.map(item => {
      const lp = window.landPriceManager.getLandPriceById(item.id);
      return lp ? { ...lp, position: item.position } : null;
    }).filter(Boolean);
    
    if (landPrices.length > 0) {
      hiddenInput.value = JSON.stringify(dataArray);
      hiddenInput.dataset.landPriceData = JSON.stringify(landPrices);
      const chipsHtml = landPrices.map((lp) => {
        const text = window.getLandPriceDescription ? window.getLandPriceDescription(lp) : (lp.subUnit || 'Đất NN');
        const position = lp.position || 1;
        return `
          <div class="land-price-chip">
            <span style="font-weight: 600;">VT${position}:</span>
            <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
            <button onclick="event.stopPropagation(); window.removeLandPriceChipByPosition('${inputId}', ${position})" 
              class="chip-delete-btn" title="Xóa vị trí này">×</button>
          </div>
        `;
      }).join('');
      
      displayContainer.innerHTML = chipsHtml;
      hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
      hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
      const baseName = fieldName.replace(targetSuffix || '', '');
      const match = baseName.match(/^[A-Z]+_(.+)$/);
      if (match) {
        const priceLandBaseName = `Gia1m2_${match[1]}`;
        const priceLandPh = targetSuffix ? `${priceLandBaseName}${targetSuffix}` : priceLandBaseName;
        const priceLandInput = document.querySelector(`[data-ph="${priceLandPh}"]`) || document.querySelector(`[data-field-name="${priceLandPh}"]`);
        if (priceLandInput) {
          const priceTexts = landPrices.map(lp => {
            const position = lp.position || 1;
            const priceField = `vt${position}`;
            const price = lp[priceField] || 0;
            const formattedPrice = window.formatWithCommas ? window.formatWithCommas(price.toString()).replace(/,/g, '.') : price;
            return `VT${position}:${formattedPrice}`;
          });
          
          const priceLandValue = priceTexts.join('|');
          priceLandInput.value = priceLandValue;
          priceLandInput.dispatchEvent(new Event('input', { bubbles: true }));
          priceLandInput.dispatchEvent(new Event('change', { bubbles: true }));
          const priceLandDisplayContainer = document.getElementById(`${priceLandInput.id}_display`);
          if (priceLandDisplayContainer) {
            const priceChipsHtml = landPrices.map(lp => {
              const position = lp.position || 1;
              const priceField = `vt${position}`;
              const price = lp[priceField] || 0;
              const formattedPrice = window.formatWithCommas ? window.formatWithCommas(price.toString()).replace(/,/g, '.') : price;
              return `
                <div class="price-land-chip" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; background: var(--accent-green); color: white; border-radius: 12px; font-size: 0.75em; white-space: nowrap; flex: 1; justify-content: center;">
                  <span style="font-weight: 600;">VT${position}:</span>
                  <span style="font-weight: 500;">${formattedPrice}</span>
                </div>
              `;
            }).join('');
            priceLandDisplayContainer.innerHTML = priceChipsHtml;
          }
        }
      }
    } else {
      hiddenInput.value = typeof value === 'string' ? value : JSON.stringify(value);
      displayContainer.innerHTML = `<span style="color: var(--text-secondary);">${typeof value === 'string' ? value : JSON.stringify(value)}</span>`;
    }
  });
}

window.fillLandPriceRefFields = fillLandPriceRefFields;
function showPositionInputModal(callback) {
  const existingModal = document.getElementById('positionInputModal');
  if (existingModal) existingModal.remove();
  
  const modal = document.createElement('div');
  modal.id = 'positionInputModal';
  modal.style.cssText = `position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0, 0, 0, 0.5);
    display: flex; align-items: center; justify-content: center; z-index: 10000;
  `;
  
  modal.innerHTML = `
    <div style="background: var(--bg-primary); padding: 24px; border-radius: 12px; box-shadow: 0 8px 32px rgba(0,0,0,0.3); min-width: 320px;">
      <h3 style="margin: 0 0 16px 0; color: var(--text-primary); font-size: 1.1em;">Chọn số vị trí</h3>
      <input type="number" id="positionInput" min="1" placeholder="Nhập số vị trí (1, 2, 3...)" style="width: 100%; padding: 10px; border: 2px solid var(--border-primary); border-radius: 6px; font-size: 1em; background: var(--bg-secondary); color: var(--text-primary); box-sizing: border-box;"autofocus/>
      <div style="display: flex; gap: 8px; margin-top: 16px; justify-content: flex-end;">
        <button id="positionCancelBtn" style="padding: 8px 16px; border: 2px solid var(--border-primary); background: var(--bg-secondary); color: var(--text-primary); border-radius: 6px; cursor: pointer; font-size: 0.9em;">Hủy</button>
        <button id="positionOkBtn" style="padding: 8px 16px; border: none; background: var(--accent-blue); color: white; border-radius: 6px; cursor: pointer; font-size: 0.9em; font-weight: 600;">Xác nhận</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  const input = document.getElementById('positionInput');
  const okBtn = document.getElementById('positionOkBtn');
  const cancelBtn = document.getElementById('positionCancelBtn');
  input.focus();
  
  const handleOk = () => {
    const value = parseInt(input.value);
    if (isNaN(value) || value < 1) {
      showError('Vui lòng nhập số vị trí hợp lệ (từ 1 trở lên)');
      input.focus();
      return;
    }
    modal.remove();
    callback(value);
  };
  
  const handleCancel = () => {modal.remove();};
  okBtn.addEventListener('click', handleOk);
  cancelBtn.addEventListener('click', handleCancel);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      handleOk();
    } else if (e.key === 'Escape') {
      handleCancel();
    }
  });
  modal.addEventListener('click', (e) => {if (e.target === modal) {handleCancel();}});
}

function showConfirmModal(message, callback) {
  const existingModal = document.getElementById('confirmModal');
  if (existingModal) existingModal.remove();
  
  const modal = document.createElement('div');
  modal.id = 'confirmModal';
  modal.style.cssText = `position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0, 0, 0, 0.5); display: flex; align-items: center; justify-content: center;z-index: 10000;`;
  modal.innerHTML = `
    <div style="background: var(--bg-primary); padding: 24px; border-radius: 12px; box-shadow: 0 8px 32px rgba(0,0,0,0.3); min-width: 320px; max-width: 480px;">
      <h3 style="margin: 0 0 16px 0; color: var(--text-primary); font-size: 1.1em;">Xác nhận</h3>
      <p style="margin: 0 0 20px 0; color: var(--text-secondary); line-height: 1.5;">${message}</p>
      <div style="display: flex; gap: 8px; justify-content: flex-end;">
        <button id="confirmNoBtn" style="padding: 8px 16px; border: 2px solid var(--border-primary); background: var(--bg-secondary); color: var(--text-primary); border-radius: 6px; cursor: pointer; font-size: 0.9em;">Không</button>
        <button id="confirmYesBtn" style="padding: 8px 16px; border: none; background: var(--accent-blue); color: white; border-radius: 6px; cursor: pointer; font-size: 0.9em; font-weight: 600;">Có</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  const yesBtn = document.getElementById('confirmYesBtn');
  const noBtn = document.getElementById('confirmNoBtn');
  yesBtn.focus();
  const handleYes = () => {modal.remove(); callback(true);};
  const handleNo = () => {modal.remove(); callback(false);};
  yesBtn.addEventListener('click', handleYes);
  noBtn.addEventListener('click', handleNo);
  document.addEventListener('keydown', function handleKeydown(e) {
    if (e.key === 'Enter') {
      handleYes();
      document.removeEventListener('keydown', handleKeydown);
    } else if (e.key === 'Escape') {
      handleNo();
      document.removeEventListener('keydown', handleKeydown);
    }
  });
  modal.addEventListener('click', (e) => {if (e.target === modal) {handleNo();}});
}

window.showPositionInputModal = showPositionInputModal;
window.showConfirmModal = showConfirmModal;
let copiedAddressData = null;
let addressCopyPasteInitialized = false;
const toggledOldFieldsState = {};

function setupAddressCopyPaste() {
  if (addressCopyPasteInitialized) return;
  addressCopyPasteInitialized = true;
  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('toggle-old-field-btn') || e.target.closest('.toggle-old-field-btn')) {
      const btn = e.target.classList.contains('toggle-old-field-btn') ? e.target : e.target.closest('.toggle-old-field-btn');
      const oldFieldPh = btn.getAttribute('data-old-field');
      const newFieldPh = btn.getAttribute('data-new-field');
      if (!oldFieldPh) return;
      const oldFieldWrapper = document.querySelector(`.field-wrapper[data-field-name="${oldFieldPh}"]`);
      if (!oldFieldWrapper) return;
      const parentCell = oldFieldWrapper.closest('.form-cell');
      const isCurrentlyHidden = oldFieldWrapper.style.display === 'none' || window.getComputedStyle(oldFieldWrapper).display === 'none';
      if (isCurrentlyHidden) {
        oldFieldWrapper.style.display = '';
        oldFieldWrapper.classList.remove('hidden-field');
        if (parentCell) {
          parentCell.style.display = '';
          parentCell.classList.remove('hidden-field-cell');
        }
        btn.innerHTML = '➖';
        btn.style.background = '#F44336';
        btn.title = 'Ẩn trường cũ';
        toggledOldFieldsState[oldFieldPh] = true;
      } else {
        oldFieldWrapper.style.display = 'none';
        oldFieldWrapper.classList.add('hidden-field');
        if (parentCell) {
          parentCell.style.display = 'none';
          parentCell.classList.add('hidden-field-cell');
        }
        btn.innerHTML = '➕';
        btn.style.background = '#9E9E9E';
        btn.title = 'Hiện trường cũ';
        toggledOldFieldsState[oldFieldPh] = false;
      }
      
      try {
        sessionStorage.setItem('toggledOldFields', JSON.stringify(toggledOldFieldsState));
      } catch (err) {
        console.warn('Could not save toggle state:', err);
      }
    }
  });
  
  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('copy-address-btn') || e.target.closest('.copy-address-btn')) {
      const btn = e.target.classList.contains('copy-address-btn') ? e.target : e.target.closest('.copy-address-btn');
      const groupId = btn.getAttribute('data-address-group');
      const addressGroup = document.getElementById(groupId);
      if (!addressGroup) return;
      const provinceInput = addressGroup.querySelector('input[data-level="province"]');
      const wardInput = addressGroup.querySelector('input[data-level="ward"]');
      const villageInput = addressGroup.querySelector('input[data-level="village"]');
      if (!provinceInput) return;
      const provinceValue = provinceInput.value.trim();
      const wardValue = wardInput ? wardInput.value.trim() : '';
      const villageValue = villageInput ? villageInput.value.trim() : '';
      if (!provinceValue && !wardValue && !villageValue) {
        showError('Không có dữ liệu địa chỉ để copy');
        return;
      }
      
      copiedAddressData = {province: provinceValue,ward: wardValue, village: villageValue, provinceSetup: provinceInput._addressSetup || null};
      btn.style.background = '#2196F3';
      btn.innerHTML = '✓';
      setTimeout(() => {btn.style.background = '#4CAF50'; btn.innerHTML = '📋';}, 1500);
      showSuccess('Đã copy địa chỉ! Nhấn Ctrl+V ở ô địa chỉ khác để dán');
    }
  });
  
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
      const activeElement = document.activeElement;
      if (!activeElement) return;
      const addressGroup = activeElement.closest('.address-group');
      if (!addressGroup || !copiedAddressData) return;
      const isAddressInput = activeElement.hasAttribute('data-level');
      if (!isAddressInput) return;
      e.preventDefault();
      const provinceInput = addressGroup.querySelector('input[data-level="province"]');
      const wardInput = addressGroup.querySelector('input[data-level="ward"]');
      const villageInput = addressGroup.querySelector('input[data-level="village"]');
      if (!provinceInput) return;
      if (copiedAddressData.province) {
        provinceInput.value = copiedAddressData.province;
        provinceInput.dispatchEvent(new Event('input', { bubbles: true }));
        provinceInput.dispatchEvent(new Event('change', { bubbles: true }));
        if (copiedAddressData.provinceSetup && provinceInput._addressSetup) {
          provinceInput._addressSetup.selectedProvince = copiedAddressData.provinceSetup.selectedProvince;
        }
        if (wardInput) {wardInput.disabled = false;}
      }
      
      setTimeout(() => {
        if (copiedAddressData.ward && wardInput) {
          wardInput.value = copiedAddressData.ward;
          wardInput.dispatchEvent(new Event('input', { bubbles: true }));
          wardInput.dispatchEvent(new Event('change', { bubbles: true }));
          if (copiedAddressData.provinceSetup && wardInput._addressSetup) {wardInput._addressSetup.selectedWard = copiedAddressData.provinceSetup.selectedWard;}
          if (villageInput) {villageInput.disabled = false;}
        }
        
        setTimeout(() => {
          if (copiedAddressData.village && villageInput) {
            villageInput.value = copiedAddressData.village;
            villageInput.dispatchEvent(new Event('input', { bubbles: true }));
            villageInput.dispatchEvent(new Event('change', { bubbles: true }));
          }
          showSuccess('Đã dán địa chỉ');
        }, 100);
      }, 100);
    }
  });
  
  setTimeout(() => {
    let savedState = {};
    try {
      const saved = sessionStorage.getItem('toggledOldFields');
      if (saved) {
        savedState = JSON.parse(saved);
        Object.assign(toggledOldFieldsState, savedState);
      }
    } catch (err) {
      console.warn('Could not restore toggle state:', err);
    }
    
    document.querySelectorAll('.field-wrapper').forEach(wrapper => {
      const fieldName = wrapper.getAttribute('data-field-name');
      if (!fieldName) return;
      const isOldField = fieldName.match(/^(Noi_tt_c|Dchi_dat_c)(\d*)$/);
      if (!isOldField) return;
      const parentCell = wrapper.closest('.form-cell');
      if (toggledOldFieldsState[fieldName] === true) {
        wrapper.style.display = '';
        wrapper.classList.remove('hidden-field');
        if (parentCell) {
          parentCell.style.display = '';
          parentCell.classList.remove('hidden-field-cell');
        }
        const baseFieldName = fieldName.replace(/_c(\d*)$/, '_m$1');
        const btn = document.querySelector(`.toggle-old-field-btn[data-old-field="${fieldName}"]`);
        if (btn) {
          btn.innerHTML = '➖';
          btn.style.background = '#F44336';
          btn.title = 'Ẩn trường cũ';
        }
      } else {
        wrapper.style.display = 'none';
        wrapper.classList.add('hidden-field');
        if (parentCell) {
          parentCell.style.display = 'none';
          parentCell.classList.add('hidden-field-cell');
        }
        toggledOldFieldsState[fieldName] = false;
        const btn = document.querySelector(`.toggle-old-field-btn[data-old-field="${fieldName}"]`);
        if (btn) {
          btn.innerHTML = '➕';
          btn.style.background = '#9E9E9E';
          btn.title = 'Hiện trường cũ';
        }
      }
    });
  }, 100);
}

window.setupAddressCopyPaste = setupAddressCopyPaste;
window.setupEditableSelectInput = setupEditableSelectInput;
window.setupCustomSelectInput = setupCustomSelectInput;

function setupTongStAutoUpdate() {
  const cleanupBag = createSetupRegistry(window, '_tongStAutoUpdateRegistry');
  if (!cleanupBag) return;
  const slFields = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLO'];
  const slPattern = /^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLO)(\d*)$/;
  const SCALE = 10000;
  const toScaledInt = (value) => {
    const normalized = String(value || '').trim().replace(/,/g, '.');
    const numeric = Number(normalized);
    return Number.isFinite(numeric) ? Math.round(numeric * SCALE) : 0;
  };
  const fromScaledInt = (value) => (value / SCALE).toString();
  
  function updateTongSt(suffix) {
    const tongStKey = suffix ? `Tong_st${suffix}` : 'Tong_st';
    const input = document.querySelector(`[data-ph="${tongStKey}"]`);
    if (!input) return;
    const values = [];
    let hasAnyFieldWithValue = false;
    slFields.forEach(f => {
      const fieldKey = suffix ? f + suffix : f;
      const el = document.querySelector(`[data-ph="${fieldKey}"]`);
      if (el && el.value) {
        hasAnyFieldWithValue = true;
        const vInt = toScaledInt(el.value);
        if (vInt > 0) values.push(vInt);
      }
    });
    
    if (hasAnyFieldWithValue) {
      const totalInt = values.reduce((acc, n) => acc + n, 0);
      input.value = totalInt > 0 ? fromScaledInt(totalInt) : '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  
  const handleInput = (e) => {
    const ph = e.target?.getAttribute?.('data-ph');
    if (!ph?.match(slPattern)) return;
    const match = ph.match(slPattern);
    const suffix = match ? match[2] || '' : '';
    setTimeout(() => updateTongSt(suffix), 0);
  };
  
  document.addEventListener('input', handleInput);
  document.addEventListener('blur', handleInput, true);
  cleanupBag.add(() => {
    document.removeEventListener('input', handleInput);
    document.removeEventListener('blur', handleInput, true);
  });

  function recalculateAll() {
    const suffixes = new Set();
    document.querySelectorAll('input[data-ph]').forEach(el => {
      const ph = el.getAttribute('data-ph');
      const match = ph?.match(slPattern);
      if (match) {
        const suffix = match[2] || '';
        suffixes.add(suffix);
      }
    });
    suffixes.forEach(updateTongSt);
  }

  ['form-rendered', 'subgroup-added', 'data-filled'].forEach(e => {
    const handler = () => recalculateAll();
    window.addEventListener(e, handler);
    cleanupBag.add(() => window.removeEventListener(e, handler));
  });
  const timer = setTimeout(recalculateAll, 100);
  cleanupBag.add(() => clearTimeout(timer));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupTongStAutoUpdate);
} else {
  setupTongStAutoUpdate();
}

window.setupTongStAutoUpdate = setupTongStAutoUpdate;

function setupGlobalTrimHandler() {
  const cleanupBag = createSetupRegistry(window, '_globalTrimRegistry');
  if (!cleanupBag) return;
  const onBlur = (e) => {
    const target = e.target;
    if ((target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') && 
        target.type !== 'checkbox' && 
        target.type !== 'radio' && 
        target.type !== 'file' &&
        target.type !== 'hidden' &&
        typeof target.value === 'string') {
      const trimmed = target.value.trim();
      if (target.value !== trimmed) {
        target.value = trimmed;
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  };
  document.addEventListener('blur', onBlur, true);
  cleanupBag.add(() => document.removeEventListener('blur', onBlur, true));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupGlobalTrimHandler);
} else {
  setupGlobalTrimHandler();
}

function setupAreaComparisonAutoUpdate() {
  const cleanupBag = createSetupRegistry(window, '_areaComparisonRegistry');
  if (!cleanupBag) return;
  const multiplier = 10000;
  const parseNumeric = (value) => {
    const normalized = String(value || '0').replace(/,/g, '');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const findField = (name) => document.querySelector(`[data-ph="${name}"]`) || document.querySelector(`[data-field-name="${name}"]`);
  const applyValue = (el, value) => {
    if (!el || el.value === value) return;
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const compareAndUpdateAreas = (suffix = '') => {
    const sName = suffix ? `S${suffix}` : 'S';
    const dtichName = suffix ? `DTich_dat_c${suffix}` : 'DTich_dat_c';
    const tangName = suffix ? `Tang_giamDT${suffix}` : 'Tang_giamDT';
    const tgiamName = suffix ? `DTich_Tgiam${suffix}` : 'DTich_Tgiam';
    const sField = findField(sName);
    const dtichField = findField(dtichName);
    const tangField = findField(tangName);
    const tgiamField = findField(tgiamName);
    if (!sField || !dtichField || !tangField || !tgiamField) return;
    const sVal = parseNumeric(sField.value);
    const dtichVal = parseNumeric(dtichField.value);
    if (!sVal || !dtichVal) {
      applyValue(tangField, '');
      applyValue(tgiamField, '');
      return;
    }

    const diffInt = Math.round(dtichVal * multiplier) - Math.round(sVal * multiplier);
    if (diffInt === 0) {
      applyValue(tangField, '');
      applyValue(tgiamField, '');
    } else if (diffInt > 0) {
      applyValue(tangField, 'Giảm');
      applyValue(tgiamField, (diffInt / multiplier).toString());
    } else {
      applyValue(tangField, 'Tăng');
      applyValue(tgiamField, (-diffInt / multiplier).toString());
    }
  };

  const updateAllPairs = () => {
    const suffixes = new Set();
    document.querySelectorAll('[data-ph], [data-field-name]').forEach(el => {
      const ph = String(el.getAttribute('data-ph') || el.getAttribute('data-field-name') || '');
      const m = ph.match(/^(S|DTich_dat_c|Tang_giamDT|DTich_Tgiam)(?:_?(\d+))?$/);
      if (m) suffixes.add(m[2] || '');
    });
    suffixes.forEach(suffix => compareAndUpdateAreas(suffix));
  };

  const scheduleUpdate = () => {
    clearTimeout(window._areaComparisonTimer);
    window._areaComparisonTimer = setTimeout(updateAllPairs, 0);
  };

  const handleEvent = (e) => {
    const ph = String(e.target?.getAttribute?.('data-ph') || e.target?.getAttribute?.('data-field-name') || '');
    if (/^(S|DTich_dat_c)(?:_?\d+)?$/.test(ph)) scheduleUpdate();
  };

  document.addEventListener('input', handleEvent);
  document.addEventListener('change', handleEvent);
  document.addEventListener('blur', handleEvent, true);
  cleanupBag.add(() => {
    document.removeEventListener('input', handleEvent);
    document.removeEventListener('change', handleEvent);
    document.removeEventListener('blur', handleEvent, true);
    clearTimeout(window._areaComparisonTimer);
  });

  const observer = new MutationObserver(scheduleUpdate);
  observer.observe(document.body, { childList: true, subtree: true });
  cleanupBag.add(() => observer.disconnect());

  scheduleUpdate();
}

function setupTotalAreaAutoUpdate() {
  const cleanupBag = createSetupRegistry(window, '_totalAreaRegistry');
  if (!cleanupBag) return;
  const dtichDatCPattern = /^DTich_dat_c(\d*)$/;
  const dtichDatMPattern = /^S(\d*)$/;
  const SCALE = 10000;
  const toScaledInt = (value) => {
    const normalized = String(value || '').trim().replace(/,/g, '');
    if (!normalized) return 0;
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) return 0;
    return Math.round(parsed * SCALE);
  };
  const fromScaledInt = (value) => (value / SCALE).toString();
  const calculateTotalAreas = () => {
    let totalCInt = 0;
    let hasValueC = false;
    document.querySelectorAll('input[data-ph^="DTich_dat_c"]').forEach(el => {
      const ph = el.getAttribute('data-ph');
      if (ph && ph.match(dtichDatCPattern)) {
        const valInt = toScaledInt(el.value);
        if (valInt > 0) {
          totalCInt += valInt;
          hasValueC = true;
        }
      }
    });

    let totalMInt = 0;
    let hasValueM = false;
    document.querySelectorAll('input[data-ph]').forEach(el => {
      const ph = el.getAttribute('data-ph');
      if (ph && ph.match(dtichDatMPattern) && !ph.match(/^S[A-Z]/)) {
        const valInt = toScaledInt(el.value);
        if (valInt > 0) {
          totalMInt += valInt;
          hasValueM = true;
        }
      }
    });

    const dtichTongC = document.querySelector('[data-ph="TDTich_dat_c"]');
    if (dtichTongC) {
      const newValue = hasValueC ? fromScaledInt(totalCInt) : '';
      if (dtichTongC.value !== newValue) {
        dtichTongC.value = newValue;
        dtichTongC.dispatchEvent(new Event('input', { bubbles: true }));
        dtichTongC.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    const dtichTongM = document.querySelector('[data-ph="TDTich_dat"]');
    if (dtichTongM) {
      const newValue = hasValueM ? fromScaledInt(totalMInt) : '';
      if (dtichTongM.value !== newValue) {
        dtichTongM.value = newValue;
        dtichTongM.dispatchEvent(new Event('input', { bubbles: true }));
        dtichTongM.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    const tangGiamDTT = document.querySelector('[data-ph="Tgiam_TDTich"]');
    const dtichTgiamT = document.querySelector('[data-ph="TDTich_TG"]');

    if (tangGiamDTT && dtichTgiamT && hasValueC && hasValueM) {
      const diffInt = totalCInt - totalMInt;
      let tangValue = '';
      let tgiamValue = '';
      
      if (diffInt !== 0) {
        tangValue = diffInt > 0 ? 'Giảm' : 'Tăng';
        tgiamValue = fromScaledInt(Math.abs(diffInt));
      }
      
      if (tangGiamDTT.value !== tangValue) {
        tangGiamDTT.value = tangValue;
        tangGiamDTT.dispatchEvent(new Event('input', { bubbles: true }));
        tangGiamDTT.dispatchEvent(new Event('change', { bubbles: true }));
      }
      
      if (dtichTgiamT.value !== tgiamValue) {
        dtichTgiamT.value = tgiamValue;
        dtichTgiamT.dispatchEvent(new Event('input', { bubbles: true }));
        dtichTgiamT.dispatchEvent(new Event('change', { bubbles: true }));
      }
    } else if (tangGiamDTT && dtichTgiamT && (!hasValueC || !hasValueM)) {
      if (tangGiamDTT.value !== '') {
        tangGiamDTT.value = '';
        tangGiamDTT.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (dtichTgiamT.value !== '') {
        dtichTgiamT.value = '';
        dtichTgiamT.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
  };

  const handleEvent = (e) => {
    const ph = e.target?.getAttribute?.('data-ph');
    if (!ph) return;
    const matchC = ph.match(dtichDatCPattern);
    const matchM = ph.match(dtichDatMPattern) && !ph.match(/^S[A-Z]/);
    if (matchC || matchM) {
      const timer = setTimeout(calculateTotalAreas, 0);
      cleanupBag.add(() => clearTimeout(timer));
    }
  };

  const onInput = (e) => handleEvent(e);
  const onBlur = (e) => handleEvent(e);
  document.addEventListener('input', onInput);
  document.addEventListener('blur', onBlur, true);
  cleanupBag.add(() => {
    document.removeEventListener('input', onInput);
    document.removeEventListener('blur', onBlur, true);
  });

  const onFormEvent = () => setTimeout(calculateTotalAreas, 100);
  ['form-rendered', 'subgroup-added', 'data-filled'].forEach(eventName => {
    window.addEventListener(eventName, onFormEvent);
    cleanupBag.add(() => window.removeEventListener(eventName, onFormEvent));
  });

  const timer = setTimeout(calculateTotalAreas, 100);
  cleanupBag.add(() => clearTimeout(timer));
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupTotalAreaAutoUpdate);
} else {
  setupTotalAreaAutoUpdate();
}

window.setupTotalAreaAutoUpdate = setupTotalAreaAutoUpdate;
function setupMeasurementPriceAutoUpdate() {
  const cleanupBag = createSetupRegistry(window, '_measurementPriceRegistry');
  if (!cleanupBag) return;
  const measurementPriceState = window._measurementPriceState || (window._measurementPriceState = { lastCTDVBySuffix: {}, lastThueBySuffix: {}, lastGTTTBySuffix: {} });

  const slFields = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLK', 'SLO'];
  const slPattern = /^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLK|SLO)(\d*)$/;
  const SCALE = 10000;

  const parseNumeric = (value) => {
    const raw = String(value ?? '0').trim();
    if (!raw) return 0;
    const hasComma = raw.includes(',');
    const hasDot = raw.includes('.');
    let normalized = raw;
    if (hasComma && hasDot) {
      normalized = raw.lastIndexOf(',') > raw.lastIndexOf('.')
        ? raw.replace(/\./g, '').replace(/,/g, '.')
        : raw.replace(/,/g, '');
    } else if (hasComma) {
      normalized = raw.replace(/,/g, '.');
    } else {
      normalized = raw;
    }
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const toScaledInt = (value) => {
    const parsed = parseNumeric(value);
    return Number.isFinite(parsed) ? Math.round(parsed * SCALE) : 0;
  };

  const fromScaledInt = (value) => value / SCALE;

  const formatNumber = (value) => {
    if (!Number.isFinite(value)) return '';
    const rounded = Math.round(value * SCALE) / SCALE;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(/0+$/, '').replace(/\.$/, '');
  };

  const getField = (base, suffix = '') => document.querySelector(`[data-ph="${suffix ? base + suffix : base}"]`);

  const setFieldValue = (el, value, eventType = 'input') => {
    if (!el || el.value === value) return;
    el.value = value;
    el.dispatchEvent(new Event(eventType, { bubbles: true }));
    if (eventType !== 'change') el.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const syncVietnameseText = (field, value) => {
    const txtField = getField(`${field}TXT`, '');
    if (txtField && window.numberToVietnameseWords) {
      txtField.value = value ? window.numberToVietnameseWords(String(value)) : '';
    }
  };

  const calculateGTTTFromCTDV = (suffix = '', ctdvOverride = null, thueOverride = null) => {
    const ctdv = getField('CTDV', suffix);
    const thue = getField('Thue', suffix);
    const gttt = getField('GTTT', suffix);
    const thueVnd = getField('ThueVND', suffix);
    if (!gttt) return;
    const lastCTDV = measurementPriceState.lastCTDVBySuffix[suffix] || 0;
    const currentCTDV = ctdvOverride !== null && ctdvOverride !== undefined ? parseNumeric(ctdvOverride) : parseNumeric(ctdv?.value);
    const ctdvValue = currentCTDV > 0 ? currentCTDV : lastCTDV;
    if (ctdvValue > 0) measurementPriceState.lastCTDVBySuffix[suffix] = ctdvValue;
    const rawThueValue = thueOverride !== null && thueOverride !== undefined ? String(thueOverride).trim() : String(thue?.value ?? '').trim();
    const thuePercent = rawThueValue === '' ? 0 : Math.max(0, Math.min(100, parseNumeric(rawThueValue)));
    const thueRate = thuePercent / 100;
    const thueValue = ctdvValue * thueRate;
    const gtttValue = ctdvValue + thueValue;
    const prevThue = measurementPriceState.lastThueBySuffix[suffix];
    const prevGTTT = measurementPriceState.lastGTTTBySuffix[suffix];
    const nextThue = Number(thuePercent.toFixed(4));
    const nextGTTT = formatNumber(gtttValue);
    const shouldUpdate = prevThue !== nextThue || prevGTTT !== nextGTTT;
    if (!shouldUpdate) return;
    
    measurementPriceState.lastThueBySuffix[suffix] = nextThue;
    measurementPriceState.lastGTTTBySuffix[suffix] = nextGTTT;
    setFieldValue(thueVnd, formatNumber(thueValue));
    syncVietnameseText('ThueVND', formatNumber(thueValue));
    setFieldValue(gttt, nextGTTT, 'blur');
    syncVietnameseText('GTTT', nextGTTT);
  };

  const updateMeasurementPrices = (suffix = '') => {
    if (!window.measurementPriceManager) {
      return;
    }
    
    if (!window.measurementPriceManager.priceData) {
      if (!window.measurementPriceManager.dataLoaded) {
        window.measurementPriceManager.loadPriceData().then(() => {
          updateMeasurementPrices(suffix);
        }).catch(err => {
          console.error('Failed to load measurement price data:', err);
        });
      }
      return;
    }
    
    const addressMKey = suffix ? `Dchi_dat_m${suffix}` : 'Dchi_dat_m';
    const addressGroup = document.querySelector(`.address-group[data-ph="${addressMKey}"]`) || document.getElementById(`${addressMKey.replace(/[^a-zA-Z0-9]/g, '_')}_address_group`);
    if (!addressGroup) return;
    const groupBaseId = addressGroup.id.replace('_address_group', '');
    const provinceInput = document.getElementById(`${groupBaseId}_province`);
    const wardInput = document.getElementById(`${groupBaseId}_ward`);
    const villageInput = document.getElementById(`${groupBaseId}_village`);
    if (!provinceInput?.value || !wardInput?.value) return;
    const provinceValue = provinceInput.value.trim();
    const wardValue = wardInput.value.trim();
    const villageValue = villageInput?.value?.trim() || '';
    const addressValue = [provinceValue, wardValue, villageValue].filter(Boolean).join(', ');
    const normalize = (v) => window.measurementPriceManager.normalizeAddressText?.(v) || String(v || '').toLowerCase();
    const provinceText = normalize(provinceValue);
    const wardText = normalize(wardValue);
    const allAreas = window.measurementPriceManager.getAllAreas?.() || [];
    let areaInfo = allAreas.find(area => {
      if (!area?.name || !area?.province) return false;
      const areaProvinceText = normalize(area.province);
      const areaWardText = normalize(area.name);
      const provinceMatch = areaProvinceText === provinceText;
      const wardMatch = areaWardText === wardText;
      return provinceMatch && wardMatch;
    });

    if (!areaInfo) {
      areaInfo = allAreas.find(area => {
        if (!area?.name || !area?.province) return false;
        const areaProvinceText = normalize(area.province);
        const areaWardText = normalize(area.name);
        const provinceMatch = areaProvinceText === provinceText || areaProvinceText.includes(provinceText) || provinceText.includes(areaProvinceText);
        const wardMatch = areaWardText === wardText || areaWardText.includes(wardText) || wardText.includes(areaWardText);
        return provinceMatch && wardMatch;
      });
    }
    if (!areaInfo) return;

    const hskvInput = getField('HSKV', suffix);
    setFieldValue(hskvInput, String(areaInfo.HSKV ?? ''), 'input');

    const quantityData = {};
    let hasAnyQuantity = false;
    slFields.forEach(field => {
      const input = getField(field, suffix);
      const value = parseNumeric(input?.value);
      quantityData[field] = value;
      if (value > 0) hasAnyQuantity = true;
    });
    if (!hasAnyQuantity) return;

    let ctdvScaled = 0;
    const priceDetails = {};
    slFields.forEach(field => {
      const quantity = parseNumeric(quantityData[field]);
      const unitPrice = parseNumeric(areaInfo.prices?.[field] || 0);
      const totalPrice = quantity * unitPrice;
      const vndFieldName = `${field}${suffix}VND`;
      const txtFieldName = `${field}${suffix}TXT`;
      const vndField = getOrCreateHiddenField(vndFieldName);
      const txtField = getOrCreateHiddenField(txtFieldName);
      
      setFieldValue(vndField, totalPrice > 0 ? formatNumber(totalPrice) : '', 'input');
      setFieldValue(txtField, unitPrice > 0 ? formatNumber(unitPrice) : '', 'input');
      priceDetails[`${field}VND`] = totalPrice;
      priceDetails[`${field}TXT`] = unitPrice;
      
      if (quantity > 0 && unitPrice > 0) {
        const lineScaled = Math.round(quantity * unitPrice * SCALE);
        ctdvScaled += lineScaled;
      }
    });
    const ctdvValue = fromScaledInt(ctdvScaled);
    const ctdvInput = getField('CTDV', suffix);
    const nextCTDV = formatNumber(ctdvValue);
    const prevCTDV = measurementPriceState.lastCTDVBySuffix[suffix] ? formatNumber(measurementPriceState.lastCTDVBySuffix[suffix]) : '';
    if (prevCTDV !== nextCTDV) {
      setFieldValue(ctdvInput, nextCTDV, 'blur');
      syncVietnameseText('CTDV', nextCTDV);
      measurementPriceState.lastCTDVBySuffix[suffix] = ctdvValue;
    }
    calculateGTTTFromCTDV(suffix, ctdvValue, getField('Thue', suffix)?.value);
  };

  const scheduleUpdate = (fn, delay = 0) => {
    const timer = setTimeout(fn, delay);
    cleanupBag.add(() => clearTimeout(timer));
  };

  const handleInputEvent = (e) => {
    const ph = e.target?.getAttribute?.('data-ph');
    if (!ph) return;
    const slMatch = ph.match(slPattern);
    if (slMatch) {
      scheduleUpdate(() => updateMeasurementPrices(slMatch[2] || ''), 100);
      return;
    }
    const thueMatch = ph.match(/^Thue(\d*)$/);
    if (thueMatch) scheduleUpdate(() => {
      const suffix = thueMatch[1] || '';
      const ctdv = getField('CTDV', suffix);
      const ctdvValue = ctdv ? parseNumeric(ctdv.value) : (measurementPriceState.lastCTDVBySuffix[suffix] || 0);
      const thueValue = Math.max(0, Math.min(100, parseNumeric(e.target?.value)));
      calculateGTTTFromCTDV(suffix, ctdvValue, thueValue);
    }, 100);
  };

  const handleAddressChange = (e, delay = 200) => {
    const target = e.target;
    if (!target?.id) return;
    const match = target.id.match(/^(.+)_(province|district|ward)$/);
    if (!match) return;
    const addressGroup = document.getElementById(`${match[1]}_address_group`);
    if (!addressGroup) return;
    const ph = addressGroup.getAttribute('data-ph');
    const phMatch = ph?.match(/^(Dchi_dat_m)(\d*)$/);
    const suffix = phMatch ? (phMatch[2] || '') : '';
    scheduleUpdate(() => updateMeasurementPrices(suffix), delay);
  };

  document.addEventListener('input', handleInputEvent);
  document.addEventListener('change', e => {
    handleInputEvent(e);
    handleAddressChange(e, e.target?.id?.endsWith('_ward') ? 200 : 500);
  });
  document.addEventListener('blur', e => {
    handleInputEvent(e);
    handleAddressChange(e, 200);
  }, true);
  cleanupBag.add(() => {
    document.removeEventListener('input', handleInputEvent);
    document.removeEventListener('change', handleInputEvent);
    document.removeEventListener('blur', handleInputEvent, true);
  });

  const recalculateAll = () => {
    const suffixes = new Set();
    document.querySelectorAll('input[data-ph], textarea[data-ph]').forEach(el => {
      const ph = el.getAttribute('data-ph');
      const slMatch = ph?.match(slPattern);
      if (slMatch) suffixes.add(slMatch[2] || '');
      const addrMatch = ph?.match(/^(Dchi_dat_m)(\d*)$/);
      if (addrMatch) suffixes.add(addrMatch[2] || '');
    });
    suffixes.forEach(suffix => updateMeasurementPrices(suffix));
  };

  ['form-rendered', 'subgroup-added', 'data-filled'].forEach(eventName => {
    const handler = () => recalculateAll();
    window.addEventListener(eventName, handler);
    cleanupBag.add(() => window.removeEventListener(eventName, handler));
  });

  const timer = setTimeout(recalculateAll, 500);
  cleanupBag.add(() => clearTimeout(timer));
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupMeasurementPriceAutoUpdate);
} else {
  setupMeasurementPriceAutoUpdate();
}

window.setupMeasurementPriceAutoUpdate = setupMeasurementPriceAutoUpdate;

function setupPriceLandAutoUpdate() {
  const cleanupBag = createSetupRegistry(window, '_priceLandRegistry');
  if (!cleanupBag) return;

  const formatPriceChip = (lp) => {
    const position = lp.position || 1;
    const price = lp[`vt${position}`] || 0;
    const formattedPrice = window.formatWithCommas ? window.formatWithCommas(price.toString()).replace(/,/g, '.') : price;
    return { text: `VT${position}:${formattedPrice}`, html: `<div class="price-land-chip" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; background: var(--accent-green); color: white; border-radius: 12px; font-size: 0.75em; white-space: nowrap; flex: 1; justify-content: center;">
      <span style="font-weight: 600;">VT${position}:</span>
      <span style="font-weight: 500;">${formattedPrice}</span>
    </div>` };
  };

  const updatePriceDisplay = (landPrices, input, displayContainer) => {
    if (!landPrices?.length) {
      input.value = '';
      displayContainer.innerHTML = '<span class="price-land-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Chưa có giá</span>';
      return;
    }
    const chips = landPrices.map(formatPriceChip);
    input.value = chips.map(c => c.text).join('|');
    displayContainer.innerHTML = chips.map(c => c.html).join('');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const updatePriceFromLandPriceRef = (landPriceRefPh, priceLandPh) => {
    const priceLandInput = document.querySelector(`[data-ph="${priceLandPh}"]`);
    const displayContainer = priceLandInput ? document.getElementById(`${priceLandInput.id}_display`) : null;
    if (!priceLandInput || !displayContainer) return;
    const landPriceRefInput = document.querySelector(`[data-ph="${landPriceRefPh}"]`);
    if (!landPriceRefInput) return;
    try {
      const landPrices = landPriceRefInput.dataset.landPriceData ? JSON.parse(landPriceRefInput.dataset.landPriceData) : null;
      updatePriceDisplay(landPrices, priceLandInput, displayContainer);
    } catch (e) {
      console.error('Error updating price_land field:', e);
      updatePriceDisplay(null, priceLandInput, displayContainer);
    }
  };

  const updatePriceLandField = (landPriceRefPh, suffix = '') => {
    if (!window.landPriceManager) return console.warn('landPriceManager not available');
    const match = landPriceRefPh.replace(suffix, '').match(/^[A-Z]+_(.+)$/);
    if (match) updatePriceFromLandPriceRef(landPriceRefPh, suffix ? `Gia1m2_${match[1]}${suffix}` : `Gia1m2_${match[1]}`);
  };

  const observer = new MutationObserver((mutations) => {
    mutations.forEach(mutation => {
      if (mutation.type === 'attributes' && mutation.attributeName === 'data-land-price-data') {
        const ph = mutation.target.getAttribute('data-ph');
        if (ph) {
          const match = ph.match(/^(.+?)(\d*)$/);
          updatePriceLandField(ph, match?.[2] || '');
        }
      }
    });
  });

  document.querySelectorAll('input[data-type="land_price_ref"]').forEach(input => {
    observer.observe(input, { attributes: true, attributeFilter: ['data-land-price-data'] });
    const ph = input.getAttribute('data-ph');
    if (ph && input.dataset.landPriceData) {
      const match = ph.match(/^(.+?)(\d*)$/);
      updatePriceLandField(ph, match?.[2] || '');
    }
  });
  cleanupBag.add(() => observer.disconnect());

  const onChange = (e) => {
    if (e.target?.getAttribute?.('data-type') === 'land_price_ref') {
      const ph = e.target.getAttribute('data-ph');
      if (ph) {
        const match = ph.match(/^(.+?)(\d*)$/);
        const timer = setTimeout(() => updatePriceLandField(ph, match?.[2] || ''), 100);
        cleanupBag.add(() => clearTimeout(timer));
      }
    }
  };
  document.addEventListener('change', onChange);
  cleanupBag.add(() => document.removeEventListener('change', onChange));

  const recalculateAll = () => {
    document.querySelectorAll('input[data-type="land_price_ref"]').forEach(input => {
      const ph = input.getAttribute('data-ph');
      if (ph && input.dataset.landPriceData) {
        const match = ph.match(/^(.+?)(\d*)$/);
        updatePriceLandField(ph, match?.[2] || '');
      }
    });
  };

  ['form-rendered', 'subgroup-added', 'data-filled'].forEach(eventName => {
    const handler = () => recalculateAll();
    window.addEventListener(eventName, handler);
    cleanupBag.add(() => window.removeEventListener(eventName, handler));
  });

  const timer = setTimeout(recalculateAll, 500);
  cleanupBag.add(() => clearTimeout(timer));
}

function restoreLandPriceDisplays() {
  const formatPriceChip = (lp) => {
    const position = lp.position || 1;
    const price = lp[`vt${position}`] || 0;
    const formattedPrice = window.formatWithCommas ? window.formatWithCommas(price.toString()).replace(/,/g, '.') : price;
    return `VT${position}:${formattedPrice}`;
  };
  
  const createPriceChipHtml = (lp) => {
    const position = lp.position || 1;
    const price = lp[`vt${position}`] || 0;
    const formattedPrice = window.formatWithCommas ? window.formatWithCommas(price.toString()).replace(/,/g, '.') : price;
    return `<div class="price-land-chip" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; background: var(--accent-green); color: white; border-radius: 12px; font-size: 0.75em; white-space: nowrap; flex: 1; justify-content: center;">
      <span style="font-weight: 600;">VT${position}:</span>
      <span style="font-weight: 500;">${formattedPrice}</span>
    </div>`;
  };
  
  const placeholder = (type) => `<span class="${type}-placeholder" style="color: var(--text-secondary); font-size: 0.${type === 'land-price-ref' ? '8' : '9'}em;">${type === 'land-price-ref' ? 'Click để chọn từ bảng giá đất...' : 'Chưa có giá'}</span>`;
  
  document.querySelectorAll('input[data-type="land_price_ref"]').forEach(input => {
    const displayContainer = document.getElementById(`${input.id}_display`);
    if (!displayContainer || !input.value) return;
    
    try {
      let dataArray = [];
      if (input.value.startsWith('[')) {
        const parsed = JSON.parse(input.value);
        if (parsed.length > 0) {
          dataArray = typeof parsed[0] === 'string' 
            ? parsed.map((id, index) => ({ id, position: index + 1 }))
            : parsed[0].id ? parsed : [];
        }
      } else if (input.value.startsWith('lp_')) {
        dataArray = [{ id: input.value, position: 1 }];
      }
      
      const landPrices = dataArray.map(item => {
        const lp = window.landPriceManager?.getLandPriceById(item.id);
        return lp ? { ...lp, position: item.position } : null;
      }).filter(Boolean);
      
      if (landPrices.length > 0) {
        input.dataset.landPriceData = JSON.stringify(landPrices);
        displayContainer.innerHTML = landPrices.map((lp, index) => {
          const text = window.getLandPriceDescription ? window.getLandPriceDescription(lp) : (lp.subUnit || 'Đất NN');
          const position = lp.position || 1;
          return `<div class="land-price-chip">
            <span style="font-weight: 600;">VT${position}:</span>
            <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
            <button onclick="event.stopPropagation(); window.removeLandPriceChipByIndex('${input.id}', ${index})" class="chip-delete-btn" title="Xóa vị trí này">×</button>
          </div>`;
        }).join('');
      } else {
        displayContainer.innerHTML = placeholder('land-price-ref');
      }
    } catch (e) {
      displayContainer.innerHTML = placeholder('land-price-ref');
    }
  });
  
  document.querySelectorAll('input[data-type="land_price_ref"]').forEach(landPriceRefInput => {
    const ph = landPriceRefInput.getAttribute('data-ph');
    if (!ph || !landPriceRefInput.dataset.landPriceData) return;
    const match = ph.replace(/\d*$/, '').match(/^[A-Z]+_(.+)$/);
    if (!match) return;
    const suffix = ph.match(/\d*$/)?.[0] || '';
    const priceLandPh = suffix ? `Gia1m2_${match[1]}${suffix}` : `Gia1m2_${match[1]}`;
    const priceLandInput = document.querySelector(`[data-ph="${priceLandPh}"]`);
    const displayContainer = priceLandInput ? document.getElementById(`${priceLandInput.id}_display`) : null;
    if (!priceLandInput || !displayContainer) return;
    
    try {
      const landPrices = JSON.parse(landPriceRefInput.dataset.landPriceData);
      if (!landPrices?.length) {
        priceLandInput.value = '';
        displayContainer.innerHTML = placeholder('price-land');
        return;
      }
      
      priceLandInput.value = landPrices.map(formatPriceChip).join('|');
      displayContainer.innerHTML = landPrices.map(createPriceChipHtml).join('');
    } catch (e) {
      priceLandInput.value = '';
      displayContainer.innerHTML = placeholder('price-land');
    }
  });
}

window.restoreLandPriceDisplays = restoreLandPriceDisplays;

if (typeof MutationObserver !== 'undefined') {
  const displayObserver = new MutationObserver((mutations) => {
    mutations.forEach(mutation => {
      if (mutation.type === 'childList' && mutation.target.classList) {
        const isLandPriceRef = mutation.target.classList.contains('land-price-ref-chips-container');
        const isPriceLand = mutation.target.classList.contains('price-land-display-container');
        if (isLandPriceRef || isPriceLand) {
          const hasPlaceholder = mutation.target.querySelector('.land-price-ref-placeholder, .price-land-placeholder');
          const hasNoChips = !mutation.target.querySelector('.land-price-chip, .price-land-chip');
          if (hasPlaceholder && hasNoChips) {
            const containerId = mutation.target.id;
            const inputId = containerId.replace('_display', '');
            const input = document.getElementById(inputId);
            if (input && input.value && input.value.trim() !== '') {
              setTimeout(() => {
                if (window.restoreLandPriceDisplays) {window.restoreLandPriceDisplays();}
              }, 50);
            }
          }
        }
      }
    });
  });
  
  const observeDisplayContainers = () => {
    document.querySelectorAll('.land-price-ref-chips-container, .price-land-display-container').forEach(container => {
      displayObserver.observe(container, { childList: true, subtree: false });
    });
  };
  
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', observeDisplayContainers);
  } else {
    observeDisplayContainers();
  }
  window.addEventListener('form-rendered', observeDisplayContainers);
  window.addEventListener('subgroup-added', observeDisplayContainers);
}

function setupMultiDateField(containerId, hiddenInputId, ph) {
  const container = document.getElementById(containerId);
  const hiddenInput = document.getElementById(hiddenInputId);
  const chipsContainer = document.getElementById(`${hiddenInputId}_chips`);
  const dateInput = document.getElementById(`${hiddenInputId}_input`);
  const addBtn = document.getElementById(`${hiddenInputId}_addBtn`);
  if (!container || !hiddenInput || !chipsContainer || !dateInput || !addBtn) return;
  const cleanupBag = createSetupRegistry(container, '_multiDateRegistry');
  if (!cleanupBag) return;
  let dates = [];
  let renderToken = 0;
  const renderChips = () => {
    const token = ++renderToken;
    chipsContainer.innerHTML = '';
    dates.forEach((date, index) => {
      const chip = document.createElement('div');
      chip.className = 'multi-date-chip';
      chip.innerHTML = `<span>${date}</span><span class="multi-date-chip-remove" data-index="${index}">X</span>`;
      chipsContainer.appendChild(chip);
    });
    hiddenInput.value = JSON.stringify(dates);

    const onRemoveClick = (e) => {
      const removeBtn = e.target.closest('.multi-date-chip-remove');
      if (!removeBtn) return;
      const index = parseInt(removeBtn.dataset.index, 10);
      if (Number.isNaN(index)) return;
      if (token !== renderToken) return;
      dates.splice(index, 1);
      renderChips();
    };

    chipsContainer.addEventListener('click', onRemoveClick);
    cleanupBag.add(() => chipsContainer.removeEventListener('click', onRemoveClick));
  };

  const addDate = () => {
    const dateValue = dateInput.value.trim();
    if (!dateValue) return;
    if (dates.includes(dateValue)) {
      window.showWarning?.('Ngày này đã được thêm');
      return;
    }
    dates.push(dateValue);
    renderChips();
    dateInput.value = '';
    dateInput._flatpickr?.clear();
    addBtn.disabled = true;
  };

  const onAddClick = () => addDate();
  const onDateKeypress = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addDate();
    }
  };
  const onDateInput = () => { addBtn.disabled = !dateInput.value.trim(); };

  addBtn.addEventListener('click', onAddClick);
  dateInput.addEventListener('keypress', onDateKeypress);
  dateInput.addEventListener('input', onDateInput);
  cleanupBag.add(() => {
    addBtn.removeEventListener('click', onAddClick);
    dateInput.removeEventListener('keypress', onDateKeypress);
    dateInput.removeEventListener('input', onDateInput);
  });

  if (hiddenInput.value) {
    try {
      dates = JSON.parse(hiddenInput.value);
      if (!Array.isArray(dates)) dates = [];
    } catch (e) {
      dates = [];
    }
  }
  renderChips();
  addBtn.disabled = !dateInput.value.trim();

  container._multiDateCleanup = () => cleanupBag.dispose();
}
if (typeof window !== 'undefined') {window.setupMultiDateField = setupMultiDateField}

function setupAutoCalculation() {
  const cleanupBag = createSetupRegistry(window, '_autoCalculationRegistry');
  if (!cleanupBag) return;
  const slPattern = /^(Slan_Bthuong|Stien_Dcoc)(\d*)$/;
  const handleValueChange = (target) => {
    const ph = target?.getAttribute?.('data-ph');
    if (!ph) return;
    const match = ph.match(slPattern);
    if (!match) return;
    const suffix = match[2] || '';
    const slanInput = document.querySelector(`[data-ph="Slan_Bthuong${suffix}"]`);
    const stienDcocInput = document.querySelector(`[data-ph="Stien_Dcoc${suffix}"]`);
    const stienBthuongInput = document.querySelector(`[data-ph="Stien_Bthuong${suffix}"]`);
    if (!slanInput || !stienDcocInput || !stienBthuongInput) return;
    const slan = parseFloat(String(slanInput.value || '0').replace(/,/g, '')) || 0;
    const stienDcoc = parseFloat(String(stienDcocInput.value || '0').replace(/,/g, '')) || 0;
    const result = preciseCalc.multiply(slan, stienDcoc);
    const stienBthuongTxtInput = document.querySelector(`[data-ph="Stien_Bthuong${suffix}TXT"]`);

    if (result > 0) {
      const formatted = result.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      stienBthuongInput.value = formatted;
      if (stienBthuongTxtInput && window.numberToVietnameseWords) {
        stienBthuongTxtInput.value = window.numberToVietnameseWords(result);
      }
      stienBthuongInput.dispatchEvent(new Event('input', { bubbles: true }));
      stienBthuongInput.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      stienBthuongInput.value = '';
      if (stienBthuongTxtInput) stienBthuongTxtInput.value = '';
    }
  };

  const onInput = (e) => handleValueChange(e.target);
  const onChange = (e) => handleValueChange(e.target);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
  cleanupBag.add(() => {
    document.removeEventListener('input', onInput);
    document.removeEventListener('change', onChange);
  });

  const recalculateAll = () => {
    const suffixes = new Set();
    document.querySelectorAll('input[data-ph^="Slan_Bthuong"], input[data-ph^="Stien_Dcoc"]').forEach(input => {
      const ph = input.getAttribute('data-ph');
      const match = ph?.match(slPattern);
      if (match) suffixes.add(match[2] || '');
    });
    suffixes.forEach(suffix => {
      const target = document.querySelector(`[data-ph="Slan_Bthuong${suffix}"]`) || document.querySelector(`[data-ph="Stien_Dcoc${suffix}"]`);
      if (target) handleValueChange(target);
    });
  };

  ['form-rendered', 'subgroup-added', 'data-filled'].forEach(eventName => {
    const handler = () => recalculateAll();
    window.addEventListener(eventName, handler);
    cleanupBag.add(() => window.removeEventListener(eventName, handler));
  });

  const timer = setTimeout(recalculateAll, 100);
  cleanupBag.add(() => clearTimeout(timer));
}
if (typeof window !== 'undefined') {window.setupAutoCalculation = setupAutoCalculation;}