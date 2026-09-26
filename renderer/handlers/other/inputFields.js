function renderGenericInputField(ph, fieldDef, group, subgroup) {
  const inputId = `input-${ph}-${Date.now()}-${Math.random()}`;
  idToPhGeneric[inputId] = ph;
  let inputHtml = "";
  const label = fieldDef.label || ph;
  const type = fieldDef.type || "text";
  const safeId = inputId.replace(/[^a-zA-Z0-9-_]/g, '_');
  const placeholder = fieldDef.placeholder || '';
  const isHidden = fieldDef.hidden === true || fieldDef.hidden === "true";
  const isOldField = ph.match(/^(Noi_tt_c|Dchi_dat_c)(\d*)$/);
  const shouldHideByDefault = isOldField ? true : false;
  const isRequired = fieldDef.required === true;
  const requiredClass = isRequired ? ' class="required"' : '';
  const hiddenStyle = (isHidden || shouldHideByDefault) ? 'style="display: none !important;"' : '';
  const hiddenClass = (isHidden || shouldHideByDefault) ? ' hidden-field' : '';
  const isFullWidth = type === 'textarea' || type === 'ht_field';
  const fullWidthClass = isFullWidth ? ' full-width' : '';
  const wrapperStart = `<div class="field-wrapper${fullWidthClass}${hiddenClass}" data-field-name="${ph}" ${hiddenStyle}>`;
  const wrapperEnd = `</div>`;

  if (type === "select") {
    const options = fieldDef.options || [];
    const defaultValue = fieldDef.defaultValue || '';
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <div class="custom-select-wrapper" style="position: relative;">
        <input type="text" id="${safeId}" data-ph="${ph}" class="input-field custom-select-input" placeholder="-- Chọn --" readonly
          autocomplete="off" data-options='${JSON.stringify(options)}' data-default="${defaultValue}" value="${defaultValue}"/>
        <span class="custom-select-arrow">▼</span>
        <div class="custom-select-dropdown" style="display: none;"></div>
      </div>
      ${wrapperEnd}
    `;
  } else if (type === "date") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="text" id="${safeId}" data-ph="${ph}" class="date-picker input-field" placeholder="dd/mm/yyyy" spellcheck="false" />
      ${wrapperEnd}
    `;
  } else if (type === "date_vn_legal") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="text" id="${safeId}" data-ph="${ph}" data-type="date_vn_legal" class="date-picker input-field" placeholder="dd/mm/yyyy" spellcheck="false" />
      ${wrapperEnd}
    `;
  } else if (type === "multi-date") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="hidden" id="${safeId}" data-ph="${ph}" data-type="multi-date" />
      <div class="multi-date-container" id="${safeId}_container">
        <div class="multi-date-chips" id="${safeId}_chips"></div>
        <div class="multi-date-input-wrapper">
          <input type="text" id="${safeId}_input" class="date-picker input-field" placeholder="Chọn ngày để thêm..." spellcheck="false" />
          <button type="button" class="multi-date-add-btn" id="${safeId}_addBtn" title="Thêm ngày">+</button>
        </div>
      </div>
      ${wrapperEnd}
    `;
  } else if (type === "datetime") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="text" id="${safeId}" data-ph="${ph}" class="datetime-picker input-field" placeholder="00:00 - dd/mm/yyyy" spellcheck="false" />
      ${wrapperEnd}
    `;
  } else if (type === "address-select") {
    const hasOldField = ph.match(/^(Noi_tt_m|Dchi_dat_m)(\d*)$/);
    const oldFieldName = hasOldField ? ph.replace(/_m(\d*)$/, '_c$1') : null;
    const toggleBtnHtml = hasOldField && oldFieldName ? `
      <button type="button" class="toggle-old-field-btn" data-old-field="${oldFieldName}" data-new-field="${ph}" title="Hiện trường cũ" style="padding: 4px 8px; font-size: 12px; background: #9E9E9E; color: white; border: none; border-radius: 4px; cursor: pointer; margin-right: 4px;">
        ➕
      </button>
    ` : '';
    
    inputHtml = `
      ${wrapperStart}
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <label for="${safeId}"${requiredClass}><b>${label}</b></label>
        <div style="display: flex; gap: 4px;">
          ${toggleBtnHtml}
          <button type="button" class="copy-address-btn" data-address-group="${safeId}_address_group" title="Copy địa chỉ" style="padding: 4px 8px; font-size: 12px; background: #4CAF50; color: white; border: none; border-radius: 4px; cursor: pointer; display: flex; align-items: center; gap: 4px;">📋</button>
        </div>
      </div>
      <div class="address-group" id="${safeId}_address_group" data-ph="${ph}">
        <div class="address-field-wrapper">
          <div class="editable-select-wrapper">
            <input type="text" id="${safeId}_province" data-main="${safeId}" data-level="province" class="editable-select-input input-field" placeholder="Chọn tỉnh/thành..." autocomplete="off" spellcheck="false"/>
            <span class="editable-select-arrow">▼</span>
          </div>
          <div id="${safeId}_province_dropdown" class="address-dropdown"></div>
        </div>
        <div class="address-field-wrapper">
          <div class="editable-select-wrapper">
            <input type="text" id="${safeId}_ward" data-main="${safeId}" data-level="ward" class="editable-select-input input-field" placeholder="Chọn xã/phường..." autocomplete="off" disabled spellcheck="false"/>
            <span class="editable-select-arrow">▼</span>
          </div>
          <div id="${safeId}_ward_dropdown" class="address-dropdown"></div>
        </div>
        <div class="address-field-wrapper">
          <div class="editable-select-wrapper">
            <input type="text" id="${safeId}_village" data-main="${safeId}" data-level="village" class="editable-select-input input-field" placeholder="Chọn hoặc nhập thôn/xóm..." autocomplete="off" disabled spellcheck="false"/>
            <span class="editable-select-arrow">▼</span>
          </div>
          <div id="${safeId}_village_dropdown" class="address-dropdown"></div>
        </div>
      </div>
      ${wrapperEnd}
    `;
  }  else if (type === "number") {
    const maxLength = fieldDef.maxLength || '';
    const isCCCD = fieldDef.name === 'CCCD';
    const isCMND = fieldDef.name === 'CMND';
    const inputClass = isCCCD ? 'input-field cccd-input number-only' : isCMND ? 'input-field cmnd-input number-only' : 'input-field number-only';
    const inputMaxLength = (isCCCD || isCMND) ? '12' : maxLength;
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="text" id="${safeId}" data-ph="${ph}" class="${inputClass}" placeholder="${placeholder}" ${inputMaxLength ? `maxlength="${inputMaxLength}"` : ''} spellcheck="false" inputmode="decimal" />
      ${wrapperEnd}
    `;
  } else if (type === "compass") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="text" id="${safeId}" data-ph="${ph}" data-type="compass" class="input-field compass-input" placeholder="${placeholder}" spellcheck="false" />
      ${wrapperEnd}
    `;
  } else if (type === "currency") {
    const readonlyAttr = fieldDef.readonly ? ' readonly' : '';
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="text" id="${safeId}" data-ph="${ph}" data-type="currency" class="input-field currency-input" placeholder="${placeholder}" spellcheck="false"${readonlyAttr} />
      ${wrapperEnd}
    `;
  } else if (type === "land_type") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <div style="position: relative;">
        <input type="text" id="${safeId}" data-ph="${ph}" data-type="land_type" class="input-field land-type-input" placeholder="${placeholder}" spellcheck="false">
        <div id="${safeId}_dropdown" class="land-type-dropdown"></div>
      </div>
      ${wrapperEnd}
    `;
  } else if (type === "land_type_size") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="hidden" id="${safeId}" data-ph="${ph}" data-type="land_type_size" class="tag-input" />
      <div class="land-type-size-container" id="${safeId}_container" data-ph="${ph}" data-type="land_type_size">
        <div class="tags-wrapper" id="${safeId}_tags"></div>
        <div class="tag-input-wrapper show" id="${safeId}_input_wrapper">
          <input type="text" id="${safeId}_type" class="tag-input" placeholder="Chọn loại đất..." autocomplete="off">
          <div id="${safeId}_dropdown" class="land-type-dropdown"></div>
        </div>
        <div class="tag-input-wrapper" id="${safeId}_area_wrapper" style="display: none;">
          <input type="text" id="${safeId}_area" class="tag-input" placeholder="Diện tích (m²)..." autocomplete="off">
        </div>
        <button type="button" class="tag-add-btn" id="${safeId}_addBtn" title="Thêm" style="display: none;">
          <span>+</span>
        </button>
      </div>
      ${wrapperEnd}
    `;
  } else if (type === "ht_field") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="hidden" id="${safeId}" data-ph="${ph}" data-type="ht_field" class="tag-input" />
      <div class="land-type-size-container" id="${safeId}_container" data-ph="${ph}" data-type="ht_field">
        <div class="tags-wrapper" id="${safeId}_tags"></div>
        <div class="tag-input-wrapper show" id="${safeId}_input_wrapper">
          <input type="text" id="${safeId}_type" class="tag-input" placeholder="Chọn loại đất..." autocomplete="off">
          <div id="${safeId}_dropdown" class="land-type-dropdown"></div>
        </div>
        <div class="tag-input-wrapper" id="${safeId}_private_wrapper" style="display: none;">
          <input type="text" id="${safeId}_private" class="tag-input" placeholder="Diện tích riêng (m²)..." autocomplete="off">
        </div>
        <div class="tag-input-wrapper" id="${safeId}_share_wrapper" style="display: none;">
          <input type="text" id="${safeId}_share" class="tag-input" placeholder="Diện tích chung (m²)..." autocomplete="off">
        </div>
        <div class="tag-input-wrapper" id="${safeId}_thsd_wrapper" style="display: none;">
          <input type="text" id="${safeId}_thsd" class="tag-input" placeholder="Thời hạn..." autocomplete="off">
        </div>
        <div class="tag-input-wrapper" id="${safeId}_ng_wrapper" style="display: none;">
          <input type="text" id="${safeId}_ng" class="tag-input" placeholder="Nguồn gốc..." autocomplete="off">
        </div>
        <button type="button" class="tag-add-btn" id="${safeId}_addBtn" title="Thêm" style="display: none;">
          <span>+</span>
        </button>
      </div>
      ${wrapperEnd}
    `;
  } else if (type === "options") {
    const options = fieldDef.options || [];
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <select id="${safeId}" data-ph="${ph}" class="input-field dynamic-options-field">
        <option value="">-- Chọn --</option>
        ${options.map((opt) => `<option value="${opt}">${opt}</option>`).join("")}
      </select>
      ${wrapperEnd}
    `;
  } else if (type === "area-input") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <div class="area-input-container" id="${safeId}_container">
        <input type="text" id="${safeId}" data-ph="${ph}" data-type="area-input" class="input-field area-input-field" placeholder="${placeholder}" autocomplete="off" spellcheck="false"/>
        <div class="area-suggestions-dropdown" id="${safeId}_suggestions" style="display: none;"></div>
      </div>
      ${wrapperEnd}
    `;
  } else if (type === "land_type_detail") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="hidden" id="${safeId}" data-ph="${ph}" data-type="land_type_detail" class="tag-input" />
      <div class="land-type-size-container" id="${safeId}_container" data-ph="${ph}" data-type="land_type_detail">
        <div class="tags-wrapper" id="${safeId}_tags"></div>
        <div class="tag-input-wrapper show" id="${safeId}_input_wrapper">
          <input type="text" id="${safeId}_type" class="tag-input" placeholder="Chọn loại đất..." autocomplete="off">
          <div id="${safeId}_dropdown" class="land-type-dropdown"></div>
        </div>
        <div class="tag-input-wrapper" id="${safeId}_location_wrapper" style="display: none;">
          <input type="text" id="${safeId}_location" class="tag-input" placeholder="Vị trí (vd: 1 hoặc 1, 2, 3)" autocomplete="off">
        </div>
        <div class="tag-input-wrapper" id="${safeId}_area_wrapper" style="display: none;">
          <input type="text" id="${safeId}_area" class="tag-input" placeholder="Diện tích (m²)..." autocomplete="off">
        </div>
        <button type="button" class="tag-add-btn" id="${safeId}_addBtn" title="Thêm" style="display: none;">
          <span>+</span>
        </button>
      </div>
      ${wrapperEnd}
    `;
  } else if (type === "textarea") {
    const rows = fieldDef.rows || 2;
    const isThsdField = ph === 'THSD_dat' || ph === 'THSD_datC' || ph === 'THSD_datM' || ph === 'THSD_ont' || /^THSD_dat[A-Z]?\d*$/.test(ph);
    
    const labelHtml = `<label for="${safeId}"${requiredClass}><b>${label}</b></label>`;
    const textareaHtml = `<textarea id="${safeId}" data-ph="${ph}" rows="${rows}" class="input-field" placeholder="${placeholder}" spellcheck="false"></textarea>`;
    const buttonHtml = isThsdField 
      ? `<button type="button" class="thsd-toggle-btn" onclick="window.toggleThsdFormat('${ph}')" title="Chuyển đổi giữa đầy đủ và viết tắt">⇄</button>`
      : '';
    
    if (isThsdField) {
      inputHtml = `
        ${wrapperStart}
        <div class="textarea-header-with-toggle">
          ${labelHtml}
          ${buttonHtml}
        </div>
        ${textareaHtml}
        ${wrapperEnd}
      `;
    } else {
      inputHtml = `
        ${wrapperStart}
        ${labelHtml}
        ${textareaHtml}
        ${wrapperEnd}
      `;
    }
  } else if (type === "tel") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="tel" id="${safeId}" data-ph="${ph}" class="input-field phone-input" placeholder="${placeholder}" maxlength="10" />
      ${wrapperEnd}
    `;
  } else if (type === "email") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="email" id="${safeId}" data-ph="${ph}" class="input-field" placeholder="${placeholder}" />
      ${wrapperEnd}
    `;
  } else if (type === "text-or-dots") {
    const dotPlaceholder = fieldDef.dotPlaceholder || ".................";
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="text" id="${safeId}" data-ph="${ph}" data-dot-placeholder="${dotPlaceholder}" class="input-field text-or-dots-input" placeholder="${placeholder}" spellcheck="false" />
      ${wrapperEnd}
    `;
  } else if (type === "htsd_custom") {
    const options = fieldDef.options || [];
    inputHtml = `
      <div class="field-wrapper" data-field-name="${ph}" data-field-type="htsd_custom">
        <label for="${safeId}"${requiredClass}><b>${label}</b></label>
        <input type="hidden" id="${safeId}" data-ph="${ph}" data-type="htsd_custom" />
        <div class="htsd-controls">
          <button type="button" class="htsd-toggle-btn htsd-toggle-loai1">Loại 1</button>
          <button type="button" class="htsd-toggle-btn htsd-toggle-loai2">Loại 2</button>
        </div>
        <div class="htsd-loai1-content hidden">
          <div class="editable-select-wrapper" style="position: relative;">
            <textarea class="htsd-select input-field editable-select-input" 
              data-field-name="${ph}" data-type="select-or-textarea" rows="2" 
              placeholder="Chọn hoặc nhập..." spellcheck="false" autocomplete="off"
              data-options='${JSON.stringify(options)}' style="resize: vertical; min-height: 60px;"></textarea>
            <div class="htsd-select-dropdown editable-select-dropdown" style="display: none;"></div>
          </div>
        </div>
        <div class="htsd-loai2-content hidden">
          <input type="text" data-htsd-type="common" class="htsd-area-input input-field number-only" placeholder="Chung (m²)" inputmode="decimal" />
          <input type="text" data-htsd-type="private" class="htsd-area-input input-field number-only" placeholder="Riêng (m²)" inputmode="decimal" />
        </div>
      </div>
    `;
  } else if (type === "land_price_ref") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="hidden" id="${safeId}" data-ph="${ph}" data-type="land_price_ref" />
      <div id="${safeId}_display" class="land-price-ref-chips-container" 
        style="min-height: 40px; padding: 8px; border: 2px solid var(--border-primary); border-radius: 6px; background: var(--bg-secondary); cursor: pointer; display: flex; flex-wrap: wrap; gap: 6px; align-items: center;"
        title="Click để chọn từ bảng giá đất">
        <span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click để chọn từ bảng giá đất...</span>
      </div>
      ${wrapperEnd}
    `;
  } else if (type === "land_price_ref") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="hidden" id="${safeId}" data-ph="${ph}" data-type="land_price_ref" />
      <div id="${safeId}_display" class="land-price-ref-chips-container" 
        style="min-height: 40px; padding: 8px; border: 2px solid var(--border-primary); border-radius: 6px; background: var(--bg-secondary); cursor: pointer; display: flex; flex-wrap: wrap; gap: 6px; align-items: center;"
        title="Click để chọn từ bảng giá đất">
        <span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click để chọn từ bảng giá đất...</span>
      </div>
      ${wrapperEnd}
    `;
  } else if (type === "price_land") {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="hidden" id="${safeId}" data-ph="${ph}" data-type="price_land" />
      <div id="${safeId}_display" class="price-land-display-container" 
        style="min-height: 40px; padding: 8px; border: 2px solid var(--border-primary); border-radius: 6px; background: var(--bg-secondary); cursor: pointer; display: flex; flex-wrap: wrap; gap: 6px; align-items: center;"
        title="Giá trị tự động từ bảng giá đất">
        <span class="price-land-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Chưa có giá</span>
      </div>
      ${wrapperEnd}
    `;
  } else if (type === "select-or-textarea") {
    const options = fieldDef.options || [];
    const rows = 2;
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <div class="editable-select-wrapper" style="position: relative;">
        <textarea id="${safeId}" data-ph="${ph}" data-type="select-or-textarea" rows="${rows}" 
          class="input-field editable-select-input" placeholder="${placeholder || 'Chọn hoặc nhập...'}" 
          spellcheck="false" autocomplete="off" data-options='${JSON.stringify(options)}' style="resize: vertical; min-height: 40px;"></textarea>
        <div class="editable-select-dropdown" style="display: none;"></div>
      </div>
      ${wrapperEnd}
    `;
  } else {
    inputHtml = `
      ${wrapperStart}
      <label for="${safeId}"${requiredClass}><b>${label}</b></label>
      <input type="text" id="${safeId}" data-ph="${ph}" class="input-field" placeholder="${placeholder}" spellcheck="false" />
      ${wrapperEnd}
    `;
  }
  return { inputHtml, inputId };
}

function renderDropdownOptions(dropdown, options, filterText) {
  const filtered = options.filter(opt => opt.toLowerCase().includes(filterText.toLowerCase()));
  if (filtered.length === 0) {
    dropdown.innerHTML = '<div class="dropdown-empty">Không có kết quả</div>';
    return;
  }
  dropdown.innerHTML = filtered.map(opt => `<div class="dropdown-option" data-value="${opt}">${opt}</div>`).join('');
  dropdown.querySelectorAll('.dropdown-option').forEach(optEl => {
    optEl.addEventListener('click', () => {
      const input = window.stateManager.getElement(dropdown.id.replace('dropdown-', ''));
      if (input) {
        input.value = optEl.getAttribute('data-value');
        window.OtherHelpers.EventHelpers.dispatchChange(input);
        dropdown.style.display = 'none';
      }
    });
  });
}

window.InputFields = {renderGenericInputField, renderDropdownOptions};