class PreviewHandler {
  constructor() {
    this.previewPath = null;
    this.currentData = null;
    this.currentOptions = null;
  }

  async showPreview(folderPath, fileName, formData, options) {
    try {
      const result = await window.ipcRenderer.invoke("generate-preview", {folderPath, fileName, formData, options});
      if (!result.success) {throw new Error(result.error || 'Không thể tạo preview');}
      this.previewPath = null;
      this.currentData = { folderPath, fileName, formData, options };
      this.openPreviewModal(result);
    } catch (error) {
      if (window.showError) {window.showError('Không thể tạo preview: ' + error.message);}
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
    if (previewContentEl && previewData.html) {previewContentEl.innerHTML = previewData.html;}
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
            <button class="btn btn-primary btn-confirm-export" onclick="window.previewHandler.confirmExport()">
              ✅ Xuất Word
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }

  async openPreviewFile() {
    if (window.showError) {
      window.showError('Chức năng mở file preview đã được tắt để tránh tạo file tạm không cần thiết. Vui lòng sử dụng "Xuất Word" để tạo file hoàn chỉnh.');
    }
  }

  async confirmExport() {
    if (!this.currentData) {
      if (window.showError) {window.showError('Không có dữ liệu để xuất');}
      return;
    }

    const exportData = {
      folderPath: this.currentData.folderPath,
      fileName: this.currentData.fileName,
      formData: this.currentData.formData,
      options: this.currentData.options
    };

    try {
      const modal = document.getElementById('previewModal');
      if (modal) {modal.style.display = 'none';}
      if (window.mainAppInstance) {window.mainAppInstance.showLoading();}

      const result = await window.ipcRenderer.invoke("export-single-document", {
        folderPath: exportData.folderPath,
        fileName: exportData.fileName,
        formData: exportData.formData,
        options: exportData.options
      });

      if (window.mainAppInstance) {window.mainAppInstance.hideLoading();}
      if (result.success) {
        if (window.saveStorage && typeof window.saveStorage === 'function') {await window.saveStorage();}
        
        if (window.profileManager) {
          const profileId = window.profileManager.getSelectedProfileId();
          if (profileId && profileId.commune && profileId.profile) {
            const profileData = window.profileManager.getSelectedProfile();
            if (profileData) {
              const groupMappings = {};
              const reusedGroupSources = window.stateManager?.getReusedGroupSources?.();
              
              if (reusedGroupSources && reusedGroupSources.size > 0) {
                reusedGroupSources.forEach((sourceInfo, groupKey) => {
                  const baseGroupKey = groupKey.replace(/_\d{8}_\d{6,9}$/, '');
                  
                  let foundSourceKey = null;
                  if (sourceInfo && sourceInfo.sourceGroupKey) {
                    const sourceBaseKey = sourceInfo.sourceGroupKey.replace(/_\d{8}_\d{6,9}$/, '');
                    
                    for (const [savedGroupKey, savedGroupData] of Object.entries(profileData)) {
                      const savedBaseKey = savedGroupKey.replace(/_\d{8}_\d{6,9}$/, '');
                      
                      if (savedBaseKey === sourceBaseKey) {
                        foundSourceKey = savedGroupKey;
                        break;
                      }
                    }
                    
                    if (foundSourceKey) {
                      groupMappings[baseGroupKey] = foundSourceKey;
                    }
                  } else {
                    for (const [savedGroupKey, savedGroupData] of Object.entries(profileData)) {
                      const savedBaseKey = savedGroupKey.replace(/_\d{8}_\d{6,9}$/, '');
                      
                      if (savedBaseKey === baseGroupKey) {
                        groupMappings[baseGroupKey] = savedGroupKey;
                        break;
                      }
                    }
                  }
                });
              } else {
                for (const [savedGroupKey, savedGroupData] of Object.entries(profileData)) {
                  if (savedGroupData && typeof savedGroupData === 'object' && 
                      !savedGroupData.fromProfile && !savedGroupData.sourceGroup) {
                    const baseGroupKey = savedGroupKey.replace(/_\d{8}_\d{6,9}$/, '');
                    groupMappings[baseGroupKey] = savedGroupKey;
                  }
                }
              }
              
              if (Object.keys(groupMappings).length > 0) {
                window.profileManager.trackWordFileUsage(
                  profileId.commune,
                  profileId.profile,
                  exportData.fileName,
                  groupMappings
                );
              }
            }
          }
        }
        
        // Tạo dữ liệu riêng cho lưu session (loại bỏ Ngay_Full mặc định)
        const sessionFormData = this.createSessionFormData(exportData.formData);
        
        if (window.sessionStorageManager && window.mainAppInstance) {
          const saved = window.sessionStorageManager.saveFormData(
            exportData.fileName,
            sessionFormData,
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
      if (window.mainAppInstance) {window.mainAppInstance.hideLoading();}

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

      if (window.mainAppInstance) {window.mainAppInstance.showError('Không thể tạo văn bản: ' + errorMessage);}
    } finally {
      await this.cleanupPreview();
    }
  }

  // Hàm helper để tạo dữ liệu cho session (loại bỏ Ngay_Full mặc định)
  createSessionFormData(formData) {
    const sessionData = { ...formData };
    
    // Kiểm tra và loại bỏ Ngay_Full nếu nó chỉ là giá trị mặc định
    if (sessionData.Ngay_Full) {
      const diaChi = sessionData.Dia_Chi ? sessionData.Dia_Chi.trim() : '';
      const ngay = sessionData.Ngay ? sessionData.Ngay.trim() : '';
      
      // Nếu không có Dia_Chi và Ngay thực sự thì loại bỏ Ngay_Full
      if (!diaChi && !ngay) {
        delete sessionData.Ngay_Full;
      }
    }
    
    return sessionData;
  }

  async closePreview() {
    const modal = document.getElementById('previewModal');
    if (modal) {modal.style.display = 'none';}
    await this.cleanupPreview();
  }

  async cleanupPreview() {
    this.previewPath = null;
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