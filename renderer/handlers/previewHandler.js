class PreviewHandler {
  constructor() {
    this.previewPath = null;
    this.currentData = null;
    this.currentOptions = null;
  }

  async showPreview(folderPath, fileName, formData, options) {
    try {
      const result = await window.ipcRenderer.invoke("generate-preview", {folderPath, fileName, formData, options});
      if (!result.success) { throw new Error(result.error || 'Không thể tạo preview');}
      this.previewPath = null;
      this.currentData = { folderPath, fileName, formData, options };
      this.openPreviewModal(result);
    } catch (error) {
      if (window.showError) {window.showError('Không thể tạo preview: ' + error.message);}
      throw error;
    }
  }

  openPreviewModal(previewData) {
    const modal = document.getElementById('previewModal');
    if (!modal) {
      this.createPreviewModal();
      return this.openPreviewModal(previewData);
    }
    const fileNameEl = document.getElementById('previewFileName');
    const fileSizeEl = document.getElementById('previewFileSize');
    const previewContentEl = document.getElementById('previewContent');
    if (fileNameEl) fileNameEl.textContent = previewData.fileName || 'Văn bản';
    if (fileSizeEl) fileSizeEl.textContent = this.formatFileSize(previewData.fileSize || 0);
    if (previewContentEl && previewData.html) {previewContentEl.innerHTML = previewData.html;}
    modal.style.display = 'flex';
  }

  createPreviewModal() {
    const modalHTML = `
      <div id="previewModal" class="modal preview-modal" style="display: none;">
        <div class="modal-content preview-modal-content">
          <div class="modal-header preview-modal-header">
            <div class="preview-header-info">
              <h3 class="modal-title">📄 Xem trước văn bản</h3>
              <div class="preview-file-info">
                <span id="previewFileName" class="preview-filename">-</span>
                <span class="preview-separator">•</span>
                <span id="previewFileSize" class="preview-filesize">-</span>
              </div>
            </div>
            <button class="modal-close" onclick="window.previewHandler.closePreview()">&times;</button>
          </div>
          <div class="modal-body preview-modal-body">
            <div id="previewContent" class="preview-content">
              <div class="preview-loading">
                <div class="loading-spinner"></div>
                <p>Đang tải preview...</p>
              </div>
            </div>
          </div>
          <div class="modal-footer preview-modal-footer">
            <button class="btn btn-secondary" onclick="window.previewHandler.closePreview()">❌ Đóng</button>
            <button class="btn btn-primary btn-confirm-export" onclick="window.previewHandler.confirmExport()">✅ Xuất Word</button>
            <button class="btn btn-warning btn-save-profile" onclick="window.mainAppInstance?.handleSaveProfile()">💾 Lưu</button>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }

  async openPreviewFile() {
    if (window.showError) {
      window.showError('Chức năng mở file preview đã được tắt để tránh tạo file tạm không cần thiết. Vui lòng sử dụng "Xuất Word" để tạo file hoàn chỉnh.');
    }
  }

  async confirmExport() {
    if (!this.currentData) {
      if (window.showError) {window.showError('Không có dữ liệu để xuất');}
      return;
    }

    const freshFormData = window.collectGenericFormData ? window.collectGenericFormData() : this.currentData.formData;
    const exportData = {
      folderPath: this.currentData.folderPath,
      fileName: this.currentData.fileName,
      formData: freshFormData,
      options: this.currentData.options
    };
    await this.executeExport(exportData);
  }

  async exportDirectly(folderPath, fileName, formData, options) {
    const exportData = { folderPath, fileName, formData, options };
    await this.executeExport(exportData);
  }

  async _askExportYear(action = 'export') {
    const LS_KEY = 'exportYear';
    const LS_VILLAGE_KEY = 'exportVillage';
    const LS_SKIP_KEY = 'skipYearPrompt';
    const currentYear = new Date().getFullYear();
    
    if (sessionStorage.getItem(LS_SKIP_KEY) === 'true') {
      const saved = parseInt(localStorage.getItem(LS_KEY), 10);
      const savedVillage = localStorage.getItem(LS_VILLAGE_KEY) || null;
      if (!isNaN(saved) && saved >= 2000 && saved <= 2099) { 
        return { year: saved, village: savedVillage }; 
      }
    }

    let folderYears = [];
    try {
      const result = await window.ipcRenderer.invoke('scan-year-folders');
      if (result.success) {folderYears = result.years;}
    } catch (e) {}

    const years = [...new Set([...folderYears, currentYear])].sort((a, b) => b - a);
    const savedDefault = localStorage.getItem(LS_KEY);
    const savedVillage = localStorage.getItem(LS_VILLAGE_KEY) || '';
    let selectedYear = savedDefault || String(currentYear);
    
    const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
    let commune = currentProfile?.displayName || null;
    if (commune && commune.includes(' - ')) { commune = commune.split(' - ')[0].trim();}
    
    let villages = [];
    async function scanVillages(year) {
      if (commune && year) {
        try {
          const scanResult = await window.ipcRenderer.invoke('scan-village-folders', { year: year, commune: commune });
          if (scanResult.success && scanResult.villages) {
            villages = scanResult.villages;
          }
        } catch (e) {
          console.log('❌ Error scanning villages:', e);
        }
      }
    }
    
    await scanVillages(selectedYear);
    const isExport = action === 'export';
    const okLabel = isExport ? 'Xuất Word' : 'Lưu';
    const okBg = isExport ? '#2563eb' : '#16a34a';
    const villageInputHTML = `
      <div style="margin-bottom:18px;position:relative;">
        <label style="display:block;font-size:13px;color:#555;margin-bottom:6px;">🏘️ Nhập tên Thôn/Xóm <span style="color:#999;">(tùy chọn)</span></label>
        <div style="position:relative;">
          <input id="villageInput" type="text" placeholder="VD: Thôn 9, Buôn Ea Kar..." autocomplete="off"
            style="width:100%;padding:9px 12px;border:1.5px solid #d0d5dd;border-radius:6px; font-size:14px;outline:none;box-sizing:border-box;">
          <div id="villageDropdown" style="display:none; position:absolute; top:100%; left:0; right:0;
            margin-top:4px; background:#fff; border:1.5px solid #d0d5dd; border-radius:6px;
            box-shadow:0 4px 12px rgba(0,0,0,0.1); max-height:200px; overflow-y:auto; z-index:1000;"></div>
        </div>
        <div id="villageHint" style="margin-top:6px;font-size:12px;color:#888;"></div>
      </div>
    `;

    const root = document.createElement('div');
    root.innerHTML = `
      <div id="yearPromptOverlay" style="position:fixed;top:0;left:0;right:0;bottom:0; background:rgba(0,0,0,0.5);z-index:10000;
        display:flex;align-items:center;justify-content:center;">
        <div style="background:#fff;padding:28px 32px;border-radius:12px; box-shadow:0 8px 30px rgba(0,0,0,0.2);min-width:360px;max-width:460px;
          font-family:'Segoe UI',system-ui,sans-serif;">
          <h3 style="margin:0 0 4px;font-size:18px;color:#1a1a1a;">📅 Chọn năm lưu hồ sơ</h3>
          <p style="margin:0 0 18px;font-size:13px;color:#666;">
            Đường dẫn: <code style="font-size:11px;word-break:break-all;">D:\\Ho So Dia Chinh\\<strong>[Năm]</strong>\\...</code>
          </p>
          <div id="yearButtonsContainer" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;">
          </div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:18px;">
            <span style="font-size:13px;color:#555;white-space:nowrap;">Năm khác:</span>
            <input id="exportYearInput" type="number" placeholder="${currentYear}" min="2000" max="2099" style="flex:1;padding:9px 12px;border:1.5px solid #d0d5dd;border-radius:6px; font-size:15px;outline:none;">
          </div>
          ${villageInputHTML}
          <label style="display:flex;align-items:center;gap:7px;margin-bottom:18px;cursor:pointer;font-size:13px;color:#444;">
            <input id="skipPromptCheck" type="checkbox" style="width:15px;height:15px;accent-color:#2563eb;">
            Không hỏi lại, dùng năm này
          </label>
          <div style="display:flex;gap:10px;">
            <button id="yearPromptCancel" style="
              flex:1;padding:10px;border:1px solid #d0d5dd;background:#fff;border-radius:6px;
              cursor:pointer;font-size:14px;color:#555;">Hủy</button>
            <button id="yearPromptOk" style="
              flex:1;padding:10px;border:none;background:${okBg};color:#fff;border-radius:6px;
              cursor:pointer;font-size:14px;font-weight:600;">${okLabel}</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(root);

    const buttonsContainer = document.getElementById('yearButtonsContainer');
    const yearInput = document.getElementById('exportYearInput');
    const villageInput = document.getElementById('villageInput');
    const villageDropdown = document.getElementById('villageDropdown');
    const villageHint = document.getElementById('villageHint');
    const btnOk = document.getElementById('yearPromptOk');
    const btnCancel = document.getElementById('yearPromptCancel');
    const skipCheck = document.getElementById('skipPromptCheck');

    function updateVillageDropdown() {
      if (!villageDropdown || !villageHint) return;
      if (villages.length > 0) {
        villageDropdown.innerHTML = villages.map(v => `<div class="village-option" data-value="${v}" style="padding:10px 12px; cursor:pointer; font-size:14px; color:#333; transition:background 0.15s;">${v}</div>`).join('');
        setupVillageDropdownHandlers();
      } else {
        villageDropdown.innerHTML = '';
        villageHint.innerHTML = '';
      }
    }
    
    function setupVillageDropdownHandlers() {
      const villageOptions = villageDropdown.querySelectorAll('.village-option');
      villageOptions.forEach(option => {
        option.addEventListener('mouseenter', () => { option.style.background = '#f3f4f6';});
        option.addEventListener('mouseleave', () => { option.style.background = '';});
        option.addEventListener('click', () => {
          villageInput.value = option.getAttribute('data-value');
          villageDropdown.style.display = 'none';
        });
      });
    }
    
    updateVillageDropdown();
    
    // Set saved village value
    if (villageInput && savedVillage) {
      villageInput.value = savedVillage;
    }

    if (villageInput && villageDropdown) {
      let selectedIndex = -1;
      villageInput.addEventListener('focus', () => {
        if (villages.length > 0) {
          villageDropdown.style.display = 'block';
          filterVillages('');
        }
      });

      villageInput.addEventListener('input', () => {
        const query = villageInput.value.toLowerCase();
        filterVillages(query);
        if (villages.length > 0) { villageDropdown.style.display = 'block';}
      });
      
      function filterVillages(query) {
        const villageOptions = villageDropdown.querySelectorAll('.village-option');
        let hasVisible = false;
        villageOptions.forEach(option => {
          const value = option.getAttribute('data-value').toLowerCase();
          if (value.includes(query)) {
            option.style.display = 'block';
            hasVisible = true;
          } else {
            option.style.display = 'none';
          }
        });
        villageDropdown.style.display = hasVisible ? 'block' : 'none';
      }
      
      document.addEventListener('click', (e) => {
        if (!villageInput.contains(e.target) && !villageDropdown.contains(e.target)) { villageDropdown.style.display = 'none';}
      });
      
      villageInput.addEventListener('keydown', (e) => {
        const villageOptions = villageDropdown.querySelectorAll('.village-option');
        const visibleOptions = Array.from(villageOptions).filter(opt => opt.style.display !== 'none');
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          selectedIndex = Math.min(selectedIndex + 1, visibleOptions.length - 1);
          highlightOption(visibleOptions, selectedIndex);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          selectedIndex = Math.max(selectedIndex - 1, 0);
          highlightOption(visibleOptions, selectedIndex);
        } else if (e.key === 'Enter' && selectedIndex >= 0 && selectedIndex < visibleOptions.length) {
          e.preventDefault();
          villageInput.value = visibleOptions[selectedIndex].getAttribute('data-value');
          villageDropdown.style.display = 'none';
          selectedIndex = -1;
        } else if (e.key === 'Escape') {
          villageDropdown.style.display = 'none';
          selectedIndex = -1;
        }
      });
      
      function highlightOption(visibleOptions, index) {
        visibleOptions.forEach((opt, i) => {
          if (i === index) {
            opt.style.background = '#e0e7ff';
            opt.scrollIntoView({ block: 'nearest' });
          } else {
            opt.style.background = '';
          }
        });
      }
    }

    const renderButtons = () => {
      buttonsContainer.innerHTML = '';
      years.forEach(year => {
        const btn = document.createElement('button');
        const isActive = String(year) === selectedYear;
        btn.textContent = year;
        btn.style.cssText = isActive
          ? 'padding:8px 16px;border:none;border-radius:6px;background:#2563eb;color:#fff;font-size:14px;font-weight:600;cursor:pointer;'
          : 'padding:8px 16px;border:1px solid #d0d5dd;border-radius:6px;background:#fff;color:#333;font-size:14px;cursor:pointer;';
        btn.addEventListener('click', async () => {
          selectedYear = String(year);
          yearInput.value = year;
          renderButtons();
          await scanVillages(year);
          updateVillageDropdown();
        });
        buttonsContainer.appendChild(btn);
      });
    };

    renderButtons();
    if (savedDefault) {yearInput.value = savedDefault;}

    return new Promise((resolve) => {
      const cleanup = () => root.remove();
      const saveAndResolve = (val, village) => {
        if (val) {
          localStorage.setItem(LS_KEY, String(val));
          sessionStorage.setItem(LS_SKIP_KEY, skipCheck.checked ? 'true' : 'false');
          
          // Save village to localStorage
          if (village) {
            localStorage.setItem(LS_VILLAGE_KEY, village);
          } else {
            localStorage.removeItem(LS_VILLAGE_KEY);
          }
          
          resolve({ year: val, village: village || null });
        } else {
          cleanup();
          resolve(null);
        }
      };

      btnOk.addEventListener('click', () => {
        let val = parseInt(yearInput.value, 10);
        if (isNaN(val) || val < 2000 || val > 2099) {val = parseInt(selectedYear, 10);}
        const village = villageInput ? villageInput.value.trim() : null;
        cleanup();
        saveAndResolve(val, village);
      });

      btnCancel.addEventListener('click', () => { cleanup(); resolve(null);});

      yearInput.addEventListener('input', async () => {
        const v = parseInt(yearInput.value, 10);
        if (!isNaN(v) && v >= 2000 && v <= 2099) {
          selectedYear = String(v);
          renderButtons();
          await scanVillages(v);
          updateVillageDropdown();
        }
      });

      yearInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {btnOk.click();}
        if (e.key === 'Escape') {btnCancel.click();}
      });

      yearInput.focus();
    });
  }

  _subgroupHasExportedFormData(subgroupId, formData, phMapping) {
    if (!subgroupId || !formData || !phMapping) return false;
    for (const [key, def] of Object.entries(phMapping)) {
      if (!def || def.subgroup !== subgroupId) continue;
      const val = formData[key];
      if (val === undefined || val === null) continue;
      if (typeof val === 'string' && val.trim() === '') continue;
      return true;
    }
    return false;
  }

  async executeExport(exportData) {
    try {
      const modal = document.getElementById('previewModal');
      if (modal) {modal.style.display = 'none';}
      if (window.mainAppInstance) {window.mainAppInstance.showLoading();}
      const profileId = window.profileManager?.getSelectedProfileId?.();
      const exportYearData = await this._askExportYear('export');
      if (!exportYearData) {
        if (window.mainAppInstance) {window.mainAppInstance.hideLoading();}
        return;
      }
      
      const formDataWithVillage = { ...exportData.formData };
      if (exportYearData.village) { formDataWithVillage._selectedVillage = exportYearData.village;}
      const exportParams = {
        folderPath: exportData.folderPath,
        fileName: exportData.fileName,
        formData: formDataWithVillage,
        options: exportData.options,
        exportYear: exportYearData.year
      };
      
      if (profileId && profileId.commune && profileId.profile) {
        exportParams.commune = profileId.commune;
        exportParams.profileName = profileId.profile;
      }
      
      const result = await window.ipcRenderer.invoke("export-single-document", exportParams);
      if (window.mainAppInstance) {window.mainAppInstance.hideLoading();}
      if (result.success) {
        const sessionFormData = this.createSessionFormData(exportData.formData);
        if (window.sessionStorageManager && window.mainAppInstance) {
          const saved = await window.sessionStorageManager.saveFormData(
            exportData.fileName,
            sessionFormData,
            window.stateManager.getReusedGroups(),
            window.stateManager.getReusedGroupSources(),
            window.mainAppInstance.currentConfig
          );
        }

        if (window.saveStorage && typeof window.saveStorage === 'function') {await window.saveStorage();}
        await new Promise(resolve => setTimeout(resolve, 100));
        
        if (window.profileManager) {
          const profileId = window.profileManager.getSelectedProfileId();
          if (profileId && profileId.commune && profileId.profile) {
            const profileData = window.profileManager.getSelectedProfile();
            if (profileData && Object.keys(profileData).length > 0) {
              const path = require('path');
              const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
              const folderPath = window.joinTemplatePath(templatesRoot, exportData.folderPath);
              const templateFilePath = path.join(folderPath, exportData.fileName);
              const placeholders = await window.ipcRenderer.invoke('get-placeholders', templateFilePath);
              const config = await window.loadFolderConfig(folderPath);
              const personalInfoFields = new Set();
              const landInfoFields = new Set();
              const assetInfoFields = new Set();
              const contractInfoFields = new Set();
              const pageInfoFields = new Set();
              const localStorageSubgroups = new Set();
              let templateGroups = [];
              if (config && config.templates) {
                const templateDef = config.templates.find(t => t.filename === exportData.fileName);
                if (templateDef && templateDef.groups) {templateGroups = templateDef.groups;}
              }
              if (config && config.fieldSchemas) {
                if (config.fieldSchemas.PersonalInfo && config.fieldSchemas.PersonalInfo.fields) {
                  config.fieldSchemas.PersonalInfo.fields.forEach(field => {
                    personalInfoFields.add(field.name.toLowerCase());
                    if (field.aliases) {
                      field.aliases.split(',').forEach(alias => {personalInfoFields.add(alias.trim().toLowerCase());});
                    }
                  });
                }
                if (config.fieldSchemas.LandInfo && config.fieldSchemas.LandInfo.fields) {
                  config.fieldSchemas.LandInfo.fields.forEach(field => {
                    landInfoFields.add(field.name.toLowerCase());
                    if (field.aliases) {
                      field.aliases.split(',').forEach(alias => {landInfoFields.add(alias.trim().toLowerCase());});
                    }
                  });
                }
                if (config.fieldSchemas.AssetInfo && config.fieldSchemas.AssetInfo.fields) {
                  config.fieldSchemas.AssetInfo.fields.forEach(field => {
                    assetInfoFields.add(field.name.toLowerCase());
                    if (field.aliases) {
                      field.aliases.split(',').forEach(alias => {assetInfoFields.add(alias.trim().toLowerCase());});
                    }
                  });
                }
                if (config.fieldSchemas.ContractInfo && config.fieldSchemas.ContractInfo.fields) {
                  config.fieldSchemas.ContractInfo.fields.forEach(field => {
                    contractInfoFields.add(field.name.toLowerCase());
                    if (field.aliases) {
                      field.aliases.split(',').forEach(alias => {contractInfoFields.add(alias.trim().toLowerCase());});
                    }
                  });
                }
                if (config.fieldSchemas.PageInfo && config.fieldSchemas.PageInfo.fields) {
                  config.fieldSchemas.PageInfo.fields.forEach(field => {
                    pageInfoFields.add(field.name.toLowerCase());
                    if (field.aliases) {
                      field.aliases.split(',').forEach(alias => {pageInfoFields.add(alias.trim().toLowerCase());});
                    }
                  });
                }
              }
              if (window.baseConfig && window.baseConfig.fieldMappings) {
                if (window.baseConfig.fieldMappings.PersonalInfo) {
                  window.baseConfig.fieldMappings.PersonalInfo.forEach(mappingDef => {
                    if (mappingDef.source === 'localStorage' && mappingDef.subgroups) {
                      const hasApplicableGroup = mappingDef.applicableGroups && mappingDef.applicableGroups.some(g => templateGroups.includes(g));
                      if (hasApplicableGroup) {
                        mappingDef.subgroups.forEach(sg => {
                          const subgroupId = typeof sg === 'string' ? sg : sg.id;
                          localStorageSubgroups.add(subgroupId.toLowerCase());
                        });
                      }
                    }
                  });
                }
                if (window.baseConfig.fieldMappings.LandInfo) {
                  window.baseConfig.fieldMappings.LandInfo.forEach(mappingDef => {
                    if (mappingDef.source === 'localStorage' && mappingDef.subgroups) {
                      const hasApplicableGroup = mappingDef.applicableGroups && mappingDef.applicableGroups.some(g => templateGroups.includes(g));
                      if (hasApplicableGroup) {
                        mappingDef.subgroups.forEach(sg => {
                          const subgroupId = typeof sg === 'string' ? sg : sg.id;
                          localStorageSubgroups.add(subgroupId.toLowerCase());
                        });
                      }
                    }
                  });
                }
                if (window.baseConfig.fieldMappings.AssetInfo) {
                  window.baseConfig.fieldMappings.AssetInfo.forEach(mappingDef => {
                    if (mappingDef.source === 'localStorage' && mappingDef.subgroups) {
                      const hasApplicableGroup = mappingDef.applicableGroups && mappingDef.applicableGroups.some(g => templateGroups.includes(g));
                      if (hasApplicableGroup) {
                        mappingDef.subgroups.forEach(sg => {
                          const subgroupId = typeof sg === 'string' ? sg : sg.id;
                          localStorageSubgroups.add(subgroupId.toLowerCase());
                        });
                      }
                    }
                  });
                }
                if (window.baseConfig.fieldMappings.ContractInfo) {
                  window.baseConfig.fieldMappings.ContractInfo.forEach(mappingDef => {
                    if (mappingDef.source === 'localStorage' && mappingDef.subgroups) {
                      const hasApplicableGroup = mappingDef.applicableGroups && mappingDef.applicableGroups.some(g => templateGroups.includes(g));
                      if (hasApplicableGroup) {
                        mappingDef.subgroups.forEach(sg => {
                          const subgroupId = typeof sg === 'string' ? sg : sg.id;
                          localStorageSubgroups.add(subgroupId.toLowerCase());
                        });
                      }
                    }
                  });
                }
                if (window.baseConfig.fieldMappings.PageInfo) {
                  window.baseConfig.fieldMappings.PageInfo.forEach(mappingDef => {
                    if (mappingDef.source === 'localStorage' && mappingDef.subgroups) {
                      const hasApplicableGroup = mappingDef.applicableGroups && mappingDef.applicableGroups.some(g => templateGroups.includes(g));
                      if (hasApplicableGroup) {
                        mappingDef.subgroups.forEach(sg => {
                          const subgroupId = typeof sg === 'string' ? sg : sg.id;
                          localStorageSubgroups.add(subgroupId.toLowerCase());
                        });
                      }
                    }
                  });
                }
              }
              const usedGroupPrefixes = new Set();
              if (placeholders && placeholders.length > 0) {
                placeholders.forEach(ph => {
                  let cleanPh = ph;
                  if (ph.endsWith('TXT') || ph.toLowerCase().endsWith('txt')) {cleanPh = ph.slice(0, -3);}
                  const match = cleanPh.match(/^([A-Za-z_]+)(\d*)$/);
                  if (match) {
                    const baseName = match[1].toLowerCase();
                    const suffix = match[2];
                    const fullNameLower = cleanPh.toLowerCase();
                    if (localStorageSubgroups.has(fullNameLower)) {return;}
                    if (personalInfoFields.has(baseName)) {
                      const groupPrefix = suffix ? `MEN${suffix}` : 'MEN';
                      if (localStorageSubgroups.has(groupPrefix.toLowerCase())) {return;}
                      usedGroupPrefixes.add(groupPrefix);
                    } else if (landInfoFields.has(baseName)) {
                      const groupPrefix = suffix ? `INFO${suffix}` : 'INFO';
                      if (localStorageSubgroups.has(groupPrefix.toLowerCase())) {return;}
                      usedGroupPrefixes.add(groupPrefix);
                    } else if (assetInfoFields.has(baseName)) {
                      const groupPrefix = suffix ? `ASSET${suffix}` : 'ASSET';
                      if (localStorageSubgroups.has(groupPrefix.toLowerCase())) {return;}
                      usedGroupPrefixes.add(groupPrefix);
                    } else if (contractInfoFields.has(baseName)) {
                      const groupPrefix = suffix ? `CONTRACT${suffix}` : 'CONTRACT';
                      if (localStorageSubgroups.has(groupPrefix.toLowerCase())) {return;}
                      usedGroupPrefixes.add(groupPrefix);
                    } else if (pageInfoFields.has(baseName)) {
                      const groupPrefix = suffix ? `HOME${suffix}` : 'HOME';
                      if (localStorageSubgroups.has(groupPrefix.toLowerCase())) {return;}
                      usedGroupPrefixes.add(groupPrefix);
                    }
                  }
                });
              }
              const groupMappings = {};
              const fromExportOpts = exportData.options?.visibleSubgroups;
              const visibleSubgroups = (Array.isArray(fromExportOpts) && fromExportOpts.length > 0) ? new Set(fromExportOpts) : (window.visibleSubgroups || new Set());
              const phMapping = exportData.options?.phMapping || window.stateManager?.getRenderDataStructures()?.phMapping || {};
              const subgroupToSavedGroupKeyMap = window.subgroupToSavedGroupKeyMap || new Map();
              const formData = window.collectGenericFormData ? window.collectGenericFormData() : {};
              const exportFormData = exportData.formData || {};
              visibleSubgroups.forEach(subgroupId => {
                if (localStorageSubgroups.has(subgroupId.toLowerCase())) {return;}
                if (!usedGroupPrefixes.has(subgroupId)) {return;}
                let matchedGroupKey = null;
                if (subgroupToSavedGroupKeyMap.has(subgroupId)) {
                  matchedGroupKey = subgroupToSavedGroupKeyMap.get(subgroupId);
                } else {
                  const candidates = [];
                  for (const [savedGroupKey, savedGroupData] of Object.entries(profileData)) {
                    const baseGroupKey = savedGroupKey.replace(/_\d{8}_\d{6,9}$/, '');
                    if (baseGroupKey === subgroupId) { candidates.push(savedGroupKey);}
                  }
                  
                  if (candidates.length > 0) {
                    candidates.sort((a, b) => {
                      const timestampA = a.match(/_(\d{8}_\d{6,9})$/)?.[1] || '';
                      const timestampB = b.match(/_(\d{8}_\d{6,9})$/)?.[1] || '';
                      return timestampB.localeCompare(timestampA);
                    });
                    matchedGroupKey = candidates[0];
                  } else {
                    const mapping = config?.fieldMappings?.find(m => m.subgroups?.some(sg => {
                      const sgId = typeof sg === 'string' ? sg : sg.id;
                      return sgId === subgroupId;
                    }));
                    
                    if (mapping && mapping.suffixes) {
                      const subgroupIndex = mapping.subgroups.findIndex(sg => {
                        const sgId = typeof sg === 'string' ? sg : sg.id;
                        return sgId === subgroupId;
                      });
                      const suffix = mapping.suffixes[subgroupIndex];
                      const sampleField = config?.fieldSchemas?.[mapping.schema]?.fields?.[0]?.name;
                      if (sampleField && suffix) {
                        const fieldKey = `${sampleField}${suffix}`;
                        const fieldValue = formData[fieldKey];
                        if (fieldValue) {
                          for (const [savedGroupKey, savedGroupData] of Object.entries(profileData)) {
                            if (savedGroupData && savedGroupData[fieldName] === fieldValue) {
                              matchedGroupKey = savedGroupKey;
                              break;
                            }
                          }
                        }
                      }
                    }
                  }
                }
                if (matchedGroupKey && this._subgroupHasExportedFormData(subgroupId, exportFormData, phMapping)) { groupMappings[subgroupId] = matchedGroupKey;}
              });

              await window.profileManager.trackWordFileUsage(profileId.commune, profileId.profile, exportData.fileName, groupMappings);
              if (window.profileManager.updateLastUsed) {
                window.profileManager.updateLastUsed(profileId.commune, profileId.profile);
              }
            }
          }
        }
        if (window.mainAppInstance) {
          window.mainAppInstance.lastExportedPath = result.outputPath;
          window.mainAppInstance.showSuccess('Văn bản đã được tạo thành công!');
        }
      } else {
        throw new Error(result.error || 'Export failed');
      }
    } catch (error) {
      if (window.mainAppInstance) {window.mainAppInstance.hideLoading();}
      let errorMessage = error.message;
      if (errorMessage.includes('EBUSY') || errorMessage.includes('resource busy or locked')) {
        errorMessage = 'File đang được mở bởi chương trình khác. Vui lòng đóng file và thử lại.';
      } else if (errorMessage.includes('ENOENT')) {
        errorMessage = 'Không tìm thấy file hoặc thư mục.';
      } else if (errorMessage.includes('EACCES') || errorMessage.includes('permission denied')) {
        errorMessage = 'Không có quyền truy cập file. Vui lòng kiểm tra quyền.';
      } else if (errorMessage.includes('EPERM')) {
        errorMessage = 'Thao tác không được phép. Vui lòng chạy với quyền Administrator.';
      }
      if (window.mainAppInstance) { window.mainAppInstance.showError('Không thể tạo văn bản: ' + errorMessage);}
    } finally {
      await this.cleanupPreview();
    }
  }

  createSessionFormData(formData) {
    const sessionData = { ...formData };
    if (sessionData.Ngay_Full) {
      const diaChi = sessionData.Ten_xa ? sessionData.Ten_xa.trim() : '';
      const ngay = sessionData.Ngay_Xnhan ? sessionData.Ngay_Xnhan.trim() : '';
      if (!diaChi && !ngay) { delete sessionData.Ngay_Full;}
    }
    return sessionData;
  }

  async closePreview() {
    const modal = document.getElementById('previewModal');
    if (modal) { modal.style.display = 'none';}
    await this.cleanupPreview();
  }

  async cleanupPreview() {
    this.previewPath = null;
    this.currentData = null;
    this.currentOptions = null;
  }

  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }
}

if (typeof window !== 'undefined') {
  window.PreviewHandler = PreviewHandler;
  window.previewHandler = new PreviewHandler();
}