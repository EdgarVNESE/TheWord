// INFO Merger - Gộp dữ liệu INFO từ nhiều file trong hồ sơ

class InfoMerger {
  constructor() {
    this.selectedFiles = [];
  }

  async showFileSelectorModal() {
    // Lấy danh sách file trong hồ sơ hiện tại
    const profileId = window.profileManager?.getSelectedProfileId?.();
    if (!profileId || !profileId.commune || !profileId.profile) {
      if (window.showError) window.showError('Vui lòng chọn hồ sơ trước');
      return;
    }

    // Lấy danh sách file từ profileManager
    const allFiles = await this.getFilesInProfile(profileId);
    if (!allFiles || allFiles.length === 0) {
      if (window.showError) window.showError('Không có file nào trong hồ sơ này');
      return;
    }

    this.createModal(allFiles, profileId);
  }

  async getFilesInProfile(profileId) {
    try {
      // Lấy tất cả session data trong profile hiện tại
      const allSessionData = window.sessionStorageManager?.getAllSessionData?.();
      if (!allSessionData) {
        console.log('[InfoMerger] No session data found');
        return [];
      }

      // Extract files từ INFO groups với displayName
      const files = [];
      
      Object.keys(allSessionData).forEach(key => {
        // Tìm các keys có format INFO_timestamp hoặc INFO2_timestamp, etc
        if (key.match(/^INFO\d*_\d{8}_\d{6,9}$/)) {
          const data = allSessionData[key];
          
          // Sử dụng logic từ sessionStorageManager để tạo displayName
          const timestampMatch = key.match(/^(.+?)_(\d{8}_\d{6,9})$/);
          let displayName = key;
          
          if (timestampMatch) {
            const timestamp = timestampMatch[2];
            
            // Format timestamp (giống logic trong sessionStorageManager)
            const formatTimestamp = (ts) => {
              const year = ts.substring(0, 4);
              const month = ts.substring(4, 6);
              const day = ts.substring(6, 8);
              const hours = ts.substring(9, 11);
              const minutes = ts.substring(11, 13);
              return `${day}/${month}/${year} ${hours}:${minutes}`;
            };
            
            const formattedTime = formatTimestamp(timestamp);
            
            // Tạo landInfo từ GCN_so/TDS/TBD
            const gcn_so = data.GCN_so || '';
            const tds = data.TDS || '';
            const tbd = data.TBD || '';
            const landInfo = [gcn_so, tds, tbd].filter(Boolean).join('/') || 'Thông tin thửa đất';
            
            displayName = `${landInfo} (${formattedTime})`;
          }
          
          files.push({
            key: key,
            displayName: displayName
          });
        }
      });

      console.log('[InfoMerger] Found files in profile:', files.map(f => f.displayName));
      
      return files;
    } catch (error) {
      console.error('[InfoMerger] Error getting files:', error);
      return [];
    }
  }

  createModal(files, profileId) {
    // Xóa modal cũ nếu có
    const existing = document.getElementById('infoMergerModal');
    if (existing) existing.remove();

    const modalHTML = `
      <div id="infoMergerModal" class="modal info-merger-modal">
        <div class="modal-content">
          <div class="modal-header">
            <div class="modal-header-content">
              <div class="modal-icon">🔗</div>
              <h3 class="modal-title">Gộp dữ liệu thửa đất</h3>
              <p class="modal-subtitle">Chọn các file thửa đất để hợp nhất thông tin</p>
            </div>
            <button class="modal-close" onclick="window.infoMerger.closeModal()">&times;</button>
          </div>
          <div class="modal-body">
            <div class="file-list-container">
              <div class="file-list">
                ${files.map((file, index) => `
                  <label class="file-checkbox-item" style="animation: fileSlideUp 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) ${index * 0.06}s backwards;">
                    <input type="checkbox" class="file-checkbox" value="${file.key}">
                    <span class="file-name">${file.displayName}</span>
                  </label>
                `).join('')}
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" onclick="window.infoMerger.closeModal()">Hủy</button>
            <button class="btn btn-primary" onclick="window.infoMerger.mergeSelectedFiles()">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M13 5L6 12L3 9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              Gộp dữ liệu
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }

  closeModal() {
    const modal = document.getElementById('infoMergerModal');
    if (modal) modal.remove();
  }

  async mergeSelectedFiles() {
    // Lấy danh sách file đã chọn (giá trị là key)
    const checkboxes = document.querySelectorAll('.file-checkbox:checked');
    if (checkboxes.length === 0) {
      if (window.showError) window.showError('Vui lòng chọn ít nhất 1 file');
      return;
    }

    const selectedKeys = Array.from(checkboxes).map(cb => cb.value);
    this.closeModal();

    try {
      // Load dữ liệu INFO từ session storage
      const allSessionData = window.sessionStorageManager?.getAllSessionData?.();
      if (!allSessionData) {
        if (window.showError) window.showError('Không tìm thấy dữ liệu session');
        return;
      }
      
      const allInfoData = [];
      
      // Collect tất cả INFO data từ các keys đã chọn
      selectedKeys.forEach(key => {
        const data = allSessionData[key];
        if (data && typeof data === 'object') {
          console.log(`[InfoMerger] Loading data from: ${key}`);
          allInfoData.push(data);
        }
      });

      if (allInfoData.length === 0) {
        if (window.showError) window.showError('Không tìm thấy dữ liệu INFO trong các file đã chọn');
        return;
      }

      console.log(`[InfoMerger] Found ${allInfoData.length} INFO groups from ${selectedKeys.length} files`);

      // Fill dữ liệu vào form
      await this.fillDataToForm(allInfoData);
      
      if (window.showSuccess) {
        window.showSuccess(`Đã gộp ${allInfoData.length} thửa đất từ ${selectedKeys.length} file`);
      }

    } catch (error) {
      console.error('[InfoMerger] Error merging files:', error);
      if (window.showError) window.showError('Lỗi khi gộp dữ liệu: ' + error.message);
    }
  }

  async fillDataToForm(infoDataArray) {
    if (infoDataArray.length === 0) return;

    // Gộp tất cả field values thành 1 object duy nhất
    const mergedData = {};
    
    // Lấy phMapping để biết field type
    const phMapping = window.stateManager?.getRenderDataStructures?.()?.phMapping || {};
    
    infoDataArray.forEach((infoData) => {
      Object.keys(infoData).forEach(fieldKey => {
        const value = infoData[fieldKey];
        if (!value || value === '') return; // Skip empty values
        
        const fieldDef = phMapping[fieldKey];
        const fieldType = fieldDef?.type;
        
        if (!mergedData[fieldKey]) {
          // First value
          mergedData[fieldKey] = value;
        } else {
          // Check if need special handling
          const existingValue = mergedData[fieldKey];
          
          // Skip if same value (no need to merge)
          if (String(existingValue).trim() === String(value).trim()) return;
          
          // Special handling for different field types
          if (fieldType === 'date' || fieldType === 'date_vn_legal') {
            // Date fields: Don't merge, keep first value only to avoid export errors
            return;
          } else if (fieldType === 'address-select') {
            // Address fields: Keep first value only (tỉnh và xã)
            return;
          } else if (fieldType === 'land_type' || fieldType === 'land_type_size' || fieldType === 'land_type_detail') {
            // Land type fields: Merge with ";" separator (format: CODE|AREA;CODE|AREA)
            const existingParts = existingValue.split(';').map(v => v.trim()).filter(v => v);
            const newPart = String(value).trim();
            if (!existingParts.includes(newPart)) {
              mergedData[fieldKey] = existingValue + ';' + newPart;
            }
          } else if (fieldType === 'land_price_ref') {
            // DDKV_ont_odt: Merge JSON arrays
            try {
              let existingArray = [];
              let newArray = [];
              
              if (typeof existingValue === 'string' && existingValue.startsWith('[')) {
                existingArray = JSON.parse(existingValue);
              }
              if (typeof value === 'string' && value.startsWith('[')) {
                newArray = JSON.parse(value);
              }
              
              // Merge arrays, chỉ tránh duplicate dựa trên id
              const mergedArray = [...existingArray];
              const existingIds = new Set(existingArray.map(item => item.id).filter(Boolean));
              
              newArray.forEach(newItem => {
                // Chỉ skip nếu id trùng
                if (newItem.id && existingIds.has(newItem.id)) {
                  return;
                }
                mergedArray.push(newItem);
              });
              
              mergedData[fieldKey] = JSON.stringify(mergedArray);
            } catch (e) {
              // Nếu parse lỗi, giữ giá trị đầu tiên
              console.warn(`[InfoMerger] Cannot parse land_price_ref for ${fieldKey}:`, e);
            }
          } else if (fieldType === 'price_land') {
            // Gia1m2_ont_odt: Merge với "|" separator (format: VT1:2.200|VT3:1.040)
            const existingParts = existingValue.split('|').map(v => v.trim()).filter(v => v);
            const newParts = String(value).split('|').map(v => v.trim()).filter(v => v);
            
            // Merge, tránh duplicate VT codes
            const vtMap = new Map();
            existingParts.forEach(part => {
              const vtCode = part.split(':')[0];
              vtMap.set(vtCode, part);
            });
            newParts.forEach(part => {
              const vtCode = part.split(':')[0];
              if (!vtMap.has(vtCode)) {
                vtMap.set(vtCode, part);
              }
            });
            
            mergedData[fieldKey] = Array.from(vtMap.values()).join('|');
          } else if (fieldType === 'select-or-textarea') {
            // select-or-textarea: Merge with comma + space
            const existingValues = existingValue.split(',').map(v => v.trim()).filter(v => v);
            const newValue = String(value).trim();
            if (!existingValues.includes(newValue)) {
              mergedData[fieldKey] = existingValue + ', ' + newValue;
            }
          } else {
            // Default: Merge with comma separator
            const existingValues = existingValue.split(',').map(v => v.trim()).filter(v => v);
            const newValue = String(value).trim();
            
            // Only add if not duplicate
            if (!existingValues.includes(newValue)) {
              mergedData[fieldKey] = existingValue + ', ' + newValue;
            }
          }
        }
      });
    });

    // Lưu merged data vào global variable để collectGenericFormData có thể lấy
    window._infoMergedData = mergedData;

    console.log('[InfoMerger] Merged data:', mergedData);
    console.log('[InfoMerger] Using DataFiller to fill form...');

    // Sử dụng DataFiller để fill data vào form (không có suffix cho INFO)
    if (window.DataFiller?.fillFormWithMenData) {
      window.DataFiller.fillFormWithMenData(mergedData, '');
      console.log('[InfoMerger] ✓ Data filled using DataFiller.fillFormWithMenData');
    } else {
      console.error('[InfoMerger] ✗ DataFiller not found, falling back to manual fill');
      // Fallback: manual fill nếu DataFiller không có
      this.manualFillForm(mergedData);
    }
    
    console.log('[InfoMerger] ✓ Merged data saved to window._infoMergedData for export');
    
    // Scroll to first filled field để user thấy
    setTimeout(() => {
      const firstFilledInput = document.querySelector('[data-ph="GCN_so"], [data-ph="TDS"], [data-ph="TBD"]');
      if (firstFilledInput) {
        firstFilledInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 300);
  }

  manualFillForm(mergedData) {
    // Fallback method nếu DataFiller không có
    let filledCount = 0;
    
    Object.keys(mergedData).forEach(fieldKey => {
      let value = mergedData[fieldKey];
      
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        if (value.value !== undefined) {
          value = value.value;
        } else {
          return;
        }
      }
      
      const stringValue = String(value);
      const input = document.querySelector(`[data-ph="${fieldKey}"]`);
      
      if (input) {
        input.value = stringValue;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        filledCount++;
      }
    });
    
    console.log(`[InfoMerger] Manual fill: ${filledCount} fields filled`);
  }
}

// Initialize
window.infoMerger = new InfoMerger();
