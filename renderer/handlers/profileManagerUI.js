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
      this.searchType = "profiles";
      this.selectedYear = "";
      this.selectedFolder = "";
      this.communePages = {};
      this.expandedCommunes = new Set();
      this.showAll = false;
      this.itemsPerPage = 20;
      this.searchResults = null;
      this.templateFolders = [];
      this.folderProfilesCache = {};
    }

    async onInit() {
      this.closeAllReuseDropdowns();
      await window.profileManager.ensureCache();
      await this.loadTemplateFolders();
      this.loadProfiles();
      this.renderProfileList();
    }

    closeAllReuseDropdowns() {
      const dropdowns = document.querySelectorAll('.reuse-dropdown-menu');
      dropdowns.forEach(dropdown => { dropdown.style.display = 'none';});
    }

    onCleanup() {
      this.profiles = {};
      this.selectedProfileId = null;
      this.searchQuery = "";
      this.selectedFolder = "";
      this.communePages = {};
      this.expandedCommunes = new Set();
      this.showAll = false;
      this.templateFolders = [];
      this.folderProfilesCache = {};
    }

    loadProfiles() {
      this.profiles = window.profileManager.getAllProfiles();
      this.selectedProfileId = window.profileManager.getSelectedProfileId();
      this.populateYearFilter();
      this.populateFolderFilter();
    }

    async loadTemplateFolders() {
      try {
        const result = await window.ipcRenderer.invoke('get-template-folders');
        if (result.success) {
          this.templateFolders = result.folders || [];
        } else {
          this.templateFolders = [];
        }
      } catch (error) {
        console.error('❌ [ProfileManagerUI] Error loading template folders:', error);
        this.templateFolders = [];
      }
    }

    populateFolderFilter() {
      const folderFilter = this.querySelector("#folderFilterSelect");
      if (!folderFilter) return;
      
      let options = '<option value="">📁 Tất cả loại</option>';
      this.templateFolders.forEach(folder => {
        const selected = this.selectedFolder === folder ? 'selected' : '';
        options += `<option value="${folder}" ${selected}>${folder}</option>`;
      });
      folderFilter.innerHTML = options;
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
      let options = '<option value="">📅</option>';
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
            <div class="top-row">
              <button id="createProfileBtn" class="btn btn-primary" title="Tạo hồ sơ mới">➕ Tạo hồ sơ mới</button>
              <button id="toggleShowAllBtn" class="btn btn-secondary">📋 Tất cả</button>
              <button id="statsBtn" class="btn btn-info" title="Thống kê">📊 Thống kê</button>
            </div>
            
            <div class="bottom-row">
              <div class="profile-search-box">
                <input type="text" id="profileSearchInput" placeholder="Tìm kiếm hồ sơ, tên người..." />
              </div>
              <div class="profile-filter-box">
                <select id="searchTypeSelect">
                  <option value="profiles">📋 Hồ sơ</option>
                  <option value="people">👤 Người</option>
                </select>
                <select id="folderFilterSelect">
                  <option value="">📁 Tất cả loại</option>
                </select>
                <select id="yearFilterSelect">
                  <option value="">📅</option>
                </select>
              </div>
            </div>
          </div>
          
          <div id="profileListContainer" class="profile-list-container">
            <!-- Danh sách hồ sơ sẽ được hiển thị tại đây -->
          </div>
        </div>
      `;
    }

    setupCustomEventListeners() {
      const createBtn = this.querySelector("#createProfileBtn");
      if (createBtn) {this.addEventListener(createBtn, "click", () => this.handleCreateProfile());}
      const toggleBtn = this.querySelector("#toggleShowAllBtn");
      if (toggleBtn) {this.addEventListener(toggleBtn, "click", () => this.handleToggleShowAll());}
      const statsBtn = this.querySelector("#statsBtn");
      if (statsBtn) {this.addEventListener(statsBtn, "click", () => this.showStats());}
      const searchInput = this.querySelector("#profileSearchInput");
      if (searchInput) {
        let searchTimeout;
        this.addEventListener(searchInput, "input", (e) => {
          clearTimeout(searchTimeout);
          searchTimeout = setTimeout(() => {this.handleSearch(e.target.value);}, 400);
          this.communePages = {};
        });
      }
      
      const searchTypeSelect = this.querySelector("#searchTypeSelect");
      if (searchTypeSelect) {
        this.addEventListener(searchTypeSelect, "change", (e) => {
          this.searchType = e.target.value;
          const searchInput = this.querySelector("#profileSearchInput");
          if (searchInput && searchInput.value) {
            this.handleSearch(searchInput.value);
          }
        });
      }

      const yearFilter = this.querySelector("#yearFilterSelect");
      if (yearFilter) {
        this.addEventListener(yearFilter, "change", (e) => {
          this.handleYearFilter(e.target.value);
          this.communePages = {};
        });
      }

      const folderFilter = this.querySelector("#folderFilterSelect");
      if (folderFilter) {
        this.addEventListener(folderFilter, "change", (e) => {
          this.handleFolderFilter(e.target.value);
          this.communePages = {};
        });
      }

      const profileContainer = this.querySelector("#profileListContainer");
      if (profileContainer) {
        this.addDelegatedListener(profileContainer, ".profile-select-btn", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            const profileName = this.getAttribute("data-profile-name");
            if (commune && profileName) { window.profileManagerUI.handleSelectProfile(commune, profileName);}
          }
        );

        this.addDelegatedListener(profileContainer, ".profile-delete-btn", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            const profileName = this.getAttribute("data-profile-name");
            if (commune && profileName) { window.profileManagerUI.handleDeleteProfile(commune, profileName);}
          }
        );

        this.addDelegatedListener(profileContainer, ".profile-export-btn", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            const profileName = this.getAttribute("data-profile-name");
            if (commune && profileName) { window.profileManagerUI.handleExportProfile(commune, profileName);}
          }
        );
        
        this.addDelegatedListener(profileContainer, ".profile-move-btn", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            const profileName = this.getAttribute("data-profile-name");
            if (commune && profileName) { window.profileManagerUI.handleMoveProfile(commune, profileName);}
          }
        );
        
        this.addDelegatedListener(profileContainer, ".profile-transfer-into-btn", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            const profileName = this.getAttribute("data-profile-name");
            if (commune && profileName) { window.profileManagerUI.handleTransferInto(commune, profileName);}
          }
        );
        
        this.addDelegatedListener(profileContainer, ".profile-item-name", "dblclick",
          function () {
            const commune = this.getAttribute("data-commune");
            const profileName = this.getAttribute("data-profile-name");
            if (commune && profileName) { window.profileManagerUI.handleRenameProfile(commune, profileName, this);}
          }
        );

        this.addDelegatedListener(profileContainer, ".commune-toggle", "click",
          function () {
            const commune = this.getAttribute("data-commune");
            if (commune) { window.profileManagerUI.handleCommuneToggle(commune);}
          }
        );

        this.addDelegatedListener(profileContainer, ".commune-delete-btn", "click",
          function (e) {
            e.stopPropagation();
            const commune = this.getAttribute("data-commune");
            if (commune) { window.profileManagerUI.handleDeleteCommune(commune);}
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

    async renderProfileList() {
      const container = document.getElementById("profileListContainer");
      if (!container) return;
      const metadata = window.profileManager.getProfileMetadata();
      let allProfilesList = window.profileHelper?.getAllProfilesList?.() || [];
      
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
      
      if (this.searchQuery && this.searchQuery.length >= 2) {
        try {
          let result;
          switch (this.searchType) {
            case 'people':
              result = await window.ipcRenderer.invoke('search-people', this.searchQuery, { limit: 100});
              break;
            case 'profiles':
            default:
              result = await window.ipcRenderer.invoke('search-profiles', this.searchQuery, { limit: 100});
              break;
          }
          
          if (result.success && result.data) {
            const searchSet = new Set(
              result.data.map(p => `${p.commune_name || p.commune}|||${p.profile_name || p.name}`)
            );
            filteredProfiles = allProfilesList.filter(profile => 
              searchSet.has(`${profile.commune}|||${profile.profile}`)
            );
          } else {
            filteredProfiles = [];
          }
        } catch (error) {
          console.error('❌ Search error:', error);
          const searchLower = this.searchQuery.toLowerCase();
          const searchTerms = searchLower.split(/\s+/).filter(term => term.length > 0);
          filteredProfiles = filteredProfiles.filter(profile => {
            const communeLower = profile.commune.toLowerCase();
            const profileLower = profile.profile.toLowerCase();
            const displayLower = profile.displayName.toLowerCase();
            const profileNormalized = profileLower.replace(/[-\/]/g, ' ');
            return searchTerms.every(term => communeLower.includes(term) || profileLower.includes(term) || displayLower.includes(term) || profileNormalized.includes(term));
          });
        }
      }

      if (this.selectedFolder) {
        try {
          if (!this.folderProfilesCache[this.selectedFolder]) {
            const result = await window.ipcRenderer.invoke('get-profiles-by-folder', this.selectedFolder);
            if (result.success && result.profiles) {
              this.folderProfilesCache[this.selectedFolder] = new Set(
                result.profiles.map(p => `${p.commune}|||${p.profile}`)
              );
            } else {
              this.folderProfilesCache[this.selectedFolder] = new Set();
            }
          }
          
          const profilesSet = this.folderProfilesCache[this.selectedFolder];
          filteredProfiles = filteredProfiles.filter(profile => 
            profilesSet.has(`${profile.commune}|||${profile.profile}`)
          );
        } catch (error) {
          console.error('❌ Error filtering by folder:', error);
          filteredProfiles = [];
        }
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
            ${(this.searchQuery || this.selectedFolder || this.selectedYear) ? 
              '<button class="btn btn-secondary" onclick="window.profileManagerUI.clearAllFilters()">✕ Xóa tất cả filter</button>' : 
              ''}
          </div>
        `;
        return;
      }

      const displayProfiles = this.showAll ? filteredProfiles : filteredProfiles.slice(0, 10);
      const hiddenCount = filteredProfiles.length - displayProfiles.length;
      const groupedByCommune = {};
      displayProfiles.forEach(profile => {
        if (!groupedByCommune[profile.commune]) {groupedByCommune[profile.commune] = [];}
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
          if (!this.communePages[commune]) {this.communePages[commune] = 1;}
          const currentPage = this.communePages[commune];
          if (currentPage > totalPages && totalPages > 0) {this.communePages[commune] = totalPages;}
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
                <button class="commune-delete-btn" data-commune="${commune}" title="Xóa xã này">🗑️</button>
              </div>
            </div>
            <div class="commune-profiles ${expandClass}" data-commune-profiles="${commune}">
        `;
        
        communeProfiles.forEach(profile => {
          const isSelected = currentProfile && currentProfile.commune === profile.commune && currentProfile.profile === profile.profile;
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
                    : `<button class="profile-item-btn profile-select-btn" data-commune="${profile.commune}" data-profile-name="${profile.profile}" title="Chọn hồ sơ">✓ Chọn</button>`
                }
                ${window._transferDataContext && !isSelected ? `<button class="profile-item-btn profile-transfer-into-btn" data-commune="${profile.commune}" data-profile-name="${profile.profile}" title="Chuyển dữ liệu vào hồ sơ này" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white;">🔄 Move</button>` : ''}
                <button class="profile-item-btn profile-move-btn" data-commune="${profile.commune}" data-profile-name="${profile.profile}" title="Đổi xã">Xã</button>
                <button class="profile-item-btn profile-export-btn" data-commune="${profile.commune}" data-profile-name="${profile.profile}" title="Xuất hồ sơ">📤</button>
                <button class="profile-item-btn profile-delete-btn" data-commune="${profile.commune}" data-profile-name="${profile.profile}" title="Xóa hồ sơ" ${isSelected ? "disabled" : ""}>🗑️</button>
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
          toggleBtn.textContent = "📋 10 gần nhất";
        } else {
          toggleBtn.textContent = "📋 Tất cả";
        }
      }
    }

    renderCommunePagination(commune, totalProfiles, totalPages, currentPage) {
      const maxVisiblePages = 5;
      let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
      let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
      if (endPage - startPage < maxVisiblePages - 1) {startPage = Math.max(1, endPage - maxVisiblePages + 1);}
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
      this.searchResults = null;
      this.renderProfileList();
    }
    
    async performSearch() {
      try {
        const query = this.searchQuery;
        let result;
        switch (this.searchType) {
          case 'people':
            result = await window.ipcRenderer.invoke('search-people', query, { limit: 100});
            break;
          case 'profiles':
          default:
            result = await window.ipcRenderer.invoke('search-profiles', query, { limit: 100});
            break;
        }
        
        if (result.success) {
          this.searchResults = result.data;
          this.renderSearchResults();
        } else {
          console.error('Search error:', result.error);
          this.renderProfileList();
        }
      } catch (error) {
        console.error('Search error:', error);
        this.renderProfileList();
      }
    }
    
    renderSearchResults() {
      const container = document.getElementById("profileListContainer");
      if (!container) return;
      if (!this.searchResults || this.searchResults.length === 0) {
        container.innerHTML = `
          <div class="profile-empty-state">
            <div class="profile-empty-state-icon">🔍</div>
            <p>Không tìm thấy kết quả nào</p>
            <button class="btn btn-secondary" onclick="window.profileManagerUI.clearSearch()">Xóa tìm kiếm</button>
          </div>
        `;
        return;
      }
      
      const metadata = window.profileManager.getProfileMetadata();
      const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
      
      let html = `
        <div class="search-results-header">
          <h4>🔍 Kết quả tìm kiếm: ${this.searchResults.length} hồ sơ</h4>
          <button class="btn btn-secondary btn-sm" onclick="window.profileManagerUI.clearSearch()">✕ Xóa tìm kiếm</button>
        </div>
      `;
      
      const groupedByCommune = {};
      this.searchResults.forEach(result => {
        const commune = result.commune_name || result.commune;
        const profileName = result.profile_name || result.name;
        
        if (!groupedByCommune[commune]) { groupedByCommune[commune] = [];}
        groupedByCommune[commune].push({ commune, profile: profileName, ...result});
      });
      
      Object.keys(groupedByCommune).forEach(commune => {
        const profiles = groupedByCommune[commune];
        html += `
          <div class="commune-group">
            <div class="commune-header">
              <div class="commune-header-left">
                <h4>🏘️ ${commune}</h4>
              </div>
              <div class="commune-actions">
                <span class="commune-count">${profiles.length} hồ sơ</span>
                <button class="commune-delete-btn" data-commune="${commune}" title="Xóa xã này">🗑️</button>
              </div>
            </div>
            <div class="commune-profiles expanded">
        `;
        
        profiles.forEach(profile => {
          const isSelected = currentProfile && currentProfile.commune === profile.commune && currentProfile.profile === profile.profile;
          const profileMeta = metadata[profile.commune]?.[profile.profile];
          const lastUsed = profile.last_used || profileMeta?.lastUsed;
          const createdAt = profile.created_at || profileMeta?.createdAt;
          const lastUsedText = lastUsed ? this.formatLastUsed(lastUsed) : 'Chưa sử dụng';
          const createdText = createdAt ? this.formatCreatedDate(createdAt) : '';
          const dataCount = profile.data_count || 0;

          html += `
            <div class="profile-item-card ${isSelected ? "selected" : ""}">
              <div class="profile-item-header">
                <div class="profile-item-icon">📋</div>
                <div class="profile-item-info">
                  <div class="profile-item-name" data-commune="${profile.commune}" data-profile-name="${profile.profile}">${profile.profile}</div>
                  <div class="profile-item-desc">${lastUsedText} ${dataCount > 0 ? `• ${dataCount} nhóm dữ liệu` : ''}</div>
                  ${createdText ? `<div class="profile-item-created">${createdText}</div>` : ''}
                </div>
              </div>
              <div class="profile-item-actions">
                ${
                  isSelected
                    ? '<span class="profile-item-badge">Đã chọn</span>'
                    : `<button class="profile-item-btn profile-select-btn" data-commune="${profile.commune}" data-profile-name="${profile.profile}" title="Chọn hồ sơ">✓ Chọn</button>`
                }
                <button class="profile-item-btn profile-move-btn" data-commune="${profile.commune}" data-profile-name="${profile.profile}" title="Đổi xã">Xã</button>
                <button class="profile-item-btn profile-export-btn" data-commune="${profile.commune}" data-profile-name="${profile.profile}" title="Xuất hồ sơ">📤</button>
                <button class="profile-item-btn profile-delete-btn" data-commune="${profile.commune}" data-profile-name="${profile.profile}" title="Xóa hồ sơ" ${isSelected ? "disabled" : ""}>🗑️</button>
              </div>
            </div>
          `;
        });
        
        html += `
            </div>
          </div>
        `;
      });
      container.innerHTML = html;
    }
    
    clearSearch() {
      this.searchQuery = '';
      this.searchResults = null;
      
      const searchInput = this.querySelector("#profileSearchInput");
      if (searchInput) { searchInput.value = '';}
      this.renderProfileList();
    }

    clearAllFilters() {
      this.searchQuery = '';
      this.selectedFolder = '';
      this.selectedYear = '';
      this.searchResults = null;
      
      const searchInput = this.querySelector("#profileSearchInput");
      if (searchInput) { searchInput.value = '';}
      
      const folderFilter = this.querySelector("#folderFilterSelect");
      if (folderFilter) { folderFilter.value = '';}
      
      const yearFilter = this.querySelector("#yearFilterSelect");
      if (yearFilter) { yearFilter.value = '';}
      
      this.renderProfileList();
    }
    
    async showStats() {
      try {
        const result = await window.ipcRenderer.invoke('get-stats-by-commune');
        if (!result.success) {
          showError('Không thể lấy thống kê');
          return;
        }
        const stats = result.data;
        let html = `
          <div class="stats-modal-overlay" id="statsModalOverlay">
            <div class="stats-modal">
              <div class="stats-modal-header">
                <h3>📊 Thống kê hồ sơ</h3>
                <button class="stats-modal-close" id="closeStatsModal">&times;</button>
              </div>
              <div class="stats-modal-body">
                <div class="stats-actions">
                  <button id="exportAllBtn" class="btn btn-success" title="Xuất tất cả xã">📤 Xuất tất cả</button>
                  <button id="importExcelBtn" class="btn btn-warning" title="Nhập từ Excel">📥 Nhập Excel</button>
                </div>
                <div class="stats-grid">
        `;
        
        let totalProfiles = 0;
        
        stats.forEach(stat => {
          totalProfiles += stat.profile_count;
          const lastActivity = stat.last_activity ? new Date(stat.last_activity).toLocaleDateString('vi-VN') : 'Chưa có';
          
          html += `
            <div class="stat-card">
              <div class="stat-icon">🏘️</div>
              <div class="stat-content">
                <h4>${stat.commune}</h4>
                <div class="stat-number">${stat.profile_count}</div>
                <div class="stat-label">Hồ sơ</div>
                <div class="stat-meta">${stat.data_group_count} nhóm dữ liệu</div>
                <div class="stat-meta">Hoạt động: ${lastActivity}</div>
                <button class="stat-export-btn" data-commune="${stat.commune}" title="Xuất Excel cho ${stat.commune}">
                  📤 Xuất Excel
                </button>
              </div>
            </div>
          `;
        });
        
        html += `
                </div>
                <div class="stats-summary">
                  <h4>Tổng quan</h4>
                  <div class="summary-grid">
                    <div class="summary-item">
                      <span class="summary-label">Tổng xã/phường:</span>
                      <span class="summary-value">${stats.length}</span>
                    </div>
                    <div class="summary-item">
                      <span class="summary-label">Tổng hồ sơ:</span>
                      <span class="summary-value">${totalProfiles}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', html);
        const overlay = document.getElementById('statsModalOverlay');
        const closeBtn = document.getElementById('closeStatsModal');
        const closeModal = () => {overlay.remove();};
        closeBtn.addEventListener('click', closeModal);
        overlay.addEventListener('click', (e) => { if (e.target === overlay) { closeModal();}});
        const exportBtns = document.querySelectorAll('.stat-export-btn');
        exportBtns.forEach(btn => {
          btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            e.preventDefault();
            const commune = btn.getAttribute('data-commune');
            overlay.remove();
            setTimeout(async () => { await this.showDateRangeModal([commune], false);}, 100);
          });
        });
        
        const exportAllBtn = document.getElementById('exportAllBtn');
        if (exportAllBtn) {
          exportAllBtn.addEventListener('click', () => { closeModal(); this.handleExportAll();});
        }
        
        const importExcelBtn = document.getElementById('importExcelBtn');
        if (importExcelBtn) {
          importExcelBtn.addEventListener('click', () => { closeModal(); this.handleImportExcel();});
        }
        
      } catch (error) {
        console.error('Stats error:', error);
        showError('Lỗi khi lấy thống kê');
      }
    }

    handleYearFilter(year) {
      this.selectedYear = year;
      this.renderProfileList();
    }

    handleFolderFilter(folder) {
      this.selectedFolder = folder;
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
    async showCreateProfileModal() {
      const mainModal = document.getElementById('profileManagerModal');
      if (mainModal) { mainModal.style.display = 'none';}
      const existingModal = document.getElementById('createProfileModalOverlay');
      if (existingModal) {existingModal.remove();}
      const existingCommunes = window.profileManager?.getAllCommunes?.() || [];
      const predefinedCommunes = (await window.profileHelper?.getPredefinedCommunes?.()) || [];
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
                  Chọn xã/phường: <span class="required">*</span>
                </label>
                <select id="communeSelect" class="form-control">
                  <option value="">-- Chọn xã --</option>
                  ${allCommunes.map(commune => `<option value="${commune}">${commune}</option>`).join('')}
                  <option value="__NEW__">➕ Thêm xã/phường mới...</option>
                </select>
                <input type="text" id="newCommuneInput" class="form-control" placeholder="Nhập tên xã/phường mới" maxlength="50"/>
              </div>
              
              <div class="form-group">
                <label for="profileNameInput">Tên hồ sơ:</label>
                <input type="text" id="profileNameInput" class="form-control" placeholder="Nhập tên hồ sơ (để trống sẽ tự động đặt tên)" maxlength="100"/>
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
      const updatePreview = async () => {
        let selectedCommune = communeSelect.value;
        if (selectedCommune === '__NEW__') {selectedCommune = newCommuneInput.value.trim();}
        let profileName = profileNameInput.value.trim();
        if (selectedCommune && selectedCommune !== '__NEW__') {
          if (!profileName) {
            if (communeSelect.value === '__NEW__') {
              profileName = 'Hồ sơ 1';
            } else {
              profileName = (await window.profileHelper?.getNextProfileNameForCommune?.(selectedCommune)) || 'Hồ sơ 1';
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
        if (mainModal && mainModal.style.display === 'none') {
          mainModal.style.display = 'block';
        }
      };

      let isCreating = false;

      const createProfile = async () => {
        if (isCreating) return;
        
        let selectedCommune = communeSelect.value;
        if (selectedCommune === '__NEW__') {
          selectedCommune = newCommuneInput.value.trim();
          if (!selectedCommune) {
            if (window.notificationManager) {
              window.notificationManager.show('Vui lòng nhập tên xã mới', 'error');
            }
            newCommuneInput.focus();
            return;
          }
          
          const existingCommunes = window.profileManager?.getAllCommunes?.() || [];
          if (existingCommunes.includes(selectedCommune)) {
            if (window.notificationManager) {
              window.notificationManager.show('Xã này đã tồn tại', 'error');
            }
            newCommuneInput.focus();
            return;
          }
        }
        
        if (!selectedCommune) {
          if (window.notificationManager) {
            window.notificationManager.show('Vui lòng chọn hoặc nhập tên xã', 'error');
          }
          return;
        }

        let profileName = profileNameInput.value.trim();
        
        isCreating = true;
        confirmBtn.disabled = true;
        const originalText = confirmBtn.textContent;
        confirmBtn.textContent = '⏳ Đang tạo...';
        
        try {
          const result = await window.profileManager?.createProfile?.(selectedCommune, profileName || null);
          if (result && result.commune && result.profile) {
            overlay.remove();
            if (window.profileManagerUI) { window.profileManagerUI.destroy();}
            updateProfileIndicator();
            this.refreshSystemAfterProfileChange();
            if (window.notificationManager) {
              window.notificationManager.show(`Đã tạo hồ sơ: ${result.commune} - ${result.profile}`, 'success');
            }
          } else {
            throw new Error('Không thể tạo hồ sơ - kết quả không hợp lệ');
          }
        } catch (error) {
          isCreating = false;
          confirmBtn.disabled = false;
          confirmBtn.textContent = originalText;
          if (window.notificationManager) {
            window.notificationManager.show(`Lỗi tạo hồ sơ: ${error.message}`, 'error');
          }
        }
      };

      communeSelect.addEventListener('change', handleCommuneChange);
      newCommuneInput.addEventListener('input', updatePreview);
      profileNameInput.addEventListener('input', updatePreview);
      closeBtn.addEventListener('click', closeModal);
      cancelBtn.addEventListener('click', closeModal);
      confirmBtn.addEventListener('click', createProfile);
      profileNameInput.addEventListener('keypress', (e) => {if (e.key === 'Enter' && !confirmBtn.disabled) {createProfile();}});
      newCommuneInput.addEventListener('keypress', (e) => {if (e.key === 'Enter' && !confirmBtn.disabled) {createProfile();}});
      overlay.addEventListener('click', (e) => {if (e.target === overlay) {closeModal();}});
      setTimeout(() => communeSelect.focus(), 200);
    }

    syncUiAfterProfileSelected() {
      this.loadProfiles();
      this.renderProfileList();
      updateProfileIndicator();
      this.refreshSystemAfterProfileChange();
    }

    handleSelectProfile(commune, profileName) {
      try {
        const success = window.profileManager.selectProfile(commune, profileName);
        if (success) {
          this.syncUiAfterProfileSelected();
          requestAnimationFrame(() => {
            const selectedCard = document.querySelector(
              `.profile-item-card.selected[data-commune="${commune}"][data-profile-name="${profileName}"]`
            );
            if (selectedCard && typeof selectedCard.scrollIntoView === 'function') {
              selectedCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          });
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
            if (window.personManager && window.personManager.isOpen) {window.personManager.renderPersonList();}
          });
        }

        if (window.mainAppInstance) {
          window.mainAppInstance.renderTemplates();
          if (window.mainAppInstance.selectedFile) {
            const selectedFile = window.mainAppInstance.selectedFile;
            const selectedFolder = window.mainAppInstance.selectedFolder;
            if (selectedFile && selectedFolder) {
              window.mainAppInstance.loadFormForFile(selectedFile).catch(() => {showError('Lỗi khi reload form');});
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
      
      // Check if current selected profile belongs to this commune
      const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
      const isDeletingCurrentProfile = currentProfile && currentProfile.commune === commune;
      
      const confirmed = await new Promise((resolve) => {
        showConfirm(
          `Bạn có chắc muốn xóa xã "${commune}"?\n\nSẽ xóa ${profileCount} hồ sơ trong xã này. Tất cả dữ liệu sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
          () => resolve(true),
          () => resolve(false)
        );
      });

      if (!confirmed) return;
      try {
        // Delete commune from database (CASCADE will delete all profiles)
        if (window.ipcRenderer) {
          const result = await window.ipcRenderer.invoke('delete-commune', commune);
          if (!result.success) {
            throw new Error(result.error || 'Không thể xóa xã khỏi database');
          }
        } else {
          throw new Error('IPC not available');
        }
        
        // Invalidate and reload cache from database
        if (window.profileManager) {
          window.profileManager.invalidateCache();
          await window.profileManager.ensureCache();
        }
        
        // Clear cached communes in profileHelper
        if (window.profileHelper && window.profileHelper.clearCache) {
          window.profileHelper.clearCache();
        }
        
        // If current profile was deleted, auto-select a new one
        if (isDeletingCurrentProfile && window.profileManager) {
          const success = window.profileManager.autoSelectLastUsedProfile();
          if (!success) {
            // No profiles left, clear selection
            window.profileManager.selectProfile(null, null);
          }
        }
        
        this.loadProfiles();
        this.renderProfileList();
        updateProfileIndicator();
        
        // Refresh the main app to reflect the new selected profile
        if (isDeletingCurrentProfile) {
          this.refreshSystemAfterProfileChange();
        }
        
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
        const result = await window.profileManager.deleteProfile(commune, profileName);
        if (result.success) {
          this.loadProfiles();
          this.renderProfileList();
          updateProfileIndicator();
          showSuccess(`Đã xóa hồ sơ: ${commune} - ${profileName}`);
        } else {
          showError(`Không thể xóa hồ sơ: ${result.error || 'Unknown error'}`);
        }
      } catch (error) {
        showError(`Lỗi khi xóa hồ sơ: ${error.message}`);
      }
    }

    async handleExportProfile(commune, profileName) {
      try {
        const result = await window.ipcRenderer.invoke('profile-export', {
          commune: commune,
          profileName: profileName
        });

        if (result.success) {
          window.notificationManager.show(`Xuất hồ sơ thành công!\nFile: ${result.exportPath}`,'success');
        } else {
          throw new Error(result.error || 'Export failed');
        }
      } catch (error) {
        window.notificationManager.show(`Lỗi khi xuất hồ sơ: ${error.message}`,'error');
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
            const result = await window.profileManager.renameProfile(commune, profileName, newName);
            if (result.success) {
              this.updateDataSuggestReferences(commune, profileName, commune, newName);
              showSuccess(`Đã đổi tên hồ sơ thành "${newName}"`);
              this.loadProfiles();
              this.renderProfileList();
              updateProfileIndicator();
            } else {
              showError(`Không thể đổi tên hồ sơ: ${result.error || 'Unknown error'}`);
              nameElement.textContent = originalText;
            }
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
        <div class="move-profile-modal" id="moveProfileModal">
          <div class="move-profile-modal-content">
            <div class="move-profile-modal-header">
              <h3>🔄 Chuyển hồ sơ sang xã khác</h3>
              <button class="move-profile-modal-close" id="closeMoveProfileBtn">&times;</button>
            </div>
            <div class="move-profile-modal-body">
              <p>Chuyển hồ sơ "<strong>${profileName}</strong>" từ xã "<strong>${commune}</strong>" sang:</p>
              <div class="move-profile-commune-list">
                ${otherCommunes.map(c => `
                  <div class="move-profile-commune-item" data-target-commune="${c}">
                    <span class="move-profile-commune-icon">🏘️</span>
                    <span class="move-profile-commune-name">${c}</span>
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
      modal.addEventListener('click', (e) => {if (e.target === modal) closeModal();});
      const communeItems = modal.querySelectorAll('.move-profile-commune-item');
      communeItems.forEach(item => {
        item.addEventListener('click', async () => {
          const targetCommune = item.getAttribute('data-target-commune');
          await this.moveProfileToCommune(commune, profileName, targetCommune);
          closeModal();
        });
      });
      
      const moveToNewBtn = document.getElementById('moveToNewCommuneBtn');
      const newCommuneInput = document.getElementById('newCommuneInput');
      if (moveToNewBtn && newCommuneInput) {
        moveToNewBtn.addEventListener('mouseenter', function() {this.style.background = '#0056b3';});
        moveToNewBtn.addEventListener('mouseleave', function() {this.style.background = '#007bff';});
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
        const result = await window.profileManager.moveProfile(fromCommune, profileName, toCommune);
        
        if (result.success) {
          this.updateDataSuggestReferences(fromCommune, profileName, toCommune, profileName);
          const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
          if (currentProfile && currentProfile.commune === fromCommune && currentProfile.profile === profileName) {
            window.profileManager.selectProfile(toCommune, profileName);
          }
          showSuccess(`Đã chuyển hồ sơ "${profileName}" từ "${fromCommune}" sang "${toCommune}"`);
          this.loadProfiles();
          this.renderProfileList();
          updateProfileIndicator();
        } else {
          showError(`Không thể chuyển hồ sơ: ${result.error || 'Unknown error'}`);
        }
      } catch (error) {
        showError(`Không thể chuyển hồ sơ: ${error.message}`);
      }
    }

    async handleTransferInto(commune, profileName) {
      if (!window._transferDataContext) {
        showError('Không có dữ liệu để chuyển');
        return;
      }
      const { groupKey, fileName, sourceCommune, sourceProfile } = window._transferDataContext;
      if (commune === sourceCommune && profileName === sourceProfile) {
        showError('Không thể chuyển dữ liệu vào cùng hồ sơ');
        return;
      }
      if (window.transferDataToProfile) {
        await window.transferDataToProfile(groupKey, fileName, commune, profileName);
        if (window._transferDataContext === null) {
          this.hide();
        }
      } else {
        showError('Không thể thực hiện chuyển dữ liệu');
      }
    }

    async updateDataSuggestReferences(oldCommune, oldProfile, newCommune, newProfile) {
      try {
        const allProfiles = window.profileManager.getAllProfiles();
        let updated = false;
        for (const commune in allProfiles) {
          for (const profile in allProfiles[commune]) {
            const profileData = allProfiles[commune][profile];
            for (const groupKey in profileData) {
              const groupData = profileData[groupKey];
              if (groupData && typeof groupData === 'object') {
                if (groupData.fromProfile && groupData.fromProfile.commune === oldCommune && groupData.fromProfile.profile === oldProfile) {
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
          window.profileManager.invalidateCache();
        }
      } catch (error) {
        console.error('❌ Error updating data suggest references:', error);
      }
    }

    async handleExportAll() {
      try {
        const communes = window.profileManager ? window.profileManager.getAllCommunes() : [];
        if (communes.length === 0) {
          showError('Không có xã nào trong hệ thống');
          return;
        }
        await this.showDateRangeModal(communes, true);
      } catch (error) {
        showError(`Không thể xuất Excel: ${error.message}`);
      }
    }

    async showDateRangeModal(communes, exportAll = false) {
      const modalHTML = `
        <div class="excel-export-modal" id="excelDateRangeModal">
          <div class="excel-export-modal-content">
            <div class="excel-export-modal-header">
              <h3>📅 Chọn khoảng thời gian</h3>
              <button class="excel-export-modal-close" id="closeDateRangeBtn">&times;</button>
            </div>
            <div class="excel-export-modal-body">
              <div class="excel-date-filter">
                <h4 class="excel-section-title">Lọc theo thời gian</h4>
                <div class="excel-date-inputs">
                  <div class="excel-date-field">
                    <label>Từ tháng</label>
                    <input type="text" id="excelDateFrom" class="excel-date-input" placeholder="Chọn tháng/năm">
                  </div>
                  <div class="excel-date-separator">→</div>
                  <div class="excel-date-field">
                    <label>Đến tháng</label>
                    <input type="text" id="excelDateTo" class="excel-date-input" placeholder="Chọn tháng/năm">
                  </div>
                </div>
                <p class="excel-hint">Để trống để xuất tất cả hồ sơ</p>
              </div>
              <div class="excel-export-actions">
                <button id="confirmExportBtn" class="btn btn-success">📤 Xuất Excel</button>
              </div>
            </div>
          </div>
        </div>
      `;

      const existingModal = document.getElementById('excelDateRangeModal');
      if (existingModal) {existingModal.remove();}
      document.body.insertAdjacentHTML('beforeend', modalHTML);
      const modal = document.getElementById('excelDateRangeModal');
      modal.style.display = 'flex';
      const dateFromInput = document.getElementById('excelDateFrom');
      const dateToInput = document.getElementById('excelDateTo');
      
      if (dateFromInput && window.flatpickr) {
        try {
          window.flatpickr(dateFromInput, {
            locale: 'vn',
            dateFormat: 'm/Y',
            plugins: [new window.monthSelectPlugin({ shorthand: true, dateFormat: 'm/Y', altFormat: 'F Y' })]
          });
        } catch (error) {
          console.error('Error initializing flatpickr for dateFrom:', error);
        }
      }
      
      if (dateToInput && window.flatpickr) {
        try {
          window.flatpickr(dateToInput, {
            locale: 'vn',
            dateFormat: 'm/Y',
            plugins: [new window.monthSelectPlugin({ shorthand: true, dateFormat: 'm/Y', altFormat: 'F Y' })]
          });
        } catch (error) {
          console.error('Error initializing flatpickr for dateTo:', error);
        }
      }

      const closeModal = () => {
        modal.style.display = 'none';
        setTimeout(() => { if (modal && modal.parentNode) {modal.remove();}}, 300);
      };

      const closeBtn = document.getElementById('closeDateRangeBtn');
      if (closeBtn) {closeBtn.addEventListener('click', closeModal);}
      modal.addEventListener('click', (e) => { if (e.target === modal) {closeModal();}});

      const confirmBtn = document.getElementById('confirmExportBtn');
      if (confirmBtn) {
        confirmBtn.addEventListener('click', async () => {
          const dateFrom = dateFromInput?.value;
          const dateTo = dateToInput?.value;
          closeModal();
          if (exportAll) {
            await this.exportAllCommunesToExcel(communes, dateFrom, dateTo);
          } else {
            await this.exportCommuneToExcel(communes[0], dateFrom, dateTo);
          }
        });
      }
    }

    async exportCommuneToExcel(commune, dateFrom, dateTo) {
      try {
        ExcelLoadingModal.show('Đang xuất Excel...', `Đang xử lý dữ liệu xã "${commune}"`);
        const result = await window.ipcRenderer.invoke('export-commune-to-excel', { commune, dateFrom, dateTo});
        ExcelLoadingModal.updateProgress(90);
        if (result.success) {
          ExcelLoadingModal.updateMessage('Hoàn thành!', 'Đang mở thư mục...');
          setTimeout(() => {
            ExcelLoadingModal.hide();
            showSuccess(`Đã xuất Excel cho xã "${commune}" thành công!\n\nFile: ${result.filePath}`);
          }, 500);
        } else {
          ExcelLoadingModal.hide();
          showError(`Không thể xuất Excel: ${result.error}`);
        }
      } catch (error) {
        ExcelLoadingModal.hide();
        showError(`Lỗi khi xuất Excel: ${error.message}`);
      }
    }

    async exportAllCommunesToExcel(communes, dateFrom, dateTo) {
      try {
        ExcelLoadingModal.show('Đang xuất Excel...', `Đang xử lý ${communes.length} xã`);
        const result = await window.ipcRenderer.invoke('export-all-communes-to-excel', { communes, dateFrom, dateTo});
        ExcelLoadingModal.updateProgress(90);
        if (result.success) {
          ExcelLoadingModal.updateMessage('Hoàn thành!', 'Đang mở thư mục...');
          setTimeout(() => {
            ExcelLoadingModal.hide();
            showSuccess(`Đã xuất Excel cho tất cả các xã thành công!\n\nFile: ${result.filePath}`);
          }, 500);
        } else {
          ExcelLoadingModal.hide();
          showError(`Không thể xuất Excel: ${result.error}`);
        }
      } catch (error) {
        ExcelLoadingModal.hide();
        showError(`Lỗi khi xuất Excel: ${error.message}`);
      }
    }

    async handleImportExcel() {
      try {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.xlsx';
        input.onchange = async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            const arrayBuffer = await file.arrayBuffer();
            const buffer = Array.from(new Uint8Array(arrayBuffer));
            ExcelLoadingModal.show('Đang nhập Excel...', 'Đang đọc dữ liệu từ file');
            ExcelLoadingModal.updateProgress(20);
            const result = await window.ipcRenderer.invoke('import-excel-to-profiles', { buffer, fileName: file.name});
            ExcelLoadingModal.updateProgress(90);
            if (result.success) {
              ExcelLoadingModal.updateMessage('Hoàn thành!', 'Đang cập nhật danh sách...');
              if (window.profileManager) {
                window.profileManager.invalidateCache();
                await window.profileManager.ensureCache();
              }
              setTimeout(async () => {
                ExcelLoadingModal.hide();
                showSuccess(`Đã nhập thành công!\n\nTổng: ${result.totalProfiles} hồ sơ\nThành công: ${result.imported}\nBỏ qua: ${result.skipped}`);
                requestAnimationFrame(() => {
                  this.loadProfiles();
                  this.renderProfileList();
                  if (window.updateProfileIndicator) {window.updateProfileIndicator();}
                  requestAnimationFrame(() => {
                    const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
                    if (!currentProfile) return;
                    const selectedCard = document.querySelector(`.profile-item-card.selected[data-commune="${currentProfile.commune}"][data-profile-name="${currentProfile.profile}"]`);
                    if (selectedCard && typeof selectedCard.scrollIntoView === 'function') {
                      selectedCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                  });
                });
              }, 500);
            } else {
              ExcelLoadingModal.hide();
              showError(`Không thể nhập Excel: ${result.error}`);
            }
          } catch (error) {
            ExcelLoadingModal.hide();
            showError(`Lỗi khi nhập Excel: ${error.message}`);
          }
        };
        input.click();
      } catch (error) {
        showError(`Không thể mở file: ${error.message}`);
      }
    }
  }
  if (typeof window !== "undefined") {window.profileManagerUI = new ProfileManagerUI();}
})();

let profileIndicatorClickHandler = null;

function updateProfileIndicator() {
  const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
  const indicator = document.getElementById("activeProfileIndicator");
  
  if (!indicator) {
    console.warn('⚠️ activeProfileIndicator element not found');
    return;
  }
  
  if (profileIndicatorClickHandler) {
    indicator.removeEventListener('click', profileIndicatorClickHandler);
  }
  
  if (currentProfile) {
    indicator.innerHTML = `<span class="profile-icon">📁</span><span class="profile-name">${currentProfile.displayName}</span>`;
    indicator.style.display = "flex";
    indicator.style.cursor = "pointer";
    indicator.title = "Click để mở quản lý hồ sơ";
    
    profileIndicatorClickHandler = function(e) {
      e.preventDefault();
      e.stopPropagation();
      openProfileManagement();
    };
    
    indicator.addEventListener('click', profileIndicatorClickHandler);
  } else {
    indicator.innerHTML = `<button class="btn btn-primary btn-sm" onclick="openProfileManagement()">Chọn hồ sơ</button>`;
    indicator.style.display = "flex";
    indicator.style.cursor = "default";
    indicator.title = "";
    profileIndicatorClickHandler = null;
  }
}

function openProfileManagement() {
  if (window.profileManagerUI) {
    if (!window.profileManagerUI.isInitialized) {
      window.profileManagerUI.init();
    } else {
      window.profileManagerUI.show();
    }
  } else if (window.managementPage) {
    window.managementPage.openProfileManagement();
  } else {
    console.error('❌ Profile management not available');
  }
}

if (typeof window !== "undefined") {
  window.updateProfileIndicator = updateProfileIndicator;
  window.openProfileManagement = openProfileManagement;
}