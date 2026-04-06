(function () {
  const BaseModal = window.BaseModal;
  if (!BaseModal) {return;}

  class ProfileManagerUI extends BaseModal {
    constructor() {
      super({
        modalId: "profileManagerModal",
        modalClass: "profile-manager-modal",
        title: "📁 Quản lý Hồ sơ",
      });
      this.profiles = {};
      this.selectedProfileId = null;
      this.searchQuery = "";
      this.selectedYear = "";
      this.communePages = {};
      this.expandedCommunes = new Set();
      this.showAll = false;
      this.itemsPerPage = 20;
    }

    async onInit() {
      this.loadProfiles();
      this.renderProfileList();
    }

    onCleanup() {
      this.profiles = {};
      this.selectedProfileId = null;
      this.searchQuery = "";
      this.communePages = {};
      this.expandedCommunes = new Set();
      this.showAll = false;
    }

    loadProfiles() {
      this.profiles = window.profileManager.getAllProfiles();
      this.selectedProfileId = window.profileManager.getSelectedProfileId();
      this.populateYearFilter();
    }

    populateYearFilter() {
      const yearFilter = this.querySelector("#yearFilterSelect");
      if (!yearFilter) return;

      const metadata = window.profileManager.getProfileMetadata();
      const years = new Set();

      Object.values(metadata).forEach(communeData => {
        Object.values(communeData).forEach(profileData => {
          if (profileData.createdAt) {
            const year = new Date(profileData.createdAt).getFullYear();
            years.add(year);
          }
        });
      });

      const sortedYears = Array.from(years).sort((a, b) => b - a);
      let options = '<option value="">📅 Năm</option>';
      sortedYears.forEach(year => {
        const selected = this.selectedYear == year ? 'selected' : '';
        options += `<option value="${year}" ${selected}>${year}</option>`;
      });

      yearFilter.innerHTML = options;
    }

    getModalBodyHTML() {
      return `
        <div class="profile-manager-content">
          <div class="profile-manager-header">
            <button id="createProfileBtn" class="btn btn-primary">
              ➕
            </button>
            <div class="profile-search-box">
              <input type="text" id="profileSearchInput" placeholder="🔍 Tìm kiếm hồ sơ..." />
            </div>
            <div class="profile-filter-box">
              <select id="yearFilterSelect">
                <option value="">📅 Tất cả năm</option>
              </select>
            </div>
            <button id="toggleShowAllBtn" class="btn btn-secondary">
              📋 Tất cả
            </button>
          </div>
          <div id="profileListContainer" class="profile-list-container">
            <!-- Danh sách hồ sơ sẽ được hiển thị tại đây -->
          </div>
        </div>
      `;
    }

    setupCustomEventListeners() {
      const createBtn = this.querySelector("#createProfileBtn");
      if (createBtn) {
        this.addEventListener(createBtn, "click", () => this.handleCreateProfile());
      }

      const toggleBtn = this.querySelector("#toggleShowAllBtn");
      if (toggleBtn) {
        this.addEventListener(toggleBtn, "click", () => this.handleToggleShowAll());
      }

      const searchInput = this.querySelector("#profileSearchInput");
      if (searchInput) {
        this.addEventListener(searchInput, "input", (e) => {
          this.handleSearch(e.target.value);
          this.communePages = {};
        });
      }

      const yearFilter = this.querySelector("#yearFilterSelect");
      if (yearFilter) {
        this.addEventListener(yearFilter, "change", (e) => {
          this.handleYearFilter(e.target.value);
          this.communePages = {};
        });
      }

      const profileContainer = this.querySelector("#profileListContainer");
      if (profileContainer) {
        this.addDelegatedListener(profileContainer, ".profile-select-btn", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            const profileName = this.getAttribute("data-profile-name");
            if (commune && profileName) {
              window.profileManagerUI.handleSelectProfile(commune, profileName);
            }
          }
        );

        this.addDelegatedListener(profileContainer, ".profile-delete-btn", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            const profileName = this.getAttribute("data-profile-name");
            if (commune && profileName) {
              window.profileManagerUI.handleDeleteProfile(commune, profileName);
            }
          }
        );

        this.addDelegatedListener(profileContainer, ".profile-export-btn", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            const profileName = this.getAttribute("data-profile-name");
            if (commune && profileName) {
              window.profileManagerUI.handleExportProfile(commune, profileName);
            }
          }
        );
        
        this.addDelegatedListener(profileContainer, ".profile-move-btn", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            const profileName = this.getAttribute("data-profile-name");
            if (commune && profileName) {
              window.profileManagerUI.handleMoveProfile(commune, profileName);
            }
          }
        );
        
        this.addDelegatedListener(profileContainer, ".profile-item-name", "dblclick",
          function () {
            const commune = this.getAttribute("data-commune");
            const profileName = this.getAttribute("data-profile-name");
            if (commune && profileName) {
              window.profileManagerUI.handleRenameProfile(commune, profileName, this);
            }
          }
        );

        this.addDelegatedListener(profileContainer, ".commune-toggle", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            if (commune) {
              window.profileManagerUI.handleCommuneToggle(commune);
            }
          }
        );

        this.addDelegatedListener(profileContainer, ".commune-pagination-btn", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            const page = parseInt(this.getAttribute("data-page"));
            if (commune && page) {
              window.profileManagerUI.communePages[commune] = page;
              window.profileManagerUI.renderProfileList();
            }
          }
        );
      }
    }

    renderProfileList() {
      const container = document.getElementById("profileListContainer");
      if (!container) return;
      
      const metadata = window.profileManager.getProfileMetadata();
      const allProfilesList = window.profileHelper?.getAllProfilesList?.() || [];

      if (allProfilesList.length === 0) {
        container.innerHTML = `
          <div class="profile-empty-state">
            <div class="profile-empty-state-icon">📁</div>
            <p>Chưa có hồ sơ nào</p>
            <p class="profile-empty-hint">Nhấn "Tạo hồ sơ mới" để bắt đầu</p>
          </div>
        `;
        return;
      }

      let filteredProfiles = allProfilesList;
      if (this.searchQuery) {
        const searchLower = this.searchQuery.toLowerCase();
        const searchTerms = searchLower.split(/\s+/).filter(term => term.length > 0);
        
        filteredProfiles = filteredProfiles.filter(profile => {
          const communeLower = profile.commune.toLowerCase();
          const profileLower = profile.profile.toLowerCase();
          const displayLower = profile.displayName.toLowerCase();
          const profileNormalized = profileLower.replace(/[-\/]/g, ' ');
          
          return searchTerms.every(term => 
            communeLower.includes(term) ||
            profileLower.includes(term) ||
            displayLower.includes(term) ||
            profileNormalized.includes(term)
          );
        });
      }

      if (this.selectedYear) {
        filteredProfiles = filteredProfiles.filter(profile => {
          const profileMeta = metadata[profile.commune]?.[profile.profile];
          if (profileMeta && profileMeta.createdAt) {
            const createdYear = new Date(profileMeta.createdAt).getFullYear();
            return createdYear == this.selectedYear;
          }
          return false;
        });
      }

      filteredProfiles.sort((a, b) => {
        const timeA = metadata[a.commune]?.[a.profile]?.lastUsed || 0;
        const timeB = metadata[b.commune]?.[b.profile]?.lastUsed || 0;
        return timeB - timeA;
      });

      if (filteredProfiles.length === 0) {
        container.innerHTML = `
          <div class="profile-empty-state">
            <div class="profile-empty-state-icon">🔍</div>
            <p>Không tìm thấy hồ sơ nào</p>
          </div>
        `;
        return;
      }

      const displayProfiles = this.showAll ? filteredProfiles : filteredProfiles.slice(0, 10);
      const hiddenCount = filteredProfiles.length - displayProfiles.length;

      const groupedByCommune = {};
      displayProfiles.forEach(profile => {
        if (!groupedByCommune[profile.commune]) {
          groupedByCommune[profile.commune] = [];
        }
        groupedByCommune[profile.commune].push(profile);
      });

      const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
      
      let html = '';
      Object.keys(groupedByCommune).forEach(commune => {
        const allCommuneProfiles = groupedByCommune[commune];
        const totalProfiles = allCommuneProfiles.length;
        
        let communeProfiles = allCommuneProfiles;
        let paginationHtml = '';
        
        if (this.showAll && totalProfiles > this.itemsPerPage) {
          const totalPages = Math.ceil(totalProfiles / this.itemsPerPage);
          
          if (!this.communePages[commune]) {
            this.communePages[commune] = 1;
          }
          
          const currentPage = this.communePages[commune];
          if (currentPage > totalPages && totalPages > 0) {
            this.communePages[commune] = totalPages;
          }
          
          const startIndex = (this.communePages[commune] - 1) * this.itemsPerPage;
          const endIndex = startIndex + this.itemsPerPage;
          communeProfiles = allCommuneProfiles.slice(startIndex, endIndex);
          
          paginationHtml = this.renderCommunePagination(commune, totalProfiles, totalPages, this.communePages[commune]);
        }
        
        const isExpanded = this.expandedCommunes.has(commune);
        const expandClass = isExpanded ? 'expanded' : 'collapsed';
        const toggleIcon = isExpanded ? '▼' : '▶';
        
        html += `
          <div class="commune-group">
            <div class="commune-header commune-toggle" data-commune="${commune}">
              <div class="commune-header-left">
                <span class="commune-toggle-icon">${toggleIcon}</span>
                <h4>🏘️ ${commune}</h4>
              </div>
              <div class="commune-actions">
                <span class="commune-count">${communeProfiles.length} hồ sơ</span>
              </div>
            </div>
            <div class="commune-profiles ${expandClass}" data-commune-profiles="${commune}">
        `;
        
        communeProfiles.forEach(profile => {
          const isSelected = currentProfile && 
                           currentProfile.commune === profile.commune && 
                           currentProfile.profile === profile.profile;
          const profileMeta = metadata[profile.commune]?.[profile.profile];
          const lastUsed = profileMeta?.lastUsed;
          const createdAt = profileMeta?.createdAt;
          
          const lastUsedText = lastUsed ? this.formatLastUsed(lastUsed) : 'Chưa sử dụng';
          const createdText = createdAt ? this.formatCreatedDate(createdAt) : '';

          html += `
            <div class="profile-item-card ${isSelected ? "selected" : ""}">
              <div class="profile-item-header">
                <div class="profile-item-icon">📋</div>
                <div class="profile-item-info">
                  <div class="profile-item-name" data-commune="${profile.commune}" data-profile-name="${profile.profile}">${profile.profile}</div>
                  <div class="profile-item-desc">${lastUsedText}</div>
                  ${createdText ? `<div class="profile-item-created">${createdText}</div>` : ''}
                </div>
              </div>
              <div class="profile-item-actions">
                ${
                  isSelected
                    ? '<span class="profile-item-badge">Đã chọn</span>'
                    : `<button class="profile-item-btn profile-select-btn" 
                         data-commune="${profile.commune}" 
                         data-profile-name="${profile.profile}" 
                         title="Chọn hồ sơ">
                        ✓ Chọn
                      </button>`
                }
                <button class="profile-item-btn profile-move-btn" 
                         data-commune="${profile.commune}" 
                         data-profile-name="${profile.profile}" 
                         title="Đổi xã">
                  Xã
                </button>
                <button class="profile-item-btn profile-export-btn" 
                         data-commune="${profile.commune}" 
                         data-profile-name="${profile.profile}" 
                         title="Xuất hồ sơ">
                  📤
                </button>
                <button class="profile-item-btn profile-delete-btn" 
                         data-commune="${profile.commune}" 
                         data-profile-name="${profile.profile}" 
                         title="Xóa hồ sơ" ${isSelected ? "disabled" : ""}>
                  🗑️
                </button>
              </div>
            </div>
          `;
        });
        
        html += paginationHtml;
        
        html += `
            </div>
          </div>
        `;
      });
      
      if (hiddenCount > 0 && !this.showAll) {
        html += `
          <div class="profile-list-footer">
            <p class="profile-hidden-count">Còn ${hiddenCount} hồ sơ khác. Nhấn "Hiển thị tất cả" để xem.</p>
          </div>
        `;
      }
      
      container.innerHTML = html;
      
      const toggleBtn = this.querySelector("#toggleShowAllBtn");
      if (toggleBtn) {
        if (this.showAll) {
          toggleBtn.textContent = "📋 Hiển thị 10 gần nhất";
        } else {
          toggleBtn.textContent = "📋 Hiển thị tất cả";
        }
      }
    }

    renderCommunePagination(commune, totalProfiles, totalPages, currentPage) {
      const maxVisiblePages = 5;
      
      let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
      let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
      
      if (endPage - startPage < maxVisiblePages - 1) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
      }
      
      const startIndex = (currentPage - 1) * this.itemsPerPage + 1;
      const endIndex = Math.min(currentPage * this.itemsPerPage, totalProfiles);
      
      let paginationHTML = `
        <div class="commune-pagination">
          <div class="commune-pagination-info">
            Hiển thị ${startIndex}-${endIndex} / ${totalProfiles} hồ sơ
          </div>
          <div class="commune-pagination-buttons">
      `;
      
      if (currentPage > 1) {
        paginationHTML += `
          <button class="commune-pagination-btn" data-commune="${commune}" data-page="1" title="Trang đầu">«</button>
          <button class="commune-pagination-btn" data-commune="${commune}" data-page="${currentPage - 1}" title="Trang trước">‹</button>
        `;
      }
      
      for (let i = startPage; i <= endPage; i++) {
        const activeClass = i === currentPage ? 'active' : '';
        paginationHTML += `
          <button class="commune-pagination-btn ${activeClass}" data-commune="${commune}" data-page="${i}">${i}</button>
        `;
      }
      
      if (currentPage < totalPages) {
        paginationHTML += `
          <button class="commune-pagination-btn" data-commune="${commune}" data-page="${currentPage + 1}" title="Trang sau">›</button>
          <button class="commune-pagination-btn" data-commune="${commune}" data-page="${totalPages}" title="Trang cuối">»</button>
        `;
      }
      
      paginationHTML += `
          </div>
        </div>
      `;
      
      return paginationHTML;
    }

    formatLastUsed(timestamp) {
      const now = Date.now();
      const diff = now - timestamp;
      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(diff / 3600000);
      const days = Math.floor(diff / 86400000);
      if (minutes < 1) return 'Vừa xong';
      if (minutes < 60) return `${minutes} phút trước`;
      if (hours < 24) return `${hours} giờ trước`;
      if (days < 7) return `${days} ngày trước`;
      const date = new Date(timestamp);
      return date.toLocaleDateString('vi-VN');
    }

    formatCreatedDate(timestamp) {
      if (!timestamp) return '';
      const date = new Date(timestamp);
      return `Tạo: ${date.toLocaleDateString('vi-VN')}`;
    }

    handleSearch(query) {
      this.searchQuery = query.trim();
      this.renderProfileList();
    }

    handleYearFilter(year) {
      this.selectedYear = year;
      this.renderProfileList();
    }

    handleToggleShowAll() {
      this.showAll = !this.showAll;
      this.renderProfileList();
    }
    handleCommuneToggle(commune) {
      const communeProfiles = document.querySelector(`[data-commune-profiles="${commune}"]`);
      const toggleIcon = document.querySelector(`[data-commune="${commune}"] .commune-toggle-icon`);

      if (communeProfiles && toggleIcon) {
        const isCollapsed = communeProfiles.classList.contains('collapsed');

        if (isCollapsed) {
          communeProfiles.classList.remove('collapsed');
          communeProfiles.classList.add('expanded');
          toggleIcon.textContent = '▼';
          this.expandedCommunes.add(commune);
        } else {
          communeProfiles.classList.remove('expanded');
          communeProfiles.classList.add('collapsed');
          toggleIcon.textContent = '▶';
          this.expandedCommunes.delete(commune);
        }
      }
    }

    handleCreateProfile() {this.showCreateProfileModal();}

    showCreateProfileModal() {
      const mainModal = document.getElementById('profileManagerModal');
      if (mainModal) { mainModal.style.display = 'none';}

      const existingModal = document.getElementById('createProfileModalOverlay');
      if (existingModal) {existingModal.remove();}

      const existingCommunes = window.profileManager?.getAllCommunes?.() || [];
      const predefinedCommunes = window.profileHelper?.getPredefinedCommunes?.() || [];
      const allCommunes = [...new Set([...predefinedCommunes, ...existingCommunes])];
      const modalHTML = `
        <div class="create-profile-modal-overlay" id="createProfileModalOverlay">
          <div class="create-profile-modal">
            <div class="create-profile-modal-header">
              <h3>➕ Tạo hồ sơ mới</h3>
              <button class="create-profile-modal-close" id="closeCreateProfileModal">&times;</button>
            </div>
            <div class="create-profile-modal-body">
              <div class="form-group">
                <label for="communeSelect">
                  Chọn xã: <span class="required">*</span>
                </label>
                <select id="communeSelect" class="form-control">
                  <option value="">-- Chọn xã --</option>
                  ${allCommunes.map(commune => `<option value="${commune}">${commune}</option>`).join('')}
                  <option value="__NEW__">➕ Thêm xã mới...</option>
                </select>
                <input type="text" id="newCommuneInput" class="form-control" 
                       placeholder="Nhập tên xã mới" 
                       maxlength="50"/>
              </div>
              
              <div class="form-group">
                <label for="profileNameInput">Tên hồ sơ:</label>
                <input type="text" id="profileNameInput" class="form-control" 
                       placeholder="Nhập tên hồ sơ (để trống sẽ tự động đặt tên)" 
                       maxlength="100"/>
                <small>Để trống sẽ tự động đặt tên "Hồ sơ X"</small>
              </div>
              
              <div id="profilePreview" class="profile-preview">
                <strong>Xem trước:</strong> <span id="previewText"></span>
              </div>
            </div>
            <div class="create-profile-modal-footer">
              <button class="btn btn-secondary" id="cancelCreateProfile">Hủy</button>
              <button class="btn btn-primary" id="confirmCreateProfile" disabled>Tạo hồ sơ</button>
            </div>
          </div>
        </div>
      `;

      document.body.insertAdjacentHTML('beforeend', modalHTML);
      
      const overlay = document.getElementById('createProfileModalOverlay');
      const communeSelect = document.getElementById('communeSelect');
      const newCommuneInput = document.getElementById('newCommuneInput');
      const profileNameInput = document.getElementById('profileNameInput');
      const previewDiv = document.getElementById('profilePreview');
      const previewText = document.getElementById('previewText');
      const closeBtn = document.getElementById('closeCreateProfileModal');
      const cancelBtn = document.getElementById('cancelCreateProfile');
      const confirmBtn = document.getElementById('confirmCreateProfile');
      const updatePreview = () => {
        let selectedCommune = communeSelect.value;
        
        if (selectedCommune === '__NEW__') {selectedCommune = newCommuneInput.value.trim();}
        
        let profileName = profileNameInput.value.trim();
        
        if (selectedCommune && selectedCommune !== '__NEW__') {
          if (!profileName) {
            if (communeSelect.value === '__NEW__') {
              profileName = 'Hồ sơ 1';
            } else {
              profileName = window.profileHelper?.getNextProfileNameForCommune?.(selectedCommune) || 'Hồ sơ 1';
            }
          }
          
          previewText.textContent = `${selectedCommune} - ${profileName}`;
          previewDiv.style.display = 'block';
          confirmBtn.disabled = false;
        } else {
          previewDiv.style.display = 'none';
          confirmBtn.disabled = true;
        }
      };

      const handleCommuneChange = () => {
        const selectedValue = communeSelect.value;
        
        if (selectedValue === '__NEW__') {
          newCommuneInput.style.display = 'block';
          setTimeout(() => newCommuneInput.focus(), 100);
        } else {
          newCommuneInput.style.display = 'none';
          newCommuneInput.value = '';
        }
        updatePreview();
      };

      const closeModal = () => {
        overlay.remove();
        if (mainModal) {
          mainModal.style.display = 'block';
        }
      };

      const createProfile = () => {
        let selectedCommune = communeSelect.value;
        
        if (selectedCommune === '__NEW__') {
          selectedCommune = newCommuneInput.value.trim();
          
          if (!selectedCommune) {
            alert('Vui lòng nhập tên xã mới');
            newCommuneInput.focus();
            return;
          }
          
          const existingCommunes = window.profileManager?.getAllCommunes?.() || [];
          if (existingCommunes.includes(selectedCommune)) {
            alert('Xã này đã tồn tại');
            newCommuneInput.focus();
            return;
          }
        }
        
        if (!selectedCommune) {
          alert('Vui lòng chọn hoặc nhập tên xã');
          return;
        }

        let profileName = profileNameInput.value.trim();

        try {
          const result = window.profileManager?.createProfile?.(selectedCommune, profileName || null);
          
          if (result) {
            closeModal();
            this.loadProfiles();
            this.renderProfileList();
            updateProfileIndicator();
            this.refreshSystemAfterProfileChange();
            
            if (window.notificationManager) {
              window.notificationManager.show(`Đã tạo hồ sơ: ${result.commune} - ${result.profile}`, 'success');
            } else {
              alert(`Đã tạo hồ sơ: ${result.commune} - ${result.profile}`);
            }
          }
        } catch (error) {
          alert(`Lỗi tạo hồ sơ: ${error.message}`);
        }
      };

      communeSelect.addEventListener('change', handleCommuneChange);
      newCommuneInput.addEventListener('input', updatePreview);
      profileNameInput.addEventListener('input', updatePreview);
      closeBtn.addEventListener('click', closeModal);
      cancelBtn.addEventListener('click', closeModal);
      confirmBtn.addEventListener('click', createProfile);
      
      profileNameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !confirmBtn.disabled) {createProfile();}
      });
      
      newCommuneInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !confirmBtn.disabled) {createProfile();}
      });
      
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {closeModal();}
      });
      setTimeout(() => communeSelect.focus(), 200);
    }

    handleSelectProfile(commune, profileName) {
      try {
        const success = window.profileManager.selectProfile(commune, profileName);
        if (success) {
          this.loadProfiles();
          this.renderProfileList();
          updateProfileIndicator();
          this.refreshSystemAfterProfileChange();
          showSuccess(`Đã chọn hồ sơ: ${commune} - ${profileName}`);
        } else {
          showError("Không thể chọn hồ sơ này");
        }
      } catch (error) {
        showError(`Lỗi khi chọn hồ sơ: ${error.message}`);
      }
    }

    refreshSystemAfterProfileChange() {
      try {
        if (window.personDataService && window.personDataService.loadPeople) {
          window.personDataService.loadPeople().then(() => {
            if (window.personManager && window.personManager.isOpen) {
              window.personManager.renderPersonList();
            }
          });
        }

        if (window.mainAppInstance) {
          window.mainAppInstance.renderTemplates();
          
          if (window.mainAppInstance.selectedFile) {
            const selectedFile = window.mainAppInstance.selectedFile;
            const selectedFolder = window.mainAppInstance.selectedFolder;
            
            if (selectedFile && selectedFolder) {
              window.mainAppInstance.loadFormForFile(selectedFile).catch(() => {
                showError('Lỗi khi reload form');
              });
            }
          }
        }
        
        const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
        window.dispatchEvent(new CustomEvent('profile-changed', {
          detail: { 
            commune: currentProfile?.commune,
            profile: currentProfile?.profile
          }
        }));
      } catch (error) {
        showError('Lỗi khi refresh hệ thống');
      }
    }

    async handleDeleteCommune(commune) {
      const communeProfiles = window.profileManager?.getCommuneProfiles?.(commune) || {};
      const profileCount = Object.keys(communeProfiles).length;
      
      const confirmed = await new Promise((resolve) => {
        showConfirm(
          `Bạn có chắc muốn xóa xã "${commune}"?\n\nSẽ xóa ${profileCount} hồ sơ trong xã này. Tất cả dữ liệu sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
          () => resolve(true),
          () => resolve(false)
        );
      });

      if (!confirmed) return;

      try {
        const profileNames = Object.keys(communeProfiles);
        for (const profileName of profileNames) {
          window.profileManager.deleteProfile(commune, profileName);
        }
        
        this.loadProfiles();
        this.renderProfileList();
        updateProfileIndicator();
        showSuccess(`Đã xóa xã "${commune}" và ${profileCount} hồ sơ`);
      } catch (error) {
        showError(`Lỗi khi xóa xã: ${error.message}`);
      }
    }

    async handleDeleteProfile(commune, profileName) {
      const confirmed = await new Promise((resolve) => {
        showConfirm(
          `Bạn có chắc muốn xóa hồ sơ "${commune} - ${profileName}"?\n\nTất cả dữ liệu trong hồ sơ này sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
          () => resolve(true),
          () => resolve(false)
        );
      });

      if (!confirmed) return;

      try {
        const success = window.profileManager.deleteProfile(commune, profileName);
        if (success) {
          this.loadProfiles();
          this.renderProfileList();
          updateProfileIndicator();
          showSuccess(`Đã xóa hồ sơ: ${commune} - ${profileName}`);
        } else {
          showError("Không thể xóa hồ sơ này");
        }
      } catch (error) {
        showError(`Lỗi khi xóa hồ sơ: ${error.message}`);
      }
    }

    async handleExportProfile(commune, profileName) {
      try {
        const profileData = window.profileManager.getProfileData(commune, profileName);
        const metadata = window.profileManager.getProfileMetadata();
        
        const exportData = {
          theword_profiles: {
            [commune]: {
              [profileName]: profileData
            }
          },
          theword_profiles_metadata: {
            [commune]: {
              [profileName]: metadata[commune]?.[profileName] || {}
            }
          }
        };

        const result = await window.ipcRenderer.invoke('profile-export', {
          profileId: `${commune}_${profileName}`,
          exportData: exportData
        });

        if (result.success) {
          window.notificationManager.show(
            `Xuất hồ sơ thành công!\nFile: ${result.exportPath}`,
            'success'
          );
        } else {
          throw new Error(result.error || 'Export failed');
        }
      } catch (error) {
        window.notificationManager.show(
          `Lỗi khi xuất hồ sơ: ${error.message}`,
          'error'
        );
      }
    }

    async handleRenameProfile(commune, profileName, nameElement) {
      const originalText = nameElement.textContent;
      const input = document.createElement('input');
      input.type = 'text';
      input.value = profileName;
      input.className = 'profile-rename-input';
      input.style.cssText = 'width: 100%; padding: 4px; border: 1px solid #007bff; border-radius: 3px; font-size: inherit;';
      
      nameElement.textContent = '';
      nameElement.appendChild(input);
      input.focus();
      input.select();
      
      let isProcessing = false;
      
      const finishRename = async (save) => {
        if (isProcessing) return;
        isProcessing = true;
        
        if (save) {
          const newName = input.value.trim();
          if (!newName) {
            showError('Tên hồ sơ không được để trống');
            nameElement.textContent = originalText;
            return;
          }
          
          if (newName === profileName) {
            nameElement.textContent = originalText;
            return;
          }
          
          if (window.profileManager.profileExists(commune, newName)) {
            showError(`Hồ sơ "${newName}" đã tồn tại trong xã "${commune}"`);
            nameElement.textContent = originalText;
            return;
          }
          
          try {
            const allProfiles = window.profileManager.getAllProfiles();
            const metadata = window.profileManager.getProfileMetadata();
            
            allProfiles[commune][newName] = allProfiles[commune][profileName];
            metadata[commune][newName] = metadata[commune][profileName];
            delete allProfiles[commune][profileName];
            delete metadata[commune][profileName];
            
            this.updateDataSuggestReferences(commune, profileName, commune, newName);
            
            window.fileStorage?.session?.setItemSync('theword_profiles', allProfiles);
            window.fileStorage?.session?.setItemSync('theword_profiles_metadata', metadata);
            const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
            if (currentProfile && currentProfile.commune === commune && currentProfile.profile === profileName) {
              window.profileManager.selectProfile(commune, newName);
            }
            
            showSuccess(`Đã đổi tên hồ sơ thành "${newName}"`);
            this.loadProfiles();
            this.renderProfileList();
            updateProfileIndicator();
          } catch (error) {
            showError(`Không thể đổi tên hồ sơ: ${error.message}`);
            nameElement.textContent = originalText;
          }
        } else {
          nameElement.textContent = originalText;
        }
      };
      
      input.addEventListener('blur', () => finishRename(true));
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          input.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          input.removeEventListener('blur', finishRename);
          finishRename(false);
        }
      });
    }

    async handleMoveProfile(commune, profileName) {
      const allCommunes = window.profileManager.getAllCommunes();
      const otherCommunes = allCommunes.filter(c => c !== commune);
      
      if (otherCommunes.length === 0) {
        showError('Không có xã nào khác để chuyển đến. Vui lòng tạo hồ sơ ở xã khác trước.');
        return;
      }
      
      const modalHTML = `
        <div class="move-profile-modal" id="moveProfileModal" style="display: flex; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); z-index: 10000; align-items: center; justify-content: center;">
          <div class="move-profile-modal-content" style="background: white; border-radius: 8px; padding: 20px; max-width: 500px; width: 90%; max-height: 80vh; overflow-y: auto;">
            <div class="move-profile-modal-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 2px solid #007bff; padding-bottom: 10px;">
              <h3 style="margin: 0;">🔄 Chuyển hồ sơ sang xã khác</h3>
              <button class="move-profile-modal-close" id="closeMoveProfileBtn" style="background: none; border: none; font-size: 24px; cursor: pointer; color: #666;">&times;</button>
            </div>
            <div class="move-profile-modal-body">
              <p style="margin-bottom: 15px;">Chuyển hồ sơ "<strong>${profileName}</strong>" từ xã "<strong>${commune}</strong>" sang:</p>
              <div class="move-profile-commune-list" style="margin-bottom: 20px;">
                ${otherCommunes.map(c => `
                  <div class="move-profile-commune-item" data-target-commune="${c}" style="display: flex; align-items: center; padding: 12px; margin-bottom: 8px; border: 1px solid #ddd; border-radius: 4px; cursor: pointer; transition: all 0.2s;">
                    <span class="move-profile-commune-icon" style="font-size: 20px; margin-right: 10px;">🏘️</span>
                    <span class="move-profile-commune-name" style="font-size: 16px;">${c}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
      
      const existingModal = document.getElementById('moveProfileModal');
      if (existingModal) existingModal.remove();
      document.body.insertAdjacentHTML('beforeend', modalHTML);
      const modal = document.getElementById('moveProfileModal');
      const closeModal = () => {
        modal.style.display = 'none';
        setTimeout(() => modal.remove(), 300);
      };
      
      const closeBtn = document.getElementById('closeMoveProfileBtn');
      if (closeBtn) closeBtn.addEventListener('click', closeModal);
      
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });
      
      const communeItems = modal.querySelectorAll('.move-profile-commune-item');
      communeItems.forEach(item => {
        item.addEventListener('mouseenter', function() {
          this.style.background = '#f0f0f0';
          this.style.borderColor = '#007bff';
        });
        item.addEventListener('mouseleave', function() {
          this.style.background = 'white';
          this.style.borderColor = '#ddd';
        });
        item.addEventListener('click', async () => {
          const targetCommune = item.getAttribute('data-target-commune');
          await this.moveProfileToCommune(commune, profileName, targetCommune);
          closeModal();
        });
      });
      
      const moveToNewBtn = document.getElementById('moveToNewCommuneBtn');
      const newCommuneInput = document.getElementById('newCommuneInput');
      if (moveToNewBtn && newCommuneInput) {
        moveToNewBtn.addEventListener('mouseenter', function() {
          this.style.background = '#0056b3';
        });
        moveToNewBtn.addEventListener('mouseleave', function() {
          this.style.background = '#007bff';
        });
        moveToNewBtn.addEventListener('click', async () => {
          const newCommune = newCommuneInput.value.trim();
          if (!newCommune) {
            showError('Vui lòng nhập tên xã');
            return;
          }
          await this.moveProfileToCommune(commune, profileName, newCommune);
          closeModal();
        });
        
        newCommuneInput.addEventListener('keydown', async (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            moveToNewBtn.click();
          }
        });
      }
    }

    async moveProfileToCommune(fromCommune, profileName, toCommune) {
      try {
        if (window.profileManager.profileExists(toCommune, profileName)) {
          showError(`Hồ sơ "${profileName}" đã tồn tại trong xã "${toCommune}"`);
          return;
        }
        
        const allProfiles = window.profileManager.getAllProfiles();
        const metadata = window.profileManager.getProfileMetadata();
        
        if (!allProfiles[toCommune]) allProfiles[toCommune] = {};
        if (!metadata[toCommune]) metadata[toCommune] = {};
      
        allProfiles[toCommune][profileName] = allProfiles[fromCommune][profileName];
        metadata[toCommune][profileName] = metadata[fromCommune][profileName];
        delete allProfiles[fromCommune][profileName];
        delete metadata[fromCommune][profileName];
        
        if (Object.keys(allProfiles[fromCommune]).length === 0) {
          delete allProfiles[fromCommune];
          delete metadata[fromCommune];
        }
        
        this.updateDataSuggestReferences(fromCommune, profileName, toCommune, profileName);
        
        window.fileStorage?.session?.setItemSync('theword_profiles', allProfiles);
        window.fileStorage?.session?.setItemSync('theword_profiles_metadata', metadata);
        const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
        if (currentProfile && currentProfile.commune === fromCommune && currentProfile.profile === profileName) {
          window.profileManager.selectProfile(toCommune, profileName);
        }
        
        showSuccess(`Đã chuyển hồ sơ "${profileName}" từ "${fromCommune}" sang "${toCommune}"`);
        this.loadProfiles();
        this.renderProfileList();
        updateProfileIndicator();
      } catch (error) {
        showError(`Không thể chuyển hồ sơ: ${error.message}`);
      }
    }

    updateDataSuggestReferences(oldCommune, oldProfile, newCommune, newProfile) {
      try {
        const allProfiles = window.profileManager.getAllProfiles();
        let updated = false;
        
        for (const commune in allProfiles) {
          for (const profile in allProfiles[commune]) {
            const profileData = allProfiles[commune][profile];
            
            for (const groupKey in profileData) {
              const groupData = profileData[groupKey];
              
              if (groupData && typeof groupData === 'object') {
                if (groupData.fromProfile && groupData.fromProfile.commune === oldCommune && 
                    groupData.fromProfile.profile === oldProfile) {
                  groupData.fromProfile.commune = newCommune;
                  groupData.fromProfile.profile = newProfile;
                  updated = true;
                }
              }
            }
          }
        }
        
        if (updated) {
          window.fileStorage?.session?.setItemSync('theword_profiles', allProfiles);
          
          if (window.profileManager) {
            window.profileManager.profiles = allProfiles;
          }
        }
      } catch (error) {
        console.error('Error updating references:', error);
      }
    }
  }

  if (typeof window !== "undefined") {
    window.profileManagerUI = new ProfileManagerUI();
  }
})();

function updateProfileIndicator() {
  const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
  const indicator = document.getElementById("activeProfileIndicator");

  if (!indicator) return;
  
  if (currentProfile) {
    indicator.innerHTML = `
      <span class="profile-icon">📁</span>
      <span class="profile-name">${currentProfile.displayName}</span>
    `;
    indicator.style.display = "flex";
  } else {
    indicator.innerHTML = `
      <button class="btn btn-primary btn-sm" onclick="openProfileManagement()">
        Chọn hồ sơ
      </button>
    `;
    indicator.style.display = "flex";
  }
}

function openProfileManagement() {
  if (window.managementPage) {
    window.managementPage.openProfileManagement();
  }
}

if (typeof window !== "undefined") {
  window.updateProfileIndicator = updateProfileIndicator;
  window.openProfileManagement = openProfileManagement;
}
