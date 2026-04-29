(function() {
  class FormReorderMode {
    constructor() {
      this.isActive = false;
      this.setupKeyboardShortcut();
    }

    setupKeyboardShortcut() {
      document.addEventListener('keydown', (e) => {
        // Ctrl+E để toggle edit mode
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
      const schemaInfo = this.getCurrentSchema();
      if (!schemaInfo) {
        window.showError('Vui lòng chọn một section trước (PersonalInfo, LandInfo, v.v.)');
        return;
      }
      
      // Show reorder modal
      this.showReorderModal(schemaInfo);
    }

    getCurrentSchema() {
      // Try to find active section
      const activeTaskbarBtn = document.querySelector('.taskbar-btn.active');
      if (activeTaskbarBtn) {
        const sectionId = activeTaskbarBtn.getAttribute('data-section');
        const sectionToSchema = {
          'BCN': 'PersonalInfo',
          'BNCN': 'PersonalInfo',
          'LAND': 'LandInfo',
          'CSPL': 'LandInfo',
          'CTI': 'ContractInfo',
          'PAGE': 'PageInfo',
          'ASSET': 'AssetInfo'
        };
        const schemaName = sectionToSchema[sectionId];
        if (schemaName) {
          return { schemaName, sectionId };
        }
      }
      
      return null;
    }

    async showReorderModal(schemaInfo) {
      try {
        // Read current config
        const config = await window.ipcRenderer.invoke('read-base-config');
        const schema = config.fieldSchemas[schemaInfo.schemaName];
        
        if (!schema || !schema.fields) {
          window.showError('Không tìm thấy schema trong config');
          return;
        }
        
        // Get fields sorted by current order
        const fields = [...schema.fields].sort((a, b) => (a.order || 999) - (b.order || 999));
        
        // Create modal
        const modal = document.createElement('div');
        modal.className = 'reorder-modal-overlay';
        modal.innerHTML = `
          <div class="reorder-modal">
            <div class="reorder-modal-header">
              <h3>🎨 Sắp xếp thứ tự: ${schema.label || schemaInfo.schemaName}</h3>
              <button class="reorder-close-btn">✕</button>
            </div>
            <div class="reorder-modal-body">
              <div class="reorder-instructions">
                💡 <strong>Hướng dẫn:</strong> <strong>Kéo thả</strong> ô để di chuyển nhanh (có thể dùng con lăn chuột khi kéo), hoặc dùng nút ▲▼. Có <strong>${fields.length} trường</strong>.
              </div>
              <div class="reorder-grid" id="reorder-list">
                ${fields.map((field, index) => `
                  <div class="reorder-field" data-field-name="${field.name}" draggable="true">
                    <div class="reorder-field-header">
                      <span class="reorder-field-number">${index + 1}</span>
                      <div class="reorder-field-controls">
                        <button class="reorder-btn-mini reorder-up" data-index="${index}" ${index === 0 ? 'disabled' : ''} title="Di chuyển lên">▲</button>
                        <button class="reorder-btn-mini reorder-down" data-index="${index}" ${index === fields.length - 1 ? 'disabled' : ''} title="Di chuyển xuống">▼</button>
                      </div>
                    </div>
                    <div class="reorder-field-label">${field.label || field.name}</div>
                    <div class="reorder-field-name">${field.name}</div>
                    <div class="reorder-drag-handle" title="Kéo để di chuyển">⋮⋮</div>
                  </div>
                `).join('')}
              </div>
            </div>
            <div class="reorder-modal-footer">
              <button class="reorder-btn-cancel">❌ Hủy</button>
              <button class="reorder-btn-save">💾 Lưu thay đổi</button>
            </div>
          </div>
        `;
        
        document.body.appendChild(modal);
        
        // Add event listeners
        modal.querySelector('.reorder-close-btn').addEventListener('click', () => this.cancel());
        modal.querySelector('.reorder-btn-cancel').addEventListener('click', () => this.cancel());
        modal.querySelector('.reorder-btn-save').addEventListener('click', () => this.save(schemaInfo.schemaName));
        
        // Add up/down button listeners
        modal.querySelectorAll('.reorder-up').forEach(btn => {
          btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.getAttribute('data-index'));
            this.moveItem(index, index - 1);
          });
        });
        
        modal.querySelectorAll('.reorder-down').forEach(btn => {
          btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.getAttribute('data-index'));
            this.moveItem(index, index + 1);
          });
        });
        
        // Close on overlay click
        modal.addEventListener('click', (e) => {
          if (e.target === modal) {
            this.cancel();
          }
        });
        
        // Setup drag and drop
        this.setupDragAndDrop();
        
      } catch (error) {
        console.error('Error showing reorder modal:', error);
        window.showError('Lỗi: ' + error.message);
      }
    }
    
    setupDragAndDrop() {
      const list = document.getElementById('reorder-list');
      const modalBody = document.querySelector('.reorder-modal-body');
      let draggedItem = null;
      let autoScrollInterval = null;
      
      list.addEventListener('dragstart', (e) => {
        if (e.target.classList.contains('reorder-field')) {
          draggedItem = e.target;
          e.target.classList.add('dragging');
          e.dataTransfer.effectAllowed = 'move';
        }
      });
      
      list.addEventListener('dragend', (e) => {
        if (e.target.classList.contains('reorder-field')) {
          e.target.classList.remove('dragging');
          draggedItem = null;
          
          // Stop auto-scroll
          if (autoScrollInterval) {
            clearInterval(autoScrollInterval);
            autoScrollInterval = null;
          }
        }
      });
      
      list.addEventListener('dragover', (e) => {
        e.preventDefault();
        
        // Auto-scroll when dragging near edges
        const scrollThreshold = 100; // pixels from edge
        const scrollSpeed = 10; // pixels per interval
        const rect = modalBody.getBoundingClientRect();
        const mouseY = e.clientY - rect.top;
        
        // Clear existing interval
        if (autoScrollInterval) {
          clearInterval(autoScrollInterval);
          autoScrollInterval = null;
        }
        
        // Scroll up
        if (mouseY < scrollThreshold && modalBody.scrollTop > 0) {
          autoScrollInterval = setInterval(() => {
            modalBody.scrollTop -= scrollSpeed;
          }, 20);
        }
        // Scroll down
        else if (mouseY > rect.height - scrollThreshold && 
                 modalBody.scrollTop < modalBody.scrollHeight - modalBody.clientHeight) {
          autoScrollInterval = setInterval(() => {
            modalBody.scrollTop += scrollSpeed;
          }, 20);
        }
        
        // Move item
        const afterElement = this.getDragAfterElement(list, e.clientY);
        if (afterElement == null) {
          list.appendChild(draggedItem);
        } else {
          list.insertBefore(draggedItem, afterElement);
        }
        this.updateItemNumbers();
      });
      
      // Also handle mouse wheel while dragging
      modalBody.addEventListener('wheel', (e) => {
        if (draggedItem) {
          // Allow scrolling while dragging
          e.stopPropagation();
        }
      }, { passive: true });
    }
    
    getDragAfterElement(container, y) {
      const draggableElements = [...container.querySelectorAll('.reorder-field:not(.dragging)')];
      
      return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        
        if (offset < 0 && offset > closest.offset) {
          return { offset: offset, element: child };
        } else {
          return closest;
        }
      }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    moveItem(fromIndex, toIndex) {
      const list = document.getElementById('reorder-list');
      const items = Array.from(list.querySelectorAll('.reorder-field'));
      
      if (fromIndex < 0 || fromIndex >= items.length || toIndex < 0 || toIndex >= items.length) {
        return;
      }
      
      const fromItem = items[fromIndex];
      const toItem = items[toIndex];
      
      // Swap in DOM
      if (fromIndex < toIndex) {
        // Moving down
        list.insertBefore(fromItem, toItem.nextSibling);
      } else {
        // Moving up
        list.insertBefore(fromItem, toItem);
      }
      
      // Update all items
      this.updateItemNumbers();
    }

    updateItemNumbers() {
      const list = document.getElementById('reorder-list');
      const items = Array.from(list.querySelectorAll('.reorder-field'));
      
      items.forEach((item, index) => {
        // Update number
        item.querySelector('.reorder-field-number').textContent = index + 1;
        
        // Update buttons
        const upBtn = item.querySelector('.reorder-up');
        const downBtn = item.querySelector('.reorder-down');
        
        upBtn.setAttribute('data-index', index);
        downBtn.setAttribute('data-index', index);
        
        upBtn.disabled = (index === 0);
        downBtn.disabled = (index === items.length - 1);
      });
    }

    async save(schemaName) {
      try {
        // Get new order from modal
        const list = document.getElementById('reorder-list');
        const items = Array.from(list.querySelectorAll('.reorder-field'));
        
        const newOrder = items.map((item, index) => ({
          name: item.getAttribute('data-field-name'),
          order: index + 1
        }));
        
        console.log('[FormReorder] New order:', newOrder);
        
        // Read current config
        const config = await window.ipcRenderer.invoke('read-base-config');
        const schema = config.fieldSchemas[schemaName];
        
        if (!schema || !schema.fields) {
          window.showError('Không tìm thấy schema trong config');
          return;
        }
        
        // Create order map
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
        
        // Close modal
        this.deactivate();
        
        // Show success message
        window.showSuccess('✅ Đã lưu thứ tự mới thành công! Trang sẽ tự động reload...', 2000);
        
        // Reload form to apply changes
        setTimeout(() => {
          window.location.reload();
        }, 2000);
        
      } catch (error) {
        console.error('Error saving field order:', error);
        window.showError('Lỗi khi lưu: ' + error.message);
      }
    }

    deactivate() {
      this.isActive = false;
      const modal = document.querySelector('.reorder-modal-overlay');
      if (modal) {
        modal.remove();
      }
    }

    cancel() {
      this.deactivate();
    }
  }

  // Initialize and expose globally
  if (typeof window !== 'undefined') {
    window.formReorderMode = new FormReorderMode();
  }

})();
