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
      this.showAll = false;
      this.searchQuery = "";
    }

    async onInit() {
      this.loadProfiles();
      this.renderProfileList();
    }

    onCleanup() {
      this.profiles = {};
      this.selectedProfileId = null;
      this.showAll = false;
      this.searchQuery = "";
    }

    loadProfiles() {
      this.profiles = window.profileManager.getAllProfiles();
      this.selectedProfileId = window.profileManager.getSelectedProfileId();
    }

    getModalBodyHTML() {
      return `
        <div class="profile-manager-content">
          <div class="profile-manager-header">
            <button id="createProfileBtn" class="btn btn-primary">
              ➕ Tạo hồ sơ mới
            </button>
            <div class="profile-search-box">
              <input type="text" id="profileSearchInput" placeholder="🔍 Tìm kiếm bộ hồ sơ..." />
            </div>
            <button id="toggleShowAllBtn" class="btn btn-secondary">
              📋 Hiển thị tất cả
            </button>
          </div>
          <div id="profileListContainer" class="profile-list-container">
            <!-- Profile list will be rendered here -->
          </div>
        </div>
      `;
    }

    setupCustomEventListeners() {
      const createBtn = this.querySelector("#createProfileBtn");
      if (createBtn) {
        this.addEventListener(createBtn, "click", () =>
          this.handleCreateProfile()
        );
      }

      const toggleBtn = this.querySelector("#toggleShowAllBtn");
      if (toggleBtn) {
        this.addEventListener(toggleBtn, "click", () =>
          this.handleToggleShowAll()
        );
      }

      const searchInput = this.querySelector("#profileSearchInput");
      if (searchInput) {
        this.addEventListener(searchInput, "input", (e) =>
          this.handleSearch(e.target.value)
        );
      }

      const profileContainer = this.querySelector("#profileListContainer");
      if (profileContainer) {
        this.addDelegatedListener(profileContainer, ".profile-select-btn", "click",
          function () {
            const profileId = this.getAttribute("data-profile-id");
            if (profileId) {
              window.profileManagerUI.handleSelectProfile(profileId);
            }
          }
        );

        this.addDelegatedListener(profileContainer, ".profile-delete-btn", "click",
          function () {
            const profileId = this.getAttribute("data-profile-id");
            if (profileId) {
              window.profileManagerUI.handleDeleteProfile(profileId);
            }
          }
        );

        this.addDelegatedListener(profileContainer, ".profile-export-btn", "click",
          function () {
            const profileId = this.getAttribute("data-profile-id");
            if (profileId) {
              window.profileManagerUI.handleExportProfile(profileId);
            }
          }
        );
      }
    }

    renderProfileList() {
      const container = document.getElementById("profileListContainer");
      if (!container) return;
      const metadata = window.profileManager.getProfileMetadata();
      let profileIds = Object.keys(this.profiles);

      if (profileIds.length === 0) {
        container.innerHTML = `
          <div class="profile-empty-state">
            <div class="profile-empty-state-icon">📁</div>
            <p>Chưa có hồ sơ nào</p>
            <p class="profile-empty-hint">Nhấn "Tạo hồ sơ mới" để bắt đầu</p>
          </div>
        `;
        return;
      }

      if (this.searchQuery) {
        profileIds = profileIds.filter(id => id.includes(this.searchQuery) || `Bộ hồ sơ ${id}`.toLowerCase().includes(this.searchQuery.toLowerCase())
        );
      }

      if (this.searchQuery) {
        profileIds.sort((a, b) => {
          const queryLower = this.searchQuery.toLowerCase();
          const exactMatchA = a === this.searchQuery;
          const exactMatchB = b === this.searchQuery;
          if (exactMatchA && !exactMatchB) return -1;
          if (!exactMatchA && exactMatchB) return 1;
          const startsWithA = a.startsWith(this.searchQuery);
          const startsWithB = b.startsWith(this.searchQuery);
          if (startsWithA && !startsWithB) return -1;
          if (!startsWithA && startsWithB) return 1;
          const containsA = a.includes(this.searchQuery);
          const containsB = b.includes(this.searchQuery);
          if (containsA && !containsB) return -1;
          if (!containsA && containsB) return 1;
          return parseInt(a) - parseInt(b);
        });
      } else {
        profileIds.sort((a, b) => {
          const timeA = metadata[a]?.lastUsed || 0;
          const timeB = metadata[b]?.lastUsed || 0;
          return timeB - timeA;
        });
      }

      const displayIds = this.showAll ? profileIds : profileIds.slice(0, 10);
      const hiddenCount = profileIds.length - displayIds.length;

      if (displayIds.length === 0) {
        container.innerHTML = `
          <div class="profile-empty-state">
            <div class="profile-empty-state-icon">🔍</div>
            <p>Không tìm thấy bộ hồ sơ nào</p>
          </div>
        `;
        return;
      }

      const html = displayIds
        .map((profileId) => {
          const isSelected = this.selectedProfileId === profileId;
          const profileData = this.profiles[profileId];
          const lastUsed = metadata[profileId]?.lastUsed;
          const lastUsedText = lastUsed ? this.formatLastUsed(lastUsed) : 'Chưa sử dụng';

          return `
          <div class="profile-item-card ${isSelected ? "selected" : ""}">
            <div class="profile-item-icon">📁</div>
            <div class="profile-item-info">
              <div class="profile-item-name">Bộ hồ sơ ${profileId}</div>
              <div class="profile-item-desc">${lastUsedText}</div>
            </div>
            <div class="profile-item-actions">
              ${
                isSelected
                  ? '<span class="profile-item-badge">Đang sử dụng</span>'
                  : `<button class="profile-item-btn profile-select-btn" data-profile-id="${profileId}" title="Chọn hồ sơ">
                  ✓ Chọn
                </button>`
              }
              <button class="profile-item-btn profile-export-btn" data-profile-id="${profileId}" title="Xuất hồ sơ">
                📤
              </button>
              <button class="profile-item-btn profile-delete-btn" data-profile-id="${profileId}" title="Xóa hồ sơ" ${isSelected ? "disabled" : ""}>
                🗑️
              </button>
            </div>
          </div>
        `;
        })
        .join("");

      let footerHtml = '';
      if (hiddenCount > 0 && !this.showAll) {
        footerHtml = `
          <div class="profile-list-footer">
            <p class="profile-hidden-count">Còn ${hiddenCount} bộ hồ sơ khác. Nhấn "Hiển thị tất cả" để xem.</p>
          </div>
        `;
      }
      container.innerHTML = html + footerHtml;
      const toggleBtn = this.querySelector("#toggleShowAllBtn");
      if (toggleBtn) {
        if (this.showAll) {
          toggleBtn.textContent = "📋 Hiển thị 10 gần nhất";
        } else {
          toggleBtn.textContent = "📋 Hiển thị tất cả";
        }
      }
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

    handleToggleShowAll() {
      this.showAll = !this.showAll;
      this.renderProfileList();
    }

    handleSearch(query) {
      this.searchQuery = query.trim();
      this.renderProfileList();
    }

    handleCreateProfile() {this.showCreateProfileModal();}

    showCreateProfileModal() {
      const nextNumber = this.getNextProfileNumber();
      const modalHTML = `
        <div class="create-profile-modal-overlay" id="createProfileModalOverlay">
          <div class="create-profile-modal">
            <div class="create-profile-modal-header">
              <h3>➕ Tạo bộ hồ sơ mới</h3>
              <button class="create-profile-modal-close" id="closeCreateProfileModal">&times;</button>
            </div>
            <div class="create-profile-modal-body">
              <label for="profileNumberInput">Nhập số cho bộ hồ sơ:</label>
              <input type="text" id="profileNumberInput" placeholder="Để trống để tự động tạo số ${nextNumber}" value="${nextNumber}"/>
              <p class="create-profile-hint">💡Có thể nhập số tùy chỉnh hoặc để trống để tự động tạo số ${nextNumber}</p>
            </div>
            <div class="create-profile-modal-footer">
              <button class="btn btn-secondary" id="cancelCreateProfile">Hủy</button>
              <button class="btn btn-primary" id="confirmCreateProfile">Tạo</button>
            </div>
          </div>
        </div>
      `;

      const modalContainer = document.createElement('div');
      modalContainer.innerHTML = modalHTML;
      document.body.appendChild(modalContainer);
      const overlay = document.getElementById('createProfileModalOverlay');
      const input = document.getElementById('profileNumberInput');
      const closeBtn = document.getElementById('closeCreateProfileModal');
      const cancelBtn = document.getElementById('cancelCreateProfile');
      const confirmBtn = document.getElementById('confirmCreateProfile');
      setTimeout(() => input.select(), 100);
      
      const closeModal = () => {modalContainer.remove();};
      const createProfile = () => {
        try {
          const inputValue = input.value.trim();
          const profileNumber = inputValue === '' ? null : inputValue;
          if (profileNumber && !/^\d+$/.test(profileNumber)) {
            showError('Số bộ hồ sơ phải là số nguyên dương');
            input.focus();
            return;
          }

          const newProfileId = window.profileManager.createProfile(profileNumber);
          this.loadProfiles();
          this.renderProfileList();
          updateProfileIndicator();
          this.refreshSystemAfterProfileChange();
          showSuccess(`Đã tạo "Bộ hồ sơ ${newProfileId}" và tự động chọn làm hồ sơ hiện tại`);
          closeModal();
        } catch (error) {
          if (error.message.includes('đã tồn tại')) {
            showError(error.message);
            input.focus();
          } else {
            showError(`Không thể tạo hồ sơ mới: ${error.message}`);
          }
        }
      };
      closeBtn.addEventListener('click', closeModal);
      cancelBtn.addEventListener('click', closeModal);
      confirmBtn.addEventListener('click', createProfile);
      input.addEventListener('keypress', (e) => {if (e.key === 'Enter') {createProfile();}});
      overlay.addEventListener('click', (e) => {if (e.target === overlay) {closeModal();}});
    }

    getNextProfileNumber() {
      const profileIds = Object.keys(this.profiles);
      const numbers = profileIds.map(id => parseInt(id)).filter(n => !isNaN(n));
      return numbers.length === 0 ? 1 : Math.max(...numbers) + 1;
    }

    handleSelectProfile(profileId) {
      try {
        const success = window.profileManager.selectProfile(profileId);
        if (success) {
          this.loadProfiles();
          this.renderProfileList();
          updateProfileIndicator();
          this.refreshSystemAfterProfileChange();
          showSuccess(`Đã chọn "Bộ hồ sơ ${profileId}"`);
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

        if (window.mainAppInstance && window.mainAppInstance.selectedFile) {
          const selectedFile = window.mainAppInstance.selectedFile;
          const selectedFolder = window.mainAppInstance.selectedFolder;
          
          if (selectedFile && selectedFolder) {
            window.mainAppInstance.loadFormForFile(selectedFile).catch(err => {
              showError('Lỗi khi reload form');
            });
          }
        }
        window.dispatchEvent(new CustomEvent('profile-changed', {detail: { profileId: window.profileManager.getSelectedProfileId() }}));
      } catch (error) {
        showError('Lỗi khi refresh hệ thống');
      }
    }

    async handleDeleteProfile(profileId) {
      const confirmed = await new Promise((resolve) => {
        showConfirm(
          `Bạn có chắc muốn xóa "Bộ hồ sơ ${profileId}"?\n\nTất cả dữ liệu trong hồ sơ này sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
          () => resolve(true),
          () => resolve(false)
        );
      });

      if (!confirmed) return;

      try {
        const success = window.profileManager.deleteProfile(profileId);
        if (success) {
          this.loadProfiles();
          this.renderProfileList();
          updateProfileIndicator();
          showSuccess(`Đã xóa "Bộ hồ sơ ${profileId}"`);
        } else {
          showError("Không thể xóa hồ sơ này");
        }
      } catch (error) {
        showError(`Lỗi khi xóa hồ sơ: ${error.message}`);
      }
    }

    async handleExportProfile(profileId) {
      try {
        const profileData = window.profileManager.getProfileData(profileId);
        const metadata = window.profileManager.getProfileMetadata();
        
        // Tạo cấu trúc dữ liệu tương thích với hệ thống import
        const exportData = {
          theword_profiles: {
            [profileId]: profileData
          },
          theword_profiles_metadata: {
            [profileId]: metadata[profileId] || {}
          }
        };

        // Use the existing IPC export functionality
        const result = await window.ipcRenderer.invoke('profile-export', {
          profileId: profileId,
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
        console.error('Export profile error:', error);
        window.notificationManager.show(
          `Lỗi khi xuất hồ sơ: ${error.message}`,
          'error'
        );
      }
    }
  }

  if (typeof window !== "undefined") {window.profileManagerUI = new ProfileManagerUI();}
})();

function updateProfileIndicator() {
  const selectedProfileId = window.profileManager.getSelectedProfileId();
  const indicator = document.getElementById("activeProfileIndicator");

  if (!indicator) return;
  if (selectedProfileId) {
    indicator.innerHTML = `
      <span class="profile-icon">📁</span>
      <span class="profile-name">Bộ hồ sơ ${selectedProfileId}</span>
    `;
    indicator.style.display = "flex";
  } else {
    indicator.innerHTML = `
      <button class="btn btn-primary btn-sm" onclick="openProfileManagement()">
        Chọn bộ hồ sơ
      </button>
    `;
    indicator.style.display = "flex";
  }
}

function openProfileManagement() {
  if (window.managementPage) {window.managementPage.openProfileManagement();}
}

if (typeof window !== "undefined") {
  window.updateProfileIndicator = updateProfileIndicator;
  window.openProfileManagement = openProfileManagement;
}