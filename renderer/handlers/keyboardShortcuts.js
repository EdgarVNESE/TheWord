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
      
      const genderFields = ['Gender', 'GenderPG', 'Sex'];
      const defaultValues = {
        'Gender': ['Ông', 'Bà'],
        'GenderPG': ['ông', 'bà'],
        'Sex': ['Nam', 'Nữ']
      };

      // Group fields by suffix to check each group independently
      const groupedData = {};
      Object.keys(formData).forEach(key => {
        const value = formData[key];
        if (value === null || value === undefined || value === '') {
          return; // Skip empty
        }
        
        // Extract suffix (e.g., "Gender1" -> "1", "QSH" -> "")
        const match = key.match(/^([A-Za-z_]+?)(\d*)$/);
        const fieldName = match ? match[1] : key;
        const suffix = match ? match[2] : '';
        
        if (!groupedData[suffix]) {
          groupedData[suffix] = {};
        }
        groupedData[suffix][key] = { value, fieldName };
      });

      // Filter each group independently
      const filteredData = {};
      Object.keys(groupedData).forEach(suffix => {
        const groupFields = groupedData[suffix];
        
        // Check if this group has any non-gender fields
        const hasNonGenderInGroup = Object.values(groupFields).some(field => {
          return !genderFields.includes(field.fieldName);
        });
        
        // Add fields from this group
        Object.keys(groupFields).forEach(key => {
          const { value, fieldName } = groupFields[key];
          
          // If this is a gender field with default value
          if (genderFields.includes(fieldName) && 
              defaultValues[fieldName] && 
              defaultValues[fieldName].includes(value)) {
            
            // Only skip if this GROUP has no other fields
            if (!hasNonGenderInGroup) {
              return; // Skip this field
            }
          }
          
          filteredData[key] = value;
        });
      });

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
