(function() {
  function findSimilarByName(searchName) {
    if (!searchName || searchName.trim().length < 2) return [];
    const searchLower = searchName.toLowerCase().trim();
    const results = [];
    const allProfiles = window.profileManager?.getAllProfiles() || {};
    const currentProfileId = window.profileManager?.getSelectedProfileId();
    const dataSourceMap = new Map();
    
    // Duyệt qua cấu trúc 3-tier: commune -> profile -> data
    Object.keys(allProfiles).forEach(commune => {
      const communeData = allProfiles[commune];
      if (!communeData || typeof communeData !== 'object') return;
      
      Object.keys(communeData).forEach(profile => {
        // Bỏ qua profile hiện tại
        if (currentProfileId && currentProfileId.commune === commune && currentProfileId.profile === profile) return;
        
        const profileData = communeData[profile];
        if (!profileData || typeof profileData !== 'object') return;
        
        Object.keys(profileData).forEach(groupKey => {
          const groupData = profileData[groupKey];
          if (!groupData || typeof groupData !== 'object') return;
          if (!groupKey.startsWith('MEN')) return;
          
          let actualData = groupData;
          let sourceCommune = commune;
          let sourceProfile = profile;
          let sourceGroupKey = groupKey;
          
          if (groupData.fromProfile && groupData.sourceGroup) {
            sourceCommune = groupData.fromProfile.commune;
            sourceProfile = groupData.fromProfile.profile;
            sourceGroupKey = groupData.sourceGroup;
            
            // Bỏ qua nếu tham chiếu đến profile hiện tại
            if (currentProfileId && currentProfileId.commune === sourceCommune && currentProfileId.profile === sourceProfile) return;
            
            const refProfileData = allProfiles[sourceCommune]?.[sourceProfile];
            if (refProfileData && refProfileData[sourceGroupKey]) {
              actualData = refProfileData[sourceGroupKey];
            } else {return;}
          }
          
          const name = actualData.Name || '';
          if (!name) return;
          
          const nameLower = name.toLowerCase().trim();
          let similarity = 0;
          
          if (nameLower === searchLower) {
            similarity = 100;
          } else if (nameLower.includes(searchLower)) {
            similarity = 80;
          } else if (searchLower.includes(nameLower)) {
            similarity = 70;
          } else {
            const searchWords = searchLower.split(/\s+/);
            const nameWords = nameLower.split(/\s+/);
            const matchCount = searchWords.filter(w => nameWords.includes(w)).length;
            similarity = (matchCount / Math.max(searchWords.length, nameWords.length)) * 60;
          }
          
          if (similarity > 50) {
            const sourceKey = `${sourceCommune}|${sourceProfile}|${sourceGroupKey}`;
            if (!dataSourceMap.has(sourceKey)) {
              dataSourceMap.set(sourceKey, {
                commune: sourceCommune,
                profile: sourceProfile,
                groupKey: sourceGroupKey,
                data: actualData,
                similarity,
                matchField: 'Name',
                matchValue: name,
                usedInProfiles: []
              });
            }
            dataSourceMap.get(sourceKey).usedInProfiles.push(`${commune}/${profile}`);
          }
        });
      });
    });
    
    dataSourceMap.forEach(item => results.push(item));
    results.sort((a, b) => b.similarity - a.similarity);
    return results;
  }

  function findSimilarByQSH(searchQSH) {
    if (!searchQSH || searchQSH.trim().length < 1) return [];
    const searchTrim = searchQSH.trim();
    const results = [];
    const allProfiles = window.profileManager?.getAllProfiles() || {};
    const currentProfileId = window.profileManager?.getSelectedProfileId();
    const dataSourceMap = new Map();
    
    // Duyệt qua cấu trúc 3-tier: commune -> profile -> data
    Object.keys(allProfiles).forEach(commune => {
      const communeData = allProfiles[commune];
      if (!communeData || typeof communeData !== 'object') return;
      
      Object.keys(communeData).forEach(profile => {
        // Bỏ qua profile hiện tại
        if (currentProfileId && currentProfileId.commune === commune && currentProfileId.profile === profile) return;
        
        const profileData = communeData[profile];
        if (!profileData || typeof profileData !== 'object') return;
        
        Object.keys(profileData).forEach(groupKey => {
          const groupData = profileData[groupKey];
          if (!groupData || typeof groupData !== 'object') return;
          if (!groupKey.startsWith('INFO')) return;
          
          let actualData = groupData;
          let sourceCommune = commune;
          let sourceProfile = profile;
          let sourceGroupKey = groupKey;
          
          if (groupData.fromProfile && groupData.sourceGroup) {
            sourceCommune = groupData.fromProfile.commune;
            sourceProfile = groupData.fromProfile.profile;
            sourceGroupKey = groupData.sourceGroup;
            
            // Bỏ qua nếu tham chiếu đến profile hiện tại
            if (currentProfileId && currentProfileId.commune === sourceCommune && currentProfileId.profile === sourceProfile) return;
            
            const refProfileData = allProfiles[sourceCommune]?.[sourceProfile];
            if (refProfileData && refProfileData[sourceGroupKey]) {
              actualData = refProfileData[sourceGroupKey];
            } else {return;}
          }
          
          const qsh = actualData.QSH || '';
          if (!qsh) return;
          
          const qshTrim = qsh.trim();
          let similarity = 0;
          
          if (qshTrim === searchTrim) {
            similarity = 100;
          } else if (qshTrim.includes(searchTrim)) {
            similarity = 80;
          } else if (searchTrim.includes(qshTrim)) {
            similarity = 70;
          }
          
          if (similarity > 50) {
            const sourceKey = `${sourceCommune}|${sourceProfile}|${sourceGroupKey}`;
            if (!dataSourceMap.has(sourceKey)) {
              dataSourceMap.set(sourceKey, {
                commune: sourceCommune,
                profile: sourceProfile,
                groupKey: sourceGroupKey,
                data: actualData,
                similarity,
                matchField: 'QSH',
                matchValue: qsh,
                usedInProfiles: []
              });
            }
            dataSourceMap.get(sourceKey).usedInProfiles.push(`${commune}/${profile}`);
          }
        });
      });
    });
    
    dataSourceMap.forEach(item => results.push(item));
    results.sort((a, b) => b.similarity - a.similarity);
    return results;
  }

  function findSimilarByNamePG(searchNamePG) {
    if (!searchNamePG || searchNamePG.trim().length < 2) return [];
    const searchLower = searchNamePG.toLowerCase().trim();
    const results = [];
    const allProfiles = window.profileManager?.getAllProfiles() || {};
    const currentProfileId = window.profileManager?.getSelectedProfileId();
    const dataSourceMap = new Map();
    
    // Duyệt qua cấu trúc 3-tier: commune -> profile -> data
    Object.keys(allProfiles).forEach(commune => {
      const communeData = allProfiles[commune];
      if (!communeData || typeof communeData !== 'object') return;
      
      Object.keys(communeData).forEach(profile => {
        // Bỏ qua profile hiện tại
        if (currentProfileId && currentProfileId.commune === commune && currentProfileId.profile === profile) return;
        
        const profileData = communeData[profile];
        if (!profileData || typeof profileData !== 'object') return;
        
        Object.keys(profileData).forEach(groupKey => {
          const groupData = profileData[groupKey];
          if (!groupData || typeof groupData !== 'object') return;
          if (groupKey !== 'HOME' && !groupKey.startsWith('HOME_')) return;
          
          let actualData = groupData;
          let sourceCommune = commune;
          let sourceProfile = profile;
          let sourceGroupKey = groupKey;
          
          if (groupData.fromProfile && groupData.sourceGroup) {
            sourceCommune = groupData.fromProfile.commune;
            sourceProfile = groupData.fromProfile.profile;
            sourceGroupKey = groupData.sourceGroup;
            
            // Bỏ qua nếu tham chiếu đến profile hiện tại
            if (currentProfileId && currentProfileId.commune === sourceCommune && currentProfileId.profile === sourceProfile) return;
            
            const refProfileData = allProfiles[sourceCommune]?.[sourceProfile];
            if (refProfileData && refProfileData[sourceGroupKey]) {
              actualData = refProfileData[sourceGroupKey];
            } else {return;}
          }
          
          const namePG = actualData.NamePG || '';
          if (!namePG) return;
          
          const namePGLower = namePG.toLowerCase().trim();
          let similarity = 0;
          
          if (namePGLower === searchLower) {
            similarity = 100;
          } else if (namePGLower.includes(searchLower)) {
            similarity = 80;
          } else if (searchLower.includes(namePGLower)) {
            similarity = 70;
          } else {
            const searchWords = searchLower.split(/\s+/);
            const nameWords = namePGLower.split(/\s+/);
            const matchCount = searchWords.filter(w => nameWords.includes(w)).length;
            similarity = (matchCount / Math.max(searchWords.length, nameWords.length)) * 60;
          }
          
          if (similarity > 50) {
            const sourceKey = `${sourceCommune}|${sourceProfile}|${sourceGroupKey}`;
            if (!dataSourceMap.has(sourceKey)) {
              dataSourceMap.set(sourceKey, {
                commune: sourceCommune,
                profile: sourceProfile,
                groupKey: sourceGroupKey,
                data: actualData,
                similarity,
                matchField: 'NamePG',
                matchValue: namePG,
                usedInProfiles: []
              });
            }
            dataSourceMap.get(sourceKey).usedInProfiles.push(`${commune}/${profile}`);
          }
        });
      });
    });
    
    dataSourceMap.forEach(item => results.push(item));
    results.sort((a, b) => b.similarity - a.similarity);
    return results;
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
      if (existingIcon) {
        existingIcon.remove();
      }
    }
  }

  function showSuggestionModal(inputElement, results) {
    const fieldName = inputElement.getAttribute('data-ph') || inputElement.id;
    const matchField = results[0]?.matchField || 'Name';
    
    // Lấy danh sách các xã từ results
    const communes = [...new Set(results.map(r => r.commune))].sort();
    const communeOptions = communes.map(commune => 
      `<option value="${commune}">${commune}</option>`
    ).join('');
    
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
      if (selectedCommune !== '') {
        filtered = results.filter(result => result.commune === selectedCommune);
      }
      
      filteredResults = filtered;
      
      suggestionList.innerHTML = filteredResults.map((result, index) => 
        renderSuggestionItem(result, index, matchField)
      ).join('');
      
      filterCount.textContent = `(${filteredResults.length} kết quả)`;
    
      const selectButtons = suggestionList.querySelectorAll('.data-suggestion-select-btn');
      selectButtons.forEach((btn, index) => {
        btn.addEventListener('click', () => {
          selectSuggestion(inputElement, filteredResults[index]);
          closeModal();
        });
      });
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
    const displayFields = matchField === 'Name' 
      ? ['Name', 'GT', 'Date', 'CCCD', 'Noi_Cap', 'Ngay_Cap', 'Address']
      : matchField === 'QSH'
      ? ['QSH', 'TDS', 'TBD', 'S', 'Loai_Dat', 'AddressD']
      : ['NamePG', 'GenderPG', 'Chuc_Vu', 'Noi_XN', 'Dia_Chi'];
    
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
    
    const profileList = [...new Set(result.usedInProfiles)].sort().join(', ');
    const sourceInfo = `${result.commune}/${result.profile}`;
    
    return `
      <div class="data-suggestion-item">
        <div class="data-suggestion-item-header">
          <span class="data-suggestion-match-badge">${Math.round(result.similarity)}% khớp</span>
          <span class="data-suggestion-source">
            <span class="data-suggestion-profile-badge">📁 ${sourceInfo}</span>
          </span>
        </div>
        <div class="data-suggestion-item-fields">
          ${fieldsHTML}
        </div>
        <div class="data-suggestion-item-actions">
          <button class="btn btn-primary btn-sm data-suggestion-select-btn">
            ✓ Chọn dữ liệu này
          </button>
        </div>
      </div>
    `;
  }

  function getFieldLabel(field) {
    const labels = {
      Name: 'Họ và tên',
      GT: 'Giới tính',
      Date: 'Ngày sinh',
      CCCD: 'Số CCCD',
      Noi_Cap: 'Nơi cấp',
      Ngay_Cap: 'Ngày cấp',
      Address: 'Địa chỉ',
      QSH: 'Quyền sử dụng',
      TDS: 'Thửa số',
      TBD: 'Tờ bản đồ',
      S: 'Diện tích',
      Loai_Dat: 'Loại đất',
      AddressD: 'Địa chỉ thửa đất',
      NamePG: 'Họ và tên',
      GenderPG: 'Giới tính',
      Chuc_Vu: 'Chức vụ',
      Noi_XN: 'Nơi xác nhận'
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
                       result.matchField === 'QSH' ? 'thửa đất' : 'MEN';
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
    const isQSHField = /^QSH\d*$/.test(fieldName);
    const isNamePGField = /^NamePG\d*$/.test(fieldName);
    
    if (!isNameField && !isQSHField && !isNamePGField) return;
    inputElement.dataset.suggestionSetup = 'true';
    const debouncedSearch = debounce((value) => {
      if (isNameField) {
        const results = findSimilarByName(value);
        showSuggestionIcon(inputElement, results);
      } else if (isQSHField) {
        const results = findSimilarByQSH(value);
        showSuggestionIcon(inputElement, results);
      } else if (isNamePGField) {
        const results = findSimilarByNamePG(value);
        showSuggestionIcon(inputElement, results);
      }
    }, 1000);
    inputElement.addEventListener('input', (e) => {
      const value = e.target.value;
      if (value.trim().length >= 2) {
        debouncedSearch(value);
      } else {
        removeSuggestionIcon(inputElement);
      }
    });
  }

  function setupAllSuggestions() {
    document.querySelectorAll('input[data-ph^="Name"]').forEach(input => {setupSuggestion(input);});
    document.querySelectorAll('input[data-ph^="QSH"]').forEach(input => {setupSuggestion(input);});
    document.querySelectorAll('input[data-ph^="NamePG"]').forEach(input => {setupSuggestion(input);});
  }

  function startObservingDOM() {
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            if (node.tagName === 'INPUT') {
              const dataPh = node.getAttribute('data-ph');
              if (dataPh && (dataPh.startsWith('Name') || dataPh.startsWith('QSH') || dataPh.startsWith('NamePG'))) {
                setupSuggestion(node);
              }
            }
            if (node.querySelectorAll) {
              node.querySelectorAll('input[data-ph^="Name"], input[data-ph^="QSH"], input[data-ph^="NamePG"]').forEach(input => {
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

  if (typeof window !== 'undefined') {
    window.dataSuggestion = {findSimilarByName, findSimilarByQSH, findSimilarByNamePG, setupSuggestion, setupAllSuggestions, startObservingDOM, showSuggestionModal};
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startObservingDOM);
    } else {
      startObservingDOM();
    }
  }
})();