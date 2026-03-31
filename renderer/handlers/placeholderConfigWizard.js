(function() {
  const BaseModal = window.BaseModal;
  if (!BaseModal) {return;}

  class PlaceholderConfigWizard extends BaseModal {
    constructor() {
      super({
        modalId: 'placeholderConfigWizardModal',
        modalClass: 'placeholder-config-wizard-modal',
        title: '🔍 Cấu hình Placeholder'
      });
      
      this.newPlaceholders = [];
      this.existingConfig = null;
      this.placeholderConfigs = new Map();
      this.resolveCallback = null;
      this.rejectCallback = null;
    }

    async open(newPlaceholders, existingConfig) {
      this.newPlaceholders = newPlaceholders || [];
      this.existingConfig = existingConfig;
      this.placeholderConfigs.clear();
      await this._loadBaseConfig();
    
      this.newPlaceholders.forEach(ph => {
        const existing = existingConfig && existingConfig[ph] ? existingConfig[ph] : {};
        this.placeholderConfigs.set(ph, {
          label: existing.label || '',
          placeholder: existing.placeholder || '',
          type: existing.type || '',
          schema: existing.schema || '',
          required: existing.required || false,
          useDotPlaceholder: existing.useDotPlaceholder || false,
          order: existing.order || null,
          options: existing.options || []
        });
      });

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
      return `
        <div class="placeholder-config-wizard-content">
          <div class="placeholder-config-info-wrapper">
            <p class="placeholder-config-info">
              ℹ️ Phát hiện <strong>${this.newPlaceholders.length}</strong> placeholder mới. Vui lòng cấu hình thông tin.
            </p>
          </div>

          <div class="placeholder-config-list" id="placeholderConfigList">
            ${this._renderPlaceholderList()}
          </div>

          <div class="placeholder-config-actions">
            <button id="cancelBtn" class="placeholder-config-btn placeholder-config-btn-cancel">❌ Hủy</button>
            <button id="saveBtn" class="placeholder-config-btn placeholder-config-btn-save">✅ Lưu</button>
          </div>
        </div>
      `;
    }

    _renderPlaceholderList() {
      return this.newPlaceholders.map((placeholder, index) => {
        const config = this.placeholderConfigs.get(placeholder);
        return `
          <div class="placeholder-config-item" data-placeholder="${placeholder}">
            <div class="placeholder-config-item-header">
              <span class="placeholder-badge">{{${placeholder}}}</span>
              <span class="placeholder-index">#${index + 1}</span>
            </div>
            <div class="placeholder-config-item-body">
              <div class="placeholder-config-field">
                <label>Tên hiển thị:</label>
                <input 
                  type="text" 
                  class="placeholder-config-input" 
                  data-placeholder="${placeholder}"
                  data-field="label"
                  value="${config.label}"
                  placeholder="VD: Họ và tên, CCCD..."
                />
              </div>

              <div class="placeholder-config-field">
                <label>Kiểu dữ liệu:</label>
                <select 
                  class="placeholder-config-select" 
                  data-placeholder="${placeholder}"
                  data-field="type"
                >
                  <option value="">-- Chọn --</option>
                  ${this._getDataTypeOptions()}
                </select>
              </div>

              <div class="placeholder-config-field">
                <label>Nhóm:</label>
                <select 
                  class="placeholder-config-select" 
                  data-placeholder="${placeholder}"
                  data-field="schema"
                >
                  <option value="">--Chọn--</option>
                  ${this._getSchemaOptions()}
                </select>
              </div>

              <div class="placeholder-config-field">
                <label>Placeholder:</label>
                <input 
                  type="text" 
                  class="placeholder-config-input" 
                  data-placeholder="${placeholder}"
                  data-field="placeholder"
                  value="${config.placeholder || ''}"
                  placeholder="VD: Nhập họ và tên,..."
                />
              </div>

              <div class="placeholder-config-field select-options-field full-width" style="display: ${(config.type === 'select' || config.type === 'select-or-textarea') ? 'block' : 'none'};">
                <label>Các lựa chọn (mỗi dòng một lựa chọn):</label>
                <textarea 
                  class="placeholder-config-textarea" 
                  data-placeholder="${placeholder}"
                  data-field="options"
                  placeholder="VD:&#10;Lựa chọn 1&#10;Lựa chọn 2&#10;Lựa chọn 3"
                  rows="4"
                >${config.options ? config.options.join('\n') : ''}</textarea>
                <small style="color: #666; font-size: 11px;">Nhập mỗi lựa chọn trên một dòng riêng</small>
              </div>
              
              <div class="placeholder-config-field placeholder-config-checkboxes-row">
                <div class="placeholder-config-checkbox-field">
                  <label class="placeholder-config-checkbox-label">
                    <input 
                      type="checkbox" 
                      class="placeholder-config-checkbox" 
                      data-placeholder="${placeholder}"
                      data-field="required"
                      ${config.required ? 'checked' : ''}
                    />
                    <span>Bắt buộc</span>
                  </label>
                </div>

                <div class="placeholder-config-checkbox-field">
                  <label class="placeholder-config-checkbox-label">
                    <input 
                      type="checkbox" 
                      class="placeholder-config-checkbox" 
                      data-placeholder="${placeholder}"
                      data-field="useDotPlaceholder"
                      ${config.useDotPlaceholder ? 'checked' : ''}
                    />
                    <span>Dấu chấm khi trống</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    _getDataTypeOptions() {
      const dataTypes = [
        { value: 'text', label: 'Văn bản' },
        { value: 'number', label: 'Số' },
        { value: 'date', label: 'Ngày tháng' },
        { value: 'datetime', label: 'Ngày giờ' },
        { value: 'textarea', label: 'Văn bản dài' },
        { value: 'select', label: 'Danh sách lựa chọn' },
        { value: 'select-or-textarea', label: 'Danh sách lựa chọn(có nhập tay)' },
        { value: 'address-select', label: 'Địa chỉ' },
        { value: 'currency', label: 'Tiền tệ' },
        { value: 'compass', label: 'Diện tích (m²)' },
        { value: 'land_price_ref', label: 'Địa chỉ từ bảng giá đất' },
        { value: 'land_type', label: 'Loại đất' },
        { value: 'land_type_size', label: 'Loại đất có diện tích' },
        { value: 'land_type_detail', label: 'Loại đất chi tiết' }
      ];
      
      return dataTypes.map(dt => `<option value="${dt.value}">${dt.label}</option>`).join('');
    }

    _getSchemaOptions() {
      const schemas = [
        { value: 'PersonalInfo', label: 'Thông tin cá nhân' },
        { value: 'LandInfo', label: 'Thông tin đất đai' },
        { value: 'AssetInfo', label: 'TTTS gắn liền với đất'},
        { value: 'PageInfo', label: 'Thông tin trang' }
      ];
      
      return schemas.map(s => `<option value="${s.value}">${s.label}</option>`).join('');
    }

    _getAutoOrder(type, schema) {
      if (!type || !schema) {
        return 999;
      }

      try {
        if (!window._baseConfigCache) {
          return 999;
        }
        
        const baseConfig = window._baseConfigCache;
        if (!baseConfig || !baseConfig.fieldSchemas) {
          return 999;
        }

        const schemaFields = baseConfig.fieldSchemas[schema];
        if (!schemaFields || !schemaFields.fields) {
          return 999;
        }

        let maxOrder = 0;
        schemaFields.fields.forEach(field => {
          if (field.type === type && field.order) {
            if (type === 'textarea' && field.order < 20) {
              maxOrder = Math.max(maxOrder, field.order);
            } else if (type !== 'textarea') {
              maxOrder = Math.max(maxOrder, field.order);
            }
          }
        });

        return maxOrder > 0 ? maxOrder : 1;
      } catch (error) {
        console.error('Error calculating auto order:', error);
        return 999;
      }
    }

    async _loadBaseConfig() {
      try {
        if (!window.ipcRenderer) {
          console.error('IPC renderer not available');
          return null;
        }
        const baseConfig = await window.ipcRenderer.invoke('read-base-config');
        window._baseConfigCache = baseConfig;
        return baseConfig;
      } catch (error) {
        console.error('Error loading baseConfig:', error);
        return null;
      }
    }

    async onInit() {this.renderForm();}

    setupCustomEventListeners() {
      const saveBtn = this.querySelector('#saveBtn');
      if (saveBtn) {
        this.addEventListener(saveBtn, 'click', () => this.handleSave());
      }

      const cancelBtn = this.querySelector('#cancelBtn');
      if (cancelBtn) {
        this.addEventListener(cancelBtn, 'click', () => this.handleCancel());
      }

      const configList = this.querySelector('#placeholderConfigList');
      if (configList) {
        this.addDelegatedListener(configList, '.placeholder-config-input', 'input', function() {
          const placeholder = this.getAttribute('data-placeholder');
          const field = this.getAttribute('data-field');
          const value = this.value;
          window.placeholderConfigWizard.updatePlaceholderConfig(placeholder, field, value);
        });

        this.addDelegatedListener(configList, '.placeholder-config-textarea', 'input', function() {
          const placeholder = this.getAttribute('data-placeholder');
          const field = this.getAttribute('data-field');
          const value = this.value;
          
          if (field === 'options') {
            const optionsArray = value.split('\n').filter(option => option.trim() !== '');
            window.placeholderConfigWizard.updatePlaceholderConfig(placeholder, field, optionsArray);
          } else {
            window.placeholderConfigWizard.updatePlaceholderConfig(placeholder, field, value);
          }
        });

        this.addDelegatedListener(configList, '.placeholder-config-select', 'change', function() {
          const placeholder = this.getAttribute('data-placeholder');
          const field = this.getAttribute('data-field');
          const value = this.value;
          window.placeholderConfigWizard.updatePlaceholderConfig(placeholder, field, value);
          
          if (field === 'type') {
            const optionsField = configList.querySelector(
              `.select-options-field[data-placeholder="${placeholder}"], .placeholder-config-item[data-placeholder="${placeholder}"] .select-options-field`
            );
            if (optionsField) {
              optionsField.style.display = (value === 'select' || value === 'select-or-textarea') ? 'block' : 'none';
            }
          }
        });

        this.addDelegatedListener(configList, '.placeholder-config-checkbox', 'change', function() {
          const placeholder = this.getAttribute('data-placeholder');
          const field = this.getAttribute('data-field');
          const value = this.checked;
          
          if (value && (field === 'required' || field === 'useDotPlaceholder')) {
            const otherField = field === 'required' ? 'useDotPlaceholder' : 'required';
            const otherCheckbox = configList.querySelector(
              `.placeholder-config-checkbox[data-placeholder="${placeholder}"][data-field="${otherField}"]`
            );
            if (otherCheckbox && otherCheckbox.checked) {
              otherCheckbox.checked = false;
              window.placeholderConfigWizard.updatePlaceholderConfig(placeholder, otherField, false);
            }
          }
          
          window.placeholderConfigWizard.updatePlaceholderConfig(placeholder, field, value);
        });
      }
    }

    renderForm() {
      const container = this.querySelector('#placeholderConfigList');
      if (container) {
        container.innerHTML = this._renderPlaceholderList();
        this._setSelectValues();
      }
    }

    _setSelectValues() {
      this.newPlaceholders.forEach(placeholder => {
        const config = this.placeholderConfigs.get(placeholder);
        
        const typeSelect = this.querySelector(`.placeholder-config-select[data-placeholder="${placeholder}"][data-field="type"]`);
        if (typeSelect && config.type) {
          typeSelect.value = config.type;
        }
        
        const schemaSelect = this.querySelector(`.placeholder-config-select[data-placeholder="${placeholder}"][data-field="schema"]`);
        if (schemaSelect && config.schema) {
          schemaSelect.value = config.schema;
        }
        
        const optionsField = this.querySelector(`.placeholder-config-item[data-placeholder="${placeholder}"] .select-options-field`);
        if (optionsField) {
          optionsField.style.display = (config.type === 'select' || config.type === 'select-or-textarea') ? 'block' : 'none';
        }
      });
    }

    updatePlaceholderConfig(placeholder, field, value) {
      const config = this.placeholderConfigs.get(placeholder);
      if (config) {
        config[field] = value;
        if ((field === 'type' || field === 'schema')) {
          if (config.type && config.schema) {
            const newOrder = this._getAutoOrder(config.type, config.schema);
            config.order = newOrder;
          }
        }
      }
    }

    validateForm() {
      const errors = [];
      
      for (const [placeholder, config] of this.placeholderConfigs.entries()) {
        if (!config.label || config.label.trim() === '') {
          errors.push(`Placeholder "{{${placeholder}}}" chưa có label`);
        }
        
        if (!config.type) {
          errors.push(`Placeholder "{{${placeholder}}}" chưa chọn type`);
        }
        
        if ((config.type === 'select' || config.type === 'select-or-textarea') && (!config.options || config.options.length === 0)) {
          errors.push(`Placeholder "{{${placeholder}}}" cần có ít nhất một lựa chọn`);
        }
        
        if (!config.schema) {
          errors.push(`Placeholder "{{${placeholder}}}" chưa chọn schema`);
        }
      }
      
      return {
        valid: errors.length === 0,
        errors
      };
    }

    async handleSave() {
      try {
        const validation = this.validateForm();
        
        if (!validation.valid) {
          this._showErrorMessage('❌ Lỗi xác thực', validation.errors);
          return;
        }

        const result = {};
        for (const [placeholder, config] of this.placeholderConfigs.entries()) {
          if (config.order === null && config.type && config.schema) {
            config.order = this._getAutoOrder(config.type, config.schema);
          }
          if (config.order === null) {
            config.order = 999;
          }
          
          result[placeholder] = config;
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

    onCleanup() {
      this.newPlaceholders = [];
      this.existingConfig = null;
      this.placeholderConfigs.clear();
      
      if (this.resolveCallback) {
        this.resolveCallback(null);
        this.resolveCallback = null;
      }
      this.rejectCallback = null;
    }

    _showErrorMessage(title, errors) {
      const errorList = Array.isArray(errors) ? errors : [errors];
      const message = `${title}\n\n${errorList.map((err, i) => `${i + 1}. ${err}`).join('\n')}`;
      showError(message);
    }
  }

  if (typeof window !== 'undefined') {
    window.PlaceholderConfigWizard = PlaceholderConfigWizard;
    window.placeholderConfigWizard = new PlaceholderConfigWizard();
  }
})();
