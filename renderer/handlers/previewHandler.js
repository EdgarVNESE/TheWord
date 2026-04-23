class PreviewHandler {
  constructor() {
    this.previewPath = null;
    this.currentData = null;
    this.currentOptions = null;
  }

  async showPreview(folderPath, fileName, formData, options) {
    try {
      const result = await window.ipcRenderer.invoke("generate-preview", {folderPath, fileName, formData, options});
      if (!result.success) {throw new Error(result.error || 'Không thể tạo preview');}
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
            <button class="btn btn-secondary" onclick="window.previewHandler.closePreview()">
              ❌ Đóng
            </button>
            <button class="btn btn-primary btn-confirm-export" onclick="window.previewHandler.confirmExport()">
              ✅ Xuất Word
            </button>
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

    const exportData = {
      folderPath: this.currentData.folderPath,
      fileName: this.currentData.fileName,
      formData: this.currentData.formData,
      options: this.currentData.options
    };

    await this.executeExport(exportData);
  }

  async exportDirectly(folderPath, fileName, formData, options) {
    // Export directly without preview modal
    const exportData = { folderPath, fileName, formData, options };
    await this.executeExport(exportData);
  }

  async executeExport(exportData) {    try {
      const modal = document.getElementById('previewModal');
      if (modal) {modal.style.display = 'none';}
      if (window.mainAppInstance) {window.mainAppInstance.showLoading();}
      const result = await window.ipcRenderer.invoke("export-single-document", {
        folderPath: exportData.folderPath,
        fileName: exportData.fileName,
        formData: exportData.formData,
        options: exportData.options
      });

      if (window.mainAppInstance) {window.mainAppInstance.hideLoading();}
      if (result.success) {
        const sessionFormData = this.createSessionFormData(exportData.formData);
        if (window.sessionStorageManager && window.mainAppInstance) {
          const saved = window.sessionStorageManager.saveFormData(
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
              const templatesRoot = await window.ipcRenderer.invoke("get-templates-root");
              const folderPath = `${templatesRoot}\\${exportData.folderPath.replace(/\//g, '\\')}`;
              const filePath = `${folderPath}\\${exportData.fileName}`;
              const placeholders = await window.ipcRenderer.invoke('get-placeholders', filePath);
              const config = await window.loadFolderConfig(folderPath);
              const personalInfoFields = new Set();
              const landInfoFields = new Set();
              const assetInfoFields = new Set();
              const legalInfoFields = new Set();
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
                if (config.fieldSchemas.LegalInfo && config.fieldSchemas.LegalInfo.fields) {
                  config.fieldSchemas.LegalInfo.fields.forEach(field => {
                    legalInfoFields.add(field.name.toLowerCase());
                    if (field.aliases) {
                      field.aliases.split(',').forEach(alias => {legalInfoFields.add(alias.trim().toLowerCase());});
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
                if (window.baseConfig.fieldMappings.LegalInfo) {
                  window.baseConfig.fieldMappings.LegalInfo.forEach(mappingDef => {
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
                    } else if (legalInfoFields.has(baseName)) {
                      const groupPrefix = suffix ? `LEGAL${suffix}` : 'LEGAL';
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
              const visibleSubgroups = window.visibleSubgroups || new Set();
              const subgroupToSavedGroupKeyMap = window.subgroupToSavedGroupKeyMap || new Map();
              const formData = window.collectGenericFormData ? window.collectGenericFormData() : {};
              
              console.log('[DEBUG] visibleSubgroups:', Array.from(visibleSubgroups));
              console.log('[DEBUG] usedGroupPrefixes:', Array.from(usedGroupPrefixes));
              
              visibleSubgroups.forEach(subgroupId => {
                console.log('[DEBUG] Processing subgroup:', subgroupId);
                
                if (localStorageSubgroups.has(subgroupId.toLowerCase())) {
                  console.log('[DEBUG] Skipping localStorage subgroup:', subgroupId);
                  return;
                }
                if (!usedGroupPrefixes.has(subgroupId)) {
                  console.log('[DEBUG] Skipping unused subgroup:', subgroupId);
                  return;
                }
                
                let matchedGroupKey = null;
                
                if (subgroupToSavedGroupKeyMap.has(subgroupId)) {
                  matchedGroupKey = subgroupToSavedGroupKeyMap.get(subgroupId);
                } else {
                  const candidates = [];
                  for (const [savedGroupKey, savedGroupData] of Object.entries(profileData)) {
                    const baseGroupKey = savedGroupKey.replace(/_\d{8}_\d{6,9}$/, '');
                    if (baseGroupKey === subgroupId) {
                      candidates.push(savedGroupKey);
                    }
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
                
                if (matchedGroupKey) {
                  console.log('[DEBUG] Adding to groupMappings:', subgroupId, '→', matchedGroupKey);
                  groupMappings[subgroupId] = matchedGroupKey;
                } else {
                  console.log('[DEBUG] No matchedGroupKey found for:', subgroupId);
                }
              });

              console.log('[DEBUG] Final groupMappings:', groupMappings);

              if (Object.keys(groupMappings).length > 0) {
                window.profileManager.trackWordFileUsage(
                  profileId.commune,
                  profileId.profile,
                  exportData.fileName,
                  groupMappings
                );
              }
              
              // ✅ Update lastUsed CHỈ cho profile hiện tại đang xuất Word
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
      if (window.mainAppInstance) {window.mainAppInstance.showError('Không thể tạo văn bản: ' + errorMessage);}
    } finally {
      await this.cleanupPreview();
    }
  }

  createSessionFormData(formData) {
    const sessionData = { ...formData };
    if (sessionData.Ngay_Full) {
      const diaChi = sessionData.Dia_Chi ? sessionData.Dia_Chi.trim() : '';
      const ngay = sessionData.Ngay ? sessionData.Ngay.trim() : '';
      if (!diaChi && !ngay) {delete sessionData.Ngay_Full;}
    }
    return sessionData;
  }

  async closePreview() {
    const modal = document.getElementById('previewModal');
    if (modal) {modal.style.display = 'none';}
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