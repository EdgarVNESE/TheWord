const SuffixHelpers = {
  extractNumericSuffix(placeholder) {
    if (!placeholder) return '';
    const match = placeholder.match(/(\d+)$/);
    return match ? match[1] : '';
  },

  extractLetterNumberSuffix(placeholder) {
    if (!placeholder) return '';
    const letterMatch = placeholder.match(/^MDSD_dat_([A-Z])_[SD](\d*)$/);
    if (letterMatch) {
      return `_${letterMatch[1]}${letterMatch[2]}`;
    }

    const letterOnlyMatch = placeholder.match(/^MDSD_dat_([A-Z])(\d*)$/);
    if (letterOnlyMatch) {
      return `_${letterOnlyMatch[1]}${letterOnlyMatch[2]}`;
    }
    return '';
  },

  buildPlaceholder(baseName, suffix) {
    return suffix ? `${baseName}${suffix}` : baseName;
  },

  buildPlaceholders(baseNames, suffix) {
    return baseNames.map(name => this.buildPlaceholder(name, suffix));
  },

  extractLandTypeSuffix(detailPh) {
    let suffix = '';
    let sizePh = '';
    let basicPh = '';
    let thsdPh = '';
    
    const letterMatch = detailPh.match(/^MDSD_dat_([A-Z])_D(\d*)$/);
    if (letterMatch) {
      const letter = letterMatch[1];
      const number = letterMatch[2];
      suffix = `_${letter}${number}`;
      sizePh = `MDSD_dat${suffix}_S`;
      basicPh = `MDSD_dat${suffix}`;
      thsdPh = `THSD_dat${letter}${number}`;
      return { suffix, sizePh, basicPh, thsdPh };
    }
    
    if (detailPh.startsWith('MDSD_dat_D')) {
      suffix = detailPh.replace('MDSD_dat_D', '');
      sizePh = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
      basicPh = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
      thsdPh = suffix ? `THSD_dat${suffix}` : 'THSD_dat';
      return { suffix, sizePh, basicPh, thsdPh };
    }
    return { suffix, sizePh, basicPh, thsdPh };
  }
};

const DropdownNavigator = {
  setup(input, dropdown, onSelect, itemSelector = null) {
    let selectedIndex = -1;
    
    const getItems = () => {
      if (itemSelector) {
        return dropdown.querySelectorAll(itemSelector);
      }
      return dropdown.querySelectorAll('.dropdown-item, .area-suggestion-item, .dropdown-option, .land-type-dropdown-item');
    };
    
    input.addEventListener('keydown', (e) => {
      if (dropdown.style.display !== 'block') return;
      
      const items = getItems();
      if (items.length === 0) return;
      
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        selectedIndex = (selectedIndex + 1) % items.length;
        this.updateSelection(items, selectedIndex);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        selectedIndex = selectedIndex <= 0 ? items.length - 1 : selectedIndex - 1;
        this.updateSelection(items, selectedIndex);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < items.length) {
          const value = items[selectedIndex].getAttribute('data-value');
          if (value && onSelect) {
            onSelect(value);
            dropdown.style.display = 'none';
            selectedIndex = -1;
          }
        }
      } else if (e.key === 'Escape') {
        dropdown.style.display = 'none';
        selectedIndex = -1;
      }
    });
    
    return {
      getSelectedIndex: () => selectedIndex,
      reset: () => { selectedIndex = -1; }
    };
  },

  updateSelection(items, index) {
    items.forEach((item, i) => {
      if (i === index) {
        item.classList.add('selected');
        item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } else {
        item.classList.remove('selected');
      }
    });
  }
};

const EventHelpers = {
  dispatchInputChange(element) {
    if (!element) return;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  },

  dispatchInputChangeBlur(element) {
    if (!element) return;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    element.dispatchEvent(new Event('blur', { bubbles: true }));
  },

  dispatchChange(element) {
    if (!element) return;
    element.dispatchEvent(new Event('change', { bubbles: true }));
  },

  dispatchInput(element) {
    if (!element) return;
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }
};

const FieldTypeHelpers = {
  isLandTypeField(fieldType) {
    return fieldType === 'land_type' || 
           fieldType === 'land_type_size' || 
           fieldType === 'land_type_detail';
  },

  isSkippableField(fieldType) {
    return fieldType === 'htsd_custom' || this.isLandTypeField(fieldType);
  },

  isSpecialPriceField(fieldType) {
    return fieldType === 'land_price_ref' || fieldType === 'price_land';
  },

  isMultiDateField(fieldType) {
    return fieldType === 'multi-date';
  },

  isAddressField(fieldType) {
    return fieldType === 'address-select';
  }
};

const PlaceholderKeyHelpers = {
  buildLandTypeKeys(suffix) {
    if (suffix.startsWith('_')) {
      return {
        loaiDatKey: `MDSD_dat${suffix}`,
        loaiDatSKey: `MDSD_dat${suffix}_S`,
        loaiDatDKey: `MDSD_dat${suffix}_D`,
        thsdKey: `THSD_dat${suffix.replace('_', '')}`
      };
    } else if (suffix === '') {
      return {
        loaiDatKey: 'MDSD_dat',
        loaiDatSKey: 'MDSD_dat_S',
        loaiDatDKey: 'MDSD_dat_D',
        thsdKey: 'THSD_dat'
      };
    } else {
      return {
        loaiDatKey: `MDSD_dat${suffix}`,
        loaiDatSKey: `MDSD_dat_S${suffix}`,
        loaiDatDKey: `MDSD_dat_D${suffix}`,
        thsdKey: `THSD_dat${suffix}`
      };
    }
  },

  buildSessionKeys(suffix) {
    return {
      qshKey: suffix ? `GCN_so${suffix}` : 'GCN_so',
      tdsKey: suffix ? `TDS${suffix}` : 'TDS',
      tbdKey: suffix ? `TBD${suffix}` : 'TBD'
    };
  }
};

if (typeof window !== 'undefined') {
  window.OtherHelpers = {
    SuffixHelpers,
    DropdownNavigator,
    EventHelpers,
    FieldTypeHelpers,
    PlaceholderKeyHelpers
  };
}
