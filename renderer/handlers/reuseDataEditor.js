(function() {
  const BaseModal = window.BaseModal;
  if (!BaseModal) { return;}

  class ReuseDataEditor extends BaseModal {
    constructor() {
      super({
        modalId: 'reuseDataEditorModal',
        modalClass: 'reuse-data-editor-modal',
        title: '✏️ Chỉnh sửa dữ liệu'
      });
      this.currentFileName = null;
      this.currentGroupKey = null;
      this.currentData = null;
      this.groupType = null;
    }

    getModalBodyHTML() {
      return `
        <div class="reuse-editor-info" style="background: #f1f5f9; padding: 1rem; border-radius: 0.5rem; margin-bottom: 1.5rem;">
          <div class="reuse-editor-info-row" style="display: flex; gap: 0.5rem; margin-bottom: 0.5rem;">
            <span class="reuse-editor-label" style="font-weight: 600; color: #64748b; min-width: 120px;">Hồ sơ:</span>
            <span id="reuseEditorFileName" class="reuse-editor-value" style="color: #1e293b; font-weight: 500;"></span>
          </div>
        </div>
        <div id="reuseEditorFormContainer" class="reuse-editor-form-container" style="max-height: 60vh; overflow-y: auto; padding: 0.5rem;">
          <!-- Form sẽ được render tại đây -->
        </div>
        <div class="reuse-editor-actions" style="display: flex; gap: 0.75rem; justify-content: flex-end; margin-top: 1.5rem; padding-top: 1rem; border-top: 1px solid #e2e8f0;">
          <button class="reuse-editor-cancel-btn" style="padding: 0.75rem 1.5rem; border-radius: 0.5rem; font-size: 0.875rem; font-weight: 600; cursor: pointer; background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1;">Hủy</button>
          <button class="reuse-editor-save-btn" style="padding: 0.75rem 1.5rem; border-radius: 0.5rem; font-size: 0.875rem; font-weight: 600; cursor: pointer; background: #3b82f6; color: white; border: none;">💾 Lưu thay đổi</button>
        </div>
      `;
    }

    async onInit() {}

    show() {
      super.show();
      if (this.modal) {
        const isDarkMode = document.body.classList.contains('dark-mode');
        this.modal.style.background = 'transparent';
        this.modal.style.display = 'flex';
        this.modal.style.alignItems = 'center';
        this.modal.style.justifyContent = 'center';
        
        const container = this.querySelector('.reuse-data-editor-container');
        if (container) {
          container.style.setProperty('background-color', isDarkMode ? '#242938' : '#ffffff', 'important');
          container.style.setProperty('opacity', '1', 'important');
        }
        
        const body = this.querySelector('.reuse-data-editor-body');
        if (body) {
          body.style.setProperty('background-color', isDarkMode ? '#242938' : '#ffffff', 'important');
          body.style.setProperty('opacity', '1', 'important');
        }
        
        const header = this.querySelector('.reuse-data-editor-header');
        if (header) {
          header.style.setProperty('background-color', isDarkMode ? '#1a1f2e' : '#f8fafc', 'important');
          header.style.setProperty('opacity', '1', 'important');
        }
      }
    }

    setupCustomEventListeners() {
      const cancelBtn = this.querySelector('.reuse-editor-cancel-btn');
      if (cancelBtn) { this.addEventListener(cancelBtn, 'click', () => this.destroy());}
      const saveBtn = this.querySelector('.reuse-editor-save-btn');
      if (saveBtn) { this.addEventListener(saveBtn, 'click', () => this.handleSave());}
    }

    async openEditor(fileName, groupKey) {
      this.currentFileName = fileName;
      this.currentGroupKey = groupKey;
      await this.loadDataFromDatabase();
      
      if (!this.currentData) {
        showError('Không thể tải dữ liệu');
        return;
      }
      await this.init();
      
      const fileNameEl = this.querySelector('#reuseEditorFileName');
      if (fileNameEl) {
        if (this.sourceInfo) {
          fileNameEl.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 0.25rem;">
              <div style="color: #1e293b; font-weight: 500;">${fileName}</div>
              <div style="color: #f59e0b; font-size: 0.875rem; font-weight: 600;">
                ⚠️ Đang chỉnh sửa dữ liệu gốc: ${this.sourceInfo.commune} - ${this.sourceInfo.profile}
              </div>
              <div style="color: #64748b; font-size: 0.75rem;">
                Thay đổi sẽ ảnh hưởng đến tất cả dữ liệu liên quan
              </div>
            </div>
          `;
        } else {
          fileNameEl.textContent = fileName;
        }
      }
      
      this.renderForm();
      const container = this.querySelector('.reuse-data-editor-container');
      const body = this.querySelector('.reuse-data-editor-body');
      const header = this.querySelector('.reuse-data-editor-header');
      const isDarkMode = document.body.classList.contains('dark-mode');
      
      if (container) {
        container.style.backgroundColor = isDarkMode ? '#242938' : '#ffffff';
        container.style.opacity = '1';
      }
      if (body) {
        body.style.backgroundColor = isDarkMode ? '#242938' : '#ffffff';
        body.style.opacity = '1';
      }
      if (header) {
        header.style.backgroundColor = isDarkMode ? '#1a1f2e' : '#f8fafc';
        header.style.opacity = '1';
      }
    }

    async loadDataFromDatabase() {
      try {
        const selectedProfileId = window.profileManager?.getSelectedProfileId?.();
        if (!selectedProfileId || !selectedProfileId.commune || !selectedProfileId.profile) {
          console.error('[ReuseDataEditor] Cannot get current profile');
          showError('Không thể xác định hồ sơ hiện tại');
          return;
        }
        
        const profileData = window.profileManager?.getProfileData?.(selectedProfileId.commune, selectedProfileId.profile);
        if (!profileData || !profileData[this.currentGroupKey]) {
          console.error('[ReuseDataEditor] Group data not found in profile');
          showError('Không tìm thấy dữ liệu');
          return;
        }
        const rawGroupData = profileData[this.currentGroupKey];
        if (rawGroupData.fromProfile && rawGroupData.sourceGroup) {
          const sourceCommune = rawGroupData.fromProfile.commune;
          const sourceProfile = rawGroupData.fromProfile.profile;
          const sourceGroupKey = rawGroupData.sourceGroup;
          const sourceProfileData = window.profileManager?.getProfileData?.(sourceCommune, sourceProfile);
          if (!sourceProfileData || !sourceProfileData[sourceGroupKey]) {
            console.error('[ReuseDataEditor] Source data not found!');
            showError('Không tìm thấy dữ liệu gốc');
            return;
          }
          
          this.sourceInfo = {
            commune: sourceCommune,
            profile: sourceProfile,
            groupKey: sourceGroupKey
          };
          
          this.currentData = JSON.parse(JSON.stringify(sourceProfileData[sourceGroupKey]));
          this.groupType = this.determineGroupType(sourceGroupKey);
          if (window.showInfo) {
            window.showInfo(`Đang chỉnh sửa dữ liệu gốc từ: ${sourceCommune} - ${sourceProfile}`);
          }
        } else {
          this.sourceInfo = null;
          this.currentData = JSON.parse(JSON.stringify(rawGroupData));
          this.groupType = this.determineGroupType(this.currentGroupKey);
        }
        
      } catch (error) {
        console.error('[ReuseDataEditor] Error loading data:', error);
        showError('Lỗi khi tải dữ liệu: ' + error.message);
      }
    }

    determineGroupType(groupKey) {
      const withoutTimestamp = groupKey.replace(/_\d{8}_\d{6,9}$/, '');
      if (withoutTimestamp.startsWith('INFO')) return 'INFO';
      if (withoutTimestamp.startsWith('MEN')) return 'MEN';
      if (withoutTimestamp.startsWith('CONTRACT')) return 'CONTRACT';
      if (withoutTimestamp.startsWith('ASSET')) return 'ASSET';
      if (withoutTimestamp.startsWith('HOME')) return 'HOME';
      return 'OTHER';
    }

    renderForm() {
      const container = this.querySelector('#reuseEditorFormContainer');
      if (!container || !this.currentData) {
        console.error('[ReuseDataEditor] Cannot render form - container or data missing');
        return;
      }

      const config = window.stateManager?.getRenderParams?.()?.config;
      const phMapping = window.stateManager?.getRenderDataStructures?.()?.phMapping || {};
      
      if (!config) {
        console.error('[ReuseDataEditor] Config not found');
        container.innerHTML = '<p class="error-message">Không thể tải cấu hình form</p>';
        return;
      }
      const schema = this.getSchemaForGroupType(this.groupType, config);
      if (!schema) {
        console.error('[ReuseDataEditor] Schema not found for group type:', this.groupType);
        container.innerHTML = '<p class="error-message">Không tìm thấy schema cho nhóm dữ liệu này</p>';
        return;
      }
      let formHtml = '<div class="reuse-editor-form">';
      const sortedFields = [...schema.fields].sort((a, b) => {
        const orderA = a.order || 999;
        const orderB = b.order || 999;
        return orderA - orderB;
      });

      const excludedTypes = ['land_type_size', 'land_type_detail', 'land_type', 'htsd_custom', 'price_land'];
      let renderedCount = 0;
      sortedFields.forEach(field => {
        if (field.hidden) return;
        
        const fieldName = field.name;
        const fieldType = field.type || 'text';
        const fieldValue = this.currentData[fieldName];
      
        if (excludedTypes.includes(fieldType)) {
          return;
        }
        
        if (fieldValue === undefined || fieldValue === null || fieldValue === '') {
            return;
        }
        
        if (window.InputFields?.renderGenericInputField) {
          const { inputHtml } = window.InputFields.renderGenericInputField(
            fieldName,
            field,
            this.groupType,
            this.currentGroupKey
          );
          formHtml += inputHtml;
          renderedCount++;
        } else {
          console.warn('[ReuseDataEditor] InputFields.renderGenericInputField not available');
        }
      });

      if (renderedCount === 0) {
        formHtml += '<p class="empty-message">Không có dữ liệu để hiển thị</p>';
      }

      formHtml += '</div>';
      container.innerHTML = formHtml;
      this.fillFormData();
      this.setupFormHandlers();
    }

    fillFormData() {
      Object.keys(this.currentData).forEach(fieldName => {
        const value = this.currentData[fieldName];
        if (value === undefined || value === null || value === '') return;
        const input = this.querySelector(`[data-ph="${fieldName}"]`);
        if (input) {
          const addressGroup = input.closest('.address-group');
          if (addressGroup) {
            this.fillAddressField(addressGroup, value);
          } else {
            input.value = value;
          }
        }
      });
    }

    fillAddressField(addressGroup, value) {
      if (!value || typeof value !== 'string') return;
      
      const groupId = addressGroup.id.replace('_address_group', '');
      const provinceInput = document.getElementById(`${groupId}_province`);
      const wardInput = document.getElementById(`${groupId}_ward`);
      const villageInput = document.getElementById(`${groupId}_village`);
      
      if (!provinceInput || !wardInput || !villageInput) return;
      const parts = value.split(',').map(p => p.trim());
      if (parts.length >= 3) {
        villageInput.value = parts[0] || '';
        wardInput.value = parts[1] || '';
        provinceInput.value = parts[2] || '';
        wardInput.disabled = false;
        villageInput.disabled = false;
      } else if (parts.length === 2) {
        wardInput.value = parts[0] || '';
        provinceInput.value = parts[1] || '';
        wardInput.disabled = false;
      } else if (parts.length === 1) {
        provinceInput.value = parts[0] || '';
      }
    }

    setupFormHandlers() {
      const dateInputs = this.querySelectorAll('.date-picker');
      if (dateInputs && dateInputs.length > 0 && window.flatpickr) {
        dateInputs.forEach(input => {
          window.flatpickr(input, {
            dateFormat: 'd/m/Y',
            allowInput: true,
            locale: 'vn'
          });
        });
      }

      const selectInputs = this.querySelectorAll('.custom-select-input');
      if (selectInputs && selectInputs.length > 0) {
        selectInputs.forEach(input => {
          if (window.setupCustomSelectInput) {
            window.setupCustomSelectInput(input);
          }
        });
      }

      const addressGroups = this.querySelectorAll('.address-group');
      if (addressGroups && addressGroups.length > 0) {
        addressGroups.forEach(group => {
          const groupId = group.id.replace('_address_group', '');
          const provinceInput = document.getElementById(`${groupId}_province`);
          const wardInput = document.getElementById(`${groupId}_ward`);
          const villageInput = document.getElementById(`${groupId}_village`);
          if (provinceInput && wardInput && villageInput && window.setupAddressSearchInput) {
            window.setupAddressSearchInput(provinceInput, wardInput, villageInput, groupId);
          }
        });
      }

      const editableSelects = this.querySelectorAll('.editable-select-input');
      if (editableSelects && editableSelects.length > 0) {
        editableSelects.forEach(input => {
          if (window.setupEditableSelectInput && !input.dataset.editableSelectSetup) {
            window.setupEditableSelectInput(input);
          }
        });
      }

      const multiDateInputs = this.querySelectorAll('input[data-type="multi-date"]');
      if (multiDateInputs && multiDateInputs.length > 0) {
        multiDateInputs.forEach(input => {
          const containerId = `${input.id}_container`;
          const ph = input.getAttribute('data-ph');
          if (window.setupMultiDateField) {
            window.setupMultiDateField(containerId, input.id, ph);
          }
        });
      }

      const htsdFields = this.querySelectorAll('[data-field-type="htsd_custom"]');
      if (htsdFields && htsdFields.length > 0) {
        htsdFields.forEach(fieldWrapper => {
          const hiddenInput = fieldWrapper.querySelector('input[type="hidden"]');
          const inputId = hiddenInput?.id;
          if (inputId && window.setupHTSDInput && !fieldWrapper.dataset.htsdSetup) {
            window.setupHTSDInput(fieldWrapper, inputId);
          }
        });
      }

      const landPriceRefInputs = this.querySelectorAll('input[data-type="land_price_ref"]');
      if (landPriceRefInputs && landPriceRefInputs.length > 0) {
        landPriceRefInputs.forEach(input => {
          const inputId = input.id;
          if (inputId && window.setupLandPriceRefInput && !input.dataset.landPriceRefSetup) {
            window.setupLandPriceRefInput(input, inputId);
            input.dataset.landPriceRefSetup = 'true';
          }
        });
      }

      if (window.setupLandTypeSync) { window.setupLandTypeSync();}

      const numberInputs = this.querySelectorAll('.number-only');
      if (numberInputs && numberInputs.length > 0) {
        numberInputs.forEach(input => {
          if (window.setupNumberOnlyInput) {
            window.setupNumberOnlyInput(input);
          }
        });
      }

      const cccdInputs = this.querySelectorAll('.cccd-input');
      if (cccdInputs && cccdInputs.length > 0) {
        cccdInputs.forEach(input => {
          if (window.setupCCCDInput) {
            window.setupCCCDInput(input);
          }
        });
      }
    }

    getSchemaForGroupType(groupType, config) {
      if (!config.fieldSchemas) return null;
      const schemaMap = {
        'INFO': 'LandInfo',
        'MEN': 'PersonalInfo',
        'CONTRACT': 'ContractInfo',
        'ASSET': 'AssetInfo',
        'HOME': 'PageInfo'
      };
      const schemaName = schemaMap[groupType];
      return schemaName ? config.fieldSchemas[schemaName] : null;
    }

    renderFormField(fieldName, fieldLabel, fieldValue, fieldType, fieldDef) {
      const inputId = `reuse-edit-${fieldName}`;
      let inputHtml = '';
      if (fieldType === 'textarea') {
        inputHtml = `
          <div class="form-field full-width">
            <label for="${inputId}">${fieldLabel}:</label>
            <textarea id="${inputId}" name="${fieldName}" class="reuse-edit-input"rows="3">${fieldValue}</textarea>
          </div>
        `;
      } else if (fieldType === 'date') {
        inputHtml = `
          <div class="form-field">
            <label for="${inputId}">${fieldLabel}:</label>
            <input type="text" id="${inputId}" name="${fieldName}" class="reuse-edit-input date-picker "value="${fieldValue}" placeholder="dd/mm/yyyy"/>
          </div>
        `;
      } else if (fieldType === 'select' && fieldDef.options) {
        const options = fieldDef.options.map(opt => {
          const optValue = typeof opt === 'string' ? opt : opt.value;
          const optLabel = typeof opt === 'string' ? opt : opt.label;
          const selected = fieldValue === optValue ? 'selected' : '';
          return `<option value="${optValue}" ${selected}>${optLabel}</option>`;
        }).join('');
        
        inputHtml = `
          <div class="form-field">
            <label for="${inputId}">${fieldLabel}:</label>
            <select id="${inputId}" name="${fieldName}" class="reuse-edit-input">
              <option value="">-- Chọn --</option>
              ${options}
            </select>
          </div>
        `;
      } else {
        inputHtml = `
          <div class="form-field">
            <label for="${inputId}">${fieldLabel}:</label>
            <input type="text" id="${inputId}" name="${fieldName}" class="reuse-edit-input"value="${fieldValue}"/>
          </div>
        `;
      }
      return inputHtml;
    }

    setupDatePickers() {
      const dateInputs = this.querySelectorAll('.date-picker');
      if (!dateInputs || dateInputs.length === 0) return;

      dateInputs.forEach(input => {
        if (window.flatpickr) {
          window.flatpickr(input, {
            dateFormat: 'd/m/Y',
            allowInput: true,
            locale: 'vn'
          });
        }
      });
    }

    collectFormData() {
      const formData = {};
      const inputs = this.querySelectorAll('[data-ph]');
      
      inputs.forEach(input => {
        const fieldName = input.getAttribute('data-ph');
        if (input.closest('.address-group') && input.hasAttribute('data-level')) {
          return;
        }
        
        let value = input.value;
        if (typeof value === 'string') {
          value = value.trim();
        }
        formData[fieldName] = value;
      });
      
      const addressGroups = this.querySelectorAll('.address-group');
      addressGroups.forEach(group => {
        const fieldName = group.getAttribute('data-ph');
        if (!fieldName) return;
        
        const groupId = group.id.replace('_address_group', '');
        const provinceInput = document.getElementById(`${groupId}_province`);
        const wardInput = document.getElementById(`${groupId}_ward`);
        const villageInput = document.getElementById(`${groupId}_village`);
        
        if (!provinceInput) return;
        const parts = [];
        if (villageInput && villageInput.value.trim()) {
          parts.push(villageInput.value.trim());
        }
        if (wardInput && wardInput.value.trim()) {
          parts.push(wardInput.value.trim());
        }
        if (provinceInput.value.trim()) {
          parts.push(provinceInput.value.trim());
        }
        formData[fieldName] = parts.join(', ');
      });
      return formData;
    }

    async handleSave() {
      try {
        const newData = this.collectFormData();
        const validation = this.validateData(newData);
        if (!validation.isValid) {
          showError(validation.errors.join('\n'));
          return;
        }
        
        let targetCommune, targetProfile, targetGroupKey;
        
        if (this.sourceInfo) {
          targetCommune = this.sourceInfo.commune;
          targetProfile = this.sourceInfo.profile;
          targetGroupKey = this.sourceInfo.groupKey;
        } else {
          const selectedProfileId = window.profileManager?.getSelectedProfileId?.();
          if (!selectedProfileId || !selectedProfileId.commune || !selectedProfileId.profile) {
            showError('Không thể xác định hồ sơ hiện tại');
            return;
          }
          targetCommune = selectedProfileId.commune;
          targetProfile = selectedProfileId.profile;
          targetGroupKey = this.currentGroupKey;
        }
        
        const profileData = window.profileManager?.getProfileData?.(targetCommune, targetProfile);
        if (!profileData) {
          showError('Không tìm thấy dữ liệu hồ sơ');
          return;
        }

        const existingData = profileData[targetGroupKey] || {};
        const mergedData = { ...existingData };
        const config = window.stateManager?.getRenderParams?.()?.config;
        const schema = this.getSchemaForGroupType(this.groupType, config);
        const deletedLandPriceRefs = [];
        Object.keys(newData).forEach(key => {
          const value = newData[key];
          if (value === undefined || value === null || value === '') {
            if (schema && schema.fields) {
              const fieldDef = schema.fields.find(f => f.name === key);
              if (fieldDef && fieldDef.type === 'land_price_ref') {
                deletedLandPriceRefs.push(key);
              }
            }
            delete mergedData[key];
          } else {
            mergedData[key] = value;
          }
        });
        
        deletedLandPriceRefs.forEach(landPriceRefKey => {
          const underscoreIndex = landPriceRefKey.indexOf('_');
          if (underscoreIndex > 0) {
            const suffix = landPriceRefKey.substring(underscoreIndex + 1);
            const priceLandKey = `Gia1m2_${suffix}`;
            if (mergedData[priceLandKey] !== undefined) { delete mergedData[priceLandKey];}
          }
        });
        
        const preservedFields = ['land_type_size', 'land_type_detail', 'land_type', 'MDSD_dat_S', 'MDSD_dat_D', 'MDSD_dat_C_S', 'MDSD_dat_C_D'];
        Object.keys(existingData).forEach(key => {
          if (key.startsWith('HTSD_dat')) {
            preservedFields.push(key);
          }
        });
        
        preservedFields.forEach(field => {
          if (existingData[field] !== undefined) {
            mergedData[field] = existingData[field];
          }
        });
        
        delete mergedData.fromProfile;
        delete mergedData.sourceGroup;
        profileData[targetGroupKey] = mergedData;
        const success = await window.profileManager?.saveToProfile?.(targetCommune, targetProfile, profileData);
        
        if (success) {
          if (this.sourceInfo) {
            showSuccess(`Đã cập nhật dữ liệu gốc thành công!\nTất cả dữ liệu liên quan sẽ được cập nhật tự động.`);
          } else {
            showSuccess('Đã lưu thay đổi thành công!');
          }
          
          if (window.rerenderAllOpenFormSections) {
            await window.rerenderAllOpenFormSections();
          }
          this.destroy();
        } else {
          showError('Không thể lưu dữ liệu. Vui lòng thử lại.');
        }
        
      } catch (error) {
        console.error('[ReuseDataEditor] Error saving data:', error);
        showError('Lỗi khi lưu dữ liệu: ' + error.message);
      }
    }

    validateData(data) {
      const errors = [];
      const hasData = Object.values(data).some(value => {
        return value !== null && value !== undefined && value !== '';
      });
      
      if (!hasData) {
        errors.push('Vui lòng nhập ít nhất một trường dữ liệu');
      }
      
      return {
        isValid: errors.length === 0,
        errors: errors
      };
    }
  }

  if (typeof window !== 'undefined') {
    window.reuseDataEditor = new ReuseDataEditor();
  }
})();
