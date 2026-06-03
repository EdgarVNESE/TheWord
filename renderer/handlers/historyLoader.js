(function() {
  'use strict';

  class HistoryLoader {
    constructor() {
      this.modal = null;
      this.historyList = null;
    }

    loadHistoryForCurrentFile() {
      const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
      if (!currentProfile) {
        if (window.showError) {
          window.showError('Vui lòng chọn hồ sơ trước');
        }
        return;
      }

      const currentFileName = window.mainAppInstance?.selectedFile;
      if (!currentFileName) {
        if (window.showError) {
          window.showError('Vui lòng chọn file trước');
        }
        return;
      }

      const { commune, profile } = currentProfile;
      const metadata = window.profileManager?.getProfileMetadata() || {};
      const profileMeta = metadata[commune]?.[profile];
      
      if (!profileMeta || !profileMeta.wordFiles) {
        if (window.showWarning) {
          window.showWarning('Chưa có lịch sử xuất Word cho hồ sơ này');
        }
        return;
      }

      const fileHistory = profileMeta.wordFiles[currentFileName];
      if (!fileHistory) {
        if (window.showWarning) {
          window.showWarning(`Chưa có lịch sử xuất cho file: ${currentFileName}`);
        }
        return;
      }
      this.loadDataFromHistory(fileHistory, currentFileName);
    }

    async loadDataFromHistory(groupMappings, fileName) {
      if (!groupMappings) return;

      try {
        const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
        if (!currentProfile) {
          if (window.showError) {
            window.showError('Không tìm thấy thông tin hồ sơ');
          }
          return;
        }

        const { commune, profile } = currentProfile;
        const allProfiles = window.profileManager?.getAllProfiles?.() || {};
        const profileData = allProfiles[commune]?.[profile];
        
        if (!profileData) {
          if (window.showError) {
            window.showError('Không tìm thấy dữ liệu hồ sơ');
          }
          return;
        }
        let placeholdersConfig = null;
        if (window.currentTemplate?.selectedFile?.placeholders) {
          placeholdersConfig = window.currentTemplate.selectedFile.placeholders;
        }
        
        else if (window.mainAppInstance?.currentConfig) {
          const config = window.mainAppInstance.currentConfig;
          const currentFileName = window.mainAppInstance.selectedFile;
          const template = config.templates?.find(t => t.filename === currentFileName);
          if (template?.placeholders) {
            placeholdersConfig = template.placeholders;
          }
          else if (template?.groups) {
            placeholdersConfig = {};
            template.groups.forEach(group => {
              if (group.id && group.subgroups) {
                placeholdersConfig[group.id] = group.subgroups;
              }
            });
          }
        }
        
        if (!placeholdersConfig || Object.keys(placeholdersConfig).length === 0) {
          console.error('[ERROR] Could not find placeholders config');
          if (window.showError) {
            window.showError('Không tìm thấy cấu hình placeholders của file.\n\nVui lòng đảm bảo file đã được chọn và load đúng cách.');
          }
          return;
        }

        this.processGroupMappings(groupMappings, profileData, placeholdersConfig, fileName);
      } catch (error) {
        console.error('Error loading history data:', error);
        if (window.showError) {
          window.showError('Không thể load dữ liệu từ lịch sử');
        }
      }
    }

    async processGroupMappings(groupMappings, profileData, placeholdersConfig, fileName) {
      try {
        if (!groupMappings || typeof groupMappings !== 'object') {
          console.error('[ERROR] Invalid groupMappings:', groupMappings);
          if (window.showError) {
            window.showError('Dữ liệu lịch sử không hợp lệ');
          }
          return;
        }

        if (!placeholdersConfig || typeof placeholdersConfig !== 'object') {
          console.error('[ERROR] Invalid placeholdersConfig:', placeholdersConfig);
          if (window.showError) {
            window.showError('Cấu hình placeholders không hợp lệ');
          }
          return;
        }

        const dataPanel = document.querySelector('.data-panel');
        if (!dataPanel) {
          console.error('[ERROR] Data panel not found');
          return;
        }
        
        const loadingOverlay = document.createElement('div');
        loadingOverlay.className = 'history-loading-overlay';
        loadingOverlay.style.cssText = `
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(255, 255, 255, 0.95);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          backdrop-filter: blur(3px);
        `;
        loadingOverlay.innerHTML = `
          <div style="text-align: center;">
            <div class="loading-spinner" style="margin: 0 auto 20px;"></div>
            <p style="font-size: 16px; color: #333; margin: 0;">Đang tải dữ liệu từ lịch sử...</p>
            <p style="font-size: 14px; color: #666; margin: 10px 0 0;">Vui lòng đợi</p>
          </div>
        `;
        
        const originalPosition = dataPanel.style.position;
        if (!originalPosition || originalPosition === 'static') {
          dataPanel.style.position = 'relative';
        }
        
        dataPanel.appendChild(loadingOverlay);
        const subgroupToGroupMap = {};
        
        for (const [groupKey, subgroups] of Object.entries(placeholdersConfig)) {
          if (Array.isArray(subgroups)) {
            subgroups.forEach(subgroup => {
              subgroupToGroupMap[subgroup] = groupKey;
            });
          }
        }
        
        let successCount = 0;
        let failCount = 0;
        
        for (const [groupKey, groupId] of Object.entries(groupMappings)) {
          const groupData = profileData[groupId];
          if (!groupData) {
            failCount++;
            continue;
          }
          
          const parentGroup = subgroupToGroupMap[groupKey];
          if (!parentGroup) {
            failCount++;
            continue;
          }
          
          const isWorkflowMode = window.localStorage?.getItem('genericFormLayoutMode') === 'workflow';
          const isLandSubgroup = parentGroup === 'LAND';
          
          let targetBtn = null;
          if (isWorkflowMode && isLandSubgroup) {
            const config = window.mainAppInstance?.currentConfig;
            if (config?.groups) {
              let order1GroupId = null;
              for (const group of config.groups) {
                const groupId = typeof group === 'string' ? group : group.id;
                const groupOrder = typeof group === 'object' && group.order !== undefined ? group.order : 999;
              
                if (groupOrder === 1 && groupId !== 'LAND') {
                  order1GroupId = groupId;
                  break;
                }
              }
              
              if (order1GroupId) {
                targetBtn = document.querySelector(`.taskbar-btn[data-section="${order1GroupId}"]`);
              }
              
              if (!targetBtn) {
                const allTabs = document.querySelectorAll('.taskbar-btn');
                targetBtn = document.querySelector('.taskbar-btn.active');
                if (!targetBtn && allTabs.length > 0) {
                  targetBtn = allTabs[0];
                }
              }
            }
          } else {
            targetBtn = document.querySelector(`.taskbar-btn[data-section="${parentGroup}"]`);
          }
          
          if (!targetBtn) {
            failCount++;
            continue;
          }
          
          targetBtn.click();
          await new Promise(resolve => setTimeout(resolve, 50));
          const activeSection = document.querySelector('.form-section.active');
          if (!activeSection) {
            failCount++;
            continue;
          }

          const dropdowns = activeSection.querySelectorAll('.reuse-dropdown-menu');
          let targetDropdown = null;
          
          for (const dropdown of dropdowns) {
            const targetSubgroup = dropdown.getAttribute('data-target-subgroup');
            if (targetSubgroup === groupKey) {
              targetDropdown = dropdown;
              break;
            }
          }
          
          if (!targetDropdown) {
            let subgroupCreated = false;
            let maxAttempts = 10;
            let attempts = 0;
            
            while (!subgroupCreated && attempts < maxAttempts) {
              attempts++;
              const currentAddButtons = activeSection.querySelectorAll('.add-subgroup-btn-inline');
              let foundButton = false;
              
              for (const addBtn of currentAddButtons) {
                const btnGroup = addBtn.getAttribute('data-group');
                const matchesGroup = (isWorkflowMode && isLandSubgroup) 
                  ? (btnGroup === parentGroup || btnGroup === 'LAND')
                  : (btnGroup === parentGroup);
                
                if (matchesGroup && addBtn.offsetParent !== null) {
                  addBtn.click();
                  foundButton = true;
                  await new Promise(resolve => setTimeout(resolve, 150));
                  const newDropdowns = activeSection.querySelectorAll('.reuse-dropdown-menu');
                  for (const dropdown of newDropdowns) {
                    const targetSubgroup = dropdown.getAttribute('data-target-subgroup');
                    if (targetSubgroup === groupKey) {
                      targetDropdown = dropdown;
                      subgroupCreated = true;
                      break;
                    }
                  }
                  
                  if (subgroupCreated) break;
                }
              }
              if (!foundButton) {
                break;
              }
            }
            
            if (!subgroupCreated) {
              failCount++;
              continue;
            }
          }
          
          const options = targetDropdown.querySelectorAll('.reuse-option');
          let targetOption = null;
          
          for (const option of options) {
            const value = option.getAttribute('data-value');
            if (value && value.includes(groupId)) {
              targetOption = option;
              break;
            }
          }
          
          if (!targetOption) {
            failCount++;
            continue;
          }
          targetOption.click();
          successCount++;
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        if (window.reSetupAllInputs && typeof window.reSetupAllInputs === 'function') {
          setTimeout(() => {
            window.reSetupAllInputs();
          }, 100);
        }
        
        setTimeout(() => {
          if (loadingOverlay && loadingOverlay.parentNode) {
            loadingOverlay.remove();
          }
        }, 200);
        
        if (window.showSuccess) {
          if (successCount > 0) {
            const message = failCount > 0 
              ? `Đã load ${successCount} nhóm dữ liệu từ: ${fileName}\n\n(${failCount} nhóm không thể load)`
              : `Đã load ${successCount} nhóm dữ liệu từ: ${fileName}`;
            window.showSuccess(message);
          } else {
            window.showWarning(`Không thể load dữ liệu từ: ${fileName}\n\nVui lòng kiểm tra lại.`);
          }
        }
      } catch (error) {
        console.error('Error in processGroupMappings:', error);
        const loadingOverlay = document.querySelector('.history-loading-overlay');
        if (loadingOverlay) {
          loadingOverlay.remove();
        }
        
        if (window.showError) {
          window.showError('Không thể load dữ liệu từ lịch sử');
        }
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.historyLoader = new HistoryLoader();
    });
  } else {
    window.historyLoader = new HistoryLoader();
  }
})();