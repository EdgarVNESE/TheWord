class PreviewHandler {
  constructor() {
    this.previewPath = null;
    this.currentData = null;
    this.currentOptions = null;
  }

  async showPreview(folderPath, fileName, formData, options) {
    try {

      const result = await window.ipcRenderer.invoke("generate-preview", {
        folderPath,
        fileName,
        formData,
        options
      });

      if (!result.success) {
        throw new Error(result.error || 'Không thể tạo preview');
      }

      this.previewPath = result.previewPath;
      this.currentData = { folderPath, fileName, formData, options };

      this.openPreviewModal(result);
    } catch (error) {
      if (window.showError) {
        window.showError('Không thể tạo preview: ' + error.message);
      }
      throw error;
    }
  }

  openPreviewModal(previewData) {
    const modal = document.getElementById('previewModal');
    if (!modal) {
      this.createPreviewModal();
      return this.openPreviewModal(previewData);
    }

    const fileNameEl = document.getElementById('previewFileName');
    const fileSizeEl = document.getElementById('previewFileSize');
    const previewContentEl = document.getElementById('previewContent');

    if (fileNameEl) fileNameEl.textContent = previewData.fileName || 'Văn bản';
    if (fileSizeEl) fileSizeEl.textContent = this.formatFileSize(previewData.fileSize || 0);
    
    if (previewContentEl && previewData.html) {
      previewContentEl.innerHTML = previewData.html;
    }

    modal.style.display = 'flex';
  }

  createPreviewModal() {
    const modalHTML = `
      <div id="previewModal" class="modal preview-modal" style="display: none;">
        <div class="modal-content preview-modal-content">
          <div class="modal-header preview-modal-header">
            <div class="preview-header-info">
              <h3 class="modal-title">📄 Xem trước văn bản</h3>
              <div class="preview-file-info">
                <span id="previewFileName" class="preview-filename">-</span>
                <span class="preview-separator">•</span>
                <span id="previewFileSize" class="preview-filesize">-</span>
              </div>
            </div>
            <button class="modal-close" onclick="window.previewHandler.closePreview()">&times;</button>
          </div>
          <div class="modal-body preview-modal-body">
            <div id="previewContent" class="preview-content">
              <div class="preview-loading">
                <div class="loading-spinner"></div>
                <p>Đang tải preview...</p>
              </div>
            </div>
          </div>
          <div class="modal-footer preview-modal-footer">
            <button class="btn btn-secondary" onclick="window.previewHandler.closePreview()">
              ❌ Đóng
            </button>
            <button class="btn btn-preview" onclick="window.previewHandler.openPreviewFile()">
              📂 Mở trong Word
            </button>
            <button class="btn btn-primary btn-confirm-export" onclick="window.previewHandler.confirmExport()">
              ✅ Xác nhận xuất file
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }

  async openPreviewFile() {
    if (!this.previewPath) {
      if (window.showError) {
        window.showError('Không tìm thấy file preview');
      }
      return;
    }

    try {
      const result = await window.ipcRenderer.invoke("open-file-path", this.previewPath);
      if (!result.success) {
        throw new Error(result.error || 'Không thể mở file');
      }
    } catch (error) {
      if (window.showError) {
        window.showError('Không thể mở file preview: ' + error.message);
      }
    }
  }

  async confirmExport() {
    if (!this.currentData) {
      if (window.showError) {
        window.showError('Không có dữ liệu để xuất');
      }
      return;
    }

    // Lưu currentData trước khi đóng modal
    const exportData = {
      folderPath: this.currentData.folderPath,
      fileName: this.currentData.fileName,
      formData: this.currentData.formData,
      options: this.currentData.options
    };

    try {
      // Đóng modal nhưng chưa cleanup data
      const modal = document.getElementById('previewModal');
      if (modal) {
        modal.style.display = 'none';
      }

      if (window.mainAppInstance) {
        window.mainAppInstance.showLoading();
      }

      const result = await window.ipcRenderer.invoke("export-single-document", {
        folderPath: exportData.folderPath,
        fileName: exportData.fileName,
        formData: exportData.formData,
        options: exportData.options
      });

      if (window.mainAppInstance) {
        window.mainAppInstance.hideLoading();
      }

      if (result.success) {
        if (window.saveStorage && typeof window.saveStorage === 'function') {
          await window.saveStorage();
        }

        if (window.sessionStorageManager && window.mainAppInstance) {
          const saved = window.sessionStorageManager.saveFormData(
            exportData.fileName,
            exportData.formData,
            window.stateManager.getReusedGroups(),
            window.stateManager.getReusedGroupSources(),
            window.mainAppInstance.currentConfig
          );
        }

        if (window.mainAppInstance) {
          window.mainAppInstance.lastExportedPath = result.outputPath;
          window.mainAppInstance.showSuccess('Văn bản đã được tạo thành công!');
        }
      } else {
        throw new Error(result.error || 'Export failed');
      }
    } catch (error) {
      if (window.mainAppInstance) {
        window.mainAppInstance.hideLoading();
      }

      let errorMessage = error.message;
      if (errorMessage.includes('EBUSY') || errorMessage.includes('resource busy or locked')) {
        errorMessage = 'File đang được mở bởi chương trình khác. Vui lòng đóng file và thử lại.';
      } else if (errorMessage.includes('ENOENT')) {
        errorMessage = 'Không tìm thấy file hoặc thư mục.';
      } else if (errorMessage.includes('EACCES') || errorMessage.includes('permission denied')) {
        errorMessage = 'Không có quyền truy cập file. Vui lòng kiểm tra quyền.';
      } else if (errorMessage.includes('EPERM')) {
        errorMessage = 'Thao tác không được phép. Vui lòng chạy với quyền Administrator.';
      }

      if (window.mainAppInstance) {
        window.mainAppInstance.showError('Không thể tạo văn bản: ' + errorMessage);
      }
    } finally {
      // Cleanup sau khi hoàn tất
      await this.cleanupPreview();
    }
  }

  async closePreview() {
    const modal = document.getElementById('previewModal');
    if (modal) {
      modal.style.display = 'none';
    }

    await this.cleanupPreview();
  }

  async cleanupPreview() {
    if (this.previewPath) {
      try {
        await window.ipcRenderer.invoke("delete-preview-file", this.previewPath);
      } catch (error) {
    
      }
      this.previewPath = null;
    }
    this.currentData = null;
    this.currentOptions = null;
  }

  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }
}

if (typeof window !== 'undefined') {
  window.PreviewHandler = PreviewHandler;
  window.previewHandler = new PreviewHandler();
}
