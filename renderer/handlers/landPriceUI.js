class LandPriceUI {
  constructor() {
    this.currentEditId = null;
    this.searchKeyword = '';
    this.filterLandType = '';
    this.filterCommune = '';
    this.landTypes = {};
    this.currentPage = 1;
    this.itemsPerPage = 10;
    this.XLSX = null;
    this.modalCleanup = null;
    this.formCleanup = null;
    this.dropdownCleanup = null;
    this.LAND_TYPE_ORDER = [
      'ODT', 'ONT', 'CLN', 'CHN', 'NTS', 'LUA', 'LUC', 'LUK', 'RSX',
      'LNP', 'RDD', 'RPH', 'RSN', 'CNT', 'LMU', 'NKH', 'HNK',
      'OTC', 'TSC', 'CQA', 'CQP', 'CAN', 'DSN', 'DVH', 'DXH', 'DYT',
      'DGD', 'DTT', 'DKH', 'DMT', 'DKT', 'DNG', 'DSK', 'CSK', 'SCC',
      'SKK', 'SKN', 'SCT', 'TMD', 'SKC', 'SKS', 'CCC', 'DGT', 'DTL',
      'DCT', 'DPC', 'DDD', 'DRA', 'DNL', 'DBV', 'DCH', 'DKV', 'TON',
      'TIN', 'NTD', 'TVC', 'MNC', 'SON', 'PNK', 'CSD', 'CGT', 'BCS',
      'DCS', 'NCS', 'MCS', 'NHK'
    ];
    this.loadXLSX();
  }

  sortLandTypeKeys(keys) {
    return keys.sort((a, b) => {
      const indexA = this.LAND_TYPE_ORDER.indexOf(a);
      const indexB = this.LAND_TYPE_ORDER.indexOf(b);
      if (indexA !== -1 && indexB !== -1) return indexA - indexB;
      if (indexA !== -1) return -1;
      if (indexB !== -1) return 1;
      return a.localeCompare(b);
    });
  }

  createDisposerBag() {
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
            console.error('LandPriceUI cleanup error:', error);
          }
        }
      }
    };
  }

  registerListener(target, type, handler, options, bag) {
    if (!target || !target.addEventListener) return;
    target.addEventListener(type, handler, options);
    bag.add(() => {
      try {
        target.removeEventListener(type, handler, options);
      } catch (error) {
        console.error('LandPriceUI removeEventListener error:', error);
      }
    });
  }

  registerTimeout(handler, delay, bag) {
    const id = setTimeout(handler, delay);
    bag.add(() => clearTimeout(id));
    return id;
  }

  cleanupModalState() {
    if (typeof this.dropdownCleanup === 'function') { this.dropdownCleanup();}
    this.dropdownCleanup = null;
    if (typeof this.formCleanup === 'function') { this.formCleanup();}
    this.formCleanup = null;
    if (typeof this.modalCleanup === 'function') { this.modalCleanup();}
    this.modalCleanup = null;
    document.querySelectorAll('#landPriceModal .searchable-dropdown').forEach(dropdown => { dropdown.style.display = 'none';});
  }

  escapeHtml(text) {
    if (!text) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  parseNoteLines(note) {
    if (!note || !note.trim()) return [];
    const text = note.trim();
    const parts = text.split(/(?=Vị trí\s+\d+\s*:)/i).map(part => part.trim()).filter(Boolean);
    if (parts.length > 1) return parts;
    return text.split(/\n+/).map(line => line.trim()).filter(Boolean);
  }

  formatNoteForDisplay(note) {
    if (!note || !note.trim()) {
      return '<span class="land-price-note-empty">Chưa có nội dung</span>';
    }
    return this.parseNoteLines(note).map(line => {
      const formatted = this.escapeHtml(line).replace(
        /(Vị trí\s+\d+\s*:)/gi,
        '<span class="land-price-note-vt-label">$1</span>'
      );
      return `<div class="land-price-note-line">${formatted}</div>`;
    }).join('');
  }

  renderCommuneNote() {
    if (!this.filterLandType || !this.filterCommune) return '';
    const note = window.landPriceManager?.getCommuneNote(this.filterLandType, this.filterCommune) || '';
    return `
      <div class="land-price-note">
        <div class="land-price-note-header">
          <div class="land-price-note-title">Xác định vị trí đất gắn với địa danh cụ thể</div>
          <button type="button" class="btn-edit land-price-note-edit" onclick="window.landPriceUI.openNoteEditForm()" title="Chỉnh sửa">✏️</button>
        </div>
        <div class="land-price-note-content">${this.formatNoteForDisplay(note)}</div>
      </div>
    `;
  }

  openNoteEditForm() {
    if (!this.filterLandType || !this.filterCommune) return;
    const note = window.landPriceManager?.getCommuneNote(this.filterLandType, this.filterCommune) || '';
    const formHTML = `
      <div class="land-price-form-overlay" onclick="window.landPriceUI.closeNoteForm()"></div>
      <div class="land-price-form-container land-price-note-form-container">
        <div class="land-price-form-header">
          <h3 style="font-size: 1.1em;">Xác định vị trí đất gắn với địa danh cụ thể</h3>
          <button class="form-close" onclick="window.landPriceUI.closeNoteForm()">&times;</button>
        </div>
        <div class="land-price-form-body">
          <div class="form-group">
            <label style="font-size: 0.9em;">Xã: ${this.escapeHtml(this.filterCommune)}</label>
          </div>
          <div class="form-group">
            <label style="font-size: 0.9em;">Nội dung</label>
            <textarea id="communeNoteFormInput" class="land-price-note-textarea" rows="12" placeholder="Ví dụ:&#10;Vị trí 1: ...&#10;Vị trí 2: ...&#10;Vị trí 3: ...">${this.escapeHtml(note)}</textarea>
            <p class="land-price-note-hint">Mỗi vị trí nên bắt đầu bằng "Vị trí 1:", "Vị trí 2:", ...</p>
          </div>
          <div class="form-actions">
            <button type="button" class="btn-cancel" onclick="window.landPriceUI.closeNoteForm()" style="font-size: 0.9em;">Hủy</button>
            <button type="button" class="btn-save" onclick="window.landPriceUI.saveNoteForm()" style="font-size: 0.9em;">Lưu</button>
          </div>
        </div>
      </div>
    `;

    let formModal = document.getElementById('landPriceNoteModal');
    if (!formModal) {
      formModal = document.createElement('div');
      formModal.id = 'landPriceNoteModal';
      formModal.className = 'land-price-form-modal';
      document.body.appendChild(formModal);
    }

    formModal.innerHTML = formHTML;
    formModal.style.display = 'flex';
    const textarea = document.getElementById('communeNoteFormInput');
    if (textarea) textarea.focus();
  }

  async saveNoteForm() {
    const textarea = document.getElementById('communeNoteFormInput');
    if (!textarea) return;
    try {
      await window.landPriceManager.setCommuneNote(
        this.filterLandType,
        this.filterCommune,
        textarea.value
      );
      this.closeNoteForm();
      this.renderList();
      showSuccess('Đã lưu');
    } catch (error) {
      showError('Lỗi khi lưu: ' + error.message);
    }
  }

  closeNoteForm() {
    const formModal = document.getElementById('landPriceNoteModal');
    if (formModal) formModal.style.display = 'none';
  }

  getLandPriceDescription(lp) {
    const parts = [];
    if (lp.subUnit && lp.subUnit.trim()) parts.push(lp.subUnit);
    if (lp.roadFrom && lp.roadFrom.trim() && lp.roadFrom !== '-') parts.push(`từ ${lp.roadFrom}`);
    if (lp.roadTo && lp.roadTo.trim() && lp.roadTo !== '-') parts.push(`đến ${lp.roadTo}`);
    if (parts.length > 0) return parts.join(' ');
    const landType = lp.landType || '';
    const isRiceLand = ['LUK', 'LUA', 'LUC'].includes(landType.toUpperCase());
    return isRiceLand ? 'Đất NN' : landType;
  }

  loadXLSX() {
    try {
      if (typeof require !== 'undefined') {
        this.XLSX = require('xlsx');
      } else if (window.XLSX) {
        this.XLSX = window.XLSX;
      }
      if (!this.XLSX) {console.error('XLSX library not available');}
    }catch (e) {
      console.error('Failed to load XLSX:', e);
      if (window.XLSX) {this.XLSX = window.XLSX;}
    }
  }

  async loadLandTypes() {
    try {
      const response = await fetch('./renderer/config/land_types.json');
      this.landTypes = await response.json();
    } catch (error) {
      console.error('Failed to load land types:', error);
      this.landTypes = {};
    }
  }

  async open() {
    if (!window.landPriceManager) {
      showError('Land Price Manager chưa được khởi tạo');
      return;
    }

    if (Object.keys(this.landTypes).length === 0) {await this.loadLandTypes();}
    await window.landPriceManager.loadFromStorage();
    this.render();
  }

  handleLandTypeChange() {
    const hiddenInput = document.getElementById('landTypeFilter');
    this.filterLandType = hiddenInput?.value || '';
    this.filterCommune = '';
    this.currentPage = 1;
    this.render();
  }

  handleCommuneChange() {
    const hiddenInput = document.getElementById('communeFilter');
    this.filterCommune = hiddenInput?.value || '';
    this.currentPage = 1;
    this.updateToolbarButtons();
    this.renderList();
  }

  updateToolbarButtons() {
    const actionRow = document.querySelector('.action-row');
    if (!actionRow) return;
    const existingButtons = actionRow.querySelectorAll('.btn-import, .btn-export, .btn-delete, .btn-add');
    existingButtons.forEach(btn => btn.remove());
    if (this.filterLandType) {
      const searchBtn = actionRow.querySelector('.btn-search');
      searchBtn.insertAdjacentHTML('afterend', `
        <button class="btn-import" onclick="window.landPriceUI.importData()" style="font-size: 0.85em;">📥 Nhập</button>
        <button class="btn-export" onclick="window.landPriceUI.exportData()" style="font-size: 0.85em;">📤 Xuất</button>
        <button class="btn-delete" onclick="window.landPriceUI.deleteAllByFilter()" style="font-size: 0.85em;">🗑️ Xóa</button>
      `);
    }

    if (this.filterLandType && this.filterCommune) {
      const deleteBtn = actionRow.querySelector('.btn-delete');
      if (deleteBtn) {
        deleteBtn.insertAdjacentHTML('afterend', `<button class="btn-add" onclick="window.landPriceUI.openAddForm()" style="font-size: 0.85em;">➕ Thêm</button>`);
      }
    }
  }

  render() {
    this.cleanupModalState();
    let modal = document.getElementById('landPriceModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'landPriceModal';
      modal.className = 'land-price-modal';
      document.body.appendChild(modal);
    }

    const communes = this.filterLandType ? window.landPriceManager.getCommunesByLandType(this.filterLandType) : [];
    const sortedCommunes = [...communes].sort((a, b) => a.localeCompare(b, 'vi'));
    const sortedLandTypeCodes = this.sortLandTypeKeys(Object.keys(this.landTypes));
    
    modal.innerHTML = `
      <div class="land-price-overlay" onclick="window.landPriceUI.hide()"></div>
      <div class="land-price-container">
        <div class="land-price-header">
          <h2 style="font-size: 1.1em;">🗺️ Giá đất</h2>
          <div style="display: flex; gap: 4px;">
            <button class="land-price-minimize" onclick="window.landPriceUI.hide()" title="Ẩn bảng giá">−</button>
            <button class="land-price-close" onclick="window.landPriceUI.close()" title="Đóng và reset">&times;</button>
          </div>
        </div>
        
        ${window._landPriceRefSelectMode ? `
        <div class="land-price-selected-items" style="padding: 8px 12px; background: var(--bg-tertiary); border-bottom: 2px solid var(--border-primary);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <strong style="font-size: 0.9em;">Đã chọn:</strong>
            <button onclick="window.landPriceUI.finishSelection()" style="padding: 4px 12px; background: var(--accent-green); color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 0.85em;">✓ Xong</button>
          </div>
          <div id="selectedLandPricesList" style="max-height: 100px; overflow-y: auto; font-size: 0.85em;"></div>
        </div>
        ` : ''}
        
        <div class="land-price-toolbar">
          <div class="filter-row">
            <div class="filter-group">
              <label style="font-size: 0.85em;">Loại đất:</label>
              <div class="searchable-select-wrapper" style="position: relative;">
                <input type="text" id="landTypeSearchInput" placeholder="Tìm loại đất..." 
                  style="font-size: 0.85em; padding: 4px 8px; border: 2px solid var(--border-primary); border-radius: 6px; min-width: 150px; background: var(--bg-secondary); color: var(--text-primary);"
                  autocomplete="off"
                />
                <input type="hidden" id="landTypeFilter" value="${this.filterLandType}" />
                <div id="landTypeDropdown" class="searchable-dropdown" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: var(--bg-secondary); border: 2px solid var(--accent-blue); border-radius: 6px; max-height: 300px; overflow-y: auto; z-index: 1000; margin-top: 4px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);">
                  ${sortedLandTypeCodes.map(code => {
                    const name = this.landTypes[code];
                    return `<div class="dropdown-item" data-value="${code}" style="padding: 6px 10px; cursor: pointer; font-size: 0.85em; border-bottom: 1px solid var(--border-primary); transition: all 0.2s;">${code} - ${name}</div>`;
                  }).join('')}
                </div>
              </div>
            </div>
            ${this.filterLandType ? `
            <div class="filter-group">
              <label style="font-size: 0.85em;">Xã:</label>
              <div class="searchable-select-wrapper" style="position: relative;">
                <input type="text" id="communeSearchInput" placeholder="Tìm xã..." 
                  style="font-size: 0.85em; padding: 4px 8px; border: 2px solid var(--border-primary); border-radius: 6px; min-width: 150px; background: var(--bg-secondary); color: var(--text-primary);"
                  autocomplete="off"
                />
                <input type="hidden" id="communeFilter" value="${this.filterCommune}" />
                <div id="communeDropdown" class="searchable-dropdown" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: var(--bg-secondary); border: 2px solid var(--accent-blue); border-radius: 6px; max-height: 300px; overflow-y: auto; z-index: 1000; margin-top: 4px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);">
                  <div class="dropdown-item" data-value="" style="padding: 6px 10px; cursor: pointer; font-size: 0.85em; border-bottom: 1px solid var(--border-primary); transition: all 0.2s; font-style: italic; color: var(--text-secondary);">-- Tất cả xã --</div>
                  ${sortedCommunes.map(commune => `<div class="dropdown-item" data-value="${commune}" style="padding: 6px 10px; cursor: pointer; font-size: 0.85em; border-bottom: 1px solid var(--border-primary); transition: all 0.2s;">${commune}</div>`).join('')}
                </div>
              </div>
            </div>
            ` : ''}
          </div>
          <div class="action-row">
            <input type="text" id="landPriceSearch" placeholder="Tìm kiếm..." style="font-size: 0.85em;" onkeypress="if(event.key === 'Enter') window.landPriceUI.handleSearch()" />
            <button class="btn-search" onclick="window.landPriceUI.handleSearch()" style="font-size: 0.85em;">🔍</button>
            ${this.filterLandType ? `
              <button class="btn-import" onclick="window.landPriceUI.importData()" style="font-size: 0.85em;">📥 Nhập</button>
              <button class="btn-export" onclick="window.landPriceUI.exportData()" style="font-size: 0.85em;">📤 Xuất</button>
              <button class="btn-delete" onclick="window.landPriceUI.deleteAllByFilter()" style="font-size: 0.85em;">🗑️ Xóa</button>
            ` : ''}
            ${this.filterLandType && this.filterCommune ? `
              <button class="btn-add" onclick="window.landPriceUI.openAddForm()" style="font-size: 0.85em;">➕ Thêm</button>
            ` : ''}
          </div>
        </div>

        <div class="land-price-body">
          <div id="landPriceList" class="land-price-list"></div>
          <div id="paginationControls" class="pagination-controls"></div>
        </div>
      </div>
    `;

    modal.style.display = 'block';  
    this.setupSearchableDropdown();
    this.setupCommuneDropdown();
    
    if (this.filterLandType) {
      const landTypeName = this.landTypes[this.filterLandType] || this.filterLandType;
      const searchInput = document.getElementById('landTypeSearchInput');
      if (searchInput) searchInput.value = `${this.filterLandType} - ${landTypeName}`;
    }

    if (this.filterCommune) {
      const communeSearchInput = document.getElementById('communeSearchInput');
      if (communeSearchInput) communeSearchInput.value = this.filterCommune;
    }
    if (window._landPriceRefSelectMode) {this.updateSelectedItemsList();}
    this.renderList();
  }

  setupSearchableDropdown() {
    const bag = this.createDisposerBag();
    const searchInput = document.getElementById('landTypeSearchInput');
    const dropdown = document.getElementById('landTypeDropdown');
    const hiddenInput = document.getElementById('landTypeFilter');
    if (!searchInput || !dropdown) return;
    let isFirstInput = true;
    const onFocus = () => {
      dropdown.style.display = 'block';
      this.filterDropdownItems('');
      isFirstInput = true;
    };

    const onInput = (e) => {
      if (isFirstInput) { searchInput.value = e.data || ''; hiddenInput.value = ''; isFirstInput = false;}
      const searchTerm = e.target.value.toLowerCase();
      this.filterDropdownItems(searchTerm);
      dropdown.style.display = 'block';
    };

    const onDropdownClick = (e) => {
      const item = e.target.closest('.dropdown-item');
      if (item) {
        const value = item.dataset.value;
        const text = item.textContent;
        searchInput.value = text;
        hiddenInput.value = value;
        dropdown.style.display = 'none';
        this.handleLandTypeChange();
      }
    };

    const onDocumentClick = (e) => {
      if (!searchInput.contains(e.target) && !dropdown.contains(e.target)) { dropdown.style.display = 'none';}
    };

    this.registerListener(searchInput, 'focus', onFocus, false, bag);
    this.registerListener(searchInput, 'input', onInput, false, bag);
    this.registerListener(dropdown, 'click', onDropdownClick, false, bag);
    this.registerListener(document, 'click', onDocumentClick, false, bag);
    this.dropdownCleanup = () => bag.dispose();
  }

  setupCommuneDropdown() {
    const bag = this.createDisposerBag();
    const searchInput = document.getElementById('communeSearchInput');
    const dropdown = document.getElementById('communeDropdown');
    const hiddenInput = document.getElementById('communeFilter');
    if (!searchInput || !dropdown) return;
    let isFirstInput = true;
    const onFocus = () => {
      dropdown.style.display = 'block';
      this.filterCommuneDropdownItems('');
      isFirstInput = true;
    };

    const onInput = (e) => {
      if (isFirstInput) {
        searchInput.value = e.data || ''; 
        hiddenInput.value = ''; 
        isFirstInput = false;
      }
      const searchTerm = e.target.value.toLowerCase();
      this.filterCommuneDropdownItems(searchTerm);
      dropdown.style.display = 'block';
    };

    const onDropdownClick = (e) => {
      const item = e.target.closest('.dropdown-item');
      if (item) {
        const value = item.dataset.value;
        const text = item.textContent;
        searchInput.value = value ? text : '';
        hiddenInput.value = value;
        dropdown.style.display = 'none';
        this.handleCommuneChange();
      }
    };

    const onDocumentClick = (e) => {
      if (!searchInput.contains(e.target) && !dropdown.contains(e.target)) {  dropdown.style.display = 'none';}
    };

    this.registerListener(searchInput, 'focus', onFocus, false, bag);
    this.registerListener(searchInput, 'input', onInput, false, bag);
    this.registerListener(dropdown, 'click', onDropdownClick, false, bag);
    this.registerListener(document, 'click', onDocumentClick, false, bag);
    const oldCleanup = this.dropdownCleanup;
    this.dropdownCleanup = () => {
      if (oldCleanup) oldCleanup();
      bag.dispose();
    };
  }

  filterDropdownItems(searchTerm) {
    const dropdown = document.getElementById('landTypeDropdown');
    if (!dropdown) return;
    const items = dropdown.querySelectorAll('.dropdown-item');
    items.forEach(item => {
      const text = item.textContent.toLowerCase();
      if (text.includes(searchTerm)) {
        item.style.display = 'block';
      } else {
        item.style.display = 'none';
      }
    });
  }

  filterCommuneDropdownItems(searchTerm) {
    const dropdown = document.getElementById('communeDropdown');
    if (!dropdown) return;
    const items = dropdown.querySelectorAll('.dropdown-item');
    items.forEach(item => {
      const text = item.textContent.toLowerCase();
      if (text.includes(searchTerm)) {
        item.style.display = 'block';
      } else {
        item.style.display = 'none';
      }
    });
  }

  renderList() {
    const listContainer = document.getElementById('landPriceList');
    if (!listContainer) return;
    let landPrices = window.landPriceManager.getAllLandPrices();
    if (!this.filterLandType) {
      listContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <h3>Vui lòng chọn loại đất</h3>
          <p>Chọn loại đất từ dropdown để xem bảng giá</p>
        </div>
      `;
      this.renderPagination(0);
      return;
    }

    landPrices = landPrices.filter(lp => lp.landType === this.filterLandType);

    if (this.filterCommune) { landPrices = landPrices.filter(lp => lp.commune === this.filterCommune);}
    if (this.searchKeyword) {
      const lowerKeyword = this.searchKeyword.toLowerCase();
      landPrices = landPrices.filter(lp => {
        return (lp.commune && lp.commune.toLowerCase().includes(lowerKeyword)) ||
               (lp.subUnit && lp.subUnit.toLowerCase().includes(lowerKeyword)) ||
               (lp.roadFrom && lp.roadFrom.toLowerCase().includes(lowerKeyword)) ||
               (lp.roadTo && lp.roadTo.toLowerCase().includes(lowerKeyword)) ||
               (lp.stt && lp.stt.toLowerCase().includes(lowerKeyword));
      });
    }

    if (landPrices.length === 0) {
      const landTypeName = this.landTypes[this.filterLandType] || this.filterLandType;
      const noteHtml = this.filterCommune ? this.renderCommuneNote() : '';
      listContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <h3>Chưa có bảng giá cho ${landTypeName}</h3>
          <p>Nhấn "Thêm mới" để thêm bảng giá đất</p>
        </div>
        ${noteHtml}
      `;
      this.renderPagination(0);
      return;
    }

    landPrices.sort((a, b) => {
      const sttA = a.stt || '';
      const sttB = b.stt || '';
      const partsA = sttA.split('.').map(p => parseInt(p) || 0);
      const partsB = sttB.split('.').map(p => parseInt(p) || 0);
      
      for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
        const numA = partsA[i] || 0;
        const numB = partsB[i] || 0;
        if (numA !== numB) { return numA - numB;}
      }
      return 0;
    });

    const totalItems = landPrices.length;
    const totalPages = Math.ceil(totalItems / this.itemsPerPage);
    const isLastPage = this.currentPage >= totalPages;
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    const paginatedData = landPrices.slice(startIndex, endIndex);
    const hasAnyRoadFrom = paginatedData.some(lp => {
      const value = lp.roadFrom?.trim();
      return value && value !== '-' && value !== '';
    });

    const hasAnyRoadTo = paginatedData.some(lp => {
      const value = lp.roadTo?.trim();
      return value && value !== '-' && value !== '';
    });
    
    const roadColumnsCount = (hasAnyRoadFrom ? 1 : 0) + (hasAnyRoadTo ? 1 : 0);
    const groupedData = [];
    let currentGroup = null;
    paginatedData.forEach(lp => {
      const stt = lp.stt || '';
      const mainStt = stt.split('.')[0];
      if (!currentGroup || currentGroup.mainStt !== mainStt) {
        currentGroup = {mainStt: mainStt, items: []};
        groupedData.push(currentGroup);
      }
      currentGroup.items.push(lp);
    });
    
    listContainer.innerHTML = `
      <table class="land-price-table" style="font-size: 0.85em;">
        <thead>
          <tr>
            <th>STT</th>
            <th>Đơn vị hành chính</th>
            ${hasAnyRoadFrom ? '<th>Đoạn đường Từ</th>' : ''}
            ${hasAnyRoadTo ? '<th>Đoạn đường Đến</th>' : ''}
            <th>VT1</th>
            <th>VT2</th>
            <th>VT3</th>
            <th>VT4</th>
            <th>Edit</th>
          </tr>
        </thead>
        <tbody>
          ${groupedData.map(group => {
            const subUnitGroups = [];
            let currentSubUnitGroup = null;
            group.items.forEach(lp => {
              const subUnit = lp.subUnit || lp.commune;
              if (!currentSubUnitGroup || currentSubUnitGroup.subUnit !== subUnit) {
                currentSubUnitGroup = {subUnit: subUnit, items: []};
                subUnitGroups.push(currentSubUnitGroup);
              }
              currentSubUnitGroup.items.push(lp);
            });
            
            let rowIndex = 0;
            return subUnitGroups.map(subGroup => {
              return subGroup.items.map((lp, subIndex) => {
                const displayUnit = lp.subUnit ? lp.subUnit : lp.commune;
                const roadFromValue = lp.roadFrom?.trim();
                const hasRoadFromValue = roadFromValue && roadFromValue !== '-' && roadFromValue !== '';
                const roadToValue = lp.roadTo?.trim();
                const hasRoadToValue = roadToValue && roadToValue !== '-' && roadToValue !== '';
                const sttCell = rowIndex === 0 && group.items.length > 1 
                  ? `<td rowspan="${group.items.length}" style="vertical-align: middle; font-weight: 600;">${group.mainStt}</td>`
                  : (group.items.length === 1 ? `<td>${lp.stt || ''}</td>` : '');
                const subUnitCell = subIndex === 0 && subGroup.items.length > 1
                  ? `<td rowspan="${subGroup.items.length}" style="text-align: left; vertical-align: middle;">${displayUnit || ''}</td>`
                  : (subGroup.items.length === 1 ? `<td style="text-align: left;">${displayUnit || ''}</td>` : '');
                rowIndex++;
                if (roadColumnsCount > 0 && !hasRoadFromValue && !hasRoadToValue) {
                  return `
                  <tr>
                    ${sttCell}
                    ${subIndex === 0 ? `<td colspan="${1 + roadColumnsCount}" style="text-align: left;">${displayUnit || ''}</td>` : ''}
                    <td>${this.formatNumber(lp.vt1)}</td>
                    <td>${this.formatNumber(lp.vt2)}</td>
                    <td>${this.formatNumber(lp.vt3)}</td>
                    <td>${this.formatNumber(lp.vt4)}</td>
                    <td class="action-cell">
                      <div>
                        <button class="btn-copy-id" onclick="window.landPriceUI.copyLandPriceId('${lp.id}')" title="Copy ID">📋</button>
                        <button class="btn-edit" onclick="window.landPriceUI.openEditForm('${lp.id}')" title="Chỉnh sửa">✏️</button>
                      </div>
                    </td>
                  </tr>
                `;
                } else {
                  return `
                  <tr>
                    ${sttCell}
                    ${subIndex === 0 ? subUnitCell : ''}
                    ${hasAnyRoadFrom ? `<td style="text-align: left;">${hasRoadFromValue ? lp.roadFrom : ''}</td>` : ''}
                    ${hasAnyRoadTo ? `<td style="text-align: left;">${hasRoadToValue ? lp.roadTo : ''}</td>` : ''}
                    <td>${this.formatNumber(lp.vt1)}</td>
                    <td>${this.formatNumber(lp.vt2)}</td>
                    <td>${this.formatNumber(lp.vt3)}</td>
                    <td>${this.formatNumber(lp.vt4)}</td>
                    <td class="action-cell">
                      <div>
                        <button class="btn-copy-id" onclick="window.landPriceUI.copyLandPriceId('${lp.id}')" title="Copy ID">📋</button>
                        <button class="btn-edit" onclick="window.landPriceUI.openEditForm('${lp.id}')" title="Chỉnh sửa">✏️</button>
                      </div>
                    </td>
                  </tr>
                `;
                }
              }).join('');
            }).join('');
          }).join('')}
        </tbody>
      </table>
      ${isLastPage ? this.renderCommuneNote() : ''}
    `;
    this.renderPagination(totalPages);
  }

  renderPagination(totalPages) {
    const paginationContainer = document.getElementById('paginationControls');
    if (!paginationContainer) return;
    if (totalPages <= 1) {
      paginationContainer.innerHTML = '';
      return;
    }
    let paginationHTML = '<div class="pagination">'; 
    paginationHTML += `
      <button 
        class="pagination-btn" 
        onclick="window.landPriceUI.goToPage(${this.currentPage - 1})"
        ${this.currentPage === 1 ? 'disabled' : ''}
      >‹ Trước</button>
    `;

    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= this.currentPage - 1 && i <= this.currentPage + 1)) 
        {
        paginationHTML += `
          <button 
            class="pagination-btn ${i === this.currentPage ? 'active' : ''}" 
            onclick="window.landPriceUI.goToPage(${i})"
          >${i}</button>
        `;
      } else if (i === this.currentPage - 2 || i === this.currentPage + 2) {
        paginationHTML += '<span class="pagination-ellipsis">...</span>';
      }
    }

    paginationHTML += `
      <button 
        class="pagination-btn" 
        onclick="window.landPriceUI.goToPage(${this.currentPage + 1})"
        ${this.currentPage === totalPages ? 'disabled' : ''}
      >Sau ›</button>
    `;
    paginationHTML += '</div>';
    paginationContainer.innerHTML = paginationHTML;
  }

  goToPage(page) {this.currentPage = page;this.renderList();}
  formatNumber(value) {
    if (!value || value === '') return '';
    const num = parseFloat(value.toString().replace(/,/g, ''));
    if (isNaN(num)) return value;
    return num.toLocaleString('en-US');
  }
  
  openAddForm() {
    if (!this.filterLandType) {
      showError('Vui lòng chọn loại đất trước');
      return;
    }
    this.currentEditId = null;
    this.showForm();
  }

  openEditForm(id) {
    this.currentEditId = id;
    const landPrice = window.landPriceManager.getLandPriceById(id);
    if (!landPrice) {
      showError('Không tìm thấy bảng giá đất');
      return;
    }
    this.showForm(landPrice);
  }

  showForm(data = null) {
    if (typeof this.formCleanup === 'function') this.formCleanup();
    this.formCleanup = null;

    const isEdit = !!data;
    const title = isEdit ? 'Chỉnh sửa giá đất' : 'Thêm giá đất mới';
    const selectedLandType = data?.landType || this.filterLandType;
    const landTypeName = this.landTypes[selectedLandType] || selectedLandType;
    const communes = window.landPriceManager.getCommunesByLandType(selectedLandType);
    const communeOptions = communes.map(commune => `<option value="${commune}" ${data?.commune === commune ? 'selected' : ''}>${commune}</option>`).join('');
    const formHTML = `
      <div class="land-price-form-overlay" onclick="window.landPriceUI.closeForm()"></div>
      <div class="land-price-form-container">
        <div class="land-price-form-header">
          <h3 style="font-size: 1.1em;">${title}</h3>
          <button class="form-close" onclick="window.landPriceUI.closeForm()">&times;</button>
        </div>
        <div class="land-price-form-body">
          <form id="landPriceForm">
            <input type="hidden" name="landType" value="${selectedLandType}" />
        
            <div class="form-group">
              <label style="font-weight: 600; color: #2196F3; font-size: 0.95em;">Loại đất: ${selectedLandType} - ${landTypeName}</label>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label style="font-size: 0.9em;">STT</label>
                <input type="text" name="stt" value="${data?.stt || ''}" placeholder="Số thứ tự" style="font-size: 0.9em;" />
              </div>
            </div>

            <div class="form-group">
              <label style="font-size: 0.9em;">Đơn vị hành chính (Xã) <span style="color: red;">*</span></label>
              ${communes.length > 0 ? `
                <select name="commune" required style="font-size: 0.9em; padding: 8px; border: 1px solid #ddd; border-radius: 4px; width: 100%;">
                  <option value="">-- Chọn xã --</option>
                  ${communeOptions}
                  <option value="__new__">+ Nhập xã mới</option>
                </select>
                <input type="text" id="newCommuneInput" name="newCommune" value="${communes.includes(data?.commune || '') ? '' : (data?.commune || '')}" placeholder="Nhập tên xã mới" style="font-size: 0.9em; margin-top: 8px; display: ${communes.includes(data?.commune || '') ? 'none' : 'block'};" />
              ` : `
                <input type="text" name="commune" value="${data?.commune || ''}" required style="font-size: 0.9em;" />
              `}
            </div>

            <div class="form-group">
              <label style="font-size: 0.9em;">Đơn vị nhỏ (Tùy chọn)</label>
              <input type="text" name="subUnit" value="${data?.subUnit || ''}" style="font-size: 0.9em;" />
            </div>

            <div class="form-row">
              <div class="form-group">
                <label style="font-size: 0.9em;">Đoạn đường Từ (Tùy chọn)</label>
                <input type="text" name="roadFrom" value="${data?.roadFrom || ''}" style="font-size: 0.9em;" />
              </div>
              <div class="form-group">
                <label style="font-size: 0.9em;">Đoạn đường Đến (Tùy chọn)</label>
                <input type="text" name="roadTo" value="${data?.roadTo || ''}" style="font-size: 0.9em;" />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label style="font-size: 0.9em;">Giá VT1 (nghìn đồng/m²)</label>
                <input type="text" name="vt1" value="${this.formatNumber(data?.vt1 || '')}" style="font-size: 0.9em;" />
              </div>
              <div class="form-group">
                <label style="font-size: 0.9em;">Giá VT2 (nghìn đồng/m²)</label>
                <input type="text" name="vt2" value="${this.formatNumber(data?.vt2 || '')}" style="font-size: 0.9em;" />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label style="font-size: 0.9em;">Giá VT3 (nghìn đồng/m²)</label>
                <input type="text" name="vt3" value="${this.formatNumber(data?.vt3 || '')}" style="font-size: 0.9em;" />
              </div>
              <div class="form-group">
                <label style="font-size: 0.9em;">Giá VT4 (nghìn đồng/m²)</label>
                <input type="text" name="vt4" value="${this.formatNumber(data?.vt4 || '')}" style="font-size: 0.9em;" />
              </div>
            </div>

            <div class="form-actions">
              <div style="display: flex; gap: 8px;">
                <button type="button" class="btn-cancel" onclick="window.landPriceUI.closeForm()" style="font-size: 0.9em;">Hủy</button>
                ${isEdit ? `<button type="button" class="btn-xoa" onclick="window.landPriceUI.deleteLandPrice('${data.id}')" style="font-size: 0.9em;">🗑️ Xóa</button>` : ''}
              </div>
              <button type="submit" class="btn-save" style="font-size: 0.9em;">${isEdit ? 'Cập nhật' : 'Thêm mới'}</button>
            </div>
          </form>
        </div>
      </div>
    `;

    let formModal = document.getElementById('landPriceFormModal');
    if (!formModal) {
      formModal = document.createElement('div');
      formModal.id = 'landPriceFormModal';
      formModal.className = 'land-price-form-modal';
      document.body.appendChild(formModal);
    }

    formModal.innerHTML = formHTML;
    formModal.style.display = 'flex';

    const bag = this.createDisposerBag();
    const communeSelect = formModal.querySelector('select[name="commune"]');
    const newCommuneInput = formModal.querySelector('#newCommuneInput');
    if (communeSelect && newCommuneInput) {
      this.registerListener(communeSelect, 'change', (e) => {
        if (e.target.value === '__new__') {
          newCommuneInput.style.display = 'block';
          newCommuneInput.required = true;
        } else {
          newCommuneInput.style.display = 'none';
          newCommuneInput.required = false;
          newCommuneInput.value = '';
        }
      }, false, bag);
    }

    const form = document.getElementById('landPriceForm');
    this.registerListener(form, 'submit', (e) => {
      e.preventDefault();
      this.handleSubmit(form);
    }, false, bag);

    ['vt1', 'vt2', 'vt3', 'vt4'].forEach(fieldName => {
      const input = form.querySelector(`input[name="${fieldName}"]`);
      if (input) {
        this.registerListener(input, 'blur', (e) => {
          const value = e.target.value.replace(/,/g, '');
          if (value && !isNaN(value)) {
            e.target.value = this.formatNumber(value);
          }
        }, false, bag);
        this.registerListener(input, 'focus', (e) => {
          e.target.value = e.target.value.replace(/,/g, '');
        }, false, bag);
      }
    });
    this.formCleanup = () => bag.dispose();
  }

  async handleSubmit(form) {
    const formData = new FormData(form);
    const data = {};
    
    formData.forEach((value, key) => {
      let trimmedValue = value.trim();
      if (['vt1', 'vt2', 'vt3', 'vt4'].includes(key)) { trimmedValue = trimmedValue.replace(/,/g, '');}
      if (trimmedValue || key === 'landType' || key === 'commune' || key === 'stt') { data[key] = trimmedValue;}
    });

    const communeSelect = form.querySelector('select[name="commune"]');
    if (communeSelect && communeSelect.value === '__new__') {
      const newCommune = data.newCommune;
      if (!newCommune) {
        showError('Vui lòng nhập tên xã mới');
        return;
      }
      data.commune = newCommune;
    }
    delete data.newCommune;
    if (!data.subUnit) data.subUnit = '';
    if (!data.roadFrom) data.roadFrom = '';
    if (!data.roadTo) data.roadTo = '';
    ['vt1', 'vt2', 'vt3', 'vt4'].forEach(vt => { if (!data[vt]) data[vt] = ''; });
    try {
      if (this.currentEditId) {
        await window.landPriceManager.updateLandPrice(this.currentEditId, data);
        showSuccess('Cập nhật giá đất thành công');
      } else {
        await window.landPriceManager.addLandPrice(data);
        showSuccess('Thêm giá đất thành công');
      }
      this.closeForm();
      this.renderList();
    } catch (error) {
      showError('Lỗi: ' + error.message);
    }
  }

  async deleteLandPrice(id) {
    const landPrice = window.landPriceManager.getLandPriceById(id);
    if (!landPrice) return;
    const confirmed = await showConfirm('Bạn có chắc muốn xóa bảng giá đất này?');
    if (!confirmed) return;

    try {
      await window.landPriceManager.deleteLandPrice(id);
      showSuccess('Xóa bảng giá đất thành công');
      this.closeForm();
      this.renderList();
    } catch (error) {
      showError('Lỗi: ' + error.message);
    }
  }

  async deleteAllByFilter() {
    if (!this.filterLandType) {
      showError('Vui lòng chọn loại đất trước');
      return;
    }

    const landTypeName = this.landTypes[this.filterLandType] || this.filterLandType;
    let filteredData = window.landPriceManager.getAllLandPrices();
    filteredData = filteredData.filter(lp => lp.landType === this.filterLandType);
    if (this.filterCommune) {filteredData = filteredData.filter(lp => lp.commune === this.filterCommune);}
    
    if (filteredData.length === 0) {
      showError('Không có dữ liệu để xóa');
      return;
    }

    let confirmMessage;
    if (this.filterCommune) {
      confirmMessage = `Bạn có chắc muốn xóa TẤT CẢ ${filteredData.length} bản ghi giá đất:\n\n` +
                      `📍 Loại đất: "${landTypeName}"\n` +
                      `🏘️ Xã: "${this.filterCommune}"\n\n` +
                      `Hành động này KHÔNG THỂ hoàn tác!`;
    } else {
      confirmMessage = `⚠️ CẢNH BÁO: Bạn đang xóa TẤT CẢ dữ liệu!\n\n` +
                      `Sẽ xóa ${filteredData.length} bản ghi giá đất loại "${landTypeName}" ở TẤT CẢ các xã.\n\n` +
                      `Hành động này KHÔNG THỂ hoàn tác!\n\n` +
                      `Bạn có chắc chắn muốn tiếp tục?`;
    }
    
    const confirmed = await showConfirm(confirmMessage);
    if (!confirmed) return;

    try {
      const idsToDelete = filteredData.map(item => item.id);
      await window.landPriceManager.deleteBulk(idsToDelete);
      const successMessage = this.filterCommune 
        ? `Đã xóa ${idsToDelete.length} bản ghi của loại đất "${landTypeName}" tại xã "${this.filterCommune}"`
        : `Đã xóa ${idsToDelete.length} bản ghi của loại đất "${landTypeName}" ở tất cả các xã`;
      
      showSuccess(successMessage);
      this.renderList();
    } catch (error) {
      showError('Lỗi khi xóa: ' + error.message);
    }
  }

  handleSearch() {
    const searchInput = document.getElementById('landPriceSearch');
    this.searchKeyword = searchInput?.value.trim() || '';
    this.currentPage = 1;
    this.renderList();
  }

  closeForm() {
    if (typeof this.formCleanup === 'function') this.formCleanup();
    this.formCleanup = null;
    this.currentEditId = null;
    const formModal = document.getElementById('landPriceFormModal');
    if (formModal) formModal.remove();
  }

  hide() {
    this.cleanupModalState();
    this.closeNoteForm();
    const modal = document.getElementById('landPriceModal');
    if (modal) {modal.style.display = 'none';}
  }

  close() {
    this.cleanupModalState();
    this.closeForm();
    const modal = document.getElementById('landPriceModal');
    if (modal) {modal.style.display = 'none';}
    this.closeNoteForm();
    this.searchKeyword = '';
    this.filterLandType = '';
    this.filterCommune = '';
    this.currentPage = 1;
  }

  async exportData() {
    try {
      if (!this.filterLandType) {
        showError('Vui lòng chọn loại đất trước khi xuất');
        return;
      }

      if (window.ExcelLoadingModal) { window.ExcelLoadingModal.show('Đang xuất Excel...', 'Đang xử lý dữ liệu giá đất');}

      let filteredData = window.landPriceManager.getAllLandPrices();
      filteredData = filteredData.filter(lp => lp.landType === this.filterLandType);
      if (this.filterCommune) {filteredData = filteredData.filter(lp => lp.commune === this.filterCommune);}
      if (filteredData.length === 0) {
        if (window.ExcelLoadingModal) window.ExcelLoadingModal.hide();
        showError('Không có dữ liệu để xuất');
        return;
      }

      if (window.ExcelLoadingModal && window.ExcelLoadingModal.isAborted()) { return;}
      const landTypeName = this.landTypes[this.filterLandType] || this.filterLandType;
      if (window.ExcelLoadingModal) { window.ExcelLoadingModal.updateProgress(20);}
      const ExcelJS = require('exceljs');
      const workbook = new ExcelJS.Workbook();
      if (window.ExcelLoadingModal && window.ExcelLoadingModal.isAborted()) { return;}

      if (window.ExcelLoadingModal) {
        window.ExcelLoadingModal.updateMessage('Đang tạo file Excel...', 'Đang xử lý dữ liệu');
        window.ExcelLoadingModal.updateProgress(40);
      }

      if (this.filterCommune) {
        const worksheet = workbook.addWorksheet(this.filterCommune.substring(0, 31));
        this.createStyledWorksheet(worksheet, filteredData, this.filterLandType, this.filterCommune);
      } else {
        const groupedByCommune = {};
        filteredData.forEach(item => {
          if (!groupedByCommune[item.commune]) {groupedByCommune[item.commune] = [];}
          groupedByCommune[item.commune].push(item);
        });

        const communes = Object.keys(groupedByCommune).sort();
        for (let i = 0; i < communes.length; i++) {
          if (window.ExcelLoadingModal && window.ExcelLoadingModal.isAborted()) {
            return;
          }

          const commune = communes[i];
          const sheetName = commune.substring(0, 31);
          const worksheet = workbook.addWorksheet(sheetName);
          this.createStyledWorksheet(worksheet, groupedByCommune[commune], this.filterLandType, commune);
        }
      }

      if (window.ExcelLoadingModal && window.ExcelLoadingModal.isAborted()) { return;}
      if (window.ExcelLoadingModal) { window.ExcelLoadingModal.updateProgress(70);}
      const defaultFileName = this.filterCommune ? `BangGiaDat_${this.filterLandType}_${this.filterCommune}.xlsx`: `BangGiaDat_${this.filterLandType}_TatCaXa.xlsx`;

      if (window.ipcRenderer) {
        const { filePath, canceled } = await window.ipcRenderer.invoke('save-excel-dialog', defaultFileName);
        if (canceled || !filePath) {
          if (window.ExcelLoadingModal) window.ExcelLoadingModal.hide();
          return;
        }
        
        if (window.ExcelLoadingModal && window.ExcelLoadingModal.isAborted()) { return;}
        if (window.ExcelLoadingModal) {
          window.ExcelLoadingModal.updateMessage('Đang lưu file...', 'Vui lòng đợi');
          window.ExcelLoadingModal.updateProgress(90);
        }

        const buffer = await workbook.xlsx.writeBuffer();
        if (window.ExcelLoadingModal && window.ExcelLoadingModal.isAborted()) { return;}
        await window.ipcRenderer.invoke('save-excel-file', filePath, Array.from(new Uint8Array(buffer)));
        const totalSheets = workbook.worksheets.length;
        const exportInfo = this.filterCommune
          ? `Đã xuất ${filteredData.length} bản ghi của loại đất "${landTypeName}" tại xã "${this.filterCommune}"`
          : `Đã xuất ${filteredData.length} bản ghi của loại đất "${landTypeName}" từ ${totalSheets} xã`;
        
        if (window.ExcelLoadingModal) {
          window.ExcelLoadingModal.updateMessage('Hoàn thành!', 'Đã lưu file thành công');
          setTimeout(() => {
            window.ExcelLoadingModal.hide();
            showSuccess(exportInfo + `\n\nFile: ${filePath}`);
          }, 500);
        } else {
          showSuccess(exportInfo + `\n\nFile: ${filePath}`);
        }
      } else {
        await workbook.xlsx.writeFile(defaultFileName);
        const totalSheets = workbook.worksheets.length;
        const exportInfo = this.filterCommune
          ? `Đã xuất ${filteredData.length} bản ghi của loại đất "${landTypeName}" tại xã "${this.filterCommune}"`
          : `Đã xuất ${filteredData.length} bản ghi của loại đất "${landTypeName}" từ ${totalSheets} xã`;
        if (window.ExcelLoadingModal) window.ExcelLoadingModal.hide();
        showSuccess(exportInfo);
      }
    } catch (error) {
      if (window.ExcelLoadingModal) window.ExcelLoadingModal.hide();
      if (error.name !== 'AbortError' && !(window.ExcelLoadingModal && window.ExcelLoadingModal.isAborted())) {
        showError('Lỗi khi xuất dữ liệu: ' + error.message);
        console.error('Export error:', error);
      }
    }
  }

  createStyledWorksheet(worksheet, data, landType, commune) {
    data.sort((a, b) => {
      const sttA = a.stt || '';
      const sttB = b.stt || '';
      const partsA = sttA.split('.').map(p => parseInt(p) || 0);
      const partsB = sttB.split('.').map(p => parseInt(p) || 0);
      
      for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
        const numA = partsA[i] || 0;
        const numB = partsB[i] || 0;
        if (numA !== numB) { return numA - numB;}
      }
      return 0;
    });

    worksheet.columns = [
      { width: 6 },
      { width: 32 },
      { width: 38 },
      { width: 38 },  
      { width: 12 },
      { width: 12 },
      { width: 12 },  
      { width: 12 },
      { width: 0, hidden: true }
    ];

    const headerRow = worksheet.addRow(['STT', 'ĐƠN VỊ HÀNH CHÍNH', 'ĐOẠN ĐƯỜNG TỪ', 'ĐOẠN ĐƯỜNG ĐẾN', 'VT1', 'VT2', 'VT3', 'VT4', 'ID']);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFD9E1F2' }
      };
    });

    const groupedData = [];
    let currentSttGroup = null;
    
    data.forEach(item => {
      const stt = item.stt || '';
      const mainStt = stt.split('.')[0];
      const subUnit = item.subUnit || item.commune;
      
      if (!currentSttGroup || currentSttGroup.mainStt !== mainStt) {
        currentSttGroup = { mainStt, subUnitGroups: [] };
        groupedData.push(currentSttGroup);
      }
      
      let currentSubUnitGroup = currentSttGroup.subUnitGroups.find(g => g.subUnit === subUnit);
      if (!currentSubUnitGroup) {
        currentSubUnitGroup = { subUnit, items: [] };
        currentSttGroup.subUnitGroups.push(currentSubUnitGroup);
      }
      currentSubUnitGroup.items.push(item);
    });

    groupedData.forEach(sttGroup => {
      const sttStartRow = worksheet.rowCount + 1;
      let totalRowsInSttGroup = 0;
      sttGroup.subUnitGroups.forEach(subUnitGroup => { totalRowsInSttGroup += subUnitGroup.items.length;});
      
      let rowIndex = 0;
      sttGroup.subUnitGroups.forEach(subUnitGroup => {
        const subUnitStartRow = worksheet.rowCount + 1;
        subUnitGroup.items.forEach((item, itemIndex) => {
          const vt1 = item.vt1 ? parseFloat(item.vt1.replace(/,/g, '')) : '';
          const vt2 = item.vt2 ? parseFloat(item.vt2.replace(/,/g, '')) : '';
          const vt3 = item.vt3 ? parseFloat(item.vt3.replace(/,/g, '')) : '';
          const vt4 = item.vt4 ? parseFloat(item.vt4.replace(/,/g, '')) : '';
          
          const row = worksheet.addRow([
            rowIndex === 0 ? sttGroup.mainStt : '',
            itemIndex === 0 ? subUnitGroup.subUnit || '' : '',
            item.roadFrom || '',
            item.roadTo || '',
            vt1,
            vt2,
            vt3,
            vt4,
            item.id || ''
          ]);
          
          row.eachCell((cell, colNumber) => {
            cell.border = {
              top: { style: 'thin' },
              left: { style: 'thin' },
              bottom: { style: 'thin' },
              right: { style: 'thin' }
            };
            
            if (colNumber === 1) {
              cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
            } else if (colNumber >= 2 && colNumber <= 4) {
              cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
            } else {
              cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
              if (cell.value && typeof cell.value === 'number') {
                cell.numFmt = '#,##0';
              }
            }
          });
          rowIndex++;
        });
        
        if (subUnitGroup.items.length > 1) {
          const subUnitEndRow = worksheet.rowCount;
          worksheet.mergeCells(subUnitStartRow, 2, subUnitEndRow, 2);
        }
      });
      
      if (totalRowsInSttGroup > 1) {
        const sttEndRow = worksheet.rowCount;
        worksheet.mergeCells(sttStartRow, 1, sttEndRow, 1);
      }
    });

    const note = window.landPriceManager?.getCommuneNote(landType, commune) || '';
    if (note.trim()) {
      this.appendNoteToWorksheet(worksheet, note);
    }
  }

  appendNoteToWorksheet(worksheet, note) {
    const lines = this.parseNoteLines(note);
    if (!lines.length) return;

    worksheet.addRow([]);
    const titleRow = worksheet.addRow(['XÁC ĐỊNH VỊ TRÍ ĐẤT GẮN VỚI ĐỊA DANH CỤ THỂ']);
    worksheet.mergeCells(titleRow.number, 1, titleRow.number, 8);
    const titleCell = titleRow.getCell(1);
    titleCell.font = { bold: true };
    titleCell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    titleCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9E1F2' }
    };
    titleCell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };

    lines.forEach(line => {
      const row = worksheet.addRow(['']);
      worksheet.mergeCells(row.number, 1, row.number, 8);
      const cell = row.getCell(1);
      cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };

      const match = line.match(/^(Vị trí\s+\d+\s*:)(.*)$/i);
      if (match) {
        cell.value = {
          richText: [
            { text: match[1], font: { bold: true, underline: true } },
            { text: match[2] }
          ]
        };
      } else {
        cell.value = line;
      }
    });
  }

  prepareSheetData(data) {
    const headers = ['STT', 'ĐƠN VỊ HÀNH CHÍNH', 'ĐOẠN ĐƯỜNG TỪ', 'ĐOẠN ĐƯỜNG ĐẾN', 'VT1', 'VT2', 'VT3', 'VT4'];
    const rows = data.map((item, index) => [
      item.stt || (index + 1),
      item.subUnit || '',
      item.roadFrom || '',
      item.roadTo || '',
      item.vt1 || '',
      item.vt2 || '',
      item.vt3 || '',
      item.vt4 || ''
    ]);
    return [headers, ...rows];
  }

  async importData() {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,.xlsx,.xls';
      input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const fileName = file.name.toLowerCase();
        if (fileName.endsWith('.json')) {
          const reader = new FileReader();
          reader.onload = async (event) => {
            try {
              const importedData = JSON.parse(event.target.result);
              if (Array.isArray(importedData)) {
                window.landPriceManager.landPrices = {};
                for (const item of importedData) {
                  await window.landPriceManager.addLandPrice(item);
                }
              } else if (typeof importedData === 'object') {
                window.landPriceManager.landPrices = importedData;
                await window.landPriceManager.saveToStorage();
              } else {
                showError('File không đúng định dạng');
                return;
              }
              showSuccess(`Nhập dữ liệu thành công!`);
              this.renderList();
            } catch (error) {
              showError('Lỗi khi đọc file: ' + error.message);
            }
          };
          reader.readAsText(file);
        } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
          await this.importFromExcel(file);
        } else {
          showError('Định dạng file không được hỗ trợ');
        }
      };
      input.click();
    } catch (error) {
      showError('Lỗi khi nhập dữ liệu: ' + error.message);
    }
  }

  async importFromExcel(file) {
    try {
      if (!this.XLSX) {
        showError('Thư viện XLSX chưa được tải. Vui lòng khởi động lại ứng dụng.');
        return;
      }

      const XLSX = this.XLSX;
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const importedData = [];
          let totalSheets = 0;
          for (const sheetName of workbook.SheetNames) {
            totalSheets++;
            const sheet = workbook.Sheets[sheetName];
            const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
            if (rows.length < 2) continue;
            const communeName = sheetName.trim();
            let currentStt = '';
            let currentSubUnit = ''; 
            for (let i = 1; i < rows.length; i++) {
              const row = rows[i];
              if (!row || row.length === 0) continue;
              const sttValue = row[0] ? String(row[0]).trim() : '';
              const unitName = row[1] ? String(row[1]).trim() : '';
              const roadFrom = row[2] ? String(row[2]).trim() : '';
              const roadTo = row[3] ? String(row[3]).trim() : '';
              const parseVT = (val) => {
                if (!val || val === '') return '';
                const num = parseFloat(String(val).replace(/,/g, ''));
                return isNaN(num) ? '' : String(num);
              };
              
              const vt1 = parseVT(row[4]);
              const vt2 = parseVT(row[5]);
              const vt3 = parseVT(row[6]);
              const vt4 = parseVT(row[7]);
              const importedId = row[8] ? String(row[8]).trim() : '';
              const hasAnyPrice = vt1 || vt2 || vt3 || vt4;
              const hasAnyInfo = unitName || roadFrom || roadTo;
              
              if (!hasAnyPrice && !hasAnyInfo) { continue;}
              if (sttValue) {
                currentStt = sttValue;
                currentSubUnit = unitName;
              }
              
              let subUnit = unitName || currentSubUnit;
              if (subUnit && subUnit.toUpperCase() === communeName.toUpperCase()) { subUnit = '';}
              const landPriceData = {
                id: importedId || window.landPriceManager.generateId(),
                stt: currentStt,
                landType: this.filterLandType || 'ONT',
                commune: communeName,
                subUnit: subUnit,
                roadFrom: roadFrom,
                roadTo: roadTo,
                vt1: vt1,
                vt2: vt2,
                vt3: vt3,
                vt4: vt4
              };
              importedData.push(landPriceData);
            }
          }

          if (importedData.length === 0) {
            showError('Không tìm thấy dữ liệu hợp lệ trong file Excel');
            return;
          }

          const confirmed = await showConfirm(
            `Tìm thấy ${importedData.length} bản ghi từ ${totalSheets} sheet (xã).\n\n` +
            `Dữ liệu sẽ được:\n` +
            `• Thêm mới nếu chưa tồn tại\n` +
            `• Cập nhật nếu đã tồn tại (giữ nguyên ID)\n\n` +
            `Bạn có muốn tiếp tục?`
          );
          
          if (!confirmed) { return;}

          if (window.ExcelLoadingModal) {
            window.ExcelLoadingModal.show('Đang nhập Excel...', 'Chuẩn bị xử lý dữ liệu...');
            window.ExcelLoadingModal.updateProgress(5);
          }

          let addedCount = 0;
          let updatedCount = 0;
          
          for (let idx = 0; idx < importedData.length; idx++) {
            const item = importedData[idx];
            let existingItem = null;
            
            if (item.id && item.id.startsWith('lp_')) {
              existingItem = window.landPriceManager.getLandPriceById(item.id);
            }
            
            if (!existingItem) {
              existingItem = window.landPriceManager.findByAttributes(
                item.landType,
                item.commune,
                item.stt,
                item.subUnit,
                item.roadFrom,
                item.roadTo
              );
            }
            
            if (existingItem) {
              await window.landPriceManager.updateLandPrice(existingItem.id, item);
              updatedCount++;
            } else {
              await window.landPriceManager.addLandPrice(item);
              addedCount++;
            }

            if ((idx + 1) % 10 === 0 || idx === importedData.length - 1) {
              if (window.ExcelLoadingModal && window.ExcelLoadingModal.isAborted()) { return;}
              const progress = 5 + Math.floor(((idx + 1) / importedData.length) * 90);
              if (window.ExcelLoadingModal) {
                window.ExcelLoadingModal.updateProgress(progress);
                window.ExcelLoadingModal.updateMessage(
                  'Đang nhập dữ liệu...',
                  `Đã xử lý: ${idx + 1}/${importedData.length} bản ghi (Thêm: ${addedCount}, Cập nhật: ${updatedCount})`
                );
              }
            }
          }
          
          if (window.ExcelLoadingModal && window.ExcelLoadingModal.isAborted()) { return;}

          if (window.ExcelLoadingModal) {
            window.ExcelLoadingModal.updateMessage('Hoàn thành!', 'Đã nhập dữ liệu thành công');
            window.ExcelLoadingModal.updateProgress(100);
          }

          const message = `✅ Đã nhập ${importedData.length} bản ghi:\n` +
                        `• Thêm mới: ${addedCount}\n` +
                        `• Cập nhật: ${updatedCount}`;
          
          if (window.ExcelLoadingModal) {
            setTimeout(() => {
              window.ExcelLoadingModal.hide();
              showSuccess(message);
              this.renderList();
            }, 500);
          } else {
            showSuccess(message);
            this.renderList();
          }
        } catch (error) {
          if (window.ExcelLoadingModal) window.ExcelLoadingModal.hide();
          if (error.name !== 'AbortError' && !(window.ExcelLoadingModal && window.ExcelLoadingModal.isAborted())) {
            console.error('Error parsing Excel:', error);
            showError('Lỗi khi đọc file Excel: ' + error.message);
          }
        }
      };
      reader.readAsArrayBuffer(file);
    } catch (error) {
      if (error.name !== 'AbortError' && !(window.ExcelLoadingModal && window.ExcelLoadingModal.isAborted())) {
        console.error('Error importing Excel:', error);
        showError('Lỗi khi nhập Excel: ' + error.message);
      }
    }
  }

  copyLandPriceId(id) {
    if (!id) return;
    if (window._landPriceRefSelectMode) {return;}
    navigator.clipboard.writeText(id).then(() => {
      showSuccess('Đã copy ID giá đất');
    }).catch(err => {
      const tempInput = document.createElement('input');
      tempInput.value = id;
      document.body.appendChild(tempInput);
      tempInput.select();
      document.execCommand('copy');
      document.body.removeChild(tempInput);
      showSuccess('Đã copy ID giá đất');
    });
  }

  updateSelectedItemsList() {
    const listContainer = document.getElementById('selectedLandPricesList');
    if (!listContainer || !window._landPriceRefTargetInput) return;
    
    try {
      const landPrices = JSON.parse(window._landPriceRefTargetInput.dataset.landPriceData || '[]');
      if (landPrices.length === 0) {
        listContainer.innerHTML = '<div style="color: var(--text-secondary); padding: 4px;">Chưa chọn vị trí nào</div>';
        return;
      }
      
      listContainer.innerHTML = landPrices.map((lp) => {
        const text = this.getLandPriceDescription(lp);
        const position = lp.position || 1;
        return `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 4px 6px; background: var(--bg-secondary); border-radius: 4px; margin-bottom: 4px;">
            <span style="flex: 1;">Vị trí ${position}: ${text}</span>
            <button onclick="window.landPriceUI.removeSelectedItemByPosition(${position})" style="padding: 2px 6px; background: var(--accent-red); color: dark; border: none; border-radius: 3px; cursor: pointer; font-size: 0.8em;" title="Xóa">✕</button>
          </div>
        `;
      }).join('');
    } catch (e) {
      console.error('Error updating selected items list:', e);
    }
  }

  removeSelectedItemByPosition(position) {
    if (!window._landPriceRefTargetInput) return;
    
    try {
      let landPrices = JSON.parse(window._landPriceRefTargetInput.dataset.landPriceData || '[]');
      landPrices = landPrices.filter(lp => lp.position !== position);
      window._landPriceRefTargetInput.dataset.landPriceData = JSON.stringify(landPrices);
      const dataToSave = landPrices.map(lp => ({ id: lp.id, position: lp.position }));
      window._landPriceRefTargetInput.value = JSON.stringify(dataToSave);
      const inputId = window._landPriceRefTargetInput.id;
      const displayContainer = document.getElementById(`${inputId}_display`);
      if (displayContainer) {
        if (landPrices.length === 0) {
          displayContainer.innerHTML = '<span class="land-price-ref-placeholder" style="color: var(--text-secondary); font-size: 0.8em;">Click để chọn từ bảng giá đất...</span>';
        } else {
          const chipsHtml = landPrices.map((lp) => {
            const text = window.landPriceUI.getLandPriceDescription(lp);
            const pos = lp.position || 1;
            
            return `
              <div class="land-price-chip" style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; background: #028d8d; color: white; border-radius: 12px; font-size: 0.75em; max-width: 100%;">
                <span style="font-weight: 600;">VT${pos}:</span>
                <span style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${text}">${text}</span>
                <button 
                  onclick="event.stopPropagation(); window.removeLandPriceChipByPosition('${inputId}', ${pos})" 
                  style="background: rgba(255,255,255,0.3); border: none; color: white; width: 16px; height: 16px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 0.9em; padding: 0; line-height: 1;"
                  title="Xóa vị trí này"
                >×</button>
              </div>
            `;
          }).join('');
          displayContainer.innerHTML = chipsHtml;
        }
      }
      window._landPriceRefTargetInput.dispatchEvent(new Event('change', { bubbles: true }));
      this.updateSelectedItemsList();
    } catch (e) {
      console.error('Error removing selected item:', e);
    }
  }

  removeSelectedItem(index) {
    if (!window._landPriceRefTargetInput) return;
    try {
      let landPrices = JSON.parse(window._landPriceRefTargetInput.dataset.landPriceData || '[]');
      const position = landPrices[index]?.position;
      if (position) {this.removeSelectedItemByPosition(position);}
    } catch (e) {
      console.error('Error removing selected item:', e);
    }
  }
  finishSelection() {this.hide();}
}

if (typeof window !== 'undefined') {window.landPriceUI = new LandPriceUI();}
window.getLandPriceDescription = function(lp) {
  const parts = [];
  if (lp.subUnit && lp.subUnit.trim()) parts.push(lp.subUnit);
  if (lp.roadFrom && lp.roadFrom.trim() && lp.roadFrom !== '-') parts.push(`từ ${lp.roadFrom}`);
  if (lp.roadTo && lp.roadTo.trim() && lp.roadTo !== '-') parts.push(`đến ${lp.roadTo}`);
  if (parts.length > 0) return parts.join(' ');
  const landType = lp.landType || '';
  const isRiceLand = ['LUK', 'LUA', 'LUC'].includes(landType.toUpperCase());
  return isRiceLand ? 'Đất NN' : landType;
};