(function() {

  function openScanModal(targetSubgroup = null) {
    window.currentOCRTargetSubgroup = targetSubgroup;
    window.currentOCRImage = null;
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
          <h3 class="modal-title">Quét mã QR CCCD</h3>
          <button class="modal-close" onclick="window.closeOCRModal()">&times;</button>
        </div>
        <div class="modal-body">
          <div class="ocr-upload-container" id="ocrUploadContainer">
            <div class="ocr-upload-box" id="ocrBox" style="max-width:420px;margin:0 auto;">
              <div class="ocr-upload-area" id="ocrUpload">
                <div class="ocr-upload-icon">📷</div>
                <h4>Chọn ảnh CCCD có mã QR</h4>
                <input type="file" id="ocrInput" accept="image/*" style="display:none;">
                <button class="btn btn-primary btn-sm" onclick="document.getElementById('ocrInput').click()">Chọn ảnh</button>
              </div>
              <div class="ocr-preview-box" id="ocrPreview" style="display:none;">
                <img id="ocrImg" src="" alt="CCCD">
                <button class="btn-remove" onclick="window.removeOCRImage()">✕</button>
              </div>
            </div>

            <div class="ocr-scan-actions" style="margin-top:16px;">
              <button class="btn btn-primary" id="ocrScanBtn" onclick="window.startQRScan()" disabled>
                📷 Quét mã
              </button>
            </div>
          </div>

          <div class="ocr-progress-area" id="ocrProgressArea" style="display:none;">
            <div class="ocr-progress-spinner"></div>
            <p id="ocrProgressText">Đang xử lý...</p>
          </div>

          <div class="ocr-result-area" id="ocrResultArea" style="display:none;">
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
    setupListeners();
  }

  function setupListeners() {
    const input = document.getElementById('ocrInput');
    if (input) {
      input.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) loadImage(file);
      });
    }
    const el = document.getElementById('ocrUpload');
    if (el) {
      el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drag-over'); });
      el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
      el.addEventListener('drop', (e) => {
        e.preventDefault();
        el.classList.remove('drag-over');
        const file = e.dataTransfer.files[0];
        if (file?.type.startsWith('image/')) loadImage(file);
      });
    }
  }

  function loadImage(file) {
    if (file.size > 10 * 1024 * 1024) {
      showError('File quá lớn (tối đa 10MB)');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      window.currentOCRImage = e.target.result;
      document.getElementById('ocrImg').src = e.target.result;
      document.getElementById('ocrUpload').style.display = 'none';
      document.getElementById('ocrPreview').style.display = 'block';
      const btn = document.getElementById('ocrScanBtn');
      if (btn) btn.disabled = false;
    };
    reader.readAsDataURL(file);
  }

  window.removeOCRImage = function() {
    window.currentOCRImage = null;
    document.getElementById('ocrUpload').style.display = 'block';
    document.getElementById('ocrPreview').style.display = 'none';
    document.getElementById('ocrInput').value = '';
    const btn = document.getElementById('ocrScanBtn');
    if (btn) btn.disabled = true;
  };

  window.resetOCRUpload = function() {
    window.removeOCRImage();
    document.getElementById('ocrUploadContainer').style.display = 'block';
    document.getElementById('ocrResultArea').style.display = 'none';
    document.getElementById('ocrProgressArea').style.display = 'none';
    window.currentOCRData = null;
  };

  window.closeOCRModal = function() {
    document.getElementById('ocrScanModal')?.remove();
    window.currentOCRImage = null;
    window.currentOCRData = null;
  };

  window.openOCRScanner = openScanModal;

  // --- QR Code Scanner (enhanced) ---
  function getCanvasWithGrayScale(img) {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      data[i] = data[i + 1] = data[i + 2] = gray;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
  }

  function enhanceContrast(ctx, w, h) {
    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    let min = 255, max = 0;
    for (let i = 0; i < data.length; i += 4) {
      const gray = data[i];
      if (gray < min) min = gray;
      if (gray > max) max = gray;
    }
    const range = max - min || 1;
    const scale = 255 / range;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.round((data[i] - min) * scale);
      data[i] = data[i + 1] = data[i + 2] = Math.max(0, Math.min(255, v));
    }
    ctx.putImageData(imageData, 0, 0);
  }

  function tryScan(imageData, width, height) {
    const code = jsQR(imageData.data, width, height, { inversionAttempts: 'dontInvert' });
    if (code) return code;
    // Also try with invert allowed (covers dark-background QR codes)
    return jsQR(imageData.data, width, height, { inversionAttempts: 'attemptBoth' });
  }

  function scanAtScale(img, scale, tryGray, tryContrast) {
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    if (tryContrast) enhanceContrast(ctx, w, h);

    const imageData = ctx.getImageData(0, 0, w, h);
    return tryScan(imageData, w, h);
  }

  function scanQRCode(imageDataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        console.log('[OCR] Image loaded:', img.width, 'x', img.height);

        // Strategy 1: grayscale + contrast at multiple scales
        const scales = [0.5, 1, 1.5, 2, 3];
        let code = null;
        let foundAt = '';

        for (const scale of scales) {
          if (code) break;
          for (const gray of [false, true]) {
            if (code) break;
            for (const contrast of [false, true]) {
              const c = scanAtScale(img, scale, gray, contrast);
              if (c) {
                code = c;
                foundAt = `scale=${scale} gray=${gray} contrast=${contrast}`;
                break;
              }
            }
          }
        }

        if (code) {
          console.log('[OCR] QR found at:', foundAt);
          console.log('[OCR] Raw QR data:', code.data);
          try {
            const data = parseQRData(code.data);
            console.log('[OCR] Parsed result:', data);
            resolve({ success: true, data, raw: code.data });
          } catch (e) {
            reject(new Error('Không thể đọc dữ liệu QR: ' + e.message));
          }
        } else {
          reject(new Error('Không tìm thấy mã QR trong ảnh'));
        }
      };
      img.onerror = () => reject(new Error('Không thể tải ảnh'));
      img.src = imageDataUrl;
    });
  }

  function parseQRData(raw) {
    const result = {
      cccd: '', name: '', dob: '', gender: '',
      hometown: '', address: '', issueDate: '', issuePlace: ''
    };

    // Format pipe-delimited: CCCD(12s)|DocNo(9s)|Name|DOB(8s)|Gender|Address|IssueDate(8s)||||
    if (raw.includes('|')) {
      const parts = raw.split('|');
      if (parts.length >= 1) result.cccd = parts[0].trim();
      if (parts.length >= 3) result.name = parts[2].trim().toUpperCase();
      if (parts.length >= 4) {
        const dobRaw = parts[3].trim();
        // Chỉ lấy nếu đúng 8 số (DDMMYYYY)
        result.dob = (dobRaw.length === 8 && /^\d{8}$/.test(dobRaw))
          ? parseVietnameseDate(dobRaw) : '';
      }
      if (parts.length >= 5) result.gender = parseGender(parts[4].trim());
      if (parts.length >= 6) result.address = parts[5].trim();
      if (parts.length >= 7) {
        const issueRaw = parts[6].trim();
        // Chỉ lấy nếu đúng 8 số (DDMMYYYY)
        result.issueDate = (issueRaw.length === 8 && /^\d{8}$/.test(issueRaw))
          ? parseVietnameseDate(issueRaw) : '';
      }
      return result;
    }

    // Format colon-delimited (fallback)
    const lines = raw.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx === -1) continue;
      const key = trimmed.substring(0, colonIdx).trim().toLowerCase();
      const value = trimmed.substring(colonIdx + 1).trim();

      switch (key) {
        case 'id': case 'so': case 'number':
          result.cccd = value.replace(/\s/g, '');
          break;
        case 'name': case 'ho va ten': case 'full name': case 'hoten':
          result.name = value.trim().toUpperCase();
          break;
        case 'birth': case 'dob': case 'ngay sinh': case 'date of birth':
          result.dob = parseVietnameseDate(value);
          break;
        case 'sex': case 'gender': case 'gioi tinh': case 'gt':
          result.gender = parseGender(value);
          break;
        case 'home': case 'hometown': case 'que quan': case 'place of origin': case 'birth place':
          result.hometown = value;
          break;
        case 'address': case 'resident': case 'thuong tru': case 'permanent address':
          result.address = value;
          break;
        case 'issue date': case 'date of issue': case 'ngay cap': case 'doe': case 'doc':
          result.issueDate = parseVietnameseDate(value);
          break;
        case 'issue place': case 'noi cap': case 'poi':
          result.issuePlace = value;
          break;
      }
    }

    if (!result.cccd) {
      const m = raw.match(/\b(\d{9}|\d{12})\b/);
      if (m) result.cccd = m[1];
    }

    return result;
  }

  function parseVietnameseDate(value) {
    const cleaned = value.replace(/\s+/g, ' ').trim();
    const fmts = [
      { re: /(\d{2})\/(\d{2})\/(\d{4})/, swap: false },
      { re: /(\d{2})-(\d{2})-(\d{4})/, swap: false },
      { re: /(\d{2})\.(\d{2})\.(\d{4})/, swap: false },
      { re: /(\d{4})-(\d{2})-(\d{2})/, swap: true },
      // DDMMYYYY without separator (e.g. 12101959)
      { re: /^(\d{2})(\d{2})(\d{4})$/, swap: false },
    ];
    for (const fmt of fmts) {
      const m = cleaned.match(fmt.re);
      if (m) {
        if (fmt.swap) return `${m[3].padStart(2,'0')}/${m[2].padStart(2,'0')}/${m[1]}`;
        return `${m[1].padStart(2,'0')}/${m[2].padStart(2,'0')}/${m[3]}`;
      }
    }
    return cleaned;
  }

  function parseGender(value) {
    const v = value.toLowerCase().trim();
    if (['nam','male','m'].includes(v)) return 'Nam';
    if (['nu','nữ','female','f'].includes(v)) return 'Nữ';
    return value;
  }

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
          'name': 'Name', 'gender': 'GT', 'dob': 'Date',
          'cccd': 'CCCD', 'issuePlace': 'Noi_cap', 'issueDate': 'Ngay_cap', 'address': 'Noi_tt_m'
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
              const parts = value.split(',').map(p => p.trim());
              if (parts.length >= 2) {
                let province = parts[parts.length - 1];
                let ward = parts[parts.length - 2];
                let village = parts.slice(0, -2).join(', ');
                if (!province.match(/^(tỉnh|thành phố)/i)) {province = 'tỉnh ' + province;}
                if (!ward.match(/^(xã|phường|thị trấn)/i)) {ward = 'xã ' + ward;}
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
            input.dispatchEvent(new Event('blur', { bubbles: true }));
          }
        });
        return;
      }
    }

    const mapping = {
      'cccd': ['CCCD', 'So_CCCD'], 'name': ['Name', 'Ho_Ten'],
      'dob': ['Date', 'Ngay_Sinh'], 'gender': ['GT'],
      'address': ['Noi_tt_m'], 'issueDate': ['Ngay_cap'], 'issuePlace': ['Noi_cap']
    };

    Object.keys(ocrData).forEach(key => {
      const value = ocrData[key];
      (mapping[key] || []).forEach(fieldName => {
        const input = document.querySelector(`[data-ph="${fieldName}"]`);
        if (input && !input.value) {
          input.value = value;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('blur', { bubbles: true }));
        }
      });
    });
  }

  window.startQRScan = async function() {
    if (!window.currentOCRImage) {
      showError('Vui lòng chọn ảnh CCCD có mã QR');
      return;
    }

    document.getElementById('ocrUploadContainer').style.display = 'none';
    document.getElementById('ocrProgressArea').style.display = 'block';
    document.getElementById('ocrProgressText').textContent = 'Đang quét mã QR...';

    try {
      const startTime = performance.now();
      const result = await scanQRCode(window.currentOCRImage);
      const duration = ((performance.now() - startTime) / 1000).toFixed(1);

      const merged = {
        cccd: result.data.cccd || '',
        name: result.data.name || '',
        dob: result.data.dob || '',
        gender: result.data.gender || '',
        address: result.data.address || result.data.hometown || '',
        issueDate: result.data.issueDate || '',
        issuePlace: result.data.issuePlace || '',
      };

      window.currentOCRData = merged;
      document.getElementById('ocrProgressArea').style.display = 'none';
      displayOCRResults(merged, duration);
      showSuccess(`Quét QR thành công! (${duration}s)`);
    } catch (error) {
      document.getElementById('ocrProgressArea').style.display = 'none';
      document.getElementById('ocrUploadContainer').style.display = 'block';
      showError('Lỗi quét QR: ' + error.message);
    }
  };
})();
