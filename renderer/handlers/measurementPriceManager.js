(function() {
  const BaseModal = window.BaseModal || (typeof require !== 'undefined' ? require('../core/baseModal').BaseModal : null);

  class MeasurementPriceManager extends (BaseModal || class {}) {
    constructor() {
      super({
        modalId: 'measurementPriceModal',
        modalClass: 'mp-modal',
        title: '📏 Quản lý giá đo đạc'
      });
      this.priceData = null;
      this.dataLoaded = false;
      this.addressData = [];
      this.selectedMainProvince = '';
      this.highlightedAreaName = '';
      this.formModal = null;
    }

    async init() {
      this.injectScopedStyles();
      await Promise.all([this.loadPriceData(), this.loadAddressData()]);
      this.render();
    }

    injectScopedStyles() {
      const STYLE_ID = 'measurement-price-manager-scoped-styles';
      if (document.getElementById(STYLE_ID)) return;

      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.setAttribute('data-owner', 'measurementPriceManager');
      style.textContent = `
        .mp-modal .mp-overlay {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.58);
          backdrop-filter: blur(8px);
        }

        .mp-modal .mp-container {
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: min(96vw, 1440px);
          max-height: min(92vh, 980px);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          border-radius: 20px;
          background: #ffffff;
          box-shadow: 0 28px 80px rgba(15, 23, 42, 0.3);
          border: 1px solid rgba(148, 163, 184, 0.28);
        }

        .mp-modal .mp-container::before {
          content: '';
          position: absolute;
          inset: 0 0 auto 0;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,.65), transparent);
          pointer-events: none;
          z-index: 2;
        }

        .mp-modal .mp-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 16px 20px;
          background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
          color: #fff;
          flex: 0 0 auto;
          position: sticky;
          top: 0;
          z-index: 4;
          box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14);
        }

        .mp-modal .mp-header h2 {
          margin: 0;
          font-size: 1.05rem;
          font-weight: 700;
          letter-spacing: 0.2px;
        }

        .mp-modal .mp-close {
          width: 40px;
          height: 40px;
          border: 0;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.18);
          color: #fff;
          font-size: 1.6rem;
          line-height: 1;
          cursor: pointer;
          transition: transform .18s ease, background .18s ease;
        }

        .mp-modal .mp-close:hover { background: rgba(255,255,255,0.28); transform: rotate(90deg); }

        .mp-modal .mp-toolbar {
          display: flex;
          align-items: end;
          justify-content: space-between;
          gap: 16px;
          padding: 12px 18px;
          background: #f8fafc;
          border-bottom: 1px solid #e2e8f0;
          flex-wrap: wrap;
          position: sticky;
          top: 72px;
          z-index: 3;
          box-shadow: 0 6px 16px rgba(15, 23, 42, 0.06);
        }

        .mp-modal .mp-toolbar-filter {
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 260px;
          flex: 1;
        }

        .mp-modal .mp-form-label {
          font-size: 0.85rem;
          font-weight: 700;
          color: #334155;
        }

        .mp-modal .mp-form-input,
        .mp-form-modal .mp-form-input,
        .mp-form-modal .mp-combobox-input {
          width: 100%;
          padding: 10px 12px;
          border: 1.5px solid #cbd5e1;
          border-radius: 10px;
          background: #fff;
          color: #0f172a;
          font-size: 14px;
          transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
          box-sizing: border-box;
        }

        .mp-modal .mp-form-input:focus,
        .mp-form-modal .mp-form-input:focus,
        .mp-form-modal .mp-combobox-input:focus {
          outline: none;
          border-color: #4f46e5;
          box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.14);
        }

        .mp-modal .mp-form-input:disabled,
        .mp-form-modal .mp-form-input:disabled,
        .mp-form-modal .mp-combobox-input:disabled {
          background: #f1f5f9;
          color: #94a3b8;
          cursor: not-allowed;
        }

        .mp-modal .mp-btn,
        .mp-form-modal .mp-form-btn {
          border: 0;
          border-radius: 10px;
          cursor: pointer;
          font-weight: 700;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }

        .mp-modal .mp-btn:hover,
        .mp-form-modal .mp-form-btn:hover { transform: translateY(-1px); }

        .mp-modal .mp-btn-add {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 11px 16px;
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          color: #fff;
          box-shadow: 0 10px 22px rgba(16, 185, 129, 0.2);
        }

        .mp-modal .mp-body {
          flex: 1 1 auto;
          min-height: 0;
          overflow: hidden;
          background: #fff;
        }

        .mp-modal .mp-table-wrapper {
          height: 100%;
          overflow: auto;
          scrollbar-gutter: stable both-edges;
        }

        .mp-modal .mp-table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          min-width: 1540px;
        }

        .mp-modal .mp-table th,
        .mp-modal .mp-table td {
          border-bottom: 1px solid #e2e8f0;
          border-right: 1px solid #eef2f7;
          padding: 10px 8px;
          font-size: 13px;
          color: #0f172a;
          background: #fff;
          vertical-align: middle;
        }

        .mp-modal .mp-table thead th {
          position: sticky;
          top: 0;
          z-index: 2;
          background: #f8fafc;
          font-weight: 700;
          text-align: center;
          white-space: normal;
          line-height: 1.15;
          min-width: 92px;
          border-right: 1px solid #e2e8f0;
          padding-top: 12px;
          padding-bottom: 12px;
          vertical-align: middle;
          box-shadow: 0 1px 0 #e2e8f0;
        }

        .mp-modal .mp-table thead th:last-child,
        .mp-modal .mp-table td:last-child { border-right: 0; }

        .mp-modal .mp-sticky-col,
        .mp-modal .mp-sticky-col-2 {
          position: sticky;
          z-index: 3;
          background: #fff;
          white-space: nowrap;
          box-shadow: inset -1px 0 0 #e2e8f0;
        }

        .mp-modal .mp-sticky-col {
          left: 0;
          min-width: 160px;
          width: 160px;
          max-width: 160px;
        }

        .mp-modal .mp-sticky-col-2 {
          left: 160px;
          min-width: 80px;
          width: 80px;
          max-width: 80px;
          text-align: center;
        }

        .mp-modal .mp-sticky-col-2,
        .mp-modal .mp-sticky-col-2 * {
          font-weight: 700;
        }

        .mp-modal .mp-table th:nth-child(3),
        .mp-modal .mp-table td:nth-child(3),
        .mp-modal .mp-table th:nth-child(4),
        .mp-modal .mp-table td:nth-child(4),
        .mp-modal .mp-table th:nth-child(5),
        .mp-modal .mp-table td:nth-child(5),
        .mp-modal .mp-table th:nth-child(6),
        .mp-modal .mp-table td:nth-child(6),
        .mp-modal .mp-table th:nth-child(7),
        .mp-modal .mp-table td:nth-child(7),
        .mp-modal .mp-table th:nth-child(8),
        .mp-modal .mp-table td:nth-child(8),
        .mp-modal .mp-table th:nth-child(9),
        .mp-modal .mp-table td:nth-child(9),
        .mp-modal .mp-table th:nth-child(10),
        .mp-modal .mp-table td:nth-child(10),
        .mp-modal .mp-table th:nth-child(11),
        .mp-modal .mp-table td:nth-child(11),
        .mp-modal .mp-table th:nth-child(12),
        .mp-modal .mp-table td:nth-child(12),
        .mp-modal .mp-table th:nth-child(13),
        .mp-modal .mp-table td:nth-child(13),
        .mp-modal .mp-table th:nth-child(14),
        .mp-modal .mp-table td:nth-child(14) {
          min-width: 110px;
          text-align: center;
          padding-left: 6px;
          padding-right: 6px;
        }

        .mp-modal .mp-table th:nth-child(6),
        .mp-modal .mp-table td:nth-child(6),
        .mp-modal .mp-table th:nth-child(7),
        .mp-modal .mp-table td:nth-child(7) {
          min-width: 128px;
        }

        .mp-modal .mp-table th:nth-child(3),
        .mp-modal .mp-table th:nth-child(4),
        .mp-modal .mp-table th:nth-child(5),
        .mp-modal .mp-table th:nth-child(6),
        .mp-modal .mp-table th:nth-child(7),
        .mp-modal .mp-table th:nth-child(8),
        .mp-modal .mp-table th:nth-child(9),
        .mp-modal .mp-table th:nth-child(10),
        .mp-modal .mp-table th:nth-child(11),
        .mp-modal .mp-table th:nth-child(12),
        .mp-modal .mp-table th:nth-child(13),
        .mp-modal .mp-table th:nth-child(14) {
          box-shadow: inset -1px 0 0 #dbe4ee;
        }

        .mp-modal .mp-action-col { text-align: center; white-space: nowrap; }

        .mp-modal .mp-btn-edit,
        .mp-modal .mp-btn-delete {
          width: 34px;
          height: 34px;
          border: 0;
          border-radius: 8px;
          cursor: pointer;
          margin: 0 3px;
          background: #e2e8f0;
        }

        .mp-modal .mp-btn-delete { background: #fee2e2; }
        .mp-modal .mp-btn-edit:hover { background: #c7d2fe; }
        .mp-modal .mp-btn-delete:hover { background: #fecaca; }

        .mp-modal .mp-loading,
        .mp-modal .mp-empty {
          text-align: center;
          padding: 40px 16px;
          color: #64748b;
          font-style: italic;
        }

        .mp-modal .mp-row-highlight td {
          background: #ecfeff !important;
        }

        .mp-form-modal {
          position: fixed;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(15, 23, 42, 0.55);
          backdrop-filter: blur(8px);
        }

        .mp-form-modal .mp-form-container {
          width: min(92vw, 740px);
          max-height: 92vh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          border-radius: 18px;
          background: #fff;
          box-shadow: 0 24px 70px rgba(15, 23, 42, 0.3);
        }

        .mp-form-modal .mp-form-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 18px 20px;
          background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
          color: #fff;
        }

        .mp-form-modal .mp-form-header h3 {
          margin: 0;
          font-size: 1.02rem;
          font-weight: 700;
        }

        .mp-form-modal .mp-form-close {
          width: 38px;
          height: 38px;
          border: 0;
          border-radius: 999px;
          background: rgba(255,255,255,0.18);
          color: #fff;
          font-size: 1.6rem;
          cursor: pointer;
        }

        .mp-form-modal .mp-form-body {
          overflow: auto;
          padding: 18px 20px 20px;
          background: #fff;
        }

        .mp-form-modal .mp-form-section { display: grid; gap: 16px; }
        .mp-form-modal .mp-form-section + .mp-form-section { margin-top: 18px; }
        .mp-form-modal .mp-form-section-title { margin: 0; font-size: 0.95rem; font-weight: 800; color: #0f172a; }
        .mp-form-modal .mp-form-group { display: grid; gap: 6px; }
        .mp-form-modal .mp-required { color: #ef4444; }

        .mp-form-modal .mp-combobox { position: relative; }
        .mp-form-modal .mp-combobox-toggle {
          position: absolute;
          right: 10px;
          top: 50%;
          transform: translateY(-50%);
          border: 0;
          background: transparent;
          color: #64748b;
          cursor: pointer;
          padding: 4px;
        }
        .mp-form-modal .mp-combobox-dropdown {
          position: absolute;
          left: 0;
          right: 0;
          top: calc(100% + 6px);
          z-index: 1;
          display: none;
          max-height: 260px;
          overflow: auto;
          padding: 6px;
          border: 1px solid #cbd5e1;
          border-radius: 12px;
          background: #fff;
          box-shadow: 0 18px 40px rgba(15,23,42,.18);
        }
        .mp-form-modal .mp-combobox-dropdown.is-open { display: block; }
        .mp-form-modal .mp-combobox-option {
          width: 100%;
          text-align: left;
          border: 0;
          background: transparent;
          padding: 10px 12px;
          border-radius: 10px;
          cursor: pointer;
          color: #0f172a;
        }
        .mp-form-modal .mp-combobox-option.selected,
        .mp-form-modal .mp-combobox-option:hover { background: #eef2ff; }
        .mp-form-modal .mp-combobox-empty { padding: 12px; color: #64748b; text-align: center; }
        .mp-form-modal .mp-form-prices {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }
        .mp-form-modal .mp-form-price-item { display: grid; gap: 6px; }
        .mp-form-modal .mp-form-price-label { font-size: 0.82rem; font-weight: 700; color: #334155; display: flex; gap: 6px; align-items: center; }
        .mp-form-modal .mp-form-footer {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          padding: 16px 20px 20px;
          border-top: 1px solid #e2e8f0;
          background: #f8fafc;
        }
        .mp-form-modal .mp-form-btn-cancel { padding: 10px 16px; background: #e2e8f0; color: #0f172a; }
        .mp-form-modal .mp-form-btn-save { padding: 10px 16px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #fff; }

        @media (max-width: 900px) {
          .mp-modal .mp-container {
            width: 100vw;
            height: 100vh;
            max-height: 100vh;
            border-radius: 0;
          }

          .mp-modal .mp-header {
            padding: 12px 14px;
            gap: 10px;
          }

          .mp-modal .mp-toolbar {
            position: sticky;
            top: 64px;
            padding: 10px 12px;
          }

          .mp-modal .mp-toolbar-filter {
            min-width: 0;
            width: 100%;
          }

          .mp-modal .mp-table {
            min-width: 1320px;
          }

          .mp-modal .mp-table th,
          .mp-modal .mp-table td {
            padding: 8px 6px;
            font-size: 12px;
          }

          .mp-modal .mp-sticky-col {
            min-width: 140px;
            width: 140px;
            max-width: 140px;
          }

          .mp-modal .mp-sticky-col-2 {
            left: 140px;
            min-width: 70px;
            width: 70px;
            max-width: 70px;
          }

          .mp-modal .mp-table th:nth-child(3),
          .mp-modal .mp-table td:nth-child(3),
          .mp-modal .mp-table th:nth-child(4),
          .mp-modal .mp-table td:nth-child(4),
          .mp-modal .mp-table th:nth-child(5),
          .mp-modal .mp-table td:nth-child(5),
          .mp-modal .mp-table th:nth-child(6),
          .mp-modal .mp-table td:nth-child(6),
          .mp-modal .mp-table th:nth-child(7),
          .mp-modal .mp-table td:nth-child(7),
          .mp-modal .mp-table th:nth-child(8),
          .mp-modal .mp-table td:nth-child(8),
          .mp-modal .mp-table th:nth-child(9),
          .mp-modal .mp-table td:nth-child(9),
          .mp-modal .mp-table th:nth-child(10),
          .mp-modal .mp-table td:nth-child(10),
          .mp-modal .mp-table th:nth-child(11),
          .mp-modal .mp-table td:nth-child(11),
          .mp-modal .mp-table th:nth-child(12),
          .mp-modal .mp-table td:nth-child(12),
          .mp-modal .mp-table th:nth-child(13),
          .mp-modal .mp-table td:nth-child(13),
          .mp-modal .mp-table th:nth-child(14),
          .mp-modal .mp-table td:nth-child(14) {
            min-width: 96px;
          }

          .mp-form-modal .mp-form-container { width: 100vw; max-height: 100vh; border-radius: 0; }
          .mp-form-modal .mp-form-body { padding: 14px; }
          .mp-form-modal .mp-form-footer { padding: 14px; }
          .mp-form-modal .mp-form-prices { grid-template-columns: 1fr; }
        }

        body.dark-mode .mp-modal .mp-container,
        body.dark-mode .mp-form-modal .mp-form-container {
          background: #111827;
          border-color: rgba(148, 163, 184, 0.18);
        }
        body.dark-mode .mp-modal .mp-toolbar,
        body.dark-mode .mp-form-modal .mp-form-body,
        body.dark-mode .mp-form-modal .mp-form-footer { background: #0f172a; }
        body.dark-mode .mp-modal .mp-table th,
        body.dark-mode .mp-modal .mp-table td,
        body.dark-mode .mp-form-modal .mp-form-price-label,
        body.dark-mode .mp-form-modal .mp-form-section-title { color: #e2e8f0; }
        body.dark-mode .mp-modal .mp-table thead th { background: #111827; }
        body.dark-mode .mp-modal .mp-sticky-col,
        body.dark-mode .mp-modal .mp-sticky-col-2 { background: #111827; }
        body.dark-mode .mp-modal .mp-sticky-col-2 { color: #f8fafc; }
        body.dark-mode .mp-modal .mp-empty,
        body.dark-mode .mp-modal .mp-loading,
        body.dark-mode .mp-form-modal .mp-combobox-empty { color: #94a3b8; }
        body.dark-mode .mp-modal .mp-form-input,
        body.dark-mode .mp-form-modal .mp-form-input,
        body.dark-mode .mp-form-modal .mp-combobox-input {
          background: #0b1220;
          border-color: #334155;
          color: #e2e8f0;
        }
        body.dark-mode .mp-form-modal .mp-combobox-dropdown { background: #0b1220; border-color: #334155; }
      `;
      document.head.appendChild(style);
    }

    async loadPriceData() {
      try {
        this.priceData = await window.ipcRenderer.invoke('measurement-price-read');
        this.normalizePriceData();
        this.dataLoaded = true;
      } catch (error) {
        console.error('Failed to load measurement price data:', error);
        this.priceData = { priceRanges: [], provinces: [] };
        this.dataLoaded = true;
      }
    }

    async loadAddressData() {
      try {
        this.addressData = window.ipcRenderer?.invoke ? await window.ipcRenderer.invoke('address-read') : [];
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
        this.priceData = { priceRanges: this.priceData.priceRanges || [], provinces: [{ name: 'tỉnh Đắk Lắk', areas: this.priceData.areas }] };
        return;
      }
      this.priceData.priceRanges = this.priceData.priceRanges || [];
      this.priceData.provinces = Array.isArray(this.priceData.provinces) ? this.priceData.provinces : [];
      this.priceData.provinces.forEach(province => { province.areas = Array.isArray(province.areas) ? province.areas : []; });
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

    findAreaEntry(areaName) {
      for (const province of this.priceData?.provinces || []) {
        const area = (province.areas || []).find(item => item.name === areaName);
        if (area) return { area, province };
      }
      return null;
    }

    findProvinceForArea(areaName) {
      for (const province of this.priceData?.provinces || []) {
        if ((province.areas || []).some(area => area.name === areaName)) return province;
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

    async onInit() {}

    getModalBodyHTML() {
      return this.buildMainModalHTML();
    }

    render() {
      if (!BaseModal) {
        console.error('BaseModal is not available');
        return;
      }
      if (!this.modal) {
        this.createModal();
      }
      this.updateBody(this.buildMainModalHTML());
      this.setupEventListeners();
      this.show();
      const provinceSelect = this.querySelector('#mpMainProvince');
      if (provinceSelect) {
        provinceSelect.value = this.selectedMainProvince;
        this.renderTable(this.selectedMainProvince);
      } else {
        this.renderTable('');
      }
    }

    buildMainModalHTML() {
      return `
        <div class="mp-overlay"></div>
        <div class="mp-container">
          <div class="mp-header">
            <h2>📏 Quản lý giá đo đạc</h2>
            <button class="mp-close" type="button" onclick="window.measurementPriceManager.close()">&times;</button>
          </div>
          <div class="mp-toolbar">
            <div class="mp-toolbar-filter">
              <label class="mp-form-label" for="mpMainProvince">Tỉnh</label>
              <select id="mpMainProvince" class="mp-form-input">
                <option value="">-- Chọn tỉnh --</option>
                ${this.getMainProvinceOptions().map(name => `<option value="${name}" ${this.selectedMainProvince === name ? 'selected' : ''}>${name}</option>`).join('')}
              </select>
            </div>
            <button class="mp-btn mp-btn-add" type="button" id="mpOpenAddFormBtn">
              <span class="mp-btn-icon">➕</span><span class="mp-btn-text">Thêm</span>
            </button>
          </div>
          <div class="mp-body">
            <div class="mp-table-wrapper">
              <table class="mp-table">
                <thead>
                  <tr>
                    <th class="mp-sticky-col">Địa bàn</th><th class="mp-sticky-col-2">HSKV</th><th>&lt; 100m²</th><th>100m²-300m²</th><th>300m²-500m²</th><th>500m²-1000m²</th><th>1000m²-3000m²</th><th>3000m²-1ha</th><th>1ha-10ha</th><th>10ha-50ha</th><th>50ha-100ha</th><th>100ha-500ha</th><th>500ha-1000ha</th><th class="mp-action-col">Thao tác</th>
                  </tr>
                </thead>
                <tbody id="mpTableBody"><tr><td colspan="14" class="mp-loading">Chọn tỉnh để xem dữ liệu</td></tr></tbody>
              </table>
            </div>
          </div>
        </div>`;
    }

    setupEventListeners() {
      if (!this.modal) return;
      this.eventListeners = [];
      const overlay = this.querySelector('.mp-overlay');
      const closeBtn = this.querySelector('.mp-close');
      const provinceSelect = this.querySelector('#mpMainProvince');
      const addBtn = this.querySelector('#mpOpenAddFormBtn');
      this.addEventListener(overlay, 'click', () => this.close());
      this.addEventListener(closeBtn, 'click', e => {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      });
      this.addEventListener(provinceSelect, 'change', () => {
        this.selectedMainProvince = provinceSelect.value;
        this.renderTable(provinceSelect.value);
      });
      this.addEventListener(addBtn, 'click', () => this.openFormModal());
      this.renderTable(this.selectedMainProvince);
    }

    renderTable(selectedProvince = '') {
      const tbody = this.querySelector('#mpTableBody');
      if (!tbody) return;
      const allAreas = this.getAllAreas();
      const filteredAreas = selectedProvince ? allAreas.filter(area => area.province === selectedProvince) : [];
      if (!selectedProvince) return void (tbody.innerHTML = '<tr><td colspan="14" class="mp-empty">Chọn tỉnh để xem dữ liệu</td></tr>');
      if (!filteredAreas.length) return void (tbody.innerHTML = '<tr><td colspan="14" class="mp-empty">Không có dữ liệu cho tỉnh đã chọn</td></tr>');
      tbody.innerHTML = filteredAreas.map(area => `
        <tr class="mp-row${this.highlightedAreaName === area.name ? ' mp-row-highlight' : ''}" data-area-name="${area.name}">
          <td class="mp-sticky-col mp-area-name">${area.name}</td><td class="mp-sticky-col-2">${area.HSKV}</td>
          <td>${this.formatCurrency(area.prices.SLA)}</td><td>${this.formatCurrency(area.prices.SLB)}</td><td>${this.formatCurrency(area.prices.SLC)}</td><td>${this.formatCurrency(area.prices.SLD)}</td><td>${this.formatCurrency(area.prices.SLE)}</td><td>${this.formatCurrency(area.prices.SLF)}</td><td>${this.formatCurrency(area.prices.SLG)}</td><td>${this.formatCurrency(area.prices.SLH)}</td><td>${this.formatCurrency(area.prices.SLQ)}</td><td>${this.formatCurrency(area.prices.SLK)}</td><td>${this.formatCurrency(area.prices.SLO)}</td>
          <td class="mp-action-col"><button class="mp-btn-edit" type="button" onclick="window.measurementPriceManager.openFormModal('${area.name}')" title="Sửa">✏️</button><button class="mp-btn-delete" type="button" onclick="window.measurementPriceManager.confirmDelete('${area.name}')" title="Xóa">🗑️</button></td>
        </tr>`).join('');
    }

    close() {
      this.closeForm();
      this.destroy();
    }

    openFormModal(areaName = null) {
      const isEdit = !!areaName;
      const area = isEdit ? this.findArea(areaName) : null;
      if (!this.formModal) {
        this.formModal = document.createElement('div');
        this.formModal.id = 'mpFormModal';
        this.formModal.className = 'mp-form-modal';
        this.formModal.dataset.destroyable = 'true';
        document.body.appendChild(this.formModal);
      }
      this.formModal.innerHTML = this.buildFormHTML(isEdit, area);
      this.formModal.style.display = 'flex';
      this.formModal.style.position = 'fixed';
      this.formModal.style.top = '50%';
      this.formModal.style.left = '50%';
      this.formModal.style.transform = 'translate(-50%, -50%)';
      this.formModal.style.width = '90%';
      this.formModal.style.maxWidth = '700px';
      this.formModal.style.zIndex = '9999999';
      this.formModal.style.background = 'transparent';
      this.setupFormEvents(isEdit, areaName);
    }

    buildFormHTML(isEdit, area) {
      return `
        <div class="mp-form-container">
          <div class="mp-form-header">
            <h3>${isEdit ? '✏️ Chỉnh sửa địa bàn' : '➕ Thêm địa bàn mới'}</h3>
            <button class="mp-form-close" type="button" onclick="window.measurementPriceManager.closeForm()">&times;</button>
          </div>
          <div class="mp-form-body">
            <form id="mpForm">
              <div class="mp-form-section">
                <div class="mp-form-group">
                  <label class="mp-form-label">Tỉnh <span class="mp-required">*</span></label>
                  <div class="mp-combobox" data-combobox="province">
                    <input id="mpFormProvince" class="mp-form-input mp-combobox-input" type="text" autocomplete="off" placeholder="Gõ để tìm tỉnh..." ${isEdit ? 'disabled' : ''} value="${isEdit ? (area?.province || this.findProvinceForArea(area?.name || '')?.name || '') : ''}" required />
                    <button type="button" class="mp-combobox-toggle" aria-label="Mở danh sách tỉnh" ${isEdit ? 'disabled' : ''}>▾</button>
                    <div id="mpProvinceList" class="mp-combobox-dropdown" role="listbox"></div>
                  </div>
                </div>
                <div class="mp-form-group">
                  <label class="mp-form-label">Xã/Phường <span class="mp-required">*</span></label>
                  <div class="mp-combobox" data-combobox="ward">
                    <input id="mpFormWard" class="mp-form-input mp-combobox-input" type="text" autocomplete="off" placeholder="Chọn tỉnh trước rồi gõ để tìm..." ${isEdit ? '' : 'disabled'} value="${isEdit ? (area?.name || '') : ''}" required />
                    <button type="button" class="mp-combobox-toggle" aria-label="Mở danh sách xã phường" ${isEdit ? '' : 'disabled'}>▾</button>
                    <div id="mpWardList" class="mp-combobox-dropdown" role="listbox"></div>
                  </div>
                </div>
                <div class="mp-form-group">
                  <label class="mp-form-label">Hệ số khu vực (HSKV) <span class="mp-required">*</span></label>
                  <input type="number" step="0.1" id="mpFormHSKV" class="mp-form-input" placeholder="VD: 1.0" value="${isEdit ? (area?.HSKV ?? '') : ''}" required />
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
        </div>`;
    }

    setupFormEvents(isEdit, areaName) {
      const area = isEdit ? this.findArea(areaName) : null;
      const provinceInput = document.getElementById('mpFormProvince');
      const provinceList = document.getElementById('mpProvinceList');
      const wardInput = document.getElementById('mpFormWard');
      const wardList = document.getElementById('mpWardList');
      const provinceBox = document.querySelector('[data-combobox="province"]');
      const wardBox = document.querySelector('[data-combobox="ward"]');
      const form = document.getElementById('mpForm');
      const provinceOptions = this.getFormProvinceOptions();
      const editProvince = isEdit ? (area?.province || this.findProvinceForArea(areaName)?.name || '') : '';
      const editWard = isEdit ? (area?.name || areaName || '') : '';
      let lastLookupMessage = '';

      const setDropdown = (box, items, onPick) => {
        if (!box || !Array.isArray(items)) return [];
        box.innerHTML = items.map((name, index) => `<button type="button" class="mp-combobox-option" data-index="${index}" data-value="${name}" role="option" aria-selected="false">${name}</button>`).join('') || '<div class="mp-combobox-empty">Không có kết quả</div>';
        const buttons = Array.from(box.querySelectorAll('[data-value]'));
        buttons.forEach(btn => {
          this.addEventListener(btn, 'click', () => onPick(btn.dataset.value || ''));
        });
        return buttons;
      };

      const closeDropdowns = () => {
        [provinceList, wardList].forEach(list => { if (list) list.classList.remove('is-open'); });
      };

      const openDropdown = box => { if (box) box.classList.add('is-open'); };

      const updateActiveState = (buttons, activeIndex) => {
        buttons.forEach((btn, index) => {
          const active = index === activeIndex;
          btn.classList.toggle('selected', active);
          btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });
      };

      let provinceItems = [];
      let wardItems = [];
      let provinceActiveIndex = -1;
      let wardActiveIndex = -1;

      const refreshProvinceOptions = () => {
        const term = this.normalizeAddressText(provinceInput?.value || '');
        const filtered = provinceOptions.filter(name => !term || this.normalizeAddressText(name).includes(term));
        provinceItems = setDropdown(provinceList, filtered, value => {
          provinceInput.value = value;
          provinceActiveIndex = -1;
          wardActiveIndex = -1;
          closeDropdowns();
          refreshWardOptions();
          wardInput?.focus();
        });
        if (!provinceItems.length) provinceActiveIndex = -1;
        if (provinceActiveIndex >= provinceItems.length) provinceActiveIndex = provinceItems.length - 1;
        updateActiveState(provinceItems, provinceActiveIndex);
      };

      const refreshWardOptions = () => {
        const selectedProvince = provinceInput?.value || '';
        if (!selectedProvince) {
          if (wardInput) {
            wardInput.value = '';
            wardInput.disabled = !isEdit;
            wardInput.placeholder = 'Chọn tỉnh trước rồi gõ để tìm...';
          }
          wardItems = setDropdown(wardList, [], () => {});
          wardActiveIndex = -1;
          return;
        }
        const wards = this.getWardOptions(selectedProvince);
        const term = this.normalizeAddressText(wardInput?.value || '');
        const filtered = wards.filter(name => !term || this.normalizeAddressText(name).includes(term));
        if (wardInput) {
          wardInput.disabled = false;
          wardInput.placeholder = `Gõ để tìm xã/phường của ${selectedProvince}...`;
        }
        wardItems = setDropdown(wardList, filtered, value => {
          wardInput.value = value;
          wardActiveIndex = -1;
          closeDropdowns();
          const alreadyFound = this.findArea(value) && this.findArea(value).province === selectedProvince;
          const message = alreadyFound ? `Đã có dữ liệu cho ${value} - ${selectedProvince}` : '';
          if (alreadyFound && message !== lastLookupMessage) {
            lastLookupMessage = message;
            window.notificationManager?.info(message);
          }
          if (!alreadyFound) lastLookupMessage = '';
        });
        if (!wardItems.length) wardActiveIndex = -1;
        if (wardActiveIndex >= wardItems.length) wardActiveIndex = wardItems.length - 1;
        updateActiveState(wardItems, wardActiveIndex);
      };

      const handleKeyNavigation = (input, listEl, itemsGetter, activeGetterSetter) => {
        this.addEventListener(input, 'keydown', e => {
          const items = itemsGetter();
          if (!items.length) return;
          let activeIndex = activeGetterSetter.get();
          if (e.key === 'ArrowDown') { e.preventDefault(); activeIndex = Math.min(activeIndex + 1, items.length - 1); activeGetterSetter.set(activeIndex); updateActiveState(items, activeIndex); openDropdown(listEl); items[activeIndex]?.scrollIntoView({ block: 'nearest' }); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); activeIndex = Math.max(activeIndex - 1, 0); activeGetterSetter.set(activeIndex); updateActiveState(items, activeIndex); openDropdown(listEl); items[activeIndex]?.scrollIntoView({ block: 'nearest' }); }
          else if (e.key === 'Enter') { if (activeIndex >= 0 && items[activeIndex]) { e.preventDefault(); items[activeIndex].click(); } }
          else if (e.key === 'Escape') { closeDropdowns(); }
        });
      };

      this.addEventListener(provinceInput, 'focus', () => { refreshProvinceOptions(); openDropdown(provinceList); });
      this.addEventListener(provinceInput, 'input', () => { provinceActiveIndex = -1; refreshProvinceOptions(); openDropdown(provinceList); refreshWardOptions(); });
      this.addEventListener(provinceInput, 'click', () => { refreshProvinceOptions(); openDropdown(provinceList); });
      this.addEventListener(wardInput, 'focus', () => { refreshWardOptions(); if (!wardInput.disabled) openDropdown(wardList); });
      this.addEventListener(wardInput, 'input', () => { wardActiveIndex = -1; refreshWardOptions(); if (!wardInput.disabled) openDropdown(wardList); });
      this.addEventListener(wardInput, 'click', () => { refreshWardOptions(); if (!wardInput.disabled) openDropdown(wardList); });
      this.addEventListener(document, 'click', e => {
        if (!provinceBox?.contains(e.target) && !wardBox?.contains(e.target)) closeDropdowns();
      });
      this.addEventListener(form, 'submit', e => {
        e.preventDefault();
        this.saveArea(isEdit, areaName);
      });

      handleKeyNavigation(provinceInput, provinceList, () => provinceItems, { get: () => provinceActiveIndex, set: v => { provinceActiveIndex = v; } });
      handleKeyNavigation(wardInput, wardList, () => wardItems, { get: () => wardActiveIndex, set: v => { wardActiveIndex = v; } });

      if (!isEdit) {
        provinceInput.value = '';
        wardInput.value = '';
        wardInput.disabled = true;
      } else {
        provinceInput.value = editProvince;
        wardInput.value = editWard;
        wardInput.disabled = false;
      }
      closeDropdowns();
      refreshProvinceOptions();
      refreshWardOptions();
    }

    closeForm() {
      if (!this.formModal) return;
      this.formModal.remove();
      this.formModal = null;
      const trigger = document.activeElement;
      if (trigger && typeof trigger.blur === 'function') trigger.blur();
    }

    renderPriceFormFields(area) {
      const priceRanges = [
        { id: 'SLA', label: 'Dưới 100m²', icon: '🟢' }, { id: 'SLB', label: '100m²-300m²', icon: '🟢' }, { id: 'SLC', label: '300m²-500m²', icon: '🟡' },
        { id: 'SLD', label: '500m²-1000m²', icon: '🟡' }, { id: 'SLE', label: '1000m²-3000m²', icon: '🟠' }, { id: 'SLF', label: '3000m²-1ha', icon: '🟠' },
        { id: 'SLG', label: '1ha-10ha', icon: '🔴' }, { id: 'SLH', label: '10ha-50ha', icon: '🔴' }, { id: 'SLQ', label: '50ha-100ha', icon: '🟣' },
        { id: 'SLK', label: '100ha-500ha', icon: '🟣' }, { id: 'SLO', label: '500ha-1000ha', icon: '⚫' }
      ];
      return priceRanges.map(range => `
        <div class="mp-form-price-item">
          <label class="mp-form-price-label"><span class="mp-form-price-icon">${range.icon}</span>${range.label}</label>
          <input type="text" id="mpForm_${range.id}" class="mp-form-input mp-form-price-input" value="${area ? (area.prices?.[range.id] || 0) : ''}" placeholder="0" />
        </div>`).join('');
    }

    async saveArea(isEdit, oldAreaName) {
      try {
        const hskvInput = document.getElementById('mpFormHSKV');
        const provinceSelect = document.getElementById('mpFormProvince');
        const wardSelect = document.getElementById('mpFormWard');
        const provinceName = provinceSelect?.value || '';
        const areaName = wardSelect?.value || '';
        const hskv = parseFloat(hskvInput?.value);
        if (!provinceName) return void (window.notificationManager?.error('Vui lòng chọn tỉnh'), provinceSelect?.focus());
        if (!areaName) return void (window.notificationManager?.error('Vui lòng chọn xã/phường'), wardSelect?.focus());
        if (!hskv || hskv <= 0) return void (window.notificationManager?.error('Vui lòng nhập hệ số khu vực hợp lệ'), hskvInput.focus());
        if (!isEdit || areaName !== oldAreaName) {
          const exists = this.getAllAreas().some(a => a.name === areaName && a.province === provinceName);
          if (exists) return void (window.notificationManager?.error('Tỉnh và xã/phường này đã có dữ liệu, không thể thêm mới'), wardSelect.focus());
        }
        const prices = {};
        ['SLA','SLB','SLC','SLD','SLE','SLF','SLG','SLH','SLQ','SLK','SLO'].forEach(id => {
          const input = document.getElementById(`mpForm_${id}`);
          prices[id] = parseInt((input?.value || '0').replace(/,/g, '')) || 0;
        });
        const targetProvince = this.ensureProvince(provinceName);
        if (isEdit) {
          const currentProvince = this.findProvinceForArea(oldAreaName);
          const areaEntry = this.findAreaEntry(oldAreaName);
          if (!areaEntry) {
            return void window.notificationManager?.error('Không tìm thấy địa bàn cần cập nhật');
          }
          const { area } = areaEntry;
          if (currentProvince && currentProvince.name !== targetProvince.name) {
            currentProvince.areas = currentProvince.areas.filter(item => item.name !== oldAreaName);
            targetProvince.areas.push({ name: areaName, province: provinceName, HSKV: hskv, prices });
          } else {
            area.name = areaName;
            area.HSKV = hskv;
            area.prices = prices;
            area.province = provinceName;
          }
        } else {
          targetProvince.areas.push({ name: areaName, province: provinceName, HSKV: hskv, prices });
        }
        const writeResult = await window.ipcRenderer.invoke('measurement-price-write', this.priceData);
        if (writeResult && writeResult.success === false) {
          throw new Error(writeResult.error || 'Ghi file thất bại');
        }
        this.highlightedAreaName = areaName;
        window.notificationManager?.success(isEdit ? 'Đã cập nhật địa bàn!' : 'Đã thêm địa bàn mới!');
        this.closeForm();
        this.renderTable(this.selectedMainProvince);
        const row = this.querySelector(`tr[data-area-name="${CSS?.escape ? CSS.escape(areaName) : areaName}"]`);
        if (row) {
          row.classList.add('mp-row-highlight');
          row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } catch (error) {
        console.error('Failed to save area:', error);
        window.notificationManager?.error('Lỗi khi lưu: ' + error.message);
      }
    }

    async confirmDelete(areaName) {
      const confirmed = await new Promise(resolve => {
        if (typeof showConfirm === 'function') {
          showConfirm(`Bạn có chắc muốn xóa địa bàn "${areaName}"?\n\nDữ liệu sẽ bị xóa vĩnh viễn và không thể khôi phục.`, () => resolve(true), () => resolve(false));
        } else if (window.notificationManager && typeof window.notificationManager.confirm === 'function') {
          window.notificationManager.confirm(`Bạn có chắc muốn xóa địa bàn "${areaName}"?\n\nDữ liệu sẽ bị xóa vĩnh viễn và không thể khôi phục.`, () => resolve(true), () => resolve(false));
        } else {
          resolve(confirm(`Bạn có chắc muốn xóa địa bàn "${areaName}"?`));
        }
      });
      if (confirmed) await this.deleteArea(areaName);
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
        this.renderTable(this.selectedMainProvince);
      } catch (error) {
        console.error('Failed to delete area:', error);
        window.notificationManager?.error('Lỗi khi xóa: ' + error.message);
      }
    }

    formatCurrency(value) {
      if (!value || isNaN(value)) return '';
      return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    normalizeAddressText(text) {
      if (!text) return '';
      return text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'd')
        .trim();
    }
  }

  if (typeof window !== 'undefined') {
    window.MeasurementPriceManager = MeasurementPriceManager;
    window.measurementPriceManager = new MeasurementPriceManager();
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { MeasurementPriceManager }; }
})();