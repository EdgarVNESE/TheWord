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

function cleanDecimalValue(value) {
  if (!value || value === '') return '';
  let cleaned = value.replace(/[^\d.,]/g, '').replace(/,/g, '.');
  const parts = cleaned.split('.');
  if (parts.length > 2) cleaned = parts[0] + '.' + parts.slice(1).join('');
  return cleaned;
}

function cleanNumberValue(value) {
  if (!value || value === '') return '';
  let cleaned = value.replace(/[^\d.,]/g, '');
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  if (hasComma && hasDot) {
    const commaPos = cleaned.indexOf(',');
    const dotPos = cleaned.indexOf('.');
    if (commaPos < dotPos) {
      cleaned = cleaned.replace(/,/g, '');
    } else {
      cleaned = cleaned.replace(/\./g, '');
    }
  }
  const parts = cleaned.split(/[.,]/);
  if (parts.length > 2) {
    const separator = hasComma && !hasDot ? ',' : (hasDot && !hasComma ? '.' : (cleaned.indexOf(',') < cleaned.indexOf('.') ? '.' : ','));
    cleaned = parts[0] + separator + parts.slice(1).join('');
  }
  return cleaned;
}

function setupDecimalInputHandlers(el, onBlurCallback) {
  const handleInput = (e) => {e.target.value = cleanDecimalValue(e.target.value);};
  const handleBlur = (e) => {
    let rawValue = cleanDecimalValue(e.target.value);
    if (!rawValue || rawValue === '.') {e.target.value = ''; onBlurCallback?.(''); return;}
    if (rawValue.endsWith('.')) rawValue = rawValue.slice(0, -1);
    e.target.value = rawValue;
    onBlurCallback?.(rawValue);
  };
  el.addEventListener("input", handleInput);
  el.addEventListener("focus", handleInput);
  el.addEventListener("blur", handleBlur);
}

function setupNumberOnlyInput(el) {
  const handleInput = (e) => {e.target.value = cleanNumberValue(e.target.value);};
  const handleBlur = (e) => {
    let rawValue = cleanNumberValue(e.target.value);
    if (!rawValue || rawValue === '.' || rawValue === ',') {e.target.value = ''; return;}
    if (rawValue.endsWith('.') || rawValue.endsWith(',')) {rawValue = rawValue.slice(0, -1);}
    e.target.value = rawValue;
  };
  el.addEventListener("input", handleInput);
  el.addEventListener("blur", handleBlur);
}

function setupNumericInput(el, maxLength) {
  const handleInput = (e) => {
    const v = window.REGEX_HELPERS.removeNonDigits(e.target.value).slice(0, maxLength);
    if (e.target.value !== v) {
      const pos = e.target.selectionStart - (e.target.value.length - v.length);
      e.target.value = v;
      e.target.selectionStart = e.target.selectionEnd = Math.max(0, pos);
    }
  };
  const handlePaste = (e) => {
    e.preventDefault();
    const text = window.REGEX_HELPERS.removeNonDigits((e.clipboardData || window.clipboardData).getData("text")).slice(0, maxLength);
    document.execCommand("insertText", false, text);
  };
  el.addEventListener("input", handleInput);
  el.addEventListener("paste", handlePaste);
}

function setInputValidation(el, isValid, message) {
  if (isValid) {
    el.style.borderColor = '';
    el.style.borderWidth = '';
    el.title = '';
  } else {
    el.style.borderColor = '#dc3545';
    el.style.borderWidth = '2px';
    el.title = message;
  }
}

function setInputWarning(el, message) { el.style.borderColor = '#ffa500'; el.title = message;}
function clearInputStyle(el) {el.style.borderColor = ''; el.title = '';}
function isValidEmail(email) {return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);}
function setupCCCDInput(el) {
  const handleInput = (e) => {
    let value = window.REGEX_HELPERS.removeNonDigits(e.target.value).slice(0, 12);
    e.target.value = value;
    if (value.length > 0 && !window.REGEX.CCCD_PATTERN.test(value)) {
      setInputWarning(e.target, 'CCCD phải là 9 hoặc 12 số');
    } else {
      clearInputStyle(e.target);
    }
  };
  const handleFocus = (e) => {e.target.value = window.REGEX_HELPERS.removeNonDigits(e.target.value);};
  const handleBlur = (e) => {
    let value = window.REGEX_HELPERS.removeNonDigits(e.target.value).slice(0, 12);
    if (!value) return;
    if (!window.REGEX.CCCD_PATTERN.test(value)) {
      setInputValidation(e.target, false, 'CCCD phải là 9 hoặc 12 số');
      return;
    }
    e.target.value = window.formatCCCD?.(value) || value;
    clearInputStyle(e.target);
  };
  el.addEventListener("input", handleInput);
  el.addEventListener("focus", handleFocus);
  el.addEventListener("blur", handleBlur);
  el.addEventListener("paste", (e) => {
    e.preventDefault();
    const text = window.REGEX_HELPERS.removeNonDigits((e.clipboardData || window.clipboardData).getData("text")).slice(0, 12);
    document.execCommand("insertText", false, text);
  });
}

function setupPhoneInput(el) {
  const handleInput = (e) => {e.target.value = window.REGEX_HELPERS.removeNonDigits(e.target.value).slice(0, 10);};
  const handleFocus = (e) => {e.target.value = window.REGEX_HELPERS.removeNonDigits(e.target.value);};
  const handleBlur = (e) => {
    let value = window.REGEX_HELPERS.removeNonDigits(e.target.value).slice(0, 10);
    if (!value) return;
    e.target.value = (window.REGEX.PHONE_PATTERN.test(value) && window.formatPhoneNumber) ? window.formatPhoneNumber(value) || value : value;
  };
  el.addEventListener("input", handleInput);
  el.addEventListener("focus", handleFocus);
  el.addEventListener("blur", handleBlur);
  el.addEventListener("paste", (e) => {
    e.preventDefault();
    const text = window.REGEX_HELPERS.removeNonDigits((e.clipboardData || window.clipboardData).getData("text")).slice(0, 10);
    document.execCommand("insertText", false, text);
  });
}

function setupMSTInput(el) {
  const getRawValue = (value) => window.REGEX_HELPERS.removeNonDigits(value).slice(0, 13);
  const handleInput = (e) => {
    let rawValue = getRawValue(e.target.value);
    e.target.value = rawValue;
    if (rawValue.length > 0 && !window.REGEX.MST_PATTERN.test(rawValue)) {
      setInputWarning(e.target, 'MST phải là 10, 12 hoặc 13 số');
    } else {
      clearInputStyle(e.target);
    }
  };

  const handleBlur = (e) => {
    let rawValue = getRawValue(e.target.value);
    if (!rawValue) return;
    if (!window.REGEX.MST_PATTERN.test(rawValue)) {
      setInputValidation(e.target, false, 'MST phải là 10, 12 hoặc 13 số');
      e.target.value = rawValue;
      return;
    }
    e.target.value = window.formatMST?.(rawValue) || rawValue;
    clearInputStyle(e.target);
  };
  el.addEventListener("input", handleInput);
  el.addEventListener("focus", (e) => e.target.value = getRawValue(e.target.value));
  el.addEventListener("blur", handleBlur);
  el.addEventListener("paste", (e) => {
    e.preventDefault();
    const text = getRawValue((e.clipboardData || window.clipboardData).getData("text"));
    document.execCommand("insertText", false, text);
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

function setupNameInput(el) {
  const ph = el.getAttribute('data-ph');
  el.addEventListener("input", (e) => {
    const input = e.target;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const upper = input.value.toUpperCase();
    if (input.value !== upper) {
      input.value = upper;
      try {
        input.selectionStart = start;
        input.selectionEnd = end;
      } catch (err) {}
    }
  });
  const nameMatch = ph?.match(/^Name(\d+)$/);
  if (nameMatch) {
    const nameTKey = `NameT${nameMatch[1]}`;
    const updateNameT = (value) => {
      const nameTField = document.querySelector(`[data-ph="${nameTKey}"]`);
      if (nameTField) {
        nameTField.value = (value && window.toTitleCase) ? window.toTitleCase(value) : '';
      }
    };
    el.addEventListener('input', (e) => updateNameT(e.target.value.trim()));
    el.addEventListener('blur', (e) => updateNameT(e.target.value.trim()));
  }
}

function setupDiaChiInput(el) {
  el.addEventListener("input", (e) => {
    const input = e.target;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const upper = input.value.toUpperCase();
    if (input.value !== upper) {
      input.value = upper;
      try {
        input.selectionStart = start;
        input.selectionEnd = end;
      } catch (err) {}
    }
  });
}

function setupEditableSelectInput(textarea) {
  const wrapper = textarea.closest('.editable-select-wrapper');
  if (!wrapper) return;
  const dropdown = wrapper.querySelector('.editable-select-dropdown');
  if (!dropdown) return;
  const fieldName = textarea.getAttribute('data-ph');
  if (!fieldName) {
    console.warn('Field name not found for textarea:', textarea);
    return;
  }
  
  const getCurrentOptions = () => {return JSON.parse(textarea.getAttribute('data-options') || '[]');};
  const updateBaseConfigOptions = async (newOptions) => {
    try {
      if (!window.ipcRenderer) {
        console.error('IPC renderer not available');
        return false;
      }
      await window.ipcRenderer.invoke('update-field-options', {fieldName: fieldName,options: newOptions});
      textarea.setAttribute('data-options', JSON.stringify(newOptions));
      return true;
    } catch (error) {
      console.error('Failed to update options:', error);
      return false;
    }
  };
  
  let options = getCurrentOptions();
  let selectedIndex = -1;
  textarea.addEventListener('focus', () => {showDropdown();});
  textarea.addEventListener('input', () => {showDropdown();});
  textarea.addEventListener('blur', () => {
    setTimeout(async () => {
      const value = textarea.value.trim();
      if (value && !options.includes(value)) {
        const newOptions = [...options, value];
        const success = await updateBaseConfigOptions(newOptions);
        if (success) {
          options = newOptions;
          window.notificationManager.success('Đã thêm tùy chọn mới');
        } else {
          window.notificationManager.error('Không thể thêm tùy chọn');
        }
      }
    }, 200);
  });
  
  textarea.addEventListener('keydown', (e) => {
    const items = dropdown.querySelectorAll('.dropdown-item:not(.delete-btn)');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIndex = Math.min(selectedIndex + 1, items.length - 1);
      updateSelection(items);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIndex = Math.max(selectedIndex - 1, -1);
      updateSelection(items);
    } else if (e.key === 'Enter' && selectedIndex >= 0) {
      e.preventDefault();
      items[selectedIndex]?.click();
    } else if (e.key === 'Escape') {
      hideDropdown();
    }
  });
  
  document.addEventListener('click', (e) => {if (!wrapper.contains(e.target)) {hideDropdown();}});
  
  async function deleteOption(optionValue) {
    const confirmed = await window.notificationManager.confirm(`Bạn có chắc muốn xóa "${optionValue}"?`);
    if (!confirmed) return false;
    const newOptions = options.filter(opt => opt !== optionValue);
    const success = await updateBaseConfigOptions(newOptions);
    if (success) {
      options = newOptions;
      window.notificationManager.success('Đã xóa tùy chọn');
      return true;
    }
    return false;
  }
  
  function showDropdown() {
    const searchText = textarea.value.toLowerCase();
    const filteredOptions = options.filter(opt => opt.toLowerCase().includes(searchText));
    if (filteredOptions.length === 0) {hideDropdown(); return;}
    dropdown.innerHTML = filteredOptions.map((opt, index) => {
      return `
        <div class="dropdown-item-wrapper" style="display: flex; align-items: center; justify-content: space-between;">
          <div class="dropdown-item" data-value="${opt}" data-index="${index}" style="flex: 1;">${opt}</div>
          <button class="delete-option-btn" data-value="${opt}" style="margin-left: 8px; padding: 2px 8px; background: #dc3545; color: white; border: none; border-radius: 3px; cursor: pointer; font-size: 12px;" title="Xóa">×</button>
        </div>
      `;
    }).join('');
    dropdown.style.display = 'block';
    selectedIndex = -1;
    dropdown.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', () => {
        textarea.value = item.getAttribute('data-value');
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(new Event('change', { bubbles: true }));
        hideDropdown();
      });
    });
    
    dropdown.querySelectorAll('.delete-option-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const optionValue = btn.getAttribute('data-value');
        const success = await deleteOption(optionValue);
        if (success) {showDropdown();}
      });
    });
  }
  
  function hideDropdown() {dropdown.style.display = 'none'; selectedIndex = -1;}
  function updateSelection(items) {
    items.forEach((item, index) => {
      if (index === selectedIndex) {
        item.classList.add('selected');
        item.scrollIntoView({ block: 'nearest' });
      } else {
        item.classList.remove('selected');
      }
    });
  }
}

function setupCustomSelectInput(input) {
  const wrapper = input.closest('.custom-select-wrapper');
  if (!wrapper) return;
  const dropdown = wrapper.querySelector('.custom-select-dropdown');
  const arrow = wrapper.querySelector('.custom-select-arrow');
  if (!dropdown) return;
  const options = JSON.parse(input.getAttribute('data-options') || '[]');
  let selectedIndex = -1;
  let isOpen = false;
  input.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isOpen) {
      hideDropdown();
    } else {
      showDropdown();
    }
  });
  
  input.addEventListener('keydown', (e) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')) {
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
  });
  
  document.addEventListener('click', (e) => {if (!wrapper.contains(e.target)) {hideDropdown();}});
  function showDropdown() {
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
    selectedIndex = options.findIndex(opt => opt === currentValue);
    if (selectedIndex < 0) selectedIndex = 0;
    const items = dropdown.querySelectorAll('.select-option');
    if (items[selectedIndex]) {items[selectedIndex].scrollIntoView({ block: 'nearest' });}
    dropdown.querySelectorAll('.select-option').forEach(item => {
      item.addEventListener('click', () => {
        const value = item.getAttribute('data-value');
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        hideDropdown();
      });
    });
  }
  
  function hideDropdown() {
    dropdown.style.display = 'none';
    wrapper.classList.remove('open');
    isOpen = false;
    selectedIndex = -1;
  }
  
  function updateSelection(items) {
    items.forEach((item, index) => {
      if (index === selectedIndex) {
        item.classList.add('active');
        item.scrollIntoView({ block: 'nearest' });
      } else {
        item.classList.remove('active');
      }
    });
  }
}

function setupCurrencyLikeInput(el, textKey) {
  const handleInput = (e) => {e.target.value = window.REGEX_HELPERS.removeNonDigits(e.target.value);};
  const handleBlur = (e) => {
    let value = window.REGEX_HELPERS.removeNonDigits(e.target.value);
    const textField = document.querySelector(`[data-ph="${textKey}"]`);
    if (!value) {if (textField) textField.value = ""; return;}
    e.target.value = window.formatWithCommas?.(value) || value;
    if (window.numberToVietnameseWords) {
      const moneyText = window.numberToVietnameseWords(value);
      if (textField && moneyText) {textField.value = moneyText;}
    }
  };
  el.addEventListener("input", handleInput);
  el.addEventListener("focus", handleInput);
  el.addEventListener("blur", handleBlur);
}

function setupCurrencyInput(el) {
  const ph = el.getAttribute('data-ph');
  const textKey = `${ph}TXT`;
  let textField = document.querySelector(`[data-ph="${textKey}"]`);
  if (!textField) {
    textField = document.createElement('input');
    textField.type = 'hidden';
    textField.setAttribute('data-ph', textKey);
    textField.className = 'input-field';
    document.body.appendChild(textField);
  }
  
  setupCurrencyLikeInput(el, textKey);
  const phMapping = window.stateManager?.getRenderDataStructures()?.phMapping || {};
  const fieldDef = phMapping[ph];
  if (fieldDef && fieldDef.aliases) {
    const match = ph.match(/^([A-Za-z_]+?)(\d*)$/);
    const suffix = match ? match[2] : '';
    const aliasTextKey = `${fieldDef.aliases}${suffix}TXT`;
    let aliasTextField = document.querySelector(`[data-ph="${aliasTextKey}"]`);
    if (!aliasTextField) {
      aliasTextField = document.createElement('input');
      aliasTextField.type = 'hidden';
      aliasTextField.setAttribute('data-ph', aliasTextKey);
      aliasTextField.className = 'input-field';
      document.body.appendChild(aliasTextField);
    }
    el.addEventListener('blur', () => {if (textField && aliasTextField) {aliasTextField.value = textField.value;}});
  }
}

function setupMoneyInput(el) {
  const ph = el.getAttribute('data-ph');
  const match = ph?.match(/^Money(\d*)$/);
  const suffix = match ? match[1] : '';
  const moneyTextKey = suffix ? `MoneyText${suffix}` : 'MoneyText';
  setupCurrencyLikeInput(el, moneyTextKey);
}

function setupCompassInput(el) {
  const ph = el.getAttribute('data-ph');
  const textKey = `${ph}TXT`;
  let textField = document.querySelector(`[data-ph="${textKey}"]`);
  if (!textField) {
    textField = document.createElement('input');
    textField.type = 'hidden';
    textField.setAttribute('data-ph', textKey);
    textField.className = 'input-field';
    document.body.appendChild(textField);
  }
  
  setupDecimalInputHandlers(el, (value) => {
    if (value && window.numberToAreaWords) {
      const areaText = window.numberToAreaWords(value);
      if (areaText) {textField.value = areaText;}
    } else {
      textField.value = '';
    }
    
    const phMapping = window.stateManager?.getRenderDataStructures()?.phMapping || {};
    const fieldDef = phMapping[ph];
    if (fieldDef && fieldDef.aliases) {
      const match = ph.match(/^([A-Za-z_]+?)(\d*)$/);
      const suffix = match ? match[2] : '';
      const aliasTextKey = `${fieldDef.aliases}${suffix}TXT`;
      let aliasTextField = document.querySelector(`[data-ph="${aliasTextKey}"]`);
      if (!aliasTextField) {
        aliasTextField = document.createElement('input');
        aliasTextField.type = 'hidden';
        aliasTextField.setAttribute('data-ph', aliasTextKey);
        aliasTextField.className = 'input-field';
        document.body.appendChild(aliasTextField);
      }
      aliasTextField.value = textField.value;
    }
  });
}

function setupSFieldInput(el) {
  const ph = el.getAttribute('data-ph');
  const match = ph?.match(/^S(\d*)$/);
  const suffix = match ? match[1] : '';
  const sTextKey = suffix ? `S_Text${suffix}` : 'S_Text';
  setupDecimalInputHandlers(el, (rawValue) => {
    const sTextField = document.querySelector(`[data-ph="${sTextKey}"]`);
    if (!sTextField) return;
    if (!rawValue) {sTextField.value = ""; return;}
    const numericValue = parseFloat(rawValue);
    if (!isNaN(numericValue)) {
      const sText = window.numberToAreaWords?.(rawValue) || "";
      if (sText) sTextField.value = sText;
    }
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

function fillHTSDField(groupData, targetSuffix) {
  const htsdFields = Object.keys(groupData).filter(key => key.match(/^HTSD_dat[A-Z]*\d*$/));
  htsdFields.forEach(sourceFieldName => {
    let htsdData = groupData[sourceFieldName];
    if (!htsdData) return;
    let value, printMode;
    if (typeof htsdData === 'object' && htsdData !== null) {
      value = htsdData.value;
      printMode = htsdData.printMode;
    } else if (typeof htsdData === 'string') {
      value = htsdData;
      printMode = null;
    } else {return;}
    if (!value) return;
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
    const textPart = parts.find(p => isNaN(parseFloat(p)) && p.trim() !== '');
    const numbers = parts.filter(p => !isNaN(parseFloat(p)));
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
  const addressSetup = { selectedProvince: null, selectedWard: null };
  provinceInput._addressSetup = addressSetup;
  wardInput._addressSetup = addressSetup;
  villageInput._addressSetup = addressSetup;
  const filterProvinces = (query) => window.addressData?.filter(p => p.name.toLowerCase().includes(query.toLowerCase())) || [];
  const filterWards = (query) => addressSetup.selectedProvince?.wards?.filter(w => w.name.toLowerCase().includes(query.toLowerCase())) || [];
  const filterVillages = (query) => addressSetup.selectedWard?.villages?.filter(v => v.toLowerCase().includes(query.toLowerCase())) || [];
  
  // Helper function chung cho việc set value từ dropdown
  const setInputValueFromDropdown = (input, value, onComplete) => {
    input._programmaticChange = true;
    input.value = '';
    input.value = value;
    input._selectedFromDropdown = true;
    setTimeout(() => {
      input._programmaticChange = false;
      if (onComplete) onComplete();
    }, 0);
  };
  
  // Helper function chung cho input event listener
  const createInputHandler = (input, handler) => {
    input._selectedFromDropdown = false;
    input._programmaticChange = false;
    input.addEventListener('input', (e) => {
      if (input._programmaticChange) return;
      input._selectedFromDropdown = false;
      if (document.activeElement === e.target) handler();
    });
  };
  
  const showDropdown = (dropdown, items, onSelect, isVillageDropdown = false, isProvinceDropdown = false, isWardDropdown = false) => {
    if (isVillageDropdown && items.length > 0) {
      dropdown.innerHTML = items.map((item, idx) => 
        `<div class="suggestion-item village-item" data-index="${idx}">
          <span class="village-name">${typeof item === 'string' ? item : item.name}</span>
          <button class="village-delete-btn" data-village="${typeof item === 'string' ? item : item.name}" title="Xóa thôn này">×</button>
        </div>`
      ).join('');
      dropdown.querySelectorAll('.village-item').forEach((el, idx) => {
        const nameSpan = el.querySelector('.village-name');
        const deleteBtn = el.querySelector('.village-delete-btn');
        nameSpan.onmousedown = () => {villageInput._selectedFromDropdown = true;};
        nameSpan.onclick = () => onSelect(items[idx]);
        deleteBtn.onclick = async (e) => {
          e.stopPropagation();
          const villageName = deleteBtn.getAttribute('data-village');
          if (!window.notificationManager || !window.notificationManager.confirm) {
            if (!confirm(`Xóa thôn "${villageName}"?`)) return;
          } else {
            const confirmed = await window.notificationManager.confirm(`Xóa thôn "${villageName}"?`);
            if (!confirmed) return;
          }
          if (window.ipcRenderer && addressSetup.selectedWard) {
            try {
              const addressData = await window.ipcRenderer.invoke('address-read');
              const province = addressData.find(p => p.name === addressSetup.selectedProvince.name);
              if (province) {
                const ward = province.wards.find(w => w.name === addressSetup.selectedWard.name);
                if (ward) {
                  const villageIndex = ward.villages.findIndex(v => v === villageName);
                  if (villageIndex !== -1) {
                    ward.villages.splice(villageIndex, 1);
                    await window.ipcRenderer.invoke('address-write', addressData);
                    window.addressData = addressData;
                    addressSetup.selectedWard.villages = ward.villages;
                    if (window.notificationManager && window.notificationManager.success) {
                      window.notificationManager.success(`Đã xóa thôn: "${villageName}"`);
                    } else if (window.showSuccess) {
                      window.showSuccess(`Đã xóa thôn: "${villageName}"`);
                    }
                    if (villageInput.value === villageName) {villageInput.value = '';}
                    hideDropdown(dropdown);
                  }
                }
              }
            } catch (error) {
              console.error('Error deleting village:', error);
              if (window.notificationManager && window.notificationManager.error) {
                window.notificationManager.error('Không thể xóa thôn');
              } else if (window.showError) {
                window.showError('Không thể xóa thôn');
              }
            }
          }
        };
      });
    } else if (isProvinceDropdown && items.length > 0) {
      dropdown.innerHTML = items.map((item, idx) => 
        `<div class="suggestion-item province-item" data-index="${idx}">
          <span class="province-name">${typeof item === 'string' ? item : item.name}</span>
          <button class="province-delete-btn" data-province="${typeof item === 'string' ? item : item.name}" title="Xóa tỉnh này">×</button>
        </div>`
      ).join('');
      dropdown.querySelectorAll('.province-item').forEach((el, idx) => {
        const nameSpan = el.querySelector('.province-name');
        const deleteBtn = el.querySelector('.province-delete-btn');
        nameSpan.onmousedown = () => {provinceInput._selectedFromDropdown = true;};
        nameSpan.onclick = () => onSelect(items[idx]);
        deleteBtn.onclick = async (e) => {
          e.stopPropagation();
          const provinceName = deleteBtn.getAttribute('data-province');
          if (!window.notificationManager || !window.notificationManager.confirm) {
            if (!confirm(`Xóa tỉnh "${provinceName}"?`)) return;
          } else {
            const confirmed = await window.notificationManager.confirm(`Xóa tỉnh "${provinceName}"?`);
            if (!confirmed) return;
          }
          if (window.ipcRenderer) {
            try {
              const addressData = await window.ipcRenderer.invoke('address-read');
              const provinceIndex = addressData.findIndex(p => p.name === provinceName);
              if (provinceIndex !== -1) {
                addressData.splice(provinceIndex, 1);
                await window.ipcRenderer.invoke('address-write', addressData);
                window.addressData = addressData;
                if (window.notificationManager && window.notificationManager.success) {
                  window.notificationManager.success(`Đã xóa tỉnh: "${provinceName}"`);
                } else if (window.showSuccess) {
                  window.showSuccess(`Đã xóa tỉnh: "${provinceName}"`);
                }
                if (provinceInput.value === provinceName) {
                  provinceInput.value = '';
                  wardInput.value = '';
                  villageInput.value = '';
                  wardInput.disabled = true;
                  villageInput.disabled = true;
                  addressSetup.selectedProvince = null;
                  addressSetup.selectedWard = null;
                }
                hideDropdown(dropdown);
              }
            } catch (error) {
              console.error('Error deleting province:', error);
              if (window.notificationManager && window.notificationManager.error) {
                window.notificationManager.error('Không thể xóa tỉnh');
              } else if (window.showError) {
                window.showError('Không thể xóa tỉnh');
              }
            }
          }
        };
      });
    } else if (isWardDropdown && items.length > 0) {
      dropdown.innerHTML = items.map((item, idx) => 
        `<div class="suggestion-item ward-item" data-index="${idx}">
          <span class="ward-name">${typeof item === 'string' ? item : item.name}</span>
          <button class="ward-delete-btn" data-ward="${typeof item === 'string' ? item : item.name}" title="Xóa xã này">×</button>
        </div>`
      ).join('');
      dropdown.querySelectorAll('.ward-item').forEach((el, idx) => {
        const nameSpan = el.querySelector('.ward-name');
        const deleteBtn = el.querySelector('.ward-delete-btn');
        nameSpan.onmousedown = () => {wardInput._selectedFromDropdown = true;};
        nameSpan.onclick = () => onSelect(items[idx]);
        deleteBtn.onclick = async (e) => {
          e.stopPropagation();
          const wardName = deleteBtn.getAttribute('data-ward');
          if (!window.notificationManager || !window.notificationManager.confirm) {
            if (!confirm(`Xóa xã "${wardName}"?`)) return;
          } else {
            const confirmed = await window.notificationManager.confirm(`Xóa xã "${wardName}"?`);
            if (!confirmed) return;
          }
          if (window.ipcRenderer && addressSetup.selectedProvince) {
            try {
              const addressData = await window.ipcRenderer.invoke('address-read');
              const province = addressData.find(p => p.name === addressSetup.selectedProvince.name);
              if (province) {
                const wardIndex = province.wards.findIndex(w => w.name === wardName);
                if (wardIndex !== -1) {
                  province.wards.splice(wardIndex, 1);
                  await window.ipcRenderer.invoke('address-write', addressData);
                  window.addressData = addressData;
                  addressSetup.selectedProvince.wards = province.wards;
                  if (window.notificationManager && window.notificationManager.success) {
                    window.notificationManager.success(`Đã xóa xã: "${wardName}"`);
                  } else if (window.showSuccess) {
                    window.showSuccess(`Đã xóa xã: "${wardName}"`);
                  }
                  if (wardInput.value === wardName) {
                    wardInput.value = '';
                    villageInput.value = '';
                    villageInput.disabled = true;
                    addressSetup.selectedWard = null;
                  }
                  hideDropdown(dropdown);
                }
              }
            } catch (error) {
              console.error('Error deleting ward:', error);
              if (window.notificationManager && window.notificationManager.error) {
                window.notificationManager.error('Không thể xóa xã');
              } else if (window.showError) {
                window.showError('Không thể xóa xã');
              }
            }
          }
        };
      });
    } else {
      dropdown.innerHTML = items.map((item, idx) => `<div class="suggestion-item" data-index="${idx}">${typeof item === 'string' ? item : item.name}</div>`).join('');
      dropdown.querySelectorAll('.suggestion-item').forEach((el, idx) => {el.onclick = () => onSelect(items[idx]);});
    }
    
    if (items.length > 0) {
      const inputElement = dropdown.parentElement.querySelector('input');
      if (inputElement) {
        const rect = inputElement.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const spaceBelow = viewportHeight - rect.bottom;
        const spaceAbove = rect.top;
        const dropdownHeight = 300;
        dropdown.classList.remove('open-upward', 'open-downward');
        if (spaceBelow < dropdownHeight && spaceAbove > spaceBelow) {
          dropdown.classList.add('open-upward');
        } else {
          dropdown.classList.add('open-downward');
        }
      }
      dropdown.style.display = 'block';
    } else {
      dropdown.style.display = 'none';
    }
  };
  const hideDropdown = (dropdown) => {dropdown.style.display = 'none';};
  const createNavigationHandler = (dropdown, input, nextInput) => {
    let selectedIndex = -1;
    return (e) => {
      const items = dropdown.querySelectorAll('.suggestion-item');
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
          const nameSpan = items[selectedIndex].querySelector('.village-name');
          if (nameSpan) {
            nameSpan.click();
          } else {
            items[selectedIndex].click();
          }
        } else if (input.value.trim() && nextInput) {
          hideDropdown(dropdown);
          nextInput.focus();
        }
      } else if (e.key === 'Escape' || e.key === 'Tab') {
        hideDropdown(dropdown);
      }
    };
  };
  const provinceHandler = () => {
    const query = provinceInput.value.trim();
    const filtered = filterProvinces(query);
    showDropdown(provinceDropdown, filtered, (province) => {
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
    }, false, true, false);
  };
  
  createInputHandler(provinceInput, provinceHandler);
  provinceInput.addEventListener('focus', provinceHandler);
  provinceInput.addEventListener('keydown', createNavigationHandler(provinceDropdown, provinceInput, wardInput));
  
  provinceInput.addEventListener('blur', async () => {
    await new Promise(resolve => setTimeout(resolve, 100));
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
    if (addressSetup.selectedProvince?.name.toLowerCase() === enteredValue.toLowerCase()) return;
    if (window.ipcRenderer) {
      try {
        const addressData = await window.ipcRenderer.invoke('address-read');
        if (!addressData.some(p => p.name.toLowerCase() === enteredValue.toLowerCase())) {
          const newProvince = { name: enteredValue, wards: [] };
          addressData.push(newProvince);
          await window.ipcRenderer.invoke('address-write', addressData);
          window.addressData = addressData;
          addressSetup.selectedProvince = newProvince;
          if (window.showSuccess) window.showSuccess(`Đã lưu tỉnh mới: "${enteredValue}"`);
          wardInput.disabled = false;
        }
      } catch (error) {
        console.error('Error saving province:', error);
        if (window.showError) window.showError('Không thể lưu tỉnh mới');
      }
    }
  });
  
  const wardHandler = () => {
    if (!addressSetup.selectedProvince) return;
    const query = wardInput.value.trim();
    const filtered = filterWards(query);
    showDropdown(wardDropdown, filtered, (ward) => {
      addressSetup.selectedWard = ward;
      setInputValueFromDropdown(wardInput, ward.name, () => {
        villageInput.value = '';
        villageInput.disabled = false;
        hideDropdown(wardDropdown);
        villageInput.focus();
      });
    }, false, false, true);
  };
  
  createInputHandler(wardInput, wardHandler);
  wardInput.addEventListener('focus', wardHandler);
  wardInput.addEventListener('click', wardHandler);
  wardInput.addEventListener('keydown', createNavigationHandler(wardDropdown, wardInput, villageInput));
  
  wardInput.addEventListener('blur', async () => {
    await new Promise(resolve => setTimeout(resolve, 100));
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
    if (addressSetup.selectedWard?.name.toLowerCase() === enteredValue.toLowerCase()) return;
    if (window.ipcRenderer) {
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
          if (window.showSuccess) window.showSuccess(`Đã lưu phường/xã mới: "${enteredValue}"`);
          villageInput.disabled = false;
        }
      } catch (error) {
        console.error('Error saving ward:', error);
        if (window.showError) window.showError('Không thể lưu phường/xã mới');
      }
    }
  });
  
  const villageHandler = () => {
    if (!addressSetup.selectedWard) return;
    const query = villageInput.value.trim();
    const filtered = filterVillages(query);
    const allVillages = addressSetup.selectedWard.villages || [];
    if (allVillages.length > 0) {
      const displayItems = filtered.length > 0 ? filtered : allVillages;
      showDropdown(villageDropdown, displayItems, (village) => {
        setInputValueFromDropdown(villageInput, village, () => {
          hideDropdown(villageDropdown);
          const nextInput = findNextInput(villageInput);
          if (nextInput) nextInput.focus();
        });
      }, true, false, false);
    } else {
      hideDropdown(villageDropdown);
    }
  };
  
  createInputHandler(villageInput, villageHandler);
  villageInput.addEventListener('focus', villageHandler);
  villageInput.addEventListener('click', villageHandler);
  villageInput.addEventListener('keydown', createNavigationHandler(villageDropdown, villageInput, null));
  villageInput.addEventListener('blur', async () => {
    const enteredValue = villageInput.value.trim();
    if (!enteredValue || !addressSetup.selectedWard) return;
    const existingVillages = addressSetup.selectedWard.villages || [];
    const villageExists = existingVillages.some(v => v.toLowerCase() === enteredValue.toLowerCase());
    if (villageInput._selectedFromDropdown || villageExists) {return;}
    if (window.ipcRenderer) {
      try {
        const addressData = await window.ipcRenderer.invoke('address-read');
        const province = addressData.find(p => p.name === addressSetup.selectedProvince.name);
        if (province) {
          const ward = province.wards.find(w => w.name === addressSetup.selectedWard.name);
          if (ward) {
            if (!ward.villages.some(v => v.toLowerCase() === enteredValue.toLowerCase())) {
              ward.villages.push(enteredValue);
              await window.ipcRenderer.invoke('address-write', addressData);
              window.addressData = addressData;
              addressSetup.selectedWard.villages = ward.villages;
              if (window.showSuccess) {window.showSuccess(`Đã lưu thôn mới: "${enteredValue}"`);}
            }
          }
        }
      } catch (error) {
        console.error('Error saving new village:', error);
        if (window.showError) {window.showError('Không thể lưu thôn mới');}
      }
    }
  });
  document.addEventListener('click', (e) => {
    if (!provinceInput.contains(e.target) && !provinceDropdown.contains(e.target)) hideDropdown(provinceDropdown);
    if (!wardInput.contains(e.target) && !wardDropdown.contains(e.target)) hideDropdown(wardDropdown);
    if (!villageInput.contains(e.target) && !villageDropdown.contains(e.target)) hideDropdown(villageDropdown);
  });
}

function setupTabNavigation() {
  document.querySelectorAll('.form-section').forEach(section => {
    const allInputs = Array.from(section.querySelectorAll('input:not([type="hidden"]), select, textarea'));
    allInputs.forEach(input => {
      if (input._tabNavigationHandler) {input.removeEventListener('keydown', input._tabNavigationHandler);}
      const handler = (e) => {
        if (e.key === 'Tab' && !e.shiftKey) {
          const focusableInputs = Array.from(section.querySelectorAll('input:not([disabled]):not([type="hidden"]):not([readonly]), select:not([disabled]), textarea:not([disabled]):not([readonly])'));
          const currentIndex = focusableInputs.indexOf(input);
          let hasNextField = false;
          for (let i = currentIndex + 1; i < focusableInputs.length; i++) {
            const rect = focusableInputs[i].getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {hasNextField = true; break;}
          }
          if (!hasNextField) {
            e.preventDefault();
            const allTabs = Array.from(document.querySelectorAll('.taskbar-btn'));
            const allSections = Array.from(document.querySelectorAll('.form-section'));
            const currentSectionIndex = allSections.indexOf(section);
            if (currentSectionIndex < allSections.length - 1) {
              const nextTab = allTabs[currentSectionIndex + 1];
              if (nextTab) {
                nextTab.click();
                setTimeout(() => {
                  const nextSection = allSections[currentSectionIndex + 1];
                  if (nextSection) {
                    const firstInput = nextSection.querySelector('input:not([disabled]):not([type="hidden"]):not([readonly]), select:not([disabled]), textarea:not([disabled]):not([readonly])');
                    if (firstInput) firstInput.focus();
                  }
                }, 100);
              }
            }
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

function setupLandTypeDetailInput(container, inputId) {
  const typeInput = document.getElementById(`${inputId}_type`);
  const locationInput = document.getElementById(`${inputId}_location`);
  const areaInput = document.getElementById(`${inputId}_area`);
  const dropdown = document.getElementById(`${inputId}_dropdown`);
  const addBtn = document.getElementById(`${inputId}_addBtn`);
  const tagsWrapper = document.getElementById(`${inputId}_tags`);
  if (!typeInput || !locationInput || !areaInput || !dropdown || !addBtn || !tagsWrapper) return;
  let tags = [];
  let currentTagIndex = -1;
  const dropdownHelper = setupLandTypeDropdown(typeInput, dropdown, (key, nextFocus) => {
    typeInput.value = key;
    dropdown.style.display = 'none';
    showAllInputs();
    setTimeout(() => nextFocus?.focus(), 50);
  });

  function showAllInputs() {
    const inputWrapper = document.getElementById(`${inputId}_input_wrapper`);
    const locationWrapper = document.getElementById(`${inputId}_location_wrapper`);
    const areaWrapper = document.getElementById(`${inputId}_area_wrapper`);
    inputWrapper?.classList.add('show');
    if (locationWrapper) locationWrapper.style.display = 'block';
    if (areaWrapper) areaWrapper.style.display = 'block';
    addBtn.style.display = 'inline-flex';
  }

  function hideExtraInputs() {
    const inputWrapper = document.getElementById(`${inputId}_input_wrapper`);
    const locationWrapper = document.getElementById(`${inputId}_location_wrapper`);
    const areaWrapper = document.getElementById(`${inputId}_area_wrapper`);
    inputWrapper?.classList.add('show');
    if (locationWrapper) locationWrapper.style.display = 'none';
    if (areaWrapper) areaWrapper.style.display = 'none';
    addBtn.style.display = 'none';
    locationInput.value = '';
    areaInput.value = '';
    typeInput.value = '';
    currentTagIndex = -1;
    document.querySelectorAll('.land-type-tag').forEach(t => t.classList.remove('editing'));
  }

  function renderTags() {
    tagsWrapper.innerHTML = '';
    tags.forEach((tag, idx) => {
      const tagEl = document.createElement('div');
      tagEl.className = 'land-type-tag';
      tagEl.dataset.tagIndex = idx;
      const codeSpan = document.createElement('span');
      codeSpan.className = 'tag-code';
      codeSpan.textContent = tag.code;
      const locationSpan = document.createElement('span');
      locationSpan.className = 'tag-location';
      locationSpan.textContent = tag.location ? ` - Vị trí ${tag.location}` : '';
      const areaSpan = document.createElement('span');
      areaSpan.className = 'tag-area';
      areaSpan.textContent = tag.area ? ` - ${tag.area}m²` : '';
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'tag-delete';
      deleteBtn.innerHTML = '×';
      deleteBtn.title = 'Xóa';
      deleteBtn.onclick = (e) => {e.stopPropagation(); tags.splice(idx, 1); renderTags(); updateHiddenValue();};
      tagEl.appendChild(codeSpan);
      tagEl.appendChild(locationSpan);
      tagEl.appendChild(areaSpan);
      tagEl.appendChild(deleteBtn);
      tagEl.onclick = (e) => {
        if (e.target === deleteBtn || e.target.parentElement === deleteBtn) return;
        currentTagIndex = idx;
        showAllInputs();
        typeInput.value = tag.code;
        locationInput.value = tag.location || '';
        areaInput.value = tag.area || '';
        typeInput.focus();
        dropdownHelper.updateDropdown(tag.code, tags.map(t => t.code));
        document.querySelectorAll('.land-type-tag').forEach(t => t.classList.remove('editing'));
        tagEl.classList.add('editing');
      };
      tagsWrapper.appendChild(tagEl);
    });
    updateHiddenValue();
  }

  function updateHiddenValue() {
    const hiddenInput = document.getElementById(inputId);
    if (!hiddenInput) return;
    hiddenInput.value = tags.length === 0 ? '' : tags.map(t => `${t.code}|${t.location || ''}|${t.area || ''}`).join(';');
    hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
    hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
  }
  typeInput.addEventListener('input', (e) => {dropdownHelper.updateDropdown(e.target.value.trim().toUpperCase(), tags.map(t => t.code));});
  typeInput.addEventListener('focus', () => {dropdownHelper.updateDropdown(typeInput.value.trim().toUpperCase(), tags.map(t => t.code));});
  typeInput.addEventListener('keydown', (e) => {dropdownHelper.handleKeydown(e, locationInput);});
  dropdown.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.target.classList.contains('suggestion-item')) {
      const key = e.target.dataset.key;
      typeInput.value = key;
      dropdown.style.display = 'none';
      showAllInputs();
      setTimeout(() => locationInput.focus(), 50);
    }
  });
  locationInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      areaInput.focus();
    }
  });
  areaInput.addEventListener('input', (e) => {
    let value = e.target.value.replace(/[^\d.]/g, '');
    const parts = value.split('.');
    if (parts.length > 2) value = parts[0] + '.' + parts.slice(1).join('');
    e.target.value = value;
  });
  areaInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addBtn.click();
    }
  });
  addBtn.addEventListener('click', () => {
    const code = typeInput.value.trim().toUpperCase();
    const location = locationInput.value.trim();
    const area = areaInput.value.trim();
    if (!code) {typeInput.focus(); return;}
    if (currentTagIndex >= 0) {
      tags[currentTagIndex] = { code, location, area };
      currentTagIndex = -1;
    } else {
      tags.push({ code, location, area });
    }
    renderTags();
    hideExtraInputs();
    dropdown.style.display = 'none';
  });

  const handleClickOutside = (e) => {if (!container.contains(e.target)) dropdown.style.display = 'none';};
  document.addEventListener('click', handleClickOutside);
  const hiddenInput = document.getElementById(inputId);
  if (hiddenInput?.value) {
    hiddenInput.value.trim().split(';').map(p => p.trim()).filter(Boolean).forEach(part => {
      const [code, location, area] = part.split('|');
      if (code) {tags.push({ code: code.trim(), location: location?.trim() || '', area: area?.trim() || '' });}
    });
    renderTags();
  }

  container.reloadLandTypeDetailValue = function() {
    tags.length = 0;
    const currentValue = hiddenInput.value.trim();
    if (currentValue) {
      currentValue.split(';').map(p => p.trim()).filter(Boolean).forEach(part => {
        const [code, location, area] = part.split('|');
        if (code) {tags.push({ code: code.trim(), location: location?.trim() || '', area: area?.trim() || '' });}
      });
    }
    renderTags();
    locationInput.value = '';
    areaInput.value = '';
    typeInput.value = '';
    currentTagIndex = -1;
  };
}

function setupLandTypeSizeInput(container, inputId) {
  const typeInput = document.getElementById(`${inputId}_type`);
  const areaInput = document.getElementById(`${inputId}_area`);
  const dropdown = document.getElementById(`${inputId}_dropdown`);
  const addBtn = document.getElementById(`${inputId}_addBtn`);
  const tagsWrapper = document.getElementById(`${inputId}_tags`);
  if (!typeInput || !areaInput || !dropdown || !addBtn || !tagsWrapper) return;
  let tags = [];
  let currentTagIndex = -1;
  const dropdownHelper = setupLandTypeDropdown(typeInput, dropdown, (key, nextFocus) => {
    typeInput.value = key;
    dropdown.style.display = 'none';
    showAllInputs();
    setTimeout(() => nextFocus?.focus(), 50);
  });

  function showAllInputs() {
    const inputWrapper = document.getElementById(`${inputId}_input_wrapper`);
    const areaWrapper = document.getElementById(`${inputId}_area_wrapper`);
    inputWrapper?.classList.add('show');
    if (areaWrapper) areaWrapper.style.display = 'block';
    addBtn.style.display = 'inline-flex';
  }

  function hideExtraInputs() {
    const inputWrapper = document.getElementById(`${inputId}_input_wrapper`);
    const areaWrapper = document.getElementById(`${inputId}_area_wrapper`);
    inputWrapper?.classList.add('show');
    if (areaWrapper) areaWrapper.style.display = 'none';
    addBtn.style.display = 'none';
    areaInput.value = '';
    typeInput.value = '';
    currentTagIndex = -1;
    document.querySelectorAll('.land-type-tag').forEach(t => t.classList.remove('editing'));
  }

  function renderTags() {
    tagsWrapper.innerHTML = '';
    tags.forEach((tag, idx) => {
      const tagEl = document.createElement('div');
      tagEl.className = 'land-type-tag';
      tagEl.dataset.tagIndex = idx;
      const codeSpan = document.createElement('span');
      codeSpan.className = 'tag-code';
      codeSpan.textContent = tag.code;
      const areaSpan = document.createElement('span');
      areaSpan.className = 'tag-area';
      areaSpan.textContent = tag.area ? ` - ${tag.area}m²` : '';
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'tag-delete';
      deleteBtn.innerHTML = '×';
      deleteBtn.title = 'Xóa';
      deleteBtn.onclick = (e) => {e.stopPropagation(); tags.splice(idx, 1); renderTags(); updateHiddenValue();};
      tagEl.appendChild(codeSpan);
      tagEl.appendChild(areaSpan);
      tagEl.appendChild(deleteBtn);
      tagEl.onclick = (e) => {
        if (e.target === deleteBtn || e.target.parentElement === deleteBtn) return;
        currentTagIndex = idx;
        showAllInputs();
        typeInput.value = tag.code;
        areaInput.value = tag.area || '';
        typeInput.focus();
        dropdownHelper.updateDropdown(tag.code, tags.map(t => t.code));
        document.querySelectorAll('.land-type-tag').forEach(t => t.classList.remove('editing'));
        tagEl.classList.add('editing');
      };
      tagsWrapper.appendChild(tagEl);
    });
    updateHiddenValue();
  }

  function updateHiddenValue() {
    const hiddenInput = document.getElementById(inputId);
    if (!hiddenInput) return;
    hiddenInput.value = tags.length === 0 ? '' : tags.map(t => `${t.code}|${t.area || ''}`).join(';');
    hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
    hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
  }

  typeInput.addEventListener('input', (e) => {dropdownHelper.updateDropdown(e.target.value.trim().toUpperCase(), tags.map(t => t.code));});
  typeInput.addEventListener('focus', () => {dropdownHelper.updateDropdown(typeInput.value.trim().toUpperCase(), tags.map(t => t.code));});
  typeInput.addEventListener('keydown', (e) => {dropdownHelper.handleKeydown(e, areaInput);});
  dropdown.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.target.classList.contains('suggestion-item')) {
      const key = e.target.dataset.key;
      typeInput.value = key;
      dropdown.style.display = 'none';
      showAllInputs();
      setTimeout(() => areaInput.focus(), 50);
    }
  });

  areaInput.addEventListener('input', (e) => {
    let value = e.target.value.replace(/[^\d.]/g, '');
    const parts = value.split('.');
    if (parts.length > 2) value = parts[0] + '.' + parts.slice(1).join('');
    e.target.value = value;
  });

  areaInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') {e.preventDefault(); addBtn.click();}});

  addBtn.addEventListener('click', () => {
    const code = typeInput.value.trim().toUpperCase();
    const area = areaInput.value.trim();
    if (!code) {typeInput.focus(); return;}
    if (currentTagIndex >= 0) {
      tags[currentTagIndex] = { code, area };
      currentTagIndex = -1;
    } else {
      tags.push({ code, area });
    }
    renderTags();
    hideExtraInputs();
    dropdown.style.display = 'none';
  });

  const handleClickOutside = (e) => {if (!container.contains(e.target)) dropdown.style.display = 'none';};
  document.addEventListener('click', handleClickOutside);
  const hiddenInput = document.getElementById(inputId);
  if (hiddenInput?.value) {
    hiddenInput.value.trim().split(';').map(p => p.trim()).filter(Boolean).forEach(part => {
      const [code, area] = part.split('|');
      if (code) {tags.push({ code: code.trim(), area: area?.trim() || '' });}
    });
    renderTags();
  }
  container.reloadLandTypeSizeValue = function() {
    tags.length = 0;
    const currentValue = hiddenInput.value.trim();
    if (currentValue) {
    const parts = currentValue.split(';').map(p => p.trim()).filter(Boolean);
      parts.forEach(part => {
        const [code, area] = part.split('|');
        if (code) {
          tags.push({ code: code.trim(), area: area?.trim() || '' });
        }
      });
    }
    renderTags();
    areaInput.value = '';
    typeInput.value = '';
    currentTagIndex = -1;
  };
}

window.debugPerformance = function() {
  console.log('=== Performance Debug ===');
  console.log('Event listeners count:', window._formHelperListeners?.length || 0);
  console.log('Document listeners count:', window._documentListeners?.length || 0);
  console.log('Memory usage:', performance.memory ? {
    used: Math.round(performance.memory.usedJSHeapSize / 1024 / 1024) + 'MB',
    total: Math.round(performance.memory.totalJSHeapSize / 1024 / 1024) + 'MB',
    limit: Math.round(performance.memory.jsHeapSizeLimit / 1024 / 1024) + 'MB'
  } : 'Not available');
  console.log('Active timers:', Object.keys(window).filter(k => k.includes('timeout') || k.includes('interval')).length);
};

window._formHelperListeners = window._formHelperListeners || [];
window._documentListeners = window._documentListeners || [];

function removeAllFormListeners() {
  window._formHelperListeners.forEach(({ element, event, handler }) => {
    if (element && element.removeEventListener) { element.removeEventListener(event, handler);}
  });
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
  reSetupTimeout = setTimeout(() => {
    reSetupAllInputs();
  }, delay);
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
  
  document.querySelectorAll('input[data-ph="Dia_Chi"]').forEach(input => {setupDiaChiInput(input);});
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
                  <div class="land-price-chip" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; background: var(--accent-blue); color: white; border-radius: 12px; font-size: 0.75em; max-width: 100%;">
                    <span style="font-weight: 600;">VT${position}:</span>
                    <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
                    <button 
                      onclick="event.stopPropagation(); window.removeLandPriceChipByIndex('${id}', ${index})" 
                      style="background: rgba(255,255,255,0.3); border: none; color: white; width: 16px; height: 16px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 0.9em; padding: 0; line-height: 1;"
                      title="Xóa vị trí này"
                    >×</button>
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
  
  document.querySelectorAll('[data-field-type="htsd_custom"]').forEach(fieldWrapper => {
    if (!fieldWrapper.dataset.htsdSetup) {
      const hiddenInput = fieldWrapper.querySelector('input[type="hidden"]');
      const inputId = hiddenInput?.id;
      if (inputId) setupHTSDInput(fieldWrapper, inputId);
    }
  });
  if (typeof window.setupAutoCalculation === 'function') {window.setupAutoCalculation();}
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
  if (map.type === "date") {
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
    }
  }
  return formatted;
}

if (typeof window !== 'undefined') {
  window.cleanupAllEventListeners = cleanupAllEventListeners;
  window.setupNumericInput = setupNumericInput;
  window.setupCCCDInput = setupCCCDInput;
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
  if (!input.dataset.landPriceData) {input.dataset.landPriceData = JSON.stringify([]);}
  const updateDisplay = () => {
    try {
      const landPrices = JSON.parse(input.dataset.landPriceData || '[]');
      if (!landPrices || landPrices.length === 0) {
        displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click để chọn từ bảng giá đất...</span>';
        return;
      }
      const chipsHtml = landPrices.map((lp, index) => {
        const text = window.getLandPriceDescription ? window.getLandPriceDescription(lp) : (lp.subUnit || 'Đất NN');
        const position = lp.position || 1;
        return `
          <div class="land-price-chip" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; background: var(--accent-blue); color: white; border-radius: 12px; font-size: 0.75em; max-width: 100%;">
            <span style="font-weight: 600;">VT${position}:</span>
            <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
            <button 
              onclick="event.stopPropagation(); window.removeLandPriceChipByIndex('${inputId}', ${index})" 
              style="background: rgba(255,255,255,0.3); border: none; color: white; width: 16px; height: 16px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 0.9em; padding: 0; line-height: 1;"
              title="Xóa vị trí này"
            >×</button>
          </div>
        `;
      }).join('');
      displayContainer.innerHTML = chipsHtml;
    } catch (e) {
      displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click để chọn từ bảng giá đất...</span>';
    }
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
    if (modal) {
      const handleRowClick = (e) => {
        const copyBtn = e.target.closest('.btn-copy-id');
        const editBtn = e.target.closest('.btn-edit');
        if (copyBtn || editBtn) {
          e.preventDefault();
          e.stopPropagation();
          let landPriceId;
          if (copyBtn) {
            landPriceId = copyBtn.getAttribute('onclick').match(/'([^']+)'/)[1];
          } else if (editBtn) {
            landPriceId = editBtn.getAttribute('onclick').match(/'([^']+)'/)[1];
          }
          if (!landPriceId) return;
          const landPrice = window.landPriceManager.getLandPriceById(landPriceId);
          if (landPrice) {
            showPositionInputModal((position) => {
              if (!position || position < 1) {return;}
              let landPrices = [];
              try {
                landPrices = JSON.parse(input.dataset.landPriceData || '[]');
              } catch (e) {
                landPrices = [];
              }
              landPrices.push({ ...landPrice, position });
              saveLandPriceSelection(input, landPrices, position);
            });
          }
        }
      };
      modal.addEventListener('click', handleRowClick);
      const originalHide = window.landPriceUI.hide.bind(window.landPriceUI);
      window.landPriceUI.hide = function() {
        modal.removeEventListener('click', handleRowClick);
        window._landPriceRefSelectMode = false;
        window._landPriceRefTargetInput = null;
        originalHide();
        window.landPriceUI.hide = originalHide;
      };
    }
  };
  
  const saveLandPriceSelection = (input, landPrices, position) => {
    landPrices.sort((a, b) => a.position - b.position);
    input.dataset.landPriceData = JSON.stringify(landPrices);
    const dataToSave = landPrices.map(lp => ({ id: lp.id, position: lp.position }));
    input.value = JSON.stringify(dataToSave);
    updateDisplay();
    input.dispatchEvent(new Event('change', { bubbles: true }));
    if (window.landPriceUI && window.landPriceUI.updateSelectedItemsList) {window.landPriceUI.updateSelectedItemsList();}
    showSuccess(`Đã thêm vị trí ${position}`);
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
  
  if (input.value) {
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
        updateDisplay();
      }
    } catch (e) {
      console.error('Error loading land price data:', e);
    }
  }
  if (!input._cleanupFunctions) input._cleanupFunctions = [];
  input._cleanupFunctions.push(() => {
    displayContainer.removeEventListener('click', handleClick);
    displayContainer.removeEventListener('keydown', handleKeyDown);
  });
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
            <div class="land-price-chip" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; background: var(--accent-blue); color: white; border-radius: 12px; font-size: 0.75em; max-width: 100%;">
              <span style="font-weight: 600;">VT${pos}:</span>
              <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
              <button 
                onclick="event.stopPropagation(); window.removeLandPriceChipByIndex('${inputId}', ${idx})" 
                style="background: rgba(255,255,255,0.3); border: none; color: white; width: 16px; height: 16px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 0.9em; padding: 0; line-height: 1;"
                title="Xóa"
              >×</button>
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
            <div class="land-price-chip" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; background: var(--accent-blue); color: white; border-radius: 12px; font-size: 0.75em; max-width: 100%;">
              <span style="font-weight: 600;">VT${pos}:</span>
              <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
              <button 
                onclick="event.stopPropagation(); window.removeLandPriceChipByIndex('${inputId}', ${idx})" 
                style="background: rgba(255,255,255,0.3); border: none; color: white; width: 16px; height: 16px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 0.9em; padding: 0; line-height: 1;"
                title="Xóa"
              >×</button>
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

function fillLandPriceRefFields(groupData, targetSuffix) {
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
          <div class="land-price-chip" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; background: var(--accent-blue); color: white; border-radius: 12px; font-size: 0.75em; max-width: 100%;">
            <span style="font-weight: 600;">VT${position}:</span>
            <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
            <button 
              onclick="event.stopPropagation(); window.removeLandPriceChipByPosition('${inputId}', ${position})" 
              style="background: rgba(255,255,255,0.3); border: none; color: white; width: 16px; height: 16px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 0.9em; padding: 0; line-height: 1;"
              title="Xóa vị trí này"
            >×</button>
          </div>
        `;
      }).join('');
      
      displayContainer.innerHTML = chipsHtml;
      hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
      const baseName = fieldName.replace(targetSuffix || '', '');
      const match = baseName.match(/^[A-Z]+_(.+)$/);
      if (match) {
        const priceLandBaseName = `Gia1m2_${match[1]}`;
        const priceLandPh = targetSuffix ? `${priceLandBaseName}${targetSuffix}` : priceLandBaseName;
        
        if (!groupData[priceLandBaseName]) {
          const priceLandInput = document.querySelector(`[data-ph="${priceLandPh}"]`);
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
function setupAddressCopyPaste() {
  if (addressCopyPasteInitialized) return;
  addressCopyPasteInitialized = true;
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
}

window.setupAddressCopyPaste = setupAddressCopyPaste;
window.setupEditableSelectInput = setupEditableSelectInput;
window.setupCustomSelectInput = setupCustomSelectInput;

function setupTongStAutoUpdate() {
  const slFields = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLO'];
  function updateTongSt(suffix) {
    const tongStKey = suffix ? `Tong_st${suffix}` : 'Tong_st';
    const tongStInput = document.querySelector(`[data-ph="${tongStKey}"]`);
    if (!tongStInput) return;
    let total = 0;
    let hasAnyValue = false;
    
    slFields.forEach(field => {
      const fieldKey = suffix ? `${field}${suffix}` : field;
      const input = document.querySelector(`[data-ph="${fieldKey}"]`);
      
      if (input && input.value) {
        const value = parseFloat(String(input.value).replace(/,/g, '.')) || 0;
        if (value > 0) {
          total += value;
          hasAnyValue = true;
        }
      }
    });
    
    if (hasAnyValue && total > 0) {
      tongStInput.value = total.toString();
      tongStInput.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      tongStInput.value = '';
    }
  }
  
  document.addEventListener('input', function(e) {
    const target = e.target;
    if (!target || !target.hasAttribute || !target.hasAttribute('data-ph')) return;
    const ph = target.getAttribute('data-ph');
    const match = ph.match(/^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLO)(\d*)$/);
    if (match) {
      const suffix = match[2] || '';
      setTimeout(() => updateTongSt(suffix), 0);
    }
  });
  
  addTrackedDocumentListener('blur', function(e) {
    const target = e.target;
    if (!target || !target.hasAttribute || !target.hasAttribute('data-ph')) return;
    const ph = target.getAttribute('data-ph');
    const match = ph.match(/^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLO)(\d*)$/);
    if (match) {
      const suffix = match[2] || '';
      updateTongSt(suffix);
    }
  }, true);

  function recalculateAllTongSt() {
    const allInputs = document.querySelectorAll('input[data-ph]');
    const suffixes = new Set();
    allInputs.forEach(input => {
      const ph = input.getAttribute('data-ph');
      if (!ph) return;
      const match = ph.match(/^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLO)(\d*)$/);
      if (match) {
        const suffix = match[2] || '';
        suffixes.add(suffix);
      }
    });
    suffixes.forEach(suffix => updateTongSt(suffix));
  }

  window.addEventListener('form-rendered', recalculateAllTongSt);
  window.addEventListener('subgroup-added', recalculateAllTongSt);
  window.addEventListener('data-filled', recalculateAllTongSt);
  setTimeout(recalculateAllTongSt, 100);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupTongStAutoUpdate);
} else {
  setupTongStAutoUpdate();
}

window.setupTongStAutoUpdate = setupTongStAutoUpdate;

function setupAreaComparisonAutoUpdate() {
  function compareAndUpdateAreas(suffix) {
    const dtichDatCKey = suffix ? `DTich_dat_c${suffix}` : 'DTich_dat_c';
    const sKey = suffix ? `S${suffix}` : 'S';
    const tangGiamDTKey = suffix ? `Tang_giamDT${suffix}` : 'Tang_giamDT';
    const dtichTgiamKey = suffix ? `DTich_Tgiam${suffix}` : 'DTich_Tgiam';
    
    const dtichDatCInput = document.querySelector(`[data-ph="${dtichDatCKey}"]`);
    const sInput = document.querySelector(`[data-ph="${sKey}"]`);
    const tangGiamDTInput = document.querySelector(`[data-ph="${tangGiamDTKey}"]`);
    const dtichTgiamInput = document.querySelector(`[data-ph="${dtichTgiamKey}"]`);
    
    if (!dtichDatCInput || !sInput || !tangGiamDTInput || !dtichTgiamInput) return;
    
    const dtichDatCValue = parseFloat(String(dtichDatCInput.value || '0').replace(/,/g, ''));
    const sValue = parseFloat(String(sInput.value || '0').replace(/,/g, ''));
    
    if (!dtichDatCValue || !sValue || dtichDatCValue === 0 || sValue === 0) {
      tangGiamDTInput.value = '';
      dtichTgiamInput.value = '';
      return;
    }
    
    if (dtichDatCValue > sValue) {
      tangGiamDTInput.value = 'Giảm';
      dtichTgiamInput.value = (dtichDatCValue - sValue).toString();
    } else if (dtichDatCValue < sValue) {
      tangGiamDTInput.value = 'Tăng';
      dtichTgiamInput.value = (sValue - dtichDatCValue).toString();
    } else {
      tangGiamDTInput.value = '';
      dtichTgiamInput.value = '';
    }
    
    tangGiamDTInput.dispatchEvent(new Event('input', { bubbles: true }));
    dtichTgiamInput.dispatchEvent(new Event('input', { bubbles: true }));
  }
  
  document.addEventListener('input', function(e) {
    const target = e.target;
    if (!target || !target.hasAttribute || !target.hasAttribute('data-ph')) return;
    const ph = target.getAttribute('data-ph');
    
    const dtichMatch = ph.match(/^DTich_dat_c(\d*)$/);
    if (dtichMatch) {
      const suffix = dtichMatch[1] || '';
      setTimeout(() => compareAndUpdateAreas(suffix), 0);
      return;
    }
    
    const sMatch = ph.match(/^S(\d*)$/);
    if (sMatch && !ph.match(/^S[A-Z]/)) {
      const suffix = sMatch[1] || '';
      setTimeout(() => compareAndUpdateAreas(suffix), 0);
      return;
    }
  });
  
  addTrackedDocumentListener('blur', function(e) {
    const target = e.target;
    if (!target || !target.hasAttribute || !target.hasAttribute('data-ph')) return;
    const ph = target.getAttribute('data-ph');
    
    const dtichMatch = ph.match(/^DTich_dat_c(\d*)$/);
    if (dtichMatch) {
      const suffix = dtichMatch[1] || '';
      compareAndUpdateAreas(suffix);
      return;
    }
    
    const sMatch = ph.match(/^S(\d*)$/);
    if (sMatch && !ph.match(/^S[A-Z]/)) {
      const suffix = sMatch[1] || '';
      compareAndUpdateAreas(suffix);
      return;
    }
  }, true);

  function recalculateAllAreaComparisons() {
    const allInputs = document.querySelectorAll('input[data-ph]');
    const suffixes = new Set();
    
    allInputs.forEach(input => {
      const ph = input.getAttribute('data-ph');
      if (!ph) return;
      
      const dtichMatch = ph.match(/^DTich_dat_c(\d*)$/);
      if (dtichMatch) {
        const suffix = dtichMatch[1] || '';
        suffixes.add(suffix);
        return;
      }
      
      const sMatch = ph.match(/^S(\d*)$/);
      if (sMatch && !ph.match(/^S[A-Z]/)) {
        const suffix = sMatch[1] || '';
        suffixes.add(suffix);
      }
    });
    
    suffixes.forEach(suffix => compareAndUpdateAreas(suffix));
  }

  window.addEventListener('form-rendered', recalculateAllAreaComparisons);
  window.addEventListener('subgroup-added', recalculateAllAreaComparisons);
  window.addEventListener('data-filled', recalculateAllAreaComparisons);
  setTimeout(recalculateAllAreaComparisons, 100);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupAreaComparisonAutoUpdate);
} else {
  setupAreaComparisonAutoUpdate();
}

window.setupAreaComparisonAutoUpdate = setupAreaComparisonAutoUpdate;
function setupMeasurementPriceAutoUpdate() {
  const slFields = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLK', 'SLO'];
  function updateMeasurementPrices(suffix) {
    if (!window.measurementPriceManager) {
      console.warn('measurementPriceManager not available');
      return;
    }
    
    if (!window.measurementPriceManager.priceData) {
      console.warn('Price data not loaded yet');
      return;
    }
    
    const addressDKey = suffix ? `AddressD${suffix}` : 'AddressD';
    const addressAltKey = suffix ? `Dchi_dat${suffix}` : 'Dchi_dat';
    let addressGroup = document.querySelector(`.address-group[data-ph="${addressDKey}"]`) || document.querySelector(`.address-group[data-ph="${addressAltKey}"]`);
    if (!addressGroup) {
      const groupId = addressDKey.replace(/[^a-zA-Z0-9]/g, '_');
      addressGroup = document.getElementById(`${groupId}_address_group`);
    }
    
    if (!addressGroup) {return;}
    
    const groupId = addressGroup.id.replace('_address_group', '');
    const wardInput = document.getElementById(`${groupId}_ward`);
    if (!wardInput || !wardInput.value) {return;}
    const addressValue = wardInput.value;
    const hskvKey = suffix ? `HSKV${suffix}` : 'HSKV';
    const hskvInput = document.querySelector(`[data-ph="${hskvKey}"]`);
    
    if (hskvInput && window.measurementPriceManager.priceData) {
      const areaInfo = window.measurementPriceManager.priceData.areas.find(area => addressValue && addressValue.includes(area.name));
      if (areaInfo && areaInfo.HSKV) {
        hskvInput.value = areaInfo.HSKV;
        hskvInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    
    const quantityData = {};
    let hasAnyQuantity = false;
    
    slFields.forEach(field => {
      const fieldKey = suffix ? `${field}${suffix}` : field;
      const input = document.querySelector(`[data-ph="${fieldKey}"]`);
      if (input && input.value) {
        const value = parseInt(String(input.value).replace(/,/g, '').replace(/m²/g, '')) || 0;
        quantityData[field] = value;
        if (value > 0) hasAnyQuantity = true;
      } else {
        quantityData[field] = 0;
      }
    });
    
    if (!hasAnyQuantity) {return;}
    
    const result = window.measurementPriceManager.calculatePaymentValue(addressValue, quantityData);
    if (!result) {return;}
    const ctdvKey = suffix ? `CTDV${suffix}` : 'CTDV';
    const ctdvInput = document.querySelector(`[data-ph="${ctdvKey}"]`);
    if (ctdvInput) {
      const rawValue = result.CTDV.toString();
      ctdvInput.value = rawValue;
      const blurEvent = new Event('blur', { bubbles: true });
      ctdvInput.dispatchEvent(blurEvent);
      const ctdvTxtKey = suffix ? `CTDVTXT${suffix}` : 'CTDVTXT';
      const ctdvTxtInput = document.querySelector(`[data-ph="${ctdvTxtKey}"]`);
      if (ctdvTxtInput && window.numberToVietnameseWords) {ctdvTxtInput.value = window.numberToVietnameseWords(rawValue);}
      calculateGTTTFromCTDV(suffix);
    }
    
    const tongStKey = suffix ? `Tong_st${suffix}` : 'Tong_st';
    const tongStInput = document.querySelector(`[data-ph="${tongStKey}"]`);
    if (tongStInput && result.Tong_st !== undefined) {
      tongStInput.value = result.Tong_st;
      tongStInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
  
  function calculateGTTTFromCTDV(suffix = '') {
    const ctdvKey = suffix ? `CTDV${suffix}` : 'CTDV';
    const thueKey = suffix ? `Thue${suffix}` : 'Thue';
    const gtttKey = suffix ? `GTTT${suffix}` : 'GTTT';
    const thueVndKey = suffix ? `ThueVND${suffix}` : 'ThueVND';
    const ctdvInput = document.querySelector(`[data-ph="${ctdvKey}"]`);
    const thueInput = document.querySelector(`[data-ph="${thueKey}"]`);
    const gtttInput = document.querySelector(`[data-ph="${gtttKey}"]`);
    const thueVndInput = document.querySelector(`[data-ph="${thueVndKey}"]`);
    if (!ctdvInput || !gtttInput) return;
    const ctdvValue = parseFloat((ctdvInput.value || '0').replace(/,/g, ''));
    const thueValue = parseFloat((thueInput?.value || '0').replace(/,/g, '')) / 100;
    const thueVndValue = ctdvValue * thueValue;
    const gtttValue = ctdvValue + thueVndValue;
  
    if (thueVndInput && thueVndValue > 0) {
      thueVndInput.value = thueVndValue.toString();
      const blurEvent = new Event('blur', { bubbles: true });
      thueVndInput.dispatchEvent(blurEvent);
      const thueVndTxtKey = suffix ? `ThueVNDTXT${suffix}` : 'ThueVNDTXT';
      const thueVndTxtInput = document.querySelector(`[data-ph="${thueVndTxtKey}"]`);
      if (thueVndTxtInput && window.numberToVietnameseWords) {
        thueVndTxtInput.value = window.numberToVietnameseWords(thueVndValue.toString());
      }
    }
    
    if (gtttInput) {
      gtttInput.value = gtttValue.toString();
      const blurEvent = new Event('blur', { bubbles: true });
      gtttInput.dispatchEvent(blurEvent);
      const gtttTxtKey = suffix ? `GTTTTXT${suffix}` : 'GTTTTXT';
      const gtttTxtInput = document.querySelector(`[data-ph="${gtttTxtKey}"]`);
      if (gtttTxtInput && window.numberToVietnameseWords) {
        gtttTxtInput.value = window.numberToVietnameseWords(gtttValue.toString());
      }
    }
  }
  
  document.addEventListener('input', function(e) {
    const target = e.target;
    if (!target || !target.hasAttribute || !target.hasAttribute('data-ph')) return;
    const ph = target.getAttribute('data-ph');
    const slMatch = ph.match(/^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLK|SLO)(\d*)$/);
    if (slMatch) {
      const suffix = slMatch[2] || '';
      setTimeout(() => updateMeasurementPrices(suffix), 100);
      return;
    }
  
    const thueMatch = ph.match(/^Thue(\d*)$/);
    if (thueMatch) {
      const suffix = thueMatch[1] || '';
      setTimeout(() => calculateGTTTFromCTDV(suffix), 100);
      return;
    }
  });
  
  document.addEventListener('input', function(e) {
    const target = e.target;
    if (!target || !target.id) return;
    if (target.id.endsWith('_ward')) {
      const groupId = target.id.replace('_ward', '');
      const addressGroup = document.getElementById(`${groupId}_address_group`);
      if (addressGroup) {
        const ph = addressGroup.getAttribute('data-ph');
        const match = ph ? ph.match(/^(AddressD|Dchi_dat)(\d*)$/) : null;
        const suffix = match ? (match[2] || '') : '';
        setTimeout(() => updateMeasurementPrices(suffix), 200);
      }
    }
  });
  
  document.addEventListener('change', function(e) {
    const target = e.target;
    if (!target || !target.id) return;
    if (target.id.endsWith('_province') || target.id.endsWith('_district') || target.id.endsWith('_ward')) {
      const groupId = target.id.replace(/_province$|_district$|_ward$/, '');
      const addressGroup = document.getElementById(`${groupId}_address_group`);
      if (addressGroup) {
        const ph = addressGroup.getAttribute('data-ph');
        const match = ph ? ph.match(/^(AddressD|Dchi_dat)(\d*)$/) : null;
        const suffix = match ? (match[2] || '') : '';
        const delay = target.id.endsWith('_ward') ? 200 : 500;
        setTimeout(() => {updateMeasurementPrices(suffix);}, delay);
      }
    }
  });
  
  addTrackedDocumentListener('blur', function(e) {
    const target = e.target;
    if (!target || !target.hasAttribute || !target.hasAttribute('data-ph')) return;
    const ph = target.getAttribute('data-ph');
    const slMatch = ph.match(/^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLK|SLO)(\d*)$/);
    const addressMatch = ph.match(/^(AddressD|Dchi_dat)(\d*)$/);
    if (slMatch || addressMatch) {
      const suffix = (slMatch || addressMatch)[2] || '';
      updateMeasurementPrices(suffix);
    }
  }, true);
  
  function recalculateAllMeasurementPrices() {
    const allInputs = document.querySelectorAll('input[data-ph]');
    const suffixes = new Set();
    allInputs.forEach(input => {
      const ph = input.getAttribute('data-ph');
      if (!ph) return;
      const slMatch = ph.match(/^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLK|SLO)(\d*)$/);
      const addressMatch = ph.match(/^(AddressD|Dchi_dat)(\d*)$/);
      if (slMatch || addressMatch) {
        const suffix = (slMatch || addressMatch)[2] || '';
        suffixes.add(suffix);
      }
    });
    suffixes.forEach(suffix => updateMeasurementPrices(suffix));
  }
  
  window.addEventListener('form-rendered', recalculateAllMeasurementPrices);
  window.addEventListener('subgroup-added', recalculateAllMeasurementPrices);
  window.addEventListener('data-filled', recalculateAllMeasurementPrices);
  document.addEventListener('change', function(e) {
    const target = e.target;
    if (!target || !target.hasAttribute || !target.hasAttribute('data-ph')) return;
    const ph = target.getAttribute('data-ph');
    const addressMatch = ph.match(/^(AddressD|Dchi_dat)(\d*)$/);
    if (addressMatch) {
      const suffix = addressMatch[2] || '';
      setTimeout(() => updateMeasurementPrices(suffix), 200);
    }
  });
  setTimeout(recalculateAllMeasurementPrices, 500);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupMeasurementPriceAutoUpdate);
} else {
  setupMeasurementPriceAutoUpdate();
}

window.setupMeasurementPriceAutoUpdate = setupMeasurementPriceAutoUpdate;

function setupPriceLandAutoUpdate() {
  function updatePriceLandField(landPriceRefPh, suffix = '') {
    if (!window.landPriceManager) {
      console.warn('landPriceManager not available');
      return;
    }
    const baseName = landPriceRefPh.replace(suffix, '');
    const match = baseName.match(/^[A-Z]+_(.+)$/);
    if (!match) return;
    const priceLandPh = suffix ? `Gia1m2_${match[1]}${suffix}` : `Gia1m2_${match[1]}`;
    updatePriceFromLandPriceRef(landPriceRefPh, priceLandPh);
  }
  
  function updatePriceFromLandPriceRef(landPriceRefPh, priceLandPh) {
    const landPriceRefInput = document.querySelector(`[data-ph="${priceLandPh}"]`);
    const displayContainer = landPriceRefInput ? document.getElementById(`${landPriceRefInput.id}_display`) : null;
    if (!landPriceRefInput || !displayContainer) return;
    const landPriceRefSourceInput = document.querySelector(`[data-ph="${landPriceRefPh}"]`);
    if (!landPriceRefSourceInput) return;
    const landPriceData = landPriceRefSourceInput.dataset.landPriceData;
    if (!landPriceData) {
      landPriceRefInput.value = '';
      displayContainer.innerHTML = '<span class="price-land-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Chưa có giá</span>';
      return;
    }
    
    try {
      const landPrices = JSON.parse(landPriceData);
      if (!landPrices || landPrices.length === 0) {
        landPriceRefInput.value = '';
        displayContainer.innerHTML = '<span class="price-land-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Chưa có giá</span>';
        return;
      }
      
      const priceTexts = landPrices.map(lp => {
        const position = lp.position || 1;
        const priceField = `vt${position}`;
        const price = lp[priceField] || 0;
        const formattedPrice = window.formatWithCommas ? window.formatWithCommas(price.toString()).replace(/,/g, '.') : price;
        return `VT${position}:${formattedPrice}`;
      });
      
      landPriceRefInput.value = priceTexts.join('|');
      const chipsHtml = landPrices.map(lp => {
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
      displayContainer.innerHTML = chipsHtml;
      landPriceRefInput.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (e) {
      console.error('Error updating price_land field:', e);
      landPriceRefInput.value = '';
      displayContainer.innerHTML = '<span class="price-land-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Chưa có giá</span>';
    }
  }
  
  const observer = new MutationObserver((mutations) => {
    mutations.forEach(mutation => {
      if (mutation.type === 'attributes' && mutation.attributeName === 'data-land-price-data') {
        const input = mutation.target;
        const ph = input.getAttribute('data-ph');
        if (ph) {
          const match = ph.match(/^(.+?)(\d*)$/);
          const baseName = match ? match[1] : ph;
          const suffix = match ? match[2] : '';
          updatePriceLandField(ph, suffix);
        }
      }
    });
  });
  
  document.querySelectorAll('input[data-type="land_price_ref"]').forEach(input => {
    observer.observe(input, { attributes: true, attributeFilter: ['data-land-price-data'] });
    const ph = input.getAttribute('data-ph');
    if (ph && input.dataset.landPriceData) {
      const match = ph.match(/^(.+?)(\d*)$/);
      const baseName = match ? match[1] : ph;
      const suffix = match ? match[2] : '';
      updatePriceLandField(ph, suffix);
    }
  });
  
  document.addEventListener('change', function(e) {
    const target = e.target;
    if (!target || !target.hasAttribute || !target.hasAttribute('data-type')) return;
    const dataType = target.getAttribute('data-type');
    if (dataType === 'land_price_ref') {
      const ph = target.getAttribute('data-ph');
      if (ph) {
        const match = ph.match(/^(.+?)(\d*)$/);
        const baseName = match ? match[1] : ph;
        const suffix = match ? match[2] : '';
        setTimeout(() => updatePriceLandField(ph, suffix), 100);
      }
    }
  });
  
  function recalculateAllPriceLand() {
    document.querySelectorAll('input[data-type="land_price_ref"]').forEach(input => {
      const ph = input.getAttribute('data-ph');
      if (ph && input.dataset.landPriceData) {
        const match = ph.match(/^(.+?)(\d*)$/);
        const baseName = match ? match[1] : ph;
        const suffix = match ? match[2] : '';
        updatePriceLandField(ph, suffix);
      }
    });
  }
  window.addEventListener('form-rendered', recalculateAllPriceLand);
  window.addEventListener('subgroup-added', recalculateAllPriceLand);
  window.addEventListener('data-filled', recalculateAllPriceLand);
  setTimeout(recalculateAllPriceLand, 500);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupPriceLandAutoUpdate);
} else {
  setupPriceLandAutoUpdate();
}

window.setupPriceLandAutoUpdate = setupPriceLandAutoUpdate; 

function restoreLandPriceDisplays() {
  document.querySelectorAll('input[data-type="land_price_ref"]').forEach(input => {
    const id = input.id;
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
              <div class="land-price-chip" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; background: var(--accent-blue); color: white; border-radius: 12px; font-size: 0.75em; max-width: 100%;">
                <span style="font-weight: 600;">VT${position}:</span>
                <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
                <button 
                  onclick="event.stopPropagation(); window.removeLandPriceChipByIndex('${id}', ${index})" 
                  style="background: rgba(255,255,255,0.3); border: none; color: white; width: 16px; height: 16px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 0.9em; padding: 0; line-height: 1;"
                  title="Xóa vị trí này"
                >×</button>
              </div>
            `;
          }).join('');
          displayContainer.innerHTML = chipsHtml;
        } else {
          displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click để chọn từ bảng giá đất...</span>';
        }
      } catch (e) {
        displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click để chọn từ bảng giá đất...</span>';
      }
    }
  });
  
  document.querySelectorAll('input[data-type="land_price_ref"]').forEach(landPriceRefInput => {
    const ph = landPriceRefInput.getAttribute('data-ph');
    if (ph && landPriceRefInput.dataset.landPriceData) {
      const baseName = ph.replace(/\d*$/, '');
      const match = baseName.match(/^[A-Z]+_(.+)$/);
      if (!match) return;
      const suffix = ph.match(/\d*$/)?.[0] || '';
      const priceLandPh = suffix ? `Gia1m2_${match[1]}${suffix}` : `Gia1m2_${match[1]}`;
      const priceLandInput = document.querySelector(`[data-ph="${priceLandPh}"]`);
      const displayContainer = priceLandInput ? document.getElementById(`${priceLandInput.id}_display`) : null;
      if (!priceLandInput || !displayContainer) return;
      
      try {
        const landPrices = JSON.parse(landPriceRefInput.dataset.landPriceData);
        if (!landPrices || landPrices.length === 0) {
          priceLandInput.value = '';
          displayContainer.innerHTML = '<span class="price-land-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Chưa có giá</span>';
          return;
        }
        
        const priceTexts = landPrices.map(lp => {
          const position = lp.position || 1;
          const priceField = `vt${position}`;
          const price = lp[priceField] || 0;
          const formattedPrice = window.formatWithCommas ? window.formatWithCommas(price.toString()).replace(/,/g, '.') : price;
          return `VT${position}:${formattedPrice}`;
        });
        
        priceLandInput.value = priceTexts.join('|');
        const chipsHtml = landPrices.map(lp => {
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
        displayContainer.innerHTML = chipsHtml;
      } catch (e) {
        priceLandInput.value = '';
        displayContainer.innerHTML = '<span class="price-land-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Chưa có giá</span>';
      }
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
                if (window.restoreLandPriceDisplays) {window.restoreLandPriceDisplays();}}, 50);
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
  let dates = [];
  if (hiddenInput.value) {
    try {
      dates = JSON.parse(hiddenInput.value);
      renderChips();
    } catch (e) {
      dates = [];
    }
  }
  
  function renderChips() {
    chipsContainer.innerHTML = '';
    dates.forEach((date, index) => {
      const chip = document.createElement('div');
      chip.className = 'multi-date-chip';
      chip.innerHTML = `<span>${date}</span><span class="multi-date-chip-remove" data-index="${index}">×</span>`;
      chipsContainer.appendChild(chip);
    });
    hiddenInput.value = JSON.stringify(dates);
    chipsContainer.querySelectorAll('.multi-date-chip-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        const index = parseInt(btn.dataset.index);
        dates.splice(index, 1);
        renderChips();
      });
    });
  }
  
  function addDate() {
    const dateValue = dateInput.value.trim();
    if (!dateValue) return;
    if (dates.includes(dateValue)) {
      if (window.showWarning) {window.showWarning('Ngày này đã được thêm');}
      return;
    }
    dates.push(dateValue);
    renderChips();
    dateInput.value = '';
    if (dateInput._flatpickr) {dateInput._flatpickr.clear();}
  }
  
  addBtn.addEventListener('click', addDate);
  dateInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addDate();
    }
  });
  dateInput.addEventListener('input', () => {addBtn.disabled = !dateInput.value.trim();});
  addBtn.disabled = true;
}

if (typeof window !== 'undefined') {window.setupMultiDateField = setupMultiDateField}

function setupAutoCalculation() {
  document.querySelectorAll('input[data-ph^="Slan_Bthuong"], input[data-ph^="Stien_Dcoc"]').forEach(input => {
    const ph = input.getAttribute('data-ph');
    if (input._autoCalcListener) {
      input.removeEventListener('input', input._autoCalcListener);
      input.removeEventListener('change', input._autoCalcListener);
    }
    
    const calculateStienBthuong = () => {
      let suffix = '';
      if (ph.startsWith('Slan_Bthuong')) {
        suffix = ph.replace('Slan_Bthuong', '');
      } else if (ph.startsWith('Stien_Dcoc')) {
        suffix = ph.replace('Stien_Dcoc', '');
      }
      
      const slanInput = document.querySelector(`[data-ph="Slan_Bthuong${suffix}"]`);
      const stienDcocInput = document.querySelector(`[data-ph="Stien_Dcoc${suffix}"]`);
      const stienBthuongInput = document.querySelector(`[data-ph="Stien_Bthuong${suffix}"]`);
      if (!slanInput || !stienDcocInput || !stienBthuongInput) return;
      const slanValue = slanInput.value || '0';
      const stienDcocValue = stienDcocInput.value || '0';
      const slan = parseFloat(slanValue.replace(/,/g, '')) || 0;
      const stienDcoc = parseFloat(stienDcocValue.replace(/,/g, '')) || 0;
      const result = slan * stienDcoc;
    
      if (result > 0) {
        const formatted = result.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        stienBthuongInput.value = formatted;
        const stienBthuongTxtInput = document.querySelector(`[data-ph="Stien_Bthuong${suffix}TXT"]`);
        if (stienBthuongTxtInput && window.numberToVietnameseWords) {
          stienBthuongTxtInput.value = window.numberToVietnameseWords(result);
        }
        
        stienBthuongInput.dispatchEvent(new Event('input', { bubbles: true }));
        stienBthuongInput.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        stienBthuongInput.value = '';
        const stienBthuongTxtInput = document.querySelector(`[data-ph="Stien_Bthuong${suffix}TXT"]`);
        if (stienBthuongTxtInput) {
          stienBthuongTxtInput.value = '';
        }
      }
    };
  
    input._autoCalcListener = calculateStienBthuong;
    input.addEventListener('input', calculateStienBthuong);
    input.addEventListener('change', calculateStienBthuong);
  });
}

if (typeof window !== 'undefined') {window.setupAutoCalculation = setupAutoCalculation;}
