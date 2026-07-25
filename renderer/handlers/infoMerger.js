class InfoMerger {
  constructor() {
    this.selectedFiles = [];
  }

  async showFileSelectorModal() {
    const profileId = window.profileManager?.getSelectedProfileId?.();
    if (!profileId || !profileId.commune || !profileId.profile) {
      if (window.showError) window.showError('Vui lòng chọn hồ sơ trước');
      return;
    }

    const allFiles = await this.getFilesInProfile(profileId);
    if (!allFiles || allFiles.length === 0) {
      if (window.showError) window.showError('Không có file nào trong hồ sơ này');
      return;
    }

    this.createModal(allFiles, profileId);
  }

  async getFilesInProfile(profileId) {
    try {
      const allSessionData = window.sessionStorageManager?.getAllSessionData?.();
      if (!allSessionData) {
        return [];
      }

      const files = [];
      
      Object.keys(allSessionData).forEach(key => {
        if (key.match(/^INFO\d*_\d{8}_\d{6,9}$/)) {
          const data = allSessionData[key];
          const timestampMatch = key.match(/^(.+?)_(\d{8}_\d{6,9})$/);
          let displayName = key;
          if (timestampMatch) {
            const timestamp = timestampMatch[2];
            const formatTimestamp = (ts) => {
              const year = ts.substring(0, 4);
              const month = ts.substring(4, 6);
              const day = ts.substring(6, 8);
              const hours = ts.substring(9, 11);
              const minutes = ts.substring(11, 13);
              return `${day}/${month}/${year} ${hours}:${minutes}`;
            };
            const formattedTime = formatTimestamp(timestamp);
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
      
      return files;
    } catch (error) {
      console.error('[InfoMerger] Error getting files:', error);
      return [];
    }
  }

  createModal(files, profileId) {
    const existing = document.getElementById('infoMergerModal');
    if (existing) existing.remove();
    const modalHTML = `
      <div id="infoMergerModal" class="modal info-merger-modal">
        <div class="modal-content">
          <div class="modal-header">
            <div class="modal-header-content">
              <div class="modal-title-row">
                <div class="modal-icon">🔗</div>
                <div class="modal-text">
                  <h3 class="modal-title">Gộp dữ liệu thửa đất</h3>
                  <p class="modal-subtitle">Chọn các file thửa đất để hợp nhất thông tin</p>
                </div>
              </div>
            </div>
            <button class="modal-close" onclick="window.infoMerger.closeModal()">&times;</button>
          </div>
          <div class="modal-body">
            <div class="file-list-header">
              <span class="file-count">${files.length} thửa đất</span>
              <button class="select-all-btn" onclick="window.infoMerger.toggleSelectAll()">
                ✓ Chọn tất cả
              </button>
            </div>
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

  toggleSelectAll() {
    const checkboxes = document.querySelectorAll('.file-checkbox');
    const allChecked = Array.from(checkboxes).every(cb => cb.checked);
    const btn = document.querySelector('.select-all-btn');
    
    checkboxes.forEach(cb => {
      cb.checked = !allChecked;
    });
    
    if (btn) {
      btn.textContent = allChecked ? '✓ Chọn tất cả' : '✕ Bỏ chọn tất cả';
    }
  }

  async mergeSelectedFiles() {
    const checkboxes = document.querySelectorAll('.file-checkbox:checked');
    if (checkboxes.length === 0) {
      if (window.showError) window.showError('Vui lòng chọn ít nhất 1 file');
      return;
    }

    const selectedKeys = Array.from(checkboxes).map(cb => cb.value);
    this.closeModal();

    try {
      const allSessionData = window.sessionStorageManager?.getAllSessionData?.();
      if (!allSessionData) {
        if (window.showError) window.showError('Không tìm thấy dữ liệu session');
        return;
      }
      
      const allInfoData = [];
      selectedKeys.forEach(key => {
        const data = allSessionData[key];
        if (data && typeof data === 'object') {
          allInfoData.push(data);
        }
      });

      if (allInfoData.length === 0) {
        if (window.showError) window.showError('Không tìm thấy dữ liệu INFO trong các file đã chọn');
        return;
      }
      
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
    
    const mergedData = {};
    const phMapping = window.stateManager?.getRenderDataStructures?.()?.phMapping || {};
    
    infoDataArray.forEach((infoData) => {
      Object.keys(infoData).forEach(fieldKey => {
        const value = infoData[fieldKey];
        if (!value || value === '') return;
        const fieldDef = phMapping[fieldKey];
        const fieldType = fieldDef?.type;
        
        if (!mergedData[fieldKey]) {
          mergedData[fieldKey] = value;
        } else {
          const existingValue = mergedData[fieldKey];
          
          if (fieldType === 'currency' || fieldType === 'compass') {
          } else {
            if (String(existingValue).trim() === String(value).trim()) {
              return;
            }
          }
          if (fieldType === 'date' || fieldType === 'date_vn_legal') {
            return;
          } else if (fieldType === 'multi-date') {
            try {
              let existingArray = Array.isArray(existingValue) ? existingValue : (typeof existingValue === 'string' && existingValue.startsWith('[')) ? JSON.parse(existingValue) : [existingValue];
              let newArray = Array.isArray(value) ? value : (typeof value === 'string' && value.startsWith('[')) ? JSON.parse(value) : [value];
              const mergedDates = [...existingArray];
              newArray.forEach(date => {
                if (!mergedDates.includes(date)) {
                  mergedDates.push(date);
                }
              });
              
              mergedData[fieldKey] = mergedDates;
            } catch (e) {
              console.warn(`[InfoMerger] Cannot parse multi-date for ${fieldKey}:`, e);
            }
            return;
          } else if (fieldType === 'address-select') {
            return;
          } else if (fieldType === 'land_type' || fieldType === 'land_type_size' || fieldType === 'land_type_detail') {
            const mergedLandTypes = this.mergeLandTypeEntries(existingValue, value, fieldType);
            mergedData[fieldKey] = mergedLandTypes;
          } else if (fieldType === 'land_price_ref') {
            try {
              let existingArray = [];
              let newArray = [];
              if (typeof existingValue === 'string' && existingValue.startsWith('[')) {
                existingArray = JSON.parse(existingValue);
              }
              if (typeof value === 'string' && value.startsWith('[')) {
                newArray = JSON.parse(value);
              }
              
              const mergedArray = [...existingArray];
              const existingIds = new Set(existingArray.map(item => item.id).filter(Boolean));
              
              newArray.forEach(newItem => {
                if (newItem.id && existingIds.has(newItem.id)) {
                  return;
                }
                mergedArray.push(newItem);
              });
              
              mergedData[fieldKey] = JSON.stringify(mergedArray);
            } catch (e) {
              console.warn(`[InfoMerger] Cannot parse land_price_ref for ${fieldKey}:`, e);
            }
          } else if (fieldType === 'price_land') {
            const existingParts = existingValue.split('|').map(v => v.trim()).filter(v => v);
            const newParts = String(value).split('|').map(v => v.trim()).filter(v => v);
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
          } else if (fieldType === 'currency') {
            const parseNumber = (val) => {
              if (!val) return 0;
              const cleaned = String(val).replace(/[,\s₫]/g, '');
              const num = parseFloat(cleaned);
              return isNaN(num) ? 0 : num;
            };
            
            const existingNum = parseNumber(existingValue);
            const newNum = parseNumber(value);
            const total = existingNum + newNum;
            mergedData[fieldKey] = total.toLocaleString('en-US').replace(/,/g, ',');
          } else if (fieldType === 'compass') {
            const parseCompass = (val) => {
              if (!val) return 0;
              const cleaned = String(val).replace(/[,\sm²]/g, '');
              const num = parseFloat(cleaned);
              return isNaN(num) ? 0 : num;
            };
            
            const existingNum = parseCompass(existingValue);
            const newNum = parseCompass(value);
            const total = Math.round((existingNum + newNum) * 100) / 100;
            const formatted = total % 1 === 0 ? String(Math.round(total)) : String(total);
            mergedData[fieldKey] = formatted;
          } else if (fieldType === 'select-or-textarea') {
            const detectSeparator = (str) => {
              return str.includes(';') ? ';' : ',';
            };
            
            const separator = detectSeparator(existingValue);
            const joinSep = separator === ';' ? '; ' : ', ';
            
            const splitByBoth = (str) => {
              return str.split(/[;,]/).map(v => v.trim()).filter(v => v);
            };
            
            const existingValues = splitByBoth(existingValue);
            const newValues = splitByBoth(String(value));
            
            const uniqueValues = [...existingValues];
            newValues.forEach(val => {
              if (!uniqueValues.includes(val)) {
                uniqueValues.push(val);
              }
            });
            
            mergedData[fieldKey] = uniqueValues.join(joinSep);
          } else {
            const hasSemicolon = existingValue.includes(';') || String(value).includes(';');
            
            if (hasSemicolon) {
              const splitByBoth = (str) => {
                return str.split(/[;,]/).map(v => v.trim()).filter(v => v);
              };
            
              const separator = existingValue.includes(';') ? ';' : ',';
              const joinSep = separator === ';' ? '; ' : ', ';
              const existingValues = splitByBoth(existingValue);
              const newValues = splitByBoth(String(value));
              const uniqueValues = [...existingValues];
              newValues.forEach(val => {
                if (!uniqueValues.includes(val)) {
                  uniqueValues.push(val);
                }
              });
              
              mergedData[fieldKey] = uniqueValues.join(joinSep);
            } else {
              const existingValues = existingValue.split(',').map(v => v.trim()).filter(v => v);
              const newValue = String(value).trim();
              
              if (!existingValues.includes(newValue)) {
                mergedData[fieldKey] = existingValue + ', ' + newValue;
              }
            }
          }
        }
      });
    });

    window._infoMergedData = mergedData;
    
    if (window.DataFiller?.fillFormWithMenData) {
      window.DataFiller.fillFormWithMenData(mergedData, '');
    } else {
      this.manualFillForm(mergedData);
    }
    
    setTimeout(() => {
      const firstFilledInput = document.querySelector('[data-ph="GCN_so"], [data-ph="TDS"], [data-ph="TBD"]');
      if (firstFilledInput) {
        firstFilledInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 300);
  }

  mergeLandTypeEntries(existingValue, newValue, fieldType) {
    const codeInfo = new Map();
    const parseEntries = (valueStr) => {
      if (!valueStr || typeof valueStr !== 'string') return [];
      return valueStr.split(';').map(s => s.trim()).filter(Boolean);
    };
    
    const parseEntry = (entry) => {
      const parts = entry.split('|').map(p => p.trim());
      if (fieldType === 'land_type') {
        return { code: parts[0], location: '', area: 0 };
      } else if (fieldType === 'land_type_size') {
        return { code: parts[0], location: '', area: parseFloat(parts[1]) || 0 };
      } else if (fieldType === 'land_type_detail') {
        return { code: parts[0], location: parts[1] || '', area: parseFloat(parts[2]) || 0 };
      }
      
      return null;
    };
    
    const existingEntries = parseEntries(existingValue);
    existingEntries.forEach(entry => {
      const parsed = parseEntry(entry);
      if (!parsed || !parsed.code) return;
      const { code, location, area } = parsed;
      if (!codeInfo.has(code)) {
        codeInfo.set(code, { locationNums: new Set(), totalArea: 0 });
      }
    
      const info = codeInfo.get(code);
      if (location) {
        const locationNums = location.split(',')
          .map(s => s.trim())
          .filter(Boolean)
          .map(s => parseInt(s, 10))
          .filter(n => !isNaN(n));
        locationNums.forEach(n => info.locationNums.add(n));
      }
      
      if (Number.isFinite(area) && area > 0) {
        info.totalArea = Math.round((info.totalArea + area) * 100) / 100;
      }
    });
    
    const newEntries = parseEntries(newValue);
    newEntries.forEach(entry => {
      const parsed = parseEntry(entry);
      if (!parsed || !parsed.code) return;
      const { code, location, area } = parsed;
      if (!codeInfo.has(code)) {
        codeInfo.set(code, { locationNums: new Set(), totalArea: 0 });
      }
      
      const info = codeInfo.get(code);
    
      if (location) {
        const locationNums = location.split(',')
          .map(s => s.trim())
          .filter(Boolean)
          .map(s => parseInt(s, 10))
          .filter(n => !isNaN(n));
        locationNums.forEach(n => info.locationNums.add(n));
      }
      
      if (Number.isFinite(area) && area > 0) {
        info.totalArea = Math.round((info.totalArea + area) * 100) / 100;
      }
    });
    
    const outputEntries = [];
    
    codeInfo.forEach((info, code) => {
      const sortedLocations = [...info.locationNums].sort((a, b) => a - b);
      const locStr = sortedLocations.length > 0 ? sortedLocations.join(', ') : '';
      const areaVal = info.totalArea;
      const areaStr = areaVal % 1 === 0 ? String(Math.round(areaVal)) : String(areaVal);

      if (fieldType === 'land_type') {
        outputEntries.push(code);
      } else if (fieldType === 'land_type_size') {
        outputEntries.push(`${code}|${areaStr}`);
      } else if (fieldType === 'land_type_detail') {
        outputEntries.push(`${code}|${locStr}|${areaStr}`);
      }
    });
    
    return outputEntries.join(';');
  }

  manualFillForm(mergedData) {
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
      }
    });
  }
}

window.infoMerger = new InfoMerger();