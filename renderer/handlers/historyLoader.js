(function() {
  'use strict';

  class HistoryLoader {
    constructor() {
      this.modal = null;
      this.historyList = null;
    }

    // No need for init() anymore since button is now in subgroups
    // Event listener is handled in mainApp.js

    loadHistoryForCurrentFile() {
      const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
      if (!currentProfile) {
        if (window.showError) {
          window.showError('Vui lòng chọn hồ sơ trước');
        }
        return;
      }

      // Get current selected file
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

      // Check if current file has history
      const fileHistory = profileMeta.wordFiles[currentFileName];
      if (!fileHistory) {
        if (window.showWarning) {
          window.showWarning(`Chưa có lịch sử xuất cho file: ${currentFileName}`);
        }
        return;
      }

      // Load data directly without showing modal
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
        
        // Get all profile data
        const allProfiles = window.profileManager?.getAllProfiles?.() || {};
        const profileData = allProfiles[commune]?.[profile];
        
        if (!profileData) {
          if (window.showError) {
            window.showError('Không tìm thấy dữ liệu hồ sơ');
          }
          return;
        }

        // Get placeholders config from multiple possible sources
        let placeholdersConfig = null;
        
        // Try 1: From window.currentTemplate.selectedFile
        if (window.currentTemplate?.selectedFile?.placeholders) {
          placeholdersConfig = window.currentTemplate.selectedFile.placeholders;
        }
        
        // Try 2: From window.mainAppInstance.currentConfig
        else if (window.mainAppInstance?.currentConfig) {
          const config = window.mainAppInstance.currentConfig;
          const currentFileName = window.mainAppInstance.selectedFile;
          
          // Find template in config
          const template = config.templates?.find(t => t.filename === currentFileName);
          if (template?.placeholders) {
            placeholdersConfig = template.placeholders;
          }
          // Try building from groups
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
        // Validate inputs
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

        console.log('[DEBUG] Processing groupMappings:', groupMappings);
        console.log('[DEBUG] Using placeholdersConfig:', placeholdersConfig);

        // Show loading overlay on the data panel only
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
        
        // Make sure data-panel has position relative
        const originalPosition = dataPanel.style.position;
        if (!originalPosition || originalPosition === 'static') {
          dataPanel.style.position = 'relative';
        }
        
        dataPanel.appendChild(loadingOverlay);

        // Build a map of subgroup -> parent group (tab)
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
        
        // For each group in groupMappings, trigger the reuse dropdown
        for (const [groupKey, groupId] of Object.entries(groupMappings)) {
          const groupData = profileData[groupId];
          if (!groupData) {
            failCount++;
            continue;
          }
          
          // Find which parent group (tab) this subgroup belongs to
          const parentGroup = subgroupToGroupMap[groupKey];
          if (!parentGroup) {
            failCount++;
            continue;
          }
          
          // Switch to the correct tab
          const targetBtn = document.querySelector(`.taskbar-btn[data-section="${parentGroup}"]`);
          if (!targetBtn) {
            failCount++;
            continue;
          }
          
          // Click the tab to make it active
          targetBtn.click();
          
          // Wait a bit for the tab to switch
          await new Promise(resolve => setTimeout(resolve, 50));
          
          // Now get the active section
          const activeSection = document.querySelector('.form-section.active');
          if (!activeSection) {
            failCount++;
            continue;
          }
          
          // Find the reuse dropdown for this subgroup
          const dropdowns = activeSection.querySelectorAll('.reuse-dropdown-menu');
          let targetDropdown = null;
          
          for (const dropdown of dropdowns) {
            const targetSubgroup = dropdown.getAttribute('data-target-subgroup');
            
            // Match by subgroup ID
            if (targetSubgroup === groupKey) {
              targetDropdown = dropdown;
              break;
            }
          }
          
          // If dropdown not found, try to create the dynamic subgroup first
          if (!targetDropdown) {
            // The "Thêm" button (add-subgroup-btn-inline) is only visible on the last visible subgroup
            // We need to click it to reveal the next subgroup
            let subgroupCreated = false;
            let maxAttempts = 10; // Prevent infinite loop
            let attempts = 0;
            
            // Keep clicking "Thêm" buttons until we find our target subgroup
            while (!subgroupCreated && attempts < maxAttempts) {
              attempts++;
              
              // Find all visible add buttons for this parent group
              const currentAddButtons = document.querySelectorAll('.add-subgroup-btn-inline');
              let foundButton = false;
              
              for (const addBtn of currentAddButtons) {
                const btnGroup = addBtn.getAttribute('data-group');
                
                // Check if this button is for our parent group and is visible
                if (btnGroup === parentGroup && addBtn.offsetParent !== null) {
                  addBtn.click();
                  foundButton = true;
                  
                  // Wait for the new subgroup to be created
                  await new Promise(resolve => setTimeout(resolve, 150));
                  
                  // Check if our target subgroup now exists
                  const newDropdowns = document.querySelectorAll('.reuse-dropdown-menu');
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
              
              // If no button found or we've checked all, stop trying
              if (!foundButton) {
                break;
              }
            }
            
            if (!subgroupCreated) {
              failCount++;
              continue;
            }
          }
          
          // Find the option with matching groupId
          const options = targetDropdown.querySelectorAll('.reuse-option');
          let targetOption = null;
          
          for (const option of options) {
            const value = option.getAttribute('data-value');
            // value format is "fileName|groupKey", and we need to match the groupKey part
            if (value && value.includes(groupId)) {
              targetOption = option;
              break;
            }
          }
          
          if (!targetOption) {
            failCount++;
            continue;
          }
          
          // Programmatically click the option to trigger the existing reuse logic
          targetOption.click();
          successCount++;
          
          // Wait a bit before processing next group
          await new Promise(resolve => setTimeout(resolve, 50));
        }

        console.log(`[DEBUG] Load complete: ${successCount} success, ${failCount} failed`);

        // Re-setup all inputs to restore displays
        if (window.reSetupAllInputs && typeof window.reSetupAllInputs === 'function') {
          setTimeout(() => {
            window.reSetupAllInputs();
          }, 100);
        }
        
        // Remove loading overlay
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
        
        // Remove loading overlay on error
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

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.historyLoader = new HistoryLoader();
    });
  } else {
    window.historyLoader = new HistoryLoader();
  }

})();
