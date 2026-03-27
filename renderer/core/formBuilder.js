(function() {
  class FormBuilder {
    static buildField(config) {
      const {type = 'text', id, label, value = '', placeholder = '', required = false, options = [], fullWidth = false, className = 'person-form'} = config;
      const requiredMark = required ? ' *' : '';
      const widthClass = fullWidth ? ' full-width' : '';
      if (type === 'select') {
        const optionsHTML = options.map(opt => {
          const selected = opt.value === value ? 'selected' : '';
          return `<option value="${opt.value}" ${selected}>${opt.label}</option>`;
        }).join('');
        return `
          <div class="${className}-field${widthClass}">
            <label class="${className}-label">${label}${requiredMark}</label>
            <select id="${id}" class="${className}-select">
              ${optionsHTML}
            </select>
          </div>
        `;
      }
      // For date fields, use text input (flatpickr will be applied later)
      // For number fields (like CCCD), use text to allow formatted values (e.g., 051.085.017.813)
      const inputType = (type === 'date' || type === 'number') ? 'text' : type;
      return `
        <div class="${className}-field${widthClass}">
          <label class="${className}-label">${label}${requiredMark}</label>
          <input type="${inputType}" id="${id}" class="${className}-input" value="${value}" placeholder="${placeholder}">
        </div>
      `;
    }
    static buildPersonFormFields(mode = 'add', personData = {}) {
      const prefix = mode === 'edit' ? 'edit' : 'add';
      const data = personData || {};
      
      // Get fields from baseConfig
      if (!window.baseConfig || !window.baseConfig.fieldSchemas || !window.baseConfig.fieldSchemas.PersonalInfo) {
        console.error('baseConfig not loaded');
        return '';
      }
      
      const personalInfoFields = window.baseConfig.fieldSchemas.PersonalInfo.fields;
      
      // Only show specific fields for localStorage (same as before)
      const allowedFields = ['GT', 'Name', 'Date', 'CCCD', 'Noi_cap', 'Ngay_cap', 'Address'];
      
      // Build fields dynamically from baseConfig, but only for allowed fields
      const fields = personalInfoFields
        .filter(fieldDef => allowedFields.includes(fieldDef.name))
        .map(fieldDef => {
          const fieldId = `${prefix}${fieldDef.name}`;
          const fieldValue = data[fieldDef.name] || fieldDef.defaultValue || '';
          
          const field = {
            type: fieldDef.type,
            id: fieldId,
            label: fieldDef.label,
            value: fieldValue,
            placeholder: fieldDef.placeholder || `Nhập ${fieldDef.label.toLowerCase()}`,
            required: fieldDef.required || false
          };
          
          // Add options for select fields
          if (fieldDef.type === 'select' && fieldDef.options) {
            field.options = fieldDef.options.map(opt => ({
              value: opt,
              label: opt
            }));
          }
          
          // Mark full-width fields (like Address)
          if (fieldDef.name === 'Address') {
            field.fullWidth = true;
          }
          
          return field;
        });
      
      return fields.map(field => this.buildField(field)).join('');
    }
    static buildPersonForm(mode = 'add', personData = {}, personId = null) {
      const title = mode === 'edit' 
        ? `✏️ Sửa ${personId} - ${personData.Name || ''}` 
        : '➕ Thêm PERSON mới';
      return `
        <div class="person-form-container">
          <div class="person-form-title">${title}</div>
          <div id="personFormError" class="person-error-message" style="display: none;"></div>
          <div class="person-form-grid">
            ${this.buildPersonFormFields(mode, personData)}
          </div>
          <div class="person-form-actions">
            <button class="person-form-cancel">Hủy</button>
            <button class="person-form-save">💾 Lưu</button>
          </div>
        </div>
      `;
    }
    static collectPersonFormData(mode = 'add') {
      const prefix = mode === 'edit' ? 'edit' : 'add';
      const data = {};
      
      // Get fields from baseConfig
      if (!window.baseConfig || !window.baseConfig.fieldSchemas || !window.baseConfig.fieldSchemas.PersonalInfo) {
        console.error('baseConfig not loaded');
        return data;
      }
      
      const personalInfoFields = window.baseConfig.fieldSchemas.PersonalInfo.fields;
      
      // Only collect specific fields for localStorage
      const allowedFields = ['GT', 'Name', 'Date', 'CCCD', 'Noi_cap', 'Ngay_cap', 'Address'];
      
      // Collect data for each allowed field
      personalInfoFields
        .filter(fieldDef => allowedFields.includes(fieldDef.name))
        .forEach(fieldDef => {
          const fieldId = `${prefix}${fieldDef.name}`;
          const element = document.getElementById(fieldId);
          
          if (element) {
            data[fieldDef.name] = element.value.trim();
          }
        });
      
      return data;
    }
    static showFormError(message) {
      const errorDiv = document.getElementById('personFormError');
      if (errorDiv) {
        errorDiv.innerHTML = message;
        errorDiv.style.display = 'block';
      }
    }
    static hideFormError() {
      const errorDiv = document.getElementById('personFormError');
      if (errorDiv) {errorDiv.style.display = 'none';}
    }
    
    static setupDatePickers(mode = 'add') {
      const prefix = mode === 'edit' ? 'edit' : 'add';
      
      // Setup flatpickr for Date field (Ngày sinh)
      const dateInput = document.getElementById(`${prefix}Date`);
      if (dateInput && window.flatpickr) {
        window.flatpickr(dateInput, {
          dateFormat: 'd/m/Y',
          locale: 'vn',
          allowInput: true
        });
      }
      
      // Setup flatpickr for Ngay_cap field (Ngày cấp)
      const ngayCapInput = document.getElementById(`${prefix}Ngay_cap`);
      if (ngayCapInput && window.flatpickr) {
        window.flatpickr(ngayCapInput, {
          dateFormat: 'd/m/Y',
          locale: 'vn',
          allowInput: true
        });
      }
    }
  }

  if (typeof window !== 'undefined') {window.FormBuilder = FormBuilder;}
  if (typeof module !== 'undefined' && module.exports) {module.exports = { FormBuilder };}
})();