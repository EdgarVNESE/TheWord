/**
 * Form Helper Functions
 * Các hàm tiện ích để xử lý form
 */

/**
 * Xử lý field GT (Giới tính) → tạo Sex và gt
 * @param {Object} data - Data object để ghi kết quả
 * @param {string} key - Key của field GT
 * @param {string} value - Giá trị GT (Ông/Bà)
 * @param {string} suffix - Suffix của field (nếu có)
 */
function processGTField(data, key, value, suffix = '') {
  if (!value) return;
  
  const sexPh = suffix ? `Sex${suffix}` : 'Sex';
  const gtPh = suffix ? `gt${suffix}` : 'gt';
  
  const normalizedValue = value.toLowerCase().trim();
  if (normalizedValue === 'ông') {
    data[sexPh] = 'Nam';
    data[gtPh] = 'ông';
  } else if (normalizedValue === 'bà') {
    data[sexPh] = 'Nữ';
    data[gtPh] = 'bà';
  }
}

/**
 * Attach click handler vào element (xóa handler cũ nếu có)
 * @param {HTMLElement} element - Element cần attach handler
 * @param {Function} handler - Handler function
 */
function attachClickHandler(element, handler) {
  if (!element) return;
  
  const oldHandler = element._clickHandler;
  if (oldHandler) {
    element.removeEventListener('click', oldHandler);
  }
  element._clickHandler = handler;
  element.addEventListener('click', handler);
}

/**
 * Hiển thị confirm dialog và trả về Promise
 * @param {string} message - Message hiển thị trong dialog
 * @returns {Promise<boolean>} True nếu user confirm, false nếu cancel
 */
async function confirmAction(message) {
  return new Promise((resolve) => {
    if (typeof showConfirm === 'function') {
      showConfirm(
        message,
        () => resolve(true),
        () => resolve(false)
      );
    } else {
      // Fallback to native confirm
      resolve(confirm(message));
    }
  });
}

/**
 * Các loại field cần skip khi clear form
 */
const SKIP_FIELD_TYPES = new Set([
  'htsd_custom',
  'land_type_detail',
  'land_type_size',
  'land_type',
  'land_price_ref',
  'price_land'
]);

/**
 * Kiểm tra xem field type có cần skip không
 * @param {string} fieldType - Type của field
 * @returns {boolean} True nếu cần skip
 */
function shouldSkipField(fieldType) {
  return SKIP_FIELD_TYPES.has(fieldType);
}

/**
 * Clear giá trị của một field
 * @param {HTMLElement} field - Field element cần clear
 */
function clearFieldValue(field) {
  if (!field) return;
  
  const fieldType = field.getAttribute('data-type');
  
  // Skip special field types
  if (shouldSkipField(fieldType)) return;
  
  // Handle different field types
  if (fieldType === 'multi-date') {
    field.value = '[]';
    const chipsContainer = document.getElementById(`${field.id}_chips`);
    if (chipsContainer) {
      chipsContainer.innerHTML = '';
    }
    return;
  }
  
  if (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA') {
    field.value = '';
    if (field._flatpickr) {
      field._flatpickr.clear();
    }
  } else if (field.tagName === 'SELECT') {
    field.selectedIndex = 0;
  }
}

/**
 * Clear tất cả fields trong một subgroup
 * @param {string} subgroupId - ID của subgroup
 */
function clearSubgroupFields(subgroupId) {
  const subgroupContainer = document.querySelector(`.form-subgroup[data-subgroup-id="${subgroupId}"]`);
  if (!subgroupContainer) return;
  
  const fields = subgroupContainer.querySelectorAll('[data-ph]');
  fields.forEach(field => clearFieldValue(field));
  
  // Clear address groups
  const addressGroups = subgroupContainer.querySelectorAll('.address-group');
  addressGroups.forEach(group => {
    const inputs = group.querySelectorAll('input');
    inputs.forEach(input => {
      input.value = '';
      input.disabled = input.getAttribute('data-level') !== 'province';
      if (input._addressSetup) {
        input._addressSetup.selectedProvince = null;
        input._addressSetup.selectedWard = null;
      }
    });
  });
  
  // Clear person buttons
  const personButtons = subgroupContainer.querySelectorAll('.person-buttons');
  personButtons.forEach(buttonContainer => {
    const buttons = buttonContainer.querySelectorAll('.person-btn');
    buttons.forEach(btn => btn.classList.remove('active'));
  });
}

/**
 * Attach handler cho nhiều elements cùng lúc
 * @param {NodeList|Array} elements - Danh sách elements
 * @param {Function} handlerFactory - Function tạo handler cho mỗi element
 */
function attachHandlers(elements, handlerFactory) {
  elements.forEach(element => {
    const handler = handlerFactory(element);
    attachClickHandler(element, handler);
  });
}

/**
 * Lấy giá trị của field (xử lý các loại field khác nhau)
 * @param {HTMLElement} field - Field element
 * @returns {string} Giá trị của field
 */
function getFieldValue(field) {
  if (!field) return '';
  
  if (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA') {
    return (field.value || '').trim();
  } else if (field.tagName === 'SELECT') {
    return field.value || '';
  }
  
  return '';
}

/**
 * Set giá trị cho field (xử lý các loại field khác nhau)
 * @param {HTMLElement} field - Field element
 * @param {string} value - Giá trị cần set
 */
function setFieldValue(field, value) {
  if (!field) return;
  
  if (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA' || field.tagName === 'SELECT') {
    field.value = value;
    
    // Trigger events
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    
    // Handle flatpickr
    if (field._flatpickr && value) {
      const dateMatch = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (dateMatch) {
        const [, day, month, year] = dateMatch;
        const date = new Date(year, parseInt(month) - 1, day);
        field._flatpickr.setDate(date, false);
      }
    }
  }
}

// Export functions
if (typeof window !== 'undefined') {
  window.FormHelpers = {
    processGTField,
    attachClickHandler,
    confirmAction,
    shouldSkipField,
    clearFieldValue,
    clearSubgroupFields,
    attachHandlers,
    getFieldValue,
    setFieldValue,
    SKIP_FIELD_TYPES
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    processGTField,
    attachClickHandler,
    confirmAction,
    shouldSkipField,
    clearFieldValue,
    clearSubgroupFields,
    attachHandlers,
    getFieldValue,
    setFieldValue,
    SKIP_FIELD_TYPES
  };
}
