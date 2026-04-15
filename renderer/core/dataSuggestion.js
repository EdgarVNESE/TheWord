(function() {
  const bcnBncnCache = new Map();
  const MAX_CACHE_SIZE = 100;
  const MAX_RESULTS = 30;
  
  function clearOldCache() {
    if (bcnBncnCache.size > MAX_CACHE_SIZE) {
      const keysToDelete = Array.from(bcnBncnCache.keys()).slice(0, 20);
      keysToDelete.forEach(key => bcnBncnCache.delete(key));
    }
  }
  
  function findSimilarByField(searchValue, fieldName, groupFilter, matchType = 'exact') {
    const minLength = matchType === 'fuzzy' ? 2 : 1;
    if (!searchValue || searchValue.trim().length < minLength) return [];
    const searchProcessed = matchType === 'fuzzy' ? searchValue.toLowerCase().trim() : searchValue.trim();
    const results = [];
    const allProfiles = window.profileManager?.getAllProfiles() || {};
    const currentProfileId = window.profileManager?.getSelectedProfileId();
    const dataSourceMap = new Map();
    
    Object.keys(allProfiles).forEach(commune => {
      const communeData = allProfiles[commune];
      if (!communeData || typeof communeData !== 'object') return;
      Object.keys(communeData).forEach(profile => {
        if (currentProfileId && currentProfileId.commune === commune && currentProfileId.profile === profile) return;
        const profileData = communeData[profile];
        if (!profileData || typeof profileData !== 'object') return;
        Object.keys(profileData).forEach(groupKey => {
          const groupData = profileData[groupKey];
          if (!groupData || typeof groupData !== 'object') return;
          if (groupFilter === 'MEN' && !groupKey.startsWith('MEN')) return;
          if (groupFilter === 'INFO' && !groupKey.startsWith('INFO')) return;
          if (groupFilter === 'LEGAL' && !groupKey.startsWith('LEGAL')) return;
          if (groupFilter === 'CONTRACT' && !groupKey.startsWith('CONTRACT')) return;
          if (groupFilter === 'HOME' && groupKey !== 'HOME' && !groupKey.startsWith('HOME_')) return;
          
          let actualData = groupData;
          let sourceCommune = commune;
          let sourceProfile = profile;
          let sourceGroupKey = groupKey;
          
          if (groupData.fromProfile && groupData.sourceGroup) {
            sourceCommune = groupData.fromProfile.commune;
            sourceProfile = groupData.fromProfile.profile;
            sourceGroupKey = groupData.sourceGroup;
            if (currentProfileId && currentProfileId.commune === sourceCommune && currentProfileId.profile === sourceProfile) return;
            const refProfileData = allProfiles[sourceCommune]?.[sourceProfile];
            if (refProfileData && refProfileData[sourceGroupKey]) {actualData = refProfileData[sourceGroupKey];
            } else {return;}
          }
          
          const fieldValue = actualData[fieldName] || '';
          if (!fieldValue) return;
          const fieldValueProcessed = matchType === 'fuzzy' ? fieldValue.toLowerCase().trim() : fieldValue.toString().trim();
          
          let similarity = 0;
          if (matchType === 'fuzzy') {
            if (fieldValueProcessed === searchProcessed) {
              similarity = 100;
            } else if (fieldValueProcessed.includes(searchProcessed)) {
              similarity = 80;
            } else if (searchProcessed.includes(fieldValueProcessed)) {
              similarity = 70;
            } else {
              const searchWords = searchProcessed.split(/\s+/);
              const fieldWords = fieldValueProcessed.split(/\s+/);
              const matchCount = searchWords.filter(w => fieldWords.includes(w)).length;
              similarity = (matchCount / Math.max(searchWords.length, fieldWords.length)) * 60;
            }
          } else {
            if (fieldValueProcessed === searchProcessed) {
              similarity = 100;
            } else if (fieldValueProcessed.includes(searchProcessed)) {
              similarity = 80;
            } else if (searchProcessed.includes(fieldValueProcessed)) {
              similarity = 70;
            }
          }
          
          if (similarity >= 80) {
            const sourceKey = `${sourceCommune}|${sourceProfile}|${sourceGroupKey}`;
            if (!dataSourceMap.has(sourceKey)) {
              dataSourceMap.set(sourceKey, {commune: sourceCommune, profile: sourceProfile, groupKey: sourceGroupKey,
                data: actualData, similarity, matchField: fieldName,
                matchValue: fieldValue, usedInProfiles: []
              });
            }
            dataSourceMap.get(sourceKey).usedInProfiles.push(`${commune}/${profile}`);
          }
        });
      });
    });
    dataSourceMap.forEach(item => results.push(item));
    results.sort((a, b) => b.similarity - a.similarity);
    return results.slice(0, MAX_RESULTS);
  }

  function findSimilarByName(searchName) {return findSimilarByField(searchName, 'Name', 'MEN', 'fuzzy');}
  function findSimilarByGCN_so(searchGCN_so) {return findSimilarByField(searchGCN_so, 'GCN_so', 'LEGAL', 'exact');}
  function findSimilarByNamePG(searchNamePG) {return findSimilarByField(searchNamePG, 'NamePG', 'HOME', 'fuzzy');}
  function findSimilarByLandField(searchValue, fieldName) {return findSimilarByField(searchValue, fieldName, 'INFO', 'exact');}
  function findSimilarByLegalField(searchValue, fieldName) {return findSimilarByField(searchValue, fieldName, 'LEGAL', 'exact');}
  function findSimilarByContractField(searchValue, fieldName) {return findSimilarByField(searchValue, fieldName, 'CONTRACT', 'exact');}
  function showSuggestionIcon(inputElement, results) {
    removeSuggestionIcon(inputElement);
    if (results.length === 0) return;
    let wrapper = inputElement.parentElement;
    if (!wrapper.classList.contains('input-with-icon')) {
      wrapper = document.createElement('div');
      wrapper.className = 'input-with-icon';
      inputElement.parentNode.insertBefore(wrapper, inputElement);
      wrapper.appendChild(inputElement);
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
    const communeOptions = communes.map(commune => `<option value="${commune}">${commune}</option>`).join('');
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
    const overlay = document.getElementById('dataSuggestionModalOverlay');
    const closeBtn = document.getElementById('closeSuggestionModal');
    const cancelBtn = document.getElementById('cancelSuggestion');
    const communeFilter = document.getElementById('communeFilter');
    const suggestionList = document.getElementById('suggestionList');
    const filterCount = document.getElementById('filterCount');
    let filteredResults = results;
    const updateSuggestionList = () => {
      let filtered = results;
      const selectedCommune = communeFilter.value;
      if (selectedCommune !== '') {filtered = results.filter(result => result.commune === selectedCommune);}
      filteredResults = filtered;
      suggestionList.innerHTML = filteredResults.map((result, index) => renderSuggestionItem(result, index, matchField)).join('');
      filterCount.textContent = `(${filteredResults.length} kết quả)`;
      const selectButtons = suggestionList.querySelectorAll('.data-suggestion-select-btn');
      selectButtons.forEach((btn, index) => {
        btn.addEventListener('click', () => {
          selectSuggestion(inputElement, filteredResults[index]);
          closeModal();
        });
      });
      
      if (matchField === 'GCN_so' || matchField === 'S_vaoso' || matchField === 'TDS' || matchField === 'TBD' || matchField === 'S') {
        if (window.requestIdleCallback) {
          window.requestIdleCallback(() => {
            filteredResults.forEach((result, idx) => {loadBCNBNCNInfo(result, idx);});
          });
        } else {
          setTimeout(() => {
            filteredResults.forEach((result, idx) => {loadBCNBNCNInfo(result, idx);});
          }, 100);
        }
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
      displayFields = ['Name', 'GT', 'Date', 'CCCD', 'Noi_cap', 'Ngay_cap', 'Address'];
    } else if (matchField === 'GCN_so' || matchField === 'S_vaoso') {
      displayFields = ['GCN_so', 'S_vaoso', 'Noi_capG', 'Ngay_capG'];
    } else if (matchField === 'TDS' || matchField === 'TBD' || matchField === 'S') {
      displayFields = ['GCN_so', 'S_vaoso', 'TDS', 'TBD', 'S', 'MDSD_dat', 'THSD_dat'];
      additionalInfo = `<div class="suggestion-additional-info" id="bcn-bncn-${index}" style="display:none;"></div>`;
    } else if (matchField === 'NamePG') {
      displayFields = ['NamePG', 'GenderPG', 'Chuc_Vu', 'Noi_XN', 'Dia_Chi'];
    } else {
      displayFields = Object.keys(data).slice(0, 7);
    }
    
    const fieldsHTML = displayFields
      .filter(field => data[field])
      .map(field => {
        const label = getFieldLabel(field);
        const value = data[field];
        const isMatch = field === matchField;
        return `
          <div class="suggestion-field ${isMatch ? 'match-field' : ''}">
            <span class="suggestion-field-label">${label}:</span>
            <span class="suggestion-field-value">${value}</span>
          </div>
        `;
      })
      .join('');
    
    const sourceInfo = `${result.commune}/${result.profile}`;
    const usedInProfilesFiltered = [...new Set(result.usedInProfiles)].filter(profile => profile !== sourceInfo).sort();
    const profileList = usedInProfilesFiltered.join(', ');
    
    return `
      <div class="data-suggestion-item">
        <div class="data-suggestion-item-header">
          <span class="data-suggestion-match-badge">${Math.round(result.similarity)}% khớp</span>
          <span class="data-suggestion-source">
            <span class="data-suggestion-profile-badge">📁 Nguồn: ${sourceInfo}</span>
          </span>
        </div>
        ${profileList ? `<div class="data-suggestion-used-in">
          <span class="data-suggestion-used-label">🔗 Đã dùng trong:</span>
          <span class="data-suggestion-used-profiles">${profileList}</span>
        </div>` : ''}
        <div class="data-suggestion-item-fields">${fieldsHTML}</div>
        ${additionalInfo}
        <div class="data-suggestion-item-actions">
          <button class="btn btn-primary btn-sm data-suggestion-select-btn">✓ Chọn dữ liệu này</button>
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
            if (hasInfo && hasBCN && hasBNCN) {
              hasBCNBNCNFile = true;
              break;
            }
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
              const refProfileData = allProfiles[refCommune]?.[refProfile];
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
          const folderPath = `${templatesRoot}\\${template.path.replace(/\//g, '\\')}`;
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
    button.textContent = '👤 Xem BCN/BNCN';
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
            const profileLabel = isSourceProfile ? 
              'Thông tin từ hồ sơ nguồn:' : 
              `Đang dùng trong: ${latestProfile.commune}/${latestProfile.profile}`;
            
            let html = `<div style="font-size: 11px; color: #666; margin-bottom: 4px; font-style: italic;">${profileLabel}</div>`;
            html += '<div style="display: flex; flex-direction: column; gap: 4px;">';
            
            if (bcnBncnInfo.bcn) {
              html += `<div class="suggestion-field" style="display: flex; align-items: center;">
                <span class="suggestion-field-label" style="min-width: 80px; flex-shrink: 0;">👤 BCN:</span>
                <span class="suggestion-field-value">${bcnBncnInfo.bcn}</span>
              </div>`;
            }
            if (bcnBncnInfo.bncn) {
              html += `<div class="suggestion-field" style="display: flex; align-items: center;">
                <span class="suggestion-field-label" style="min-width: 80px; flex-shrink: 0;">👤 BNCN:</span>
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
      Name: 'Họ và tên',
      GT: 'Giới tính',
      Date: 'Ngày sinh',
      CCCD: 'Số CCCD',
      Noi_cap: 'Nơi cấp',
      Ngay_cap: 'Ngày cấp',
      Address: 'Địa chỉ',
      GCN_so: 'Quyền sử dụng',
      S_vaoso: 'Số vào sổ',
      Noi_capG: 'Nơi cấp giấy',
      Ngay_capG: 'Ngày cấp giấy',
      TDS: 'Thửa số',
      TBD: 'Tờ bản đồ',
      S: 'Diện tích',
      THSD_dat: 'Thời hạn sử dụng đất',
      MDSD_dat: 'Loại đất',
      AddressD: 'Địa chỉ thửa đất',
      NamePG: 'Họ và tên',
      GenderPG: 'Giới tính',
      Chuc_Vu: 'Chức vụ',
      Noi_XN: 'Nơi xác nhận',
      Dia_Chi: 'Địa chỉ',
      SLA: 'Dưới 100m²',
      SLB: 'Từ 100m²-300m²',
      SLC: 'Trên 300m²-500m²',
      CTDV: 'Chi trả dịch vụ',
      So_tienTT: 'Số tiền thỏa thuận',
      Money: 'Giá chuyển nhượng'
    };
    return labels[field] || field;
  }
  
  function selectSuggestion(inputElement, result) {
    const data = result.data;
    const currentPh = inputElement.getAttribute('data-ph') || inputElement.id;
    const match = currentPh.match(/^([A-Za-z_]+?)(\d*)$/);
    const suffix = match ? match[2] : '';
    const currentSubgroupId = getCurrentSubgroupId(inputElement);
    
    if (currentSubgroupId && window.stateManager) {
      window.stateManager.addReusedGroup(currentSubgroupId);
      window.stateManager.setReusedGroupSource(currentSubgroupId, {
        sourceFileName: `${result.commune}/${result.profile}`,
        sourceGroupKey: result.groupKey,
        sourceData: data
      });
    }
    
    if (window.DataFiller && window.DataFiller.fillFormWithMenData) {
      window.DataFiller.fillFormWithMenData(data, suffix);
      const groupType = result.matchField === 'NamePG' ? 'HOME' : 
                       result.matchField === 'GCN_so' ? 'thửa đất' : 'MEN';
      showSuccess(`Đã điền dữ liệu ${groupType} từ ${result.commune}/${result.profile} - ${result.groupKey}`);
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
    const debouncedSearch = debounce((value) => {
      if (isNameField) {
        const results = findSimilarByName(value);
        showSuggestionIcon(inputElement, results);
      } else if (isGCN_soField) {
        const results = findSimilarByLegalField(value, 'GCN_so');
        showSuggestionIcon(inputElement, results);
      } else if (isNamePGField) {
        const results = findSimilarByNamePG(value);
        showSuggestionIcon(inputElement, results);
      } else if (isS_vaosoField) {
        const results = findSimilarByLegalField(value, 'S_vaoso');
        showSuggestionIcon(inputElement, results);
      } else if (isTDSField) {
        const results = findSimilarByLandField(value, 'TDS');
        showSuggestionIcon(inputElement, results);
      } else if (isTBDField) {
        const results = findSimilarByLandField(value, 'TBD');
        showSuggestionIcon(inputElement, results);
      } else if (isSField) {
        const results = findSimilarByLandField(value, 'S');
        showSuggestionIcon(inputElement, results);
      }
    }, 1000);
    inputElement.addEventListener('input', (e) => {
      const value = e.target.value;
      if (value.trim().length >= 1) {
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
    window.dataSuggestion = {findSimilarByField, findSimilarByName, findSimilarByGCN_so, findSimilarByNamePG, findSimilarByLandField, findSimilarByLegalField, findSimilarByContractField,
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