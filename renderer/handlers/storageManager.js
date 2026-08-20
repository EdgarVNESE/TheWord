class StorageManagerUI {
  constructor() {
    this.modal = null;
    this.clickHandler = null;
  }

  async init() {}

  createModal() {
    const existingModal = document.getElementById('storageManagerModal');
    if (existingModal) { existingModal.remove();}
    
    const modalHTML = `
      <div id="storageManagerModal" class="modal" style="display: flex;">
        <div class="modal-content storage-manager-modal">
          <div class="modal-header">
            <h3 class="modal-title">💾 Quản Lý Dữ Liệu</h3>
            <button class="modal-close" onclick="window.storageManagerUI.close()">&times;</button>
          </div>
          <div class="modal-body">
            <div class="storage-actions-grid">
              <div class="storage-action-card export-card">
                <div class="action-icon">📤</div>
                <div class="action-content">
                  <h4 class="action-title">Export</h4>
                  <p class="action-desc">Xuất dữ liệu ra twdata</p>
                </div>
                <button class="btn btn-success btn-action" onclick="window.storageManagerUI.export('session')">
                  Xuất Data
                </button>
              </div>
              <div class="storage-action-card import-card">
                <div class="action-icon">📥</div>
                <div class="action-content">
                  <h4 class="action-title">Import</h4>
                  <p class="action-desc">Nhập dữ liệu từ file twdata</p>
                </div>
                <button class="btn btn-warning btn-action" onclick="window.storageManagerUI.import('session')">
                  Nhập Data
                </button>
              </div>
              <div class="storage-action-card delete-card">
                <div class="action-icon">🗑️</div>
                <div class="action-content">
                  <h4 class="action-title">Xóa Dữ Liệu</h4>
                  <p class="action-desc">Xóa toàn bộ dữ liệu</p>
                </div>
                <button class="btn btn-danger btn-action" onclick="window.storageManagerUI.clear('session')">
                  Clean Data
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    this.modal = document.getElementById('storageManagerModal');
    this.attachEventListeners();
  }

  attachEventListeners() {
    if (!this.modal) return;
    if (this.clickHandler) { this.modal.removeEventListener('click', this.clickHandler);}
    this.clickHandler = (e) => { if (e.target === this.modal) { this.close();}};
    this.modal.addEventListener('click', this.clickHandler);
  }

  async show() { this.createModal();}

  close() {
    if (this.modal) {
      if (this.clickHandler) {
        this.modal.removeEventListener('click', this.clickHandler);
        this.clickHandler = null;
      }
      this.modal.remove();
      this.modal = null;
    }
  }

  async export(storageType) {
    try {
      const result = await window.ipcRenderer.invoke('storage-export', storageType);
      if (result.success) {
        window.notificationManager.show(`Export thành công từ SQLite database!\nFile: ${result.exportPath}`,'success');
      } else if (result.error !== 'Cancelled') {
        window.notificationManager.show(`Export thất bại: ${result.error}`, 'error');
      }
    } catch (error) {
      window.notificationManager.show('Lỗi khi export', 'error');
    }
  }

  async import(storageType) {
    const confirmed = await window.notificationManager.confirm(
      'Import sẽ kết hợp với dữ liệu hiện tại.\n\n' +
      'Nếu có profile trùng tên, profile cũ sẽ được giữ lại.\n\n' +
      'Hệ thống sẽ tự động tạo backup trước khi import.\n\n' +
      'Bạn có chắc chắn?'
    );
    if (!confirmed) {return;}
    try {
      const result = await window.ipcRenderer.invoke('storage-import', storageType);
      if (result.success) {
        const message = result.message || `Import thành công: ${result.importedProfiles || 0} profiles`;
        if (result.importedProfiles === 1 && result.profiles && result.profiles.length === 1) {
          const profile = result.profiles[0];
          const commune = profile.commune;
          const profileName = profile.profileName;
          if (commune && profileName) {
            const autoSelectData = { commune: commune, profileName: profileName, timestamp: Date.now()};
            localStorage.setItem('autoSelectProfile', JSON.stringify(autoSelectData));
            window.notificationManager.show(`${message}\n\nSẽ tự động chọn hồ sơ: ${profileName}\n\nĐang reload hệ thống...`,'success');
          } else {
            window.notificationManager.show(`${message}\n\nĐang reload hệ thống để cập nhật dữ liệu...`,'success');
          }
        } else {
          window.notificationManager.show(`${message}\n\nĐang reload hệ thống để cập nhật dữ liệu...`,'success');
        }
        setTimeout(() => {window.location.reload();}, 2000);
      } else if (result.alreadyExists && result.commune && result.profileName) {
        // Hồ sơ đã tồn tại, chuyển đến hồ sơ đó
        const autoSelectData = { 
          commune: result.commune, 
          profileName: result.profileName, 
          timestamp: Date.now()
        };
        localStorage.setItem('autoSelectProfile', JSON.stringify(autoSelectData));
        
        if (window.profileManager) {
          window.profileManager.invalidateCache();
          await window.profileManager.ensureCache();
        }
        
        this.close();
        
        window.notificationManager.show(
          `Hồ sơ "${result.profileName}" đã tồn tại.\n\nĐang mở hồ sơ...`,
          'info'
        );
        
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } else if (result.error !== 'Cancelled') {
        window.notificationManager.show(`Import thất bại: ${result.error}`,'error');
      }
    } catch (error) {
      console.error('Import error:', error);
      window.notificationManager.show(`Lỗi khi import: ${error.message}`, 'error');
    }
  }

  async clear(storageType) {
    const confirmed = await window.notificationManager.confirm(`Xóa toàn bộ ${storageType} dữ liệu?\n\nHành động này KHÔNG THỂ hoàn tác!\n\n`);
    if (!confirmed) return;
    try {
      await window.sessionFileStorage.clear();
      const result = await window.ipcRenderer.invoke('storage-clear-all');
      if (result.success) {
        window.notificationManager.show(
          `Đã xóa hoàn toàn dữ liệu!\n\n` +
          `- ${result.deletedProfiles} profiles\n` +
          `- ${result.deletedGroups} data groups\n\n` +
          `Đang reload hệ thống...`, 
          'success'
        );
      } else {
        window.notificationManager.show(`Đã xóa dữ liệu memory nhưng có lỗi khi xóa SQLite:\n${result.error}\n\nĐang reload...`, 'warning');
      }
      setTimeout(() => {window.location.reload();}, 2000);
    } catch (error) {
      console.error('Error clearing storage:', error);
      window.notificationManager.show(`Lỗi khi xóa: ${error.message}`, 'error');
    }
  }
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { window.storageManagerUI = new StorageManagerUI();});
  } else {
    window.storageManagerUI = new StorageManagerUI();
  }
}