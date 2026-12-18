(function() {
  const BaseModal = window.BaseModal;
  if (!BaseModal) {return;}
  const ExcelLoadingModal = {
    abortController: null,
    show(message = 'Đang xử lý...', subtext = 'Vui lòng đợi trong giây lát', showCancelButton = true) {
      const existing = document.getElementById('excelLoadingModal');
      if (existing) existing.remove();
      this.abortController = new AbortController();
      const cancelButtonHTML = showCancelButton ? '<button class="excel-loading-cancel-btn" onclick="window.ExcelLoadingModal.cancel()">Hủy</button>' : '';
      const modalHTML = `
        <div id="excelLoadingModal" class="excel-loading-modal show">
          <div class="excel-loading-overlay"></div>
          <div class="excel-loading-content">
            <div class="excel-loading-spinner"></div>
            <div class="excel-loading-text">${message}</div>
            <div class="excel-loading-subtext">${subtext}</div>
            <div class="excel-loading-progress">
              <div class="excel-loading-progress-bar"></div>
            </div>
            ${cancelButtonHTML}
          </div>
        </div>
      `;
      
      document.body.insertAdjacentHTML('beforeend', modalHTML);
      const overlay = document.querySelector('.excel-loading-overlay');
      if (overlay) {
        overlay.addEventListener('click', (e) => {
          e.stopPropagation();
          e.preventDefault();
        });
      }
    },

    updateMessage(message, subtext) {
      const modal = document.getElementById('excelLoadingModal');
      if (modal) {
        const textEl = modal.querySelector('.excel-loading-text');
        const subtextEl = modal.querySelector('.excel-loading-subtext');
        if (textEl) textEl.textContent = message;
        if (subtext && subtextEl) subtextEl.textContent = subtext;
      }
    },

    updateProgress(percent) {
      const modal = document.getElementById('excelLoadingModal');
      if (modal) {
        const progressBar = modal.querySelector('.excel-loading-progress-bar');
        if (progressBar) {
          progressBar.style.width = `${percent}%`;
        }
      }
    },

    cancel() {
      if (this.abortController) { this.abortController.abort();}
      this.hide();
      if (typeof showError === 'function') { showError('Đã hủy thao tác');}
    },

    hide() {
      const modal = document.getElementById('excelLoadingModal');
      if (modal) {
        modal.classList.remove('show');
        setTimeout(() => modal.remove(), 300);
      }
      this.abortController = null;
    },

    getAbortSignal() { return this.abortController ? this.abortController.signal : null;},
    isAborted() { return this.abortController ? this.abortController.signal.aborted : false;}
  };

  window.ExcelLoadingModal = ExcelLoadingModal;

  class FileManager extends BaseModal {
    constructor() {
      super({
        modalId: 'fileManagerModal',
        modalClass: 'file-manager-modal',
        title: '📄 Quản lý File Word'
      });
      this.folders = [];
      this.selectedFolder = null;
      this.files = [];
    }

    getHeaderActionsHTML() {
      return `<button class="file-manager-info-btn" id="showPlaceholderInfoBtn" title="Xem danh sách trường dữ liệu">📋</button>`;
    }

    setupHeaderActions() {
      const infoBtn = this.querySelector('#showPlaceholderInfoBtn');
      if (infoBtn) {
        this.addEventListener(infoBtn, 'click', () => this.showBaseConfigFields());
      }
    }

    async onInit() {
      this.selectedFolder = null;
      this.files = [];
      
      await this.loadFolders();
      this.renderFolderList();
      const lastFolderName = localStorage.getItem('lastSelectedFolder');
      if (lastFolderName && this.folders.some(f => f.name === lastFolderName)) {
        await this.selectFolder(lastFolderName);
      }
    }

    async loadFolders() {
      try {
        const config = await window.ipcRenderer.invoke("load-main-config");
        if (config && config.folders) {
          this.folders = config.folders;
        } else {
          this.folders = [];
        }
      } catch (error) {
        this.folders = [];
      }
    }

    async loadFilesInFolder(folderPath) {
      try {
        const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
        const fullPath = window.joinTemplatePath(templatesRoot, folderPath);
        const files = await window.ipcRenderer.invoke("get-files-in-folder", fullPath);
        return files;
      } catch (error) {
        return [];
      }
    }

    getModalBodyHTML() {
      return `
        <div class="file-manager-content">
          <div class="file-manager-sidebar">
            <div class="file-manager-sidebar-header"><h3>Folders</h3></div>
            <div id="folderListContainer" class="folder-list-container"><!-- Danh sách thư mục sẽ được hiển thị tại đây --></div>
          </div>
          <div class="file-manager-main">
            <div class="file-manager-main-header">
              <h3 id="currentFolderName">Chọn folder</h3>
              <button id="addFileBtn" class="file-add-btn" disabled>➕ Thêm file</button>
            </div>
            <div id="fileListContainer" class="file-list-container">
              <div class="file-empty-state">
                <div class="file-empty-state-icon">📁</div>
                <p>Chọn folder từ danh sách bên trái</p>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    setupCustomEventListeners() {
      const addFileBtn = this.querySelector('#addFileBtn');
      if (addFileBtn) {this.addEventListener(addFileBtn, 'click', () => this.handleAddFile());}
      const folderContainer = this.querySelector('#folderListContainer');
      if (folderContainer) {
        this.addDelegatedListener(folderContainer, '.folder-list-item', 'click', function(e) {
          const folderName = this.getAttribute('data-folder-name');
          if (folderName) { window.fileManager.selectFolder(folderName);}
        });
      }

      const fileContainer = this.querySelector('#fileListContainer');
      if (fileContainer) {
        this.addDelegatedListener(fileContainer, '.file-config-btn', 'click', function(e) {
          const fileName = this.getAttribute('data-file-name');
          if (fileName) { window.fileManager.handleConfigFile(fileName);}
        });

        this.addDelegatedListener(fileContainer, '.file-open-btn', 'click', function(e) {
          const fileName = this.getAttribute('data-file-name');
          if (fileName) { window.fileManager.handleOpenFile(fileName);}
        });

        this.addDelegatedListener(fileContainer, '.file-delete-btn', 'click', function(e) {
          const fileName = this.getAttribute('data-file-name');
          if (fileName) { window.fileManager.handleDeleteFile(fileName);}
        });

        this.addDelegatedListener(fileContainer, '.file-export-excel-btn', 'click', function(e) {
          const fileName = this.getAttribute('data-file-name');
          if (fileName) { window.fileManager.handleExportExcel(fileName);}
        });
        
        this.addDelegatedListener(fileContainer, '.file-item-name', 'dblclick', function(e) {
          const fileCard = this.closest('.file-item-card');
          if (fileCard) {
            const fileName = fileCard.querySelector('.file-open-btn')?.getAttribute('data-file-name');
            if (fileName) { window.fileManager.handleRenameFile(fileName, this);}
          }
        });
      }
    }

    onCleanup() {
      this.selectedFolder = null;
      this.files = [];
    }

    renderFolderList() {
      const container = document.getElementById('folderListContainer');
      if (!container) return;
      if (this.folders.length === 0) {
        container.innerHTML = `
          <div class="folder-empty-state">
            <p>Không có folder nào</p>
          </div>
        `;
        return;
      }

      const html = this.folders.map(folder => {
        const isSelected = this.selectedFolder && this.selectedFolder.name === folder.name;
        return `
          <div class="folder-list-item ${isSelected ? 'selected' : ''}" data-folder-name="${folder.name}">
            <div class="folder-list-icon">${folder.icon || '📁'}</div>
            <div class="folder-list-info">
              <div class="folder-list-name">${folder.name}</div>
              <div class="folder-list-desc">${folder.description || ''}</div>
            </div>
          </div>
        `;
      }).join('');
      container.innerHTML = html;
    }

    async selectFolder(folderName) {
      const folder = this.folders.find(f => f.name === folderName);
      if (!folder) return;
      this.selectedFolder = folder;
      this.files = await this.loadFilesInFolder(folder.path);
      this.renderFolderList();
      this.renderFileList();
      localStorage.setItem('lastSelectedFolder', folderName);
      const addBtn = document.getElementById('addFileBtn');
      if (addBtn) addBtn.disabled = false;
      const headerName = document.getElementById('currentFolderName');
      if (headerName) headerName.textContent = folder.name;
    }

    renderFileList() {
      const container = document.getElementById('fileListContainer');
      if (!container) return;
      if (!this.selectedFolder) {
        container.innerHTML = `
          <div class="file-empty-state">
            <div class="file-empty-state-icon">📁</div>
            <p>Chọn folder từ danh sách bên trái</p>
          </div>
        `;
        return;
      }

      if (this.files.length === 0) {
        container.innerHTML = `
          <div class="file-empty-state">
            <div class="file-empty-state-icon">📄</div>
            <p>Chưa có file nào trong folder này</p>
            <p class="file-empty-hint">Nhấn "Thêm file" để thêm file Word</p>
          </div>
        `;
        return;
      }

      const html = this.files.map(fileName => {
        return `
          <div class="file-item-card">
            <div class="file-item-icon">📄</div>
            <div class="file-item-info">
              <div class="file-item-name">${fileName}</div>
            </div>
            <div class="file-item-actions">
              <button class="file-item-btn file-config-btn" data-file-name="${fileName}">⚙️</button>
              <button class="file-item-btn file-export-excel-btn" data-file-name="${fileName}">📊</button>
              <button class="file-item-btn file-open-btn" data-file-name="${fileName}">📖</button>
              <button class="file-item-btn file-delete-btn" data-file-name="${fileName}">🗑️</button>
            </div>
          </div>
        `;
      }).join('');
      container.innerHTML = html;
    }

    async handleAddFile() {
      if (!this.selectedFolder) {
        showError('Vui lòng chọn folder trước');
        return;
      }

      try {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.docx';
        input.multiple = false;
        input.onchange = async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          if (!file.name.endsWith('.docx')) {
            showError(`Định dạng file không hợp lệ\n\nChỉ chấp nhận file Word định dạng .docx\n\nFile được chọn: ${file.name}`);
            return;
          }

          const maxSize = 10 * 1024 * 1024; 
          if (file.size > maxSize) {
            showError(`File quá lớn\n\nFile "${file.name}" có kích thước ${(file.size / 1024 / 1024).toFixed(2)}MB\n\nKích thước tối đa: 10MB`);
            return;
          }

          try {
            const arrayBuffer = await file.arrayBuffer();
            const buffer = Array.from(new Uint8Array(arrayBuffer));
            let tempPath = null;
            try {
              tempPath = await window.ipcRenderer.invoke('save-temp-file', {buffer: buffer, fileName: file.name});
            } catch (tempError) {
              throw new Error(`Không thể lưu file tạm: ${tempError.message}`);
            }
            if (!tempPath) { throw new Error('Không nhận được đường dẫn file tạm từ hệ thống');}
            await this.showConfigWizard(file.name, tempPath);
          } catch (error) {
            showError(`Không thể thêm file\n\n${error.message}\n\nVui lòng thử lại.`);
          }
        };
        input.click();
      } catch (error) {
        showError(`Đã xảy ra lỗi\n\n${error.message}\n\nVui lòng thử lại.`);
      }
    }

    async handleOpenFile(fileName) {
      if (!this.selectedFolder || !this.selectedFolder.path) {
        showError('Vui lòng chọn folder trước');
        return;
      }
      try {
        const path = require('path');
        const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
        const filePath = path.join(window.joinTemplatePath(templatesRoot, this.selectedFolder.path), fileName);
        await window.ipcRenderer.invoke('open-file-path', filePath);
      } catch (error) {
        showError('Không thể mở file');
      }
    }

    async handleConfigFile(fileName) {
      if (!this.selectedFolder || !this.selectedFolder.path) {
        showError('Vui lòng chọn folder trước');
        return;
      }

      try {
        const path = require('path');
        const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
        const folderPath = window.joinTemplatePath(templatesRoot, this.selectedFolder.path);
        const selectedFolderName = this.selectedFolder.name; // Lưu trước khi async
        
        const filePath = path.join(folderPath, fileName);
        const analyzer = new window.PlaceholderAnalyzer();
        const analysis = await analyzer.analyzePlaceholders(filePath);
        
        if (!analysis || !analysis.placeholders || analysis.placeholders.length === 0) {
          showWarning('File này không có placeholder nào để cấu hình');
          return;
        }

        const placeholders = analysis.placeholders;
        if (window.clearConfigCache && typeof window.clearConfigCache === 'function') {
          window.clearConfigCache(folderPath);
        }
        let finalMergedConfig = await window.loadFolderConfig(folderPath, true);
        if (!finalMergedConfig) {
          showError('Không thể tải cấu hình folder');
          return;
        }

        if (placeholders && placeholders.length > 0 && finalMergedConfig) {
          const detector = new window.PlaceholderDetector();
          const detectionResult = detector.detectNewPlaceholders(placeholders, finalMergedConfig);
          if (detectionResult.hasNewPlaceholders) {
            const shouldAddNew = await new Promise((resolve) => {
              showConfirm(
                `Phát hiện ${detectionResult.newPlaceholders.length} placeholder mới trong file "${fileName}"!\n\nBạn có muốn thêm vào hệ thống không?\n\n${detectionResult.newPlaceholders.slice(0, 5).join(', ')}${detectionResult.newPlaceholders.length > 5 ? '...' : ''}`,
                () => resolve(true),
                () => resolve(false)
              );
            });
            
            if (shouldAddNew) {
              const placeholderConfigWizard = window.placeholderConfigWizard;
              const placeholderConfigs = await placeholderConfigWizard.open(
                detectionResult.newPlaceholders,
                finalMergedConfig
              );
              
              if (placeholderConfigs) {
                try {
                  await window.ipcRenderer.invoke('write-base-config', placeholderConfigs);
                  showSuccess(`Đã thêm ${detectionResult.newPlaceholders.length} placeholder mới vào baseConfig.json!`);
                  if (window.clearConfigCache) { window.clearConfigCache();}
                  finalMergedConfig = await window.loadFolderConfig(folderPath, true);
                  const configManager = window.configManager;
                  const folderConfigOnly = await configManager.readConfig(folderPath);
                  if (folderConfigOnly && folderConfigOnly.templates) {
                    const templateEntry = folderConfigOnly.templates.find(t => t.filename === fileName);
                    if (templateEntry) {
                      let needUpdate = false;
                      const newGroups = new Set(templateEntry.groups || []);
                      const newPlaceholders = { ...templateEntry.placeholders };
                      const suggestionResult = analyzer.suggestSubgroupMapping(placeholders, finalMergedConfig);
                      const placeholderToSubgroup = suggestionResult.placeholderToSubgroup || {};
                      Object.keys(placeholderConfigs).forEach(placeholderName => {
                        const config = placeholderConfigs[placeholderName];
                        const schema = config.schema;
                        if (!schema) return;
                        const mapping = placeholderToSubgroup[placeholderName];
                        if (!mapping) return;
                        const groupId = mapping.group;
                        const subgroupId = mapping.subgroup;
                        if (!groupId || !subgroupId) return;
                        if (!newGroups.has(groupId)) {
                          newGroups.add(groupId);
                          needUpdate = true;
                        }
                        if (!newPlaceholders[groupId]) { newPlaceholders[groupId] = [];}
                        if (!newPlaceholders[groupId].includes(subgroupId)) {
                          newPlaceholders[groupId].push(subgroupId);
                          needUpdate = true;
                        }
                      });
                      
                      if (needUpdate) {
                        templateEntry.groups = Array.from(newGroups);
                        templateEntry.placeholders = newPlaceholders;
                        await configManager.writeConfig(folderPath, folderConfigOnly);
                        showInfo('Đã cập nhật cấu hình template trong config.json');
                      }
                    }
                  }
                } catch (error) {
                  console.error('Error adding to baseConfig:', error);
                  showWarning(`Không thể thêm placeholder mới vào baseConfig.json.\n\nLỗi: ${error.message}`);
                }
              }
            }
          }
        }

        const generator = new window.ConfigGenerator();
        const templateEntry = generator.generateTemplateEntry(fileName, analysis, finalMergedConfig);
        
        if (!templateEntry || typeof templateEntry !== 'object') {
          showError('Không thể tạo cấu hình template');
          return;
        }

        const autoCreatedSubgroups = templateEntry._metadata?.autoCreatedSubgroups || [];
        const wizard = window.configWizard;
        const result = await wizard.open(fileName, templateEntry, autoCreatedSubgroups, folderPath, finalMergedConfig);
        
        if (result) {
          const { templateEntry: updatedTemplateEntry } = result;
          const newTemplateName = updatedTemplateEntry.name;
          const currentFileNameWithoutExt = fileName.replace(/\.[^/.]+$/, '');
          let newFileName = fileName;
          let needsRename = false;
          if (newTemplateName && newTemplateName !== currentFileNameWithoutExt) {
            const fileExt = fileName.match(/\.[^/.]+$/)?.[0] || '.docx';
            newFileName = newTemplateName + fileExt;
            updatedTemplateEntry.filename = newFileName;
            needsRename = true;
          }
          
          if (needsRename) {
            try {
              const oldFilePath = path.join(folderPath, fileName);
              const newFilePath = path.join(folderPath, newFileName);
              await window.ipcRenderer.invoke('rename-file', { oldPath: oldFilePath, newPath: newFilePath });
              if (window.profileManager) {
                const metadata = window.profileManager.getProfileMetadata();
                let hasChanges = false;
                Object.keys(metadata).forEach(commune => {
                  Object.keys(metadata[commune]).forEach(profileName => {
                    const profileMeta = metadata[commune][profileName];
                    if (profileMeta.wordFiles && profileMeta.wordFiles[fileName]) {
                      profileMeta.wordFiles[newFileName] = profileMeta.wordFiles[fileName];
                      delete profileMeta.wordFiles[fileName];
                      hasChanges = true;
                    }
                  });
                });
                if (hasChanges) {
                  window.fileStorage?.session?.setItemSync('theword_profiles_metadata', metadata);
                  if (window.clearBCNBNCNCache) {
                    window.clearBCNBNCNCache();
                  }
                }
              }
            } catch (renameError) {
              showError(`Không thể đổi tên file: ${renameError.message}`);
              return;
            }
          }
          
          const configManager = window.configManager;
          const config = await configManager.readConfig(folderPath);
          if (config && config.templates) {
            const existingIndex = config.templates.findIndex(t => t.filename === fileName);
            if (existingIndex !== -1) {
              config.templates[existingIndex] = updatedTemplateEntry;
            } else {
              config.templates.push(updatedTemplateEntry);
            }
            await configManager.writeConfig(folderPath, config);
          }
          
          if (this.selectedFolder && this.selectedFolder.path) {
            this.files = await this.loadFilesInFolder(this.selectedFolder.path);
            this.renderFileList();
            window.dispatchEvent(new CustomEvent('templates-updated', { detail: { folderName: this.selectedFolder.name } }));
          } else {
            window.dispatchEvent(new CustomEvent('templates-updated', { detail: { folderName: selectedFolderName } }));
          }
          
          showSuccess('Đã lưu cấu hình template thành công!');
        }
      } catch (error) {
        console.error('Error in handleConfigFile:', error);
        showError(`Không thể cấu hình file: ${error.message}`);
      }
    }

    async addPlaceholdersToBaseConfig(placeholderConfigs) {await window.ipcRenderer.invoke('write-base-config', placeholderConfigs);}
    async deleteFieldFromBaseConfig(schemaName, fieldName) {await window.ipcRenderer.invoke('delete-field-from-base-config', { schemaName, fieldName });}
    async updateFieldInBaseConfig(schemaName, fieldName, updatedField) {await window.ipcRenderer.invoke('update-field-in-base-config', { schemaName, fieldName, updatedField });}

    async showEditFieldModal(schemaName, fieldName, parentCloseCallback) {
      try {
        const baseConfig = await window.ipcRenderer.invoke('read-base-config');
        if (!baseConfig || !baseConfig.fieldSchemas || !baseConfig.fieldSchemas[schemaName]) {
          showError('Không thể tải cấu hình trường');
          return;
        }
        
        const schema = baseConfig.fieldSchemas[schemaName];
        const field = schema.fields.find(f => f.name === fieldName);
        if (!field) {
          showError('Không tìm thấy trường dữ liệu');
          return;
        }

        const editModalHTML = `
          <div class="edit-field-modal" id="editFieldModal">
            <div class="edit-field-modal-overlay"></div>
            <div class="edit-field-modal-content">
              <div class="edit-field-modal-header">
                <h3>✏️ Chỉnh sửa: ${fieldName}</h3>
                <button class="edit-field-modal-close" id="closeEditFieldBtn" type="button">&times;</button>
              </div>
              <div class="edit-field-modal-body">
                <div class="edit-field-form">
                  <div class="edit-field-row">
                    <div class="edit-field-group">
                      <label>Tên trường <span class="required-mark">*</span></label>
                      <input type="text" id="editFieldName" class="edit-field-input" value="${field.name}" readonly disabled />
                    </div>
                    
                    <div class="edit-field-group">
                      <label>Nhãn hiển thị <span class="required-mark">*</span></label>
                      <input type="text" id="editFieldLabel" class="edit-field-input" value="${field.label || ''}" placeholder="Nhập nhãn..." />
                    </div>
                  </div>
                  
                  <div class="edit-field-row">
                    <div class="edit-field-group">
                      <label>Loại dữ liệu</label>
                      <select id="editFieldType" class="edit-field-input">
                        <option value="text" ${field.type === 'text' ? 'selected' : ''}>Văn bản</option>
                        <option value="number" ${field.type === 'number' ? 'selected' : ''}>Số</option>
                        <option value="date" ${field.type === 'date' ? 'selected' : ''}>Ngày tháng năm</option>
                        <option value="date_vn_legal" ${field.type === 'date_vn_legal' ? 'selected' : ''}>Ngày công văn + TXT chữ</option>
                        <option value="datetime" ${field.type === 'datetime' ? 'selected' : ''}>Ngày giờ</option>
                        <option value="textarea" ${field.type === 'textarea' ? 'selected' : ''}>Văn bản dài</option>
                        <option value="select" ${field.type === 'select' ? 'selected' : ''}>Lựa chọn cố định</option>
                        <option value="select-or-textarea" ${field.type === 'select-or-textarea' ? 'selected' : ''}>Danh sách lựa chọn động</option>
                        <option value="address-select" ${field.type === 'address-select' ? 'selected' : ''}>Địa chỉ</option>
                        <option value="currency" ${field.type === 'currency' ? 'selected' : ''}>Tiền tệ</option>
                        <option value="compass" ${field.type === 'compass' ? 'selected' : ''}>Diện tích (m²)</option>
                        <option value="land_price_ref" ${field.type === 'land_price_ref' ? 'selected' : ''}>Địa chỉ từ bảng giá đất</option>
                        <option value="land_type" ${field.type === 'land_type' ? 'selected' : ''}>Loại đất</option>
                        <option value="land_type_size" ${field.type === 'land_type_size' ? 'selected' : ''}>Loại đất kèm diện tích</option>
                        <option value="land_type_detail" ${field.type === 'land_type_detail' ? 'selected' : ''}>Loại đất chi tiết</option>
                      </select>
                    </div>
                    
                    <div class="edit-field-group">
                      <label>Placeholder</label>
                      <input type="text" id="editFieldPlaceholder" class="edit-field-input" value="${field.placeholder || ''}" placeholder="Nhập placeholder..." />
                    </div>
                  </div>
                  
                  <div id="editFieldOptionsGroup" class="edit-field-options-container" style="display: ${field.options ? 'block' : 'none'};">
                    <label class="edit-field-options-label">Các lựa chọn (mỗi dòng một tùy chọn)</label>
                    <textarea id="editFieldOptions" class="edit-field-input edit-field-options-textarea" rows="4" placeholder="Mỗi dòng 1 tùy chọn">${field.options ? field.options.join('\n') : ''}</textarea>
                  </div>
                  
                  <div class="edit-field-row">
                    <div class="edit-field-group">
                      <label>Dấu chấm khi để trống</label>
                      <input type="text" id="editFieldDotPlaceholder" class="edit-field-input" value="${field.dotPlaceholder || ''}" placeholder="........................" />
                    </div>
                    
                    <div class="edit-field-group edit-field-checkbox-group">
                      <label style="margin-bottom: 8px;">Tùy chọn khác</label>
                      <label class="edit-field-checkbox-label">
                        <input type="checkbox" id="editFieldRequired" ${field.required ? 'checked' : ''} />
                        <span>Bắt buộc nhập</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
              <div class="edit-field-modal-footer">
                <button class="edit-field-btn edit-field-btn-danger" id="deleteFieldBtn">
                  🗑️ Xóa
                </button>
                <div style="flex: 1;"></div>
                <button class="edit-field-btn edit-field-btn-secondary" id="cancelEditFieldBtn">Hủy</button>
                <button class="edit-field-btn edit-field-btn-primary" id="saveEditFieldBtn">
                  💾 Lưu
                </button>
              </div>
            </div>
          </div>
        `;

        document.body.insertAdjacentHTML('beforeend', editModalHTML);
        const editModal = document.getElementById('editFieldModal');
        editModal.style.display = 'flex';
        const typeSelect = document.getElementById('editFieldType');
        const optionsGroup = document.getElementById('editFieldOptionsGroup');
        typeSelect.addEventListener('change', () => {
          const selectedType = typeSelect.value;
          if (selectedType === 'select' || selectedType === 'select-or-textarea' || selectedType === 'htsd_custom') {
            optionsGroup.style.display = 'block';
          } else {
            optionsGroup.style.display = 'none';
          }
        });

        const closeEditModal = () => {
          editModal.style.display = 'none';
          setTimeout(() => {if (editModal && editModal.parentNode) {editModal.remove();}}, 300);
        };

        const closeBtn = document.getElementById('closeEditFieldBtn');
        const cancelBtn = document.getElementById('cancelEditFieldBtn');
        if (closeBtn) {closeBtn.addEventListener('click', closeEditModal);}
        if (cancelBtn) {cancelBtn.addEventListener('click', closeEditModal);}
        editModal.querySelector('.edit-field-modal-overlay').addEventListener('click', closeEditModal);

        const deleteBtn = document.getElementById('deleteFieldBtn');
        if (deleteBtn) {
          deleteBtn.addEventListener('click', async () => {
            showConfirm(
              `Xác nhận xóa trường "${fieldName}"?\n\nTrường này sẽ bị xóa khỏi hệ thống.`,
              async () => {
                try {
                  await this.deleteFieldFromBaseConfig(schemaName, fieldName);
                  showInfo(`Đã xóa trường "${fieldName}"`);
                  closeEditModal();
                  if (parentCloseCallback) {parentCloseCallback();}
                  if (window.clearConfigCache) {window.clearConfigCache();}
                  if (window.selectedTemplates && window.selectedTemplates.length > 0 && window.updateForm) {await window.updateForm();}
                  setTimeout(() => this.showBaseConfigFields(), 300);
                } catch (error) {
                  showError(`Không thể xóa trường: ${error.message}`);
                }
              },
              () => {}
            );
          });
        }

        const saveBtn = document.getElementById('saveEditFieldBtn');
        if (saveBtn) {
          saveBtn.addEventListener('click', async () => {
            const labelInput = document.getElementById('editFieldLabel');
            const typeInput = document.getElementById('editFieldType');
            const optionsInput = document.getElementById('editFieldOptions');
            const placeholderInput = document.getElementById('editFieldPlaceholder');
            const dotPlaceholderInput = document.getElementById('editFieldDotPlaceholder');
            const requiredInput = document.getElementById('editFieldRequired');

            const label = labelInput.value.trim();
            if (!label) {
              showError('Nhãn hiển thị không được để trống');
              labelInput.focus();
              return;
            }

            const updatedField = {
              name: field.name,
              label: label,
              type: typeInput.value
            };

            if (field.order !== undefined) {
              updatedField.order = field.order;
            }

            const placeholderValue = placeholderInput.value.trim();
            if (placeholderValue) {
              updatedField.placeholder = placeholderValue;
            }

            const dotPlaceholderValue = dotPlaceholderInput.value.trim();
            if (dotPlaceholderValue) {
              updatedField.dotPlaceholder = dotPlaceholderValue;
            }

            if (requiredInput.checked) {
              updatedField.required = true;
            }

            const selectedType = typeInput.value;
            if (selectedType === 'select' || selectedType === 'select-or-textarea' || selectedType === 'htsd_custom') {
              const optionsText = optionsInput.value.trim();
              if (optionsText) {
                updatedField.options = optionsText.split('\n').map(o => o.trim()).filter(o => o);
              }
            }

            try {
              await this.updateFieldInBaseConfig(schemaName, fieldName, updatedField);
              showSuccess(`Đã cập nhật trường "${fieldName}"`);
              closeEditModal();
              if (parentCloseCallback) {parentCloseCallback();}
              if (window.clearConfigCache) {window.clearConfigCache();}
              if (window.selectedTemplates && window.selectedTemplates.length > 0 && window.updateForm) {await window.updateForm();}
              setTimeout(() => this.showBaseConfigFields(), 300);
            } catch (error) {
              showError(`Không thể cập nhật trường: ${error.message}`);
            }
          });
        }

      } catch (error) {
        showError(`Không thể mở modal chỉnh sửa: ${error.message}`);
      }
    }
    async showConfigWizard(fileName, tempFilePath) {
          try {
            if (!this.selectedFolder || !this.selectedFolder.path) {
              showError('Vui lòng chọn folder trước');
              await this.cleanupTempFile(tempFilePath);
              return;
            }
            const selectedFolder = this.selectedFolder;
            const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
            const folderPath = window.joinTemplatePath(templatesRoot, selectedFolder.path);
            const filePath = tempFilePath;
            if (!tempFilePath) { throw new Error('Temp file path is missing');}
            const analyzer = new window.PlaceholderAnalyzer();
            const analysis = await analyzer.analyzePlaceholders(filePath);
            if (!analysis.placeholders || analysis.placeholders.length === 0) {
              showConfirm(
                `Cảnh báo: File không có placeholder\n\nFile "${fileName}" không chứa placeholder nào.\n\nBạn có muốn tiếp tục tạo cấu hình không?`,
                () => {},
                () => {showInfo('Đã hủy thêm file'); return;}
              );
              await this.cleanupTempFile(tempFilePath);
              return;
            }

            const configManager = window.configManager;
            let existingConfig = null;

            try {
              existingConfig = await configManager.readConfig(folderPath);
            } catch (error) {
              showError(`Không tìm thấy config.json\n\nKhông tìm thấy file config.json trong folder "${this.selectedFolder.name}".\n\nVui lòng tạo config.json trước khi thêm file Word.\n\nChi tiết: ${error.message}`);
              await this.cleanupTempFile(tempFilePath);
              return;
            }

            if (!existingConfig) {
              showError(`Config không hợp lệ\n\nFile config.json trong folder "${this.selectedFolder.name}" không hợp lệ hoặc rỗng.\n\nVui lòng kiểm tra lại file config.json.`);
              await this.cleanupTempFile(tempFilePath);
              return;
            }

            const mergedConfig = await window.loadFolderConfig(folderPath, true);
            if (!mergedConfig || !mergedConfig.groups || !Array.isArray(mergedConfig.groups)) {
              showError(`Config không đầy đủ\n\nKhông thể load cấu hình từ baseConfig.\n\nVui lòng kiểm tra file baseConfig.json.`);
              await this.cleanupTempFile(tempFilePath);
              return;
            }

            const detector = new window.PlaceholderDetector();
            const detectionResult = detector.detectNewPlaceholders(analysis.placeholders, mergedConfig);
            if (detectionResult.hasNewPlaceholders) {
              const placeholderConfigWizard = window.placeholderConfigWizard;
              const placeholderConfigs = await placeholderConfigWizard.open(detectionResult.newPlaceholders, mergedConfig);
              if (!placeholderConfigs) {
                showInfo('Đã hủy cấu hình placeholder mới');
                await this.cleanupTempFile(tempFilePath);
                return;
              }

              try {
                await this.addPlaceholdersToBaseConfig(placeholderConfigs);
                showSuccess(`Đã thêm ${detectionResult.newPlaceholders.length} placeholder mới vào baseConfig.json!`);
                if (window.clearConfigCache) {window.clearConfigCache();}
              } catch (error) {
                console.error('Lỗi khi thêm vào baseConfig:', error);
                showWarning(`Phát hiện ${detectionResult.newPlaceholders.length} placeholder mới nhưng không thể tự động thêm vào baseConfig.json.\n\nLỗi: ${error.message}\n\nVui lòng thêm thủ công.`);
              }
            }

            const existingTemplate = existingConfig.templates?.find(t => t.filename === fileName);
            if (existingTemplate) {
              const shouldContinue = await new Promise((resolve) => {
                showConfirm(
                  `Cảnh báo: File đã tồn tại\n\nFile "${fileName}" đã có cấu hình trong config.json.\n\nBạn có muốn cập nhật cấu hình hiện tại không?`,
                  () => resolve(true),
                  () => resolve(false)
                );
              });

              if (!shouldContinue) {
                showInfo('Đã giữ nguyên cấu hình cũ');
                if (this.selectedFolder && this.selectedFolder.path) {
                  this.files = await this.loadFilesInFolder(this.selectedFolder.path);
                  this.renderFileList();
                }
                await this.cleanupTempFile(tempFilePath);
                return;
              }
            }

            let finalAnalysis = analysis;
            let finalMergedConfig = mergedConfig;
            if (detectionResult.hasNewPlaceholders) {
              finalMergedConfig = await window.loadFolderConfig(folderPath, true);
              const reAnalyzer = new window.PlaceholderAnalyzer();
              finalAnalysis = await reAnalyzer.analyzePlaceholders(filePath);
              if (!finalAnalysis || !finalAnalysis.placeholders || finalAnalysis.placeholders.length === 0) {finalAnalysis = analysis;}
            }

            const generator = new window.ConfigGenerator();
            if (!finalAnalysis || typeof finalAnalysis !== 'object') { throw new Error('Invalid analysis result from PlaceholderAnalyzer');}
            const templateEntry = generator.generateTemplateEntry(fileName, finalAnalysis, finalMergedConfig);
            if (!templateEntry || typeof templateEntry !== 'object') { throw new Error('Failed to generate template entry');}
            const autoCreatedSubgroups = templateEntry._metadata?.autoCreatedSubgroups || []; 
            const wizard = window.configWizard;
            const result = await wizard.open(fileName, templateEntry, autoCreatedSubgroups, folderPath, finalMergedConfig);

            if (result) {
              const { templateEntry: updatedTemplateEntry } = result;
              let fileCopied = false;
              let targetFilePath = null;
              let oldFilePath = null;
              let newFileName = fileName;
              const newTemplateName = updatedTemplateEntry.name;
              const currentFileNameWithoutExt = fileName.replace(/\.[^/.]+$/, '');
              
              if (newTemplateName && newTemplateName !== currentFileNameWithoutExt) {
                const fileExt = fileName.match(/\.[^/.]+$/)?.[0] || '.docx';
                newFileName = newTemplateName + fileExt;
                updatedTemplateEntry.filename = newFileName;
              }
              
              try {
                const path = require('path');
                const targetFolder = window.joinTemplatePath(templatesRoot, selectedFolder.path);
                let finalFileName = null;
                try {
                  finalFileName = await window.ipcRenderer.invoke('copy-file-to-folder', {sourcePath: tempFilePath, targetFolder: targetFolder, fileName: newFileName});
                  fileCopied = true;
                  targetFilePath = path.join(targetFolder, finalFileName);
                  if (newFileName !== fileName) {
                    oldFilePath = path.join(targetFolder, fileName);
                    try {
                      const fs = require('fs');
                      if (fs.existsSync(oldFilePath)) { fs.unlinkSync(oldFilePath);}
                    } catch (deleteError) {
                      console.warn('Không thể xóa tệp cũ:', deleteError);
                    }
                  }
                  await this.cleanupTempFile(tempFilePath);
                } catch (copyError) {
                  throw new Error(`Không thể copy file vào folder: ${copyError.message}`);
                }
                if (!finalFileName) { throw new Error('Copy file thất bại: Không nhận được tên file từ hệ thống');}
                const existingTemplateIndex = existingConfig.templates.findIndex(t => t.filename === fileName);
                if (existingTemplateIndex !== -1) {
                  existingConfig.templates[existingTemplateIndex] = updatedTemplateEntry;
                } else {
                  existingConfig.templates.push(updatedTemplateEntry);
                }

                await configManager.writeConfig(folderPath, existingConfig);
                this.files = await this.loadFilesInFolder(selectedFolder.path);
                this.renderFileList();
                window.dispatchEvent(new CustomEvent('templates-updated', { detail: { folderName: selectedFolder.name } }));
                showSuccess(`File "${fileName}" đã được thêm và cấu hình thành công!`);
              } catch (error) {
                if (fileCopied && targetFilePath) {
                  try {
                    const fs = require('fs');
                    if (fs.existsSync(targetFilePath)) {fs.unlinkSync(targetFilePath);}
                  } catch (deleteError) {}
                }
                let errorMessage = '❌ Lỗi: Không thể lưu file\n\n';
                if (error.message.includes('copy file')) {
                  errorMessage += `Không thể copy file "${fileName}" vào folder.\n\n`;
                  errorMessage += 'Nguyên nhân có thể:\n';
                  errorMessage += '- File đang được mở bởi ứng dụng khác\n';
                  errorMessage += '- Không có quyền ghi vào folder\n';
                  errorMessage += '- Không đủ dung lượng đĩa\n\n';
                } else if (error.message.includes('config')) {
                  errorMessage += `Không thể lưu cấu hình vào config.json.\n\n`;
                  errorMessage += 'File đã được rollback (xóa).\n\n';
                } else {
                  errorMessage += `${error.message}\n\n`;
                }
                errorMessage += 'Cấu hình không được lưu. Vui lòng thử lại.';
                showError(errorMessage);
                throw error;
              }
            } else {
              this.files = await this.loadFilesInFolder(selectedFolder.path);
              this.renderFileList();
              showInfo(`Đã hủy thêm file "${fileName}"`);
              await this.cleanupTempFile(tempFilePath);
            }
          } catch (error) { 
            await this.cleanupTempFile(tempFilePath);
            let errorMessage = '❌ Đã xảy ra lỗi\n\n';  
            if (error.message.includes('config.json')) {
              errorMessage += 'Lỗi liên quan đến file config.json.\n';
              errorMessage += 'Vui lòng kiểm tra file config.json có tồn tại và hợp lệ.\n\n';
            } else if (error.message.includes('placeholder')) {
              errorMessage += 'Lỗi khi phân tích placeholders trong file Word.\n';
              errorMessage += 'Vui lòng kiểm tra file Word có đúng định dạng.\n\n';
            } else if (error.message.includes('temp')) {
              errorMessage += 'Lỗi khi xử lý file tạm.\n';
              errorMessage += 'Vui lòng thử lại.\n\n';
            } else {
              errorMessage += `${error.message}\n\n`;
            }
            errorMessage += 'Chi tiết lỗi đã được ghi vào console.';
            showError(errorMessage);
            try {
              this.files = await this.loadFilesInFolder(selectedFolder.path);
              this.renderFileList();
            } catch (reloadError) {}
          }
        }

    async handleDeleteFile(fileName) {
      if (!this.selectedFolder || !this.selectedFolder.path) {
        showError('Vui lòng chọn folder trước');
        return;
      }
      const confirmed = await new Promise((resolve) => {
        showConfirm(
          `Bạn có chắc muốn xóa file "${fileName}"?\n\nFile sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
          () => resolve(true),
          () => resolve(false)
        );
      });
      
      if (!confirmed) return;
      try {
        const path = require('path');
        const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
        const folderPath = window.joinTemplatePath(templatesRoot, this.selectedFolder.path);
        const filePath = path.join(folderPath, fileName);
        const deleteResult = await window.ipcRenderer.invoke('delete-file-path', filePath);
      
        if (!deleteResult.success) {
          showError(`Không thể xóa file: ${deleteResult.error || 'Lỗi không xác định'}`);
          return;
        }

        try {
          const configManager = window.configManager;
          const config = await configManager.readConfig(folderPath);

        if (config && config.templates) {
            config.templates = config.templates.filter(t => t.filename !== fileName);
            await configManager.writeConfig(folderPath, config);
            showSuccess('Đã xóa file và cấu hình thành công');
          } else {
            showSuccess('Đã xóa file thành công');
          }
        } catch (configError) {
          showWarning(`File đã được xóa thành công.\n\nNhưng không thể cập nhật config.json.\nBạn có thể cần xóa cấu hình thủ công.`);
        }
        
        try {
          if (window.profileManager) {
            const metadata = window.profileManager.getProfileMetadata();
            let hasChanges = false;
            Object.keys(metadata).forEach(commune => {
              Object.keys(metadata[commune]).forEach(profileName => {
                const profileMeta = metadata[commune][profileName];
                if (profileMeta.wordFiles && profileMeta.wordFiles[fileName]) {
                  delete profileMeta.wordFiles[fileName];
                  hasChanges = true;
                }
              });
            });
            if (hasChanges) {
              window.fileStorage?.session?.setItemSync('theword_profiles_metadata', metadata);
              if (window.clearBCNBNCNCache) {
                window.clearBCNBNCNCache();
              }
            }
          }
        } catch (metadataError) {
          console.warn('Không thể dọn dẹp wordFiles:', metadataError);
        }
        this.files = await this.loadFilesInFolder(this.selectedFolder.path);
        this.renderFileList();
        window.dispatchEvent(new CustomEvent('templates-updated', { detail: { folderName: this.selectedFolder.name }}));
      } catch (error) {
        showError(`Không thể xóa file: ${error.message || 'Lỗi không xác định'}`);
      }
    }

    async handleRenameFile(fileName, nameElement) {
      if (!this.selectedFolder) {
        showError('Không có folder nào được chọn');
        return;
      }
      
      const currentNameWithoutExt = fileName.replace(/\.[^/.]+$/, '');
      const fileExt = fileName.match(/\.[^/.]+$/)?.[0] || '.docx';
      const originalText = nameElement.textContent;
      const input = document.createElement('input');
      input.type = 'text';
      input.value = currentNameWithoutExt;
      input.className = 'file-rename-input';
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
            showError('Tên file không được để trống');
            nameElement.textContent = originalText;
            return;
          }
          if (newName === currentNameWithoutExt) {
            nameElement.textContent = originalText;
            return;
          }
          const newFileName = newName + fileExt;
          try {
            const path = require('path');
            const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
            const folderPath = window.joinTemplatePath(templatesRoot, this.selectedFolder.path);
            const oldFilePath = path.join(folderPath, fileName);
            const newFilePath = path.join(folderPath, newFileName);
            
            if (newFileName.toLowerCase() !== fileName.toLowerCase()) {
              const fileExists = await window.ipcRenderer.invoke('check-file-exists', newFilePath);
              if (fileExists) {
                showError(`File "${newFileName}" đã tồn tại trong folder`);
                nameElement.textContent = originalText;
                return;
              }
            }
            const renameResult = await window.ipcRenderer.invoke('rename-file', { oldPath: oldFilePath, newPath: newFilePath });
            if (!renameResult.success) {
              showError(`Không thể đổi tên file: ${renameResult.error || 'Lỗi không xác định'}`);
              nameElement.textContent = originalText;
              return;
            }
            
            try {
              const configManager = window.configManager;
              const config = await configManager.readConfig(folderPath);
              if (config && config.templates) {
                const templateIndex = config.templates.findIndex(t => t.filename === fileName);
                if (templateIndex !== -1) {
                  config.templates[templateIndex].filename = newFileName;
                  config.templates[templateIndex].name = newName;
                  await configManager.writeConfig(folderPath, config);
                }
              }
            } catch (configError) {
              console.warn('Không thể cập nhật tệp config.json:', configError);
            }
            
            try {
              if (window.profileManager) {
                const metadata = window.profileManager.getProfileMetadata();
                let hasChanges = false;
                Object.keys(metadata).forEach(commune => {
                  Object.keys(metadata[commune]).forEach(profileName => {
                    const profileMeta = metadata[commune][profileName];
                    if (profileMeta.wordFiles && profileMeta.wordFiles[fileName]) {
                      profileMeta.wordFiles[newFileName] = profileMeta.wordFiles[fileName];
                      delete profileMeta.wordFiles[fileName];
                      hasChanges = true;
                    }
                  });
                });
                if (hasChanges) {
                  window.fileStorage?.session?.setItemSync('theword_profiles_metadata', metadata);
                  if (window.clearBCNBNCNCache) {
                    window.clearBCNBNCNCache();
                  }
                }
              }
            } catch (metadataError) {
              console.warn('Không thể cập nhật wordFiles:', metadataError);
            }
            showSuccess(`Đã đổi tên file thành "${newFileName}"`);
            this.files = await this.loadFilesInFolder(this.selectedFolder.path);
            this.renderFileList();
            window.dispatchEvent(new CustomEvent('templates-updated', { detail: { folderName: this.selectedFolder.name }}));
          } catch (error) {
            showError(`Không thể đổi tên file: ${error.message || 'Lỗi không xác định'}`);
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

    async cleanupTempFile(tempFilePath) {
      if (!tempFilePath) return;
      try {
        const result = await window.ipcRenderer.invoke('delete-temp-file', tempFilePath);
        if (result && !result.success) {
          console.warn('Không thể xóa file tạm:', result.error);
        }
      } catch (error) {
        console.warn('Không thể dọn dẹp tệp tạm thời:', error);
      }
    }

    async showBaseConfigFields() {
      try {
        const baseConfig = await window.ipcRenderer.invoke('read-base-config');
        if (!baseConfig || !baseConfig.fieldSchemas) {
          showError('Không thể tải danh sách trường dữ liệu');
          return;
        }
        
        const schemaOrder = ['PersonalInfo','LandInfo', 'AssetInfo', 'ContractInfo','PageInfo'];
        const sortedSchemas = Object.keys(baseConfig.fieldSchemas).sort((a, b) => {
          const indexA = schemaOrder.indexOf(a);
          const indexB = schemaOrder.indexOf(b);
          if (indexA === -1 && indexB === -1) return a.localeCompare(b);
          if (indexA === -1) return 1;
          if (indexB === -1) return -1;
          return indexA - indexB;
        });
        
        let modalHTML = `
          <div class="placeholder-info-modal" id="placeholderInfoModal">
            <div class="placeholder-info-modal-content">
              <div class="placeholder-info-modal-header">
                <h3>📋 Danh sách tất cả trường dữ liệu</h3>
                <button class="placeholder-info-modal-close" id="closePlaceholderInfoBtn" type="button">&times;</button>
              </div>
              <div class="placeholder-info-search">
                <input type="text" id="placeholderSearchInput" placeholder="🔍 Tìm kiếm trường dữ liệu..." />
              </div>
              <div class="placeholder-info-main-container">
                <div class="placeholder-info-tabs">
        `;
        
        sortedSchemas.forEach((schemaName, index) => {
          const schema = baseConfig.fieldSchemas[schemaName];
          const isActive = index === 0 ? 'active' : '';
          const icon = schemaName === 'PersonalInfo' ? '👤' : 
                      schemaName === 'LandInfo' ? '🏞️' :
                      schemaName === 'AssetInfo' ? '⛪' :
                      schemaName === 'ContractInfo' ? '📕' : 
                      schemaName === 'PageInfo' ? '📄' : '📋';
          
          modalHTML += `
              <button class="placeholder-info-tab ${isActive}" data-tab="${schemaName}">
                <span class="tab-icon">${icon}</span>
                <span class="tab-label">${schema.description}</span>
              </button>
          `;
        });
        
        modalHTML += `
              </div>
              <div class="placeholder-info-modal-body">
        `;
        
        sortedSchemas.forEach((schemaName, index) => {
          const schema = baseConfig.fieldSchemas[schemaName];
          const isActive = index === 0 ? 'active' : '';
          
          modalHTML += `
              <div class="placeholder-info-tab-content ${isActive}" data-content="${schemaName}">
                <div class="placeholder-info-list">
          `;
          
          schema.fields.forEach(field => {
            const fieldLabel = field.label || field.name;
            const isRequired = field.required ? '⭐' : '';
            const hasAlias = field.aliases ? true : false;
            const displayName = hasAlias ? field.aliases : field.name;
            const secondaryName = hasAlias ? field.name : null;
            
            modalHTML += `
                  <div class="placeholder-info-item placeholder-info-item-deletable" data-field-name="${field.name}" data-schema="${schemaName}">
                    <div class="placeholder-info-right">
                      <span class="placeholder-info-badge-primary">${displayName}</span>
                      ${secondaryName ? `<span class="placeholder-info-badge-secondary">${secondaryName}</span>` : ''}
                    </div>
                    <div class="placeholder-info-left">
                      <span class="placeholder-info-label-main" data-text="${fieldLabel} ${isRequired}">${fieldLabel} ${isRequired}</span>
                    </div>
                  </div>
            `;
          });
          
          modalHTML += `
                </div>
              </div>
          `;
        });
        
        modalHTML += `
              </div>
            </div>
          </div>
        `;
        
        const existingModal = document.getElementById('placeholderInfoModal');
        if (existingModal) {existingModal.remove();}
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const modal = document.getElementById('placeholderInfoModal');
        modal.style.display = 'flex';
        
        const closeModal = () => {
          modal.style.display = 'none';
          setTimeout(() => {if (modal && modal.parentNode) {modal.remove();}}, 300);
        };
        
        const closeBtn = document.getElementById('closePlaceholderInfoBtn');
        if (closeBtn) {
          closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeModal();
          });
        }
        
        modal.addEventListener('click', (e) => {if (e.target === modal) {closeModal();}});
        
        const tabs = modal.querySelectorAll('.placeholder-info-tab');
        tabs.forEach(tab => {
          tab.addEventListener('click', () => {
            const targetTab = tab.getAttribute('data-tab');
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const contents = modal.querySelectorAll('.placeholder-info-tab-content');
            contents.forEach(content => {
              if (content.getAttribute('data-content') === targetTab) {
                content.classList.add('active');
              } else {
                content.classList.remove('active');
              }
            });
          });
        });

        const searchInput = document.getElementById('placeholderSearchInput');
        if (searchInput) {
          searchInput.addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase().trim();
            const allItems = modal.querySelectorAll('.placeholder-info-item');
            allItems.forEach(item => {
              const labelMain = item.querySelector('.placeholder-info-label-main');
              const badgePrimary = item.querySelector('.placeholder-info-badge-primary');
              const badgeSecondary = item.querySelector('.placeholder-info-badge-secondary');
              
              const labelText = labelMain ? labelMain.getAttribute('data-text').toLowerCase() : '';
              const primaryText = badgePrimary ? badgePrimary.textContent.toLowerCase() : '';
              const secondaryText = badgeSecondary ? badgeSecondary.textContent.toLowerCase() : '';
              
              const matches = labelText.includes(searchTerm) || primaryText.includes(searchTerm) || secondaryText.includes(searchTerm);
              
              if (matches || searchTerm === '') {
                item.style.display = 'flex';
              } else {
                item.style.display = 'none';
              }
            });

            const tabContents = modal.querySelectorAll('.placeholder-info-tab-content');
            tabContents.forEach(content => {
              const visibleItems = content.querySelectorAll('.placeholder-info-item[style*="flex"], .placeholder-info-item:not([style*="none"])');
              const hasVisibleItems = Array.from(visibleItems).some(item => !item.style.display || item.style.display === 'flex');
              if (searchTerm === '' || hasVisibleItems) {
                content.style.display = '';
              } else {
                content.style.display = 'none';
              }
            });

            tabs.forEach(tab => {
              const targetTab = tab.getAttribute('data-tab');
              const targetContent = modal.querySelector(`[data-content="${targetTab}"]`);
              
              if (targetContent && targetContent.style.display === 'none') {
                tab.style.opacity = '0.5';
                tab.style.pointerEvents = 'none';
              } else {
                tab.style.opacity = '';
                tab.style.pointerEvents = '';
              }
            });
          });
        }
        
        const deleteItems = modal.querySelectorAll('.placeholder-info-item-deletable');
        const self = this;
        deleteItems.forEach(item => {
          item.addEventListener('contextmenu', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const fieldName = item.getAttribute('data-field-name');
            const schemaName = item.getAttribute('data-schema');
            await self.showEditFieldModal(schemaName, fieldName, closeModal);
          });
        });
        
      } catch (error) {
        console.error('Lỗi khi hiển thị các trường cấu hình cơ bản:', error);
        showError('Không thể hiển thị danh sách trường dữ liệu');
      }
    }

    async showPlaceholderInfo(folderPath) {
      try {
        const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
        const fullPath = window.joinTemplatePath(templatesRoot, folderPath);
        let config = null;
        if (typeof window.loadFolderConfig === 'function') {config = await window.loadFolderConfig(fullPath);}
        
        if (!config) {
          showError(`Không tìm thấy config.json trong folder này`);
          return;
        }
        
        const schemaInfo = {};
        const defaultSchemaNames = {
          'PersonalInfo': 'Thông tin cá nhân',
          'LandInfo': 'Thông tin đất đai',
          'AssetInfo': 'Thông tin CMD-TSGL Vđất',
          'ContractInfo': 'Thông tin hợp đồng',
          'PageInfo': 'Thông tin CQuan QLNN'
        };
        
        if (config.fieldSchemas) {
          Object.entries(config.fieldSchemas).forEach(([schemaName, schema]) => {
            schemaInfo[schemaName] = {
              description: defaultSchemaNames[schemaName] || schemaName,
              fields: schema.fields || []
            };
          });
        }
        
        const fieldsBySchema = {};
        Object.keys(schemaInfo).forEach(schemaName => {
          fieldsBySchema[schemaName] = {
            description: schemaInfo[schemaName].description,
            fields: [...schemaInfo[schemaName].fields]
          };
        });
        
        const folderName = folderPath.split(/[/\\]/).pop();
        const schemaOrder = ['PersonalInfo','LandInfo', 'ContractInfo','PageInfo', 'AssetInfo'];
        const sortedSchemas = Object.keys(fieldsBySchema).sort((a, b) => {
          const indexA = schemaOrder.indexOf(a);
          const indexB = schemaOrder.indexOf(b);
          if (indexA === -1 && indexB === -1) return a.localeCompare(b);
          if (indexA === -1) return 1;
          if (indexB === -1) return -1;
          return indexA - indexB;
        });
        
        let modalHTML = `
          <div class="placeholder-info-modal" id="placeholderInfoModal">
            <div class="placeholder-info-modal-content">
              <div class="placeholder-info-modal-header">
                <h3>📝 Danh sách trường dữ liệu: ${folderName}</h3>
                <button class="placeholder-info-modal-close" id="closePlaceholderInfoBtn" type="button">&times;</button>
              </div>
              <div class="placeholder-info-search">
                <input type="text" id="placeholderSearchInput" placeholder="🔍 Tìm kiếm trường dữ liệu..." />
              </div>
        `;
        
        if (sortedSchemas.length === 0) {
          modalHTML += `
              <div class="placeholder-info-search">
                <input type="text" id="placeholderSearchInput" placeholder="🔍 Tìm kiếm trường dữ liệu..." disabled />
              </div>
              <div class="placeholder-info-modal-body">
                <p class="placeholder-info-empty">Không có trường dữ liệu nào được cấu hình</p>
              </div>
          `;
        } else {
          modalHTML += `
              <div class="placeholder-info-tabs">
          `;
          
          sortedSchemas.forEach((schemaName, index) => {
            const schema = fieldsBySchema[schemaName];
            const isActive = index === 0 ? 'active' : '';
            const icon = schemaName === 'PersonalInfo' ? '👤' : 
                      schemaName === 'LandInfo' ? '🏞️' :
                      schemaName === 'ContractInfo' ? '📕' : 
                      schemaName === 'PageInfo' ? '📄' : '📋';
                      schemaName === 'AssetInfo' ? '⛪' :
            
            modalHTML += `
                <button class="placeholder-info-tab ${isActive}" data-tab="${schemaName}">
                  <span class="tab-icon">${icon}</span>
                  <span class="tab-label">${schema.description}</span>
                </button>
            `;
          });
          
          modalHTML += `
              </div>
              <div class="placeholder-info-modal-body">
          `;
          
          sortedSchemas.forEach((schemaName, index) => {
            const schema = fieldsBySchema[schemaName];
            const isActive = index === 0 ? 'active' : '';
            modalHTML += `
                <div class="placeholder-info-tab-content ${isActive}" data-content="${schemaName}">
                  <div class="placeholder-info-list">
            `;
            
            schema.fields.forEach(field => {
              const fieldLabel = field.label || field.name;
              const isRequired = field.required ? '⭐' : '';
              
              modalHTML += `
                    <div class="placeholder-info-item">
                      <span class="placeholder-info-badge">${field.name}</span>
                      <span class="placeholder-info-label">
                        <span class="placeholder-info-label-inner" data-text="${fieldLabel} ${isRequired}">${fieldLabel} ${isRequired}</span>
                      </span>
                    </div>
              `;
            });
            
            modalHTML += `
                  </div>
                </div>
            `;
          });
          
          modalHTML += `
              </div>
          `;
        }
        
        modalHTML += `
            </div>
          </div>
        `;
        
        const existingModal = document.getElementById('placeholderInfoModal');
        if (existingModal) {existingModal.remove();}
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const modal = document.getElementById('placeholderInfoModal');
        modal.style.display = 'flex';
        const closeModal = () => {
          modal.style.display = 'none';
          setTimeout(() => {if (modal && modal.parentNode) {modal.remove();}}, 300);
        };
        
        const closeBtn = document.getElementById('closePlaceholderInfoBtn');
        if (closeBtn) {closeBtn.addEventListener('click', (e) => {e.stopPropagation(); closeModal();});}
        
        const tabs = modal.querySelectorAll('.placeholder-info-tab');
        tabs.forEach(tab => {
          tab.addEventListener('click', () => {
            const targetTab = tab.getAttribute('data-tab');
            modal.querySelectorAll('.placeholder-info-tab').forEach(t => t.classList.remove('active'));
            modal.querySelectorAll('.placeholder-info-tab-content').forEach(c => c.classList.remove('active'));
            tab.classList.add('active');
            const content = modal.querySelector(`.placeholder-info-tab-content[data-content="${targetTab}"]`);
            if (content) {content.classList.add('active');}
          });
        });

        const searchInput = document.getElementById('placeholderSearchInput');
        if (searchInput) {
          searchInput.addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase().trim();
            const allItems = modal.querySelectorAll('.placeholder-info-item');
            
            allItems.forEach(item => {
              const badge = item.querySelector('.placeholder-info-badge');
              const label = item.querySelector('.placeholder-info-label-inner');
              const badgeText = badge ? badge.textContent.toLowerCase() : '';
              const labelText = label ? label.getAttribute('data-text').toLowerCase() : '';
              const matches = badgeText.includes(searchTerm) || labelText.includes(searchTerm);
              
              if (matches || searchTerm === '') {
                item.style.display = 'flex';
              } else {
                item.style.display = 'none';
              }
            });

            const tabContents = modal.querySelectorAll('.placeholder-info-tab-content');
            tabContents.forEach(content => {
              const visibleItems = content.querySelectorAll('.placeholder-info-item[style*="flex"], .placeholder-info-item:not([style*="none"])');
              const hasVisibleItems = Array.from(visibleItems).some(item => !item.style.display || item.style.display === 'flex');
              
              if (searchTerm === '' || hasVisibleItems) {
                content.style.display = '';
              } else {
                content.style.display = 'none';
              }
            });

            tabs.forEach(tab => {
              const targetTab = tab.getAttribute('data-tab');
              const targetContent = modal.querySelector(`[data-content="${targetTab}"]`);
              if (targetContent && targetContent.style.display === 'none') {
                tab.style.opacity = '0.5';
                tab.style.pointerEvents = 'none';
              } else {
                tab.style.opacity = '';
                tab.style.pointerEvents = '';
              }
            });
          });
        }
        modal.addEventListener('click', (e) => {if (e.target === modal) {closeModal();}});
      } catch (error) {
        showError(`Không thể tải thông tin trường dữ liệu: ${error.message}`);
      }
    }

    async handleExportExcel(fileName) {
      if (!this.selectedFolder || !this.selectedFolder.path || !fileName) {
        showError('Vui lòng chọn file Word');
        return;
      }
      try {
        const communes = window.profileManager ? window.profileManager.getAllCommunes() : [];
        if (communes.length === 0) {
          showError('Không có xã nào trong hệ thống');
          return;
        }
        await this.showCommuneSelectionModal(communes, fileName);
      } catch (error) {
        showError(`Không thể xuất Excel: ${error.message}`);
      }
    }

    async showCommuneSelectionModal(communes, fileName) {
      const modalHTML = `
        <div class="excel-export-modal" id="excelExportModal">
          <div class="excel-export-modal-content">
            <div class="excel-export-modal-header">
              <h3>📊 Xuất Excel</h3>
              <button class="excel-export-modal-close" id="closeExcelExportBtn">&times;</button>
            </div>
            <div class="excel-export-modal-body">
              <div class="excel-file-info">
                <span class="excel-file-label">File:</span>
                <span class="excel-file-name">${fileName}</span>
              </div>
              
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
              
              <div class="excel-commune-filter">
                <h4 class="excel-section-title">Chọn xã</h4>
                <div class="excel-commune-grid">
                  ${communes.map(commune => `
                    <button class="excel-commune-btn" data-commune="${commune}">
                      ${commune}
                    </button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      const existingModal = document.getElementById('excelExportModal');
      if (existingModal) {existingModal.remove();}
      document.body.insertAdjacentHTML('beforeend', modalHTML);
      const modal = document.getElementById('excelExportModal');
      modal.style.display = 'flex';
      const dateFromInput = document.getElementById('excelDateFrom');
      const dateToInput = document.getElementById('excelDateTo');
      
      if (dateFromInput && window.flatpickr) {
        window.flatpickr(dateFromInput, {
          locale: 'vn',
          dateFormat: 'm/Y',
          plugins: [new window.monthSelectPlugin({ shorthand: true, dateFormat: 'm/Y', altFormat: 'F Y' })]
        });
      }
      
      if (dateToInput && window.flatpickr) {
        window.flatpickr(dateToInput, {
          locale: 'vn',
          dateFormat: 'm/Y',
          plugins: [new window.monthSelectPlugin({ shorthand: true, dateFormat: 'm/Y', altFormat: 'F Y' })]
        });
      }
      
      const closeModal = () => {
        modal.style.display = 'none';
        setTimeout(() => { if (modal && modal.parentNode) {modal.remove();}}, 300);
      };

      const closeBtn = document.getElementById('closeExcelExportBtn');
      if (closeBtn) {closeBtn.addEventListener('click', closeModal);}
      modal.addEventListener('click', (e) => { if (e.target === modal) {closeModal();}});

      const communeBtns = modal.querySelectorAll('.excel-commune-btn');
      communeBtns.forEach(btn => {
        btn.addEventListener('click', async () => {
          const commune = btn.getAttribute('data-commune');
          const dateFrom = dateFromInput?.value;
          const dateTo = dateToInput?.value;
          closeModal();
          await this.exportExcelForCommune(commune, fileName, dateFrom, dateTo);
        });
      });
    }

    async exportExcelForCommune(commune, fileName, dateFrom, dateTo) {
      try {
        ExcelLoadingModal.show('Đang xuất Excel...', 'Đang xử lý dữ liệu hồ sơ');
        const profiles = window.profileManager.getCommuneProfiles(commune);
        const metadata = window.profileManager.getProfileMetadata();

        if (!profiles || Object.keys(profiles).length === 0) {
          ExcelLoadingModal.hide();
          showError(`Không có hồ sơ nào trong xã "${commune}"`);
          return;
        }

        const allProfiles = window.profileManager.getAllProfiles();
        const filteredProfiles = [];
        
        let fromDate = null;
        let toDate = null;
        if (dateFrom) {
          const [month, year] = dateFrom.split('/');
          fromDate = new Date(parseInt(year), parseInt(month) - 1, 1);
        }
        if (dateTo) {
          const [month, year] = dateTo.split('/');
          toDate = new Date(parseInt(year), parseInt(month) - 1, 1);
          toDate.setMonth(toDate.getMonth() + 1);
          toDate.setDate(0);
          toDate.setHours(23, 59, 59, 999); 
        }
        
        Object.keys(profiles).forEach(profileName => {
          const profileMeta = metadata[commune]?.[profileName];
          if (fromDate || toDate) {
            if (profileMeta && profileMeta.createdAt) {
              const createdDate = new Date(profileMeta.createdAt);
              if (fromDate && createdDate < fromDate) { return;}
              if (toDate && createdDate > toDate) { return;}
            } else {
              return;
            }
          }
          
          if (profileMeta && profileMeta.wordFiles && profileMeta.wordFiles[fileName]) {
            const flattenedData = {};
            const profileData = profiles[profileName];
            const wordFileMappings = profileMeta.wordFiles[fileName] || {};
            Object.keys(profileData).forEach(groupKey => {
              const groupData = profileData[groupKey];
              if (groupData && typeof groupData === 'object') {
                let dataToFlatten = groupData;
                let actualGroupKey = groupKey;
                let isReference = false;
                if (groupData.fromProfile && groupData.sourceGroup) {
                  const refCommune = groupData.fromProfile.commune || commune;
                  const refProfileName = groupData.fromProfile.profile;
                  const refSourceGroup = groupData.sourceGroup;
                  const refProfile = allProfiles[refCommune]?.[refProfileName];
                  if (refProfile && refProfile[refSourceGroup]) {
                    dataToFlatten = refProfile[refSourceGroup];
                    isReference = true;
                  }
                }
                
                const baseGroupType = groupKey.replace(/_\d{8}_\d{6,9}$/, '');
                let targetSuffix = null;
                let isInMapping = false;
                for (const [mappedGroup, sourceGroup] of Object.entries(wordFileMappings)) {
                  if (typeof sourceGroup !== 'string') continue;
                  if (sourceGroup === groupKey) {
                    const suffixMatch = mappedGroup.match(/^([A-Z]+)(\d*)$/);
                    if (suffixMatch) {
                      targetSuffix = suffixMatch[2];
                      isInMapping = true;
                      break;
                    }
                  }
                }
                
                if (!isInMapping) {return;}
                if (targetSuffix === null) {
                  const groupMatch = baseGroupType.match(/^([A-Z]+)(\d*)$/);
                  if (groupMatch) {targetSuffix = groupMatch[2];}
                }
                
                Object.keys(dataToFlatten).forEach(fieldName => {
                  if (fieldName === 'fromProfile' || fieldName === 'sourceGroup') {return;}
                  const groupTypeMatch = baseGroupType.match(/^([A-Z]+)/);
                  const groupType = groupTypeMatch ? groupTypeMatch[1] : null;
                  
                  if (groupType === 'MEN' || groupType === 'INFO' || groupType === 'ASSET' || groupType === 'CONTRACT') {
                    if (targetSuffix) {
                      flattenedData[`${fieldName}${targetSuffix}`] = dataToFlatten[fieldName];
                      if (fieldName.endsWith('TXT')) {
                        const baseName = fieldName.slice(0, -3);
                        if (dataToFlatten[baseName]) {
                          flattenedData[`${baseName}${targetSuffix}TXT`] = dataToFlatten[baseName];
                        }
                      }
                    } else {
                      flattenedData[fieldName] = dataToFlatten[fieldName];
                      if (fieldName.endsWith('TXT')) {
                        const baseName = fieldName.slice(0, -3);
                        if (dataToFlatten[baseName]) {
                          flattenedData[`${baseName}TXT`] = dataToFlatten[baseName];
                        }
                      }
                    }
                  } else {
                    flattenedData[fieldName] = dataToFlatten[fieldName];
                  }
                });
              }
            });
            
            filteredProfiles.push({name: profileName, data: flattenedData});
          }
        });

        if (filteredProfiles.length === 0) {
          ExcelLoadingModal.hide();
          showError(`Không có hồ sơ nào sử dụng file "${fileName}"`);
          return;
        }

        // Sắp xếp theo họ tên (lấy chữ cuối cùng — tên) thay vì chữ đầu
        filteredProfiles.sort((a, b) => {
          const getLastWord = (str) => {
            if (!str) return '';
            const parts = str.trim().split(/\s+/);
            // Bỏ qua các token thuần số ở cuối (vd: "Hồ sơ 1" → lấy "sơ")
            for (let i = parts.length - 1; i >= 0; i--) {
              if (!/^\d+$/.test(parts[i])) return parts[i];
            }
            return parts[parts.length - 1];
          };
          const nameA = getLastWord(a.name);
          const nameB = getLastWord(b.name);
          const cmp = nameA.localeCompare(nameB, 'vi', { sensitivity: 'base' });
          if (cmp !== 0) return cmp;
          // Nếu tên giống nhau thì so sánh toàn bộ chuỗi
          return a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' });
        });
        
        ExcelLoadingModal.updateMessage('Đang tạo file Excel...', `Đang xử lý ${filteredProfiles.length} hồ sơ`);
        ExcelLoadingModal.updateProgress(30);

        const path = require('path');
        const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
        const folderPath = window.joinTemplatePath(templatesRoot, this.selectedFolder.path);
        const filePath = path.join(folderPath, fileName);
        const placeholders = await window.ipcRenderer.invoke('get-placeholders', filePath);
        
        if (!placeholders || placeholders.length === 0) {
          ExcelLoadingModal.hide();
          showError(`Không tìm thấy placeholder nào trong file "${fileName}"`);
          return;
        }
        
        ExcelLoadingModal.updateProgress(50);

        const config = await window.loadFolderConfig(folderPath);
      
        let templateGroups = [];
        if (config && config.templates) {
          const templateDef = config.templates.find(t => t.filename === fileName);
          if (templateDef && templateDef.groups) {
            templateGroups = templateDef.groups;
          }
        }
        
        const placeholderInfo = {};
        const fieldOrder = {};
        const aliasMap = {};
        
        if (config && config.fieldSchemas) {
          Object.entries(config.fieldSchemas).forEach(([schemaName, schema]) => {
            if (schema.fields) {
              schema.fields.forEach(field => {
                placeholderInfo[field.name] = {
                  label: field.label || field.name,
                  schema: schemaName
                };
                fieldOrder[field.name] = field.order || 999;
                if (field.aliases) {
                  const aliases = field.aliases.split(',').map(a => a.trim());
                  aliases.forEach(alias => { aliasMap[alias.toLowerCase()] = field.name;});
                }
              });
            }
          });
        }

        const localStorageSubgroups = new Set();
        if (window.baseConfig && window.baseConfig.fieldMappings) {
          if (window.baseConfig.fieldMappings.PersonalInfo) {
            window.baseConfig.fieldMappings.PersonalInfo.forEach(mappingDef => {
              if (mappingDef.source === 'localStorage' && mappingDef.subgroups) {
                const hasApplicableGroup = mappingDef.applicableGroups && mappingDef.applicableGroups.some(g => templateGroups.includes(g));
                
                if (hasApplicableGroup) {
                  mappingDef.subgroups.forEach(sg => {
                    const subgroupId = typeof sg === 'string' ? sg : sg.id;
                    localStorageSubgroups.add(subgroupId);
                  });
                }
              }
            });
          }

          if (window.baseConfig.fieldMappings.LandInfo) {
            window.baseConfig.fieldMappings.LandInfo.forEach(mappingDef => {
              if (mappingDef.source === 'localStorage' && mappingDef.subgroups) {
                const hasApplicableGroup = mappingDef.applicableGroups && mappingDef.applicableGroups.some(g => templateGroups.includes(g));
                if (hasApplicableGroup) {
                  mappingDef.subgroups.forEach(sg => {
                    const subgroupId = typeof sg === 'string' ? sg : sg.id;
                    localStorageSubgroups.add(subgroupId);
                  });
                }
              }
            });
          }
          if (window.baseConfig.fieldMappings.AssetInfo) {
            window.baseConfig.fieldMappings.AssetInfo.forEach(mappingDef => {
              if (mappingDef.source === 'localStorage' && mappingDef.subgroups) {
                const hasApplicableGroup = mappingDef.applicableGroups && mappingDef.applicableGroups.some(g => templateGroups.includes(g));
                if (hasApplicableGroup) {
                  mappingDef.subgroups.forEach(sg => {
                    const subgroupId = typeof sg === 'string' ? sg : sg.id;
                    localStorageSubgroups.add(subgroupId);
                  });
                }
              }
            });
          }
            if (window.baseConfig.fieldMappings.ContractInfo) {
            window.baseConfig.fieldMappings.ContractInfo.forEach(mappingDef => {
              if (mappingDef.source === 'localStorage' && mappingDef.subgroups) {
                const hasApplicableGroup = mappingDef.applicableGroups && mappingDef.applicableGroups.some(g => templateGroups.includes(g));
                if (hasApplicableGroup) {
                  mappingDef.subgroups.forEach(sg => {
                    const subgroupId = typeof sg === 'string' ? sg : sg.id;
                    localStorageSubgroups.add(subgroupId);
                  });
                }
              }
            });
          }
          if (window.baseConfig.fieldMappings.PageInfo) {
            window.baseConfig.fieldMappings.PageInfo.forEach(mappingDef => {
              if (mappingDef.source === 'localStorage' && mappingDef.subgroups) {
                const hasApplicableGroup = mappingDef.applicableGroups && mappingDef.applicableGroups.some(g => templateGroups.includes(g));
                if (hasApplicableGroup) {
                  mappingDef.subgroups.forEach(sg => {
                    const subgroupId = typeof sg === 'string' ? sg : sg.id;
                    localStorageSubgroups.add(subgroupId);
                  });
                }
              }
            });
          }
        }

        const processedPlaceholders = [];
        const txtPlaceholders = new Map();
        
        placeholders.forEach(ph => {
          if (ph.endsWith('TXT') || ph.toLowerCase().endsWith('txt')) {
            const baseName = ph.slice(0, -3);
            txtPlaceholders.set(baseName, ph);
          } else {
            processedPlaceholders.push(ph);
          }
        });
        
        txtPlaceholders.forEach((txtPh, baseName) => {
          if (!placeholders.includes(baseName)) {
            processedPlaceholders.push(baseName);
          }
        });
        
        const placeholdersWithLabels = [];
        const seenPlaceholders = new Set();
        processedPlaceholders.forEach(ph => {
          let actualFieldName = ph;
          const phMatch = ph.match(/^([A-Za-z_]+)(\d+)$/);
          let suffix = '';
          
          if (phMatch) {
            const baseName = phMatch[1];
            suffix = phMatch[2];
            const lowerBaseName = baseName.toLowerCase();
            let resolvedBase = baseName;
            if (aliasMap[lowerBaseName]) {
              resolvedBase = aliasMap[lowerBaseName];
              if (resolvedBase === 'NameT') {
                resolvedBase = 'Name';
              } else {
                const lowerResolvedBase = resolvedBase.toLowerCase();
                if (aliasMap[lowerResolvedBase]) {
                  resolvedBase = aliasMap[lowerResolvedBase];
                }
              }
            } else {
              const fieldKey = Object.keys(placeholderInfo).find(k => k.toLowerCase() === baseName.toLowerCase());
              if (fieldKey) {
                resolvedBase = fieldKey;
                if (resolvedBase === 'NameT') {
                  resolvedBase = 'Name';
                } else {
                  const lowerResolvedBase = resolvedBase.toLowerCase();
                  if (aliasMap[lowerResolvedBase]) {
                    resolvedBase = aliasMap[lowerResolvedBase];
                  }
                }
              }
            }
            actualFieldName = resolvedBase + suffix;
            const subgroupId = `MEN${suffix}`;
            if (localStorageSubgroups.has(subgroupId)) {return;}
          } else {
            const lowerPh = ph.toLowerCase();
            if (aliasMap[lowerPh]) {
              actualFieldName = aliasMap[lowerPh];
            } else {
              const fieldKey = Object.keys(placeholderInfo).find(k => k.toLowerCase() === ph.toLowerCase());
              if (fieldKey) {actualFieldName = fieldKey;}
            }
          }
          if (seenPlaceholders.has(actualFieldName)) {return;}
          seenPlaceholders.add(actualFieldName);
          const info = placeholderInfo[actualFieldName] || placeholderInfo[ph];
          let label = ph;
          let schema = 'Unknown';
          if (ph.endsWith('TXT') || ph.toLowerCase().endsWith('txt')) {
            const baseName = ph.slice(0, -3);
            const baseMatch = baseName.match(/^([A-Za-z_]+)(\d+)$/);
            let realBaseName = baseName;
            
            if (baseMatch) {
              const baseField = baseMatch[1];
              const baseSuffix = baseMatch[2];
              const lowerBaseField = baseField.toLowerCase();
              let resolvedField = baseField;
              if (aliasMap[lowerBaseField]) {
                resolvedField = aliasMap[lowerBaseField];
              } else {
                const fieldKey = Object.keys(placeholderInfo).find(k => k.toLowerCase() === baseField.toLowerCase());
                if (fieldKey) {resolvedField = fieldKey;}
              }
              if (resolvedField === 'NameT') {
                resolvedField = 'Name';
              } else {
                const lowerResolvedField = resolvedField.toLowerCase();
                if (aliasMap[lowerResolvedField]) {
                  resolvedField = aliasMap[lowerResolvedField];
                }
              }
              realBaseName = resolvedField + baseSuffix;
            } else {
              const lowerBaseName = baseName.toLowerCase();
              if (aliasMap[lowerBaseName]) {
                realBaseName = aliasMap[lowerBaseName];
              } else {
                const fieldKey = Object.keys(placeholderInfo).find(k => k.toLowerCase() === baseName.toLowerCase());
                if (fieldKey) {realBaseName = fieldKey;}
              }
              if (realBaseName === 'NameT') {
                realBaseName = 'Name';
              } else {
                const lowerRealBaseName = realBaseName.toLowerCase();
                if (aliasMap[lowerRealBaseName]) {
                  realBaseName = aliasMap[lowerRealBaseName];
                }
              }
            }
            actualFieldName = realBaseName;
            const baseInfo = placeholderInfo[realBaseName];
            if (baseInfo) {
              schema = baseInfo.schema;
              if ((baseInfo.schema === 'LandInfo' || baseInfo.schema === 'AssetInfo' || baseInfo.schema === 'ContractInfo' || baseInfo.schema === 'PageInfo') && baseMatch) {
                label = `${baseInfo.label} ${baseMatch[2]}`;
              } else {
                label = baseInfo.label;
              }
            } else {
              const baseWithoutSuffix = realBaseName.replace(/\d+$/, '');
              const suffixMatch = realBaseName.match(/(\d+)$/);
              const fallbackInfo = placeholderInfo[baseWithoutSuffix];
              if (fallbackInfo) {
                schema = fallbackInfo.schema;
                if ((fallbackInfo.schema === 'LandInfo' || fallbackInfo.schema === 'AssetInfo' || fallbackInfo.schema === 'ContractInfo' || fallbackInfo.schema === 'PageInfo') && suffixMatch) {
                  label = `${fallbackInfo.label} ${suffixMatch[1]}`;
                } else {
                  label = fallbackInfo.label;
                }
              } else {
                label = baseName;
              }
            }
          }
          else {
            const match = ph.match(/^([A-Za-z_]+)(\d+)$/);
            if (match) {
              const baseName = match[1];
              const number = match[2];
              const lowerBaseName = baseName.toLowerCase();
              let realBaseName = aliasMap[lowerBaseName] || baseName;
              
              if (realBaseName === 'NameT') {
                realBaseName = 'Name';
              } else {
                const lowerRealBaseName = realBaseName.toLowerCase();
                if (aliasMap[lowerRealBaseName]) {
                  realBaseName = aliasMap[lowerRealBaseName];
                }
              }
              
              const fieldKey = Object.keys(placeholderInfo).find(k => k.toLowerCase() === realBaseName.toLowerCase());
              const baseInfo = fieldKey ? placeholderInfo[fieldKey] : null;
              if (baseInfo) {schema = baseInfo.schema;}
              if (realBaseName.toLowerCase() === 'name' || baseName.toLowerCase() === 'name') {
                label = `Họ và tên ${number}`;
              } else {
                if (baseInfo) {
                  if (baseInfo.schema === 'LandInfo' || baseInfo.schema === 'AssetInfo' || baseInfo.schema === 'ContractInfo' || baseInfo.schema === 'PageInfo') {
                    label = `${baseInfo.label} ${number}`;
                  } else {
                    label = baseInfo.label;
                  }
                } else {
                  label = baseName;
                }
              }
            }
            else {
              if (info) {
                label = info.label;
                schema = info.schema;
              }
            }
          } 
          placeholdersWithLabels.push({name: actualFieldName, originalName: ph, label: label, schema: schema});
        });
        

        const loaiDatGroups = {};
        placeholdersWithLabels.forEach(p => {
          const match = p.name.match(/^MDSD_dat(?:_([A-Z]))?(?:_([SD]))?(\d*)$/);
          if (match) {
            const letter = match[1] || '';
            const sizeDetail = match[2] || '';
            const numSuffix = match[3] || '';
            
            const baseKey = `MDSD_dat${letter ? `_${letter}` : ''}${numSuffix}`;
            const variantType = sizeDetail ? `_${sizeDetail}` : '';
            const fullVariant = `MDSD_dat${letter ? `_${letter}` : ''}${variantType}`;
            
            if (!loaiDatGroups[baseKey]) {loaiDatGroups[baseKey] = [];}
            loaiDatGroups[baseKey].push({ placeholder: p, variant: fullVariant });
          }
        });
        
        const toRemove = new Set();
        Object.values(loaiDatGroups).forEach(group => {
          if (group.length > 1) {
            const priority = { 
              'MDSD_dat_D': 3, 'MDSD_dat_S': 2, 'MDSD_dat': 1,
              'MDSD_dat_M_D': 3, 'MDSD_dat_M_S': 2, 'MDSD_dat_M': 1,
              'MDSD_dat_A_D': 3, 'MDSD_dat_A_S': 2, 'MDSD_dat_A': 1,
              'MDSD_dat_B_D': 3, 'MDSD_dat_B_S': 2, 'MDSD_dat_B': 1,
              'MDSD_dat_C_D': 3, 'MDSD_dat_C_S': 2, 'MDSD_dat_C': 1,
              'MDSD_dat_D_D': 3, 'MDSD_dat_D_S': 2, 'MDSD_dat_D': 1,
              'MDSD_dat_E_D': 3, 'MDSD_dat_E_S': 2, 'MDSD_dat_E': 1,
              'MDSD_dat_F_D': 3, 'MDSD_dat_F_S': 2, 'MDSD_dat_F': 1,
              'MDSD_dat_G_D': 3, 'MDSD_dat_G_S': 2, 'MDSD_dat_G': 1,
              'MDSD_dat_H_D': 3, 'MDSD_dat_H_S': 2, 'MDSD_dat_H': 1,
              'MDSD_dat_I_D': 3, 'MDSD_dat_I_S': 2, 'MDSD_dat_I': 1,
              'MDSD_dat_J_D': 3, 'MDSD_dat_J_S': 2, 'MDSD_dat_J': 1,
              'MDSD_dat_K_D': 3, 'MDSD_dat_K_S': 2, 'MDSD_dat_K': 1,
              'MDSD_dat_L_D': 3, 'MDSD_dat_L_S': 2, 'MDSD_dat_L': 1,
              'MDSD_dat_N_D': 3, 'MDSD_dat_N_S': 2, 'MDSD_dat_N': 1,
              'MDSD_dat_O_D': 3, 'MDSD_dat_O_S': 2, 'MDSD_dat_O': 1,
              'MDSD_dat_P_D': 3, 'MDSD_dat_P_S': 2, 'MDSD_dat_P': 1,
              'MDSD_dat_Q_D': 3, 'MDSD_dat_Q_S': 2, 'MDSD_dat_Q': 1,
              'MDSD_dat_R_D': 3, 'MDSD_dat_R_S': 2, 'MDSD_dat_R': 1,
              'MDSD_dat_T_D': 3, 'MDSD_dat_T_S': 2, 'MDSD_dat_T': 1,
              'MDSD_dat_U_D': 3, 'MDSD_dat_U_S': 2, 'MDSD_dat_U': 1,
              'MDSD_dat_V_D': 3, 'MDSD_dat_V_S': 2, 'MDSD_dat_V': 1,
              'MDSD_dat_W_D': 3, 'MDSD_dat_W_S': 2, 'MDSD_dat_W': 1,
              'MDSD_dat_X_D': 3, 'MDSD_dat_X_S': 2, 'MDSD_dat_X': 1,
              'MDSD_dat_Y_D': 3, 'MDSD_dat_Y_S': 2, 'MDSD_dat_Y': 1,
              'MDSD_dat_Z_D': 3, 'MDSD_dat_Z_S': 2, 'MDSD_dat_Z': 1
            };
            
            group.sort((a, b) => {
              const priorityA = priority[a.variant] || 0;
              const priorityB = priority[b.variant] || 0;
              return priorityB - priorityA;
            });
            
            for (let i = 1; i < group.length; i++) {
              toRemove.add(group[i].placeholder.name);
            }
          }
        });
        
        const filteredPlaceholders = placeholdersWithLabels.filter(p => !toRemove.has(p.name));
        const placeholdersWithData = filteredPlaceholders.filter(placeholder => {
          if (placeholder.name === 'TT' || placeholder.name === 'LB') {return false;}
          if (placeholder.name.startsWith('Chia_LD')) {return false;}
          const match = placeholder.name.match(/^([A-Za-z_]+?)(\d*)$/);
          if (match) {
            const baseName = match[1];
            if (baseName.endsWith('TXT') || baseName.endsWith('VND') || baseName.endsWith('*')) {
              return false;
            }
          }
          
          const hasData = filteredProfiles.some(profile => {
            const value = profile.data[placeholder.name];
            return value !== null && value !== undefined && value !== '' && !(typeof value === 'string' && value.trim() === '');
          });
          return hasData;
        });
        
        placeholdersWithData.sort((a, b) => {
          const schemaOrder = { 'PersonalInfo': 1,'LandInfo': 2, 'ContractInfo': 3,'PageInfo': 4, 'AssetInfo': 5};
          
          const getNumericSuffix = (name) => {
            const match = name.match(/(\d+)$/);
            if (!match) {return 0;}
            return parseInt(match[1]);
          };
          const getBaseName = (name) => {return name.replace(/\d+$/, '');};
          
          const suffixA = getNumericSuffix(a.name);
          const suffixB = getNumericSuffix(b.name);
          
          if (a.schema === 'PersonalInfo' && b.schema !== 'PersonalInfo') {
            return -1;
          }
          if (a.schema !== 'PersonalInfo' && b.schema === 'PersonalInfo') {
            return 1;
          }
          
          if (a.schema === 'PersonalInfo' && b.schema === 'PersonalInfo') {
            if (suffixA !== suffixB) {return suffixA - suffixB;}
            const baseA = getBaseName(a.name);
            const baseB = getBaseName(b.name);
            const fieldOrderA = fieldOrder[baseA] || 999;
            const fieldOrderB = fieldOrder[baseB] || 999;
            if (fieldOrderA !== fieldOrderB) {return fieldOrderA - fieldOrderB;}
            return baseA.localeCompare(baseB);
          }
          
          if (suffixA !== suffixB) {return suffixA - suffixB;}
          
          const orderA = schemaOrder[a.schema] || 999;
          const orderB = schemaOrder[b.schema] || 999;
          if (orderA !== orderB) {return orderA - orderB;}
          const baseA = getBaseName(a.name);
          const baseB = getBaseName(b.name);
          const fieldOrderA = fieldOrder[baseA] || 999;
          const fieldOrderB = fieldOrder[baseB] || 999;
          if (fieldOrderA !== fieldOrderB) {return fieldOrderA - fieldOrderB;}
          return baseA.localeCompare(baseB);
        });

        if (placeholdersWithData.length === 0) {
          showError(`Không có placeholder hợp lệ để xuất Excel`);
          return;
        }

        const result = await window.ipcRenderer.invoke('export-profiles-to-excel', {
          commune: commune,
          folderName: this.selectedFolder.name,
          fileName: fileName,
          profiles: filteredProfiles,
          placeholders: placeholdersWithData
        });
        
        ExcelLoadingModal.updateProgress(90);

        if (result.success) {
          ExcelLoadingModal.updateMessage('Hoàn thành!', 'Đang mở thư mục...');
          setTimeout(() => {
            ExcelLoadingModal.hide();
            showSuccess(`Đã xuất ${filteredProfiles.length} hồ sơ ra Excel thành công!`);
          }, 500);
        } else {
          ExcelLoadingModal.hide();
          showError(`Không thể xuất Excel: ${result.error}`);
        }
      } catch (error) {
        ExcelLoadingModal.hide();
        showError(`Lỗi xuất Excel: ${error.message}`);
      }
    }
  }
  if (typeof window !== 'undefined') {window.fileManager = new FileManager();}
})();