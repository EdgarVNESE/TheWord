class LandPriceUI {
  constructor() {
    this.currentEditId = null;
    this.searchKeyword = '';
    this.filterLandType = '';
    this.filterCommune = '';
    this.landTypes = {};
    this.currentPage = 1;
    this.itemsPerPage = 10;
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
    const communeSelect = document.getElementById('communeFilter');
    this.filterCommune = communeSelect?.value || '';
    this.currentPage = 1;
    this.renderList();
  }

  render() {
    let modal = document.getElementById('landPriceModal');
    
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'landPriceModal';
      modal.className = 'land-price-modal';
      document.body.appendChild(modal);
    }

    const communes = this.filterLandType ? window.landPriceManager.getCommunesByLandType(this.filterLandType) : [];
    const communeFilterOptions = communes.map(commune => `<option value="${commune}">${commune}</option>`).join('');

    modal.innerHTML = `
      <div class="land-price-overlay" onclick="window.landPriceUI.hide()"></div>
      <div class="land-price-container">
        <div class="land-price-header">
          <h2 style="font-size: 1.1em;">📊 Giá đất</h2>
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
                <input 
                  type="text" 
                  id="landTypeSearchInput" 
                  placeholder="Tìm loại đất..." 
                  style="font-size: 0.85em; padding: 4px 8px; border: 2px solid var(--border-primary); border-radius: 6px; min-width: 150px; background: var(--bg-secondary); color: var(--text-primary);"
                  autocomplete="off"
                />
                <input type="hidden" id="landTypeFilter" value="${this.filterLandType}" />
                <div id="landTypeDropdown" class="searchable-dropdown" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: var(--bg-secondary); border: 2px solid var(--accent-blue); border-radius: 6px; max-height: 300px; overflow-y: auto; z-index: 1000; margin-top: 4px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);">
                  ${Object.entries(this.landTypes).map(([code, name]) => 
                    `<div class="dropdown-item" data-value="${code}" style="padding: 6px 10px; cursor: pointer; font-size: 0.85em; border-bottom: 1px solid var(--border-primary); transition: all 0.2s;">${code} - ${name}</div>`
                  ).join('')}
                </div>
              </div>
            </div>
            ${this.filterLandType ? `
            <div class="filter-group">
              <label style="font-size: 0.85em;">Xã:</label>
              <select id="communeFilter" onchange="window.landPriceUI.handleCommuneChange()" style="font-size: 0.85em;">
                <option value="">-- Tất cả xã --</option>
                ${communeFilterOptions}
              </select>
            </div>
            ` : ''}
          </div>
          <div class="action-row">
            <input type="text" id="landPriceSearch" placeholder="Tìm kiếm..." style="font-size: 0.85em;" onkeypress="if(event.key === 'Enter') window.landPriceUI.handleSearch()" />
            <button class="btn-search" onclick="window.landPriceUI.handleSearch()" style="font-size: 0.85em;">🔍</button>
            <button class="btn-import" onclick="window.landPriceUI.importData()" style="font-size: 0.85em;">📥 Nhập</button>
            <button class="btn-export" onclick="window.landPriceUI.exportData()" style="font-size: 0.85em;">📤 Xuất</button>
            <button class="btn-add" onclick="window.landPriceUI.openAddForm()" ${!this.filterLandType ? 'disabled' : ''} style="font-size: 0.85em;">➕ Thêm</button>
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
    
    if (this.filterLandType) {
      const landTypeName = this.landTypes[this.filterLandType] || this.filterLandType;
      const searchInput = document.getElementById('landTypeSearchInput');
      if (searchInput) searchInput.value = `${this.filterLandType} - ${landTypeName}`;
    }

    if (this.filterCommune) {
      const communeSelect = document.getElementById('communeFilter');
      if (communeSelect) communeSelect.value = this.filterCommune;
    }
    
    if (window._landPriceRefSelectMode) {
      this.updateSelectedItemsList();
    }
    
    this.renderList();
  }

  setupSearchableDropdown() {
    const searchInput = document.getElementById('landTypeSearchInput');
    const dropdown = document.getElementById('landTypeDropdown');
    const hiddenInput = document.getElementById('landTypeFilter');
    
    if (!searchInput || !dropdown) return;
    let isFirstInput = true;

    searchInput.addEventListener('focus', () => {
      dropdown.style.display = 'block';
      this.filterDropdownItems('');
      isFirstInput = true;
    });

    searchInput.addEventListener('input', (e) => {
      if (isFirstInput) {
        searchInput.value = e.data || '';
        hiddenInput.value = '';
        isFirstInput = false;
      }
      
      const searchTerm = e.target.value.toLowerCase();
      this.filterDropdownItems(searchTerm);
      dropdown.style.display = 'block';
    });

    dropdown.addEventListener('click', (e) => {
      const item = e.target.closest('.dropdown-item');
      if (item) {
        const value = item.dataset.value;
        const text = item.textContent;
        searchInput.value = text;
        hiddenInput.value = value;
        dropdown.style.display = 'none';
        this.handleLandTypeChange();
      }
    });

    document.addEventListener('click', (e) => {
      if (!searchInput.contains(e.target) && !dropdown.contains(e.target)) {
        dropdown.style.display = 'none';
      }
    });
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
      listContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <h3>Chưa có bảng giá cho ${landTypeName}</h3>
          <p>Nhấn "Thêm mới" để thêm bảng giá đất</p>
        </div>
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
        currentGroup = {
          mainStt: mainStt,
          items: []
        };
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
            return group.items.map((lp, index) => {
              const displayUnit = lp.subUnit ? lp.subUnit : lp.commune;
              const roadFromValue = lp.roadFrom?.trim();
              const hasRoadFromValue = roadFromValue && roadFromValue !== '-' && roadFromValue !== '';
              const roadToValue = lp.roadTo?.trim();
              const hasRoadToValue = roadToValue && roadToValue !== '-' && roadToValue !== '';
              
              const sttCell = index === 0 && group.items.length > 1 
                ? `<td rowspan="${group.items.length}" style="vertical-align: middle; font-weight: 600;">${group.mainStt}</td>`
                : (group.items.length === 1 ? `<td>${lp.stt || ''}</td>` : '');

              if (roadColumnsCount > 0 && !hasRoadFromValue && !hasRoadToValue) {
                return `
                <tr>
                  ${sttCell}
                  <td colspan="${1 + roadColumnsCount}" style="text-align: left;">${displayUnit || ''}</td>
                  <td>${lp.vt1 || ''}</td>
                  <td>${lp.vt2 || ''}</td>
                  <td>${lp.vt3 || ''}</td>
                  <td>${lp.vt4 || ''}</td>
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
                  <td style="text-align: left;">${displayUnit || ''}</td>
                  ${hasAnyRoadFrom ? `<td style="text-align: left;">${hasRoadFromValue ? lp.roadFrom : ''}</td>` : ''}
                  ${hasAnyRoadTo ? `<td style="text-align: left;">${hasRoadToValue ? lp.roadTo : ''}</td>` : ''}
                  <td>${lp.vt1 || ''}</td>
                  <td>${lp.vt2 || ''}</td>
                  <td>${lp.vt3 || ''}</td>
                  <td>${lp.vt4 || ''}</td>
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
          }).join('')}
        </tbody>
      </table>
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

  goToPage(page) {
    this.currentPage = page;
    this.renderList();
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
                <input type="text" name="vt1" value="${data?.vt1 || ''}" style="font-size: 0.9em;" />
              </div>
              <div class="form-group">
                <label style="font-size: 0.9em;">Giá VT2 (nghìn đồng/m²)</label>
                <input type="text" name="vt2" value="${data?.vt2 || ''}" style="font-size: 0.9em;" />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label style="font-size: 0.9em;">Giá VT3 (nghìn đồng/m²)</label>
                <input type="text" name="vt3" value="${data?.vt3 || ''}" style="font-size: 0.9em;" />
              </div>
              <div class="form-group">
                <label style="font-size: 0.9em;">Giá VT4 (nghìn đồng/m²)</label>
                <input type="text" name="vt4" value="${data?.vt4 || ''}" style="font-size: 0.9em;" />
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

    const communeSelect = formModal.querySelector('select[name="commune"]');
    const newCommuneInput = formModal.querySelector('#newCommuneInput');
    if (communeSelect && newCommuneInput) {
      communeSelect.addEventListener('change', (e) => {
        if (e.target.value === '__new__') {
          newCommuneInput.style.display = 'block';
          newCommuneInput.required = true;
        } else {
          newCommuneInput.style.display = 'none';
          newCommuneInput.required = false;
          newCommuneInput.value = '';
        }
      });
    }

    const form = document.getElementById('landPriceForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleSubmit(form);
    });
  }

  async handleSubmit(form) {
    const formData = new FormData(form);
    const data = {};
    
    formData.forEach((value, key) => {
      const trimmedValue = value.trim();
      if (trimmedValue || key === 'landType' || key === 'commune' || key === 'stt') {
        data[key] = trimmedValue;
      }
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
    if (!data.roadFrom) data.roadFrom = '';
    if (!data.roadTo) data.roadTo = '';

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

  handleSearch() {
    const searchInput = document.getElementById('landPriceSearch');
    this.searchKeyword = searchInput?.value.trim() || '';
    this.currentPage = 1;
    this.renderList();
  }

  closeForm() {
    const formModal = document.getElementById('landPriceFormModal');
    if (formModal) {
      formModal.style.display = 'none';
    }
    this.currentEditId = null;
  }

  hide() {
    const modal = document.getElementById('landPriceModal');
    if (modal) {
      modal.style.display = 'none';
    }
  }

  close() {
    const modal = document.getElementById('landPriceModal');
    if (modal) {
      modal.style.display = 'none';
    }
    this.searchKeyword = '';
    this.filterLandType = '';
    this.filterCommune = '';
    this.currentPage = 1;
  }

  async exportData() {
    try {
      const allData = window.landPriceManager.getAllLandPrices();
      const dataStr = JSON.stringify(allData, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `land_prices_${new Date().getTime()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      showSuccess('Xuất dữ liệu thành công');
    } catch (error) {
      showError('Lỗi khi xuất dữ liệu: ' + error.message);
    }
  }

  async importData() {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json';
      
      input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = async (event) => {
          try {
            const importedData = JSON.parse(event.target.result);
            
            if (!Array.isArray(importedData)) {
              showError('File không đúng định dạng');
              return;
            }
            
            window.landPriceManager.landPrices = importedData;
            await window.landPriceManager.saveToStorage();
            
            showSuccess(`Nhập dữ liệu thành công!`);
            this.renderList();
          } catch (error) {
            showError('Lỗi khi đọc file: ' + error.message);
          }
        };
        
        reader.readAsText(file);
      };
      
      input.click();
    } catch (error) {
      showError('Lỗi khi nhập dữ liệu: ' + error.message);
    }
  }

  copyLandPriceId(id) {
    if (!id) return;
    
    if (window._landPriceRefSelectMode) {
      return;
    }
    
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
      
      listContainer.innerHTML = landPrices.map((lp, index) => {
        const parts = [];
        if (lp.subUnit) parts.push(lp.subUnit);
        if (lp.roadFrom && lp.roadFrom.trim() && lp.roadFrom !== '-') {
          parts.push(`đoạn từ ${lp.roadFrom}`);
        }
        if (lp.roadTo && lp.roadTo.trim() && lp.roadTo !== '-') {
          parts.push(`đến ${lp.roadTo}`);
        }
        const text = parts.join(' ');
        
        return `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 4px 6px; background: var(--bg-secondary); border-radius: 4px; margin-bottom: 4px;">
            <span style="flex: 1;">Vị trí ${index + 1}: ${text}</span>
            <button onclick="window.landPriceUI.removeSelectedItem(${index})" style="padding: 2px 6px; background: var(--accent-red); color: white; border: none; border-radius: 3px; cursor: pointer; font-size: 0.8em;" title="Xóa">✕</button>
          </div>
        `;
      }).join('');
    } catch (e) {
      console.error('Error updating selected items list:', e);
    }
  }

  removeSelectedItem(index) {
    if (!window._landPriceRefTargetInput) return;
    
    try {
      let landPrices = JSON.parse(window._landPriceRefTargetInput.dataset.landPriceData || '[]');
      landPrices.splice(index, 1);
      
      window._landPriceRefTargetInput.dataset.landPriceData = JSON.stringify(landPrices);
      const ids = landPrices.map(lp => lp.id);
      window._landPriceRefTargetInput.value = JSON.stringify(ids);
      
      const inputId = window._landPriceRefTargetInput.id;
      const displayTextarea = document.getElementById(`${inputId}_display`);
      if (displayTextarea) {
        if (landPrices.length === 0) {
          displayTextarea.value = '';
          displayTextarea.placeholder = 'Click để chọn từ bảng giá đất... (Nhấn Delete để xóa tất cả)';
        } else {
          const fullText = landPrices.map((lp, idx) => {
            const parts = [];
            if (lp.subUnit) parts.push(lp.subUnit);
            if (lp.roadFrom && lp.roadFrom.trim() && lp.roadFrom !== '-') {
              parts.push(`đoạn từ ${lp.roadFrom}`);
            }
            if (lp.roadTo && lp.roadTo.trim() && lp.roadTo !== '-') {
              parts.push(`đến ${lp.roadTo}`);
            }
            const text = parts.join(' ');
            return `Vị trí ${idx + 1}: ${text}`;
          }).join('\n');
          displayTextarea.value = fullText;
          displayTextarea.placeholder = `${landPrices.length} vị trí đã chọn. Click để thêm, Delete để xóa tất cả`;
        }
      }
      
      window._landPriceRefTargetInput.dispatchEvent(new Event('change', { bubbles: true }));
      this.updateSelectedItemsList();
    } catch (e) {
      console.error('Error removing selected item:', e);
    }
  }

  finishSelection() {
    this.hide();
  }
}

if (typeof window !== 'undefined') {
  window.landPriceUI = new LandPriceUI();
}
