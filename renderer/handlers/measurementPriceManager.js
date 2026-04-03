(function() {
  class MeasurementPriceManager {
    constructor() {
      this.priceData = null;
    }

    async init() {
      await this.loadPriceData();
      this.render();
    }

    async loadPriceData() {
      try {
        const response = await fetch('renderer/config/measurement_prices.json');
        this.priceData = await response.json();
      } catch (error) {
        console.error('Failed to load measurement price data:', error);
        this.priceData = null;
      }
    }

    render() {
      let modal = document.getElementById('measurementPriceModal');
      
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'measurementPriceModal';
        modal.className = 'mp-modal';
        document.body.appendChild(modal);
      }

      modal.innerHTML = `
        <div class="mp-overlay" onclick="window.measurementPriceManager.close()"></div>
        <div class="mp-container">
          <div class="mp-header">
            <h2>📏 Quản lý giá đo đạc</h2>
            <button class="mp-close" onclick="window.measurementPriceManager.close()">&times;</button>
          </div>
          
          <div class="mp-toolbar">
            <button class="mp-btn mp-btn-add" onclick="window.measurementPriceManager.openFormModal()">
              <span class="mp-btn-icon">➕</span>
              <span class="mp-btn-text">Thêm</span>
            </button>
          </div>
          
          <div class="mp-body">
            <div class="mp-table-wrapper">
              <table class="mp-table">
                <thead>
                  <tr>
                    <th class="mp-sticky-col">Địa bàn</th>
                    <th class="mp-sticky-col-2">HSKV</th>
                    <th>< 100m²</th>
                    <th>100m²-300m²</th>
                    <th>300m²-500m²</th>
                    <th>500m²-1000m²</th>
                    <th>1000m²-3000m²</th>
                    <th>3000m²-1ha</th>
                    <th>1ha-10ha</th>
                    <th>10ha-50ha</th>
                    <th>50ha-100ha</th>
                    <th>100ha-500ha</th>
                    <th>500ha-1000ha</th>
                    <th class="mp-action-col">Thao tác</th>
                  </tr>
                </thead>
                <tbody id="mpTableBody">
                  <tr><td colspan="14" class="mp-loading">Đang tải...</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      modal.style.display = 'block';
      this.renderTable();
    }

    renderTable() {
      const tbody = document.getElementById('mpTableBody');
      if (!tbody || !this.priceData || !this.priceData.areas) {
        if (tbody) {
          tbody.innerHTML = '<tr><td colspan="14" class="mp-empty">Không có dữ liệu</td></tr>';
        }
        return;
      }

      const rows = this.priceData.areas.map(area => `
        <tr>
          <td class="mp-sticky-col mp-area-name">${area.name}</td>
          <td class="mp-sticky-col-2">${area.HSKV}</td>
          <td>${this.formatCurrency(area.prices.SLA)}</td>
          <td>${this.formatCurrency(area.prices.SLB)}</td>
          <td>${this.formatCurrency(area.prices.SLC)}</td>
          <td>${this.formatCurrency(area.prices.SLD)}</td>
          <td>${this.formatCurrency(area.prices.SLE)}</td>
          <td>${this.formatCurrency(area.prices.SLF)}</td>
          <td>${this.formatCurrency(area.prices.SLG)}</td>
          <td>${this.formatCurrency(area.prices.SLH)}</td>
          <td>${this.formatCurrency(area.prices.SLQ)}</td>
          <td>${this.formatCurrency(area.prices.SLK)}</td>
          <td>${this.formatCurrency(area.prices.SLO)}</td>
          <td class="mp-action-col">
            <button class="mp-btn-edit" onclick="window.measurementPriceManager.openFormModal('${area.name}')" title="Sửa">✏️</button>
            <button class="mp-btn-delete" onclick="window.measurementPriceManager.confirmDelete('${area.name}')" title="Xóa">🗑️</button>
          </td>
        </tr>
      `).join('');

      tbody.innerHTML = rows;
    }

    close() {
      const modal = document.getElementById('measurementPriceModal');
      if (modal) {
        modal.style.display = 'none';
      }
    }

    openFormModal(areaName = null) {
      console.log('openFormModal called with:', areaName);
      const isEdit = !!areaName;
      const area = isEdit ? this.priceData.areas.find(a => a.name === areaName) : null;
      console.log('isEdit:', isEdit, 'area:', area);

      let formModal = document.getElementById('mpFormModal');
      if (!formModal) {
        formModal = document.createElement('div');
        formModal.id = 'mpFormModal';
        formModal.className = 'mp-form-modal';
        document.body.appendChild(formModal);
        console.log('Created new form modal');
      } else {
        console.log('Using existing form modal');
      }

      const formHTML = `
        <div class="mp-form-container">
          <div class="mp-form-header">
            <h3>${isEdit ? '✏️ Chỉnh sửa địa bàn' : '➕ Thêm địa bàn mới'}</h3>
            <button class="mp-form-close" onclick="window.measurementPriceManager.closeForm()">&times;</button>
          </div>
          
          <div class="mp-form-body">
            <form id="mpForm">
              <div class="mp-form-section">
                <div class="mp-form-group">
                  <label class="mp-form-label">Tên địa bàn <span class="mp-required">*</span></label>
                  <input type="text" id="mpFormName" class="mp-form-input" 
                         placeholder="VD: xã Ea Knốp" 
                         value="${isEdit ? area.name : ''}" 
                         ${isEdit ? 'readonly' : ''} required />
                </div>
                
                <div class="mp-form-group">
                  <label class="mp-form-label">Hệ số khu vực (HSKV) <span class="mp-required">*</span></label>
                  <input type="number" step="0.1" id="mpFormHSKV" class="mp-form-input" 
                         placeholder="VD: 1.0" 
                         value="${isEdit ? area.HSKV : ''}" required />
                </div>
              </div>

              <div class="mp-form-section">
                <h4 class="mp-form-section-title">Bảng giá theo diện tích</h4>
                <div class="mp-form-prices">
                  ${this.renderPriceFormFields(area)}
                </div>
              </div>
              
              <div class="mp-form-footer">
                <button type="button" class="mp-form-btn mp-form-btn-cancel" onclick="window.measurementPriceManager.closeForm()">Hủy</button>
                <button type="submit" class="mp-form-btn mp-form-btn-save">${isEdit ? '💾 Cập nhật' : '➕ Thêm mới'}</button>
              </div>
            </form>
          </div>
        </div>
      `;
      
      console.log('Setting form HTML, length:', formHTML.length);
      formModal.innerHTML = formHTML;
      formModal.style.display = 'flex';
      formModal.style.position = 'fixed';
      formModal.style.top = '50%';
      formModal.style.left = '50%';
      formModal.style.transform = 'translate(-50%, -50%)';
      formModal.style.width = '90%';
      formModal.style.maxWidth = '700px';
      formModal.style.zIndex = '9999999';
      formModal.style.background = 'transparent';
      
      console.log('Form modal display set to flex with inline styles');

      const form = document.getElementById('mpForm');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveArea(isEdit, areaName);
      });
    }

    closeForm() {
      const formModal = document.getElementById('mpFormModal');
      if (formModal) {
        formModal.style.display = 'none';
      }
    }


    renderPriceFormFields(area) {
      const priceRanges = [
        { id: 'SLA', label: 'Dưới 100m²', icon: '🟢' },
        { id: 'SLB', label: '100m²-300m²', icon: '🟢' },
        { id: 'SLC', label: '300m²-500m²', icon: '🟡' },
        { id: 'SLD', label: '500m²-1000m²', icon: '🟡' },
        { id: 'SLE', label: '1000m²-3000m²', icon: '🟠' },
        { id: 'SLF', label: '3000m²-1ha', icon: '🟠' },
        { id: 'SLG', label: '1ha-10ha', icon: '🔴' },
        { id: 'SLH', label: '10ha-50ha', icon: '🔴' },
        { id: 'SLQ', label: '50ha-100ha', icon: '🟣' },
        { id: 'SLK', label: '100ha-500ha', icon: '🟣' },
        { id: 'SLO', label: '500ha-1000ha', icon: '⚫' }
      ];

      return priceRanges.map(range => `
        <div class="mp-form-price-item">
          <label class="mp-form-price-label">
            <span class="mp-form-price-icon">${range.icon}</span>
            ${range.label}
          </label>
          <input type="text" id="mpForm_${range.id}" class="mp-form-input mp-form-price-input" 
                 value="${area ? (area.prices[range.id] || 0) : ''}" 
                 placeholder="0" />
        </div>
      `).join('');
    }

    async saveArea(isEdit, oldAreaName) {
      try {
        const nameInput = document.getElementById('mpFormName');
        const hskvInput = document.getElementById('mpFormHSKV');
        const areaName = nameInput.value.trim();
        const hskv = parseFloat(hskvInput.value);

        if (!areaName) {
          window.notificationManager?.error('Vui lòng nhập tên địa bàn');
          nameInput.focus();
          return;
        }

        if (!hskv || hskv <= 0) {
          window.notificationManager?.error('Vui lòng nhập hệ số khu vực hợp lệ');
          hskvInput.focus();
          return;
        }

        if (!isEdit || areaName !== oldAreaName) {
          const exists = this.priceData.areas.some(a => a.name === areaName);
          if (exists) {
            window.notificationManager?.error('Địa bàn này đã tồn tại');
            nameInput.focus();
            return;
          }
        }

        const prices = {};
        const priceIds = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLK', 'SLO'];
        priceIds.forEach(id => {
          const input = document.getElementById(`mpForm_${id}`);
          if (input) {
            const value = input.value.replace(/,/g, '');
            prices[id] = parseInt(value) || 0;
          }
        });

        if (isEdit) {
          const area = this.priceData.areas.find(a => a.name === oldAreaName);
          if (area) {
            area.name = areaName;
            area.HSKV = hskv;
            area.prices = prices;
          }
        } else {
          this.priceData.areas.push({
            name: areaName,
            HSKV: hskv,
            prices: prices
          });
        }

        const measurementPricesPath = 'renderer/config/measurement_prices.json';
        await window.ipcRenderer.invoke('write-json-file', {
          path: measurementPricesPath,
          data: this.priceData
        });

        window.notificationManager?.success(isEdit ? 'Đã cập nhật địa bàn!' : 'Đã thêm địa bàn mới!');
        this.closeForm();
        this.renderTable();

      } catch (error) {
        console.error('Failed to save area:', error);
        window.notificationManager?.error('Lỗi khi lưu: ' + error.message);
      }
    }

    async confirmDelete(areaName) {
      console.log('confirmDelete called for:', areaName);
      console.log('showConfirm available?', typeof showConfirm);
      console.log('window.notificationManager?', window.notificationManager);
      
      const confirmed = await new Promise((resolve) => {
        if (typeof showConfirm === 'function') {
          console.log('Using showConfirm');
          showConfirm(
            `Bạn có chắc muốn xóa địa bàn "${areaName}"?\n\nDữ liệu sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
            () => resolve(true),
            () => resolve(false)
          );
        } else if (window.notificationManager && typeof window.notificationManager.confirm === 'function') {
          console.log('Using window.notificationManager.confirm');
          window.notificationManager.confirm(
            `Bạn có chắc muốn xóa địa bàn "${areaName}"?\n\nDữ liệu sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
            () => resolve(true),
            () => resolve(false)
          );
        } else {
          console.log('Using native confirm');
          resolve(confirm(`Bạn có chắc muốn xóa địa bàn "${areaName}"?`));
        }
      });
      
      console.log('Confirmed?', confirmed);
      if (confirmed) {
        await this.deleteArea(areaName);
      }
    }

    closeConfirm() {}

    async deleteArea(areaName) {
      try {
        const index = this.priceData.areas.findIndex(a => a.name === areaName);
        if (index === -1) return;

        this.priceData.areas.splice(index, 1);

        const measurementPricesPath = 'renderer/config/measurement_prices.json';
        await window.ipcRenderer.invoke('write-json-file', {
          path: measurementPricesPath,
          data: this.priceData
        });

        window.notificationManager?.success('Đã xóa địa bàn!');
        this.renderTable();

      } catch (error) {
        console.error('Failed to delete area:', error);
        window.notificationManager?.error('Lỗi khi xóa: ' + error.message);
      }
    }

    formatCurrency(value) {
      if (!value) return '0';
      return new Intl.NumberFormat('vi-VN').format(value);
    }

    calculatePaymentValue(addressD, areaData) {
      if (!this.priceData || !this.priceData.areas) {
        console.warn('Price data not loaded');
        return null;
      }

      const wardName = this.extractWardName(addressD);
      const areaInfo = this.priceData.areas.find(area => 
        wardName && wardName.includes(area.name)
      );

      if (!areaInfo) {
        console.warn('Area not found for address:', addressD, 'wardName:', wardName);
        return null;
      }

      let totalValue = 0;
      const priceDetails = {};
      const priceRanges = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLK', 'SLO'];

      priceRanges.forEach(rangeId => {
        const quantity = parseFloat(areaData[rangeId] || 0);
        const unitPrice = areaInfo.prices[rangeId] || 0;
        const value = quantity * unitPrice;
        
        if (quantity > 0) {
          totalValue += value;
          priceDetails[`${rangeId}VND`] = unitPrice;
          priceDetails[`${rangeId}TXT`] = this.formatCurrency(unitPrice);
        }
      });

      return {
        GTTT: totalValue,
        GTTTTXT: this.formatCurrency(totalValue),
        HSKV: areaInfo.HSKV,
        prices: priceDetails
      };
    }

    extractWardName(address) {
      if (!address) return null;
      const match = address.match(/(xã|phường)\s+([^,]+)/i);
      if (match) {
        return match[0].trim();
      }
      
      return address;
    }

    calculateTotalArea(areaData) {
      const ranges = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLK', 'SLO'];
      return ranges.reduce((sum, rangeId) => {
        return sum + (parseFloat(areaData[rangeId] || 0));
      }, 0);
    }

    autoCalculateOnChange(formData) {
      const addressD = formData.AddressD || formData.Diachidat;
      if (!addressD) return null;

      const areaData = {
        SLA: formData.SLA,
        SLB: formData.SLB,
        SLC: formData.SLC,
        SLD: formData.SLD,
        SLE: formData.SLE,
        SLF: formData.SLF,
        SLG: formData.SLG,
        SLH: formData.SLH,
        SLQ: formData.SLQ,
        SLK: formData.SLK,
        SLO: formData.SLO
      };

      const result = this.calculatePaymentValue(addressD, areaData);
      if (result) {
        result.Tong_st = this.calculateTotalArea(areaData);
        result.Tong_stTXT = this.formatCurrency(result.Tong_st);
      }

      return result;
    }
  }

  if (typeof window !== 'undefined') {
    window.MeasurementPriceManager = MeasurementPriceManager;
    window.measurementPriceManager = new MeasurementPriceManager();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { MeasurementPriceManager };
  }
})();
