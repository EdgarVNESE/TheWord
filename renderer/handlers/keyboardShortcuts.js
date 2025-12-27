(function() {
  /**
   * Keyboard Shortcuts Handler
   * 
   * Shortcuts:
   * - Ctrl+P: Xuất Word
   * - Ctrl+S: Lưu dữ liệu (như xuất Word nhưng không tạo file)
   * - Ctrl+R: Reset/Clear form
   * - Ctrl+N: Tạo profile mới
   * - Ctrl+F: Chuyển profile
   */

  function setupKeyboardShortcuts() {
    document.addEventListener('keydown', handleKeyboardShortcut);
    console.log('[KeyboardShortcuts] Initialized');
  }

  function handleKeyboardShortcut(event) {
    // Bỏ qua nếu đang focus vào input/textarea/select (trừ Ctrl+S)
    const activeElement = document.activeElement;
    const isInputField = activeElement && (
      activeElement.tagName === 'INPUT' ||
      activeElement.tagName === 'TEXTAREA' ||
      activeElement.tagName === 'SELECT'
    );

    // Ctrl+P: Xuất Word
    if (event.ctrlKey && event.key === 'p') {
      event.preventDefault();
      handleExportWord();
      return;
    }

    // Ctrl+S: Lưu dữ liệu
    if (event.ctrlKey && event.key === 's') {
      event.preventDefault();
      handleSaveData();
      return;
    }

    // Các shortcuts khác chỉ hoạt động khi không focus vào input
    if (isInputField) {
      return;
    }

    // Ctrl+R: Reset form
    if (event.ctrlKey && event.key === 'r') {
      event.preventDefault();
      handleResetForm();
      return;
    }

    // Ctrl+N: Tạo profile mới
    if (event.ctrlKey && event.key === 'n') {
      event.preventDefault();
      handleCreateProfile();
      return;
    }

    // Ctrl+F: Chuyển profile
    if (event.ctrlKey && event.key === 'f') {
      event.preventDefault();
      handleSwitchProfile();
      return;
    }
  }

  /**
   * Ctrl+P: Xuất Word
   */
  function handleExportWord() {
    try {
      // Kiểm tra có chọn file chưa
      if (!window.mainAppInstance || !window.mainAppInstance.selectedFile) {
        showWarning('Vui lòng chọn file trước khi xuất Word');
        return;
      }

      // Gọi hàm export
      if (window.mainAppInstance && typeof window.mainAppInstance.handleExport === 'function') {
        console.log('[KeyboardShortcuts] Ctrl+P: Xuất Word');
        window.mainAppInstance.handleExport();
      } else {
        showError('Không thể xuất Word. Vui lòng thử lại.');
      }
    } catch (error) {
      console.error('[KeyboardShortcuts] Error in handleExportWord:', error);
      showError('Lỗi khi xuất Word');
    }
  }

  /**
   * Ctrl+S: Lưu dữ liệu (không xuất file, không validate)
   */
  function handleSaveData() {
    try {
      // Kiểm tra có chọn file chưa
      if (!window.mainAppInstance || !window.mainAppInstance.selectedFile) {
        showWarning('Vui lòng chọn file trước khi lưu dữ liệu');
        return;
      }

      // KHÔNG validate - cho phép lưu dữ liệu chưa đầy đủ

      // Thu thập dữ liệu
      const formData = window.mainAppInstance.collectFormData();

      // Danh sách fields bỏ qua khi kiểm tra (fields mặc định)
      const ignoredFields = ['Gender', 'GenderPG', 'Sex'];

      // Lọc chỉ lấy các fields có giá trị (không rỗng)
      const filteredData = {};
      Object.keys(formData).forEach(key => {
        const value = formData[key];
        // Chỉ lưu nếu có giá trị
        if (value !== null && value !== undefined && value !== '') {
          filteredData[key] = value;
        }
      });

      // Kiểm tra có dữ liệu thực sự không (bỏ qua ignored fields)
      const meaningfulFields = Object.keys(filteredData).filter(key => {
        // Lấy base field name (bỏ suffix số)
        const baseFieldName = key.replace(/\d+$/, '');
        return !ignoredFields.includes(baseFieldName);
      });

      if (meaningfulFields.length === 0) {
        showWarning('Không có dữ liệu để lưu');
        return;
      }

      // Lưu vào session storage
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
          console.log('[KeyboardShortcuts] Ctrl+S: Đã lưu dữ liệu (không validate)', {
            totalFields: Object.keys(formData).length,
            savedFields: Object.keys(filteredData).length,
            meaningfulFields: meaningfulFields.length
          });
          showSuccess(`Đã lưu ${meaningfulFields.length} trường dữ liệu`);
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

  /**
   * Ctrl+R: Reset/Clear form
   */
  function handleResetForm() {
    try {
      // Kiểm tra có form đang mở không
      if (!window.mainAppInstance || !window.mainAppInstance.selectedFile) {
        showWarning('Không có form nào để reset');
        return;
      }

      // Confirm trước khi reset
      showConfirm(
        'Bạn có chắc muốn xóa tất cả dữ liệu trong form?\n\nDữ liệu chưa lưu sẽ bị mất.',
        () => {
          // Reset form
          const formArea = document.getElementById('formArea');
          if (formArea) {
            // Clear tất cả inputs
            formArea.querySelectorAll('input, textarea, select').forEach(field => {
              if (field.type === 'checkbox' || field.type === 'radio') {
                field.checked = false;
              } else {
                field.value = '';
              }

              // Clear flatpickr nếu có
              if (field._flatpickr) {
                field._flatpickr.clear();
              }
            });

            // Clear address fields
            formArea.querySelectorAll('.address-group input').forEach(input => {
              input.value = '';
              if (input.getAttribute('data-level') !== 'province') {
                input.disabled = true;
              }
            });

            // Clear reused state
            if (window.stateManager) {
              window.stateManager.state.reusedGroups = new Set();
              window.stateManager.state.reusedGroupSources = new Map();
            }

            console.log('[KeyboardShortcuts] Ctrl+R: Đã reset form');
            showSuccess('Đã xóa tất cả dữ liệu trong form');
          }
        },
        () => {
          // Cancelled
          console.log('[KeyboardShortcuts] Ctrl+R: Cancelled');
        }
      );
    } catch (error) {
      console.error('[KeyboardShortcuts] Error in handleResetForm:', error);
      showError('Lỗi khi reset form');
    }
  }

  /**
   * Ctrl+N: Tạo profile mới
   */
  function handleCreateProfile() {
    try {
      // Mở Management Page → Profile Management
      if (window.managementPage) {
        console.log('[KeyboardShortcuts] Ctrl+N: Tạo profile mới');
        window.managementPage.openProfileManagement();
        
        // Sau khi modal mở, tự động click nút "Tạo hồ sơ mới"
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

  /**
   * Ctrl+F: Chuyển profile
   */
  function handleSwitchProfile() {
    try {
      // Mở Management Page → Profile Management
      if (window.managementPage) {
        console.log('[KeyboardShortcuts] Ctrl+F: Chuyển profile');
        window.managementPage.openProfileManagement();
      } else {
        showError('Không thể mở quản lý profile');
      }
    } catch (error) {
      console.error('[KeyboardShortcuts] Error in handleSwitchProfile:', error);
      showError('Lỗi khi chuyển profile');
    }
  }

  // Export functions
  if (typeof window !== 'undefined') {
    window.setupKeyboardShortcuts = setupKeyboardShortcuts;
  }
})();
