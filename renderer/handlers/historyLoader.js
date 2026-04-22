(function() {
  'use strict';

  class HistoryLoader {
    constructor() {
      this.modal = null;
      this.historyList = null;
    }

    init() {
      const loadHistoryBtn = document.getElementById('loadHistoryBtn');
      if (loadHistoryBtn) {
        loadHistoryBtn.addEventListener('click', () => this.loadHistoryForCurrentFile());
      }
    }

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
        console.log('[DEBUG] groupMappings:', groupMappings);
        
        const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
        if (!currentProfile) {
          if (window.showError) {
            window.showError('Không tìm thấy thông tin hồ sơ');
          }
          return;
        }

        const { commune, profile } = currentProfile;
        console.log('[DEBUG] commune:', commune, 'profile:', profile);
        
        // Get all profile data
        const allProfiles = window.profileManager?.getAllProfiles?.() || {};
        const profileData = allProfiles[commune]?.[profile];
        
        console.log('[DEBUG] profileData keys:', profileData ? Object.keys(profileData) : 'null');
        
        if (!profileData) {
          if (window.showError) {
            window.showError('Không tìm thấy dữ liệu hồ sơ');
          }
          return;
        }

        // Get active section
        const activeSection = document.querySelector('.form-section.active');
        if (!activeSection) {
          console.warn('[WARN] No active section found');
          if (window.showError) {
            window.showError('Không tìm thấy form đang hoạt động');
          }
          return;
        }

        // Get the current config to map subgroups to their parent groups
        console.log('[DEBUG] mainAppInstance:', window.mainAppInstance);
        console.log('[DEBUG] currentConfig:', window.mainAppInstance?.currentConfig);
        
        const currentConfig = window.mainAppInstance?.currentConfig;
        if (!currentConfig || !currentConfig.placeholders) {
          console.warn('[WARN] No config found, trying alternative methods');
          
          // Try to get config from window.currentTemplate
          const altConfig = window.currentTemplate;
          console.log('[DEBUG] Alternative config from window.currentTemplate:', altConfig);
          
          if (!altConfig || !altConfig.placeholders) {
            if (window.showError) {
              window.showError('Không tìm thấy cấu hình form');
            }
            return;
          }
          
          // Use alternative config
          this.processGroupMappings(groupMappings, profileData, altConfig, fileName);
          return;
        }

        this.processGroupMappings(groupMappings, profileData, currentConfig, fileName);
      } catch (error) {
        console.error('Error loading history data:', error);
        if (window.showError) {
          window.showError('Không thể load dữ liệu từ lịch sử');
        }
      }
    }

    async processGroupMappings(groupMappings, profileData, currentConfig, fileName) {
      try {

        // Build a map of subgroup -> parent group
        const subgroupToGroupMap = {};
        for (const [groupKey, subgroups] of Object.entries(currentConfig.placeholders)) {
          if (Array.isArray(subgroups)) {
            subgroups.forEach(subgroup => {
              subgroupToGroupMap[subgroup] = groupKey;
            });
          }
        }
        
        console.log('[DEBUG] Subgroup to group map:', subgroupToGroupMap);
        
        // For each group in groupMappings, trigger the reuse dropdown
        for (const [groupKey, groupId] of Object.entries(groupMappings)) {
          console.log(`[DEBUG] Loading group: ${groupKey} → ${groupId}`);
          
          const groupData = profileData[groupId];
          if (!groupData) {
            console.warn(`[WARN] Group data not found for: ${groupId}`);
            continue;
          }
          
          console.log(`[DEBUG] Group data keys:`, Object.keys(groupData));
          
          // Find which parent group (tab) this subgroup belongs to
          const parentGroup = subgroupToGroupMap[groupKey];
          if (!parentGroup) {
            console.warn(`[WARN] No parent group found for subgroup: ${groupKey}`);
            continue;
          }
          
          console.log(`[DEBUG] Parent group for ${groupKey}: ${parentGroup}`);
          
          // Switch to the correct tab
          const targetBtn = document.querySelector(`.taskbar-btn[data-section="${parentGroup}"]`);
          if (!targetBtn) {
            console.warn(`[WARN] No tab button found for group: ${parentGroup}`);
            continue;
          }
          
          // Click the tab to make it active
          targetBtn.click();
          
          // Wait a bit for the tab to switch
          await new Promise(resolve => setTimeout(resolve, 50));
          
          // Now get the active section
          const activeSection = document.querySelector('.form-section.active');
          if (!activeSection) {
            console.warn('[WARN] No active section found after tab switch');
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
          
          if (!targetDropdown) {
            console.log(`[DEBUG] No reuse dropdown found for subgroup: ${groupKey}`);
            continue;
          }
          
          console.log(`[DEBUG] Found dropdown for ${groupKey}`);
          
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
            console.log(`[DEBUG] No option found for groupId: ${groupId}`);
            continue;
          }
          
          console.log(`[DEBUG] Found option for ${groupId}, triggering click`);
          
          // Programmatically click the option to trigger the existing reuse logic
          targetOption.click();
          
          // Wait a bit before processing next group
          await new Promise(resolve => setTimeout(resolve, 50));
        }

        // Re-setup all inputs to restore displays
        if (window.reSetupAllInputs && typeof window.reSetupAllInputs === 'function') {
          setTimeout(() => {
            window.reSetupAllInputs();
          }, 100);
        }
        
        if (window.showSuccess) {
          window.showSuccess(`Đã load dữ liệu từ: ${fileName}`);
        }
      } catch (error) {
        console.error('Error loading history data:', error);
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
      window.historyLoader.init();
    });
  } else {
    window.historyLoader = new HistoryLoader();
    window.historyLoader.init();
  }

})();
