(function() {
  const bcnBncnCache = new Map();
  const fromRefCache = new Map();
  const MAX_CACHE_SIZE = 100;
  const MAX_RESULTS = 30;
  
  function clearOldCache() {
    if (bcnBncnCache.size > MAX_CACHE_SIZE) {
      const keysToDelete = Array.from(bcnBncnCache.keys()).slice(0, 20);
      keysToDelete.forEach(key => bcnBncnCache.delete(key));
    }
  }
  
  async function findSimilarByField(searchValue, fieldName, groupFilter, matchType = 'exact') {
    const minLength = matchType === 'fuzzy' ? 2 : 1;
    if (!searchValue || searchValue.trim().length < minLength) return [];
    const currentProfile = window.profileManager?.getSelectedProfileId();
    const excludeProfileId = currentProfile?.id || null;
    try {
      const result = await window.ipcRenderer.invoke("search-data-similar", {
        field: fieldName,
        value: searchValue.trim(),
        groupType: groupFilter,
        excludeProfileId,
        matchType,
        limit: MAX_RESULTS
      });
      if (!result.success || !result.data) { return []; }
      return result.data.map(row => ({
        commune: row.commune,
        profile: row.profile,
        groupKey: row.groupKey,
        data: row.data,
        similarity: row.similarity,
        matchField: row.matchField,
        usedInProfiles: row.usedInProfiles || [],
        fromProfile: row.fromProfile || null,
        sourceGroup: row.sourceGroup || null
      }));
    } catch (error) {
      console.error('❌ search-data-similar error:', error);
      return [];
    }
  }

  async function findSimilarByName(searchName) {
    // Search in both MEN and INFO groups for Name field
    const menResults = await findSimilarByField(searchName, 'Name', 'MEN', 'fuzzy');
    const infoResults = await findSimilarByField(searchName, 'Name', 'INFO', 'fuzzy');
    
    // Combine and sort by similarity
    const combined = [...menResults, ...infoResults];
    combined.sort((a, b) => (b.similarity || 0) - (a.similarity || 0));
    
    // Return top MAX_RESULTS
    return combined.slice(0, MAX_RESULTS);
  }
  
  async function findSimilarByNamePG(searchNamePG) {return await findSimilarByField(searchNamePG, 'NamePG', 'HOME', 'fuzzy');}
  async function findSimilarByLandField(searchValue, fieldName) {return await findSimilarByField(searchValue, fieldName, 'INFO', 'exact');}
  async function findSimilarByContractField(searchValue, fieldName) {return await findSimilarByField(searchValue, fieldName, 'CONTRACT', 'exact');}

  function getCurrentProfileGroupWithFromRef() {
    try {
      const selectedId = window.profileManager?.getSelectedProfileId?.();
      if (!selectedId) return { fromProfile: null, sourceGroup: null };
      const profileData = window.profileManager?.getProfileData?.(selectedId.commune, selectedId.profile);
      if (!profileData) return { fromProfile: null, sourceGroup: null };
      const groups = profileData.groups || profileData;
      if (Array.isArray(groups)) {
        for (const g of groups) {
          const data = g.data || g;
          if (data.fromProfile?.commune && data.fromProfile?.profile) {
            return { fromProfile: data.fromProfile, sourceGroup: data.sourceGroup || null };
          }
        }
      } else {
        for (const key of Object.keys(groups)) {
          const val = groups[key];
          const data = val?.data || val;
          if (data?.fromProfile?.commune && data?.fromProfile?.profile) {
            return { fromProfile: data.fromProfile, sourceGroup: data.sourceGroup || null };
          }
        }
      }
    } catch (e) { console.error('❌ [Renderer] getCurrentProfileGroupWithFromRef error:', e); }
    return { fromProfile: null, sourceGroup: null };
  }

  function getFromRefKey(result) {
    const { fromProfile, sourceGroup } = getCurrentProfileGroupWithFromRef();
    if (!fromProfile || !fromProfile.commune || !fromProfile.profile) return null;
    const sg = sourceGroup || '';
    return `${fromProfile.commune}|${fromProfile.profile}|${sg}`;
  }

  async function findProfilesByFromRef(sourceCommune, sourceProfile, sourceGroup) {
    if (!sourceCommune || !sourceProfile) return [];
    const cacheKey = `${sourceCommune}|${sourceProfile}|${sourceGroup}`;
    if (fromRefCache.has(cacheKey)) {
      return fromRefCache.get(cacheKey);
    }
    try {
      const res = await window.ipcRenderer.invoke('find-profiles-by-fromref', {
        sourceCommune, sourceProfile, sourceGroup
      });
      const data = (res.success && res.data) ? res.data : [];
      if (fromRefCache.size > MAX_CACHE_SIZE) {
        const keys = Array.from(fromRefCache.keys()).slice(0, 20);
        keys.forEach(k => fromRefCache.delete(k));
      }
      fromRefCache.set(cacheKey, data);
      return data;
    } catch (error) {
      console.error('❌ [Renderer] find-profiles-by-fromref error:', error);
      return [];
    }
  }

  async function enrichResultWithFromRefProfiles(result, renderIndex) {
    const container = document.getElementById(`fromref-profiles-${renderIndex}`);
    if (!container) return;

    try {
      const res = await window.ipcRenderer.invoke('find-profiles-referencing-result', {
        targetCommune: result.commune,
        targetProfile: result.profile
      });
      const referencing = (res.success && res.data) ? res.data : [];
      if (referencing.length === 0) {
        container.style.display = 'none';
        return;
      }

      container.innerHTML =
        `<span class="fromref-display-text">🔗 Đã dùng trong ${referencing.map(r =>
          `<strong class="fromref-name">${escapeHtml(r.commune)}/${escapeHtml(r.profile)}</strong>`
        ).join(' - ')}</span>`;
      container.style.display = '';
    } catch (error) {
      console.error('❌ enrichResultWithFromRefProfiles error:', error);
    }
  }

  function escapeHtml(value) { return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');}

  function parseProfilePath(path) {
    if (!path || typeof path !== 'string') return null;
    const idx = path.indexOf('/');
    if (idx <= 0 || idx === path.length - 1) return null;
    return { commune: path.slice(0, idx), profile: path.slice(idx + 1), path };
  }

  function collectProfilesForResult(result) {
    const paths = new Set();
    paths.add(`${result.commune}/${result.profile}`);
    (result.usedInProfiles || []).forEach(p => { if (p && typeof p === 'string') paths.add(p);});
    return Array.from(paths).sort().map(parseProfilePath).filter(Boolean);
  }

  function profileWordFileHasHistory(commune, profile, fileName) {
    if (!fileName) return false;
    const metadata = window.profileManager?.getProfileMetadata?.() || {};
    const fileHistory = metadata[commune]?.[profile]?.wordFiles?.[fileName];
    return !!(fileHistory && Object.keys(fileHistory).length > 0);
  }

  async function applyProfileSelectionFromManager(commune, profileName) {
    const pm = window.profileManager;
    if (!pm || typeof pm.selectProfile !== 'function') {
      if (window.showError) window.showError('ProfileManager chưa sẵn sàng');
      return false;
    }
    if (!pm.selectProfile(commune, profileName)) {
      if (window.showError) window.showError("Không thấy hồ sơ này");
      return false;
    }
    await pm.ensureProfileDataLoaded(commune, profileName);
    if (window.profileManagerUI && typeof window.profileManagerUI.syncUiAfterProfileSelected === "function") {
      window.profileManagerUI.syncUiAfterProfileSelected();
    } else if (window.updateProfileIndicator) { window.updateProfileIndicator();}
    if (typeof showSuccess === "function") { showSuccess(`Đã chuyển đến hồ sơ: ${commune} - ${profileName}`);}
    return true;
  }
  async function navigateProfileOpenFileAndHistory(commune, profileName, closeSuggestionModal) {
    if (typeof closeSuggestionModal === 'function') closeSuggestionModal();
    const app = window.mainAppInstance;
    const savedFile = app?.selectedFile;
    const savedFolder = app?.selectedFolder;
    if (!applyProfileSelectionFromManager(commune, profileName)) return;
    if (savedFile && savedFolder && app) {
      try {
        await app.loadFormForFile(savedFile);
        await new Promise(resolve => setTimeout(resolve, 100));
      } catch (err) {
        console.error('dataSuggestion: loadFormForFile', err);
      }
    } else if (window.showWarning) {
      window.showWarning('Chưa chọn file Word — đã chuyển hồ sơ. Vui lòng chọn mẫu để tiếp tục.');
    }

    if (savedFile && profileWordFileHasHistory(commune, profileName, savedFile) && window.historyLoader) {
      await new Promise(resolve => setTimeout(resolve, 50));
      window.historyLoader.loadHistoryForCurrentFile();
    }
  }

  function showProfilePickModal(profileEntries) {
    const overlayId = 'dataSuggestionProfilePickOverlay';
    document.getElementById(overlayId)?.remove();
    const sourceEntry = profileEntries[0];
    const otherEntries = profileEntries.slice(1);
    document.body.insertAdjacentHTML('beforeend', `
      <div class="data-suggestion-modal-overlay" id="${overlayId}">
        <div class="data-suggestion-modal data-suggestion-profile-pick-modal">
          <div class="data-suggestion-modal-header">
            <h3>Chọn hồ sơ</h3>
            <button type="button" class="data-suggestion-modal-close" data-profile-pick-close>&times;</button>
          </div>
          <div class="data-suggestion-modal-body">
            <p class="suggestion-hint">Dữ liệu này có trên ${profileEntries.length} hồ sơ. Chọn hồ sơ để mở:</p>
            <div class="suggestion-profile-pick-list"></div>
          </div>
        </div>
      </div>
    `);
    const overlay = document.getElementById(overlayId);
    const listEl = overlay.querySelector('.suggestion-profile-pick-list');

    if (sourceEntry) {
      const lbl = document.createElement('div');
      lbl.className = 'profile-pick-section-label';
      lbl.textContent = '📁 Hồ sơ nguồn (gốc)';
      listEl.appendChild(lbl);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary suggestion-profile-pick-item';
      btn.textContent = sourceEntry.path;
      btn.addEventListener('click', () => { overlay.remove(); void navigateProfileOpenFileAndHistory(sourceEntry.commune, sourceEntry.profile, null); });
      listEl.appendChild(btn);
    }

    if (otherEntries.length > 0) {
      const lbl = document.createElement('div');
      lbl.className = 'profile-pick-section-label';
      lbl.textContent = `🔗 Ở bộ hồ sơ khác (${otherEntries.length})`;
      listEl.appendChild(lbl);
      otherEntries.forEach((entry) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary suggestion-profile-pick-item';
        btn.textContent = entry.path;
        btn.addEventListener('click', () => { overlay.remove(); void navigateProfileOpenFileAndHistory(entry.commune, entry.profile, null); });
        listEl.appendChild(btn);
      });
    }

    const close = () => overlay.remove();
    overlay.querySelector('[data-profile-pick-close]')?.addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  }

  async function handleGotoProfileForResult(result, closeSuggestionModal) {
    const entries = collectProfilesForResult(result);
    try {
      const res = await window.ipcRenderer.invoke('find-profiles-referencing-result', {
        targetCommune: result.commune,
        targetProfile: result.profile
      });
      const referencing = (res.success && res.data) ? res.data : [];
      for (const r of referencing) {
        const path = `${r.commune}/${r.profile}`;
        if (!entries.some(e => e.path === path)) {
          entries.push({ commune: r.commune, profile: r.profile, path });
        }
      }
    } catch (e) {}

    if (entries.length === 0) {
      if (window.showError) window.showError('Không xác định được hồ sơ.');
      return;
    }

    if (typeof closeSuggestionModal === 'function') closeSuggestionModal();

    if (entries.length === 1) {
      await navigateProfileOpenFileAndHistory(entries[0].commune, entries[0].profile, null);
      return;
    }

    showProfilePickModal(entries);
  }

  function showSuggestionIcon(inputElement, results) {
    removeSuggestionIcon(inputElement);
    if (results.length === 0) return;
    let wrapper = inputElement.parentElement;
    if (!wrapper.classList.contains('input-with-icon')) {
      wrapper = document.createElement('div');
      wrapper.className = 'input-with-icon';
      inputElement.parentNode.insertBefore(wrapper, inputElement);
      wrapper.appendChild(inputElement);
      const computedStyle = window.getComputedStyle(inputElement);
      if (computedStyle.display === 'block') { wrapper.style.display = 'block';}
    }
    const icon = document.createElement('span');
    icon.className = 'data-suggestion-icon';
    icon.innerHTML = '💡';
    icon.title = `Tìm thấy ${results.length} dữ liệu tương tự`;
    icon.dataset.resultCount = results.length;
    icon._suggestionResults = results;
    icon._targetInput = inputElement;
    icon.addEventListener('click', (e) => {e.stopPropagation(); showSuggestionModal(inputElement, results);}); 
    wrapper.appendChild(icon);
  }

  function removeSuggestionIcon(inputElement) {
    const wrapper = inputElement.parentElement;
    if (wrapper && wrapper.classList.contains('input-with-icon')) {
      const existingIcon = wrapper.querySelector('.data-suggestion-icon');
      if (existingIcon) {existingIcon.remove();}
    }
  }

  function showSuggestionModal(inputElement, results) {
    const fieldName = inputElement.getAttribute('data-ph') || inputElement.id;
    const matchField = results[0]?.matchField || 'Name';
    const communes = [...new Set(results.map(r => r.commune))].sort();
    const communeOptions = communes.map(commune => `<option value="${escapeHtml(commune)}">${escapeHtml(commune)}</option>`).join('');
    const modalHTML = `
      <div class="data-suggestion-modal-overlay" id="dataSuggestionModalOverlay">
        <div class="data-suggestion-modal">
          <div class="data-suggestion-modal-header">
            <h3>💡 Dữ liệu tương tự</h3>
            <button class="data-suggestion-modal-close" id="closeSuggestionModal">&times;</button>
          </div>
          <div class="data-suggestion-modal-body">
            <p class="suggestion-hint">Tìm thấy ${results.length} dữ liệu tương tự. Chọn dữ liệu để điền vào form:</p>
            <div class="suggestion-filter">
              <label for="communeFilter">🏘️ Lọc theo xã:</label>
              <select id="communeFilter" class="commune-filter-select">
                <option value="">-- Tất cả các xã --</option>
                ${communeOptions}
              </select>
              <span class="filter-count" id="filterCount">(${results.length} kết quả)</span>
            </div>
            <div class="suggestion-list" id="suggestionList">
              ${results.map((result, index) => renderSuggestionItem(result, index, matchField)).join('')}
            </div>
          </div>
          <div class="data-suggestion-modal-footer">
            <button class="btn btn-secondary" id="cancelSuggestion">Đóng</button>
          </div>
        </div>
      </div>
    `;
    const modalContainer = document.createElement('div');
    modalContainer.innerHTML = modalHTML;
    document.body.appendChild(modalContainer);
    const overlay = modalContainer.querySelector('#dataSuggestionModalOverlay');
    const closeBtn = modalContainer.querySelector('#closeSuggestionModal');
    const cancelBtn = modalContainer.querySelector('#cancelSuggestion');
    const communeFilter = modalContainer.querySelector('#communeFilter');
    const suggestionList = modalContainer.querySelector('#suggestionList');
    const filterCount = modalContainer.querySelector('#filterCount');
    let filteredResults = results;
    const updateSuggestionList = () => {
      let filtered = results;
      const selectedCommune = communeFilter.value;
      if (selectedCommune !== '') {filtered = results.filter(result => result.commune === selectedCommune);}
      filteredResults = filtered;
      filteredResults.forEach((r, idx) => { r._renderIndex = idx; });
      suggestionList.innerHTML = filteredResults.map((result, index) => renderSuggestionItem(result, index, matchField)).join('');
      filterCount.textContent = `(${filteredResults.length} kết quả)`;
      const selectButtons = suggestionList.querySelectorAll('.data-suggestion-select-btn');
      selectButtons.forEach((btn, index) => {
        btn.addEventListener('click', () => {
          selectSuggestion(inputElement, filteredResults[index]);
          closeModal();
        });
      });
      const gotoButtons = suggestionList.querySelectorAll('.data-suggestion-goto-profile-btn');
      gotoButtons.forEach((btn, index) => {
        btn.addEventListener('click', () => { handleGotoProfileForResult(filteredResults[index], closeModal);});
      });
      if (window.requestIdleCallback) {
        window.requestIdleCallback(() => {filteredResults.forEach((result, idx) => {loadBCNBNCNInfo(result, idx); enrichResultWithFromRefProfiles(result, idx);});});
      } else {
        setTimeout(() => {filteredResults.forEach((result, idx) => {loadBCNBNCNInfo(result, idx); enrichResultWithFromRefProfiles(result, idx);});}, 100);
      }
    };
    communeFilter.addEventListener('change', updateSuggestionList);
    const closeModal = () => {modalContainer.remove();};
    closeBtn.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => {if (e.target === overlay) closeModal();});
    updateSuggestionList();
  }
  
  function renderSuggestionItem(result, index, matchField) {
    const data = result.data;
    let displayFields;
    let additionalInfo = '';
    if (matchField === 'Name') {
      displayFields = ['Name', 'GT', 'Date', 'CCCD', 'Noi_cap', 'Ngay_cap', 'Noi_tt_c', 'Noi_tt_m'];
    } else if (matchField === 'GCN_so' || matchField === 'S_vaoso' || matchField === 'TDS' || matchField === 'TBD' || matchField === 'S') {
      displayFields = ['GCN_so', 'S_vaoso', 'TDS', 'TBD', 'S', 'MDSD_dat', 'THSD_dat', 'Dchi_dat_c', 'Dchi_dat_m'];
      additionalInfo = `<div class="suggestion-additional-info" id="bcn-bncn-${index}" style="display:none;"></div>`;
    } else if (matchField === 'NamePG') {
      displayFields = ['NamePG', 'GenderPG', 'Chuc_Vu', 'Noi_XN'];
    } else {
      displayFields = Object.keys(data).slice(0, 7);
    }
    
    const fieldsHTML = displayFields.filter(field => data[field])
      .map(field => {
        const label = getFieldLabel(field);
        const value = data[field];
        const isMatch = field === matchField;
        return `
          <div class="suggestion-field ${isMatch ? 'match-field' : ''}">
            <span class="suggestion-field-label">${escapeHtml(label)}:</span>
            <span class="suggestion-field-value">${escapeHtml(value)}</span>
          </div>
        `;
      })
      .join('');
    
    const sourceInfo = `${result.commune}/${result.profile}`;
    const sourceInfoEscaped = escapeHtml(sourceInfo);
    const usedInProfilesFiltered = [...new Set(result.usedInProfiles)].filter(profile => profile !== sourceInfo).sort();
    const profileList = usedInProfilesFiltered.join(', ');
    const profileListEscaped = escapeHtml(profileList);
    return `
      <div class="data-suggestion-item">
        <div class="data-suggestion-item-header">
          <span class="data-suggestion-match-badge">${Math.round(result.similarity)}% khớp</span>
          <span class="data-suggestion-source">
            <span class="data-suggestion-profile-badge">📁 Nguồn: ${sourceInfoEscaped}</span>
          </span>
        </div>
        ${profileList ? `<div class="data-suggestion-used-in">
          <span class="data-suggestion-used-label">🔗 Đã dùng trong:</span>
          <span class="data-suggestion-used-profiles">${profileListEscaped}</span>
        </div>` : ''}
        <div class="data-suggestion-fromref-profiles" id="fromref-profiles-${index}" style="display:none;"></div>
        <div class="data-suggestion-item-fields">${fieldsHTML}</div>
        ${additionalInfo}
        <div class="data-suggestion-item-actions">
          <button type="button" class="btn btn-secondary btn-sm data-suggestion-goto-profile-btn">Chuyển đến Profile</button>
          <button type="button" class="btn btn-primary btn-sm data-suggestion-select-btn">✓ Chọn dữ liệu này</button>
        </div>
      </div>
    `;
  }
  
  function findLatestProfileUsingLandInfo(sourceCommune, sourceProfile, sourceGroupKey) {
    const cacheKey = `latest|${sourceCommune}|${sourceProfile}|${sourceGroupKey}`;
    if (bcnBncnCache.has(cacheKey)) {return bcnBncnCache.get(cacheKey);}
    const allProfiles = window.profileManager?.getAllProfiles() || {};
    const metadata = window.profileManager?.getProfileMetadata() || {};
    let latestProfileWithBCNBNCN = null;
    let latestTimeWithBCNBNCN = 0;
    let latestProfileAny = null;
    let latestTimeAny = 0;
    const bcnBncnTemplatePatterns = ['chuyển nhượng','tặng cho','hợp đồng chuyển nhượng','hợp đồng tặng cho','hđ chuyển nhượng'];
    for (const commune in allProfiles) {
      const communeData = allProfiles[commune];
      if (!communeData || typeof communeData !== 'object') continue;
      for (const profile in communeData) {
        const profileData = communeData[profile];
        if (!profileData || typeof profileData !== 'object') continue;
        let usesThisLand = false;
        if (commune === sourceCommune && profile === sourceProfile) {
          usesThisLand = true;
        } else {
          for (const groupKey in profileData) {
            const groupData = profileData[groupKey];
            if (groupData && groupData.fromProfile) {
              if (groupData.fromProfile.commune === sourceCommune && groupData.fromProfile.profile === sourceProfile && groupData.sourceGroup === sourceGroupKey) {
                usesThisLand = true;
                break;
              }
            }
          }
        }
        if (!usesThisLand) continue;
        const profileMeta = metadata[commune]?.[profile];
        const createdAt = profileMeta?.createdAt || 0;
        let hasBCNBNCNFile = false;
        if (profileMeta?.wordFiles) {
          for (const wordFile in profileMeta.wordFiles) {
            const fileNameLower = wordFile.toLowerCase();
            const isBCNBNCNTemplate = bcnBncnTemplatePatterns.some(name => fileNameLower.includes(name));
            if (!isBCNBNCNTemplate) continue;
            const groupMappings = profileMeta.wordFiles[wordFile];
            const hasInfo = Object.keys(groupMappings).some(key => key.startsWith('INFO'));
            if (!hasInfo) continue;
            let hasBCN = false;
            let hasBNCN = false;
            for (const key in groupMappings) {
              const match = key.match(/^MEN(\d+)$/);
              if (match) {
                const num = parseInt(match[1]);
                if (num >= 1 && num <= 10) hasBCN = true;
                if (num >= 11 && num <= 20) hasBNCN = true;
                if (hasBCN && hasBNCN) break;
              }
            }
            if (hasInfo && hasBCN && hasBNCN) {hasBCNBNCNFile = true; break;}
          }
        }
        if (hasBCNBNCNFile && createdAt > latestTimeWithBCNBNCN) {
          latestTimeWithBCNBNCN = createdAt;
          latestProfileWithBCNBNCN = { commune, profile };
        }
        if (createdAt > latestTimeAny) {
          latestTimeAny = createdAt;
          latestProfileAny = { commune, profile };
        }
      }
    }
    const result = latestProfileWithBCNBNCN || latestProfileAny;
    bcnBncnCache.set(cacheKey, result);
    clearOldCache();
    return result;
  }
  
  async function findBCNandBNCN(commune, profileName) {
    const cacheKey = `${commune}|${profileName}`;
    if (bcnBncnCache.has(cacheKey)) {return bcnBncnCache.get(cacheKey);}
    const result = { bcn: null, bncn: null };
    try {
      await window.profileManager?.ensureProfileDataLoaded?.(commune, profileName);
      const allProfiles = window.profileManager?.getAllProfiles() || {};
      const profileData = allProfiles[commune]?.[profileName];
      if (!profileData) {
        bcnBncnCache.set(cacheKey, result);
        return result;
      }
      const metadata = window.profileManager?.getProfileMetadata() || {};
      const profileMetadata = metadata[commune]?.[profileName];
      if (profileMetadata?.wordFiles) {
        const wordFiles = Object.keys(profileMetadata.wordFiles);
        for (const wordFile of wordFiles) {
          const groupMappings = profileMetadata.wordFiles[wordFile];
          if (!groupMappings) continue;
          const hasInfo = Object.keys(groupMappings).some(key => key.startsWith('INFO'));
          if (!hasInfo) continue;
          const templateConfig = await findTemplateConfigByFileName(wordFile);
          if (!templateConfig || !templateConfig.placeholders) continue;
          const bcnPlaceholders = templateConfig.placeholders.BCN || [];
          const bncnPlaceholders = templateConfig.placeholders.BNCN || [];
          if (bcnPlaceholders.length === 0 || bncnPlaceholders.length === 0) continue;
          let hasBCN = false;
          let hasBNCN = false;
          for (const key in groupMappings) {
            if (bcnPlaceholders.includes(key)) hasBCN = true;
            if (bncnPlaceholders.includes(key)) hasBNCN = true;
            if (hasBCN && hasBNCN) break;
          }
          if (!hasBCN || !hasBNCN) continue;
          for (const key in groupMappings) {
            const mappedKey = groupMappings[key];
            let actualData = profileData[mappedKey];
            if (actualData && actualData.fromProfile && actualData.sourceGroup) {
              const refCommune = actualData.fromProfile.commune;
              const refProfile = actualData.fromProfile.profile;
              const refGroup = actualData.sourceGroup;
              await window.profileManager?.ensureProfileDataLoaded?.(refCommune, refProfile);
              const refProfileData = window.profileManager?.getProfileData?.(refCommune, refProfile);
              if (refProfileData && refProfileData[refGroup]) {actualData = refProfileData[refGroup];}
            }
            if (actualData && actualData.Name) {
              if (bcnPlaceholders.includes(key) && !result.bcn) {result.bcn = actualData.Name;}
              else if (bncnPlaceholders.includes(key) && !result.bncn) {result.bncn = actualData.Name;}
              if (result.bcn && result.bncn) break;
            }
          }
          if (result.bcn || result.bncn) break;
        }
      }
    } catch (error) {
      console.error('Lỗi khi tìm BCN/BNCN:', error);
    }
    bcnBncnCache.set(cacheKey, result);
    clearOldCache();
    return result;
  }
  
  async function findTemplateConfigByFileName(fileName) {
    try {
      const allTemplates = window.mainAppInstance?.templates || [];
      const targetFolders = ['Chuyển Nhượng-Tặng cho'];
      for (const template of allTemplates) {
        if (!targetFolders.includes(template.name)) continue;
        if (!template.files || !template.files.includes(fileName)) continue;
        try {
          const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
          const folderPath = window.joinTemplatePath(templatesRoot, template.path);
          const folderConfig = await window.loadFolderConfig(folderPath);
          if (folderConfig && folderConfig.templates) {
            for (const templateDef of folderConfig.templates) {
              if (templateDef.filename === fileName) {return templateDef;}
            }
          }
        } catch (configError) {
          console.error('Lỗi khi tải cấu hình cho mẫu:', template.name, configError);
          continue;
        }
      }
    } catch (error) {
      console.error('Lỗi tìm cấu hình mẫu:', error);
    }
    return null;
  }
  
  function loadBCNBNCNInfo(result, index) {
    const container = document.getElementById(`bcn-bncn-${index}`);
    if (!container) return;
    const button = document.createElement('button');
    button.className = 'btn btn-sm btn-secondary';
    button.style.cssText = 'font-size: 11px; padding: 2px 8px; margin-top: 4px;';
    button.textContent = '👤 Xem Bên CQ/Bên Nhận CQ';
    button.onclick = async function() {
      button.disabled = true;
      button.textContent = 'Đang tải...';
      try {
        const latestProfile = findLatestProfileUsingLandInfo(result.commune, result.profile, result.groupKey);
        if (!latestProfile) {
          button.textContent = 'Không tìm thấy';
          return;
        }
        const bcnBncnInfo = await findBCNandBNCN(latestProfile.commune, latestProfile.profile);
        if (bcnBncnInfo.bcn || bcnBncnInfo.bncn) {
            const isSourceProfile = latestProfile.commune === result.commune && latestProfile.profile === result.profile;
            const profileLabel = isSourceProfile ? 'Thông tin từ hồ sơ nguồn:' : `Đang dùng trong: ${latestProfile.commune}/${latestProfile.profile}`;
            let html = `<div style="font-size: 11px; color: #666; margin-bottom: 4px; font-style: italic;">${profileLabel}</div>`;
            html += '<div style="display: flex; flex-direction: column; gap: 4px;">';
            if (bcnBncnInfo.bcn) {
              html += `<div class="suggestion-field" style="display: flex; align-items: center;">
                <span class="suggestion-field-label" style="min-width: 80px; flex-shrink: 0;">👤 BCQ:</span>
                <span class="suggestion-field-value">${bcnBncnInfo.bcn}</span>
              </div>`;
            }
            if (bcnBncnInfo.bncn) {
              html += `<div class="suggestion-field" style="display: flex; align-items: center;">
                <span class="suggestion-field-label" style="min-width: 80px; flex-shrink: 0;">👤 BNCQ:</span>
                <span class="suggestion-field-value">${bcnBncnInfo.bncn}</span>
              </div>`;
            }
            html += '</div>';
            container.innerHTML = html;
            container.style.display = '';
          } else {
            button.textContent = 'Không có dữ liệu';
          }
        } catch (error) {
          console.error('Error loading BCN/BNCN info:', error);
          button.textContent = 'Lỗi';
        }
    };
    container.appendChild(button);
    container.style.display = '';
  }

  function getFieldLabel(field) {
    const labels = {
      Name: 'Họ và tên', GT: 'Giới tính', Date: 'Ngày sinh', CCCD: 'Số CCCD', Noi_cap: 'Nơi cấp', Ngay_cap: 'Ngày cấp', Noi_tt_c: 'Địa chỉ thường trú cũ', Noi_tt_m: 'Địa chỉ thường trú hiện tại',
      GCN_so: 'Quyền sử dụng', S_vaoso: 'Số vào sổ',
      TDS: 'Thửa số', TBD: 'Tờ bản đồ', S: 'Diện tích', THSD_dat: 'Thời hạn sử dụng đất', MDSD_dat: 'Mục đích sử dụng đất(Loại đất)', 
      Dchi_dat_m: 'Địa chỉ thửa đất (mới)', Dchi_dat_c: 'Địa chỉ thửa đất (cũ)',
      NamePG: 'Họ và tên', GenderPG: 'Giới tính', Chuc_Vu: 'Chức vụ', Noi_XN: 'Nơi xác nhận'
    };
    return labels[field] || field;
  }
  
  
  async function selectSuggestion(inputElement, result) {
    const rawData = result.data;
    const dataToFill = { ...rawData };
    delete dataToFill.fromProfile;
    delete dataToFill.sourceGroup;

    const sourceProfileKey = `${result.commune}/${result.profile}`;
    const currentSelectedId = window.profileManager?.getSelectedProfileId?.();
    const isDifferentProfile = !currentSelectedId || currentSelectedId.commune !== result.commune || currentSelectedId.profile !== result.profile;
    if (isDifferentProfile && window.profileManager?.ensureProfileDataLoaded) {
      window.profileManager.ensureProfileDataLoaded(result.commune, result.profile).catch(() => {});
    }

    const currentPh = inputElement.getAttribute('data-ph') || inputElement.id;
    const match = currentPh.match(/^([A-Za-z_]+?)(\d*)$/);
    const suffix = match ? match[2] : '';
    const currentSubgroupId = getCurrentSubgroupId(inputElement);
    let targetGroupKey = currentSubgroupId;
    if (!targetGroupKey && currentPh) {
      targetGroupKey = currentPh;
    }

    if (currentSubgroupId && window.stateManager) {
      window.stateManager.addReusedGroup(currentSubgroupId);
      window.stateManager.setReusedGroupSource(currentSubgroupId, {
        sourceFileName: sourceProfileKey,
        sourceGroupKey: result.groupKey,
        sourceData: dataToFill
      });
    }

    const isSameProfile = currentSelectedId && currentSelectedId.commune === result.commune && currentSelectedId.profile === result.profile;
  
    if (!isSameProfile && currentSelectedId && targetGroupKey) {
      const allDataGroups = window.profileManager?.getProfileData?.(currentSelectedId.commune, currentSelectedId.profile) || {};
      const existingReference = Object.entries(allDataGroups).find(([key, data]) => {
        return data && data.fromProfile && 
               data.fromProfile.commune === result.commune && 
               data.fromProfile.profile === result.profile && 
               data.sourceGroup === result.groupKey;
      });

      if (!existingReference) {
        const referenceData = {
          fromProfile: {
            commune: result.commune,
            profile: result.profile
          },
          sourceGroup: result.groupKey
        };
        window.profileManager?.injectGroupData?.(currentSelectedId.commune, currentSelectedId.profile, targetGroupKey, referenceData);
      }
    } else if (isSameProfile && currentSelectedId && targetGroupKey) {
      window.profileManager?.injectGroupData?.(currentSelectedId.commune, currentSelectedId.profile, targetGroupKey, dataToFill);
    }

    if (window.DataFiller && window.DataFiller.fillFormWithMenData) {
      window.DataFiller.fillFormWithMenData(dataToFill, suffix);
      const groupType = result.matchField === 'NamePG' ? 'HOME' : result.matchField === 'GCN_so' ? 'thửa đất' : 'MEN';
      const actionText = isSameProfile ? 'Đã điền' : 'Đã tái sử dụng';
      showSuccess(`${actionText} dữ liệu ${groupType} từ ${result.commune}/${result.profile} - ${result.groupKey}`);
    }
  }

  function getCurrentSubgroupId(inputElement) {
    const subgroupDiv = inputElement.closest('.form-subgroup');
    if (subgroupDiv) {return subgroupDiv.getAttribute('data-subgroup-id');}
    return null;
  }

  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {clearTimeout(timeout); func(...args);};
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }  

  function hasValueInCurrentProfile(fieldName, searchValue) {
    const pm = window.profileManager;
    if (!pm) return false;
    const profileId = pm.getSelectedProfileId();
    if (!profileId?.commune || !profileId?.profile) return false;
    const baseField = fieldName.replace(/\d+$/, '');
    const allData = pm.getProfileData?.(profileId.commune, profileId.profile) || {};
    if (!allData || typeof allData !== 'object') return false;
    const searchLower = String(searchValue).trim().toLowerCase();
    const searchNor = normalizeVietnamese(searchValue);
    for (const key of Object.keys(allData)) {
      const group = allData[key];
      if (!group || typeof group !== 'object') continue;
      const rawVal = group[baseField];
      if (!rawVal) continue;
      const rawLower = String(rawVal).trim().toLowerCase();
      const rawNor = normalizeVietnamese(rawVal);
      if (rawLower === searchLower || rawNor === searchNor) return true;
    }
    return false;
  }

  function normalizeVietnamese(str) {
    if (!str) return '';
    return String(str).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  }

  function setupSuggestion(inputElement) {
    if (inputElement.dataset.suggestionSetup === 'true') {return;}    
    const fieldName = inputElement.getAttribute('data-ph') || inputElement.id;
    const isNameField = /^Name\d*$/.test(fieldName);
    const isGCN_soField = /^GCN_so\d*$/.test(fieldName);
    const isNamePGField = /^NamePG\d*$/.test(fieldName);
    const isS_vaosoField = /^S_vaoso\d*$/.test(fieldName);
    const isTDSField = /^TDS\d*$/.test(fieldName);
    const isTBDField = /^TBD\d*$/.test(fieldName);
    const isSField = /^S\d*$/.test(fieldName) && !fieldName.match(/^S[A-Z]/);
    if (!isNameField && !isGCN_soField && !isNamePGField && !isS_vaosoField && !isTDSField && !isTBDField && !isSField) return;
    inputElement.dataset.suggestionSetup = 'true';
    const debouncedSearch = debounce(async (value) => {
      const preCheck = hasValueInCurrentProfile(fieldName, value);
      if (preCheck) {
        removeSuggestionIcon(inputElement);
        return;
      }
      let results = [];
      try {
        if (isNameField) {
          results = await findSimilarByName(value);
        } else if (isGCN_soField) {
          results = await findSimilarByLandField(value, 'GCN_so');
        } else if (isNamePGField) {
          results = await findSimilarByNamePG(value);
        } else if (isS_vaosoField) {
          results = await findSimilarByLandField(value, 'S_vaoso');
        } else if (isTDSField) {
          results = await findSimilarByLandField(value, 'TDS');
        } else if (isTBDField) {
          results = await findSimilarByLandField(value, 'TBD');
        } else if (isSField) {
          results = await findSimilarByLandField(value, 'S');
        }
      } catch (err) {
        console.error('dataSuggestion: search error', err);
      }
      showSuggestionIcon(inputElement, results);
    }, 3000);
    inputElement.addEventListener('input', (e) => {
      const value = e.target.value;
      const minLength = isNameField || isNamePGField ? 3 : 1;
      if (value.trim().length >= minLength) {
        debouncedSearch(value);
      } else {
        removeSuggestionIcon(inputElement);
      }
    });
  }

  function setupAllSuggestions() {
    document.querySelectorAll('input[data-ph^="Name"]').forEach(input => {setupSuggestion(input);});
    document.querySelectorAll('input[data-ph^="GCN_so"]').forEach(input => {setupSuggestion(input);});
    document.querySelectorAll('input[data-ph^="NamePG"]').forEach(input => {setupSuggestion(input);});
    document.querySelectorAll('input[data-ph^="S_vaoso"]').forEach(input => {setupSuggestion(input);});
    document.querySelectorAll('input[data-ph^="TDS"]').forEach(input => {setupSuggestion(input);});
    document.querySelectorAll('input[data-ph^="TBD"]').forEach(input => {setupSuggestion(input);});
    document.querySelectorAll('input[data-ph^="S"]').forEach(input => {
      const ph = input.getAttribute('data-ph');
      if (ph && /^S\d*$/.test(ph) && !ph.match(/^S[A-Z]/)) {setupSuggestion(input);}
    });
  }

  function startObservingDOM() {
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            if (node.tagName === 'INPUT') {
              const dataPh = node.getAttribute('data-ph');
              if (dataPh && (dataPh.startsWith('Name') || dataPh.startsWith('GCN_so') || dataPh.startsWith('NamePG') || dataPh.startsWith('S_vaoso') || dataPh.startsWith('TDS') || dataPh.startsWith('TBD') || (/^S\d*$/.test(dataPh) && !dataPh.match(/^S[A-Z]/)))) {
                setupSuggestion(node);
              }
            }
            if (node.querySelectorAll) {
              node.querySelectorAll('input[data-ph^="Name"], input[data-ph^="GCN_so"], input[data-ph^="NamePG"]').forEach(input => {
                setupSuggestion(input);
              });
            }
          }
        });
      });
    });
    observer.observe(document.body, {childList: true, subtree: true});
    return observer;
  }
  
  function clearCache() {bcnBncnCache.clear();}
  if (typeof window !== 'undefined') {
    window.dataSuggestion = {findSimilarByField, findSimilarByName, findSimilarByNamePG, findSimilarByLandField, findSimilarByContractField,
      setupSuggestion, setupAllSuggestions, startObservingDOM, showSuggestionModal, clearCache
    };
    window.clearBCNBNCNCache = clearCache;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startObservingDOM);
    } else {
      startObservingDOM();
    }
  }
})();
