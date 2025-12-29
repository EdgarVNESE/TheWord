(function() {
  function setupKeyboardShortcuts() {
    document.addEventListener('keydown', handleKeyboardShortcut);
  }

  function handleKeyboardShortcut(event) {
    const activeElement = document.activeElement;
    const isInputField = activeElement && (
      activeElement.tagName === 'INPUT' ||
      activeElement.tagName === 'TEXTAREA' ||
      activeElement.tagName === 'SELECT'
    );

    if (event.ctrlKey && event.key === 'p') {
      event.preventDefault();
      handleExportWord();
      return;
    }

    if (event.ctrlKey && event.key === 's') {
      event.preventDefault();
      handleSaveData();
      return;
    }

    if (isInputField) {
      return;
    }

    if (event.ctrlKey && event.key === 'r') {
      event.preventDefault();
      handleResetForm();
      return;
    }

    if (event.ctrlKey && event.key === 'n') {
      event.preventDefault();
      handleCreateProfile();
      return;
    }

    if (event.ctrlKey && event.key === 'f') {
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
      console.error('[KeyboardShortcuts] Error in handleExportWord:', error);
      showError('Lỗi khi xuất Word');
    }
  }

  function handleSaveData() {
    try {
      if (!window.mainAppInstance || !window.mainAppInstance.selectedFile) {
        showWarning('Vui lòng chọn file trước khi lưu dữ liệu');
        return;
      }

      const formData = window.mainAppInstance.collectFormData();

      // Fields that might have default values
      const genderFields = ['Gender', 'GenderPG', 'Sex'];
      
      // Default values for gender fields
      const defaultValues = {
        'Gender': ['Ông', 'Bà'],
        'GenderPG': ['ông', 'bà'],
        'Sex': ['Nam', 'Nữ']
      };

      // First pass: Filter out empty values
      const nonEmptyData = {};
      Object.keys(formData).forEach(key => {
        const value = formData[key];
        if (value !== null && value !== undefined && value !== '') {
          nonEmptyData[key] = value;
        }
      });

      // Check if there are any non-gender fields
      const hasNonGenderFields = Object.keys(nonEmptyData).some(key => {
        const baseFieldName = key.replace(/\d+$/, '');
        return !genderFields.includes(baseFieldName);
      });

      // Second pass: Filter based on whether we have non-gender fields
      const filteredData = {};
      Object.keys(nonEmptyData).forEach(key => {
        const value = nonEmptyData[key];
        const baseFieldName = key.replace(/\d+$/, '');
        
        // If this is a gender field with default value
        if (genderFields.includes(baseFieldName) && 
            defaultValues[baseFieldName] && 
            defaultValues[baseFieldName].includes(value)) {
          
          // Only skip if there are NO other fields
          if (!hasNonGenderFields) {
            return; // Skip this field
          }
        }
        
        filteredData[key] = value;
      });

      // Check if there's any meaningful data
      if (Object.keys(filteredData).length === 0) {
        showWarning('Không có dữ liệu để lưu');
        return;
      }

      if (window.sessionStorageManager && window.sessionStorageManager.saveFormData) {
        const renderParams = window.stateManager?.getRenderParams?.();
        const config = renderParams?.config;
        const reusedGroups = window.stateManager?.getReusedGroups?.();
        const reusedGroupSources = window.stateManager?.getReusedGroupSources?.();
        
        const saved = window.sessionStorageManager.saveFormData(
          window.mainAppInstance.selectedFile,
          filteredData,
          reusedGroups,
          reusedGroupSources,
          config
        );

        if (saved) {
          showSuccess(`Đã lưu ${Object.keys(filteredData).length} trường dữ liệu`);
        } else {
          showError('Không thể lưu dữ liệu');
        }
      } else {
        showError('Không thể lưu dữ liệu. Vui lòng thử lại.');
      }
    } catch (error) {
      console.error('[KeyboardShortcuts] Error in handleSaveData:', error);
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

              if (field._flatpickr) {
                field._flatpickr.clear();
              }
            });

            formArea.querySelectorAll('.address-group input').forEach(input => {
              input.value = '';
              if (input.getAttribute('data-level') !== 'province') {
                input.disabled = true;
              }
            });

            if (window.stateManager) {
              window.stateManager.state.reusedGroups = new Set();
              window.stateManager.state.reusedGroupSources = new Map();
            }

            showSuccess('Đã xóa tất cả dữ liệu trong form');
          }
        },
        () => {

        }
      );
    } catch (error) {
      console.error('[KeyboardShortcuts] Error in handleResetForm:', error);
      showError('Lỗi khi reset form');
    }
  }


  function handleCreateProfile() {
    try {

      if (window.managementPage) {
        window.managementPage.openProfileManagement();
        
        setTimeout(() => {
          const createBtn = document.getElementById('createProfileBtn');
          if (createBtn) {
            createBtn.click();
          }
        }, 300);
      } else {
        showError('Không thể mở quản lý profile');
      }
    } catch (error) {
      console.error('[KeyboardShortcuts] Error in handleCreateProfile:', error);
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
      console.error('[KeyboardShortcuts] Error in handleSwitchProfile:', error);
      showError('Lỗi khi chuyển profile');
    }
  }

  if (typeof window !== 'undefined') {
    window.setupKeyboardShortcuts = setupKeyboardShortcuts;
  }
})();
