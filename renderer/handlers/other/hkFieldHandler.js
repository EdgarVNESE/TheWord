/**
 * HK Field Handler
 * Cấu trúc giống MDSD_dat_D: mã đất|private|share|than|ng
 * - private: diện tích riêng từ MDSD_dat_S
 * - share: diện tích chung (tự nhập)
 * - than: từ THSD_dat
 * - ng: nguồn gốc (tự nhập)
 */

function parseMdsdSEntries(value) {
  if (!value) return [];
  return value.split(';').map(e => e.trim()).filter(Boolean).map(entry => {
    const pipeMatch = entry.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/i);
    if (pipeMatch) return { code: pipeMatch[1].toUpperCase(), area: pipeMatch[2] };
    const spaceMatch = entry.match(/^(\d+(?:\.\d+)?)\s*m²\s*:?\s*([A-Z]+)$/i);
    if (spaceMatch) return { code: spaceMatch[2].toUpperCase(), area: spaceMatch[1] };
    const codeMatch = entry.match(/^([A-Z]+)$/i);
    return { code: codeMatch ? codeMatch[1].toUpperCase() : '', area: '' };
  }).filter(e => e.code);
}

function parseThsdParts(value) {
  if (!value) return [];
  return value.split(';').map(e => e.trim()).filter(Boolean);
}

function extractThanFromThsdPart(part) {
  if (!part) return '';
  const thsdMatch = part.match(/:\s*(.+)$/);
  return thsdMatch ? thsdMatch[1].trim() : part.trim();
}

function getPrivateForCode(code, mdsdSValue) {
  const entry = parseMdsdSEntries(mdsdSValue).find(e => e.code === code);
  return entry?.area || '';
}

function getThanForIndex(index, thsdValue) {
  const parts = parseThsdParts(thsdValue);
  return extractThanFromThsdPart(parts[index]);
}

function parseHKEntry(entry) {
  const parts = entry.split('|').map(p => p.trim());
  if (parts.length < 2) return null;
  const code = parts[0].toUpperCase();
  if (parts.length >= 5) {
    return { code, private: parts[1], share: parts[2], than: parts[3], ng: parts[4] };
  }
  if (parts.length === 4) {
    return { code, private: parts[1], share: '', than: parts[2], ng: parts[3] };
  }
  return { code, private: parts[1], share: '', than: parts[2] || '', ng: parts[3] || '' };
}

function formatHKEntry(tag) {
  return `${tag.code}|${tag.private || ''}|${tag.share || ''}|${tag.than || ''}|${tag.ng || ''}`;
}

function formatHKDisplay(tag) {
  let text = `<span class="tag-code">${tag.code}</span>`;
  if (tag.private) text += `<span class="tag-area"> - ${tag.private}m² riêng</span>`;
  if (tag.share) text += `<span class="tag-area"> + ${tag.share}m² chung</span>`;
  if (tag.than) text += `<span class="tag-location"> - ${tag.than}</span>`;
  if (tag.ng) text += `<span class="tag-location"> - ${tag.ng}</span>`;
  return text;
}

function buildHKFromMdsdAndThsd(mdsdSValue, thsdValue) {
  const entries = parseMdsdSEntries(mdsdSValue);
  return entries.map((entry, index) => ({
    code: entry.code,
    private: entry.area,
    share: '',
    than: getThanForIndex(index, thsdValue),
    ng: ''
  }));
}

function setupHKFieldInput(container, inputId, suffix) {
  const typeInput = document.getElementById(`${inputId}_type`);
  const privateInput = document.getElementById(`${inputId}_private`);
  const shareInput = document.getElementById(`${inputId}_share`);
  const thsdInput = document.getElementById(`${inputId}_thsd`);
  const ngInput = document.getElementById(`${inputId}_ng`);
  const dropdown = document.getElementById(`${inputId}_dropdown`);
  const addBtn = document.getElementById(`${inputId}_addBtn`);
  const tagsWrapper = document.getElementById(`${inputId}_tags`);
  const hiddenInput = document.getElementById(inputId);
  if (!typeInput || !privateInput || !shareInput || !thsdInput || !ngInput || !dropdown || !addBtn || !tagsWrapper || !hiddenInput) return;

  let tags = [];
  let currentTagIndex = -1;
  let selectedIndex = -1;

  const mdsdSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
  const thsdKey = suffix ? `THSD_dat${suffix}` : 'THSD_dat';

  const getMdsdSValue = () => document.querySelector(`[data-ph="${mdsdSKey}"]`)?.value || '';
  const getThsdValue = () => document.querySelector(`[data-ph="${thsdKey}"]`)?.value || '';

  const toggleWrapper = (wrapperId, show) => {
    const wrapper = document.getElementById(wrapperId);
    if (wrapper) wrapper.style.display = show ? 'block' : 'none';
  };

  const showAllInputs = () => {
    document.getElementById(`${inputId}_input_wrapper`)?.classList.add('show');
    toggleWrapper(`${inputId}_private_wrapper`, true);
    toggleWrapper(`${inputId}_share_wrapper`, true);
    toggleWrapper(`${inputId}_thsd_wrapper`, true);
    toggleWrapper(`${inputId}_ng_wrapper`, true);
    addBtn.style.display = 'inline-flex';
  };

  const hideExtraInputs = () => {
    document.getElementById(`${inputId}_input_wrapper`)?.classList.add('show');
    toggleWrapper(`${inputId}_private_wrapper`, false);
    toggleWrapper(`${inputId}_share_wrapper`, false);
    toggleWrapper(`${inputId}_thsd_wrapper`, false);
    toggleWrapper(`${inputId}_ng_wrapper`, false);
    addBtn.style.display = 'none';
    typeInput.value = '';
    privateInput.value = '';
    shareInput.value = '';
    thsdInput.value = '';
    ngInput.value = '';
    currentTagIndex = -1;
    tagsWrapper.querySelectorAll('.land-type-tag').forEach(t => t.classList.remove('editing'));
  };

  const fillDerivedFields = (code) => {
    if (!code) return;
    const upperCode = code.toUpperCase();
    const mdsdEntries = parseMdsdSEntries(getMdsdSValue());
    const idx = mdsdEntries.findIndex(e => e.code === upperCode);
    privateInput.value = getPrivateForCode(upperCode, getMdsdSValue());
    thsdInput.value = idx >= 0 ? getThanForIndex(idx, getThsdValue()) : '';
  };

  const getLandKeys = () => {
    const landTypes = window.landTypeMap || {};
    return Object.keys(landTypes).sort();
  };

  const updateDropdown = (query) => {
    selectedIndex = -1;
    const excludeCodes = tags.map(t => t.code);
    const filtered = getLandKeys().filter(key => !excludeCodes.includes(key) && (!query || key.includes(query)));
    dropdown.innerHTML = filtered.map(key => {
      const desc = window.landTypeMap?.[key] || key;
      return `<div class="suggestion-item" data-key="${key}">${key}: ${desc}</div>`;
    }).join('');
    dropdown.style.display = filtered.length ? 'block' : 'none';
    return filtered;
  };

  const selectLandType = (key) => {
    typeInput.value = key;
    dropdown.style.display = 'none';
    showAllInputs();
    fillDerivedFields(key);
    shareInput.focus();
  };

  const updateHiddenValue = () => {
    hiddenInput.value = tags.length === 0 ? '' : tags.map(formatHKEntry).join(';');
    hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
    hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const renderTags = () => {
    tagsWrapper.innerHTML = '';
    tags.forEach((tag, idx) => {
      const tagEl = document.createElement('div');
      tagEl.className = 'land-type-tag';
      tagEl.dataset.tagIndex = idx;
      tagEl.innerHTML = `${formatHKDisplay(tag)}<button class="tag-delete" title="Xóa">×</button>`;

      tagEl.querySelector('.tag-delete').addEventListener('click', (e) => {
        e.stopPropagation();
        tags.splice(idx, 1);
        renderTags();
      });

      tagEl.addEventListener('click', (e) => {
        if (e.target.classList.contains('tag-delete')) return;
        currentTagIndex = idx;
        showAllInputs();
        typeInput.value = tag.code;
        privateInput.value = tag.private || '';
        shareInput.value = tag.share || '';
        thsdInput.value = tag.than || '';
        ngInput.value = tag.ng || '';
        typeInput.focus();
        updateDropdown(tag.code);
        tagsWrapper.querySelectorAll('.land-type-tag').forEach(t => t.classList.remove('editing'));
        tagEl.classList.add('editing');
      });

      tagsWrapper.appendChild(tagEl);
    });
    updateHiddenValue();
  };

  const addTag = () => {
    const code = typeInput.value.trim().toUpperCase();
    if (!code) { typeInput.focus(); return; }
    const tag = {
      code,
      private: privateInput.value.trim(),
      share: shareInput.value.trim(),
      than: thsdInput.value.trim(),
      ng: ngInput.value.trim()
    };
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

  const loadFromValue = (value) => {
    tags.length = 0;
    if (!value) { renderTags(); return; }
    value.split(';').map(e => e.trim()).filter(Boolean).forEach(entry => {
      const parsed = parseHKEntry(entry);
      if (parsed) tags.push(parsed);
    });
    renderTags();
  };

  typeInput.addEventListener('input', (e) => updateDropdown(e.target.value.trim().toUpperCase()));
  typeInput.addEventListener('focus', () => updateDropdown(typeInput.value.trim().toUpperCase()));
  typeInput.addEventListener('keydown', (e) => {
    const items = dropdown.querySelectorAll('.suggestion-item');
    if (e.key === 'Tab') {
      e.preventDefault();
      dropdown.style.display = 'none';
      shareInput.focus();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length) {
        selectedIndex = (selectedIndex + 1) % items.length;
        items.forEach((item, i) => item.classList.toggle('selected', i === selectedIndex));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) {
        selectedIndex = selectedIndex <= 0 ? items.length - 1 : selectedIndex - 1;
        items.forEach((item, i) => item.classList.toggle('selected', i === selectedIndex));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && items[selectedIndex]) {
        selectLandType(items[selectedIndex].dataset.key);
      } else if (items.length === 1) {
        selectLandType(items[0].dataset.key);
      } else if (typeInput.value.trim()) {
        showAllInputs();
        fillDerivedFields(typeInput.value.trim());
        shareInput.focus();
      }
    } else if (e.key === 'Escape') {
      dropdown.style.display = 'none';
    }
  });

  dropdown.addEventListener('click', (e) => {
    const item = e.target.closest('.suggestion-item');
    if (!item) return;
    e.preventDefault();
    selectLandType(item.dataset.key);
  });

  shareInput.addEventListener('input', (e) => {
    let value = e.target.value.replace(/[^\d.]/g, '');
    const parts = value.split('.');
    if (parts.length > 2) value = parts[0] + '.' + parts.slice(1).join('');
    e.target.value = value;
  });

  shareInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); ngInput.focus(); }
  });

  ngInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addBtn.click(); }
  });

  addBtn.addEventListener('click', addTag);

  document.addEventListener('click', (e) => {
    if (!container.contains(e.target)) dropdown.style.display = 'none';
  });

  const syncFromSources = () => {
    if (hiddenInput.value) return;
    const mdsdValue = getMdsdSValue();
    if (!mdsdValue) return;
    tags.length = 0;
    tags.push(...buildHKFromMdsdAndThsd(mdsdValue, getThsdValue()));
    renderTags();
  };

  const onSourceChange = () => {
    if (hiddenInput.value) return;
    syncFromSources();
  };

  const mdsdSInput = document.querySelector(`[data-ph="${mdsdSKey}"]`);
  const thsdInputField = document.querySelector(`[data-ph="${thsdKey}"]`);
  if (mdsdSInput) mdsdSInput.addEventListener('change', onSourceChange);
  if (thsdInputField) thsdInputField.addEventListener('change', onSourceChange);

  const hkDataFilledHandler = (event) => {
    const { groupData, targetSuffix } = event.detail || {};
    if (!groupData) return;
    const ourSuffix = suffix || '';
    const eventSuffix = targetSuffix || '';
    if (ourSuffix !== eventSuffix) return;
    if (hiddenInput.value) return;
    const mdsdValue = groupData[mdsdSKey] || groupData.MDSD_dat_S || '';
    const thsdValue = groupData[thsdKey] || groupData.THSD_dat || '';
    if (mdsdValue) {
      tags.length = 0;
      tags.push(...buildHKFromMdsdAndThsd(mdsdValue, thsdValue));
      renderTags();
    }
  };
  window.addEventListener('hk-data-filled', hkDataFilledHandler);

  if (hiddenInput.value) {
    loadFromValue(hiddenInput.value);
  } else {
    syncFromSources();
  }

  container.reloadHKValue = () => loadFromValue(hiddenInput?.value?.trim() || '');
}

function setupHKField() {
  document.querySelectorAll('.land-type-size-container[data-type="hk_field"]').forEach(container => {
    if (container.dataset.hkSetup === 'true') return;
    container.dataset.hkSetup = 'true';
    const ph = container.getAttribute('data-ph');
    const suffix = ph === 'HK' ? '' : ph.replace('HK', '');
    const inputId = container.id.replace('_container', '');
    setupHKFieldInput(container, inputId, suffix);
  });
}

function fillHKField(placeholder, valueString) {
  if (!valueString?.trim()) return;
  const hiddenInput = document.querySelector(`input[data-ph="${placeholder}"]`);
  if (!hiddenInput) return;
  const container = document.querySelector(`.land-type-size-container[data-ph="${placeholder}"]`);
  if (!container) return;
  hiddenInput.value = valueString;
  hiddenInput.setAttribute('value', valueString);
  if (container.dataset.hkSetup !== 'true') {
    const suffix = placeholder === 'HK' ? '' : placeholder.replace('HK', '');
    setupHKFieldInput(container, hiddenInput.id, suffix);
    container.dataset.hkSetup = 'true';
  } else if (typeof container.reloadHKValue === 'function') {
    container.reloadHKValue();
  }
  hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
  hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => setTimeout(setupHKField, 500));
} else {
  setTimeout(setupHKField, 500);
}

const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    mutation.addedNodes.forEach((node) => {
      if (node.nodeType !== 1) return;
      if (node.classList?.contains('land-type-size-container') && node.dataset?.type === 'hk_field') {
        setupHKField();
      }
      node.querySelectorAll?.('.land-type-size-container[data-type="hk_field"]').forEach(() => setupHKField());
    });
  });
});

if (document.body) {
  observer.observe(document.body, { childList: true, subtree: true });
}

if (typeof window !== 'undefined') {
  window.setupHKField = setupHKField;
  window.fillHKField = fillHKField;
}
