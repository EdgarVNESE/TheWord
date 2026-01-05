(function() {
  // ==================== TESSERACT.JS OCR ====================
  // Calls OCR service in main process via IPC
  
  const { ipcRenderer } = require('electron');

  async function scanImage(imageDataUrl, side = 'front') {
    const startTime = performance.now();
    
    try {
      const base64Data = imageDataUrl.replace(/^data:image\/\w+;base64,/, '');
      const tempPath = await ipcRenderer.invoke('save-temp-image', base64Data, side);
      
      const result = await ipcRenderer.invoke('run-ocr', tempPath, side);
      
      await ipcRenderer.invoke('delete-temp-file', tempPath);
      
      const duration = ((performance.now() - startTime) / 1000).toFixed(1);
      
      if (!result.success) {
        throw new Error(result.error || 'OCR failed');
      }
      
      return result;
      
    } catch (error) {
      throw error;
    }
  }

  // ==================== UI MODAL ====================
  function openScanModal(targetSubgroup = null) {
    window.currentOCRTargetSubgroup = targetSubgroup;
    window.currentOCRFrontImage = null;
    window.currentOCRBackImage = null;
    window.currentOCRData = null;
    
    const existingModal = document.getElementById('ocrScanModal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = 'ocrScanModal';
    modal.className = 'modal';
    modal.style.display = 'flex';
    modal.innerHTML = `
      <div class="modal-content ocr-modal-content">
        <div class="modal-header">
          <h3 class="modal-title">📷 Quét CCCD</h3>
          <button class="modal-close" onclick="window.closeOCRModal()">&times;</button>
        </div>
        <div class="modal-body">
          <div class="ocr-upload-container" id="ocrUploadContainer">
            <div class="ocr-upload-row">
              <div class="ocr-upload-box" id="ocrFrontBox">
                <div class="ocr-upload-area" id="ocrFrontUpload">
                  <div class="ocr-upload-icon">🪪</div>
                  <h4>Mặt trước CCCD</h4>
                  <input type="file" id="ocrFrontInput" accept="image/*" style="display: none;">
                  <button class="btn btn-primary btn-sm" onclick="document.getElementById('ocrFrontInput').click()">
                    Chọn ảnh
                  </button>
                </div>
                <div class="ocr-preview-box" id="ocrFrontPreview" style="display: none;">
                  <img id="ocrFrontImg" src="" alt="Front">
                  <button class="btn-remove" onclick="window.removeFrontImage()">✕</button>
                  <span class="ocr-side-label">Mặt trước</span>
                </div>
              </div>
              
              <div class="ocr-upload-box" id="ocrBackBox">
                <div class="ocr-upload-area" id="ocrBackUpload">
                  <div class="ocr-upload-icon">🔙</div>
                  <h4>Mặt sau CCCD</h4>
                  <input type="file" id="ocrBackInput" accept="image/*" style="display: none;">
                  <button class="btn btn-primary btn-sm" onclick="document.getElementById('ocrBackInput').click()">
                    Chọn ảnh
                  </button>
                </div>
                <div class="ocr-preview-box" id="ocrBackPreview" style="display: none;">
                  <img id="ocrBackImg" src="" alt="Back">
                  <button class="btn-remove" onclick="window.removeBackImage()">✕</button>
                  <span class="ocr-side-label">Mặt sau</span>
                </div>
              </div>
            </div>
            
            <div class="ocr-scan-actions">
              <button class="btn btn-primary" id="ocrScanBtn" onclick="window.startOCRScan()" disabled>
                Bắt đầu quét
              </button>
            </div>
          </div>
          
          <div class="ocr-progress-area" id="ocrProgressArea" style="display: none;">
            <div class="ocr-progress-spinner"></div>
            <p id="ocrProgressText">Đang xử lý...</p>
          </div>
          
          <div class="ocr-result-area" id="ocrResultArea" style="display: none;">
            <div class="ocr-stats" id="ocrStats"></div>
            <h4>Kết quả quét:</h4>
            <div class="ocr-result-fields" id="ocrResultFields"></div>
            <div class="ocr-result-actions">
              <button class="btn btn-secondary" onclick="window.resetOCRUpload()">Quét lại</button>
              <button class="btn btn-primary" onclick="window.applyOCRData()">Áp dụng vào form</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    setupModalListeners();
  }

  function setupModalListeners() {
    document.getElementById('ocrFrontInput')?.addEventListener('change', (e) => handleImageSelect(e, 'front'));
    document.getElementById('ocrBackInput')?.addEventListener('change', (e) => handleImageSelect(e, 'back'));
    setupDragDrop('ocrFrontUpload', 'front');
    setupDragDrop('ocrBackUpload', 'back');
  }
  
  function setupDragDrop(elementId, side) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drag-over'); });
    el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      el.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file?.type.startsWith('image/')) loadImage(file, side);
    });
  }

  function handleImageSelect(event, side) {
    const file = event.target.files[0];
    if (file) loadImage(file, side);
  }
  
  function loadImage(file, side) {
    if (file.size > 10 * 1024 * 1024) {
      showError('File quá lớn (tối đa 10MB)');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (e) => {
      if (side === 'front') {
        window.currentOCRFrontImage = e.target.result;
        document.getElementById('ocrFrontImg').src = e.target.result;
        document.getElementById('ocrFrontUpload').style.display = 'none';
        document.getElementById('ocrFrontPreview').style.display = 'block';
      } else {
        window.currentOCRBackImage = e.target.result;
        document.getElementById('ocrBackImg').src = e.target.result;
        document.getElementById('ocrBackUpload').style.display = 'none';
        document.getElementById('ocrBackPreview').style.display = 'block';
      }
      updateScanButton();
    };
    reader.readAsDataURL(file);
  }
  
  function updateScanButton() {
    const btn = document.getElementById('ocrScanBtn');
    const hasFront = !!window.currentOCRFrontImage;
    const hasBack = !!window.currentOCRBackImage;
    btn.disabled = !hasFront && !hasBack;
    btn.textContent = (hasFront && hasBack) ? 'Quét cả 2 mặt' : 
                      hasFront ? 'Quét mặt trước' : 
                      hasBack ? 'Quét mặt sau' : 'Bắt đầu quét';
  }

  window.removeFrontImage = function() {
    window.currentOCRFrontImage = null;
    document.getElementById('ocrFrontUpload').style.display = 'block';
    document.getElementById('ocrFrontPreview').style.display = 'none';
    document.getElementById('ocrFrontInput').value = '';
    updateScanButton();
  };
  
  window.removeBackImage = function() {
    window.currentOCRBackImage = null;
    document.getElementById('ocrBackUpload').style.display = 'block';
    document.getElementById('ocrBackPreview').style.display = 'none';
    document.getElementById('ocrBackInput').value = '';
    updateScanButton();
  };

  window.resetOCRUpload = function() {
    window.removeFrontImage();
    window.removeBackImage();
    document.getElementById('ocrUploadContainer').style.display = 'block';
    document.getElementById('ocrResultArea').style.display = 'none';
    document.getElementById('ocrProgressArea').style.display = 'none';
    window.currentOCRData = null;
  };

  window.startOCRScan = async function() {
    const hasFront = !!window.currentOCRFrontImage;
    const hasBack = !!window.currentOCRBackImage;
    
    if (!hasFront && !hasBack) {
      showError('Vui lòng chọn ít nhất 1 ảnh');
      return;
    }

    try {
      document.getElementById('ocrUploadContainer').style.display = 'none';
      document.getElementById('ocrProgressArea').style.display = 'block';
      document.getElementById('ocrProgressText').textContent = 'Đang khởi tạo OCR...';
      
      const startTime = performance.now();
      let frontData = null, backData = null;
      
      if (hasFront) {
        document.getElementById('ocrProgressText').textContent = 'Đang quét mặt trước...';
        frontData = await scanImage(window.currentOCRFrontImage, 'front');
      }
      
      if (hasBack) {
        document.getElementById('ocrProgressText').textContent = 'Đang quét mặt sau...';
        backData = await scanImage(window.currentOCRBackImage, 'back');
      }
      
      const merged = {
        cccd: frontData?.cccd || '',
        name: frontData?.name || '',
        dob: frontData?.dob || '',
        gender: frontData?.gender || '',
        address: frontData?.address || '',
        issueDate: backData?.issueDate || '',
        issuePlace: backData?.issuePlace || '',
      };
      
      const duration = ((performance.now() - startTime) / 1000).toFixed(1);
      
      window.currentOCRData = merged;
      document.getElementById('ocrProgressArea').style.display = 'none';
      displayOCRResults(merged, duration);
      showSuccess(`Quét thành công! (${duration}s)`);
    } catch (error) {
      console.error('[OCR] Error:', error);
      document.getElementById('ocrProgressArea').style.display = 'none';
      document.getElementById('ocrUploadContainer').style.display = 'block';
      showError('Lỗi OCR: ' + error.message);
    }
  };

  function displayOCRResults(data, duration) {
    const resultArea = document.getElementById('ocrResultArea');
    const resultFields = document.getElementById('ocrResultFields');
    const statsDiv = document.getElementById('ocrStats');

    const fields = ['cccd', 'name', 'dob', 'gender', 'address', 'issueDate', 'issuePlace'];
    const filledCount = fields.filter(f => data[f] && data[f].length > 0).length;

    if (statsDiv) {
      statsDiv.innerHTML = `
        <div class="ocr-stats-box">
          <div class="stat-item"><span class="stat-label">Trường đã điền:</span><span class="stat-value">${filledCount}/${fields.length}</span></div>
          <div class="stat-item"><span class="stat-label">Thời gian:</span><span class="stat-value">${duration}s</span></div>
        </div>
      `;
    }

    const labels = {
      cccd: 'Số CCCD', name: 'Họ tên', dob: 'Ngày sinh', gender: 'Giới tính',
      address: 'Địa chỉ', issueDate: 'Ngày cấp', issuePlace: 'Nơi cấp'
    };

    resultFields.innerHTML = fields.map(f => `
      <div class="ocr-result-field ${data[f] ? 'filled' : 'empty'}">
        <label>${labels[f]}:</label>
        <input type="text" id="ocr_${f}" value="${data[f] || ''}" placeholder="Không nhận diện được">
      </div>
    `).join('');

    resultArea.style.display = 'block';
  }

  window.applyOCRData = function() {
    if (!window.currentOCRData) {
      showError('Không có dữ liệu');
      return;
    }

    const ocrData = {};
    ['cccd', 'name', 'dob', 'gender', 'address', 'issueDate', 'issuePlace'].forEach(key => {
      const input = document.getElementById(`ocr_${key}`);
      if (input?.value.trim()) ocrData[key] = input.value.trim();
    });

    fillFormWithOCRData(ocrData);
    window.closeOCRModal();
    showSuccess('Đã điền dữ liệu vào form');
  };

  function fillFormWithOCRData(ocrData) {
    const targetSubgroup = window.currentOCRTargetSubgroup;
    
    if (targetSubgroup) {
      const subgroupDiv = document.querySelector(`[data-subgroup-id="${targetSubgroup}"]`);
      if (subgroupDiv) {
        const mapping = {
          'name': 'Name', 'gender': 'Gender', 'dob': 'Date',
          'cccd': 'CCCD', 'issuePlace': 'Noi_Cap', 'issueDate': 'Ngay_Cap', 'address': 'Address'
        };
        
        Object.keys(ocrData).forEach(key => {
          const value = ocrData[key];
          if (!value) return;
          
          const phBaseName = mapping[key];
          if (!phBaseName) return;
          
          if (key === 'address') {
            const provinceInput = subgroupDiv.querySelector(`[data-level="province"]`);
            const wardInput = subgroupDiv.querySelector(`[data-level="ward"]`);
            const villageInput = subgroupDiv.querySelector(`[data-level="village"]`);
            
            if (provinceInput || wardInput || villageInput) {
              // Parse: "Thôn 9, Ea Dar, Ea Kar, Đắk Lắk" -> Chi tiết, Xã, Tỉnh
              const parts = value.split(',').map(p => p.trim());
              
              if (parts.length >= 2) {
                let province = parts[parts.length - 1];
                let ward = parts[parts.length - 2];
                let village = parts.slice(0, -2).join(', ');
                
                if (!province.match(/^(tỉnh|thành phố)/i)) {
                  province = 'tỉnh ' + province;
                }
                if (!ward.match(/^(xã|phường|thị trấn)/i)) {
                  ward = 'xã ' + ward;
                }
                
                if (provinceInput) {
                  provinceInput.value = province;
                  provinceInput.dispatchEvent(new Event('input', { bubbles: true }));
                  provinceInput.dispatchEvent(new Event('change', { bubbles: true }));
                }
                
                setTimeout(() => {
                  if (wardInput) {
                    wardInput.disabled = false;
                    wardInput.value = ward;
                    wardInput.dispatchEvent(new Event('input', { bubbles: true }));
                    wardInput.dispatchEvent(new Event('change', { bubbles: true }));
                  }
                  
                  setTimeout(() => {
                    if (villageInput && village) {
                      villageInput.disabled = false;
                      villageInput.value = village;
                      villageInput.dispatchEvent(new Event('input', { bubbles: true }));
                      villageInput.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                  }, 200);
                }, 200);
                return;
              }
            }
          }
          
          let input = subgroupDiv.querySelector(`[data-ph^="${phBaseName}"]`);
          if (input) {
            input.value = key === 'gender' ? (value === 'Nam' ? 'Ông' : 'Bà') : value;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });
        return;
      }
    }
    
    // Fallback
    const mapping = {
      'cccd': ['CCCD', 'So_CCCD'], 'name': ['Name', 'Ho_Ten'],
      'dob': ['Date', 'Ngay_Sinh'], 'gender': ['Gender'],
      'address': ['Address', 'Dia_Chi'], 'issueDate': ['Ngay_Cap'], 'issuePlace': ['Noi_Cap']
    };

    Object.keys(ocrData).forEach(key => {
      (mapping[key] || []).forEach(fieldName => {
        const input = document.querySelector(`[data-ph="${fieldName}"]`);
        if (input && !input.value) {
          input.value = ocrData[key];
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    });
  }

  window.closeOCRModal = function() {
    document.getElementById('ocrScanModal')?.remove();
    window.currentOCRFrontImage = null;
    window.currentOCRBackImage = null;
    window.currentOCRData = null;
  };

  // ==================== EXPORTS ====================
  window.openOCRScanner = openScanModal;
  window.ocrScanner = { openScanModal, scanImage };
})();
