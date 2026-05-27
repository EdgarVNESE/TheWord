(function() {
  const BaseModal = window.BaseModal;
  if (!BaseModal) {
    console.error('[ReuseDataEditor] BaseModal not found');
    return;
  }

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
          <div class="reuse-editor-info-row" style="display: flex; gap: 0.5rem;">
            <span class="reuse-editor-label" style="font-weight: 600; color: #64748b; min-width: 120px;">Nhóm dữ liệu:</span>
            <span id="reuseEditorGroupKey" class="reuse-editor-value" style="color: #1e293b; font-weight: 500;"></span>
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
      if (cancelBtn) {
        this.addEventListener(cancelBtn, 'click', () => this.destroy());
      }

      const saveBtn = this.querySelector('.reuse-editor-save-btn');
      if (saveBtn) {
        this.addEventListener(saveBtn, 'click', () => this.handleSave());
      }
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
      const groupKeyEl = this.querySelector('#reuseEditorGroupKey');
      if (fileNameEl) fileNameEl.textContent = fileName;
      if (groupKeyEl) groupKeyEl.textContent = groupKey;
      this.renderForm();
      
      // Force background color with inline style
      const container = this.querySelector('.reuse-data-editor-container');
      const body = this.querySelector('.reuse-data-editor-body');
      const header = this.querySelector('.reuse-data-editor-header');
      
      // Check if dark mode is active
      const isDarkMode = document.body.classList.contains('dark-mode');
      console.log('[ReuseDataEditor] Dark mode:', isDarkMode);
      
      if (container) {
        container.style.backgroundColor = isDarkMode ? '#242938' : '#ffffff';
        container.style.opacity = '1';
        console.log('[ReuseDataEditor] Container style set:', container.style.backgroundColor);
      }
      if (body) {
        body.style.backgroundColor = isDarkMode ? '#242938' : '#ffffff';
        body.style.opacity = '1';
        console.log('[ReuseDataEditor] Body style set:', body.style.backgroundColor);
      }
      if (header) {
        header.style.backgroundColor = isDarkMode ? '#1a1f2e' : '#f8fafc';
        header.style.opacity = '1';
        console.log('[ReuseDataEditor] Header style set:', header.style.backgroundColor);
      }
    }

    async loadDataFromDatabase() {
      try {
        console.log('[ReuseDataEditor] Loading data for:', this.currentFileName, this.currentGroupKey);
        
        // Get data from sessionStorageManager (this is where reuse data is stored)
        const groupData = window.sessionStorageManager?.getMenGroupData?.(this.currentFileName, this.currentGroupKey);
        
        console.log('[ReuseDataEditor] Group data from sessionStorage:', groupData);
        
        if (!groupData) {
          console.error('[ReuseDataEditor] Group data not found');
          showError('Không tìm thấy dữ liệu');
          return;
        }

        // Clone the data to avoid modifying the original
        this.currentData = JSON.parse(JSON.stringify(groupData));
        console.log('[ReuseDataEditor] Loaded data:', this.currentData);
        
        // Determine group type
        this.groupType = this.determineGroupType(this.currentGroupKey);
        console.log('[ReuseDataEditor] Group type:', this.groupType);
        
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

      console.log('[ReuseDataEditor] Rendering form with data:', this.currentData);

      // Get field definitions from config
      const config = window.stateManager?.getRenderParams?.()?.config;
      const phMapping = window.stateManager?.getRenderDataStructures?.()?.phMapping || {};
      
      if (!config) {
        console.error('[ReuseDataEditor] Config not found');
        container.innerHTML = '<p class="error-message">Không thể tải cấu hình form</p>';
        return;
      }

      console.log('[ReuseDataEditor] Config loaded, group type:', this.groupType);

      // Get schema for this group type
      const schema = this.getSchemaForGroupType(this.groupType, config);
      
      if (!schema) {
        console.error('[ReuseDataEditor] Schema not found for group type:', this.groupType);
        container.innerHTML = '<p class="error-message">Không tìm thấy schema cho nhóm dữ liệu này</p>';
        return;
      }

      console.log('[ReuseDataEditor] Schema found:', schema);

      // Build form HTML using renderGenericInputField
      let formHtml = '<div class="reuse-editor-form">';
      
      // Sort fields by order
      const sortedFields = [...schema.fields].sort((a, b) => {
        const orderA = a.order || 999;
        const orderB = b.order || 999;
        return orderA - orderB;
      });

      console.log('[ReuseDataEditor] Rendering', sortedFields.length, 'fields');

      // Excluded field types that should not be editable
      const excludedTypes = ['land_type_size', 'land_type_detail', 'land_type', 'htsd_custom'];

      // Filter to only show fields with data
      let renderedCount = 0;
      sortedFields.forEach(field => {
        if (field.hidden) return;
        
        const fieldName = field.name;
        const fieldType = field.type || 'text';
        const fieldValue = this.currentData[fieldName];
        
        // Skip excluded field types
        if (excludedTypes.includes(fieldType)) {
          console.log('[ReuseDataEditor] Skipping excluded field type:', fieldName, fieldType);
          return;
        }
        
        // Only render if field has data
        if (fieldValue === undefined || fieldValue === null || fieldValue === '') {
          return;
        }
        
        console.log('[ReuseDataEditor] Field:', fieldName, '=', fieldValue);
        
        // Use renderGenericInputField from InputFields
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

      console.log('[ReuseDataEditor] Form rendered with', renderedCount, 'fields');

      // Fill form with data
      this.fillFormData();
      
      // Setup event handlers
      this.setupFormHandlers();
    }

    fillFormData() {
      // Fill all inputs with current data
      Object.keys(this.currentData).forEach(fieldName => {
        const value = this.currentData[fieldName];
        if (value === undefined || value === null || value === '') return;
        
        const input = this.querySelector(`[data-ph="${fieldName}"]`);
        if (input) {
          // Check if this is an address-select field
          const addressGroup = input.closest('.address-group');
          if (addressGroup) {
            // Fill address fields
            this.fillAddressField(addressGroup, value);
            console.log('[ReuseDataEditor] Filled address field:', fieldName, '=', value);
          } else {
            // Regular input
            input.value = value;
            console.log('[ReuseDataEditor] Filled field:', fieldName, '=', value);
          }
        }
      });
    }

    fillAddressField(addressGroup, value) {
      // Parse address value (format: "thôn X, xã Y, tỉnh Z")
      if (!value || typeof value !== 'string') return;
      
      const groupId = addressGroup.id.replace('_address_group', '');
      const provinceInput = document.getElementById(`${groupId}_province`);
      const wardInput = document.getElementById(`${groupId}_ward`);
      const villageInput = document.getElementById(`${groupId}_village`);
      
      if (!provinceInput || !wardInput || !villageInput) return;
      
      // Split address by comma
      const parts = value.split(',').map(p => p.trim());
      
      if (parts.length >= 3) {
        // Format: "village, ward, province"
        villageInput.value = parts[0] || '';
        wardInput.value = parts[1] || '';
        provinceInput.value = parts[2] || '';
        
        // Enable ward and village inputs
        wardInput.disabled = false;
        villageInput.disabled = false;
      } else if (parts.length === 2) {
        // Format: "ward, province"
        wardInput.value = parts[0] || '';
        provinceInput.value = parts[1] || '';
        wardInput.disabled = false;
      } else if (parts.length === 1) {
        // Only province
        provinceInput.value = parts[0] || '';
      }
    }

    setupFormHandlers() {
      console.log('[ReuseDataEditor] Setting up form handlers');
      
      // Setup date pickers
      const dateInputs = this.querySelectorAll('.date-picker');
      if (dateInputs && dateInputs.length > 0 && window.flatpickr) {
        dateInputs.forEach(input => {
          window.flatpickr(input, {
            dateFormat: 'd/m/Y',
            allowInput: true,
            locale: 'vn'
          });
        });
        console.log('[ReuseDataEditor] Setup', dateInputs.length, 'date pickers');
      }

      // Setup custom select dropdowns
      const selectInputs = this.querySelectorAll('.custom-select-input');
      if (selectInputs && selectInputs.length > 0) {
        selectInputs.forEach(input => {
          if (window.setupCustomSelectInput) {
            window.setupCustomSelectInput(input);
          }
        });
        console.log('[ReuseDataEditor] Setup', selectInputs.length, 'custom selects');
      }

      // Setup address selects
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
        console.log('[ReuseDataEditor] Setup', addressGroups.length, 'address groups');
      }

      // Setup editable select inputs (for select-or-textarea type)
      const editableSelects = this.querySelectorAll('.editable-select-input');
      if (editableSelects && editableSelects.length > 0) {
        editableSelects.forEach(input => {
          if (window.setupEditableSelectInput && !input.dataset.editableSelectSetup) {
            window.setupEditableSelectInput(input);
          }
        });
        console.log('[ReuseDataEditor] Setup', editableSelects.length, 'editable selects');
      }

      // Setup multi-date fields
      const multiDateInputs = this.querySelectorAll('input[data-type="multi-date"]');
      if (multiDateInputs && multiDateInputs.length > 0) {
        multiDateInputs.forEach(input => {
          const containerId = `${input.id}_container`;
          const ph = input.getAttribute('data-ph');
          if (window.setupMultiDateField) {
            window.setupMultiDateField(containerId, input.id, ph);
          }
        });
        console.log('[ReuseDataEditor] Setup', multiDateInputs.length, 'multi-date fields');
      }

      // Setup HTSD custom fields
      const htsdFields = this.querySelectorAll('[data-field-type="htsd_custom"]');
      if (htsdFields && htsdFields.length > 0) {
        htsdFields.forEach(fieldWrapper => {
          const hiddenInput = fieldWrapper.querySelector('input[type="hidden"]');
          const inputId = hiddenInput?.id;
          if (inputId && window.setupHTSDInput && !fieldWrapper.dataset.htsdSetup) {
            window.setupHTSDInput(fieldWrapper, inputId);
          }
        });
        console.log('[ReuseDataEditor] Setup', htsdFields.length, 'HTSD fields');
      }

      // Setup land price ref fields
      const landPriceRefInputs = this.querySelectorAll('input[data-type="land_price_ref"]');
      if (landPriceRefInputs && landPriceRefInputs.length > 0) {
        landPriceRefInputs.forEach(input => {
          const inputId = input.id;
          if (inputId && window.setupLandPriceRefInput && !input.dataset.landPriceRefSetup) {
            window.setupLandPriceRefInput(input, inputId);
            input.dataset.landPriceRefSetup = 'true';
          }
        });
        console.log('[ReuseDataEditor] Setup', landPriceRefInputs.length, 'land price ref fields');
      }

      // Setup land type sync
      if (window.setupLandTypeSync) {
        window.setupLandTypeSync();
        console.log('[ReuseDataEditor] Setup land type sync');
      }

      // Setup number-only inputs
      const numberInputs = this.querySelectorAll('.number-only');
      if (numberInputs && numberInputs.length > 0) {
        numberInputs.forEach(input => {
          if (window.setupNumberOnlyInput) {
            window.setupNumberOnlyInput(input);
          }
        });
        console.log('[ReuseDataEditor] Setup', numberInputs.length, 'number inputs');
      }

      // Setup CCCD inputs
      const cccdInputs = this.querySelectorAll('.cccd-input');
      if (cccdInputs && cccdInputs.length > 0) {
        cccdInputs.forEach(input => {
          if (window.setupCCCDInput) {
            window.setupCCCDInput(input);
          }
        });
        console.log('[ReuseDataEditor] Setup', cccdInputs.length, 'CCCD inputs');
      }

      console.log('[ReuseDataEditor] All handlers setup complete');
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
            <textarea 
              id="${inputId}" 
              name="${fieldName}" 
              class="reuse-edit-input"
              rows="3"
            >${fieldValue}</textarea>
          </div>
        `;
      } else if (fieldType === 'date') {
        inputHtml = `
          <div class="form-field">
            <label for="${inputId}">${fieldLabel}:</label>
            <input 
              type="text" 
              id="${inputId}" 
              name="${fieldName}" 
              class="reuse-edit-input date-picker"
              value="${fieldValue}"
              placeholder="dd/mm/yyyy"
            />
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
            <select 
              id="${inputId}" 
              name="${fieldName}" 
              class="reuse-edit-input"
            >
              <option value="">-- Chọn --</option>
              ${options}
            </select>
          </div>
        `;
      } else {
        inputHtml = `
          <div class="form-field">
            <label for="${inputId}">${fieldLabel}:</label>
            <input 
              type="text" 
              id="${inputId}" 
              name="${fieldName}" 
              class="reuse-edit-input"
              value="${fieldValue}"
            />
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
      
      // Collect regular inputs
      const inputs = this.querySelectorAll('[data-ph]');
      
      inputs.forEach(input => {
        const fieldName = input.getAttribute('data-ph');
        
        // Skip if this is part of an address group (will be handled separately)
        if (input.closest('.address-group') && input.hasAttribute('data-level')) {
          return;
        }
        
        let value = input.value;
        
        // Trim string values
        if (typeof value === 'string') {
          value = value.trim();
        }
        
        formData[fieldName] = value;
      });
      
      // Collect address-select fields
      const addressGroups = this.querySelectorAll('.address-group');
      addressGroups.forEach(group => {
        const fieldName = group.getAttribute('data-ph');
        if (!fieldName) return;
        
        const groupId = group.id.replace('_address_group', '');
        const provinceInput = document.getElementById(`${groupId}_province`);
        const wardInput = document.getElementById(`${groupId}_ward`);
        const villageInput = document.getElementById(`${groupId}_village`);
        
        if (!provinceInput) return;
        
        // Build address string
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
        
        // Validate data
        const validation = this.validateData(newData);
        if (!validation.isValid) {
          showError(validation.errors.join('\n'));
          return;
        }

        console.log('[ReuseDataEditor] Saving data:', newData);
        console.log('[ReuseDataEditor] FileName:', this.currentFileName);
        console.log('[ReuseDataEditor] GroupKey:', this.currentGroupKey);

        // Get current profile info
        const selectedProfileId = window.profileManager?.getSelectedProfileId?.();
        
        if (!selectedProfileId || !selectedProfileId.commune || !selectedProfileId.profile) {
          showError('Không thể xác định hồ sơ hiện tại');
          return;
        }

        console.log('[ReuseDataEditor] Current profile:', selectedProfileId);

        // Get current profile data
        const profileData = window.profileManager?.getProfileData?.(selectedProfileId.commune, selectedProfileId.profile);
        
        if (!profileData) {
          showError('Không tìm thấy dữ liệu hồ sơ');
          return;
        }

        // Get existing data
        const existingData = profileData[this.currentGroupKey] || {};
        
        // Start with existing data
        const mergedData = { ...existingData };
        
        // Get field schema to check field types
        const config = window.stateManager?.getRenderParams?.()?.config;
        const schema = this.getSchemaForGroupType(this.groupType, config);
        
        // Track which land_price_ref fields were deleted
        const deletedLandPriceRefs = [];
        
        // Update with new data, removing empty fields
        Object.keys(newData).forEach(key => {
          const value = newData[key];
          if (value === undefined || value === null || value === '') {
            // Check if this field is a land_price_ref type
            if (schema && schema.fields) {
              const fieldDef = schema.fields.find(f => f.name === key);
              if (fieldDef && fieldDef.type === 'land_price_ref') {
                deletedLandPriceRefs.push(key);
              }
            }
            // Remove empty fields from merged data
            delete mergedData[key];
          } else {
            // Update with new value
            mergedData[key] = value;
          }
        });
        
        // Delete corresponding price_land fields when land_price_ref is deleted
        // Pattern: xxx_yyy (land_price_ref) -> Gia1m2_yyy (price_land)
        deletedLandPriceRefs.forEach(landPriceRefKey => {
          // Extract the suffix after underscore (e.g., DDKV_ont_odt -> ont_odt)
          const underscoreIndex = landPriceRefKey.indexOf('_');
          if (underscoreIndex > 0) {
            const suffix = landPriceRefKey.substring(underscoreIndex + 1); // Get everything after first underscore
            const priceLandKey = `Gia1m2_${suffix}`;
            
            // Delete the corresponding price_land field
            if (mergedData[priceLandKey] !== undefined) {
              delete mergedData[priceLandKey];
              console.log('[ReuseDataEditor] Deleted corresponding price_land:', priceLandKey, 'for land_price_ref:', landPriceRefKey);
            }
          }
        });
        
        // Preserve computed/auto-generated fields that should not be deleted
        const preservedFields = [
          'land_type_size', 
          'land_type_detail', 
          'land_type', 
          'MDSD_dat_S', 
          'MDSD_dat_D', 
          'MDSD_dat_C_S', 
          'MDSD_dat_C_D'
        ];
        
        // Preserve HTSD fields (they match pattern HTSD_dat*)
        Object.keys(existingData).forEach(key => {
          if (key.startsWith('HTSD_dat')) {
            preservedFields.push(key);
          }
        });
        
        // Restore preserved fields from existing data
        preservedFields.forEach(field => {
          if (existingData[field] !== undefined) {
            mergedData[field] = existingData[field];
          }
        });

        // Update the specific group
        profileData[this.currentGroupKey] = mergedData;

        console.log('[ReuseDataEditor] Merged data:', mergedData);

        // Save to database
        const success = await window.profileManager?.saveToProfile?.(selectedProfileId.commune, selectedProfileId.profile, profileData);
        
        if (success) {
          showSuccess('Đã lưu thay đổi thành công!');
          
          // Refresh the reuse dropdown
          if (window.FormHelpers?.refreshAllReuseDropdowns) {
            window.FormHelpers.refreshAllReuseDropdowns();
          }
          
          // Refresh the form if needed
          if (window.mainAppInstance?.renderForm) {
            window.mainAppInstance.renderForm();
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
      
      // Basic validation - can be extended based on schema
      // For now, just check if there's at least some data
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

  // Initialize and expose globally
  if (typeof window !== 'undefined') {
    window.reuseDataEditor = new ReuseDataEditor();
  }
})();
