(function() {
  function findSimilarByName(searchName) {
    if (!searchName || searchName.trim().length < 2) return [];
    const searchLower = searchName.toLowerCase().trim();
    const results = [];
    const allProfiles = window.profileManager?.getAllProfiles() || {};
    const currentProfileId = window.profileManager?.getSelectedProfileId();
    
    // Map để group theo data gốc: key = "profileId|groupKey", value = array of profiles using it
    const dataSourceMap = new Map();
    
    Object.keys(allProfiles).forEach(profileId => {
      if (profileId === currentProfileId) return;
      const profileData = allProfiles[profileId];
      if (!profileData || typeof profileData !== 'object') return;
      
      Object.keys(profileData).forEach(groupKey => {
        const groupData = profileData[groupKey];
        if (!groupData || typeof groupData !== 'object') return;
        if (!groupKey.startsWith('MEN')) return;
        
        // Xác định data gốc
        let actualData = groupData;
        let sourceProfileId = profileId;
        let sourceGroupKey = groupKey;
        
        if (groupData.fromProfile && groupData.sourceGroup) {
          // Đây là reference
          sourceProfileId = groupData.fromProfile;
          sourceGroupKey = groupData.sourceGroup;
          
          if (sourceProfileId === currentProfileId) return;
          
          const refProfileData = allProfiles[sourceProfileId];
          if (refProfileData && refProfileData[sourceGroupKey]) {
            actualData = refProfileData[sourceGroupKey];
          } else {
            return;
          }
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
          const sourceKey = `${sourceProfileId}|${sourceGroupKey}`;
          if (!dataSourceMap.has(sourceKey)) {
            dataSourceMap.set(sourceKey, {
              profileId: sourceProfileId,
              groupKey: sourceGroupKey,
              data: actualData,
              similarity,
              matchField: 'Name',
              matchValue: name,
              usedInProfiles: []
            });
          }
          // Thêm profile đang dùng data này
          dataSourceMap.get(sourceKey).usedInProfiles.push(profileId);
        }
      });
    });
    
    // Convert map to array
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
    
    // Map để group theo data gốc
    const dataSourceMap = new Map();
    
    Object.keys(allProfiles).forEach(profileId => {
      if (profileId === currentProfileId) return;
      const profileData = allProfiles[profileId];
      if (!profileData || typeof profileData !== 'object') return;
      Object.keys(profileData).forEach(groupKey => {
        const groupData = profileData[groupKey];
        if (!groupData || typeof groupData !== 'object') return;
        if (!groupKey.startsWith('INFO')) return;
        
        // Xác định data gốc
        let actualData = groupData;
        let sourceProfileId = profileId;
        let sourceGroupKey = groupKey;
        
        if (groupData.fromProfile && groupData.sourceGroup) {
          sourceProfileId = groupData.fromProfile;
          sourceGroupKey = groupData.sourceGroup;
          
          if (sourceProfileId === currentProfileId) return;
          
          const refProfileData = allProfiles[sourceProfileId];
          if (refProfileData && refProfileData[sourceGroupKey]) {
            actualData = refProfileData[sourceGroupKey];
          } else {
            return;
          }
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
          const sourceKey = `${sourceProfileId}|${sourceGroupKey}`;
          if (!dataSourceMap.has(sourceKey)) {
            dataSourceMap.set(sourceKey, {
              profileId: sourceProfileId,
              groupKey: sourceGroupKey,
              data: actualData,
              similarity,
              matchField: 'QSH',
              matchValue: qsh,
              usedInProfiles: []
            });
          }
          dataSourceMap.get(sourceKey).usedInProfiles.push(profileId);
        }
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
    icon.addEventListener('click', (e) => {
      e.stopPropagation();
      showSuggestionModal(inputElement, results);
    });
    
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
    const modalHTML = `
      <div class="data-suggestion-modal-overlay" id="dataSuggestionModalOverlay">
        <div class="data-suggestion-modal">
          <div class="data-suggestion-modal-header">
            <h3>💡 Dữ liệu tương tự</h3>
            <button class="data-suggestion-modal-close" id="closeSuggestionModal">&times;</button>
          </div>
          <div class="data-suggestion-modal-body">
            <p class="suggestion-hint">Tìm thấy ${results.length} dữ liệu tương tự. Chọn dữ liệu để điền vào form:</p>
            <div class="suggestion-list">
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
    const closeModal = () => {
      modalContainer.remove();
    };
    closeBtn.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
    const selectButtons = modalContainer.querySelectorAll('.suggestion-select-btn');
    selectButtons.forEach((btn, index) => {
      btn.addEventListener('click', () => {
        selectSuggestion(inputElement, results[index]);
        closeModal();
      });
    });
  }
  
  function renderSuggestionItem(result, index, matchField) {
    const data = result.data;
    const displayFields = matchField === 'Name' 
      ? ['Name', 'Gender', 'Date', 'CCCD', 'Noi_Cap', 'Ngay_Cap', 'Address']
      : ['QSH', 'TDS', 'TBD', 'S', 'Loai_Dat', 'AddressD'];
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
    // Tạo danh sách profiles sử dụng data này
    const profileList = [...new Set(result.usedInProfiles)].sort((a, b) => a - b).join(', ');
    
    return `
      <div class="suggestion-item">
        <div class="suggestion-item-header">
          <span class="suggestion-match-badge">${Math.round(result.similarity)}% khớp</span>
          <span class="suggestion-source">
            <span class="suggestion-profile-badge">📁 Bộ ${profileList}</span>
          </span>
        </div>
        <div class="suggestion-item-fields">
          ${fieldsHTML}
        </div>
        <div class="suggestion-item-actions">
          <button class="btn btn-primary btn-sm suggestion-select-btn">
            ✓ Chọn dữ liệu này
          </button>
        </div>
      </div>
    `;
  }

  function getFieldLabel(field) {
    const labels = {
      Name: 'Họ và tên',
      Gender: 'Giới tính',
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
      AddressD: 'Địa chỉ thửa đất'
    };
    return labels[field] || field;
  }
  
  function selectSuggestion(inputElement, result) {
    const data = result.data;
    const currentPh = inputElement.getAttribute('data-ph') || inputElement.id;
    const match = currentPh.match(/^([A-Za-z_]+?)(\d*)$/);
    const suffix = match ? match[2] : '';
    
    // Lưu thông tin nguồn gốc của dữ liệu suggestion
    const currentSubgroupId = getCurrentSubgroupId(inputElement);
    if (currentSubgroupId && window.stateManager) {
      window.stateManager.addReusedGroup(currentSubgroupId);
      
      // result.profileId và result.groupKey đã là thông tin gốc
      window.stateManager.setReusedGroupSource(currentSubgroupId, {
        sourceFileName: result.profileId,
        sourceGroupKey: result.groupKey,
        sourceData: data
      });
    }
    
    if (window.DataFiller && window.DataFiller.fillFormWithMenData) {
      window.DataFiller.fillFormWithMenData(data, suffix);
      showSuccess('Đã điền dữ liệu từ ' + result.groupKey);
    }
  }
  
  function getCurrentSubgroupId(inputElement) {
    const subgroupDiv = inputElement.closest('.form-subgroup');
    if (subgroupDiv) {
      return subgroupDiv.getAttribute('data-subgroup-id');
    }
    return null;
  }
  
  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }
  
  function setupSuggestion(inputElement) {
    if (inputElement.dataset.suggestionSetup === 'true') {
      return;
    }
    
    const fieldName = inputElement.getAttribute('data-ph') || inputElement.id;
    const isNameField = /^Name\d*$/.test(fieldName);
    const isQSHField = /^QSH\d*$/.test(fieldName);
    
    if (!isNameField && !isQSHField) return;
    inputElement.dataset.suggestionSetup = 'true';
    const debouncedSearch = debounce((value) => {
      if (isNameField) {
        const results = findSimilarByName(value);
        showSuggestionIcon(inputElement, results);
      } else if (isQSHField) {
        const results = findSimilarByQSH(value);
        showSuggestionIcon(inputElement, results);
      }
    }, 1000); // Tăng từ 500ms lên 1000ms để icon hiển thị lâu hơn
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
    document.querySelectorAll('input[data-ph^="Name"]').forEach(input => {
      setupSuggestion(input);
    });
    document.querySelectorAll('input[data-ph^="QSH"]').forEach(input => {
      setupSuggestion(input);
    });
  }
  
  function startObservingDOM() {
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            if (node.tagName === 'INPUT') {
              const dataPh = node.getAttribute('data-ph');
              if (dataPh && (dataPh.startsWith('Name') || dataPh.startsWith('QSH'))) {
                setupSuggestion(node);
              }
            }
            if (node.querySelectorAll) {
              node.querySelectorAll('input[data-ph^="Name"], input[data-ph^="QSH"]').forEach(input => {
                setupSuggestion(input);
              });
            }
          }
        });
      });
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    return observer;
  }
  if (typeof window !== 'undefined') {
    window.dataSuggestion = {
      findSimilarByName,
      findSimilarByQSH,
      setupSuggestion,
      setupAllSuggestions,
      startObservingDOM,
      showSuggestionModal
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startObservingDOM);
    } else {
      startObservingDOM();
    }
  }
})();
