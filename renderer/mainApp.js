class MainApp {
  constructor() {
    this.selectedFolder = null;
    this.selectedFile = null;
    this.expandedFolder = null;
    this.templates = [];
    this.files = [];
    this.formData = {};
    this.isLoading = false;
    this.lastExportedPath = null;
    this.sessionRestoreChecked = false;
    this.suppressCreateProfileDialog = false;
  }

  async init() {
    try {
      await this.loadTemplates();
      this.setupEventListeners();
      this.updateUI(); 
      setTimeout(() => { this.showProfileSelectionModal();}, 100);
      setTimeout(async () => { await this.checkAndRestoreSession(); this.sessionRestoreChecked = true;}, 300);
    } catch (error) {
      this.showError('Không thể khởi tạo ứng dụng');
    }
  }

  async showProfileSelectionModal() {
    const autoSelectProfileStr = localStorage.getItem('autoSelectProfile');
    if (autoSelectProfileStr) {
      try {
        const profileInfo = JSON.parse(autoSelectProfileStr);
        const now = Date.now();
        const timeElapsed = now - profileInfo.timestamp;
        
        if (profileInfo.timestamp && timeElapsed < 10000) {
          localStorage.removeItem('autoSelectProfile');
          
          if (window.profileManager && profileInfo.commune && profileInfo.profileName) {
            await window.profileManager.ensureCache();
            const profileExists = window.profileManager.profileExists(profileInfo.commune, profileInfo.profileName);
            
            if (!profileExists) {
              window.notificationManager.show(
                `Không tìm thấy hồ sơ "${profileInfo.profileName}" trong xã "${profileInfo.commune}"`,
                'error'
              );
              return;
            }
            
            const selected = window.profileManager.selectProfile(profileInfo.commune, profileInfo.profileName);
            
            if (selected) {
              await window.profileManager.ensureProfileDataLoaded(profileInfo.commune, profileInfo.profileName);
              
              if (window.updateProfileIndicator) { 
                window.updateProfileIndicator();
              }
              
              if (window.mainAppInstance) {
                await window.mainAppInstance.loadTemplates();
                window.mainAppInstance.renderTemplates();
                window.mainAppInstance.updateFormStatus();
                window.mainAppInstance.updateExportButton();
              }
              
              setTimeout(() => {
                if (window.notificationManager) {
                  window.notificationManager.show(`Đã tự động chọn hồ sơ: ${profileInfo.profileName}`,'success');
                }
              }, 500);
            } else {
              window.notificationManager.show(
                `Không thể chọn hồ sơ "${profileInfo.profileName}"`,
                'error'
              );
            }
          }
          return;
        } else {
          localStorage.removeItem('autoSelectProfile');
        }
      } catch (error) {
        console.error('Error auto-selecting profile:', error);
        localStorage.removeItem('autoSelectProfile');
        window.notificationManager.show('Lỗi khi tự động chọn hồ sơ: ' + error.message, 'error');
      }
    }
    
    const modal = document.createElement('div');
    modal.className = 'profile-selection-modal';
    modal.innerHTML = `
      <div class="profile-selection-overlay"></div>
      <div class="profile-selection-content">
        <div class="profile-selection-icon">📁</div>
        <h3 class="profile-selection-title">Chọn hồ sơ làm việc</h3>
        <p class="profile-selection-message">Bạn muốn chọn hồ sơ hiện tại, hay tạo hồ sơ mới?</p>
        <div class="profile-selection-actions">
          <button class="profile-selection-btn profile-selection-btn-latest">Không</button>
          <button class="profile-selection-btn profile-selection-btn-create">Tạo mới</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    setTimeout(() => modal.classList.add('show'), 10);

    const close = () => {
      modal.classList.remove('show');
      setTimeout(() => modal.remove(), 300);
    };

    modal.querySelector('.profile-selection-btn-latest').onclick = async () => {
      close();
      if (window.profileManager && window.profileManager.autoSelectLastUsedProfile) {
        const result = await window.profileManager.autoSelectLastUsedProfile();
        if (result.commune && result.profile) {
          window.profileManager.selectProfile(result.commune, result.profile);
          await window.profileManager.ensureProfileDataLoaded(result.commune, result.profile);
          if (window.profileManagerUI?.syncUiAfterProfileSelected) {
            window.profileManagerUI.syncUiAfterProfileSelected();
          }
        }
      }
    };

    modal.querySelector('.profile-selection-btn-create').onclick = () => {
      close();
      if (window.profileManagerUI && window.profileManagerUI.showCreateProfileModal) {
        setTimeout(() => { window.profileManagerUI.showCreateProfileModal();}, 300);
      }
    };

    modal.querySelector('.profile-selection-overlay').onclick = async () => {
      close();
      if (window.profileManager && window.profileManager.autoSelectLastUsedProfile) {
        const result = await window.profileManager.autoSelectLastUsedProfile();
        if (result.commune && result.profile) {
          window.profileManager.selectProfile(result.commune, result.profile);
          await window.profileManager.ensureProfileDataLoaded(result.commune, result.profile);
          if (window.profileManagerUI?.syncUiAfterProfileSelected) {
            window.profileManagerUI.syncUiAfterProfileSelected();
          }
        }
      }
    };
  }

  async checkAndRestoreSession() {}

  showNotification(message, type = 'info') {
    if (type === 'success' && window.showSuccess) {
      window.showSuccess(message);
    } else if (type === 'error' && window.showError) {
      window.showError(message);
    } else if (type === 'warning' && window.showWarning) {
      window.showWarning(message);
    } else if (window.showInfo) {
      window.showInfo(message);
    }
  }

  async loadTemplates() {
    try {
      const config = await this.loadMainConfig();
      if (config && config.folders) {
        this.templates = await Promise.all(config.folders.map(async (folderConfig) => {
          try {
            const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
            const folderPath = window.joinTemplatePath(templatesRoot, folderConfig.path);
            const folderExists = await window.ipcRenderer.invoke("check-folder-exists", folderPath);
            if (!folderExists) {return null;}
            const files = await window.ipcRenderer.invoke("get-files-in-folder", folderPath);
            return {
              name: folderConfig.name,
              displayName: folderConfig.name,
              description: folderConfig.description,
              icon: this.getFolderIcon(folderConfig),
              fileCount: files.length,
              files: files,
              path: folderConfig.path
            };
          } catch (error) {
            return null;
          }
        }));
        this.templates = this.templates.filter(template => template !== null);
      } else {
        this.templates = [];
      }
    } catch (error) {
      throw error;
    }
  }

  async loadMainConfig() {
    try {
      if (window.ipcRenderer) {
        return await window.ipcRenderer.invoke("load-main-config");
      } else {
        return {
          folders: [
            {
              name: "HĐ chuyển nhượng",
              path: "templates/HĐ chuyển nhượng",
              description: "Hợp đồng chuyển nhượng quyền sử dụng đất"
            }
          ]
        };
      }
    } catch (error) {
      return null;
    }
  }

  getFolderIcon(folderConfig) {
    if (folderConfig.icon) {return folderConfig.icon;}
    return '📁';
  }

  setupEventListeners() {
    const checkBtn = window.stateManager.getElement('checkBtn');
    const exportBtn = window.stateManager.getElement('exportBtn');
    const saveProfileBtn = window.stateManager.getElement('saveProfileBtn');
    if (checkBtn) {checkBtn.addEventListener('click', () => this.handleCheck());}
    if (exportBtn) {exportBtn.addEventListener('click', () => this.handleExport());}
    if (saveProfileBtn) {saveProfileBtn.addEventListener('click', () => this.handleSaveProfile());}
    document.addEventListener('click', (e) => {
      if (e.target.closest('.scan-cccd-subgroup-btn')) {
        const btn = e.target.closest('.scan-cccd-subgroup-btn');
        const subgroupId = btn.getAttribute('data-subgroup');
        if (window.openOCRScanner) { window.openOCRScanner(subgroupId);}
      }
      
      if (e.target.closest('.load-history-subgroup-btn')) {
        if (window.historyLoader) { window.historyLoader.loadHistoryForCurrentFile();}
      }
    });

    this.setupTemplateListeners();
    window.addEventListener('profile-changed', () => { this.renderTemplates();});
    window.addEventListener('templates-updated', async (e) => {
      const folderName = e.detail?.folderName;
      try {
        this.currentConfig = null;
        window.currentTemplate = null;
        if (window.clearConfigCache && typeof window.clearConfigCache === 'function') { window.clearConfigCache();}
        if (window.stateManager && typeof window.stateManager.invalidateDOMCache === 'function') { window.stateManager.invalidateDOMCache();}
        await this.loadTemplates();
        this.renderTemplates();
        if (folderName) {
          const folder = this.templates.find(t => t.name === folderName);
          if (folder) {
            this.expandedFolder = folderName;
            this.selectedFolder = folderName;
            await this.loadFilesInFolder(folderName);
            this.renderTemplates();
            showSuccess(`Folder "${folderName}" đã được cập nhật. Click vào file để xem form.`);
          }
        }
      } catch (error) {
        showError('Không thể reload templates. Vui lòng refresh lại trang.');
      }
    });
  }

  setupTemplateListeners() {
    const templateList = window.stateManager.getElement('templateList');
    if (!templateList) return;
    templateList.removeEventListener('click', this.handleTemplateClick);
    this.handleTemplateClick = (event) => {
      const folderItem = event.target.closest('.folder-item');
      if (!folderItem) return;
      const templateName = folderItem.dataset.templateName;
      this.selectFolder(templateName);
    };
    templateList.addEventListener('click', this.handleTemplateClick);
  }

  async selectFolder(folderName) {
    try {
      if (this.expandedFolder === folderName) {
        if (this.selectedFile) {
          this.expandedFolder = null;
        } else {
          this.expandedFolder = null;
          this.selectedFolder = null;
          this.selectedFile = null;
          this.files = [];
        }
      } else {
        this.expandedFolder = folderName;
        this.selectedFolder = folderName;
        if (this.selectedFolder !== folderName) { this.selectedFile = null;}
        await this.loadFilesInFolder(folderName);
      }
      this.updateFolderSelection();
      this.updateFormStatus();
      this.renderTemplates(); 
      if (!this.expandedFolder && !this.selectedFile) { this.clearFormArea();}
      this.updateExportButton();
    } catch (error) {
      this.showError('Không thể tải files trong folder này');
    }
  }

  async selectFile(fileName) {
    try {
      const profileId = window.profileManager?.getSelectedProfileId();
      if (!profileId || !profileId.commune || !profileId.profile) {
        showWarning('Vui lòng chọn bộ hồ sơ trước khi làm việc');
        if (window.managementPage) { setTimeout(() => { window.managementPage.openProfileManagement();}, 500);}
        return;
      }
      this.selectedFile = fileName;
      this.updateFileSelection();
      this.updateFormStatus();
      await this.loadFormForFile(fileName);
      this.updateExportButton();
    } catch (error) {
      this.showError('Không thể tải form cho file này');
    }
  }

  showCreateProfileDialog(fileName) {
    const profileId = window.profileManager?.getSelectedProfileId();
    const hasProfile = profileId && profileId.commune && profileId.profile;
    const existingModal = document.getElementById('createProfileConfirmOverlay');
    if (existingModal) { existingModal.remove();}
    const overlay = document.createElement('div');
    overlay.className = 'create-profile-confirm-overlay';
    overlay.id = 'createProfileConfirmOverlay';
    const modal = document.createElement('div');
    modal.className = 'create-profile-confirm-modal';
    const header = document.createElement('div');
    header.className = 'create-profile-confirm-header';
    const title = document.createElement('h3');
    title.textContent = '📁 Tạo hồ sơ mới';
    header.appendChild(title);
    const body = document.createElement('div');
    body.className = 'create-profile-confirm-body';
    const prompt = document.createElement('p');
    prompt.textContent = 'Có tạo hồ sơ mới không?';
    body.appendChild(prompt);

    if (hasProfile) {
      const profileInfo = document.createElement('p');
      profileInfo.className = 'current-profile-info';
      profileInfo.textContent = `Hồ sơ hiện tại: ${profileId.commune} - ${profileId.profile}`;
      body.appendChild(profileInfo);
    }

    const footer = document.createElement('div');
    footer.className = 'create-profile-confirm-footer';
    const skipLabel = document.createElement('label');
    skipLabel.className = 'create-profile-confirm-skip';
    const skipCheckbox = document.createElement('input');
    skipCheckbox.type = 'checkbox';
    skipCheckbox.id = 'skipCreateProfileConfirm';
    skipLabel.append(skipCheckbox, document.createTextNode(' Không hiển thị lại'));
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn btn-secondary';
    cancelBtn.id = 'cancelCreateProfileConfirm';
    cancelBtn.textContent = 'Không';
    const confirmBtn = document.createElement('button');
    confirmBtn.className = 'btn btn-primary';
    confirmBtn.id = 'confirmCreateProfileConfirm';
    confirmBtn.textContent = 'Có';
    footer.append(skipLabel, cancelBtn, confirmBtn);
    modal.append(header, body, footer);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    this.pendingFileName = fileName;
    const applySkipPreference = () => { if (skipCheckbox.checked) { this.suppressCreateProfileDialog = true;}};

    const closeModal = () => {
      overlay.remove();
      this.pendingFileName = null;
    };

    cancelBtn.addEventListener('click', () => {
      applySkipPreference();
      closeModal();
      if (hasProfile) { this.selectFile(fileName);}
    });

    confirmBtn.addEventListener('click', () => {
      applySkipPreference();
      closeModal();
      if (window.managementPage) { window.managementPage.openProfileManagement();}
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        applySkipPreference();
        closeModal();
      }
    });

    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        applySkipPreference();
        closeModal();
        document.removeEventListener('keydown', handleEsc);
      }
    };
    document.addEventListener('keydown', handleEsc);
  }

  async loadFilesInFolder(folderName) {
    try {
      const template = this.templates.find(t => t.name === folderName);
      if (template) {
        const folderPath = template.path;
        let config = null;
        try {
          if (window.loadFolderConfig) { config = await window.loadFolderConfig(folderPath, true);}
        } catch (error) {}
        this.files = template.files.map(fileName => {
          let displayName = fileName.replace('.docx', '');
          if (config && config.templates) {
            const templateConfig = config.templates.find(t => t.filename === fileName);
            if (templateConfig && templateConfig.name) { displayName = templateConfig.name;}
          }
          return {name: fileName, displayName: displayName, icon: '📄'};
        });
      } else {
        this.files = [];
      }
    } catch (error) {
      this.files = [];
    }
  }

  async loadFormForFile(fileName) {
    try {
      if (window.cleanupGenericFormState && typeof window.cleanupGenericFormState === 'function') {
        try {
          window.cleanupGenericFormState();
        } catch (error) {
          console.error('Error cleaning up previous form state:', error);
        }
      }
      this.showFormLoading();
      const templatesRoot = window.ipcRenderer ? await window.ipcRenderer.invoke("get-templates-root") : 'templates';
      const selectedTemplate = this.templates.find(t => t.name === this.selectedFolder);
      if (!selectedTemplate) { throw new Error(`Template not found: ${this.selectedFolder}`);}
      const folderPath = window.joinTemplatePath(templatesRoot, selectedTemplate.path);
      const placeholders = await this.loadPlaceholdersForFile(folderPath, fileName);
      if (window.clearConfigCache && typeof window.clearConfigCache === 'function') {window.clearConfigCache(folderPath);}
      const folderConfig = await this.loadConfig(folderPath);
      this.currentConfig = folderConfig;
      const profileId = window.profileManager?.getSelectedProfileId?.();
      if (profileId?.commune && profileId?.profile) {
        await window.profileManager?.ensureProfileDataLoaded?.(profileId.commune, profileId.profile);
      }
      if (folderConfig && folderConfig.templates) {
        const matchedTemplate = this.findMatchingTemplate(placeholders, folderConfig.templates, fileName);
        if (matchedTemplate) {
          const filteredConfig = this.buildFilteredConfig(folderConfig, matchedTemplate);
          window.currentTemplate = { config: filteredConfig, selectedFile: matchedTemplate, fileName: fileName, folderPath: folderPath};
          window.visibleSubgroups = new Set();
          window.defaultVisibleSubgroups = new Set();
          window.enabledGroups = null;
          if (window.renderGenericForm) {
            await window.renderGenericForm(placeholders, filteredConfig, folderPath);
            if (window.mountGlobalLayoutSwitcher) { window.mountGlobalLayoutSwitcher(); }
          } else {
            throw new Error('renderGenericForm not available');
          } 
          setTimeout(() => {this.injectOCRButtonToFirstForm();}, 100);
        } else {
          throw new Error(`No template matches found for file: ${fileName}`);
        }
      } else {
        throw new Error('No config.json found in folder');
      }
    } catch (error) {
      this.showFormError('Không thể tải form');
    }
  }

  async openConfigWizardForFile(folderPath, fileName, placeholders) {
    try {
      const finalMergedConfig = await this.loadConfig(folderPath);
      const analyzer = new window.PlaceholderAnalyzer();
      const filePath = `${folderPath}/${fileName}`;
      const analysis = await analyzer.analyzePlaceholders(filePath);
      if (!analysis || !analysis.placeholders || analysis.placeholders.length === 0) {
        window.notificationManager.info('Không thể phân tích placeholders từ file');
        return;
      }
      const generator = new window.ConfigGenerator();
      const templateEntry = generator.generateTemplateEntry(fileName, analysis, finalMergedConfig);
      if (!templateEntry || typeof templateEntry !== 'object') {
        window.notificationManager.info('Không thể tạo template entry');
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
            const path = require('path');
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
                if (window.clearBCNBNCNCache) { window.clearBCNBNCNCache();}
              }
            }
          } catch (renameError) {
            window.notificationManager.error(`Không thể đổi tên file: ${renameError.message}`);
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
        window.notificationManager.info('Đã lưu cấu hình template thành công!');
        await this.selectFile(needsRename ? newFileName : fileName);
      }
    } catch (error) {
      console.error('Error opening config wizard:', error);
      window.notificationManager.warning(`Không thể mở cấu hình template.\n\nLỗi: ${error.message}`);
    }
  }

  findMatchingTemplate(placeholders, templates, fileName) {
    for (const template of templates) { if (template.filename === fileName) {return template;}}
    return null;
  }

  injectOCRButtonToFirstForm() {
    const allSubgroups = document.querySelectorAll('.form-subgroup');
    allSubgroups.forEach(subgroupDiv => {
      const subgroupId = subgroupDiv.getAttribute('data-subgroup-id');
      const hasGT = subgroupDiv.querySelector('[data-ph^="GT"]');
      const hasName = subgroupDiv.querySelector('[data-ph^="Name"]');
      const hasCCCD = subgroupDiv.querySelector('[data-ph^="CCCD"]');
      if (hasGT && hasName && hasCCCD) {
        const existingBtn = subgroupDiv.querySelector('.scan-cccd-subgroup-btn');
        if (!existingBtn) {
          const header = subgroupDiv.querySelector('h4')?.parentElement;
          if (header) {
            let btnContainer = header.querySelector('div:last-child');
            if (!btnContainer) {
              btnContainer = document.createElement('div');
              btnContainer.style.display = 'flex';
              btnContainer.style.gap = '8px';
              header.appendChild(btnContainer);
            }
            const ocrBtn = document.createElement('button');
            ocrBtn.className = 'scan-cccd-subgroup-btn';
            ocrBtn.setAttribute('data-subgroup', subgroupId);
            ocrBtn.title = 'Quét CCCD để tự động điền thông tin';
            ocrBtn.innerHTML = '📷';
            btnContainer.insertBefore(ocrBtn, btnContainer.firstChild);
          }
        }
      }
    });
  }

  buildFilteredConfig(folderConfig, matchedTemplate) {
    try {
      const allowedGroups = new Set(matchedTemplate.groups || []);
      const filtered = JSON.parse(JSON.stringify(folderConfig));
      if (Array.isArray(filtered.groups)) {filtered.groups = filtered.groups.filter(g => allowedGroups.has(g.id));}
      if (Array.isArray(filtered.fieldMappings)) { 
        filtered.fieldMappings = filtered.fieldMappings.filter(m => { return allowedGroups.has(m.group) || m.group === 'UNKNOWN';});
      }
      return filtered;
    } catch (e) {
      return folderConfig;
    }
  }

  async loadPlaceholdersForFile(folderPath, fileName) {
    try {
      if (window.ipcRenderer) {
        let placeholders = await window.ipcRenderer.invoke("get-file-placeholders", folderPath, fileName);
        if (placeholders.includes('Ngay_Full')) {
          if (!placeholders.includes('Ten_xa')) { placeholders.push('Ten_xa');}
          if (!placeholders.includes('Ngay_Xnhan')) { placeholders.push('Ngay_Xnhan');}
        }
        return placeholders;
      } else {
        return [];
      }
    } catch (error) { return [];}
  }

  async loadConfig(folderPath) {
    try {
      if (window.loadFolderConfig) { return await window.loadFolderConfig(folderPath);}
      return null;
    } catch (error) {
      return null;
    }
  }

  async handleCheck() {
    if (!this.selectedFolder || !this.selectedFile) {
      this.showError('Vui lòng chọn folder và file trước');
      return;
    }
    if (window.validateForm && typeof window.validateForm === 'function') {
      const isValid = window.validateForm();
      if (!isValid) { return;}
    }
    try {
      this.showLoading();
      const formData = this.collectFormData();
      const selectedTemplate = this.templates.find(t => t.name === this.selectedFolder);
      if (!selectedTemplate) { throw new Error(`Template not found: ${this.selectedFolder}`);}
      if (window.ipcRenderer && window.previewHandler) {
        const phMapping = window.stateManager.getRenderDataStructures()?.phMapping || {};
        const visibleSubgroups = window.visibleSubgroups ? Array.from(window.visibleSubgroups) : [];
        const enabledGroups = window.enabledGroups ? Array.from(window.enabledGroups) : [];
        this.hideLoading();
        await window.previewHandler.showPreview(selectedTemplate.path, this.selectedFile, formData, { phMapping, visibleSubgroups, enabledGroups });
      } else {
        await new Promise(resolve => setTimeout(resolve, 2000));
        this.showSuccess('Văn bản đã được tạo thành công! (Demo)');
      }
    } catch (error) {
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
      this.showError('Không thể tạo văn bản: ' + errorMessage);
    } finally {
      this.hideLoading();
    }
  }

  async handleExport() {
    if (!this.selectedFolder || !this.selectedFile) {
      this.showError('Vui lòng chọn folder và file trước');
      return;
    }
    if (window.validateForm && typeof window.validateForm === 'function') {
      const isValid = window.validateForm();
      if (!isValid) { return;}
    }
    
    try {
      this.showLoading();
      const formData = this.collectFormData();
      const selectedTemplate = this.templates.find(t => t.name === this.selectedFolder);
      if (!selectedTemplate) { throw new Error(`Template not found: ${this.selectedFolder}`);}
      if (window.ipcRenderer) {
        const phMapping = window.stateManager.getRenderDataStructures()?.phMapping || {};
        const visibleSubgroups = window.visibleSubgroups ? Array.from(window.visibleSubgroups) : [];
        const enabledGroups = window.enabledGroups ? Array.from(window.enabledGroups) : [];
        if (window.previewHandler) {
          await window.previewHandler.exportDirectly(
            selectedTemplate.path,
            this.selectedFile,
            formData,
            { phMapping, visibleSubgroups, enabledGroups }
          );
        } else {
          throw new Error('Preview handler not available');
        }
        this.hideLoading();
      } else {
        await new Promise(resolve => setTimeout(resolve, 2000));
        this.showSuccess('Văn bản đã được tạo thành công! (Demo)');
      }
    } catch (error) {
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
      this.showError('Không thể tạo văn bản: ' + errorMessage);
    } finally {
      this.hideLoading();
    }
  }

  async handleSaveProfile() {
    try {
      if (this.selectedFile) {
        const formData = this.collectFormData();
        const genderFields = ['GT', 'GenderPG', 'Sex', 'gt'];
        const defaultValues = { 'GT': ['Ông', 'Bà'], 'GenderPG': ['ông', 'bà'], 'Sex': ['Nam', 'Nữ'], 'gt': ['ông', 'bà']};
        const groupedData = {};
        Object.keys(formData).forEach(key => {
          const value = formData[key];
          if (value === null || value === undefined || value === '') {return; }
          const match = key.match(/^([A-Za-z_]+?)(\d*)$/);
          const fieldName = match ? match[1] : key;
          const suffix = match ? match[2] : '';
          if (!groupedData[suffix]) {groupedData[suffix] = {};}
          groupedData[suffix][key] = { value, fieldName };
        });

        const filteredData = {};
        Object.keys(groupedData).forEach(suffix => {
          const groupFields = groupedData[suffix];
          const hasNonGTInGroup = Object.values(groupFields).some(field => {return !genderFields.includes(field.fieldName);});
          Object.keys(groupFields).forEach(key => {
            const { value, fieldName } = groupFields[key];
            if (genderFields.includes(fieldName) && defaultValues[fieldName] && defaultValues[fieldName].includes(value)) {if (!hasNonGTInGroup) {return; }}
            if (fieldName === 'Ngay_Full') {
              const diaChi = formData.Ten_xa ? formData.Ten_xa.trim() : '';
              const ngay = formData.Ngay ? formData.Ngay.trim() : '';
              if (!diaChi && !ngay) { return;}
            }
            filteredData[key] = value;
          });
        });

        if (Object.keys(filteredData).length > 0) {
          const hasRealData = Object.keys(filteredData).some(key => {
            const match = key.match(/^([A-Za-z_]+?)(\d*)$/);
            const fieldName = match ? match[1] : key;
            return !genderFields.includes(fieldName);
          });
          
        if (hasRealData && window.sessionStorageManager && window.sessionStorageManager.saveFormData) {
          const renderParams = window.stateManager?.getRenderParams?.();
          const config = renderParams?.config;
          const reusedGroups = window.stateManager?.getReusedGroups?.();
          const reusedGroupSources = window.stateManager?.getReusedGroupSources?.();
          await window.sessionStorageManager.saveFormData(this.selectedFile, filteredData, reusedGroups, reusedGroupSources, config);
        }
      }
      }

      const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
      if (!currentProfile || !currentProfile.commune || !currentProfile.profile) {
        window.notificationManager.show('Chưa chọn hồ sơ để lưu', 'error');
        return;
      }

      const exportYearData = await window.previewHandler?._askExportYear?.();
      if (!exportYearData) { return;}
      const result = await window.ipcRenderer.invoke('profile-export', {
        commune: currentProfile.commune,
        profileName: currentProfile.profile,
        selectedFile: this.selectedFile,
        autoSave: true,
        exportYear: exportYearData.year,
        exportVillage: exportYearData.village
      });

      if (result.success) {
        if (this.selectedFile && window.profileManager && window.profileManager.trackWordFileUsage) {
          try {
            const profileId = window.profileManager.getSelectedProfileId();
            if (profileId && profileId.commune && profileId.profile) {
              const profileData = window.profileManager.getProfileData(profileId.commune, profileId.profile) || {};
              const groupMappings = {};
              const renderParams = window.stateManager?.getRenderParams?.();
              const config = renderParams?.config;
              const visibleSubgroups = window.visibleSubgroups || new Set();
              const subgroupToSavedGroupKeyMap = window.subgroupToSavedGroupKeyMap || new Map();
              const formData = this.collectFormData();
              
              visibleSubgroups.forEach(subgroupId => {
                let matchedGroupKey = null;
                if (subgroupToSavedGroupKeyMap.has(subgroupId)) {
                  matchedGroupKey = subgroupToSavedGroupKeyMap.get(subgroupId);
                } else {
                  const candidates = [];
                  for (const [savedGroupKey, savedGroupData] of Object.entries(profileData)) {
                    const baseGroupKey = savedGroupKey.replace(/_\d{8}_\d{6,9}$/, '');
                    if (baseGroupKey === subgroupId) { candidates.push(savedGroupKey);}
                  }
                  
                  if (candidates.length > 0) {
                    candidates.sort((a, b) => {
                      const timestampA = a.match(/_(\d{8}_\d{6,9})$/)?.[1] || '';
                      const timestampB = b.match(/_(\d{8}_\d{6,9})$/)?.[1] || '';
                      return timestampB.localeCompare(timestampA);
                    });
                    matchedGroupKey = candidates[0];
                  }
                }
                if (matchedGroupKey) { groupMappings[subgroupId] = matchedGroupKey;}
              });
              
              await window.profileManager.trackWordFileUsage(
                profileId.commune,
                profileId.profile,
                this.selectedFile,
                groupMappings
              );
              
              if (window.profileManager.updateLastUsed) {
                window.profileManager.updateLastUsed(profileId.commune, profileId.profile);
              }
            }
          } catch (trackError) {
            console.error('❌ Error tracking Word file usage:', trackError);
          }
        }
        window.notificationManager.show(`Đã lưu dữ liệu và xuất hồ sơ thành công!\nFile: ${result.exportPath}`,'success');
      } else { throw new Error(result.error || 'Export failed');}
    } catch (error) { window.notificationManager.show(`Lỗi khi lưu hồ sơ: ${error.message}`, 'error');}
  }

  createSessionFormData(formData) {
    const sessionFormData = {};
    Object.keys(formData).forEach(key => {
      if (key.endsWith('TXT') || key.endsWith('VND')) { return;}
      if (key === 'ThueVND') { return;}
      sessionFormData[key] = formData[key];
    });
    return sessionFormData;
  }

  collectFormData() {
    try {
      if (window.collectGenericFormData) {
        const data = window.collectGenericFormData();
        return data;
      }
      const data = {};
      document.querySelectorAll('input[data-ph], select[data-ph], textarea[data-ph]').forEach(el => {
        const ph = el.getAttribute('data-ph');
        if (ph) { data[ph] = el.value.trim();}
      });
      return data;
    } catch (error) {
      return {};
    }
  }

  async autoSavePersonData(formData) {
    try {
      if (!window.personDataService) return;
      if (!window.personDataService.isLoaded) { await window.personDataService.loadPeople();}
      const groupedData = {};
      Object.keys(formData).forEach(key => {
        const match = key.match(/^([A-Za-z_]+?)(\d*)$/);
        if (match) {
          const fieldName = match[1];
          const suffix = match[2] || '1';
          if (!groupedData[suffix]) { groupedData[suffix] = {};}
          groupedData[suffix][fieldName] = formData[key];
        }
      });
      
      for (const [, data] of Object.entries(groupedData)) {
        if (data.Name || data.GT) {
          const existingPerson = this.findExistingPerson(data);
          if (existingPerson) {
            await window.personDataService.updatePerson(existingPerson.id, data);
          } else {
            await window.personDataService.addPerson(data);
          }
        }
      }
    } catch (error) {}
  }

  findExistingPerson(data) {
    if (!window.personDataService || !window.personDataService.people) return null;
    const found = window.personDataService.people.find(person => {
      const personData = person.data || {};
      const nameMatch = data.Name && personData.Name === data.Name;
      const cccdMatch = data.CCCD && personData.CCCD === data.CCCD && data.CCCD.trim() !== '';
      return nameMatch || cccdMatch;
    });
    return found;
  }

  updateUI() {
    this.renderTemplates();
    this.updateTemplateCount();
    this.updateFormStatus();
    this.updateExportButton();
    if (window.updateProfileIndicator) {window.updateProfileIndicator();}
  }

  escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  createEmptyState({ icon, title, message, small = false }) {
    const wrapper = document.createElement('div');
    wrapper.className = small ? 'empty-state-small' : 'empty-state';
    const iconEl = document.createElement('span');
    iconEl.className = 'icon';
    iconEl.textContent = icon;
    const titleEl = document.createElement(small ? 'p' : 'h3');
    titleEl.textContent = title;
    const messageEl = document.createElement('p');
    messageEl.textContent = message;
    wrapper.append(iconEl, titleEl, messageEl);
    return wrapper;
  }

  renderFiles() {
    const fileList = window.stateManager.getElement('fileList');
    const fileCount = window.stateManager.getElement('fileCount');
    if (!fileList) return;
    fileList.replaceChildren();
    if (this.files.length === 0) {
      fileList.appendChild(this.createEmptyState({ icon: '📄', title: 'Chưa có file nào', message: '', small: true}));
      const emptyMessage = fileList.querySelector('.empty-state-small p:last-child');
      if (emptyMessage) { emptyMessage.remove(); }
      if (fileCount) fileCount.textContent = '0';
      return;
    }

    const fragment = document.createDocumentFragment();
    this.files.forEach(file => {
      const item = document.createElement('div');
      item.className = `file-item ${this.selectedFile === file.name ? 'selected' : ''}`;
      item.dataset.fileName = file.name;
      const icon = document.createElement('div');
      icon.className = 'file-icon';
      icon.textContent = file.icon;
      const name = document.createElement('div');
      name.className = 'file-name';
      name.textContent = file.displayName;
      item.append(icon, name);
      fragment.appendChild(item);
    });
    fileList.appendChild(fragment);
    if (fileCount) fileCount.textContent = String(this.files.length);
    this.setupFileListeners();
  }
  
  setupFileListeners() {
    const fileItems = document.querySelectorAll('.file-item[data-file-name]');
    fileItems.forEach(item => {
      item.addEventListener('click', (event) => {
        event.stopPropagation();
        if (item.classList.contains('disabled')) {
          showWarning('Vui lòng chọn bộ hồ sơ trước khi chọn file');
          if (window.managementPage) {
            setTimeout(() => {window.managementPage.openProfileManagement();}, 500);
          }
          return;
        }
        const fileName = item.dataset.fileName;
        if (this.suppressCreateProfileDialog) {
          this.selectFile(fileName);
        } else {
          this.showCreateProfileDialog(fileName);
        }
      });
    });
  }

  renderTemplates() {
    const templateList = window.stateManager.getElement('templateList');
    if (!templateList) return;
    templateList.replaceChildren();
    if (this.templates.length === 0) {
      templateList.appendChild(this.createEmptyState({ icon: '📁', title: 'Không có folder', message: 'Không tìm thấy folder nào trong thư mục'}));
      return;
    }

    const profileId = window.profileManager?.getSelectedProfileId();
    const hasProfile = profileId && profileId.commune && profileId.profile;
    const fragment = document.createDocumentFragment();
    this.templates.forEach(template => {
      const isExpanded = this.expandedFolder === template.name;
      const isSelected = this.selectedFolder === template.name;
      const folderItem = document.createElement('div');
      folderItem.className = `folder-item ${isSelected ? 'selected' : ''} ${isExpanded ? 'expanded' : ''}`;
      folderItem.dataset.templateName = template.name;
      const folderHeader = document.createElement('div');
      folderHeader.className = 'folder-header';
      const folderIcon = document.createElement('div');
      folderIcon.className = 'folder-icon';
      folderIcon.textContent = template.icon;
      const folderName = document.createElement('div');
      folderName.className = 'folder-name';
      folderName.textContent = template.displayName;
      const folderToggle = document.createElement('div');
      folderToggle.className = 'folder-toggle';
      folderToggle.textContent = isExpanded ? '▼' : '▶';
      folderHeader.append(folderIcon, folderName, folderToggle);
      folderItem.appendChild(folderHeader);

      if (isExpanded && this.files.length > 0) {
        const filesContainer = document.createElement('div');
        filesContainer.className = 'folder-files';
        this.files.forEach(file => {
          const fileItem = document.createElement('div');
          fileItem.className = `file-item ${this.selectedFile === file.name ? 'selected' : ''} ${!hasProfile ? 'disabled' : ''}`;
          fileItem.dataset.fileName = file.name;
          const fileIcon = document.createElement('div');
          fileIcon.className = 'file-icon';
          fileIcon.textContent = file.icon;
          const fileName = document.createElement('div');
          fileName.className = 'file-name';
          fileName.textContent = file.displayName;
          fileItem.append(fileIcon, fileName);
          filesContainer.appendChild(fileItem);
        });
        folderItem.appendChild(filesContainer);
      }
      fragment.appendChild(folderItem);
    });
    templateList.appendChild(fragment);
    this.setupTemplateListeners();
    this.setupFileListeners();
  }

  updateTemplateSelection() {
    const templateItems = document.querySelectorAll('.template-item');
    templateItems.forEach(item => {
      if (item.dataset.templateName === this.selectedTemplate) {
        item.classList.add('selected');
      } else {
        item.classList.remove('selected');
      }
    });
  }

  updateTemplateCount() {
    const templateCount = window.stateManager.getElement('templateCount');
    if (templateCount) { templateCount.textContent = this.templates.length;}
  }

  updateFolderSelection() {
    const folderItems = window.stateManager.querySelectorAll('.folder-item[data-template-name]');
    folderItems.forEach(item => {
      const templateName = item.dataset.templateName;
      if (templateName === this.selectedFolder) {
        item.classList.add('selected');
      } else {
        item.classList.remove('selected');
      }
    });
  }

  updateFileSelection() {
    const fileItems = window.stateManager.querySelectorAll('.file-item[data-file-name]');
    fileItems.forEach(item => {
      const fileName = item.dataset.fileName;
      if (fileName === this.selectedFile) {
        item.classList.add('selected');
      } else {
        item.classList.remove('selected');
      }
    });
  }

  clearFormArea() {
    if ( window.cleanupGenericFormState && typeof window.cleanupGenericFormState === 'function') {
      try {
        window.cleanupGenericFormState();
      } catch (error) {
        console.error('Error cleaning up form state:', error);
      }
    }
    
    const formArea = window.stateManager.getElement('formArea');
    if (formArea) {
      formArea.replaceChildren(
        this.createEmptyState({ icon: '📋', title: 'Chưa chọn file',
          message: 'Vui lòng chọn file từ panel bên phải để bắt đầu nhập dữ liệu'
        })
      );
    }
  }

  updateFormStatus() {
    const formStatus = window.stateManager.getElement('formStatus');
    if (formStatus) {
      if (this.selectedFolder && this.selectedFile) {
        formStatus.textContent = `Đã chọn: ${this.selectedFile}`;
        formStatus.classList.add('active');
      } else if (this.selectedFolder) {
        formStatus.textContent = 'Đã chọn folder, chọn file';
        formStatus.classList.remove('active');
      } else {
        formStatus.textContent = 'Chưa chọn folder';
        formStatus.classList.remove('active');
      }
    }
  }

  updateExportButton() {
    const checkBtn = window.stateManager.getElement('checkBtn');
    const exportBtn = window.stateManager.getElement('exportBtn');
    const saveProfileBtn = window.stateManager.getElement('saveProfileBtn');
    const loadHistoryBtn = window.stateManager.getElement('loadHistoryBtn');
    if (checkBtn) { checkBtn.disabled = !this.selectedFolder || !this.selectedFile || this.isLoading;}
    if (exportBtn) { exportBtn.disabled = !this.selectedFolder || !this.selectedFile || this.isLoading;}
    if (loadHistoryBtn) { loadHistoryBtn.disabled = !this.selectedFolder || !this.selectedFile || this.isLoading;}
    if (saveProfileBtn) {
      const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
      saveProfileBtn.disabled = !currentProfile || !currentProfile.commune || !currentProfile.profile;
    }
  }

  showFormLoading() {
    const formArea = window.stateManager.getElement('formArea');
    if (formArea) {
      const wrapper = document.createElement('div');
      wrapper.className = 'empty-state';
      const spinner = document.createElement('div');
      spinner.className = 'loading-spinner';
      const title = document.createElement('h3');
      title.textContent = 'Đang tải form...';
      const message = document.createElement('p');
      message.textContent = 'Vui lòng chờ trong giây lát';
      wrapper.append(spinner, title, message);
      formArea.replaceChildren(wrapper);
    }
  }

  showFormError(message) {
    const formArea = window.stateManager.getElement('formArea');
    if (formArea) {
      formArea.replaceChildren(
        this.createEmptyState({ icon: '❌', title: 'Lỗi tải form', message})
      );
    }
  }

  showLoading() {
    this.isLoading = true;
    const loadingOverlay = window.stateManager.getElement('loadingOverlay');
    if (loadingOverlay) { loadingOverlay.style.display = 'flex';}
    this.updateExportButton();
  }

  hideLoading() {
    this.isLoading = false;
    const loadingOverlay = window.stateManager.getElement('loadingOverlay');
    if (loadingOverlay) { loadingOverlay.style.display = 'none';}
    this.updateExportButton();
  }

  showSuccess() {
    const successModal = window.stateManager.getElement('successModal');
    if (successModal) { successModal.style.display = 'flex';}
  }

  showError(message) {
    const errorModal = window.stateManager.getElement('errorModal');
    const errorMessage = window.stateManager.getElement('errorMessage');
    if (errorModal) {
      if (errorMessage) { errorMessage.textContent = message;}
      errorModal.style.display = 'flex';
    }
  }
}

if (typeof window !== 'undefined') { window.MainApp = MainApp;}
if (typeof module !== 'undefined' && module.exports) { module.exports = MainApp;}