(function() {
  let isEditMode = false;
  let draggedElement = null;
  let originalOrder = null;
  let currentSchema = null;

  class FormReorderMode {
    constructor() {
      this.isActive = false;
      this.draggedItem = null;
      this.placeholder = null;
      this.originalConfig = null;
      this.setupKeyboardShortcut();
    }

    setupKeyboardShortcut() {
      document.addEventListener('keydown', (e) => {
        // Ctrl+E hoặc Cmd+E để toggle edit mode
        if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
          e.preventDefault();
          this.toggle();
        }
        // ESC để thoát edit mode
        if (e.key === 'Escape' && this.isActive) {
          this.cancel();
        }
      });
    }

    toggle() {
      if (this.isActive) {
        this.cancel();
      } else {
        this.activate();
      }
    }

    activate() {
      this.isActive = true;
      this.originalConfig = null; // Will be set when saving
      
      // Add edit mode class to body
      document.body.classList.add('form-reorder-mode');
      
      // Show edit mode toolbar
      this.showToolbar();
      
      // Make all form fields draggable
      this.makeFieldsDraggable();
      
      // Show notification
      this.showNotification('🎨 Chế độ chỉnh sửa: Kéo thả các ô để sắp xếp lại. Nhấn Ctrl+E hoặc ESC để thoát.', 'info');
    }

    deactivate() {
      this.isActive = false;
      document.body.classList.remove('form-reorder-mode');
      
      // Remove toolbar
      const toolbar = document.getElementById('form-reorder-toolbar');
      if (toolbar) toolbar.remove();
      
      // Remove drag handles and event listeners
      document.querySelectorAll('.drag-handle').forEach(el => el.remove());
      document.querySelectorAll('.form-field-draggable').forEach(el => {
        el.classList.remove('form-field-draggable');
        el.draggable = false;
      });
      
      // Remove placeholder if exists
      if (this.placeholder && this.placeholder.parentNode) {
        this.placeholder.remove();
      }
    }

    cancel() {
      this.deactivate();
      this.showNotification('❌ Đã hủy chế độ chỉnh sửa', 'warning');
    }

    showToolbar() {
      // Remove existing toolbar if any
      const existingToolbar = document.getElementById('form-reorder-toolbar');
      if (existingToolbar) existingToolbar.remove();

      const toolbar = document.createElement('div');
      toolbar.id = 'form-reorder-toolbar';
      toolbar.className = 'form-reorder-toolbar';
      toolbar.innerHTML = `
        <div class="toolbar-content">
          <span class="toolbar-title">🎨 Chế độ chỉnh sửa thứ tự</span>
          <div class="toolbar-actions">
            <button class="btn btn-success btn-sm" id="save-field-order">
              💾 Lưu thay đổi
            </button>
            <button class="btn btn-secondary btn-sm" id="cancel-field-order">
              ❌ Hủy
            </button>
          </div>
        </div>
      `;
      
      document.body.appendChild(toolbar);
      
      // Add event listeners
      document.getElementById('save-field-order').addEventListener('click', () => this.save());
      document.getElementById('cancel-field-order').addEventListener('click', () => this.cancel());
    }

    makeFieldsDraggable() {
      // Find all field wrappers in the active section
      let fieldWrappers = [];
      
      // Try 1: Find in active form-section
      const activeSection = document.querySelector('.form-section.active');
      if (activeSection) {
        fieldWrappers = Array.from(activeSection.querySelectorAll('.field-wrapper'));
      }
      
      // Try 2: If no active section, find all field-wrappers in form area
      if (fieldWrappers.length === 0) {
        const formArea = document.getElementById('formArea');
        if (formArea) {
          fieldWrappers = Array.from(formArea.querySelectorAll('.field-wrapper'));
        }
      }
      
      // Try 3: Last resort - find all field-wrappers in document
      if (fieldWrappers.length === 0) {
        fieldWrappers = Array.from(document.querySelectorAll('.field-wrapper'));
      }
      
      console.log(`[FormReorder] Found ${fieldWrappers.length} field-wrappers`);
      
      if (fieldWrappers.length === 0) {
        this.showNotification('⚠️ Không tìm thấy ô nào. Vui lòng chọn file trước.', 'warning');
        return;
      }
      
      let successCount = 0;
      
      fieldWrappers.forEach((wrapper, index) => {
        // Skip hidden fields
        if (wrapper.style.display === 'none') return;
        
        // Remove existing drag handle if any
        const existingHandle = wrapper.querySelector('.drag-handle');
        if (existingHandle) {
          existingHandle.remove();
        }
        
        // Add drag handle for the field
        const dragHandle = document.createElement('div');
        dragHandle.className = 'drag-handle';
        dragHandle.innerHTML = '⋮⋮';
        dragHandle.title = 'Kéo để di chuyển ô này';
        
        // Insert at the beginning of field-wrapper
        wrapper.insertBefore(dragHandle, wrapper.firstChild);
        
        // Make field draggable
        wrapper.classList.add('form-field-draggable');
        wrapper.draggable = true;
        wrapper.dataset.originalIndex = index;
        
        // Add drag event listeners
        wrapper.addEventListener('dragstart', (e) => this.handleDragStart(e));
        wrapper.addEventListener('dragend', (e) => this.handleDragEnd(e));
        wrapper.addEventListener('dragover', (e) => this.handleDragOver(e));
        wrapper.addEventListener('drop', (e) => this.handleDrop(e));
        wrapper.addEventListener('dragenter', (e) => this.handleDragEnter(e));
        wrapper.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        
        successCount++;
      });
      
      console.log(`[FormReorder] Made ${successCount} fields draggable`);
      
      if (successCount > 0) {
        this.showNotification(`✅ Đã kích hoạt ${successCount} ô để kéo thả`, 'success');
      }
    }

    handleDragStart(e) {
      this.draggedItem = e.currentTarget;
      this.draggedItem.classList.add('dragging');
      
      // Create placeholder
      this.placeholder = document.createElement('div');
      this.placeholder.className = 'drag-placeholder';
      this.placeholder.style.height = this.draggedItem.offsetHeight + 'px';
      
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/html', this.draggedItem.innerHTML);
    }

    handleDragEnd(e) {
      if (this.draggedItem) {
        this.draggedItem.classList.remove('dragging');
      }
      
      // Remove placeholder
      if (this.placeholder && this.placeholder.parentNode) {
        this.placeholder.remove();
      }
      
      // Remove all drag-over classes
      document.querySelectorAll('.drag-over').forEach(el => {
        el.classList.remove('drag-over');
      });
      
      this.draggedItem = null;
    }

    handleDragOver(e) {
      if (e.preventDefault) {
        e.preventDefault();
      }
      e.dataTransfer.dropEffect = 'move';
      return false;
    }

    handleDragEnter(e) {
      e.preventDefault();
      const target = e.currentTarget;
      if (target === this.draggedItem || !target.classList.contains('form-field-draggable')) return;
      
      target.classList.add('drag-over');
      
      // Get mouse position relative to target
      const rect = target.getBoundingClientRect();
      const mouseY = e.clientY;
      const targetMiddle = rect.top + rect.height / 2;
      
      // Insert placeholder based on mouse position
      if (mouseY < targetMiddle) {
        // Mouse is in top half - insert before
        target.parentNode.insertBefore(this.placeholder, target);
      } else {
        // Mouse is in bottom half - insert after
        target.parentNode.insertBefore(this.placeholder, target.nextSibling);
      }
    }

    handleDragLeave(e) {
      e.currentTarget.classList.remove('drag-over');
    }

    handleDrop(e) {
      e.preventDefault();
      e.stopPropagation();
      
      const target = e.currentTarget;
      if (this.draggedItem === target || !target.classList.contains('form-field-draggable')) return false;
      
      // Get mouse position relative to target
      const rect = target.getBoundingClientRect();
      const mouseY = e.clientY;
      const targetMiddle = rect.top + rect.height / 2;
      
      // Insert dragged item based on mouse position
      if (mouseY < targetMiddle) {
        // Mouse is in top half - insert before
        target.parentNode.insertBefore(this.draggedItem, target);
      } else {
        // Mouse is in bottom half - insert after
        target.parentNode.insertBefore(this.draggedItem, target.nextSibling);
      }
      
      return false;
    }

    async save() {
      try {
        // Get current active schema from taskbar or form-section
        let schemaName = null;
        
        // Try 1: Find from active taskbar button
        const activeTaskbarBtn = document.querySelector('.taskbar-btn.active');
        if (activeTaskbarBtn) {
          const sectionId = activeTaskbarBtn.getAttribute('data-section');
          // Map section ID to schema name
          const sectionToSchema = {
            'BCN': 'PersonalInfo',
            'BNCN': 'PersonalInfo',
            'LAND': 'LandInfo',
            'CSPL': 'LandInfo',
            'CTI': 'ContractInfo',
            'PAGE': 'PageInfo',
            'ASSET': 'AssetInfo'
          };
          schemaName = sectionToSchema[sectionId];
        }
        
        // Try 2: Find from active form-section
        if (!schemaName) {
          const activeSection = document.querySelector('.form-section.active');
          if (activeSection) {
            const sectionId = activeSection.id.replace('section-', '');
            const sectionToSchema = {
              'BCN': 'PersonalInfo',
              'BNCN': 'PersonalInfo',
              'LAND': 'LandInfo',
              'CSPL': 'LandInfo',
              'CTI': 'ContractInfo',
              'PAGE': 'PageInfo',
              'ASSET': 'AssetInfo'
            };
            schemaName = sectionToSchema[sectionId];
          }
        }
        
        if (!schemaName) {
          this.showNotification('❌ Không xác định được schema. Vui lòng chọn một section trước.', 'error');
          return;
        }
        
        console.log(`[FormReorder] Saving order for schema: ${schemaName}`);
        
        // Get new order from DOM - only from active section
        const activeSection = document.querySelector('.form-section.active') || document.querySelector('.form-section');
        if (!activeSection) {
          this.showNotification('❌ Không tìm thấy section active', 'error');
          return;
        }
        
        const fieldWrappers = activeSection.querySelectorAll('.form-field-draggable');
        const newOrder = [];
        
        fieldWrappers.forEach((wrapper, index) => {
          // Try to get field name from data-field-name attribute
          let fieldName = wrapper.getAttribute('data-field-name');
          
          // If not found, try to get from input/select/textarea inside
          if (!fieldName) {
            const input = wrapper.querySelector('input[data-ph], select[data-ph], textarea[data-ph]');
            if (input) {
              fieldName = input.getAttribute('data-ph');
            }
          }
          
          if (fieldName) {
            // Extract base field name (remove suffix numbers)
            const baseFieldName = fieldName.replace(/\d+$/, '');
            
            // Avoid duplicates
            if (!newOrder.find(item => item.name === baseFieldName)) {
              newOrder.push({
                name: baseFieldName,
                order: newOrder.length + 1
              });
            }
          }
        });
        
        console.log(`[FormReorder] New order:`, newOrder);
        
        if (newOrder.length === 0) {
          this.showNotification('❌ Không tìm thấy field nào để sắp xếp', 'error');
          return;
        }
        
        // Read current config
        const config = await window.ipcRenderer.invoke('read-base-config');
        
        // Update order in config
        const schema = config.fieldSchemas[schemaName];
        if (!schema || !schema.fields) {
          this.showNotification(`❌ Không tìm thấy schema ${schemaName} trong config`, 'error');
          return;
        }
        
        // Create a map of new orders
        const orderMap = new Map();
        newOrder.forEach(item => {
          orderMap.set(item.name, item.order);
        });
        
        // Update order for each field
        schema.fields.forEach(field => {
          if (orderMap.has(field.name)) {
            field.order = orderMap.get(field.name);
          }
        });
        
        // Sort fields by new order
        schema.fields.sort((a, b) => a.order - b.order);
        
        // Save config
        await window.ipcRenderer.invoke('save-base-config', config);
        
        this.showNotification('✅ Đã lưu thứ tự mới thành công!', 'success');
        
        // Deactivate edit mode
        this.deactivate();
        
        // Reload form to apply changes
        setTimeout(() => {
          if (window.location.reload) {
            window.location.reload();
          }
        }, 1000);
        
      } catch (error) {
        console.error('Error saving field order:', error);
        this.showNotification('❌ Lỗi khi lưu: ' + error.message, 'error');
      }
    }

    showNotification(message, type = 'info') {
      // Remove existing notification
      const existing = document.querySelector('.reorder-notification');
      if (existing) existing.remove();
      
      const notification = document.createElement('div');
      notification.className = `reorder-notification reorder-notification-${type}`;
      notification.textContent = message;
      
      document.body.appendChild(notification);
      
      // Auto remove after 5 seconds
      setTimeout(() => {
        notification.classList.add('fade-out');
        setTimeout(() => notification.remove(), 300);
      }, 5000);
    }
  }

  // Initialize and expose globally
  if (typeof window !== 'undefined') {
    window.formReorderMode = new FormReorderMode();
  }

})();
