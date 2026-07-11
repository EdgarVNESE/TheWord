(function() {
  const KEYBOARD_SHORTCUTS_STATE_KEY = '__keyboardShortcutsState';

  function getKeyboardShortcutsState() {
    if (!window[KEYBOARD_SHORTCUTS_STATE_KEY]) {
      window[KEYBOARD_SHORTCUTS_STATE_KEY] = { cleanup: null,};
    }
    return window[KEYBOARD_SHORTCUTS_STATE_KEY];
  }

  function createDisposerBag() {
    const disposers = [];
    return {
      add(disposer) {
        if (typeof disposer === 'function') disposers.push(disposer);
        return disposer;
      },
      dispose() {
        while (disposers.length) {
          const disposer = disposers.pop();
          try {
            disposer();
          } catch (error) {
            console.error('keyboardShortcuts cleanup error:', error);
          }
        }
      }
    };
  }

  function registerListener(target, type, handler, options, bag) {
    if (!target || !target.addEventListener) return;
    target.addEventListener(type, handler, options);
    bag.add(() => {
      try {
        target.removeEventListener(type, handler, options);
      } catch (error) {
        console.error('keyboardShortcuts removeEventListener error:', error);
      }
    });
  }

  function registerTimeout(handler, delay, bag) {
    const id = setTimeout(handler, delay);
    bag.add(() => clearTimeout(id));
    return id;
  }

  function setupKeyboardShortcuts() {
    const state = getKeyboardShortcutsState();
    if (typeof state.cleanup === 'function') state.cleanup();
    const bag = createDisposerBag();
    const onKeyDown = handleKeyboardShortcut;
    registerListener(document, 'keydown', onKeyDown, false, bag);
    state.cleanup = () => { bag.dispose();};
    return state.cleanup;
  }

  function cleanupKeyboardShortcuts() {
    const state = getKeyboardShortcutsState();
    if (typeof state.cleanup === 'function') state.cleanup();
    state.cleanup = null;
  }

  function handleKeyboardShortcut(event) {
    const activeElement = document.activeElement;
    const isInputField = activeElement && ( activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA' || activeElement.tagName === 'SELECT');
    const key = event.key.toLowerCase();
    if (event.altKey && key === '2' && isInputField && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')) {
      event.preventDefault();
      const start = activeElement.selectionStart;
      const end = activeElement.selectionEnd;
      const value = activeElement.value;
      activeElement.value = value.substring(0, start) + 'm²' + value.substring(end);
      activeElement.selectionStart = activeElement.selectionEnd = start + 2;
      activeElement.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    if (event.ctrlKey && key === 'p') {
      event.preventDefault();
      handleExportWord();
      return;
    }

    if (event.ctrlKey && key === 's') {
      if (activeElement && activeElement.tagName === 'TEXTAREA' && 
          activeElement.classList.contains('editable-select-textarea')) {
        return;
      }
      
      event.preventDefault();
      handleSaveData();
      return;
    }

    if (isInputField) {return;}

    if (event.ctrlKey && key === 'a') {
      event.preventDefault();
      handleResetForm();
      return;
    }

    if (event.ctrlKey && key === 'n') {
      event.preventDefault();
      handleCreateProfile();
      return;
    }

    if (event.ctrlKey && key === 'f') {
      event.preventDefault();
      handleSwitchProfile();
      return;
    }
  }

  function handleExportWord() {
    try {
      if (!window.mainAppInstance || !window.mainAppInstance.selectedFile) {
        showWarning('Vui lòng chọn file trước khi xuất Word');
        return;
      }
      if (window.mainAppInstance && typeof window.mainAppInstance.handleExport === 'function') {
        window.mainAppInstance.handleExport();
      } else {
        showError('Không thể xuất Word. Vui lòng thử lại.');
      }
    } catch (error) {
      showError('Lỗi khi xuất Word');
    }
  }

  async function handleSaveData() {
    try {
      if (!window.mainAppInstance || !window.mainAppInstance.selectedFile) {
        showWarning('Vui lòng chọn file trước khi lưu dữ liệu');
        return;
      }
      const formData = window.mainAppInstance.collectFormData();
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
            const ngay = formData.Ngay_Xnhan ? formData.Ngay_Xnhan.trim() : '';
            if (!diaChi && !ngay) {return;}
          }
          filteredData[key] = value;
        });
      });

      if (Object.keys(filteredData).length === 0) {
        showWarning('Vui lòng nhập ít nhất một trường dữ liệu trước khi lưu');
        return;
      }
      
      const hasRealData = Object.keys(filteredData).some(key => {
        const match = key.match(/^([A-Za-z_]+?)(\d*)$/);
        const fieldName = match ? match[1] : key;
        return !genderFields.includes(fieldName);
      });
      
      if (!hasRealData) {
        showWarning('Vui lòng nhập ít nhất một trường dữ liệu trước khi lưu');
        return;
      }

      if (window.sessionStorageManager && window.sessionStorageManager.saveFormData) {
        const renderParams = window.stateManager?.getRenderParams?.();
        const config = renderParams?.config;
        const reusedGroups = window.stateManager?.getReusedGroups?.();
        const reusedGroupSources = window.stateManager?.getReusedGroupSources?.();
        const saved = await window.sessionStorageManager.saveFormData(window.mainAppInstance.selectedFile, filteredData, reusedGroups, reusedGroupSources, config);
        if (saved) {
          showSuccess(`Đã lưu dữ liệu`);
        } else {
          showError('Không thể lưu dữ liệu');
        }
      } else {
        showError('Không thể lưu dữ liệu. Vui lòng thử lại.');
      }
    } catch (error) {
      showError('Lỗi khi lưu dữ liệu');
    }
  }

  function handleResetForm() {
    try {
      if (!window.mainAppInstance || !window.mainAppInstance.selectedFile) {
        showWarning('Không có form nào để reset');
        return;
      }

      showConfirm(
        'Bạn có chắc muốn xóa tất cả dữ liệu trong form?\n\nDữ liệu chưa lưu sẽ bị mất.',
        () => {
          const formArea = document.getElementById('formArea');
          if (formArea) {
            formArea.querySelectorAll('input, textarea, select').forEach(field => {
              if (field.type === 'checkbox' || field.type === 'radio') {
                field.checked = false;
              } else {
                field.value = '';
              }
              if (field._flatpickr) {field._flatpickr.clear();}
            });

            formArea.querySelectorAll('.address-group input').forEach(input => {
              input.value = '';
              if (input.getAttribute('data-level') !== 'province') {input.disabled = true;}
            });
            if (window.stateManager) {
              window.stateManager.state.reusedGroups = new Set();
              window.stateManager.state.reusedGroupSources = new Map();
            }
            showSuccess('Đã xóa tất cả dữ liệu trong form');
          }
        },
        () => {}
      );
    } catch (error) {
      showError('Lỗi khi reset form');
    }
  }

  function handleCreateProfile() {
    try {
      if (window.managementPage) {
        window.managementPage.openProfileManagement();
        registerTimeout(() => {
          const createBtn = document.getElementById('createProfileBtn');
          if (createBtn) {createBtn.click();}
        }, 300, createDisposerBag());
      } else {
        showError('Không thể mở quản lý profile');
      }
    } catch (error) {
      showError('Lỗi khi tạo profile mới');
    }
  }

  function handleSwitchProfile() {
    try {
      if (window.managementPage) {
        window.managementPage.openProfileManagement();
      } else {
        showError('Không thể mở quản lý profile');
      }
    } catch (error) {
      showError('Lỗi khi chuyển profile');
    }
  }

  if (typeof window !== 'undefined') {
    window.setupKeyboardShortcuts = setupKeyboardShortcuts;
    window.cleanupKeyboardShortcuts = cleanupKeyboardShortcuts;
  }
})();