const GENERIC_FORM_STATE_KEY = '__genericFormHandlerState';

function getGenericFormState() {
  if (!window[GENERIC_FORM_STATE_KEY]) {
    window[GENERIC_FORM_STATE_KEY] = {
      cleanup: null,
      timers: new Set(),
      rafs: new Set(),
    };
  }
  return window[GENERIC_FORM_STATE_KEY];
}

function parseLandTypeAreaEntry(entry) {
  const trimmed = entry.trim();
  if (!trimmed) return null;
  const detailMatch = trimmed.match(/^([A-Z]+)\|[^|]*\|(\d+(?:\.\d+)?)/i);
  if (detailMatch) return { code: detailMatch[1].toUpperCase(), area: parseFloat(detailMatch[2]) };
  const pipeMatch = trimmed.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/i);
  if (pipeMatch) return { code: pipeMatch[1].toUpperCase(), area: parseFloat(pipeMatch[2]) };
  const colonMatch = trimmed.match(/^([A-Z]+):\s*(\d+(?:\.\d+)?)/i);
  if (colonMatch) return { code: colonMatch[1].toUpperCase(), area: parseFloat(colonMatch[2]) };
  return null;
}

function sortLandCodes(codes) {
  const LAND_TYPE_ORDER = ['ODT','ONT','NOP','NTS','NKD','NPK','BKK','CLN','CSH','TSO','LMN','LMNS','DGT','DTT','DTL','HPC','HTH','MNC','RSO','SAN','SKD','TCD','TCP','VPK'];
  return [...codes].sort((a, b) => {
    const ai = LAND_TYPE_ORDER.indexOf(a);
    const bi = LAND_TYPE_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
}

function formatArea(total) {
  if (!Number.isFinite(total)) return '';
  return total % 1 === 0 ? String(Math.round(total)) : String(total);
}

function computeLandAggregateFields(data) {
  const suffixes = new Set(['']);
  Object.keys(data).forEach(key => {
    const match = key.match(/^(?:MDSD_dat_S|MDSD_dat_D)(\d*)$/);
    if (match) suffixes.add(match[1]);
  });

  const currentTotals = {};
  const oldTotals = {};
  const codeOrder = [];

  suffixes.forEach(suffix => {
    const mdsdSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
    const mdsdDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
    const mdsdCKey = suffix ? `MDSD_dat_C_S${suffix}` : 'MDSD_dat_C_S';
    const hasMdsdS = data[mdsdSKey]?.trim();
    const curSource = hasMdsdS ? mdsdSKey : (data[mdsdDKey]?.trim() ? mdsdDKey : '');
    const curVal = curSource ? String(data[curSource]).trim() : '';
    const oldVal = data[mdsdCKey]?.trim() ? String(data[mdsdCKey]).trim() : '';

    const parseEntries = (raw) => {
      const totals = {};
      raw.split(';').map(e => e.trim()).filter(Boolean).forEach(entry => {
        if (entry.includes('Loại đất')) return;
        const parsed = parseLandTypeAreaEntry(entry);
        if (!parsed || !parsed.code || !Number.isFinite(parsed.area)) return;
        if (!totals[parsed.code]) codeOrder.push(parsed.code);
        totals[parsed.code] = Math.round(((totals[parsed.code] || 0) + parsed.area) * 100) / 100;
      });
      return totals;
    };

    const curParsed = parseEntries(curVal);
    Object.entries(curParsed).forEach(([code, area]) => {
      currentTotals[code] = Math.round(((currentTotals[code] || 0) + area) * 100) / 100;
    });

    const oldParsed = parseEntries(oldVal);
    Object.entries(oldParsed).forEach(([code, area]) => {
      oldTotals[code] = Math.round(((oldTotals[code] || 0) + area) * 100) / 100;
    });
  });

  const allCodes = [...new Set(codeOrder)];
  const sortedCodes = sortLandCodes(allCodes);

  if (sortedCodes.length > 0) {
    const parts = sortedCodes.map(code => `${code}: ${formatArea(currentTotals[code])}m²`);
    data.TDTich_LD = parts.join('; ');
  } else {
    delete data.TDTich_LD;
  }

  const oldCodes = [...new Set(Object.keys(oldTotals))];
  const sortedOldCodes = sortLandCodes(oldCodes);
  if (sortedOldCodes.length > 0) {
    const oldParts = sortedOldCodes.map(code => `${code}: ${formatArea(oldTotals[code])}m²`);
    data.TDTich_LDC = oldParts.join('; ');
  } else {
    delete data.TDTich_LDC;
  }

  const tldParts = [];
  sortedCodes.forEach(code => {
    const cur = currentTotals[code] || 0;
    const old = oldTotals[code] || 0;
    const diff = Math.round((cur - old) * 100) / 100;
    if (diff > 0) {
      tldParts.push(`${code} tăng ${formatArea(diff)}m²`);
    } else if (diff < 0) {
      tldParts.push(`${code} giảm ${formatArea(Math.abs(diff))}m²`);
    }
  });
  if (tldParts.length > 0) {
    data.Tgiam_TLD = tldParts.join('; ');
  } else {
    delete data.Tgiam_TLD;
  }

  const ldVtCodes = new Set([...sortedCodes, ...sortLandCodes([...new Set(Object.keys(oldTotals))])]);
  const ldVtSorted = sortLandCodes([...ldVtCodes]);
  if (ldVtSorted.length > 0) {
    const COL1 = 30, COL2 = 42;
    const lines = ldVtSorted.map(code => {
      const area = currentTotals[code] || oldTotals[code] || 0;
      const locPart = '';
      const part1 = `+ Loại đất ${code}`;
      const part3 = `Diện tích: ${formatArea(area)}m².`;
      return part1.padEnd(COL1, ' ') + part3;
    });
    data.LD_VT = lines.join('\n');
  } else {
    delete data.LD_VT;
  }
}

function updateAggregateFieldsDisplay() {
  const data = {};
  document.querySelectorAll('input[data-ph^="MDSD_dat"]').forEach(el => {
    const ph = el.getAttribute('data-ph');
    if (ph) {
      const value = el.value?.trim();
      if (value) data[ph] = value;
    }
  });
  
  document.querySelectorAll('.land-type-size-container[data-type="land_type_detail"]').forEach(container => {
    const hiddenInput = container.querySelector('input[type="hidden"][data-ph]');
    if (!hiddenInput) return;
    const ph = hiddenInput.getAttribute('data-ph');
    if (!ph || !ph.startsWith('MDSD_dat_D')) return;
    
    const tagsWrapper = container.querySelector('.tags-wrapper');
    if (tagsWrapper) {
      const tags = tagsWrapper.querySelectorAll('.land-type-tag');
      if (tags.length > 0) {
        const tagValues = [];
        tags.forEach(tagEl => {
          const codeSpan = tagEl.querySelector('.tag-code');
          const locationSpan = tagEl.querySelector('.tag-location');
          const areaSpan = tagEl.querySelector('.tag-area');
          if (codeSpan) {
            const code = codeSpan.textContent.trim();
            if (code) {
              let location = '';
              let area = '';
              if (locationSpan) {
                const locationText = locationSpan.textContent.trim();
                location = locationText.replace(/^-\s*VT/, '').replace(/^-\s*/, '').trim();
              }
              if (areaSpan) {
                const areaText = areaSpan.textContent.trim();
                const areaMatch = areaText.match(/(\d+(?:\.\d+)?)/);
                area = areaMatch ? areaMatch[1] : '';
              }
              tagValues.push(`${code}|${location}|${area}`);
            }
          }
        });
        if (tagValues.length > 0) {
          data[ph] = tagValues.join(';');
        }
      }
    }
  });
  
  computeLandAggregateFields(data);
  
  ['TDTich_LD', 'TDTich_LDC', 'Tgiam_TLD', 'LD_VT'].forEach(field => {
    const input = document.querySelector(`input[data-ph="${field}"], textarea[data-ph="${field}"]`);
    if (input && data[field] !== undefined) {
      input.value = data[field];
    }
  });
}

function createDisposerBag() {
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
          console.error('genericFormHandler cleanup error:', error);
        }
      }
    }
  };
}

function registerTimer(handler, delay, bag) {
  const id = setTimeout(handler, delay);
  if (bag) bag.add(() => clearTimeout(id));
  const state = getGenericFormState();
  state.timers.add(id);
  return id;
}

function registerRaf(handler, bag) {
  const id = requestAnimationFrame(handler);
  if (bag) bag.add(() => cancelAnimationFrame(id));
  const state = getGenericFormState();
  state.rafs.add(id);
  return id;
}

function cleanupGenericFormState() {
  const state = getGenericFormState();
  if (typeof state.cleanup === 'function') {
    try { state.cleanup(); } catch (error) { console.error('genericFormHandler state cleanup error:', error); }
  }
  state.cleanup = null;
  state.timers.forEach(id => clearTimeout(id));
  state.rafs.forEach(id => cancelAnimationFrame(id));
  state.timers.clear();
  state.rafs.clear();
  if (typeof window.cleanupAllEventListeners === 'function') {
    try { window.cleanupAllEventListeners(); } catch (error) { console.error('cleanupAllEventListeners error:', error); }
  }
  if (window._reuseDataClickHandler) {
    document.removeEventListener('click', window._reuseDataClickHandler);
    window._reuseDataClickHandler = null;
  }
  
  try {
    document.querySelectorAll('input[type="text"]').forEach(input => {
      if (input._flatpickr) {
        try {
          input._flatpickr.destroy();
          delete input._flatpickr;
        } catch (error) {
          console.error('Error destroying flatpickr instance:', error);
        }
      }
    });
    
    document.querySelectorAll('.flatpickr-calendar').forEach(calendar => {
      try {
        calendar.remove();
      } catch (error) {
        console.error('Error removing flatpickr calendar:', error);
      }
    });
    
    document.querySelectorAll('input[type="hidden"][data-ph]').forEach(hiddenInput => {
      try {
        hiddenInput.remove();
      } catch (error) {
        console.error('Error removing hidden input:', error);
      }
    });
  } catch (error) {
    console.error('Error during flatpickr cleanup:', error);
  }
}

function registerCleanup(disposer) {
  const state = getGenericFormState();
  if (typeof disposer === 'function') {
    if (typeof state.cleanup !== 'function') { state.cleanup = () => {};}
    const previousCleanup = state.cleanup;
    state.cleanup = () => {
      try { previousCleanup(); } catch (error) { console.error('genericFormHandler chained cleanup error:', error); }
      try { disposer(); } catch (error) { console.error('genericFormHandler registered cleanup error:', error); }
    };
  }
}

function setupLandTypeSync() {return window.LandTypeHandlers?.setupLandTypeSync?.();}
function generateAllLandTypeFormats(...args) {return window.LandTypeHandlers?.generateAllLandTypeFormats?.(...args);}
function renderSingleSubgroup(...args){return window.SubgroupRenderer?.renderSingleSubgroup?.(...args); }
function getGenericFormUIMode() {
  try {
    return window.localStorage?.getItem('genericFormLayoutMode') || 'domain';
  } catch (error) {
    return 'domain';
  }
}

function setGenericFormUIMode(mode) {
  try { window.localStorage?.setItem('genericFormLayoutMode', mode); } catch (error) {}
}

function isWorkflowLayoutMode() {return getGenericFormUIMode() === 'workflow';}

function getLayoutLabel(mode) {
  return mode === 'workflow' ? 'WorkflowLayout' : 'DomainLayout';
}

function renderGlobalLayoutSwitchButton() {
  const currentMode = getGenericFormUIMode();
  const nextMode = currentMode === 'workflow' ? 'domain' : 'workflow';
  const isWorkflow = currentMode === 'workflow';
  
  return `
    <button type="button" class="ui-mode-btn global-layout-switch-btn" data-ui-mode="${nextMode}" style="
      display: flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      padding: 0;
      border-radius: 8px;
      border: 2px solid ${isWorkflow ? '#10b981' : '#3b82f6'};
      background: ${isWorkflow ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)'};
      color: white;
      cursor: pointer;
      box-shadow: 0 2px 8px ${isWorkflow ? 'rgba(16, 185, 129, 0.3)' : 'rgba(59, 130, 246, 0.3)'};
      transition: all 0.2s ease;
    " onmouseover="this.style.transform='translateY(-1px)';this.style.boxShadow='0 4px 12px ${isWorkflow ? 'rgba(16, 185, 129, 0.4)' : 'rgba(59, 130, 246, 0.4)'}'" onmouseout="this.style.transform='translateY(0)';this.style.boxShadow='0 2px 8px ${isWorkflow ? 'rgba(16, 185, 129, 0.3)' : 'rgba(59, 130, 246, 0.3)'}'">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        ${isWorkflow 
          ? '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line>'
          : '<rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect>'
        }
      </svg>
    </button>
  `;
}

function mountGlobalLayoutSwitcher() {
  const host = document.getElementById('layoutModeSwitcherHost');
  if (!host) return;
  host.innerHTML = renderGlobalLayoutSwitchButton();
  const btn = host.querySelector('.global-layout-switch-btn');
  if (!btn) return;
  const onClick = () => {
    const nextMode = btn.dataset.uiMode || 'domain';
    setGenericFormUIMode(nextMode);
    if (window.mainAppInstance && typeof window.mainAppInstance.loadFormForFile === 'function' && window.mainAppInstance.selectedFile) {
      window.mainAppInstance.loadFormForFile(window.mainAppInstance.selectedFile);
      mountGlobalLayoutSwitcher();
    }
  };
  btn.addEventListener('click', onClick);
}

function renderReuseDataDropdown(...args){return window.SubgroupRenderer?.renderReuseDataDropdown?.(...args);}
function sortGenericFields(...args){return window.SubgroupRenderer?.sortGenericFields?.(...args);}
function renderGenericInputField(...args){return window.InputFields?.renderGenericInputField?.(...args);}
function renderDropdownOptions(...args){return window.InputFields?.renderDropdownOptions?.(...args);}
function fillFormWithMenData(...args){return window.DataFiller?.fillFormWithMenData?.(...args);}
let idToPhGeneric = {};

function getWorkflowSortedSubgroups(subgroups) {
  return [...subgroups].sort((a, b) => {
    const aId = window.PlaceholderHelpers.getSubgroupId(a);
    const bId = window.PlaceholderHelpers.getSubgroupId(b);
    const aMen = /^MEN(\d+)$/.test(aId);
    const bMen = /^MEN(\d+)$/.test(bId);
    if (aMen && bMen) { return (parseInt(aId.replace('MEN', ''), 10) || 0) - (parseInt(bId.replace('MEN', ''), 10) || 0);}
    if (aMen) return -1;
    if (bMen) return 1;
    return 0;
  });
}

function getWorkflowLandSortedSubgroups(subgroups) {
  return [...subgroups].sort((a, b) => {
    const aId = window.PlaceholderHelpers.getSubgroupId(a);
    const bId = window.PlaceholderHelpers.getSubgroupId(b);
    const aInfo = /^INFO(\d*)$/.test(aId);
    const bInfo = /^INFO(\d*)$/.test(bId);
    const normalize = (id) => (id === 'INFO' ? 1 : (parseInt(String(id).replace('INFO', ''), 10) || 0));
    if (aInfo && bInfo) { return normalize(aId) - normalize(bId);}
    if (aInfo) return -1;
    if (bInfo) return 1;
    return 0;
  });
}

function getWorkflowAssetSortedSubgroups(subgroups) {
  return [...subgroups].sort((a, b) => {
    const aId = window.PlaceholderHelpers.getSubgroupId(a);
    const bId = window.PlaceholderHelpers.getSubgroupId(b);
    const aAsset = /^ASSET(\d*)$/.test(aId);
    const bAsset = /^ASSET(\d*)$/.test(bId);
    const normalize = (id) => (id === 'ASSET' ? 1 : (parseInt(String(id).replace('ASSET', ''), 10) || 0));
    if (aAsset && bAsset) { return normalize(aId) - normalize(bId);}
    if (aAsset) return -1;
    if (bAsset) return 1;
    return 0;
  });
}

function getWorkflowCTISortedSubgroups(subgroups) {
  return [...subgroups].sort((a, b) => {
    const aId = window.PlaceholderHelpers.getSubgroupId(a);
    const bId = window.PlaceholderHelpers.getSubgroupId(b);
    const aContract = /^CONTRACT(\d*)$/.test(aId);
    const bContract = /^CONTRACT(\d*)$/.test(bId);
    const normalize = (id) => (id === 'CONTRACT' ? 1 : (parseInt(String(id).replace('CONTRACT', ''), 10) || 0));
    if (aContract && bContract) { return normalize(aId) - normalize(bId); }
    if (aContract) return -1;
    if (bContract) return 1;
    return 0;
  });
}

function reorderWorkflowSubgroups(groupDiv) {
  if (!groupDiv || !isWorkflowLayoutMode()) return;
  const subgroups = Array.from(groupDiv.querySelectorAll('.form-subgroup[data-subgroup-id]'));
  if (subgroups.length === 0) return;
  const sorted = subgroups.sort((a, b) => {
    const aId = a.getAttribute('data-subgroup-id') || '';
    const bId = b.getAttribute('data-subgroup-id') || '';
    const aMen = /^MEN(\d+)$/.test(aId);
    const bMen = /^MEN(\d+)$/.test(bId);
    const aInfo = /^INFO\d*$/.test(aId);
    const bInfo = /^INFO\d*$/.test(bId);
    const aPage = /^HOME\d*$/.test(aId);
    const bPage = /^HOME\d*$/.test(bId);
    const aAsset = /^ASSET\d*$/.test(aId);
    const bAsset = /^ASSET\d*$/.test(bId);
    const aContract = /^CONTRACT\d*$/.test(aId);
    const bContract = /^CONTRACT\d*$/.test(bId);

    if (aMen || bMen) {
      if (aMen && bMen) return (parseInt(aId.replace('MEN', ''), 10) || 0) - (parseInt(bId.replace('MEN', ''), 10) || 0);
      if (aMen) return -1;
      return 1;
    }
    if (aInfo || bInfo) {
      if (aInfo && bInfo) {
        const na = aId === 'INFO' ? 1 : (parseInt(aId.replace('INFO', ''), 10) || 0);
        const nb = bId === 'INFO' ? 1 : (parseInt(bId.replace('INFO', ''), 10) || 0);
        return na - nb;
      }
      if (aInfo) return -1;
      return 1;
    }
    if (aContract || bContract) {
      if (aContract && bContract) {
        const na = aId === 'CONTRACT' ? 1 : (parseInt(aId.replace('CONTRACT', ''), 10) || 0);
        const nb = bId === 'CONTRACT' ? 1 : (parseInt(bId.replace('CONTRACT', ''), 10) || 0);
        return na - nb;
      }
      if (aContract) return -1;
      return 1;
    }
    if (aPage || bPage) {
      if (aPage && bPage) return 0;
      if (aPage) return -1;
      return 1;
    }
    if (aAsset || bAsset) {
      if (aAsset && bAsset) {
        const na = aId === 'ASSET' ? 1 : (parseInt(aId.replace('ASSET', ''), 10) || 0);
        const nb = bId === 'ASSET' ? 1 : (parseInt(bId.replace('ASSET', ''), 10) || 0);
        return na - nb;
      }
      if (aAsset) return -1;
      return 1;
    }
    return 0;
  });
  sorted.forEach(node => groupDiv.appendChild(node));
}

function getWorkflowInsertBeforeNode(groupDiv, subgroupId, groupKey) {
  if (!groupDiv || !isWorkflowLayoutMode()) return null;
  const nodes = Array.from(groupDiv.querySelectorAll('.form-subgroup[data-subgroup-id]'));
  const normalizeNum = (id, prefix) => {
    const clean = id.replace(prefix, '');
    return clean === '' ? 1 : (parseInt(clean, 10) || 0);
  };

  const getType = (id) => {
    if (/^INFO\d*$/.test(id)) return 'INFO';
    if (/^ASSET\d*$/.test(id)) return 'ASSET';
    if (/^HOME\d*$/.test(id)) return 'PAGE';
    if (/^MEN\d+$/.test(id)) return 'MEN';
    if (/^CONTRACT\d*$/.test(id)) return 'CTI';
    return 'OTHER';
  };

  const targetType = getType(subgroupId);
  const targetNum = (targetType === 'INFO' || targetType === 'ASSET' || targetType === 'CTI')
    ? normalizeNum(subgroupId, targetType === 'INFO' ? 'INFO' : targetType === 'ASSET' ? 'ASSET' : 'CONTRACT')
    : 0;

  const typeOrder = { MEN: 1, INFO: 2, CTI: 3, PAGE: 4, ASSET: 5 };
  const firstHigherType = nodes.find(node => {
    const id = node.getAttribute('data-subgroup-id') || '';
    const t = getType(id);
    return typeOrder[t] > typeOrder[targetType];
  });
  if (firstHigherType) return firstHigherType;

  if (targetType === 'INFO' || targetType === 'ASSET' || targetType === 'CTI') {
    const prefix = targetType === 'INFO' ? 'INFO' : targetType === 'ASSET' ? 'ASSET' : 'CONTRACT';
    const sameTypeHigher = nodes.find(node => {
      const id = node.getAttribute('data-subgroup-id') || '';
      if (getType(id) !== targetType) return false;
      return normalizeNum(id, prefix) > targetNum;
    });
    if (sameTypeHigher) return sameTypeHigher;
  }

  return null;
}

function registerListener(target, type, handler, options, bag) {
  if (!target || !target.addEventListener) return;
  target.addEventListener(type, handler, options);
  bag.add(() => {
    try {
      target.removeEventListener(type, handler, options);
    } catch (error) {
      console.error('genericFormHandler removeEventListener error:', error);
    }
  });
}

function buildTemplateAwarePlaceholderMapping(config, allPlaceholders) {
  const templatePlaceholders = window.currentTemplate?.selectedFile?.placeholders || {};
  const subgroupToGroup = {};

  Object.keys(templatePlaceholders).forEach(groupKey => {
    const groupPlaceholders = templatePlaceholders[groupKey] || [];
    groupPlaceholders.forEach(subgroupId => { subgroupToGroup[subgroupId] = groupKey;});
  });

  const originalMapping = window.buildPlaceholderMapping(config, allPlaceholders) || {};
  const correctedMapping = {};

  Object.keys(originalMapping).forEach(placeholder => {
    const def = originalMapping[placeholder];
    if (!def) return;
    const subgroupId = def.subgroup;
    const mappedGroup = subgroupToGroup[subgroupId];
    correctedMapping[placeholder] = mappedGroup ? { ...def, group: mappedGroup } : def;
  });
  return correctedMapping;
}

function setupLandAggregateUpdateListeners(bag) {
  let debounceTimer = null;
  
  const handleMDSDChange = (e) => {
    const target = e.target;
    if (!target) return;
    
    const ph = target.getAttribute('data-ph');
    if (!ph || !ph.startsWith('MDSD_dat')) return;
    
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      updateAggregateFieldsDisplay();
      debounceTimer = null;
    }, 50);
  };
  
  document.addEventListener('change', handleMDSDChange, true);
  document.addEventListener('input', handleMDSDChange, true);
  
  if (bag) {
    bag.add(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      document.removeEventListener('change', handleMDSDChange, true);
      document.removeEventListener('input', handleMDSDChange, true);
    });
  }
}

async function renderGenericForm(placeholders, config, folderPath) {
  const state = getGenericFormState();
  const previousCleanup = state.cleanup;
  cleanupGenericFormState();
  if (typeof previousCleanup === 'function') {
    try {
      previousCleanup();
    } catch (error) {
      console.error('genericFormHandler previous cleanup error:', error);
    }
  }

  const bag = createDisposerBag();
  const formArea = window.stateManager?.getElement?.('formArea');
  const templatePlaceholders = window.currentTemplate?.selectedFile?.placeholders || {};

  try {
    if (window.personDataService && !window.personDataService.labelsLoaded) { await window.personDataService.loadPeople();}

    const placeholderList = Array.isArray(placeholders) ? placeholders : [];
    const resolvedPlaceholders = placeholderList.map(ph => window.PlaceholderHelpers.resolveAlias(ph, config));
    const expandedPlaceholders = [];
    const nameTToRemove = new Set();

    resolvedPlaceholders.forEach(ph => {
      const nameTMatch = ph.match(/^NameT(\d+)$/);
      if (!nameTMatch) return;
      const number = nameTMatch[1];
      const namePlaceholder = `Name${number}`;
      if (!resolvedPlaceholders.includes(namePlaceholder) && !expandedPlaceholders.includes(namePlaceholder)) { expandedPlaceholders.push(namePlaceholder);}
      nameTToRemove.add(ph);
    });

    resolvedPlaceholders.forEach(ph => {
      const gtMatch = ph.match(/^gt(\d*)$/);
      if (!gtMatch) return;
      const suffix = gtMatch[1];
      const GTKey = suffix ? `GT${suffix}` : 'GT';
      if (!expandedPlaceholders.includes(GTKey)) expandedPlaceholders.push(GTKey);
    });

    resolvedPlaceholders.forEach(ph => {
      const combinableMatch = ph.match(/^(Noi_tt|Dchi_dat)(\d*)(?:\*|_STAR)?$/);
      if (!combinableMatch) return;
      const baseField = combinableMatch[1];
      const suffix = combinableMatch[2];
      [`${baseField}_c${suffix}`, `${baseField}_m${suffix}`, ph].forEach(key => {
        if (!expandedPlaceholders.includes(key)) expandedPlaceholders.push(key);
      });
    });

    resolvedPlaceholders.forEach(ph => {
      if (!nameTToRemove.has(ph) && !expandedPlaceholders.includes(ph)) expandedPlaceholders.push(ph);
    });

    (window.processTXTPlaceholders(expandedPlaceholders, config) || []).forEach(field => {
      if (!expandedPlaceholders.includes(field)) expandedPlaceholders.push(field);
    });
    (window.processVNDPlaceholders(expandedPlaceholders, config) || []).forEach(field => {
      if (!expandedPlaceholders.includes(field)) expandedPlaceholders.push(field);
    });

    const dependentFields = [];
    expandedPlaceholders.forEach(ph => {
      const match = ph.match(/^([A-Za-z_]+?)(\d*)$/);
      if (!match || !config?.fieldSchemas) return;
      const baseName = match[1];
      for (const schema of Object.values(config.fieldSchemas)) {
        if (!schema.fields) continue;
        const field = schema.fields.find(f => f.name === baseName || f.aliases === baseName);
        if (field && ['compass', 'currency', 'land_type', 'land_type_size', 'date_vn_legal'].includes(field.type)) {
          const textKey = `${ph}TXT`;
          if (!dependentFields.includes(textKey)) dependentFields.push(textKey);
          break;
        }
      }
    });

    dependentFields.forEach(field => {
      if (!expandedPlaceholders.includes(field)) expandedPlaceholders.push(field);
    });

    const hasTDTichLD = placeholderList.includes('TDTich_LD');
    const hasTDTichLDC = placeholderList.includes('TDTich_LDC');
    const hasLD_VT = placeholderList.includes('LD_VT');

    const landReplacements = [];
    expandedPlaceholders.forEach(ph => {
      const match = ph.match(/^MDSD_dat(\d*)$/);
      if (!match) return;
      const num = match[1];
      landReplacements.push({ oldKey: ph, num });
    });

    if (hasLD_VT) {
      const toRemove = [];
      const toAdd = [];
      expandedPlaceholders.forEach(ph => {
        const match = ph.match(/^MDSD_dat(\d*)$/);
        if (match) {
          const num = match[1];
          toRemove.push(ph);
          const dKey = num ? `MDSD_dat_D${num}` : 'MDSD_dat_D';
          if (!toAdd.includes(dKey)) toAdd.push(dKey);
        }
        
        const sMatch = ph.match(/^MDSD_dat_S(\d*)$/);
        if (sMatch) {
          toRemove.push(ph);
          const dKey = sMatch[1] ? `MDSD_dat_D${sMatch[1]}` : 'MDSD_dat_D';
          if (!toAdd.includes(dKey)) toAdd.push(dKey);
        }
      });
      toRemove.forEach(key => {
        const idx = expandedPlaceholders.indexOf(key);
        if (idx >= 0) expandedPlaceholders.splice(idx, 1);
      });
      toAdd.forEach(key => {
        if (!expandedPlaceholders.includes(key)) expandedPlaceholders.push(key);
      });
    } else if (hasTDTichLD) {
      landReplacements.forEach(({ oldKey, num }) => {
        const sKey = num ? `MDSD_dat_S${num}` : 'MDSD_dat_S';
        const idx = expandedPlaceholders.indexOf(oldKey);
        if (idx >= 0) expandedPlaceholders.splice(idx, 1);
        if (!expandedPlaceholders.includes(sKey)) expandedPlaceholders.push(sKey);
      });
    }

    const allPlaceholders = [...new Set([...expandedPlaceholders, ...placeholderList])];
    const templatePlaceholderSet = new Set([
      ...placeholderList,
      ...resolvedPlaceholders,
      ...placeholderList.map(p => window.PlaceholderHelpers.resolveAlias(p, config))
    ]);
    const validPlaceholders = allPlaceholders.filter(ph => {
      // Xử lý placeholder với đuôi _NAME (chỉ lấy tên đường, không render field)
      if (ph.endsWith('_NAME')) {
        return false;
      }
      
      const match = ph.match(/^([A-Za-z_]+?)(\d*)$/);
      if (!match) return true;
      const baseName = match[1];
      const suffix = match[2];
      if (['Sex', 'NameT', 'Ngay_Full', 'gt', 'TDTich_LD', 'TDTich_LDC', 'LD_VT', 'Tgiam_TLD'].includes(baseName)) return true;
      
      // Xử lý placeholder với đuôi TXT hoặc VND
      if (baseName.endsWith('TXT') || baseName.endsWith('VND')) {
        if (!templatePlaceholderSet.has(ph)) return false;
        const baseFieldName = baseName.slice(0, -3);
        if (config?.fieldSchemas) {
          for (const schema of Object.values(config.fieldSchemas)) {
            if (!schema.fields) continue;
            if (schema.fields.some(f => f.name === baseFieldName || f.aliases === baseFieldName)) return true;
          }
        }
        return false;
      }
      
      if (baseName.match(/^(Noi_tt|Dchi_dat)(?:_(?:c|m))?$/) && suffix) return true;
      if (baseName === 'Noi_tt' || baseName === 'Dchi_dat') return true;
      if (config?.fieldSchemas) {
        for (const schema of Object.values(config.fieldSchemas)) {
          if (!schema.fields) continue;
          if (schema.fields.some(f => f.name === baseName || f.aliases === baseName)) return true;
        }
      }
      return false;
    });

    const normalizedExpandedPlaceholders = [...new Set(validPlaceholders.map(placeholder => window.PlaceholderHelpers.resolveAlias(placeholder, config)))];
    window.stateManager.setRenderParams({ placeholders: normalizedExpandedPlaceholders, config, folderPath });
    const phMapping = buildTemplateAwarePlaceholderMapping(config, allPlaceholders);
    const groupLabels = window.getGroupLabels(config);
    const subgroupLabels = window.getSubgroupLabels(config);
    const grouped = {};

    normalizedExpandedPlaceholders.forEach(ph => {
      const def = phMapping[ph];
      if (!def) return;
      const groupKey = def.group;
      const subKey = def.subgroup;
      if (!grouped[groupKey]) grouped[groupKey] = {};
      if (!grouped[groupKey][subKey]) grouped[groupKey][subKey] = [];
      grouped[groupKey][subKey].push({ ph, def });
    });

    const skipLandFields = getLandFieldsToSkip(normalizedExpandedPlaceholders);
    window.stateManager.setRenderDataStructures({ phMapping, grouped, groupLabels, subgroupLabels, skipLandFields });
    window.stateManager.resetReuse();
    window.stateManager.querySelectorAll('input[data-ph], select[data-ph], textarea[data-ph]').forEach(el => { el.value = ''; });
    if (formArea) formArea.innerHTML = '';
    window.stateManager.invalidateDOMCache();
    idToPhGeneric = {};
    window.idToPhGeneric = idToPhGeneric;
    if (!config?.groups || !formArea) return;
    const groupOrder = [...config.groups].sort((a, b) => (a.order || 999) - (b.order || 999)).map(group => group.id);
    if (!window.defaultVisibleSubgroups) window.defaultVisibleSubgroups = new Set();
    if (!window.visibleSubgroups || window.visibleSubgroups.size === 0) {
      window.visibleSubgroups = new Set();
      if (config.fieldMappings) {
        config.fieldMappings.forEach(mapping => {
          if (!mapping.subgroups || mapping.subgroups.length === 0) return;
          const groupPlaceholders = templatePlaceholders[mapping.group] || [];
          mapping.subgroups.forEach((subgroup, index) => {
            const subgroupId = typeof subgroup === 'string' ? subgroup : subgroup.id;
            const hasExplicitVisible = typeof subgroup === 'object' && Object.prototype.hasOwnProperty.call(subgroup, 'visible');
            if (hasExplicitVisible && subgroup.visible === true) {
              window.visibleSubgroups.add(subgroupId);
              window.defaultVisibleSubgroups.add(subgroupId);
              return;
            }
            if (!hasExplicitVisible || subgroup.visible === false) {
              if (mapping.group === 'LAND') {
                if (groupPlaceholders.length > 0 && groupPlaceholders.includes(subgroupId)) {
                  if (subgroupId === 'INFO' || subgroupId === groupPlaceholders[0]) {
                    window.visibleSubgroups.add(subgroupId);
                    window.defaultVisibleSubgroups.add(subgroupId);
                  }
                } else if (groupPlaceholders.length === 0 && index === 0) {
                  window.visibleSubgroups.add(subgroupId);
                  window.defaultVisibleSubgroups.add(subgroupId);
                }
                return;
              }
              if (groupPlaceholders.length > 0 && groupPlaceholders.includes(subgroupId)) {
                const menPlaceholders = groupPlaceholders.filter(ph => ph.startsWith('MEN'));
                if (menPlaceholders.length > 0) {
                  const sortedMen = [...menPlaceholders].sort((a, b) => (parseInt(a.replace('MEN', ''), 10) || 0) - (parseInt(b.replace('MEN', ''), 10) || 0));
                  if (subgroupId === sortedMen[0]) {
                    window.visibleSubgroups.add(subgroupId);
                    window.defaultVisibleSubgroups.add(subgroupId);
                  }
                } else if (subgroupId === groupPlaceholders[0]) {
                  window.visibleSubgroups.add(subgroupId);
                  window.defaultVisibleSubgroups.add(subgroupId);
                }
              } else if (groupPlaceholders.length === 0 && index === 0) {
                window.visibleSubgroups.add(subgroupId);
                window.defaultVisibleSubgroups.add(subgroupId);
              }
            }
          });
        });
      }
    }

    const availableGroupsWithSubgroups = {};
    groupOrder.forEach(groupKey => {
      if (!grouped[groupKey]) return;
      const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
      const availableSubgroups = window.PlaceholderHelpers.getAvailableSubgroups(groupMapping, groupKey, phMapping);
      if (availableSubgroups.length > 0) availableGroupsWithSubgroups[groupKey] = availableSubgroups;
    });

    if (!window.enabledGroups || window.enabledGroups === null) { window.enabledGroups = new Set(Object.keys(availableGroupsWithSubgroups));}
    const workflowLayoutMode = isWorkflowLayoutMode();
    const visibleGroups = Object.keys(availableGroupsWithSubgroups).filter(groupKey => window.enabledGroups.has(groupKey) && (!workflowLayoutMode || (groupKey !== 'LAND' && groupKey !== 'ASSET' && groupKey !== 'PAGE' && groupKey !== 'CTI' && groupKey !== 'BNUQ')));
    const getActiveTaskbarGroupKey = () => {
      const activeTaskbarBtn = formArea.querySelector('.taskbar-btn.active');
      return activeTaskbarBtn?.dataset?.section || visibleGroups[0] || null;
    };
    formArea.insertAdjacentHTML('beforeend', `
      <div class="form-taskbar">
        ${visibleGroups.map((groupKey, index) => `<button class="taskbar-btn ${index === 0 ? 'active' : ''}" data-section="${groupKey}" title="Double-click để ẩn group này">${groupLabels[groupKey] || groupKey}</button>`).join('')}
      </div>
    `);

    const groupSources = {};
    if (config.fieldMappings) {
      config.fieldMappings.forEach(mapping => {
        if (mapping.source === 'localStorage') groupSources[mapping.group] = 'localStorage';
      });
    }

    for (const groupKey of groupOrder) {
      if (!grouped[groupKey]) continue;
      const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
      const availableSubgroups = window.PlaceholderHelpers.getAvailableSubgroups(groupMapping, groupKey, phMapping);
      if (availableSubgroups.length === 0 || !window.enabledGroups.has(groupKey)) continue;
      if (workflowLayoutMode && (groupKey === 'LAND' || groupKey === 'ASSET' || groupKey === 'PAGE' || groupKey === 'CTI' || groupKey === 'BNUQ')) continue;
      const visibleGroupIndex = visibleGroups.indexOf(groupKey);
      const sectionDiv = document.createElement('div');
      sectionDiv.className = `form-section ${visibleGroupIndex === 0 ? 'active' : ''}`;
      sectionDiv.id = `section-${groupKey}`;
      const groupDiv = document.createElement('div');
      groupDiv.className = 'form-group';

      if (groupSources[groupKey] === 'localStorage') {
        let suffix = '';
        if (config.fieldMappings) {
          const mapping = config.fieldMappings.find(m => m.group === groupKey && m.source === 'localStorage');
          if (mapping?.suffixes?.length > 0) suffix = mapping.suffixes[0];
        }
        const savedPeople = window.loadSavedPeople ? await window.loadSavedPeople() : [];
        groupDiv.innerHTML = `
          <div class="form-subgroup">
            <h4>Chọn người từ danh sách đã lưu</h4>
            <div class="field-wrapper">
              <div class="person-buttons" id="person-buttons-${groupKey}" data-group="${groupKey}" data-suffix="${suffix}">
                ${savedPeople.map(person => `
                  <button type="button" class="person-btn" data-person-id="${person.id}" data-group="${groupKey}" onmouseover="this.style.borderColor='#4CAF50'" onmouseout="if(!this.classList.contains('active')) this.style.borderColor='#ddd'">
                    ${person.data.Name}
                  </button>
                `).join('')}
              </div>
            </div>
            <div id="preview-${groupKey}" class="person-preview-box" style="display: none;">
              <h5 class="person-preview-title">Thông tin đã chọn:</h5>
              <div id="preview-content-${groupKey}" class="person-preview-content"></div>
            </div>
          </div>
        `;
      } else {
        const allSubgroups = groupMapping?.subgroups || [];
        const subgroupKeys = (workflowLayoutMode ? getWorkflowSortedSubgroups(allSubgroups) : allSubgroups).map(sg => window.PlaceholderHelpers.getSubgroupId(sg));
        const groupPlaceholders = templatePlaceholders[groupKey] || [];
        subgroupKeys.forEach(subKey => {
          if (!window.visibleSubgroups.has(subKey)) return;
          if (groupPlaceholders.length > 0 && !groupPlaceholders.includes(subKey)) return;
          const subgroupDiv = window.SubgroupRenderer.renderSingleSubgroup(groupKey, subKey, config, phMapping, grouped, groupLabels, subgroupLabels);
          groupDiv.appendChild(subgroupDiv);
        });

        if (workflowLayoutMode) {
          const isOrder1Group = (config.groups.find(g => g.id === groupKey)?.order || 999) === 1;
          if (isOrder1Group) {
            const workflowGroups = ['LAND', 'ASSET', 'CTI', 'PAGE'];
            for (const wGroup of workflowGroups) {
              const wGroupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === wGroup) : null;
              const wAvailableSubgroups = window.PlaceholderHelpers.getAvailableSubgroups(wGroupMapping, wGroup, phMapping);
              const wPlaceholders = templatePlaceholders[wGroup] || [];
              wAvailableSubgroups.forEach(subgroup => {
                const wSubgroupId = window.PlaceholderHelpers.getSubgroupId(subgroup);
                if (!window.visibleSubgroups.has(wSubgroupId)) return;
                if (wPlaceholders.length > 0 && !wPlaceholders.includes(wSubgroupId)) return;
                const wSubgroupDiv = window.SubgroupRenderer.renderSingleSubgroup(wGroup, wSubgroupId, config, phMapping, grouped, groupLabels, subgroupLabels);
                wSubgroupDiv.classList.add(`workflow-${wGroup.toLowerCase()}-subgroup`);
                groupDiv.appendChild(wSubgroupDiv);
              });
            }
            
            reorderWorkflowSubgroups(groupDiv);
            if (groupSources['BNUQ'] === 'localStorage') {
              let suffix = '';
              if (config.fieldMappings) {
                const mapping = config.fieldMappings.find(m => m.group === 'BNUQ' && m.source === 'localStorage');
                if (mapping?.suffixes?.length > 0) suffix = mapping.suffixes[0];
              }
              const savedPeople = window.loadSavedPeople ? await window.loadSavedPeople() : [];
              const bnuqDiv = document.createElement('div');
              bnuqDiv.className = 'form-subgroup workflow-bnuq-subgroup';
              bnuqDiv.innerHTML = `
                <h4>${groupLabels['BNUQ'] || 'BNUQ'}</h4>
                <div class="field-wrapper">
                  <div class="person-buttons" id="person-buttons-BNUQ" data-group="BNUQ" data-suffix="${suffix}">
                    ${savedPeople.map(person => `
                      <button type="button" class="person-btn" data-person-id="${person.id}" data-group="BNUQ" onmouseover="this.style.borderColor='#4CAF50'" onmouseout="if(!this.classList.contains('active')) this.style.borderColor='#ddd'">
                        ${person.data.Name}
                      </button>
                    `).join('')}
                  </div>
                </div>
                <div id="preview-BNUQ" class="person-preview-box" style="display: none;">
                  <h5 class="person-preview-title">Thông tin đã chọn:</h5>
                  <div id="preview-content-BNUQ" class="person-preview-content"></div>
                </div>
              `;
              groupDiv.appendChild(bnuqDiv);
            }
          }
        }
      }
      sectionDiv.appendChild(groupDiv);
      formArea.appendChild(sectionDiv);
    }

    const addButtons = window.stateManager.querySelectorAll('.add-subgroup-btn');
    addButtons.forEach(btn => {
      const oldHandler = btn._clickHandler;
      if (oldHandler) btn.removeEventListener('click', oldHandler);
      const handler = async () => {
        const groupKey = btn.dataset.group;
        const renderParams = window.stateManager.getRenderParams();
        const renderData = window.stateManager.getRenderDataStructures();
        if (!renderParams || !renderData) return;
        const { config } = renderParams;
        const { phMapping, grouped, groupLabels, subgroupLabels } = renderData;
        const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
        if (groupMapping && groupMapping.subgroups) {
          const availableSubgroups = window.PlaceholderHelpers.getAvailableSubgroups(groupMapping, groupKey, phMapping);
          const nextHidden = availableSubgroups.find(sg => !window.visibleSubgroups.has(window.PlaceholderHelpers.getSubgroupId(sg)));
          if (!nextHidden) return;
          const subgroupId = typeof nextHidden === 'string' ? nextHidden : nextHidden.id;
          window.visibleSubgroups.add(subgroupId);
          const newSubgroupDiv = renderSingleSubgroup(groupKey, subgroupId, config, phMapping, grouped, groupLabels, subgroupLabels);
          const sectionDiv = btn.closest('.form-section') || window.stateManager.querySelector(`#section-${groupKey}`);
          const groupDiv = sectionDiv?.querySelector('.form-group');
          if (!groupDiv) return;
          if (isWorkflowLayoutMode() && /^MEN\d+$/.test(subgroupId)) {
            const childNodes = Array.from(groupDiv.children || []);
            const firstNonMen = childNodes.find(el => {
              const id = el.getAttribute?.('data-subgroup-id') || '';
              return el.classList?.contains('form-subgroup') && id && !/^MEN\d+$/.test(id);
            });
            if (firstNonMen) groupDiv.insertBefore(newSubgroupDiv, firstNonMen);
            else groupDiv.appendChild(newSubgroupDiv);
          } else {
            groupDiv.appendChild(newSubgroupDiv);
          }
          const remainingHidden = availableSubgroups.filter(sg => !window.visibleSubgroups.has(window.PlaceholderHelpers.getSubgroupId(sg)));
          if (remainingHidden.length === 0) btn.style.display = 'none';
          registerTimer(() => {
            const removeBtn = newSubgroupDiv.querySelector('.remove-subgroup-btn');
            if (removeBtn) {
              removeBtn.addEventListener('click', async () => {
                const subgroupIdToRemove = removeBtn.dataset.subgroup;
                const subgroupLabel = removeBtn.getAttribute('title')?.replace('Xóa ', '') || subgroupIdToRemove;
                const confirmed = await window.FormHelpers.confirmAction(`Bạn có chắc muốn xóa "${subgroupLabel}"?\n\nDữ liệu đã nhập sẽ bị xóa.`);
                if (!confirmed) return;
                window.visibleSubgroups.delete(subgroupIdToRemove);
                groupDiv.removeChild(newSubgroupDiv);
                btn.style.display = '';
              });
            }
            setupReuseDataListeners();
            setupInlineAddButtonListeners();
            setupMergeInfoButtonListeners();
            if (typeof window.reSetupAllInputs === 'function') window.reSetupAllInputs();
            setupLandTypeSync();
          }, 50, bag);
          registerTimer(() => {
            newSubgroupDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 100, bag);
        }
      };
      btn._clickHandler = handler;
      btn.addEventListener('click', handler);
    });

    setupInlineAddButtonListeners(bag);
    const removeButtons = window.stateManager.querySelectorAll('.remove-subgroup-btn');
    removeButtons.forEach(btn => {
      const oldHandler = btn._clickHandler;
      if (oldHandler) btn.removeEventListener('click', oldHandler);
      const handler = async () => {
        const subgroupId = btn.dataset.subgroup;
        if (!subgroupId) return;
        const subgroupLabel = btn.getAttribute('title')?.replace('Xóa ', '') || subgroupId;
        const confirmed = await window.FormHelpers.confirmAction(`Bạn có chắc muốn xóa "${subgroupLabel}"?\n\nDữ liệu sẽ bị xóa.`);
        if (!confirmed) return;
        window.visibleSubgroups.delete(subgroupId);
        const subgroupElement = window.stateManager.querySelector(`[data-subgroup-id="${subgroupId}"]`);
        if (subgroupElement?.parentNode) subgroupElement.parentNode.removeChild(subgroupElement);
      };
      btn._clickHandler = handler;
      btn.addEventListener('click', handler);
    });

    window.stateManager.querySelectorAll('.ui-mode-btn').forEach(btn => {
      const onClick = async () => {
        setGenericFormUIMode(btn.dataset.uiMode || 'domain');
        mountGlobalLayoutSwitcher();
        if (typeof window.renderCurrentForm === 'function') { await window.renderCurrentForm();}
      };
      const oldHandler = btn._clickHandler;
      if (oldHandler) btn.removeEventListener('click', oldHandler);
      btn._clickHandler = onClick;
      btn.addEventListener('click', onClick);
      bag.add(() => {
        try { btn.removeEventListener('click', onClick); } catch (error) {}
      });
    });

    window.stateManager.querySelectorAll('.taskbar-btn').forEach(btn => {
      const onClick = () => {
        const targetSection = btn.dataset.section;
        window.stateManager.querySelectorAll('.taskbar-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        window.stateManager.querySelectorAll('.form-section').forEach(section => { section.classList.toggle('active', section.id === `section-${targetSection}`);});
        if (window.invalidateGenericFormCaches) { window.invalidateGenericFormCaches();}
        if (window.FormHelpers?.refreshAllReuseDropdowns) { window.FormHelpers.refreshAllReuseDropdowns();}
        setupReuseDataListeners();
      };
      const onDblClick = async () => {
        const hideGroupTimeout = registerTimer(async () => {
          const groupKey = btn.dataset.section;
          const groupLabel = btn.textContent.trim();
          const confirmed = await window.FormHelpers.confirmAction(`Bạn có chắc muốn ẩn group "${groupLabel}"?\n\nDữ liệu của group này sẽ không được validate và có thể để trống khi xuất Word.`);
          if (!confirmed) return;
          const currentFormData = {};
          document.querySelectorAll('.form-section.active [data-ph]').forEach(el => {
            const ph = el.getAttribute('data-ph');
            if (!ph) return;
            const fieldType = el.getAttribute('data-type');
            if (fieldType === 'land_type_size' || fieldType === 'land_type_detail' || fieldType === 'land_type') {
              const container = el.closest('.land-type-size-container, .land-type-detail-container');
              if (container) {
                const tagsWrapper = container.querySelector('.tags-wrapper');
                if (tagsWrapper && tagsWrapper.querySelector('.land-type-tag')) {
                  currentFormData[ph] = el.value;
                }
              }
              return;
            }
            if (window.FormHelpers.shouldSkipField(fieldType)) return;
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
              currentFormData[ph] = el.value;
            }
          });
          const complexFieldsData = window.collectGenericFormData ? window.collectGenericFormData() : {};
          window.enabledGroups.delete(groupKey);
          await renderGenericForm(placeholders, config, folderPath);
          registerRaf(() => {
            registerTimer(() => {
              if (Object.keys(currentFormData).length > 0) {
                const updates = [];
                Object.keys(currentFormData).forEach(ph => {
                  const element = document.querySelector(`[data-ph="${ph}"]`);
                  if (!element) return;
                  const fieldType = element.getAttribute('data-type');
                  const value = currentFormData[ph];
                  if (!value) return;
                  if (fieldType === 'multi-date') {
                    updates.push(() => {
                      element.value = value;
                      const containerId = `${element.id}_container`;
                      if (window.setupMultiDateField) {
                        window.setupMultiDateField(containerId, element.id, ph);
                      }
                    });
                    return;
                  }
                  if (ph.includes('Noi_tt') && typeof value === 'string') {
                    updates.push(() => {
                      if (window.DataFiller?.fillAddressField) {
                        window.DataFiller.fillAddressField(ph, value);
                      }
                    });
                    return;
                  }
                  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName)) {
                    updates.push(() => {
                      element.value = value;
                      if (element._flatpickr && value) {
                        const dateMatch = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
                        if (dateMatch) {
                          const [, day, month, year] = dateMatch;
                          const date = new Date(year, parseInt(month, 10) - 1, day);
                          element._flatpickr.setDate(date, false);
                        }
                      }
                      element.dispatchEvent(new Event('input', { bubbles: true }));
                      element.dispatchEvent(new Event('change', { bubbles: true }));
                    });
                  }
                });
                updates.forEach(update => update());
                registerTimer(() => {
                  (async () => {
                    if (window.LandTypeHandlers?.fillLandTypeFields) window.LandTypeHandlers.fillLandTypeFields(complexFieldsData, '');
                    if (window.fillHTSDField) window.fillHTSDField(complexFieldsData, '');
                    if (window.fillLandPriceRefFields) await window.fillLandPriceRefFields(complexFieldsData, '');
                  })();
                }, 50, bag);
              }
            }, 100, bag);
          }, bag);
        }, 200, bag);
        bag.add(() => clearTimeout(hideGroupTimeout));
      };
      btn.addEventListener('click', onClick);
      btn.addEventListener('dblclick', onDblClick);
      bag.add(() => {
        try {
          btn.removeEventListener('click', onClick);
          btn.removeEventListener('dblclick', onDblClick);
        } catch (error) {
          console.error('genericFormHandler taskbar cleanup error:', error);
        }
      });
    });

    registerRaf(() => {
      registerTimer(() => {
        if (typeof window.setupFormEventListeners === 'function') window.setupFormEventListeners();
        if (typeof window.reSetupAllInputs === 'function') window.reSetupAllInputs();
        setupLandTypeSync();
        setupPersonSelectionListeners(groupSources, grouped);
        setupReuseDataListeners();
        setupInlineAddButtonListeners();
        setupMergeInfoButtonListeners();
        setupLandAggregateUpdateListeners(bag);
        if (window.dataSuggestion?.setupAllSuggestions) window.dataSuggestion.setupAllSuggestions();
        mountGlobalLayoutSwitcher();
      }, 100, bag);
    }, bag);

    state.cleanup = () => {
      bag.dispose();
      if (window._reuseDataClickHandler) {
        document.removeEventListener('click', window._reuseDataClickHandler);
        window._reuseDataClickHandler = null;
      }
    };
  } catch (error) {
    console.error('[Form] Error in renderGenericForm:', error);
    if (formArea) {
      formArea.innerHTML = `
        <div style="padding: 20px; color: #dc3545;">
          <h3>⚠️ Lỗi khi tải form</h3>
          <p><strong>Lỗi:</strong> ${error.message}</p>
          <p><strong>Gợi ý:</strong> Kiểm tra file Word có thể bị lỗi định dạng placeholder</p>
          <details style="margin-top: 10px;">
            <summary style="cursor: pointer;">Chi tiết lỗi</summary>
            <pre style="background: #f5f5f5; padding: 10px; margin-top: 10px; overflow: auto;">${error.stack}</pre>
          </details>
        </div>
      `;
    }
    throw error;
  }
}

function getLandFieldsToSkip(allPlaceholders) {
  const skipFields = new Set();
  const suffixes = new Set(['']);
  const hasTDTichLD = allPlaceholders.includes('TDTich_LD');
  const hasTDTichLDC = allPlaceholders.includes('TDTich_LDC');
  const hasLD_VT = allPlaceholders.includes('LD_VT');
  allPlaceholders.forEach(ph => {
    const numericMatch = ph.match(/^MDSD_dat(_[SD])?(\d+)$/);
    if (numericMatch && numericMatch[2]) { suffixes.add(numericMatch[2]);}
    const letterNumberBasicMatch = ph.match(/^MDSD_dat_([A-Z])(\d+)$/);
    if (letterNumberBasicMatch) {
      const letter = letterNumberBasicMatch[1];
      const number = letterNumberBasicMatch[2];
      suffixes.add(`_${letter}${number}`);
    }
    const letterNumberSizeDetailMatch = ph.match(/^MDSD_dat_([A-Z])_([SD])(\d+)$/);
    if (letterNumberSizeDetailMatch) {
      const letter = letterNumberSizeDetailMatch[1];
      const number = letterNumberSizeDetailMatch[3];
      suffixes.add(`_${letter}${number}`);
    }
    const letterOnlyBasicMatch = ph.match(/^MDSD_dat_([A-Z])$/);
    if (letterOnlyBasicMatch) {
      const letter = letterOnlyBasicMatch[1];
      suffixes.add(`_${letter}`);
    }
    const letterOnlySizeDetailMatch = ph.match(/^MDSD_dat_([A-Z])_([SD])$/);
    if (letterOnlySizeDetailMatch) {
      const letter = letterOnlySizeDetailMatch[1];
      suffixes.add(`_${letter}`);
    }
  });
  suffixes.forEach(suffix => {
    let loaiDatKey, loaiDatSKey, loaiDatDKey;
    if (suffix.startsWith('_')) {
      const match = suffix.match(/^_([A-Z])(\d*)$/);
      if (match) {
        const letter = match[1];
        const number = match[2];
        loaiDatKey = `MDSD_dat_${letter}${number}`;
        loaiDatSKey = `MDSD_dat_${letter}_S${number}`;
        loaiDatDKey = `MDSD_dat_${letter}_D${number}`;
      }
    } else {
      loaiDatKey = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
      loaiDatSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
      loaiDatDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
    }
    const hasLoaiDatD = allPlaceholders.some(ph => ph === loaiDatDKey);
    const hasLoaiDatS = allPlaceholders.some(ph => ph === loaiDatSKey);
    const hasLoaiDat = allPlaceholders.some(ph => ph === loaiDatKey);

    if (hasLD_VT && hasLoaiDatD) {
      skipFields.add(loaiDatKey);
      skipFields.add(loaiDatSKey);
    } else if (hasTDTichLD && hasLoaiDatS && !hasLoaiDatD) {
      skipFields.add(loaiDatKey);
    } else {
      if (hasLoaiDatD) {
        if (hasLoaiDatS) { skipFields.add(loaiDatSKey);}
        if (hasLoaiDat) { skipFields.add(loaiDatKey);}
      } else if (hasLoaiDatS) {
        if (hasLoaiDat) { skipFields.add(loaiDatKey);}
      }
    }
  });
  return skipFields;
}

function handlePersonButtonClick(clickedButton, allButtons, groupKey) {
  const personId = clickedButton.getAttribute('data-person-id');
  const previewDiv = document.getElementById(`preview-${groupKey}`);
  const previewContent = document.getElementById(`preview-content-${groupKey}`);
  allButtons.forEach(btn => {
    btn.classList.remove('active');
    btn.style.fontWeight = 'normal';
    btn.style.borderColor = '#ddd';
    btn.style.background = 'white';
    btn.style.color = '#333';
  });
  clickedButton.classList.add('active');
  clickedButton.style.fontWeight = 'bold';
  clickedButton.style.borderColor = '#4CAF50';
  clickedButton.style.background = '#4CAF50';
  clickedButton.style.color = 'white';
  window.stateManager.addReusedGroup(`localStorage:${groupKey}`);
  const person = window.getPersonById ? window.getPersonById(personId) : null;
  if (!person) {
    if (previewDiv) previewDiv.style.display = 'none';
    return;
  }
  let html = `<p style="margin-bottom: 10px; font-size: 16px;"><strong></strong></p>`;
  html += '<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;">';
  Object.keys(person.data).forEach(key => {
    const value = person.data[key];
    if (value) {
      const label = window.personDataService ? window.personDataService.getLabel(key) : key;
      html += `<div class="person-data-field"><strong>${label}:</strong> ${value}</div>`;
    }
  });
  html += '</div>';
  if (previewContent) previewContent.innerHTML = html;
  if (previewDiv) previewDiv.style.display = 'block';
}

function setupPersonButtonListeners(groupKey, bag = createDisposerBag()) {
  const buttonsContainer = document.getElementById(`person-buttons-${groupKey}`);
  if (!buttonsContainer) return;
  const moveToNextTaskbar = () => {
    const taskbars = Array.from(document.querySelectorAll('.taskbar-btn'));
    const activeTab = document.querySelector('.taskbar-btn.active');
    const currentIndex = taskbars.indexOf(activeTab);
    const nextTab = currentIndex >= 0 ? taskbars[currentIndex + 1] : taskbars[0];
    if (nextTab) {
      nextTab.click();
      return true;
    }
    return false;
  };

  const buttons = buttonsContainer.querySelectorAll('.person-btn');
  buttons.forEach(button => {
    const oldHandler = button._clickHandler;
    if (oldHandler) { button.removeEventListener('click', oldHandler);}
    const clickHandler = (e) => { handlePersonButtonClick(e.currentTarget, buttons, groupKey); };
    const keydownHandler = (e) => {
      if (e.key === 'Tab' && !e.shiftKey && button.classList.contains('active')) {
        e.preventDefault();
        moveToNextTaskbar();
      }
    };
    button._clickHandler = clickHandler;
    button.addEventListener('click', clickHandler);
    button.addEventListener('keydown', keydownHandler);
    bag.add(() => {
      try {
        button.removeEventListener('click', clickHandler);
        button.removeEventListener('keydown', keydownHandler);
      } catch (error) {
        console.error('genericFormHandler person button cleanup error:', error);
      }
    });
  });
}

async function refreshPersonButtons(groupKey) {
  if (typeof window.savedPeopleCache !== 'undefined') {window.savedPeopleCache = null;}
  const savedPeople = window.loadSavedPeople ? await window.loadSavedPeople() : [];
  const buttonsContainer = document.getElementById(`person-buttons-${groupKey}`);
  if (!buttonsContainer) return;
  buttonsContainer.innerHTML = savedPeople.map(person => `
    <button type="button" class="person-btn" data-person-id="${person.id}" data-group="${groupKey}" onmouseover="this.style.borderColor='#4CAF50'" onmouseout="if(!this.classList.contains('active')) this.style.borderColor='#ddd'">
      ${person.name}
    </button>
  `).join('');
  setupPersonButtonListeners(groupKey);
}

function setupPersonSelectionListeners(groupSources, grouped, bag = createDisposerBag()) {
  Object.keys(groupSources).forEach(groupKey => {
    if (groupSources[groupKey] !== 'localStorage') return;
    setupPersonButtonListeners(groupKey, bag);
  });
}

if (typeof window !== 'undefined') { window.refreshPersonButtons = refreshPersonButtons;}

function setupReuseDataListeners() {
  if (window._reuseDataClickHandler) {
    document.removeEventListener('click', window._reuseDataClickHandler);
    window._reuseDataClickHandler = null;
  }

  const activeSection = document.querySelector('.form-section.active');
  if (!activeSection) return;

  const bag = createDisposerBag();
  const bindClick = (el, handler) => {
    if (!el) return;
    const oldHandler = el._clickHandler;
    if (oldHandler) el.removeEventListener('click', oldHandler);
    el._clickHandler = handler;
    el.addEventListener('click', handler);
    bag.add(() => {
      try {
        el.removeEventListener('click', handler);
      } catch (error) {
        console.error('genericFormHandler reuse cleanup error:', error);
      }
    });
  };

  activeSection.querySelectorAll('.reuse-dropdown-trigger').forEach(trigger => {
    bindClick(trigger, (e) => {
      e.preventDefault();
      e.stopPropagation();
      const dropdownId = trigger.getAttribute('data-dropdown-id');
      const menu = document.getElementById(dropdownId);
      if (!menu) return;
      document.querySelectorAll('.reuse-dropdown-menu').forEach(m => {
        if (m.id !== dropdownId) m.style.display = 'none';
      });
      menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
    });
  });

  window._reuseDataClickHandler = (e) => {
    if (!e.target.closest('.custom-reuse-dropdown')) {
      document.querySelectorAll('.reuse-dropdown-menu').forEach(menu => { menu.style.display = 'none'; });
    }
  };

  document.addEventListener('click', window._reuseDataClickHandler);
  bag.add(() => {
    if (window._reuseDataClickHandler) {
      document.removeEventListener('click', window._reuseDataClickHandler);
      window._reuseDataClickHandler = null;
    }
  });

  activeSection.querySelectorAll('.reuse-option').forEach(option => {
    bindClick(option, async (e) => {
      e.stopPropagation();
      const value = option.getAttribute('data-value');
      const menu = option.closest('.reuse-dropdown-menu');
      if (!menu) return;

      // Ctrl+click: toggle chọn để xóa hàng loạt (chỉ cho option có data)
      if (e.ctrlKey && value) {
        option.classList.toggle('reuse-option-selected');
        _updateBulkDeleteBar(menu);
        return;
      }

      const trigger = menu.previousElementSibling;
      const selectedText = trigger?.querySelector('.selected-text');
      const targetGroup = menu.getAttribute('data-target-group');
      const targetSubgroup = menu.getAttribute('data-target-subgroup');
      const targetSuffix = menu.getAttribute('data-target-suffix');
      if (selectedText) selectedText.textContent = option.querySelector('span')?.textContent || selectedText.textContent;
      menu.style.display = 'none';

      if (!value) {
        window.stateManager.setFormDataReused(false);
        if (targetSubgroup) {
          const subgroupContainer = document.querySelector(`.form-subgroup[data-subgroup-id="${targetSubgroup}"]`);
          if (subgroupContainer) {
            const fields = subgroupContainer.querySelectorAll('[data-ph]');
            fields.forEach(field => {
              const fieldType = field.getAttribute('data-type');
              if (fieldType === 'land_price_ref') {
                field.value = '';
                const displayContainer = document.getElementById(`${field.id}_display`);
                if (displayContainer) displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Click để chọn từ bảng giá đất...</span>';
                if (field.dataset.landPriceData) field.dataset.landPriceData = JSON.stringify([]);
                return;
              }
              if (fieldType === 'price_land') {
                field.value = '';
                const displayContainer = document.getElementById(`${field.id}_display`);
                if (displayContainer) displayContainer.innerHTML = '<span class="price-land-placeholder" style="color: var(--text-secondary); font-size: 0.9em;">Giá trị tự động từ bảng giá đất</span>';
                field.dispatchEvent(new Event('change', { bubbles: true }));
                return;
              }
              if (fieldType === 'land_type') {
                field.value = '';
                const wrap = field.closest('.field-wrapper');
                const dd = wrap ? wrap.querySelector('.land-type-dropdown') : document.getElementById(`${field.id}_dropdown`);
                if (dd) dd.style.display = 'none';
                field.dispatchEvent(new Event('input', { bubbles: true }));
                field.dispatchEvent(new Event('change', { bubbles: true }));
                return;
              }
              if (fieldType === 'land_type_size' || fieldType === 'land_type_detail') {
                field.value = '';
                const container = field.id ? document.getElementById(`${field.id}_container`) : null;
                const inSubgroup = container && subgroupContainer.contains(container);
                if (inSubgroup && typeof container.reloadLandTypeDetailValue === 'function') {
                  container.reloadLandTypeDetailValue();
                } else if (inSubgroup && typeof container.reloadLandTypeSizeValue === 'function') {
                  container.reloadLandTypeSizeValue();
                } else {
                  const tags = field.id ? document.getElementById(`${field.id}_tags`) : null;
                  if (tags) tags.innerHTML = '';
                  [`${field.id}_type`, `${field.id}_location`, `${field.id}_area`].forEach(sid => {
                    const el = sid ? document.getElementById(sid) : null;
                    if (el) el.value = '';
                  });
                }
                field.dispatchEvent(new Event('change', { bubbles: true }));
                return;
              }
              if (window.FormHelpers.shouldSkipField(fieldType)) return;
              if (fieldType === 'multi-date') {
                field.value = '[]';
                const chipsContainer = document.getElementById(`${field.id}_chips`);
                if (chipsContainer) chipsContainer.innerHTML = '';
                return;
              }
              if (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA') {
                field.value = '';
                if (field._flatpickr) field._flatpickr.clear();
              } else if (field.tagName === 'SELECT') {
                field.selectedIndex = 0;
              }
            });

            subgroupContainer.querySelectorAll('.address-group').forEach(group => {
              group.querySelectorAll('input').forEach(input => {
                input.value = '';
                input.disabled = input.getAttribute('data-level') !== 'province';
                if (input._addressSetup) {
                  input._addressSetup.selectedProvince = null;
                  input._addressSetup.selectedWard = null;
                }
              });
            });

            subgroupContainer.querySelectorAll('.person-buttons').forEach(buttonContainer => {
              buttonContainer.querySelectorAll('.person-btn').forEach(btn => btn.classList.remove('active'));
            });
            if (window.FormHelpers?.resetSubgroupInteractionState) {
              window.FormHelpers.resetSubgroupInteractionState(subgroupContainer);
            }
            setupLandTypeSync();
          }
          if (window.stateManager?.state) {
            window.stateManager.state.reusedGroups.delete(targetSubgroup);
            window.stateManager.state.reusedGroupSources.delete(targetSubgroup);
          }
          if (window.subgroupToSavedGroupKeyMap) {
            window.subgroupToSavedGroupKeyMap.delete(targetSubgroup);
          }
        }
        return;
      }

      const [fileName, sourceGroupKey] = value.split('|');
      if (!fileName || !sourceGroupKey) return;
      const allData = window.sessionStorageManager.getAllSessionData();
      const rawData = allData?.[sourceGroupKey];
      let actualFileName = fileName;
      let actualSourceGroupKey = sourceGroupKey;
      if (rawData && rawData.fromProfile && rawData.sourceGroup) {
        actualFileName = rawData.fromProfile;
        actualSourceGroupKey = rawData.sourceGroup;
      }
      const sourceData = await window.sessionStorageManager.getMenGroupData(fileName, sourceGroupKey);
      if (!sourceData) return;
      window.stateManager.addReusedGroup(targetSubgroup);
      window.stateManager.setReusedGroupSource(targetSubgroup, {
        sourceFileName: actualFileName,
        sourceGroupKey: actualSourceGroupKey,
        sourceData
      });
      if (!window.subgroupToSavedGroupKeyMap) window.subgroupToSavedGroupKeyMap = new Map();
      window.subgroupToSavedGroupKeyMap.set(targetSubgroup, sourceGroupKey);
      fillFormWithMenData(sourceData, targetSuffix);
    });
  });

  activeSection.querySelectorAll('.delete-reuse-btn').forEach(btn => {
    bindClick(btn, async (e) => {
      e.stopPropagation();
      e.preventDefault();
      const fileName = btn.getAttribute('data-file-name');
      const groupKey = btn.getAttribute('data-group-key');
      const groupData = await window.sessionStorageManager?.getMenGroupData?.(fileName, groupKey);
      let displayName = groupKey;
      if (groupData) {
        if (groupData.Name) displayName = `${groupData.Name} (${groupKey})`;
        else if (groupData.GCN_so) displayName = `${groupData.GCN_so} (${groupKey})`;
        else if (groupData.TDS || groupData.TBD) displayName = `Thửa ${groupData.TDS || groupData.TBD} (${groupKey})`;
      }

      const confirmed = await window.FormHelpers.confirmAction(`Xóa dữ liệu "${displayName}" khỏi danh sách?\n\nHành động này không thể hoàn tác.`);
      if (!confirmed) return;
      if (window.profileManager) {
        const selectedProfileId = window.profileManager.getSelectedProfileId();
        if (selectedProfileId.commune && selectedProfileId.profile) {
          try {
            const result = await window.profileManager.deleteDataGroup(selectedProfileId.commune, selectedProfileId.profile, groupKey);
            if (result.success) {
              let message = `Đã xóa ${displayName}`;
              if (result.cascadeDeleted && result.cascadeDeleted > 0) {
                message += ` và ${result.cascadeDeleted} dữ liệu liên quan`;
              }
              showSuccess(message);
              if (window.FormHelpers?.refreshAllReuseDropdowns) window.FormHelpers.refreshAllReuseDropdowns();
            } else {
              showError(`Không thể xóa: ${result.error || 'Lỗi không xác định'}`);
            }
          } catch (error) {
            console.error('Error deleting data group:', error);
            showError('Lỗi khi xóa dữ liệu');
          }
        }
      }
    });
  });

  activeSection.querySelectorAll('.edit-reuse-btn').forEach(btn => {
    bindClick(btn, async (e) => {
      e.stopPropagation();
      e.preventDefault();
      const fileName = btn.getAttribute('data-file-name');
      const groupKey = btn.getAttribute('data-group-key');
      if (window.reuseDataEditor) {
        await window.reuseDataEditor.openEditor(fileName, groupKey);
      } else {
        showError('Chức năng chỉnh sửa chưa sẵn sàng');
      }
    });
  });

  activeSection.querySelectorAll('.transfer-reuse-btn').forEach(btn => {
    bindClick(btn, async (e) => {
      e.stopPropagation();
      e.preventDefault();
      await showTransferDataModal(btn.getAttribute('data-group-key'), btn.getAttribute('data-file-name'));
    });
  });

  // === CTRL+CLICK BULK DELETE ===
  function _updateBulkDeleteBar(menu) {
    const selected = menu.querySelectorAll('.reuse-option-selected');
    const bar = menu.querySelector('.reuse-bulk-delete-bar');
    if (!bar) return;
    if (selected.length > 0) {
      bar.style.display = 'flex';
      const countEl = bar.querySelector('.reuse-bulk-count');
      if (countEl) countEl.textContent = `${selected.length} đã chọn`;
    } else {
      bar.style.display = 'none';
    }
  }

  activeSection.querySelectorAll('.reuse-bulk-clear-btn').forEach(btn => {
    bindClick(btn, (e) => {
      e.stopPropagation();
      e.preventDefault();
      const dropdownId = btn.getAttribute('data-dropdown-id');
      const menu = document.getElementById(dropdownId);
      if (!menu) return;
      menu.querySelectorAll('.reuse-option-selected').forEach(opt => opt.classList.remove('reuse-option-selected'));
      _updateBulkDeleteBar(menu);
    });
  });

  activeSection.querySelectorAll('.reuse-bulk-delete-btn').forEach(btn => {
    bindClick(btn, async (e) => {
      e.stopPropagation();
      e.preventDefault();
      const dropdownId = btn.getAttribute('data-dropdown-id');
      const menu = document.getElementById(dropdownId);
      if (!menu) return;
      const selectedOptions = [...menu.querySelectorAll('.reuse-option-selected')];
      if (selectedOptions.length === 0) return;
      const items = selectedOptions.map(opt => ({
        fileName: opt.getAttribute('data-file-name'),
        groupKey: opt.getAttribute('data-group-key'),
        displayName: opt.querySelector('span')?.textContent?.trim() || opt.getAttribute('data-group-key')
      }));
      const nameList = items.map(it => `• ${it.displayName}`).join('\n');
      const confirmed = await window.FormHelpers.confirmAction(
        `Xóa ${items.length} dữ liệu sau khỏi danh sách?\n\n${nameList}\n\nHành động này không thể hoàn tác.`
      );
      if (!confirmed) return;
      if (!window.profileManager) { showError('Không thể xóa: profile manager chưa sẵn sàng'); return; }
      const selectedProfileId = window.profileManager.getSelectedProfileId();
      if (!selectedProfileId.commune || !selectedProfileId.profile) { showError('Chưa chọn hồ sơ'); return; }
      let successCount = 0;
      let totalCascade = 0;
      const errors = [];
      for (const item of items) {
        try {
          const result = await window.profileManager.deleteDataGroup(selectedProfileId.commune, selectedProfileId.profile, item.groupKey);
          if (result.success) {
            successCount++;
            if (result.cascadeDeleted) totalCascade += result.cascadeDeleted;
          } else {
            errors.push(`${item.displayName}: ${result.error || 'Lỗi không xác định'}`);
          }
        } catch (err) {
          errors.push(`${item.displayName}: ${err.message || 'Lỗi không xác định'}`);
        }
      }
      if (successCount > 0) {
        let message = `Đã xóa ${successCount} dữ liệu`;
        if (totalCascade > 0) message += ` và ${totalCascade} dữ liệu liên quan`;
        showSuccess(message);
      }
      if (errors.length > 0) {
        showError(`Không thể xóa ${errors.length} mục:\n${errors.join('\n')}`);
      }
      if (window.FormHelpers?.refreshAllReuseDropdowns) window.FormHelpers.refreshAllReuseDropdowns();
    });
  });

  getGenericFormState().cleanup = () => bag.dispose();
}

function setupInlineAddButtonListeners() {
  const inlineAddButtons = window.stateManager.querySelectorAll('.add-subgroup-btn-inline');
  const bag = createDisposerBag();
  const bindClick = (btn, handler) => {
    const oldHandler = btn._clickHandler;
    if (oldHandler) btn.removeEventListener('click', oldHandler);
    btn._clickHandler = handler;
    btn.addEventListener('click', handler);
    bag.add(() => {
      try {
        btn.removeEventListener('click', handler);
      } catch (error) {
        console.error('genericFormHandler inline add cleanup error:', error);
      }
    });
  };

  inlineAddButtons.forEach(btn => {
    bindClick(btn, async () => {
      const groupKey = btn.dataset.group;
      const renderParams = window.stateManager.getRenderParams();
      const renderData = window.stateManager.getRenderDataStructures();
      if (!renderParams || !renderData) return;
      const { config } = renderParams;
      const { phMapping, grouped, groupLabels, subgroupLabels } = renderData;
      const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
      if (groupMapping && groupMapping.subgroups) {
        const rawSubgroups = groupMapping.subgroups || [];
        const availableSubgroups = window.PlaceholderHelpers.getAvailableSubgroups(groupMapping, groupKey, phMapping);
        const sourceSubgroups = (isWorkflowLayoutMode() && (groupKey === 'LAND' || groupKey === 'ASSET' || groupKey === 'CTI')) ? rawSubgroups : availableSubgroups;
        const orderedSubgroups = (isWorkflowLayoutMode() && (groupKey === 'LAND' || groupKey === 'ASSET')) ? getWorkflowLandSortedSubgroups(sourceSubgroups) : (isWorkflowLayoutMode() && groupKey === 'PAGE') ? getWorkflowAssetSortedSubgroups(sourceSubgroups) : (isWorkflowLayoutMode() && groupKey === 'CTI') ? getWorkflowCTISortedSubgroups(sourceSubgroups) : (isWorkflowLayoutMode() ? getWorkflowSortedSubgroups(sourceSubgroups) : sourceSubgroups);
        const nextHidden = orderedSubgroups.find(sg => !window.visibleSubgroups.has(window.PlaceholderHelpers.getSubgroupId(sg)));
        if (!nextHidden) return;
        const subgroupId = window.PlaceholderHelpers.getSubgroupId(nextHidden);
        window.visibleSubgroups.add(subgroupId);
        const newSubgroupDiv = renderSingleSubgroup(groupKey, subgroupId, config, phMapping, grouped, groupLabels, subgroupLabels);
        const sectionDiv = window.stateManager.querySelector(`#section-${groupKey}`);
        const groupDiv = sectionDiv?.querySelector('.form-group');
        if (groupDiv) {
          groupDiv.appendChild(newSubgroupDiv);
          btn.style.display = 'none';
          registerTimer(() => {
            const removeBtn = newSubgroupDiv.querySelector('.remove-subgroup-btn');
            if (removeBtn) {
              removeBtn.addEventListener('click', async () => {
                const subgroupIdToRemove = removeBtn.dataset.subgroup;
                const subgroupLabel = removeBtn.getAttribute('title')?.replace('Xóa ', '') || subgroupIdToRemove;
                const confirmed = await window.FormHelpers.confirmAction(`Bạn có chắc muốn xóa "${subgroupLabel}"?\n\nDữ liệu đã nhập sẽ bị xóa.`);
                if (!confirmed) return;
                window.visibleSubgroups.delete(subgroupIdToRemove);
                groupDiv.removeChild(newSubgroupDiv);
                const remainingHidden = availableSubgroups.filter(sg => !window.visibleSubgroups.has(window.PlaceholderHelpers.getSubgroupId(sg)));
                if (remainingHidden.length > 0) {
                  const visibleSubgroupsInGroup = availableSubgroups.filter(sg => window.visibleSubgroups.has(window.PlaceholderHelpers.getSubgroupId(sg)));
                  if (visibleSubgroupsInGroup.length > 0) {
                    const lastVisible = visibleSubgroupsInGroup[visibleSubgroupsInGroup.length - 1];
                    const lastVisibleId = window.PlaceholderHelpers.getSubgroupId(lastVisible);
                    const lastVisibleSubgroup = window.stateManager.querySelector(`[data-subgroup-id="${lastVisibleId}"]`);
                    if (lastVisibleSubgroup) {
                      const addBtn = lastVisibleSubgroup.querySelector('.add-subgroup-btn-inline');
                      if (addBtn) addBtn.style.display = '';
                    }
                  }
                }
              });
            }
            setupReuseDataListeners();
            setupInlineAddButtonListeners();
            setupMergeInfoButtonListeners();
            if (typeof window.reSetupAllInputs === 'function') window.reSetupAllInputs();
            setupLandTypeSync();
          }, 50, bag);
          registerTimer(() => {
            newSubgroupDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 100, bag);
        }
      }
    });
  });
  getGenericFormState().cleanup = () => bag.dispose();
}

function setupInlineAddButtonListeners() {
  const inlineAddButtons = window.stateManager.querySelectorAll('.add-subgroup-btn-inline');
  const bag = createDisposerBag();
  const bindClick = (btn, handler) => {
    const oldHandler = btn._clickHandler;
    if (oldHandler) btn.removeEventListener('click', oldHandler);
    btn._clickHandler = handler;
    btn.addEventListener('click', handler);
    bag.add(() => {
      try {
        btn.removeEventListener('click', handler);
      } catch (error) {
        console.error('genericFormHandler inline add cleanup error:', error);
      }
    });
  };

  inlineAddButtons.forEach(btn => {
    bindClick(btn, async () => {
      const groupKey = btn.dataset.group;
      const renderParams = window.stateManager.getRenderParams();
      const renderData = window.stateManager.getRenderDataStructures();
      if (!renderParams || !renderData) return;
      const { config } = renderParams;
      const { phMapping, grouped, groupLabels, subgroupLabels } = renderData;
      const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
      if (groupMapping && groupMapping.subgroups) {
        const availableSubgroups = window.PlaceholderHelpers.getAvailableSubgroups(groupMapping, groupKey, phMapping);
        const orderedSubgroups = (isWorkflowLayoutMode() ? getWorkflowSortedSubgroups(availableSubgroups) : availableSubgroups);
        const nextHidden = orderedSubgroups.find(sg => !window.visibleSubgroups.has(window.PlaceholderHelpers.getSubgroupId(sg)));
        if (nextHidden) {
          const subgroupId = window.PlaceholderHelpers.getSubgroupId(nextHidden);
          window.visibleSubgroups.add(subgroupId);
          const newSubgroupDiv = renderSingleSubgroup(groupKey, subgroupId, config, phMapping, grouped, groupLabels, subgroupLabels);
          const sectionDiv = window.stateManager.querySelector(`#section-${groupKey}`);
          if (sectionDiv) {
            const groupDiv = sectionDiv.querySelector('.form-group');
            if (groupDiv) {
              const insertBeforeNode = getWorkflowInsertBeforeNode(groupDiv, subgroupId, groupKey);
              if (insertBeforeNode) groupDiv.insertBefore(newSubgroupDiv, insertBeforeNode);
              else groupDiv.appendChild(newSubgroupDiv);
              btn.style.display = 'none';
              registerTimer(() => {
                const removeBtn = newSubgroupDiv.querySelector('.remove-subgroup-btn');
                if (removeBtn) {
                  removeBtn.addEventListener('click', async () => {
                    const subgroupIdToRemove = removeBtn.dataset.subgroup;
                    const subgroupLabel = removeBtn.getAttribute('title')?.replace('Xóa ', '') || subgroupIdToRemove;
                    const confirmed = await window.FormHelpers.confirmAction(`Bạn có chắc muốn xóa "${subgroupLabel}"?\n\nDữ liệu đã nhập sẽ bị xóa.`);
                    if (!confirmed) return;
                    window.visibleSubgroups.delete(subgroupIdToRemove);
                    groupDiv.removeChild(newSubgroupDiv);
                    reorderWorkflowSubgroups(groupDiv);
                    const remainingHidden = availableSubgroups.filter(sg => !window.visibleSubgroups.has(window.PlaceholderHelpers.getSubgroupId(sg)));
                    if (remainingHidden.length > 0) {
                      const visibleSubgroupsInGroup = availableSubgroups.filter(sg => window.visibleSubgroups.has(window.PlaceholderHelpers.getSubgroupId(sg)));
                      if (visibleSubgroupsInGroup.length > 0) {
                        const lastVisible = visibleSubgroupsInGroup[visibleSubgroupsInGroup.length - 1];
                        const lastVisibleId = window.PlaceholderHelpers.getSubgroupId(lastVisible);
                        const lastVisibleSubgroup = window.stateManager.querySelector(`[data-subgroup-id="${lastVisibleId}"]`);
                        if (lastVisibleSubgroup) {
                          const addBtn = lastVisibleSubgroup.querySelector('.add-subgroup-btn-inline');
                          if (addBtn) addBtn.style.display = '';
                        }
                      }
                    }
                  });
                }
                setupReuseDataListeners();
                setupInlineAddButtonListeners();
            setupMergeInfoButtonListeners();
                if (typeof window.reSetupAllInputs === 'function') window.reSetupAllInputs();
                setupLandTypeSync();
              }, 50, bag);
              registerTimer(() => {
                newSubgroupDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }, 100, bag);
            }
          }
        }
      }
    });
  });
  getGenericFormState().cleanup = () => bag.dispose();
}

function setupInlineAddButtonListeners() {
  const inlineAddButtons = window.stateManager.querySelectorAll('.add-subgroup-btn-inline');
  inlineAddButtons.forEach(btn => {
    const oldHandler = btn._clickHandler;
    if (oldHandler) {btn.removeEventListener('click', oldHandler);}
    const handler = async () => {
      const groupKey = btn.dataset.group;
      const currentSubgroup = btn.dataset.subgroup;
      const renderParams = window.stateManager.getRenderParams();
      const renderData = window.stateManager.getRenderDataStructures();
      if (!renderParams || !renderData) {return;}
      const { config } = renderParams;
      const { phMapping, grouped, groupLabels, subgroupLabels } = renderData;
      const groupMapping = config.fieldMappings ? config.fieldMappings.find(m => m.group === groupKey) : null;
      if (groupMapping && groupMapping.subgroups) {
        const availableSubgroups = window.PlaceholderHelpers.getAvailableSubgroups(groupMapping, groupKey, phMapping);
        const orderedSubgroups = isWorkflowLayoutMode()
          ? (groupKey === 'LAND' ? getWorkflowLandSortedSubgroups(availableSubgroups) : groupKey === 'ASSET' ? getWorkflowAssetSortedSubgroups(availableSubgroups) : groupKey === 'PAGE' ? getWorkflowAssetSortedSubgroups(availableSubgroups) : groupKey === 'CTI' ? getWorkflowCTISortedSubgroups(availableSubgroups) : getWorkflowSortedSubgroups(availableSubgroups))
          : availableSubgroups;
        const orderedIds = orderedSubgroups.map(sg => window.PlaceholderHelpers.getSubgroupId(sg));
        const nextHidden = orderedSubgroups.find(sg => {
          const subId = window.PlaceholderHelpers.getSubgroupId(sg);
          return !window.visibleSubgroups.has(subId);
        });
        if (nextHidden) {
          const subgroupId = window.PlaceholderHelpers.getSubgroupId(nextHidden);
          window.visibleSubgroups.add(subgroupId);
          const newSubgroupDiv = renderSingleSubgroup(groupKey, subgroupId, config, phMapping, grouped, groupLabels, subgroupLabels);
          const sectionDiv = isWorkflowLayoutMode() && (groupKey === 'LAND' || groupKey === 'ASSET' || groupKey === 'PAGE' || groupKey === 'CTI') ? window.stateManager.querySelector('.form-section.active') : window.stateManager.querySelector(`#section-${groupKey}`);
          if (sectionDiv) {
            const groupDiv = sectionDiv.querySelector('.form-group');
            if (groupDiv) {
              const insertBeforeNode = getWorkflowInsertBeforeNode(groupDiv, subgroupId, groupKey);
              if (insertBeforeNode) groupDiv.insertBefore(newSubgroupDiv, insertBeforeNode);
              else groupDiv.appendChild(newSubgroupDiv);
              btn.style.display = 'none';
              setTimeout(() => {
                const removeBtn = newSubgroupDiv.querySelector('.remove-subgroup-btn');
                if (removeBtn) {
                  removeBtn.addEventListener('click', async () => {
                    const subgroupIdToRemove = removeBtn.dataset.subgroup;
                    const subgroupLabel = removeBtn.getAttribute('title')?.replace('Xóa ', '') || subgroupIdToRemove;
                    const confirmed = await window.FormHelpers.confirmAction(`Bạn có chắc muốn xóa "${subgroupLabel}"?\n\nDữ liệu đã nhập sẽ bị xóa.`);
                    if (!confirmed) return;   
                    window.visibleSubgroups.delete(subgroupIdToRemove);
                    groupDiv.removeChild(newSubgroupDiv);
                    const remainingHidden = availableSubgroups.filter(sg => {
                      const subId = window.PlaceholderHelpers.getSubgroupId(sg);
                      return !window.visibleSubgroups.has(subId);
                    });
                    if (remainingHidden.length > 0) {
                      const visibleSubgroupsInGroup = availableSubgroups.filter(sg => {
                        const subId = window.PlaceholderHelpers.getSubgroupId(sg);
                        return window.visibleSubgroups.has(subId);
                      });
                      if (visibleSubgroupsInGroup.length > 0) {
                        const lastVisible = visibleSubgroupsInGroup[visibleSubgroupsInGroup.length - 1];
                        const lastVisibleId = window.PlaceholderHelpers.getSubgroupId(lastVisible);
                        const lastVisibleSubgroup = window.stateManager.querySelector(`[data-subgroup-id="${lastVisibleId}"]`);
                        if (lastVisibleSubgroup) {
                          const addBtn = lastVisibleSubgroup.querySelector('.add-subgroup-btn-inline');
                          if (addBtn) {addBtn.style.display = '';}
                        }
                      }
                    }
                  });
                }
                setupReuseDataListeners();
                setupInlineAddButtonListeners();
            setupMergeInfoButtonListeners();
                if (typeof window.reSetupAllInputs === 'function') {window.reSetupAllInputs();}
                setupLandTypeSync();
              }, 50);
              setTimeout(() => {newSubgroupDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });}, 100);
            }
          }
        }
      }
    };
    btn._clickHandler = handler;
    btn.addEventListener('click', handler);
  });
}

function setupMergeInfoButtonListeners() {
  const mergeInfoButtons = document.querySelectorAll('.merge-info-btn');
  
  mergeInfoButtons.forEach(btn => {
    const oldHandler = btn._clickHandler;
    if (oldHandler) {
      btn.removeEventListener('click', oldHandler);
    }
    
    const handler = () => {
      if (window.infoMerger && typeof window.infoMerger.showFileSelectorModal === 'function') {
        window.infoMerger.showFileSelectorModal();
      } else {
        console.error('[MergeInfoButton] InfoMerger not found');
      }
    };
    
    btn._clickHandler = handler;
    btn.addEventListener('click', handler);
  });
}

function collectGenericFormData() {
  const data = {};
  const renderPhMapping = window.stateManager?.getRenderDataStructures()?.phMapping || {};
  const localStoragePersonIds = {};
  
  document.querySelectorAll('.person-buttons').forEach(buttonContainer => {
    const groupKey = buttonContainer.getAttribute('data-group');
    const suffix = buttonContainer.getAttribute('data-suffix');
    const activeButton = buttonContainer.querySelector('.person-btn.active');
    if (activeButton && groupKey) {
      const personId = activeButton.getAttribute('data-person-id');
      const person = window.getPersonById ? window.getPersonById(personId) : null;
      if (person && person.data) {
        localStoragePersonIds[groupKey] = personId;
        Object.keys(person.data).forEach(key => {
          const placeholder = suffix ? `${key}${suffix}` : key;
          const value = person.data[key];
          data[placeholder] = typeof value === 'string' ? value.trim() : value;
        });
      }
    }
  });
  
  document.querySelectorAll('input[data-ph], select[data-ph], textarea[data-ph]').forEach(el => {
    const ph = el.getAttribute('data-ph');
    if (!ph) return;
    const fieldType = el.getAttribute('data-type');
    
    if (fieldType === 'select-or-textarea') {
      const value = (el.value || '').trim();
      if (value !== '') {
        data[ph] = value;
      }
      return;
    }
    
    if (el.tagName === 'TEXTAREA' && el.classList.contains('htsd-select')) { return;}
    if (fieldType === 'land_type_size' || fieldType === 'land_type_detail' || fieldType === 'land_type') {
      const value = (el.value || '').trim();
      if (value) { 
        data[ph] = value;
      }
      return;
    }
    if (fieldType === 'land_price_ref') {
      const value = (el.value || '').trim();
      if (value) { data[ph] = value;}
      return;
    }
    if (fieldType === 'price_land') {
      const value = (el.value || '').trim();
      if (value) { data[ph] = value;}
      return;
    }
    let value = (el.value || '').trim();
    const moneyMatch = ph.match(/^Money(\d*)$/);
    if (moneyMatch && value) {
      const rawMoney = window.REGEX_HELPERS.removeNonDigits(value);
      if (rawMoney) {
        if (!value.includes(',')) {
          value = window.formatWithCommas ? window.formatWithCommas(rawMoney) : rawMoney;
          el.value = value;
        }
      }
    }
    const nameMatch = ph.match(/^Name(\d+)$/);
    if (nameMatch && value) {
      const number = nameMatch[1];
      const nameTKey = `NameT${number}`;
      const nameT = window.toTitleCase ? window.toTitleCase(value.trim()) : value.trim();
      if (nameT) {
        const nameTField = document.querySelector(`[data-ph="${nameTKey}"]`);
        if (nameTField) {nameTField.value = nameT;}
      }
    }
    const sMatch = ph.match(/^S(\d*)$/);
    if (sMatch && value) {
      const rawArea = value.replace(/,/g, '');
      if (rawArea) {
        data[ph] = rawArea;
        value = rawArea;
      }
    }
    const landTypeSizeContainer = el.closest('.land-type-size-container');
    if (el.classList.contains('tag-input') && landTypeSizeContainer) {
      if (value && value.trim() !== '') {
        data[ph] = value;
      } else {
        const tagsWrapper = landTypeSizeContainer.querySelector('.tags-wrapper');
        if (tagsWrapper) {
          const tags = tagsWrapper.querySelectorAll('.land-type-tag');
          if (tags.length > 0) {
            const tagValues = [];
            const containerType = landTypeSizeContainer.getAttribute('data-type');
            tags.forEach(tagEl => {
              const codeSpan = tagEl.querySelector('.tag-code');
              const locationSpan = tagEl.querySelector('.tag-location');
              const areaSpan = tagEl.querySelector('.tag-area');
              if (codeSpan) {
                const code = codeSpan.textContent.trim();
                if (code) {
                  if (containerType === 'land_type_detail') {
                    let location = '';
                    let area = '';
                    if (locationSpan) {
                      const locationText = locationSpan.textContent.trim();
                      location = locationText.replace(/^-\s*/, '').trim();
                    }
                    if (areaSpan) {
                      const areaText = areaSpan.textContent.trim();
                      const areaMatch = areaText.match(/(\d+(?:\.\d+)?)/);
                      area = areaMatch ? areaMatch[1] : '';
                    }
                    tagValues.push(`${code}|${location}|${area}`);
                  } else {
                    let area = '';
                    if (areaSpan) {
                      const areaText = areaSpan.textContent.trim();
                      const areaMatch = areaText.match(/(\d+(?:\.\d+)?)/);
                      area = areaMatch ? areaMatch[1] : '';
                    }
                    tagValues.push(`${code}|${area}`);
                  }
                }
              }
            });
            if (tagValues.length > 0) {
              value = tagValues.join(';');
            }
          }
        }
      }
      if (value && value.trim()) {
        const pairs = value.split(';').map(p => p.trim()).filter(Boolean);
        data[ph] = pairs.join(';');
        return;
      }
    }
    if (el.classList.contains('date-picker') && window.formatInputValue) {
      const dateMapType = renderPhMapping[ph]?.type === 'date_vn_legal' ? 'date_vn_legal' : 'date';
      value = window.formatInputValue(value, ph, { type: dateMapType });
    }
    if (el.classList.contains('datetime-picker')) {value = el.value.trim();}
    if (el.getAttribute('data-type') === 'multi-date' && ph) {
      try {
        const dates = JSON.parse(value || '[]');
        if (dates.length > 0) {
          value = JSON.stringify(dates);
        } else {
          value = '';
        }
      } catch (e) {
        value = '';
      }
    }
    if (el.getAttribute('data-type') === 'htsd_custom' && ph) {
      const htsdContainer = el.closest('[data-field-type="htsd_custom"]');
      if (htsdContainer) {
        const loai1Active = htsdContainer.querySelector('.htsd-toggle-loai1')?.classList.contains('active') || false;
        const loai2Active = htsdContainer.querySelector('.htsd-toggle-loai2')?.classList.contains('active') || false;
        let printMode = null;
        if (loai1Active && !loai2Active) printMode = 'loai1';
        else if (loai2Active && !loai1Active) printMode = 'loai2';
        else if (loai1Active && loai2Active) printMode = 'both';
        data[ph] = { value: value || '', printMode: printMode};
        return;
      }
    }
    if (ph.includes('CCCD') && value) {
      const digits = window.REGEX_HELPERS.removeNonDigits(value);
      if (window.REGEX.CCCD_PATTERN.test(digits)) {value = window.formatCCCD ? window.formatCCCD(digits) : digits;}
    }
    if (ph.includes('CMND') && value) {
      const digits = window.REGEX_HELPERS.removeNonDigits(value);
      if (window.REGEX.CMND_PATTERN.test(digits)) {value = window.formatCMND ? window.formatCMND(digits) : digits;}
    }
    if (ph.includes('SDT') && value) {
      const digits = window.REGEX_HELPERS.removeNonDigits(value);
      if (window.REGEX.PHONE_PATTERN.test(digits)) {value = window.formatPhoneNumber ? window.formatPhoneNumber(digits) : digits;}
    }
    if (ph.includes('MST') && value) {
      const digits = window.REGEX_HELPERS.removeNonDigits(value);
      value = digits;
    }
    if ((ph.includes('GT') || ph.includes('GT')) && value) {
      const match = ph.match(/^GT(\d*)$/);
      const suffix = match ? match[1] : '';
      window.FormHelpers.processGTField(data, 'GT', value, suffix);
    }
    if (ph && (ph === 'HTSD_dat' || ph.match(/^HTSD_dat[A-Z]*\d*$/))) {
      if (data[ph] && typeof data[ph] === 'object' && data[ph].printMode) { 
        return;
      }
    }
    const phMatch = ph.match(/^([A-Za-z_]+?)(\d*)$/);
    if (phMatch) {
      const baseName = phMatch[1];
      if (baseName.endsWith('SUM') || baseName === 'ThueVND') {
        return;
      }
    }
    if (value !== '') {data[ph] = value;}
  });
  document.querySelectorAll('.address-group').forEach(addressGroup => {
    const provinceInput = addressGroup.querySelector('input[data-level="province"]');
    const wardInput = addressGroup.querySelector('input[data-level="ward"]');
    const villageInput = addressGroup.querySelector('input[data-level="village"]');
    if (!provinceInput) return;
    const mainId = provinceInput.getAttribute('data-main');
    if (!mainId) return;
    const phMatch = mainId.match(/input-([^-]+)/);
    if (!phMatch) return;
    const ph = phMatch[1];
    const parts = [];
    if (villageInput && villageInput.value.trim()) parts.push(villageInput.value.trim());
    if (wardInput && wardInput.value.trim()) parts.push(wardInput.value.trim());
    if (provinceInput && provinceInput.value.trim()) parts.push(provinceInput.value.trim());
    data[ph] = parts.join(', ');
  });
  const reusedGroupSources = window.stateManager?.getReusedGroupSources?.();
  if (reusedGroupSources && reusedGroupSources.size > 0) {
    reusedGroupSources.forEach((sourceInfo) => {
      const sourceData = sourceInfo.sourceData;
      if (sourceData) {
        Object.keys(sourceData).forEach(key => {
          if (key.match(/^MDSD_dat(?:_[A-Z])?_[SD](\d*)$/) && !data[key]) {
            data[key] = sourceData[key];
          }
        });
      }
    });
  }

  computeLandAggregateFields(data);
  window.LandTypeProcessor.processLandTypeFields(data);
  Object.keys(data).forEach(key => {
    if (key.startsWith('GT') && data[key]) {
      const suffix = key.replace('GT', '');
      const gtKey = `gt${suffix}`;
      if (data[key] === 'Ông') {
        data[gtKey] = 'ông';
      } else if (data[key] === 'Bà') {
        data[gtKey] = 'bà';
      }
    }
  });
  Object.keys(data).forEach(key => {
    const phMapping = window.stateManager?.getRenderDataStructures()?.phMapping || {};
    const fieldDef = phMapping[key];
    if (fieldDef && (fieldDef.type === 'compass' || fieldDef.type === 'currency' || fieldDef.type === 'date_vn_legal')) {
      const value = data[key];
      if (value) {
        const textKey = `${key}TXT`;
        if (fieldDef.type === 'compass') {
          const areaText = window.numberToAreaWords ? window.numberToAreaWords(value) : '';
          if (areaText) data[textKey] = areaText;
        } else if (fieldDef.type === 'currency') {
          const rawMoney = typeof value === 'string' ? window.REGEX_HELPERS.removeNonDigits(value) : value;
          const moneyText = window.numberToVietnameseWords ? window.numberToVietnameseWords(rawMoney) : '';
          if (moneyText) data[textKey] = moneyText;
        } else if (fieldDef.type === 'date_vn_legal') {
          const dateTxt = window.DateVnLegalFormat?.formatDateVnLegalWordsFromRaw?.(String(value).trim());
          if (dateTxt) data[textKey] = dateTxt;
        }
        if (fieldDef.aliases) {
          const match = key.match(/^([A-Za-z_]+?)(\d*)$/);
          const suffix = match ? match[2] : '';
          const aliasTextKey = `${fieldDef.aliases}${suffix}TXT`;
          data[aliasTextKey] = data[textKey];
        }
      }
    }
  });
  window._localStoragePersonIds = localStoragePersonIds;
  computeLandAggregateFields(data);
  const mdsdSuffixes = new Set();
  Object.keys(data).forEach(key => {
    const match = key.match(/^MDSD_dat_S(\d*)$/);
    if (match && data[key]) {
      mdsdSuffixes.add(match[1] || '');
    }
  });
  
  if (window._infoMergedData) {
    Object.keys(window._infoMergedData).forEach(key => {
      const mergedValue = window._infoMergedData[key];
      if (!data[key] || data[key] === '') {
        if (typeof mergedValue === 'object' && mergedValue !== null && !Array.isArray(mergedValue)) {
          data[key] = mergedValue;
        } else {
          data[key] = mergedValue;
        }
      }
    });
  }
  
  return data;
}

async function showTransferDataModal(groupKey, fileName) {
  const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
  if (!currentProfile) {
    showError('Không thể xác định hồ sơ hiện tại');
    return;
  }

  window._transferDataContext = {
    groupKey: groupKey,
    fileName: fileName,
    sourceCommune: currentProfile.commune,
    sourceProfile: currentProfile.profile
  };

  if (window.managementPage && window.managementPage.openProfileManagement) {
    window.managementPage.openProfileManagement();
  } else {
    showError('Không thể mở quản lý hồ sơ');
  }
}

async function transferDataToProfile(groupKey, fileName, targetCommune, targetProfile) {
  try {
    const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
    if (!currentProfile) {
      showError('Không thể xác định hồ sơ hiện tại');
      return;
    }

    let allProfileData = window.profileManager?.getSelectedProfile?.() || null;
    if (allProfileData === null || Object.keys(allProfileData).length === 0) {
      try {
        const result = await window.ipcRenderer.invoke('get-profile-data', currentProfile.commune, currentProfile.profile);
        allProfileData = result.success ? (result.data || {}) : {};
      } catch (e) {
        allProfileData = {};
      }
    }
    const profileFormData = allProfileData;
    const dataToTransfer = profileFormData[groupKey];
    
    if (!dataToTransfer) {
      showError('Không tìm thấy dữ liệu để chuyển');
      return;
    }

    const confirmed = await window.FormHelpers.confirmAction(`Di chuyển dữ liệu từ "${currentProfile.displayName}" sang "${targetCommune} - ${targetProfile}"?\n\nDữ liệu sẽ được chuyển sang hồ sơ đích và XÓA khỏi hồ sơ hiện tại.`);
    if (!confirmed) return;
    let targetProfileData = window.profileManager?.getProfileData?.(targetCommune, targetProfile) || null;
    if (targetProfileData === null) {
      await window.profileManager?.ensureProfileDataLoaded?.(targetCommune, targetProfile);
      targetProfileData = window.profileManager?.getProfileData?.(targetCommune, targetProfile) || {};
    }
    const targetKeys = Object.keys(targetProfileData);
    if (targetKeys.length === 1 && targetKeys[0] === 'data' && Object.keys(targetProfileData.data || {}).length === 0) {
      delete targetProfileData[groupKey];
      targetProfileData.data[groupKey] = JSON.parse(JSON.stringify(dataToTransfer));
    } else {
      delete targetProfileData.data;
      targetProfileData[groupKey] = JSON.parse(JSON.stringify(dataToTransfer));
    }
    const targetSuccess = await window.profileManager?.saveToProfile?.(targetCommune, targetProfile, targetProfileData);
    
    if (!targetSuccess) {
      showError('Không thể chuyển dữ liệu sang hồ sơ đích');
      return;
    }

    try {
      const sourceDeleteResult = await window.ipcRenderer.invoke('delete-data-group', currentProfile.commune, currentProfile.profile, groupKey);
      if (!sourceDeleteResult.success) {
        showError(`Xóa khỏi hồ sơ nguồn thất bại: ${sourceDeleteResult.error}`);
        return;
      }
    } catch (error) {
      showError(`Lỗi khi xóa khỏi hồ sơ nguồn: ${error.message}`);
      return;
    }
    delete allProfileData[groupKey];
    await window.profileManager?.saveToProfile?.(currentProfile.commune, currentProfile.profile, allProfileData);
    showSuccess(`Đã chuyển "${groupKey}" sang "${targetProfile}"`);
  } catch (error) {
    console.error('Error transferring data:', error);
    showError(`Lỗi khi chuyển dữ liệu: ${error.message}`);
  }
}

if (typeof window !== 'undefined') {
  window.renderGenericForm = renderGenericForm;
  window.collectGenericFormData = collectGenericFormData;
  window.idToPhGeneric = idToPhGeneric;
  window.renderDropdownOptions = renderDropdownOptions;
  window.showTransferDataModal = showTransferDataModal;
  window.transferDataToProfile = transferDataToProfile;
  window.cleanupGenericFormState = cleanupGenericFormState;
  window.mountGlobalLayoutSwitcher = mountGlobalLayoutSwitcher;
  window.updateAggregateFieldsDisplay = updateAggregateFieldsDisplay;
}
if (typeof module !== 'undefined' && module.exports) {module.exports = {renderGenericForm, collectGenericFormData};}