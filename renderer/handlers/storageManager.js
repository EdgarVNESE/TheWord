class StorageManagerUI {
  constructor() {
    this.modal = null;
  }

  async init() {
    this.createModal();
    this.attachEventListeners();
  }

  createModal() {
    if (document.getElementById('storageManagerModal')) {
      this.modal = document.getElementById('storageManagerModal');
      return;
    }

    const modalHTML = `
      <div id="storageManagerModal" class="modal" style="display: none;">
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
                  <p class="action-desc">Xuất dữ liệu ra file</p>
                </div>
                <button class="btn btn-success btn-action" onclick="window.storageManagerUI.export('session')">
                  Xuất File
                </button>
              </div>

              <div class="storage-action-card import-card">
                <div class="action-icon">📥</div>
                <div class="action-content">
                  <h4 class="action-title">Import</h4>
                  <p class="action-desc">Nhập dữ liệu từ file</p>
                </div>
                <button class="btn btn-warning btn-action" onclick="window.storageManagerUI.import('session')">
                  Nhập File
                </button>
              </div>

              <div class="storage-action-card delete-card">
                <div class="action-icon">🗑️</div>
                <div class="action-content">
                  <h4 class="action-title">Xóa Dữ Liệu</h4>
                  <p class="action-desc">Xóa toàn bộ dữ liệu</p>
                </div>
                <button class="btn btn-danger btn-action" onclick="window.storageManagerUI.clear('session')">
                  Xóa Hết
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
    this.modal = document.getElementById('storageManagerModal');
  }

  attachEventListeners() {
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) {
        this.close();
      }
    });
  }

  async show() {
    this.modal.style.display = 'flex';
  }

  close() {
    this.modal.style.display = 'none';
  }

  async export(storageType) {
    try {
      const result = await window.ipcRenderer.invoke('storage-export', storageType);
      
      if (result.success) {
        window.notificationManager.show(
          `Export thành công!\nFile: ${result.exportPath}`,
          'success'
        );
      } else if (result.error !== 'Cancelled') {
        window.notificationManager.show(
          `Export thất bại: ${result.error}`,
          'error'
        );
      }
    } catch (error) {
      console.error('[StorageManager] Export error:', error);
      window.notificationManager.show('Lỗi khi export', 'error');
    }
  }

  async import(storageType) {
    const confirmed = await window.notificationManager.confirm(
      'Import sẽ hợp nhất với dữ liệu hiện tại.\n\nNếu có profile trùng ID, dữ liệu mới sẽ được ưu tiên.\n\nBạn có chắc chắn?'
    );

    if (!confirmed) {
      return;
    }
    try {
      await window.sessionFileStorage.init();
      const currentData = JSON.parse(JSON.stringify(window.sessionFileStorage.cache));
      const result = await window.ipcRenderer.invoke('storage-import', storageType);
      
      if (result.success) {
        window.sessionFileStorage.cache = {};
        window.sessionFileStorage.initialized = false;
        await window.sessionFileStorage.init();
        const importedData = window.sessionFileStorage.cache || {};
        const mergedData = this.mergeStorageData(currentData, importedData);
        window.sessionFileStorage.cache = mergedData;
        await window.sessionFileStorage.save();
        const currentProfiles = (currentData.theword_profiles) ? Object.keys(currentData.theword_profiles).length : 0;
        const importedProfiles = (importedData.theword_profiles) ? Object.keys(importedData.theword_profiles).length : 0;
        const totalProfiles = (mergedData.theword_profiles) ? Object.keys(mergedData.theword_profiles).length : 0;
        
        window.notificationManager.show(
          `Import thành công!\n\nProfile hiện tại: ${currentProfiles}\nProfile import: ${importedProfiles}\nTổng sau merge: ${totalProfiles}`,
          'success'
        );
        
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } else if (result.error !== 'Cancelled') {
        window.notificationManager.show(
          `Import thất bại: ${result.error}`,
          'error'
        );
      }
    } catch (error) {
      console.error('[StorageManager] Import error:', error);
      window.notificationManager.show(`Lỗi khi import: ${error.message}`, 'error');
    }
  }

  mergeStorageData(currentData, importedData) {
    const merged = { ...currentData };

    if (importedData.theword_profiles) {
      if (!merged.theword_profiles) {
        merged.theword_profiles = {};
      }
      merged.theword_profiles = {
        ...merged.theword_profiles,
        ...importedData.theword_profiles
      };
    }

    if (importedData.theword_profiles_metadata) {
      if (!merged.theword_profiles_metadata) {
        merged.theword_profiles_metadata = {};
      }

      merged.theword_profiles_metadata = {
        ...merged.theword_profiles_metadata,
        ...importedData.theword_profiles_metadata
      };
    }
    for (const key in importedData) {
      if (key !== 'theword_profiles' && key !== 'theword_profiles_metadata') {
        merged[key] = importedData[key];
      }
    }

    return merged;
  }

  async clear(storageType) {
    const confirmed = await window.notificationManager.confirm(
      `Xóa toàn bộ ${storageType} storage?\n\nHành động này KHÔNG THỂ hoàn tác!\n\n`
    );

    if (!confirmed) return;

    try {
      await window.sessionFileStorage.clear();

      window.notificationManager.show(
        'Đã xóa session storage. Đang reload hệ thống...',
        'success'
      );

      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (error) {
      console.error('[StorageManager] Clear error:', error);
      window.notificationManager.show('Lỗi khi xóa', 'error');
    }
  }
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.storageManagerUI = new StorageManagerUI();
      window.storageManagerUI.init();
    });
  } else {
    window.storageManagerUI = new StorageManagerUI();
    window.storageManagerUI.init();
  }
}
