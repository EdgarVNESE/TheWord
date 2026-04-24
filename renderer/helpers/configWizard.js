(function() {
  const BaseModal = window.BaseModal;
  if (!BaseModal) return;

  // Constants
  const GROUP_CATEGORIES = {
    'Thông tin cá nhân': ['TTHN', 'NT', 'NTT','BA','BB','BC'],
    'Giao dịch': ['BCN', 'BNCN', 'CG', 'BD', 'BUQ', 'BNUQ'],
    'Thừa kế': ['NM', 'TKTI','NTK', 'TCTK', 'MP'],
    'Thông tin đất đai': ['CSPL', 'LAND', 'ASSET', 'CTI'],
    'Khác': ['PAGE']
  };

  const DISPLAY_CATEGORIES = {
    'Thông tin cá nhân': ['TTHN', 'NT', 'NTT','BA','BB','BC'],
    'Giao dịch': ['BCN', 'BNCN', 'CG', 'BD', 'BUQ', 'BNUQ'],
    'Thừa kế': ['NM', 'TKTI','NTK', 'TCTK', 'MP']
  };

  const AUTO_SELECT_CATEGORIES = ['Thông tin đất đai', 'Khác'];

  const SCHEMA_MAPPING = {
    'LAND': 'LandInfo',
    'CSPL': 'LegalInfo', 
    'CTI': 'ContractInfo',
    'ASSET': 'AssetInfo',
    'PAGE': 'PageInfo'
  };

  class ConfigWizard extends BaseModal {
    constructor() {
      super({
        modalId: 'configWizardModal',
        modalClass: 'config-wizard-modal',
        title: '⚙️ Cấu hình Template'
      });
      this._resetState();
    }

    _resetState() {
      this.fileName = null;
      this.templateEntry = null;
      this.autoCreatedSubgroups = null;
      this.folderPath = null;
      this.existingConfig = null;
      this.originalGroupIds = null;
      this.resolveCallback = null;
      this.rejectCallback = null;
    }

    async open(fileName, templateEntry, autoCreatedSubgroups, folderPath, existingConfig) {
      this.fileName = fileName;
      if (!templateEntry || typeof templateEntry !== 'object') {
        throw new Error('Template entry must be a valid object');
      }
      
      this.templateEntry = JSON.parse(JSON.stringify(templateEntry));
      this.autoCreatedSubgroups = autoCreatedSubgroups || [];
      this.folderPath = folderPath;
      this.existingConfig = existingConfig;
      this.originalGroupIds = new Set(existingConfig?.groups?.map(g => g.id) || []);

      return new Promise((resolve, reject) => {
        this.resolveCallback = resolve;
        this.rejectCallback = reject;
        this.init(() => {
          if (this.resolveCallback) {
            this.resolveCallback(null);
            this.resolveCallback = null;
          }
        });
      });
    }

    getModalBodyHTML() {
      const defaultName = this.fileName ? this.fileName.replace(/\.[^/.]+$/, '') : '';
      return `
        <div class="config-wizard-content">
          <div class="config-wizard-section config-wizard-section-compact">
            <div class="config-wizard-form">
              <div class="config-wizard-field">
                <label for="templateName">Tên:</label>
                <input type="text" id="templateName" class="config-wizard-input" placeholder="Nhập tên" value="${defaultName}"/>
              </div>
            </div>
          </div>
          <div class="config-wizard-section config-wizard-section-compact">
            <div id="autoCreatedSubgroupsList" class="auto-created-subgroups-list"></div>
          </div>
          <div class="config-wizard-section config-wizard-section-compact">
            <div id="groupsList" class="group-selector"></div>
          </div>
          <div class="config-wizard-actions">
            <button id="cancelBtn" class="config-wizard-btn config-wizard-btn-cancel">❌ Hủy</button>
            <button id="saveBtn" class="config-wizard-btn config-wizard-btn-save">✅ Lưu</button>
          </div>
        </div>
      `;
    }

    async onInit() {
      const templateNameInput = this.querySelector('#templateName');
      if (templateNameInput && this.fileName) {
        templateNameInput.value = this.fileName.replace(/\.[^/.]+$/, '');
      } 
      this.renderForm();
    }

    setupCustomEventListeners() {
      this._bindButton('#saveBtn', () => this.handleSave());
      this._bindButton('#cancelBtn', () => this.handleCancel());
      this._bindGroupEvents();
    }

    _bindButton(selector, handler) {
      const btn = this.querySelector(selector);
      if (btn) this.addEventListener(btn, 'click', handler);
    }

    _bindGroupEvents() {
      const groupsList = this.querySelector('#groupsList');
      if (!groupsList) return;

      this.addDelegatedListener(groupsList, '.group-checkbox', 'change', function() {
        const groupId = this.getAttribute('data-group-id');
        window.configWizard.handleGroupToggle(groupId, this.checked);
      });

      this.addDelegatedListener(groupsList, '.subgroup-quick-add-btn', 'click', function() {
        const groupId = this.getAttribute('data-group-id');
        const subgroupId = this.getAttribute('data-subgroup-id');
        if (groupId && subgroupId) {
          window.configWizard.handleAddSubgroupToGroup(groupId, subgroupId);
        }
      });

      this.addDelegatedListener(groupsList, '.subgroup-remove-btn', 'click', function() {
        const groupId = this.getAttribute('data-group-id');
        const subgroupId = this.getAttribute('data-subgroup-id');
        window.configWizard.handleRemoveSubgroupFromGroup(groupId, subgroupId);
      });
    }

    renderForm() {
      this.renderAutoCreatedSubgroups();
      this.renderGroupsList();
    }

    renderAutoCreatedSubgroups() {
      const container = this.querySelector('#autoCreatedSubgroupsList');
      if (!container) return;

      const subgroupsMap = this._buildSubgroupsMap();
      
      if (subgroupsMap.size === 0) {
        container.innerHTML = '<div class="auto-created-subgroups-empty"><p>ℹ️ Không phát hiện subgroup</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="auto-created-subgroups-items">
          ${Array.from(subgroupsMap.values()).map(sg => 
            `<div class="auto-created-subgroup-item">
              <span class="subgroup-badge">${sg.id}</span>
              <span class="subgroup-count">${sg.count} field${sg.count !== 1 ? 's' : ''}</span>
            </div>`
          ).join('')}
        </div>
      `;
    }

    _buildSubgroupsMap() {
      const subgroupsMap = new Map();
      
      // From metadata
      if (this.templateEntry._metadata?.placeholderToSubgroup) {
        for (const [, info] of Object.entries(this.templateEntry._metadata.placeholderToSubgroup)) {
          const sgId = info.subgroup;
          if (!subgroupsMap.has(sgId)) {
            subgroupsMap.set(sgId, { id: sgId, count: 0, groupId: info.group });
          }
          subgroupsMap.get(sgId).count++;
        }
      }

      // From auto-created subgroups
      if (subgroupsMap.size === 0 && this.autoCreatedSubgroups?.length > 0) {
        this.autoCreatedSubgroups.forEach(sg => {
          const sgId = sg.subgroupId || sg.id;
          subgroupsMap.set(sgId, { id: sgId, count: 0, groupId: sg.groupId });
        });
      }

      return subgroupsMap;
    }

    renderGroupsList() {
      const container = this.querySelector('#groupsList');
      if (!container) return;

      const availableGroups = this._getAvailableGroups();
      const selectedGroups = this.templateEntry.groups || [];
      
      if (availableGroups.length === 0) { 
        container.innerHTML = '<div class="group-empty"><p>Không có group nào</p></div>';
        return;
      }

      this._autoSelectHiddenCategories(availableGroups, selectedGroups);
      this.templateEntry.groups = [...new Set(this.templateEntry.groups)];

      container.innerHTML = this._buildCategoriesHTML(availableGroups, selectedGroups);
      this._setupGroupsListEventListeners();
    }

    _autoSelectHiddenCategories(availableGroups, selectedGroups) {
      AUTO_SELECT_CATEGORIES.forEach(categoryName => {
        const categoryIds = GROUP_CATEGORIES[categoryName];
        if (!categoryIds) return;

        categoryIds.forEach(groupId => {
          const groupExists = availableGroups.find(g => g.id === groupId);
          if (groupExists && !selectedGroups.includes(groupId)) {
            const availableSubgroups = this._getAvailableSubgroupsForGroup(groupId);
            
            if (availableSubgroups.length > 0) {
              this.templateEntry.groups.push(groupId);
              selectedGroups.push(groupId);
              
              if (!this.templateEntry.placeholders[groupId]) {
                this.templateEntry.placeholders[groupId] = [];
              }
              
              const assignedSubgroups = this.templateEntry.placeholders[groupId];
              availableSubgroups.forEach(sg => {
                if (!assignedSubgroups.includes(sg.id)) {
                  assignedSubgroups.push(sg.id);
                }
              });
              
              this.templateEntry.placeholders[groupId] = assignedSubgroups;
            }
          }
        });
      });
    }

    _buildCategoriesHTML(availableGroups, selectedGroups) {
      const suggestedGroups = this.templateEntry._metadata?.suggestedGroups || [];
      let html = '';
      
      for (const [categoryName, categoryIds] of Object.entries(DISPLAY_CATEGORIES)) {
        const categoryGroups = availableGroups.filter(g => categoryIds.includes(g.id));
        if (categoryGroups.length === 0) continue;
        
        html += `<div class="group-category">
          <h4 class="group-category-title">${categoryName}</h4>
          <div class="groups-grid">`;
        
        categoryGroups.forEach(group => {
          html += this._buildGroupHTML(group, selectedGroups, suggestedGroups);
        });
        
        html += `</div></div>`;
      }
      
      return html;
    }

    _buildGroupHTML(group, selectedGroups, suggestedGroups) {
      const isSelected = selectedGroups.includes(group.id);
      const isSuggested = suggestedGroups.includes(group.id);
      const assignedSubgroupIds = this.templateEntry.placeholders[group.id] || [];
      const availableSubgroups = this._getAvailableSubgroupsForGroup(group.id);

      return `
        <div class="group-item ${isSelected ? 'selected' : ''} ${isSuggested && !isSelected ? 'suggested' : ''}">
          <div class="group-header">
            <label class="group-label">
              <input type="checkbox" class="group-checkbox" data-group-id="${group.id}" ${isSelected ? 'checked' : ''}/>
              <span class="group-name">${group.label} (${group.id})</span>
            </label>
          </div>
          ${isSelected ? this._buildSubgroupManagementHTML(group.id, assignedSubgroupIds, availableSubgroups) : ''}
        </div>
      `;
    }

    _buildSubgroupManagementHTML(groupId, assignedSubgroupIds, availableSubgroups) {
      return `
        <div class="subgroup-management">
          <div class="subgroup-add-section">
            <div class="subgroup-buttons-grid">
              ${availableSubgroups.map(sg => `
                <button class="subgroup-quick-add-btn" data-group-id="${groupId}" data-subgroup-id="${sg.id}">
                  ${sg.id}
                </button>
              `).join('')}
            </div>
          </div>
          ${assignedSubgroupIds.length > 0 ? `
            <div class="subgroup-list">
              ${assignedSubgroupIds.map(subgroupId => `
                <div class="subgroup-item">
                  <span class="subgroup-id-badge">${subgroupId}</span>
                  <div class="subgroup-actions">
                    <button class="subgroup-action-btn subgroup-remove-btn" data-group-id="${groupId}" data-subgroup-id="${subgroupId}" title="Xóa">🗑️</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : '<p class="no-subgroups-message">Chưa có subgroup. Chọn từ dropdown bên trên.</p>'}
        </div>
      `;
    }

    handleGroupToggle(groupId, isChecked) {
      if (isChecked) {
        if (!this.templateEntry.groups.includes(groupId)) {
          this.templateEntry.groups.push(groupId);
          if (!this.templateEntry.placeholders[groupId]) {
            this.templateEntry.placeholders[groupId] = [];
          }
        }
      } else {
        const index = this.templateEntry.groups.indexOf(groupId);
        if (index > -1) {
          this.templateEntry.groups.splice(index, 1);
          delete this.templateEntry.placeholders[groupId];
        }
      }
      this.renderGroupsList();
    }

    validateForm() {
      const errors = [];
      const warnings = [];
      const templateName = this.querySelector('#templateName')?.value?.trim();
      
      // Template name validation
      if (!templateName) {
        errors.push('Tên template không được để trống');
      } else if (templateName.length < 3) {
        errors.push('Tên template phải có ít nhất 3 ký tự');
      } else if (templateName.length > 100) {
        errors.push('Tên template không được vượt quá 100 ký tự');
      } else if (/<[^>]*>/g.test(templateName)) {
        errors.push('Tên template không được chứa HTML tags');
      }

      // Groups validation
      if (!this.templateEntry.groups || this.templateEntry.groups.length === 0) {
        errors.push('Phải chọn ít nhất một group');
      }

      // Subgroups validation
      if (this.templateEntry.groups && this.templateEntry.placeholders) {
        const uniqueGroups = [...new Set(this.templateEntry.groups)];
        this.templateEntry.groups = uniqueGroups;
        
        uniqueGroups.forEach(groupId => {
          const groupSubgroups = this.templateEntry.placeholders[groupId];
          if (!groupSubgroups || groupSubgroups.length === 0) {
            errors.push(`Group "${groupId}" phải có ít nhất một subgroup`);
          }
        });
      }

      // Placeholders warning
      const allPlaceholders = this._getAllPlaceholders();
      if (allPlaceholders.length === 0) {
        warnings.push('Template không có placeholder nào. Bạn có chắc muốn tiếp tục?');
      }

      return { valid: errors.length === 0, errors, warnings };
    }

    async handleSave() {
      try {
        const validation = this.validateForm();
        if (!validation.valid) {
          this._showErrorMessage('❌ Lỗi xác thực', validation.errors);
          return;
        }
        
        if (validation.warnings?.length > 0) {
          const proceed = confirm(`⚠️ Cảnh báo\n\n${validation.warnings.join('\n\n')}\n\nBạn có muốn tiếp tục không?`);
          if (!proceed) return;
        }

        const result = this.collectFormDataWithFieldMappings(this.existingConfig);
        if (!result || typeof result !== 'object') {
          this._showErrorMessage('❌ Lỗi', ['Không thể thu thập dữ liệu từ form']);
          return;
        }

        if (this.resolveCallback) {
          this.resolveCallback(result);
          this.resolveCallback = null;
        }
        this.hide();
      } catch (error) {
        this._showErrorMessage('❌ Lỗi không mong đợi', [error.message || 'Đã xảy ra lỗi khi lưu cấu hình']);
      }
    }

    handleCancel() {
      if (this.resolveCallback) {
        this.resolveCallback(null);
        this.resolveCallback = null;
      }
      this.hide();
    }

    collectFormDataWithFieldMappings(existingConfig) {
      const templateName = this.querySelector('#templateName')?.value?.trim();
      if (!templateName) throw new Error('Template name is required');

      const templateEntry = {
        id: this.templateEntry.id,
        filename: this.templateEntry.filename,
        name: templateName,
        description: '',
        groups: [...this.templateEntry.groups],
        placeholders: JSON.parse(JSON.stringify(this.templateEntry.placeholders))
      };

      const subgroupMetadata = this._buildSubgroupMetadata();
      const updatedFieldMappings = [];
      const newGroups = {};

      this.templateEntry.groups.forEach(groupId => {
        const assignedSubgroupIds = this.templateEntry.placeholders[groupId] || [];
        if (assignedSubgroupIds.length === 0) return;
        
        const fieldMapping = this._checkAndUpdateFieldMapping(groupId, assignedSubgroupIds, subgroupMetadata, existingConfig);
        if (fieldMapping) updatedFieldMappings.push(fieldMapping);
        
        if (!this._isOriginalGroup(groupId)) {
          const groupInfo = existingConfig?.groups?.find(g => g.id === groupId);
          if (groupInfo) newGroups[groupId] = groupInfo;
        }
      });

      return { templateEntry, updatedFieldMappings, newGroups };
    }

    _buildSubgroupMetadata() {
      const subgroupMetadata = {};
      this.templateEntry.groups.forEach(groupId => {
        const assignedSubgroupIds = this.templateEntry.placeholders[groupId] || [];
        assignedSubgroupIds.forEach(subgroupId => {
          const subgroupInfo = this.autoCreatedSubgroups?.find(sg => 
            (sg.subgroupId || sg.id) === subgroupId && sg.groupId === groupId
          );
          if (subgroupInfo) {
            if (!subgroupMetadata[groupId]) subgroupMetadata[groupId] = {};
            subgroupMetadata[groupId][subgroupId] = {
              label: subgroupInfo.label || 'Thông tin',
              visible: subgroupInfo.visible !== undefined ? subgroupInfo.visible : false
            };
          }
        });
      });
      return subgroupMetadata;
    }

    _setupGroupsListEventListeners() {
      // Already handled in _bindGroupEvents()
    }

    _getAvailableSubgroupsForGroup(groupId) {
      const allSubgroupsSet = new Set();
      
      // From existing config field mappings
      if (this.existingConfig?.fieldMappings) {
        for (const mappings of Object.values(this.existingConfig.fieldMappings)) {
          if (!Array.isArray(mappings)) continue;
          for (const mapping of mappings) {
            if (mapping.applicableGroups?.includes(groupId)) {
              if (mapping.subgroups) {
                mapping.subgroups.forEach(sg => {
                  const subgroupId = typeof sg === 'string' ? sg : sg.id;
                  allSubgroupsSet.add(subgroupId);
                });
              }
              break; 
            }
          }
        }
      }
      
      // From auto-created subgroups
      if (this.autoCreatedSubgroups?.length > 0) {
        this.autoCreatedSubgroups.forEach(sg => {
          if (sg.groupId === groupId) {
            const subgroupId = sg.subgroupId || sg.id;
            allSubgroupsSet.add(subgroupId);
          }
        });
      }
      
      // Filter out used subgroups
      const usedSubgroupsInOtherGroups = new Set();
      Object.keys(this.templateEntry.placeholders || {}).forEach(otherGroupId => {
        if (otherGroupId !== groupId) {
          const otherGroupSubgroups = this.templateEntry.placeholders[otherGroupId] || [];
          otherGroupSubgroups.forEach(sgId => usedSubgroupsInOtherGroups.add(sgId));
        }
      });
      
      const assignedSubgroupIds = this.templateEntry.placeholders[groupId] || [];
      return Array.from(allSubgroupsSet)
        .filter(sgId => !assignedSubgroupIds.includes(sgId) && !usedSubgroupsInOtherGroups.has(sgId))
        .map(sgId => ({
          id: sgId,
          label: this._getSubgroupInfo(groupId, sgId).label || 'Thông tin',
          visible: false
        }));
    }

    _getSubgroupInfo(groupId, subgroupId) {
      // Check auto-created subgroups first
      const autoCreated = this.autoCreatedSubgroups?.find(sg => 
        (sg.subgroupId || sg.id) === subgroupId && sg.groupId === groupId
      );
      if (autoCreated) {
        return {
          label: autoCreated.label || 'Thông tin',
          visible: autoCreated.visible !== undefined ? autoCreated.visible : false
        };
      }

      // Check existing config field mappings
      if (this.existingConfig?.fieldMappings) {
        for (const mappings of Object.values(this.existingConfig.fieldMappings)) {
          if (!Array.isArray(mappings)) continue;
          for (const mapping of mappings) {
            if (mapping.applicableGroups?.includes(groupId)) {
              const subgroup = mapping.subgroups?.find(sg => {
                const sgId = typeof sg === 'string' ? sg : sg.id;
                return sgId === subgroupId;
              });
              if (subgroup) {
                return {
                  label: typeof subgroup === 'string' ? 'Thông tin' : (subgroup.label || 'Thông tin'),
                  visible: typeof subgroup === 'string' ? false : (subgroup.visible !== undefined ? subgroup.visible : false)
                };
              }
            }
          }
        }
      }
      
      return { label: 'Thông tin', visible: false };
    }

    handleAddSubgroupToGroup(groupId, subgroupId) {
      if (!groupId || !subgroupId) return false;
      
      const assignedSubgroups = this.templateEntry.placeholders[groupId] || [];
      if (assignedSubgroups.includes(subgroupId)) {
        showError(`Lỗi trùng lặp\n\nSubgroup "${subgroupId}" đã tồn tại trong group "${groupId}".\n\nMỗi subgroup chỉ có thể được thêm vào một group một lần.`);
        return false;
      }
      
      assignedSubgroups.push(subgroupId);
      this.templateEntry.placeholders[groupId] = assignedSubgroups;
      this.renderGroupsList();
      return true;
    }

    handleRemoveSubgroupFromGroup(groupId, subgroupId) {
      if (!groupId || !subgroupId) return;
      
      const assignedSubgroups = this.templateEntry.placeholders[groupId] || [];
      const index = assignedSubgroups.indexOf(subgroupId);
      if (index > -1) {
        assignedSubgroups.splice(index, 1);
        this.templateEntry.placeholders[groupId] = assignedSubgroups;
        this.renderGroupsList();
      }
    }

    onCleanup() {
      this._resetState();
    }
    
    // Utility methods
    _getAllPlaceholders() {
      const placeholders = [];
      if (this.templateEntry?.placeholders) {
        for (const group in this.templateEntry.placeholders) {
          const groupPlaceholders = this.templateEntry.placeholders[group];
          if (Array.isArray(groupPlaceholders)) {
            placeholders.push(...groupPlaceholders);
          }
        }
      }
      return [...new Set(placeholders)];
    }

    _getAvailableGroups() {
      if (!this.existingConfig?.groups) return [];
      return this.existingConfig.groups.sort((a, b) => (a.order || 0) - (b.order || 0));
    }

    _showErrorMessage(title, errors) {
      const errorList = Array.isArray(errors) ? errors : [errors];
      const message = `${title}\n\n${errorList.map((err, i) => `${i + 1}. ${err}`).join('\n')}`;
      showError(message);
    }

    _isOriginalGroup(groupId) {
      return this.originalGroupIds && this.originalGroupIds.has(groupId);
    }
    // Field mapping methods
    _checkAndUpdateFieldMapping(groupId, assignedSubgroupIds, subgroupMetadata, existingConfig) {
      if (!groupId || !assignedSubgroupIds || assignedSubgroupIds.length === 0) return null;
      
      const existingMapping = existingConfig?.fieldMappings?.find(fm => fm.group === groupId);
      if (existingMapping) {
        const existingSubgroupIds = existingMapping.subgroups.map(sg => sg.id);
        const newSubgroupIds = assignedSubgroupIds.filter(sgId => !existingSubgroupIds.includes(sgId));
        if (newSubgroupIds.length === 0) return null;
        return this._createUpdatedFieldMapping(groupId, existingMapping, newSubgroupIds, subgroupMetadata);
      } else {
        return this._createNewFieldMapping(groupId, assignedSubgroupIds, subgroupMetadata);
      }
    }

    _createUpdatedFieldMapping(groupId, existingMapping, newSubgroupIds, subgroupMetadata) {
      const updatedSubgroups = [...existingMapping.subgroups];
      const updatedSuffixes = [...(existingMapping.suffixes || [])];
      
      newSubgroupIds.forEach(sgId => {
        const metadata = subgroupMetadata[groupId]?.[sgId];
        updatedSubgroups.push({
          id: sgId,
          label: metadata?.label || 'Thông tin',
          visible: metadata?.visible !== undefined ? metadata.visible : false
        });
        
        const suffixMatch = sgId.match(/^[A-Z]+(\d+)$/);
        if (suffixMatch && !updatedSuffixes.includes(suffixMatch[1])) {
          updatedSuffixes.push(suffixMatch[1]);
        }
      });
      
      updatedSuffixes.sort((a, b) => parseInt(a) - parseInt(b));
      return {
        group: groupId,
        schema: existingMapping.schema,
        subgroups: updatedSubgroups,
        suffixes: updatedSuffixes.length > 0 ? updatedSuffixes : existingMapping.suffixes,
        defaultGTs: existingMapping.defaultGTs
      };
    }

    _createNewFieldMapping(groupId, assignedSubgroupIds, subgroupMetadata) {
      const subgroups = [];
      const suffixes = [];

      assignedSubgroupIds.forEach(sgId => {
        const metadata = subgroupMetadata[groupId]?.[sgId];
        subgroups.push({
          id: sgId,
          label: metadata?.label || 'Thông tin',
          visible: metadata?.visible !== undefined ? metadata.visible : false
        });
        
        const suffixMatch = sgId.match(/^[A-Z]+(\d+)$/);
        if (suffixMatch && !suffixes.includes(suffixMatch[1])) {
          suffixes.push(suffixMatch[1]);
        }
      });
      
      suffixes.sort((a, b) => parseInt(a) - parseInt(b));
      const schema = SCHEMA_MAPPING[groupId] || 'PersonalInfo';
      
      return {
        group: groupId,
        schema: schema,
        subgroups: subgroups,
        suffixes: suffixes.length > 0 ? suffixes : undefined,
        defaultGTs: ['Ông', 'Bà']
      };
    }
  }

  if (typeof window !== 'undefined') {
    window.ConfigWizard = ConfigWizard;
    window.configWizard = new ConfigWizard();
  }
})();