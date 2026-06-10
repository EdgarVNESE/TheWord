(function() {
  const BaseModal = window.BaseModal;
  if (!BaseModal) {return;}

  class ManagementPage extends BaseModal {
    constructor() {
      super({
        modalId: 'managementPageModal',
        modalClass: 'management-page-modal',
        title: '⚙️ Quản lý'
      });
    }

    getModalBodyHTML() {
      return `
        <div class="management-cards">
          <div class="management-card" data-action="file-management">
            <div class="management-card-icon">📄</div>
            <h3 class="management-card-title">Quản lý file Word</h3>
          </div>

          <div class="management-card" data-action="profile-management">
            <div class="management-card-icon">📁</div>
            <h3 class="management-card-title">Quản lý hồ sơ</h3>
          </div>
          
          <div class="management-card" data-action="data-management">
            <div class="management-card-icon">💳</div>
            <h3 class="management-card-title">Thông tin NV</h3>
          </div>

          <div class="management-card" data-action="storage-management">
            <div class="management-card-icon">💾</div>
            <h3 class="management-card-title">Quản lý dữ liệu</h3>
          </div>
        </div>
      `;
    }

    setupCustomEventListeners() {
      const cardsContainer = this.querySelector('.management-cards');
      if (cardsContainer) {
        this.addDelegatedListener(cardsContainer, '.management-card', 'click', function() {
          const action = this.getAttribute('data-action');
          if (action === 'file-management') {
            window.managementPage.openFileManagement();
          } else if (action === 'profile-management') {
            window.managementPage.openProfileManagement();
          } else if (action === 'data-management') {
            window.managementPage.openDataManagement();
          } else if (action === 'storage-management') {
            window.managementPage.openStorageManagement();
          }
        });
      }
    }

    async openFileManagement() {
      this.hide();
      if (window.fileManager) {await window.fileManager.init();}
    }

    async openProfileManagement() {
      this.hide();
      if (window.profileManagerUI) {await window.profileManagerUI.init();}
    }

    async openDataManagement() {
      this.hide();
      if (window.personManager) {
        await window.personManager.init(async () => {
          const personButtonsContainers = window.stateManager.querySelectorAll('[id^="person-buttons-"]');
          for (const container of personButtonsContainers) {
            const groupKey = container.getAttribute('data-group');
            if (groupKey && typeof window.refreshPersonButtons === 'function') {
              await window.refreshPersonButtons(groupKey);
            }
          }
        });
      }
    }

    async openStorageManagement() {
      this.hide();
      if (window.storageManagerUI) {await window.storageManagerUI.show();}
    }
  }

  if (typeof window !== 'undefined') {window.managementPage = new ManagementPage();}
})();