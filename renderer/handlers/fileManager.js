(function() {
  const BaseModal = window.BaseModal;
  if (!BaseModal) {return;}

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

    async onInit() {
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
        const fullPath = `${templatesRoot}\\${folderPath.replace(/\//g, '\\')}`;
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
            <div class="file-manager-sidebar-header">
              <h3>Folders</h3>
            </div>
            <div id="folderListContainer" class="folder-list-container">
              <!-- Folder list will be rendered here -->
            </div>
          </div>
          <div class="file-manager-main">
            <div class="file-manager-main-header">
              <h3 id="currentFolderName">Chọn folder</h3>
              <button id="addFileBtn" class="file-add-btn" disabled>
                ➕ Thêm file
              </button>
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
          if (folderName) {window.fileManager.selectFolder(folderName);}
        });
      }

      const fileContainer = this.querySelector('#fileListContainer');
      if (fileContainer) {
        this.addDelegatedListener(fileContainer, '.file-open-btn', 'click', function(e) {
          const fileName = this.getAttribute('data-file-name');
          if (fileName) {window.fileManager.handleOpenFile(fileName);}
        });

        this.addDelegatedListener(fileContainer, '.file-delete-btn', 'click', function(e) {
          const fileName = this.getAttribute('data-file-name');
          if (fileName) {window.fileManager.handleDeleteFile(fileName);}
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
              <button class="file-item-btn file-open-btn" data-file-name="${fileName}" title="Mở file">
                📖
              </button>
              <button class="file-item-btn file-delete-btn" data-file-name="${fileName}" title="Xóa file">
                🗑️
              </button>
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
              tempPath = await window.ipcRenderer.invoke('save-temp-file', {
                buffer: buffer,
                fileName: file.name
              });
            } catch (tempError) {
              throw new Error(`Không thể lưu file tạm: ${tempError.message}`);
            }

            if (!tempPath) {
              throw new Error('Không nhận được đường dẫn file tạm từ hệ thống');
            }
            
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
      if (!this.selectedFolder) return;

      try {
        const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
        const filePath = `${templatesRoot}\\${this.selectedFolder.path.replace(/\//g, '\\')}\\${fileName}`;     
        await window.ipcRenderer.invoke('open-file-path', filePath);
      } catch (error) {
        showError('Không thể mở file');
      }
    }

    async addPlaceholdersToBaseConfig(placeholderConfigs) {
      await window.ipcRenderer.invoke('write-base-config', placeholderConfigs);
    }

    async deleteFieldFromBaseConfig(schemaName, fieldName) {
      await window.ipcRenderer.invoke('delete-field-from-base-config', { schemaName, fieldName });
    }

    async showConfigWizard(fileName, tempFilePath) {
          try {
            if (!this.selectedFolder) {
              showError('Không có folder nào được chọn');
              await this.cleanupTempFile(tempFilePath);
              return;
            }

            const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
            const folderPath = `${templatesRoot}\\${this.selectedFolder.path.replace(/\//g, '\\')}`;
            const filePath = tempFilePath;
            if (!tempFilePath) {throw new Error('Temp file path is missing');}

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
              const placeholderConfigs = await placeholderConfigWizard.open(
                detectionResult.newPlaceholders,
                mergedConfig
              );

              if (!placeholderConfigs) {
                showInfo('Đã hủy cấu hình placeholder mới');
                await this.cleanupTempFile(tempFilePath);
                return;
              }

              try {
                await this.addPlaceholdersToBaseConfig(placeholderConfigs);
                showSuccess(`Đã thêm ${detectionResult.newPlaceholders.length} placeholder mới vào baseConfig.json!`);
                
                if (window.clearConfigCache) {
                  window.clearConfigCache();
                }
              } catch (error) {
                console.error('Error adding to baseConfig:', error);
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
                this.files = await this.loadFilesInFolder(this.selectedFolder.path);
                this.renderFileList();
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
              
              if (!finalAnalysis || !finalAnalysis.placeholders || finalAnalysis.placeholders.length === 0) {
                finalAnalysis = analysis;
              }
            }

            const generator = new window.ConfigGenerator();
            if (!finalAnalysis || typeof finalAnalysis !== 'object') {
              throw new Error('Invalid analysis result from PlaceholderAnalyzer');
            }

            const templateEntry = generator.generateTemplateEntry(fileName, finalAnalysis, finalMergedConfig);
            if (!templateEntry || typeof templateEntry !== 'object') {throw new Error('Failed to generate template entry');}
            const autoCreatedSubgroups = templateEntry._metadata?.autoCreatedSubgroups || []; 
            const wizard = window.configWizard;
            const result = await wizard.open(fileName, templateEntry, autoCreatedSubgroups, folderPath, finalMergedConfig);

            if (result) {
              const { templateEntry: updatedTemplateEntry } = result;
              let fileCopied = false;
              let targetFilePath = null;
              try {
                const targetFolder = `${templatesRoot}\\${this.selectedFolder.path.replace(/\//g, '\\')}`;
                let finalFileName = null;
                try {
                  finalFileName = await window.ipcRenderer.invoke('copy-file-to-folder', {sourcePath: tempFilePath, targetFolder: targetFolder, fileName: fileName});
                  fileCopied = true;
                  targetFilePath = `${targetFolder}\\${finalFileName}`;
                  await this.cleanupTempFile(tempFilePath);
                } catch (copyError) {
                  throw new Error(`Không thể copy file vào folder: ${copyError.message}`);
                }
                if (!finalFileName) {throw new Error('Copy file thất bại: Không nhận được tên file từ hệ thống');}
                
                const existingTemplateIndex = existingConfig.templates.findIndex(t => t.filename === fileName);
                if (existingTemplateIndex !== -1) {
                  existingConfig.templates[existingTemplateIndex] = updatedTemplateEntry;
                } else {
                  existingConfig.templates.push(updatedTemplateEntry);
                }

                await configManager.writeConfig(folderPath, existingConfig);
                this.files = await this.loadFilesInFolder(this.selectedFolder.path);
                this.renderFileList();
                window.dispatchEvent(new CustomEvent('templates-updated', { detail: { folderName: this.selectedFolder.name } }));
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
              this.files = await this.loadFilesInFolder(this.selectedFolder.path);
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
              this.files = await this.loadFilesInFolder(this.selectedFolder.path);
              this.renderFileList();
            } catch (reloadError) {}
          }
        }


    async handleDeleteFile(fileName) {
      if (!this.selectedFolder) {
        showError('Không có folder nào được chọn');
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
        const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
        const folderPath = `${templatesRoot}\\${this.selectedFolder.path.replace(/\//g, '\\')}`;
        const filePath = `${folderPath}\\${fileName}`;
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
        this.files = await this.loadFilesInFolder(this.selectedFolder.path);
        this.renderFileList();
        window.dispatchEvent(new CustomEvent('templates-updated', { 
          detail: { folderName: this.selectedFolder.name } 
        }));
      } catch (error) {
        showError(`Không thể xóa file: ${error.message || 'Lỗi không xác định'}`);
      }
    }

    async cleanupTempFile(tempFilePath) {
      if (!tempFilePath) return;
      try {
        await window.ipcRenderer.invoke('delete-temp-file', tempFilePath);
      } catch (error) {
        console.warn('Failed to cleanup temp file:', error);
      }
    }

    async showBaseConfigFields() {
      try {
        const baseConfig = await window.ipcRenderer.invoke('read-base-config');
        
        if (!baseConfig || !baseConfig.fieldSchemas) {
          showError('Không thể tải danh sách trường dữ liệu');
          return;
        }
        
        const schemaOrder = ['PersonalInfo', 'LandInfo', 'PageInfo'];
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
              <div class="placeholder-info-tabs">
        `;
        
        sortedSchemas.forEach((schemaName, index) => {
          const schema = baseConfig.fieldSchemas[schemaName];
          const isActive = index === 0 ? 'active' : '';
          const icon = schemaName === 'PersonalInfo' ? '👤' : 
                      schemaName === 'LandInfo' ? '🏞️' : 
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
            const badgeText = field.name;
            
            modalHTML += `
                  <div class="placeholder-info-item placeholder-info-item-deletable" data-field-name="${field.name}" data-schema="${schemaName}">
                    <span class="placeholder-info-badge">${badgeText}</span>
                    <span class="placeholder-info-label">
                      <span class="placeholder-info-label-inner" data-text="${fieldLabel} ${isRequired}">${fieldLabel} ${isRequired}</span>
                      ${hasAlias ? `<span class="placeholder-info-alias" data-text="${field.aliases}">${field.aliases}</span>` : ''}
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
            </div>
          </div>
        `;
        
        const existingModal = document.getElementById('placeholderInfoModal');
        if (existingModal) {
          existingModal.remove();
        }
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        const modal = document.getElementById('placeholderInfoModal');
        modal.style.display = 'flex';
        
        const closeModal = () => {
          modal.style.display = 'none';
          setTimeout(() => {
            if (modal && modal.parentNode) {
              modal.remove();
            }
          }, 300);
        };
        
        const closeBtn = document.getElementById('closePlaceholderInfoBtn');
        if (closeBtn) {
          closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeModal();
          });
        }
        
        modal.addEventListener('click', (e) => {
          if (e.target === modal) {
            closeModal();
          }
        });
        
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

        // Thêm chức năng tìm kiếm
        const searchInput = document.getElementById('placeholderSearchInput');
        if (searchInput) {
          searchInput.addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase().trim();
            const allItems = modal.querySelectorAll('.placeholder-info-item');
            
            allItems.forEach(item => {
              const badge = item.querySelector('.placeholder-info-badge');
              const label = item.querySelector('.placeholder-info-label-inner');
              const alias = item.querySelector('.placeholder-info-alias');
              
              const badgeText = badge ? badge.textContent.toLowerCase() : '';
              const labelText = label ? label.getAttribute('data-text').toLowerCase() : '';
              const aliasText = alias ? alias.getAttribute('data-text').toLowerCase() : '';
              
              const matches = badgeText.includes(searchTerm) || 
                            labelText.includes(searchTerm) || 
                            aliasText.includes(searchTerm);
              
              if (matches || searchTerm === '') {
                item.style.display = 'flex';
              } else {
                item.style.display = 'none';
              }
            });

            // Ẩn/hiện tab nếu không có kết quả
            const tabContents = modal.querySelectorAll('.placeholder-info-tab-content');
            tabContents.forEach(content => {
              const visibleItems = content.querySelectorAll('.placeholder-info-item[style*="flex"], .placeholder-info-item:not([style*="none"])');
              const hasVisibleItems = Array.from(visibleItems).some(item => 
                !item.style.display || item.style.display === 'flex'
              );
              
              if (searchTerm === '' || hasVisibleItems) {
                content.style.display = '';
              } else {
                content.style.display = 'none';
              }
            });

            // Cập nhật trạng thái tab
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
            
            showConfirm(
              `Xác nhận xóa trường "${fieldName}"?\n\nTrường này sẽ bị xóa khỏi hệ thống.`,
              async () => {
                try {
                  await self.deleteFieldFromBaseConfig(schemaName, fieldName);
                  showInfo(`Đã xóa trường "${fieldName}"`);
                  closeModal();
                  setTimeout(() => self.showBaseConfigFields(), 300);
                } catch (error) {
                  showError(`Không thể xóa trường: ${error.message}`);
                }
              },
              () => {}
            );
          });
        });
        
      } catch (error) {
        console.error('Error showing base config fields:', error);
        showError('Không thể hiển thị danh sách trường dữ liệu');
      }
    }

    async showPlaceholderInfo(folderPath) {
      try {
        const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
        const fullPath = `${templatesRoot}\\${folderPath.replace(/\//g, '\\')}`;
        
        let config = null;
        if (typeof window.loadFolderConfig === 'function') {
          config = await window.loadFolderConfig(fullPath);
        }
        
        if (!config) {
          showError(`Không tìm thấy config.json trong folder này`);
          return;
        }
        
        const schemaInfo = {};
        const defaultSchemaNames = {
          'PersonalInfo': 'Thông tin cá nhân',
          'LandInfo': 'Thông tin đất đai',
          'PageInfo': 'Thông tin khác'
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
        const schemaOrder = ['PersonalInfo', 'LandInfo', 'PageInfo'];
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
        if (existingModal) {
          existingModal.remove();
        }
        
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        const modal = document.getElementById('placeholderInfoModal');
        modal.style.display = 'flex';
        
        const closeModal = () => {
          modal.style.display = 'none';
          setTimeout(() => {
            if (modal && modal.parentNode) {
              modal.remove();
            }
          }, 300);
        };
        
        const closeBtn = document.getElementById('closePlaceholderInfoBtn');
        if (closeBtn) {
          closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeModal();
          });
        }
        
        const tabs = modal.querySelectorAll('.placeholder-info-tab');
        tabs.forEach(tab => {
          tab.addEventListener('click', () => {
            const targetTab = tab.getAttribute('data-tab');
        
            modal.querySelectorAll('.placeholder-info-tab').forEach(t => t.classList.remove('active'));
            modal.querySelectorAll('.placeholder-info-tab-content').forEach(c => c.classList.remove('active'));
            tab.classList.add('active');
            const content = modal.querySelector(`.placeholder-info-tab-content[data-content="${targetTab}"]`);
            if (content) {
              content.classList.add('active');
            }
          });
        });

        // Thêm chức năng tìm kiếm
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

            // Ẩn/hiện tab nếu không có kết quả
            const tabContents = modal.querySelectorAll('.placeholder-info-tab-content');
            tabContents.forEach(content => {
              const visibleItems = content.querySelectorAll('.placeholder-info-item[style*="flex"], .placeholder-info-item:not([style*="none"])');
              const hasVisibleItems = Array.from(visibleItems).some(item => 
                !item.style.display || item.style.display === 'flex'
              );
              
              if (searchTerm === '' || hasVisibleItems) {
                content.style.display = '';
              } else {
                content.style.display = 'none';
              }
            });

            // Cập nhật trạng thái tab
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
        
        modal.addEventListener('click', (e) => {
          if (e.target === modal) {
            closeModal();
          }
        });
        
      } catch (error) {
        showError(`Không thể tải thông tin trường dữ liệu: ${error.message}`);
      }
    }


  }

  if (typeof window !== 'undefined') {window.fileManager = new FileManager();}
})();