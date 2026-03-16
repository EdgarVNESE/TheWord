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
  }

  async init() {
    try {
      await this.loadTemplates();
      this.setupEventListeners();
      this.updateUI(); 
      setTimeout(() => {
        if (window.profileManager && window.profileManager.autoSelectLastUsedProfile) {
          const autoSelectedId = window.profileManager.autoSelectLastUsedProfile();
          if (autoSelectedId && window.updateProfileIndicator) {window.updateProfileIndicator();}
        }
      }, 100);
      setTimeout(async () => {
        await this.checkAndRestoreSession();
        this.sessionRestoreChecked = true;
      }, 300);
    } catch (error) {
      this.showError('Không thể khởi tạo ứng dụng');
    }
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
            const folderPath = `${templatesRoot}\\${folderConfig.path.replace(/\//g, '\\')}`;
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
    const exportBtn = window.stateManager.getElement('exportBtn');
    if (exportBtn) {exportBtn.addEventListener('click', () => this.handleExport());}
    document.addEventListener('click', (e) => {
      if (e.target.closest('.scan-cccd-subgroup-btn')) {
        const btn = e.target.closest('.scan-cccd-subgroup-btn');
        const subgroupId = btn.getAttribute('data-subgroup');
        if (window.openOCRScanner) {window.openOCRScanner(subgroupId);}
      }
    });
    this.setupTemplateListeners();
    window.addEventListener('templates-updated', async (e) => {
      const folderName = e.detail?.folderName;
      try {
        this.currentConfig = null;
        window.currentTemplate = null;
        if (window.clearConfigCache && typeof window.clearConfigCache === 'function') {window.clearConfigCache();}
        if (window.stateManager && typeof window.stateManager.invalidateDOMCache === 'function') {window.stateManager.invalidateDOMCache();}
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
      if (!window.profileManager || !window.profileManager.getSelectedProfileId()) {
        showWarning('Vui lòng chọn bộ hồ sơ trước khi làm việc');
        if (window.managementPage) {
          setTimeout(() => {window.managementPage.openProfileManagement();}, 500);
        }
        return;
      }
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
        if (this.selectedFolder !== folderName) {this.selectedFile = null;}
        await this.loadFilesInFolder(folderName);
      }
      this.updateFolderSelection();
      this.updateFormStatus();
      this.renderTemplates(); 
      if (!this.expandedFolder && !this.selectedFile) {this.clearFormArea();}
      this.updateExportButton();
    } catch (error) {
      this.showError('Không thể tải files trong folder này');
    }
  }

  async selectFile(fileName) {
    try {
      if (!window.profileManager || !window.profileManager.getSelectedProfileId()) {
        showWarning('Vui lòng chọn bộ hồ sơ trước khi làm việc');
        if (window.managementPage) {
          setTimeout(() => {window.managementPage.openProfileManagement();}, 500);
        }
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

  async loadFilesInFolder(folderName) {
    try {
      const template = this.templates.find(t => t.name === folderName);
      if (template) {
        const folderPath = template.path;
        let config = null;
        try {
          if (window.loadFolderConfig) {config = await window.loadFolderConfig(folderPath, true);}
        } catch (error) {}
        this.files = template.files.map(fileName => {
          let displayName = fileName.replace('.docx', '');
          if (config && config.templates) {
            const templateConfig = config.templates.find(t => t.filename === fileName);
            if (templateConfig && templateConfig.name) {displayName = templateConfig.name;}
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
      this.showFormLoading();
      const templatesRoot = window.ipcRenderer ? await window.ipcRenderer.invoke("get-templates-root") : 'templates';
      const selectedTemplate = this.templates.find(t => t.name === this.selectedFolder);
      if (!selectedTemplate) {throw new Error(`Template not found: ${this.selectedFolder}`);}
      const folderPath = `${templatesRoot}\\${selectedTemplate.path.replace(/\//g, '\\')}`;
      const placeholders = await this.loadPlaceholdersForFile(folderPath, fileName);
      if (window.clearConfigCache && typeof window.clearConfigCache === 'function') {window.clearConfigCache(folderPath);}
      const folderConfig = await this.loadConfig(folderPath);
      this.currentConfig = folderConfig; 
      if (folderConfig && folderConfig.templates) {
        const matchedTemplate = this.findMatchingTemplate(placeholders, folderConfig.templates, fileName);
        if (matchedTemplate) {
          const filteredConfig = this.buildFilteredConfig(folderConfig, matchedTemplate);
          window.currentTemplate = { config: filteredConfig, selectedFile: matchedTemplate, fileName: fileName, folderPath: folderPath};
          window.visibleSubgroups = new Set();
          window.defaultVisibleSubgroups = new Set();
          if (window.renderGenericForm) {
            await window.renderGenericForm(placeholders, filteredConfig, folderPath);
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

  findMatchingTemplate(placeholders, templates, fileName) {
    for (const template of templates) {
      if (template.filename === fileName) {return template;}
    }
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
      
      if (Array.isArray(filtered.groups)) {
        filtered.groups = filtered.groups.filter(g => allowedGroups.has(g.id));
      }
      
      if (Array.isArray(filtered.fieldMappings)) { 
        filtered.fieldMappings = filtered.fieldMappings.filter(m => {
          return allowedGroups.has(m.group) || m.group === 'UNKNOWN';
        });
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
          if (!placeholders.includes('Dia_Chi')) {placeholders.push('Dia_Chi');}
          if (!placeholders.includes('Ngay')) {placeholders.push('Ngay');}
        }
        return placeholders;
      } else {
        return [];
      }
    } catch (error) {
      return [];
    }
  }

  async loadConfig(folderPath) {
    try {
      if (window.loadFolderConfig) {return await window.loadFolderConfig(folderPath);}
      return null;
    } catch (error) {
      return null;
    }
  }

  async handleExport() {
    if (!this.selectedFolder || !this.selectedFile) {
      this.showError('Vui lòng chọn folder và file trước');
      return;
    }
    if (window.validateForm && typeof window.validateForm === 'function') {
      const isValid = window.validateForm();
      if (!isValid) {return;}
    }
    try {
      this.showLoading();
      const formData = this.collectFormData();
      
      // Debug log để kiểm tra formData
      console.log('Form data collected for export:', formData);
      console.log('Keys in formData:', Object.keys(formData));
      
      // Tìm tất cả các suffix
      const suffixes = new Set();
      Object.keys(formData).forEach(key => {
        const match = key.match(/^[A-Za-z_]+?(\d+)$/);
        if (match) {
          suffixes.add(match[1]);
        }
      });
      console.log('All suffixes found:', Array.from(suffixes));
      
      // Hiển thị dữ liệu theo từng suffix
      Array.from(suffixes).forEach(suffix => {
        const keysWithSuffix = Object.keys(formData).filter(k => k.endsWith(suffix));
        console.log(`Data with suffix ${suffix}:`, keysWithSuffix);
      });
      
      const selectedTemplate = this.templates.find(t => t.name === this.selectedFolder);
      if (!selectedTemplate) {throw new Error(`Template not found: ${this.selectedFolder}`);}
      
      if (window.ipcRenderer && window.previewHandler) {
        const phMapping = window.stateManager.getRenderDataStructures()?.phMapping || {};
        const visibleSubgroups = window.visibleSubgroups ? Array.from(window.visibleSubgroups) : [];
        this.hideLoading();
        await window.previewHandler.showPreview(selectedTemplate.path, this.selectedFile, formData, { phMapping, visibleSubgroups });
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

  collectFormData() {
    try {
      if (window.collectGenericFormData) {
        const data = window.collectGenericFormData();
        return data;
      }
      const data = {};
      document.querySelectorAll('input[data-ph], select[data-ph], textarea[data-ph]').forEach(el => {
        const ph = el.getAttribute('data-ph');
        if (ph) {data[ph] = el.value.trim();}
      });
      return data;
    } catch (error) {
      return {};
    }
  }

  async autoSavePersonData(formData) {
    try {
      if (!window.personDataService) return;
      
      // Đảm bảo personDataService đã load
      if (!window.personDataService.isLoaded) {
        await window.personDataService.loadPeople();
      }
      
      // Nhóm dữ liệu theo suffix (1, 2, 3...)
      const groupedData = {};
      Object.keys(formData).forEach(key => {
        const match = key.match(/^([A-Za-z_]+?)(\d*)$/);
        if (match) {
          const fieldName = match[1];
          const suffix = match[2] || '1';
          
          if (!groupedData[suffix]) {
            groupedData[suffix] = {};
          }
          groupedData[suffix][fieldName] = formData[key];
        }
      });
      
      // Lưu dữ liệu cho từng group
      for (const [suffix, data] of Object.entries(groupedData)) {
        // Chỉ lưu nếu có dữ liệu cơ bản (Name hoặc GT)
        if (data.Name || data.GT) {
          // Kiểm tra xem đã có person với dữ liệu tương tự chưa
          const existingPerson = this.findExistingPerson(data);
          
          if (existingPerson) {
            // Cập nhật person hiện có
            const updateResult = await window.personDataService.updatePerson(existingPerson.id, data);
            console.log(`Update result for ${data.Name}:`, updateResult);
          } else {
            // Tạo person mới
            const newPerson = await window.personDataService.addPerson(data);
            console.log(`Add person result for ${data.Name}:`, newPerson);
            
            if (newPerson) {
              console.log(`Successfully created person: ${newPerson.name} (ID: ${newPerson.id})`);
            } else {
              console.error(`Failed to create person for ${data.Name}`);
            }
          }
        }
      }
    } catch (error) {
      console.warn('Không thể tự động lưu dữ liệu người dùng:', error);
    }
  }

  findExistingPerson(data) {
    if (!window.personDataService || !window.personDataService.people) return null;
    
    console.log('Looking for existing person with data:', data);
    console.log('Available people:', window.personDataService.people);
    
    // Tìm person có Name và CCCD trùng khớp
    const found = window.personDataService.people.find(person => {
      const personData = person.data || {};
      const nameMatch = data.Name && personData.Name === data.Name;
      const cccdMatch = data.CCCD && personData.CCCD === data.CCCD && data.CCCD.trim() !== '';
      
      console.log(`Checking person ${person.name}:`, {
        personData: personData,
        nameMatch: nameMatch,
        cccdMatch: cccdMatch
      });
      
      return nameMatch || cccdMatch;
    });
    
    console.log('Found existing person:', found);
    return found;
  }

  updateUI() {
    this.renderTemplates();
    this.updateTemplateCount();
    this.updateFormStatus();
    this.updateExportButton();
    if (window.updateProfileIndicator) {window.updateProfileIndicator();}
  }

  renderFiles() {
    const fileList = window.stateManager.getElement('fileList');
    const fileCount = window.stateManager.getElement('fileCount');
    if (!fileList) return;
    if (this.files.length === 0) {
      fileList.innerHTML = `
        <div class="empty-state-small">
          <span class="icon">📄</span>
          <p>Chưa có file nào</p>
        </div>
      `;
      if (fileCount) fileCount.textContent = '0';
      return;
    }
    fileList.innerHTML = this.files.map(file => `
      <div class="template-item ${this.selectedFile === file.name ? 'selected' : ''}" data-file-name="${file.name}">
        <div class="template-header">
          <div class="template-icon">${file.icon}</div>
          <div class="template-name">${file.displayName}</div>
        </div>
      </div>
    `).join('');
    if (fileCount) fileCount.textContent = this.files.length;
    this.setupFileListeners();
  }
  
  setupFileListeners() {
    const fileItems = document.querySelectorAll('.file-item[data-file-name]');
    fileItems.forEach(item => {
      item.addEventListener('click', (event) => {
        event.stopPropagation(); 
        const fileName = item.dataset.fileName;
        this.selectFile(fileName);
      });
    });
  }

  renderTemplates() {
    const templateList = window.stateManager.getElement('templateList');
    if (!templateList) return;
    if (this.templates.length === 0) {
      templateList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📁</div>
          <h3>Không có folder</h3>
          <p>Không tìm thấy folder nào trong thư mục</p>
        </div>
      `;
      return;
    }

    templateList.innerHTML = this.templates.map(template => {
      const isExpanded = this.expandedFolder === template.name;
      const isSelected = this.selectedFolder === template.name;
      let filesHtml = '';
      if (isExpanded && this.files.length > 0) {
        filesHtml = `
          <div class="folder-files">
            ${this.files.map(file => `
              <div class="file-item ${this.selectedFile === file.name ? 'selected' : ''}" data-file-name="${file.name}">
                <div class="file-icon">${file.icon}</div>
                <div class="file-name">${file.displayName}</div>
              </div>
            `).join('')}
          </div>
        `;
      }
      return `
        <div class="folder-item ${isSelected ? 'selected' : ''} ${isExpanded ? 'expanded' : ''}" data-template-name="${template.name}">
          <div class="folder-header">
            <div class="folder-icon">${template.icon}</div>
            <div class="folder-name">${template.displayName}</div>
            <div class="folder-toggle">${isExpanded ? '▼' : '▶'}</div>
          </div>
          ${filesHtml}
        </div>
      `;
    }).join('');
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
    if (templateCount) {templateCount.textContent = this.templates.length;}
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
    const formArea = window.stateManager.getElement('formArea');
    if (formArea) {
      formArea.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <h3>Chưa chọn file</h3>
          <p>Vui lòng chọn file từ panel bên phải để bắt đầu nhập dữ liệu</p>
        </div>
      `;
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
    const exportBtn = window.stateManager.getElement('exportBtn');
    if (exportBtn) {exportBtn.disabled = !this.selectedFolder || !this.selectedFile || this.isLoading;}
  }

  showFormLoading() {
    const formArea = window.stateManager.getElement('formArea');
    if (formArea) {
      formArea.innerHTML = `
        <div class="empty-state">
          <div class="loading-spinner"></div>
          <h3>Đang tải form...</h3>
          <p>Vui lòng chờ trong giây lát</p>
        </div>
      `;
    }
  }

  showFormError(message) {
    const formArea = window.stateManager.getElement('formArea');
    if (formArea) {
      formArea.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">❌</div>
          <h3>Lỗi tải form</h3>
          <p>${message}</p>
        </div>
      `;
    }
  }

  showLoading() {
    this.isLoading = true;
    const loadingOverlay = window.stateManager.getElement('loadingOverlay');
    if (loadingOverlay) {loadingOverlay.style.display = 'flex';}
    this.updateExportButton();
  }

  hideLoading() {
    this.isLoading = false;
    const loadingOverlay = window.stateManager.getElement('loadingOverlay');
    if (loadingOverlay) {loadingOverlay.style.display = 'none';}
    this.updateExportButton();
  }

  showSuccess(message) {
    const successModal = window.stateManager.getElement('successModal');
    if (successModal) {successModal.style.display = 'flex';}
  }

  showError(message) {
    const errorModal = window.stateManager.getElement('errorModal');
    const errorMessage = window.stateManager.getElement('errorMessage');
    if (errorModal) {
      if (errorMessage) {errorMessage.textContent = message;}
      errorModal.style.display = 'flex';
    }
  }
}

if (typeof window !== 'undefined') {window.MainApp = MainApp;}
if (typeof module !== 'undefined' && module.exports) {module.exports = MainApp;}