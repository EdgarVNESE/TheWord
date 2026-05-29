(function() {
  class MeasurementPriceManager {
    constructor() {
      this.priceData = null;
      this.addressData = [];
      this.selectedMainProvince = '';
    }

    async init() {
      await Promise.all([this.loadPriceData(), this.loadAddressData()]);
      this.render();
    }

    async loadPriceData() {
      try {
        this.priceData = await window.ipcRenderer.invoke('measurement-price-read');
        this.normalizePriceData();
      } catch (error) {
        console.error('Failed to load measurement price data:', error);
        this.priceData = { priceRanges: [], provinces: [] };
      }
    }

    async loadAddressData() {
      try {
        if (window.ipcRenderer?.invoke) {
          this.addressData = await window.ipcRenderer.invoke('address-read');
        } else {
          this.addressData = [];
        }
      } catch (error) {
        console.error('Failed to load address data:', error);
        this.addressData = [];
      }
    }

    normalizePriceData() {
      if (!this.priceData) {
        this.priceData = { priceRanges: [], provinces: [] };
        return;
      }

      if (Array.isArray(this.priceData.areas)) {
        this.priceData = {
          priceRanges: this.priceData.priceRanges || [],
          provinces: [{ name: 'tỉnh Đắk Lắk', areas: this.priceData.areas }]
        };
        return;
      }

      this.priceData.priceRanges = this.priceData.priceRanges || [];
      this.priceData.provinces = Array.isArray(this.priceData.provinces) ? this.priceData.provinces : [];
      this.priceData.provinces.forEach(province => {
        province.areas = Array.isArray(province.areas) ? province.areas : [];
      });
    }

    getAllAreas() {
      return (this.priceData?.provinces || []).flatMap(province => {
        const provinceName = province?.name || '';
        return (province?.areas || []).map(area => ({ ...area, province: area.province || provinceName }));
      });
    }

    getMainProvinceOptions() {
      const allowed = new Set((this.priceData?.provinces || []).map(province => province?.name).filter(Boolean));
      return (this.addressData || []).map(province => province?.name).filter(name => name && allowed.has(name));
    }

    getFormProvinceOptions() {
      return (this.addressData || []).map(province => province?.name).filter(Boolean);
    }

    getWardOptions(provinceName) {
      const province = (this.addressData || []).find(item => item?.name === provinceName);
      return (province?.wards || []).map(ward => ward?.name).filter(Boolean);
    }

    findArea(areaName) {
      return this.getAllAreas().find(area => area.name === areaName) || null;
    }

    findProvinceForArea(areaName) {
      for (const province of this.priceData?.provinces || []) {
        if ((province.areas || []).some(area => area.name === areaName)) {
          return province;
        }
      }
      return null;
    }

    ensureProvince(name) {
      let province = (this.priceData?.provinces || []).find(item => item.name === name);
      if (!province) {
        province = { name, areas: [] };
        this.priceData.provinces.push(province);
      }
      province.areas = Array.isArray(province.areas) ? province.areas : [];
      return province;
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
            <div class="mp-toolbar-filter">
              <label class="mp-form-label" for="mpMainProvince">Tỉnh</label>
              <select id="mpMainProvince" class="mp-form-input">
                <option value="">-- Chọn tỉnh --</option>
                ${this.getMainProvinceOptions().map(name => `<option value="${name}" ${this.selectedMainProvince === name ? 'selected' : ''}>${name}</option>`).join('')}
              </select>
            </div>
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
                  <tr><td colspan="14" class="mp-loading">Chọn tỉnh để xem dữ liệu</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      modal.style.display = 'block';
      const provinceSelect = document.getElementById('mpMainProvince');
      provinceSelect?.addEventListener('change', () => {
        this.selectedMainProvince = provinceSelect.value;
        this.renderTable(provinceSelect.value);
      });
      if (this.selectedMainProvince) {
        provinceSelect.value = this.selectedMainProvince;
        this.renderTable(this.selectedMainProvince);
      } else {
        this.renderTable('');
      }
    }

    renderTable(selectedProvince = '') {
      const tbody = document.getElementById('mpTableBody');
      const allAreas = this.getAllAreas();
      const filteredAreas = selectedProvince ? allAreas.filter(area => area.province === selectedProvince) : [];
      if (!tbody) return;
      if (!selectedProvince) {
        tbody.innerHTML = '<tr><td colspan="14" class="mp-empty">Chọn tỉnh để xem dữ liệu</td></tr>';
        return;
      }
      if (!filteredAreas.length) {
        tbody.innerHTML = '<tr><td colspan="14" class="mp-empty">Không có dữ liệu cho tỉnh đã chọn</td></tr>';
        return;
      }

      const rows = filteredAreas.map(area => `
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
      if (modal) {modal.style.display = 'none';}
    }

    openFormModal(areaName = null) {
      const isEdit = !!areaName;
      const area = isEdit ? this.findArea(areaName) : null;
      let formModal = document.getElementById('mpFormModal');
      if (!formModal) {
        formModal = document.createElement('div');
        formModal.id = 'mpFormModal';
        formModal.className = 'mp-form-modal';
        document.body.appendChild(formModal);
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
                  <label class="mp-form-label">Tìm tỉnh</label>
                  <input type="text" id="mpFormProvinceSearch" class="mp-form-input" placeholder="Nhập để tìm tỉnh..." autocomplete="off" />
                </div>
                <div class="mp-form-group">
                  <label class="mp-form-label">Tỉnh <span class="mp-required">*</span></label>
                  <select id="mpFormProvince" class="mp-form-input" ${isEdit ? 'disabled' : ''} required>
                    <option value="">-- Chọn tỉnh --</option>
                    ${this.getFormProvinceOptions().map(name => `<option value="${name}" ${(isEdit && (area.province === name || this.findProvinceForArea(area.name)?.name === name)) ? 'selected' : ''}>${name}</option>`).join('')}
                  </select>
                </div>
                
                <div class="mp-form-group">
                  <label class="mp-form-label">Tìm xã/phường</label>
                  <input type="text" id="mpFormWardSearch" class="mp-form-input" placeholder="Chọn tỉnh trước rồi nhập để tìm..." autocomplete="off" disabled />
                </div>
                <div class="mp-form-group">
                  <label class="mp-form-label">Xã/Phường <span class="mp-required">*</span></label>
                  <select id="mpFormWard" class="mp-form-input" ${isEdit ? 'disabled' : ''} required></select>
                </div>
                
                <div class="mp-form-group">
                  <label class="mp-form-label">Hệ số khu vực (HSKV) <span class="mp-required">*</span></label>
                  <input type="number" step="0.1" id="mpFormHSKV" class="mp-form-input" placeholder="VD: 1.0" value="${isEdit ? area.HSKV : ''}" required />
                </div>
              </div>

              <div class="mp-form-section">
                <h4 class="mp-form-section-title">Bảng giá theo diện tích</h4>
                <div class="mp-form-prices">${this.renderPriceFormFields(area)}</div>
              </div>
              
              <div class="mp-form-footer">
                <button type="button" class="mp-form-btn mp-form-btn-cancel" onclick="window.measurementPriceManager.closeForm()">Hủy</button>
                <button type="submit" class="mp-form-btn mp-form-btn-save">${isEdit ? '💾 Cập nhật' : '➕ Thêm mới'}</button>
              </div>
            </form>
          </div>
        </div>
      `;
      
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

      const provinceSelect = document.getElementById('mpFormProvince');
      const provinceSearch = document.getElementById('mpFormProvinceSearch');
      const wardSearch = document.getElementById('mpFormWardSearch');
      const wardSelect = document.getElementById('mpFormWard');
      const formProvinceOptions = this.getFormProvinceOptions();
      const provinceOptionsLower = formProvinceOptions.map(name => ({ name, lower: this.normalizeAddressText(name) }));
      const resetWardSelect = () => {
        if (!wardSelect) return;
        wardSelect.innerHTML = '<option value="">-- Chọn tỉnh trước --</option>';
        wardSelect.disabled = true;
        wardSelect.value = '';
        if (wardSearch) {
          wardSearch.value = '';
          wardSearch.disabled = true;
          wardSearch.placeholder = 'Chọn tỉnh trước rồi nhập để tìm...';
        }
      };
      const filterProvinceOptions = (term = '') => {
        if (!provinceSelect) return;
        const normalized = this.normalizeAddressText(term);
        const current = provinceSelect.value;
        provinceSelect.innerHTML = ['<option value="">-- Chọn tỉnh --</option>', ...provinceOptionsLower.filter(item => !normalized || item.lower.includes(normalized)).map(item => `<option value="${item.name}" ${current === item.name ? 'selected' : ''}>${item.name}</option>`)].join('');
        provinceSelect.value = current;
      };
      const refreshWardOptions = () => {
        if (!provinceSelect || !wardSelect) return;
        const selectedProvince = provinceSelect.value;
        if (!selectedProvince) {
          resetWardSelect();
          return;
        }
        const wards = this.getWardOptions(selectedProvince);
        const currentWard = wardSelect.value;
        const wardSearchTerm = this.normalizeAddressText(wardSearch?.value || '');
        const filteredWards = wards.filter(name => !wardSearchTerm || this.normalizeAddressText(name).includes(wardSearchTerm));
        wardSelect.innerHTML = ['<option value="">-- Chọn xã/phường --</option>', ...filteredWards.map(name => `<option value="${name}" ${currentWard === name ? 'selected' : ''}>${name}</option>`)].join('');
        wardSelect.disabled = false;
        if (wardSearch) {
          wardSearch.disabled = false;
          wardSearch.placeholder = `Tìm xã/phường của ${selectedProvince}...`;
        }
      };
      provinceSearch?.addEventListener('input', (e) => filterProvinceOptions(e.target.value));
      provinceSelect?.addEventListener('change', () => {
        resetWardSelect();
        refreshWardOptions();
      });
      wardSearch?.addEventListener('input', (e) => {
        if (!provinceSelect?.value) return;
        refreshWardOptions();
      });
      resetWardSelect();
      if (isEdit && provinceSelect?.value) {
        refreshWardOptions();
      }

      if (!isEdit) {
        provinceSelect.value = '';
        provinceSearch.value = '';
        resetWardSelect();
      }

      const form = document.getElementById('mpForm');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveArea(isEdit, areaName);
      });
    }

    closeForm() {
      const formModal = document.getElementById('mpFormModal');
      if (formModal) {formModal.style.display = 'none';}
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
          <input type="text" id="mpForm_${range.id}" class="mp-form-input mp-form-price-input" value="${area ? (area.prices[range.id] || 0) : ''}" placeholder="0" />
        </div>
      `).join('');
    }

    async saveArea(isEdit, oldAreaName) {
      try {
        const nameInput = document.getElementById('mpFormName');
        const hskvInput = document.getElementById('mpFormHSKV');
        const provinceSelect = document.getElementById('mpFormProvince');
        const wardSelect = document.getElementById('mpFormWard');
        const provinceName = provinceSelect?.value || '';
        const areaName = wardSelect?.value || '';
        const hskv = parseFloat(hskvInput.value);

        if (!provinceName) {
          window.notificationManager?.error('Vui lòng chọn tỉnh');
          provinceSelect?.focus();
          return;
        }

        if (!areaName) {
          window.notificationManager?.error('Vui lòng chọn xã/phường');
          wardSelect?.focus();
          return;
        }

        if (!hskv || hskv <= 0) {
          window.notificationManager?.error('Vui lòng nhập hệ số khu vực hợp lệ');
          hskvInput.focus();
          return;
        }

        if (!isEdit || areaName !== oldAreaName) {
          const exists = this.getAllAreas().some(a => a.name === areaName && a.province === provinceName);
          if (exists) {
            window.notificationManager?.error('Tỉnh và xã/phường này đã có dữ liệu, không thể thêm mới');
            wardSelect.focus();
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

        const targetProvince = this.ensureProvince(provinceName);

        if (isEdit) {
          const currentProvince = this.findProvinceForArea(oldAreaName);
          const area = this.findArea(oldAreaName);
          if (area) {
            if (currentProvince && currentProvince !== targetProvince) {
              currentProvince.areas = currentProvince.areas.filter(item => item.name !== oldAreaName);
              targetProvince.areas.push({ name: areaName, HSKV: hskv, prices });
            } else {
              area.name = areaName;
              area.HSKV = hskv;
              area.prices = prices;
            }
            area.province = provinceName;
          }
        } else {
          targetProvince.areas.push({ name: areaName, province: provinceName, HSKV: hskv, prices });
        }
        await window.ipcRenderer.invoke('measurement-price-write', this.priceData);
        window.notificationManager?.success(isEdit ? 'Đã cập nhật địa bàn!' : 'Đã thêm địa bàn mới!');
        this.closeForm();
        this.renderTable();
      } catch (error) {
        console.error('Failed to save area:', error);
        window.notificationManager?.error('Lỗi khi lưu: ' + error.message);
      }
    }

    async confirmDelete(areaName) {
      const confirmed = await new Promise((resolve) => {
        if (typeof showConfirm === 'function') {
          showConfirm(
            `Bạn có chắc muốn xóa địa bàn "${areaName}"?\n\nDữ liệu sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
            () => resolve(true),
            () => resolve(false)
          );
        } else if (window.notificationManager && typeof window.notificationManager.confirm === 'function') {
          window.notificationManager.confirm(
            `Bạn có chắc muốn xóa địa bàn "${areaName}"?\n\nDữ liệu sẽ bị xóa vĩnh viễn và không thể khôi phục.`,
            () => resolve(true),
            () => resolve(false)
          );
        } else {
          resolve(confirm(`Bạn có chắc muốn xóa địa bàn "${areaName}"?`));
        }
      });
      if (confirmed) {await this.deleteArea(areaName);}
    }

    closeConfirm() {}
    async deleteArea(areaName) {
      try {
        const province = this.findProvinceForArea(areaName);
        const areaIndex = province ? province.areas.findIndex(a => a.name === areaName) : -1;
        if (!province || areaIndex === -1) return;
        province.areas.splice(areaIndex, 1);
        await window.ipcRenderer.invoke('measurement-price-write', this.priceData);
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
      if (!this.priceData || !this.priceData.provinces) {
        console.warn('Price data not loaded');
        return null;
      }

      const addressInfo = this.extractAddressInfo(addressD);
      const provinceText = this.normalizeAddressText(addressInfo.province || addressInfo.provinceWithoutPrefix);
      const wardText = this.normalizeAddressText(addressInfo.ward || addressInfo.wardWithoutPrefix);
      const districtText = this.normalizeAddressText(addressInfo.district || addressInfo.districtWithoutPrefix);
      const areaInfo = this.getAllAreas().find(area => {
        if (!area?.name || !area?.province) return false;
        const areaProvinceText = this.normalizeAddressText(area.province);
        const areaWardText = this.normalizeAddressText(area.name);
        const provinceMatches = provinceText && (areaProvinceText === provinceText || areaProvinceText.includes(provinceText) || provinceText.includes(areaProvinceText));
        const wardMatches = wardText && (areaWardText === wardText || areaWardText.includes(wardText) || wardText.includes(areaWardText));
        const districtMatches = districtText && (districtText.includes(areaWardText) || areaWardText.includes(districtText));
        return provinceMatches && (wardMatches || districtMatches);
      });

      if (!areaInfo) {
        console.warn('Area not found for address:', addressD, 'parsed:', addressInfo);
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

      return {CTDV: totalValue, CTDVTXT: this.formatCurrency(totalValue), HSKV: areaInfo.HSKV, prices: priceDetails, areaName: areaInfo.name};
    }

    extractAddressInfo(address) {
      const empty = { province: '', provinceWithoutPrefix: '', district: '', districtWithoutPrefix: '', ward: '', wardWithoutPrefix: '' };
      if (!address) return empty;
      const text = String(address).trim();
      const provinceMatch = text.match(/(?:tỉnh|thành phố|TP\.?|TP)\s+([^,]+)/i);
      const districtMatch = text.match(/\b(huyện|quận|thị xã|thành phố)\s+([^,]+)/i);
      const wardMatch = text.match(/\b(xã|phường|thị trấn|thị xã|đặc khu)\s+([^,]+)/i);
      const province = provinceMatch ? provinceMatch[0].trim() : '';
      const provinceWithoutPrefix = provinceMatch ? provinceMatch[1].trim() : '';
      const district = districtMatch ? districtMatch[0].trim() : '';
      const districtWithoutPrefix = districtMatch ? districtMatch[2].trim() : '';
      const ward = wardMatch ? wardMatch[0].trim() : '';
      const wardWithoutPrefix = wardMatch ? wardMatch[2].trim() : '';
      return { province, provinceWithoutPrefix, district, districtWithoutPrefix, ward, wardWithoutPrefix };
    }

    normalizeAddressText(value) {
      return String(value || '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .replace(/[.,]/g, '')
        .trim();
    }

    calculateTotalArea(areaData) {
      const ranges = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLK', 'SLO'];
      return ranges.reduce((sum, rangeId) => {return sum + (parseFloat(areaData[rangeId] || 0));}, 0);
    }

    autoCalculateOnChange(formData) {
      const addressD = formData.Dchi_dat_m || formData.Dchi_dat_c;
      if (!addressD) return null;
      const areaData = {SLA: formData.SLA, SLB: formData.SLB, SLC: formData.SLC, SLD: formData.SLD,
        SLE: formData.SLE, SLF: formData.SLF, SLG: formData.SLG, SLH: formData.SLH, SLQ: formData.SLQ,
        SLK: formData.SLK, SLO: formData.SLO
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

  if (typeof module !== 'undefined' && module.exports) {module.exports = { MeasurementPriceManager };}
})();
