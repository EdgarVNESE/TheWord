(function() {
  const BaseModal = window.BaseModal;
  if (!BaseModal) {
    console.error('BaseModal not found');
    return;
  }

  class MeasurementPriceManager extends BaseModal {
    constructor() {
      super({
        modalId: 'measurementPriceModal',
        modalClass: 'measurement-price-modal',
        title: '📏 Quản lý giá đo đạc'
      });
      this.priceData = null;
    }

    async onInit() {
      await this.loadPriceData();
      this.renderPriceTable();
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

    getModalBodyHTML() {
      return `
        <div class="measurement-price-content">
          <div class="price-info-section">
            <h3>Thông tin giá đo đạc</h3>
            <p>Bảng giá đo đạc theo QĐ số 28 của tỉnh Đắk Lắk. Giá được tính tự động khi nhập địa chỉ và diện tích.</p>
          </div>
          
          <div class="price-table-section">
            <div style="overflow-x: auto;">
              <table class="price-table">
                <thead>
                  <tr>
                    <th style="min-width: 100px;">Địa bàn</th>
                    <th style="min-width: 80px;">Hệ số KV</th>
                    <th style="min-width: 100px;">Dưới 100m²</th>
                    <th style="min-width: 120px;">100-300m²</th>
                    <th style="min-width: 120px;">300-500m²</th>
                    <th style="min-width: 120px;">500-1000m²</th>
                    <th style="min-width: 120px;">1000-3000m²</th>
                    <th style="min-width: 120px;">3000m²-1ha</th>
                    <th style="min-width: 120px;">1ha-10ha</th>
                    <th style="min-width: 120px;">10ha-50ha</th>
                    <th style="min-width: 120px;">50ha-100ha</th>
                    <th style="min-width: 120px;">100ha-500ha</th>
                    <th style="min-width: 120px;">500ha-1000ha</th>
                  </tr>
                </thead>
                <tbody id="priceTableBody">
                  <tr><td colspan="13" style="text-align: center; padding: 20px;">Đang tải dữ liệu...</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="price-actions">
            <button class="btn-refresh" id="refreshPriceData">🔄 Làm mới</button>
            <button class="btn-close-modal" id="closePriceModal">Đóng</button>
          </div>
        </div>
      `;
    }

    setupCustomEventListeners() {
      const refreshBtn = this.querySelector('#refreshPriceData');
      const closeBtn = this.querySelector('#closePriceModal');

      if (refreshBtn) {
        this.addEventListener(refreshBtn, 'click', () => this.refreshData());
      }

      if (closeBtn) {
        this.addEventListener(closeBtn, 'click', () => this.hide());
      }
    }

    renderPriceTable() {
      const tbody = this.querySelector('#priceTableBody');
      if (!tbody || !this.priceData || !this.priceData.areas) {
        if (tbody) {
          tbody.innerHTML = '<tr><td colspan="13" style="text-align: center; padding: 20px;">Không có dữ liệu</td></tr>';
        }
        return;
      }

      const rows = this.priceData.areas.map(area => `
        <tr>
          <td><strong>${area.name}</strong></td>
          <td style="text-align: center;">${area.HSKV}</td>
          <td style="text-align: right;">${this.formatCurrency(area.prices.SLA)}</td>
          <td style="text-align: right;">${this.formatCurrency(area.prices.SLB)}</td>
          <td style="text-align: right;">${this.formatCurrency(area.prices.SLC)}</td>
          <td style="text-align: right;">${this.formatCurrency(area.prices.SLD)}</td>
          <td style="text-align: right;">${this.formatCurrency(area.prices.SLE)}</td>
          <td style="text-align: right;">${this.formatCurrency(area.prices.SLF)}</td>
          <td style="text-align: right;">${this.formatCurrency(area.prices.SLG)}</td>
          <td style="text-align: right;">${this.formatCurrency(area.prices.SLH)}</td>
          <td style="text-align: right;">${this.formatCurrency(area.prices.SLQ)}</td>
          <td style="text-align: right;">${this.formatCurrency(area.prices.SLK || area.prices.SLE)}</td>
          <td style="text-align: right;">${this.formatCurrency(area.prices.SLO)}</td>
        </tr>
      `).join('');

      tbody.innerHTML = rows;
    }

    async refreshData() {
      await this.loadPriceData();
      this.renderPriceTable();
    }

    formatCurrency(value) {
      if (!value) return '0';
      return new Intl.NumberFormat('vi-VN').format(value);
    }

    /**
     * Tính giá trị thanh toán dựa trên địa chỉ đất và số lượng thửa các phân khúc
     * @param {string} addressD - Địa chỉ thửa đất (xã/phường)
     * @param {Object} areaData - Object chứa số lượng thửa các phân khúc {SLA, SLB, SLC, ...}
     * @returns {Object} - {GTTT, HSKV, prices: {SLAVND, SLBVND, ...}}
     */
    calculatePaymentValue(addressD, areaData) {
      if (!this.priceData || !this.priceData.areas) {
        console.warn('Price data not loaded');
        return null;
      }

      // Tìm địa bàn từ địa chỉ
      const wardName = this.extractWardName(addressD);
      const areaInfo = this.priceData.areas.find(area => 
        wardName && wardName.includes(area.name)
      );

      if (!areaInfo) {
        console.warn('Area not found for address:', addressD, 'wardName:', wardName);
        return null;
      }

      // Tính giá trị thanh toán
      let totalValue = 0;
      const priceDetails = {};
      const priceRanges = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLK', 'SLO'];

      priceRanges.forEach(rangeId => {
        const quantity = parseFloat(areaData[rangeId] || 0); // Số lượng thửa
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

    /**
     * Trích xuất tên xã/phường từ địa chỉ
     */
    extractWardName(address) {
      if (!address) return null;
      
      // Tìm pattern "xã XXX" hoặc "phường XXX"
      const match = address.match(/(xã|phường)\s+([^,]+)/i);
      if (match) {
        return match[0].trim();
      }
      
      return address;
    }

    /**
     * Tính tổng số thửa từ các phân khúc
     */
    calculateTotalArea(areaData) {
      const ranges = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLK', 'SLO'];
      return ranges.reduce((sum, rangeId) => {
        return sum + (parseFloat(areaData[rangeId] || 0));
      }, 0);
    }

    /**
     * Tự động tính toán và cập nhật giá trị khi có thay đổi
     */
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

  // Export to window
  if (typeof window !== 'undefined') {
    window.MeasurementPriceManager = MeasurementPriceManager;
    window.measurementPriceManager = new MeasurementPriceManager();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { MeasurementPriceManager };
  }
})();
