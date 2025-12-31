(function() {
  let worker = null;
  let isInitialized = false;
  const ocrCache = new Map(); // Cache để tránh scan lại

  async function initTesseract() {
    if (isInitialized && worker) return worker;
    
    try {
      const { createWorker } = window.Tesseract;
      
      worker = await createWorker('vie', 1, {
        workerPath: 'node_modules/tesseract.js/dist/worker.min.js',
        langPath: 'node_modules/tesseract.js-core/lang-data',
        corePath: 'node_modules/tesseract.js-core'
      });
      
      isInitialized = true;
      return worker;
    } catch (error) {
      console.error('[OCR] Failed to initialize Tesseract:', error);
      throw new Error('Không thể khởi tạo OCR engine');
    }
  }

  async function terminateWorker() {
    if (worker) {
      await worker.terminate();
      worker = null;
      isInitialized = false;
    }
  }

  // THÊM: Cache đơn giản cho tốc độ
  async function hashImage(imageDataUrl) {
    const sampleSize = Math.min(500, imageDataUrl.length);
    const sample = imageDataUrl.substring(0, sampleSize);
    return btoa(sample).substring(0, 24);
  }

  async function scanImage(imageFile) {
    try {
      // Kiểm tra cache
      const hash = await hashImage(imageFile);
      if (ocrCache.has(hash)) {
        showInfo('✓ Sử dụng kết quả đã lưu');
        return ocrCache.get(hash);
      }

      showInfo('Đang khởi tạo OCR engine...');
      const worker = await initTesseract();
      
      showInfo('Đang tiền xử lý ảnh...');
      const processedImage = await preprocessImage(imageFile);
      
      showInfo('Đang quét ảnh CCCD...');
      
      await worker.setParameters({
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơưĂẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂƯăạảấầẩẫậắằẳẵặẹẻẽềềểỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪễệỉịọỏốồổỗộớờởỡợụủứừỬỮỰỲỴÝỶỸửữựỳỵýỷỹ0123456789 .,/-:',
        tessedit_pageseg_mode: '6',
        preserve_interword_spaces: '1'
      });
      
      const { data: { text } } = await worker.recognize(processedImage);
      
      // DEBUG: Log raw OCR text
      console.log('=== OCR RAW TEXT ===');
      console.log(text);
      console.log('===================');
      
      const parsedData = window.parseCCCDText(text);
      
      // DEBUG: Log parsed result
      console.log('=== PARSED DATA ===');
      console.log(parsedData);
      console.log('===================');
      
      // Lưu cache
      ocrCache.set(hash, parsedData);
      
      return parsedData;
    } catch (error) {
      console.error('[OCR] Scan error:', error);
      throw error;
    }
  }

  // GIỮ NGUYÊN preprocessing gốc (đã hoạt động tốt)
  async function preprocessImage(imageDataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        const scale = 3;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
          const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
          const threshold = 140;
          const value = gray > threshold ? 255 : 0;
          
          data[i] = value;
          data[i + 1] = value;
          data[i + 2] = value;
        }
        
        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = reject;
      img.src = imageDataUrl;
    });
  }

  function openScanModal(targetSubgroup = null) {
    window.currentOCRTargetSubgroup = targetSubgroup;
    
    const existingModal = document.getElementById('ocrScanModal');
    if (existingModal) {
      existingModal.remove();
    }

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
          <div class="ocr-upload-area" id="ocrUploadArea">
            <div class="ocr-upload-icon">📸</div>
            <h4>Chọn ảnh CCCD (cả 2 mặt)</h4>
            <p>Kéo thả 2 ảnh vào đây hoặc click để chọn</p>
            <p class="ocr-hint">Hỗ trợ: JPG, PNG (tối đa 10MB/ảnh) - Chọn cả mặt trước và mặt sau</p>
            <input type="file" id="ocrFileInput" accept="image/*" multiple style="display: none;">
            <button class="btn btn-primary" onclick="document.getElementById('ocrFileInput').click()">
              Chọn 2 ảnh CCCD
            </button>
          </div>
          <div class="ocr-preview-area" id="ocrPreviewArea" style="display: none;">
            <div class="ocr-preview-images">
              <div class="ocr-preview-item">
                <label>Ảnh 1:</label>
                <img id="ocrPreviewImg1" src="" alt="Preview 1">
              </div>
              <div class="ocr-preview-item" id="ocrPreviewItem2" style="display: none;">
                <label>Ảnh 2:</label>
                <img id="ocrPreviewImg2" src="" alt="Preview 2">
              </div>
            </div>
            <div class="ocr-preview-actions">
              <button class="btn btn-secondary" onclick="window.resetOCRUpload()">
                Chọn ảnh khác
              </button>
              <button class="btn btn-primary" onclick="window.startOCRScan()">
                Bắt đầu quét
              </button>
            </div>
          </div>
          <div class="ocr-result-area" id="ocrResultArea" style="display: none;">
            <div class="ocr-stats" id="ocrStats"></div>
            <h4>Kết quả quét:</h4>
            <div class="ocr-result-fields" id="ocrResultFields"></div>
            <div class="ocr-result-actions">
              <button class="btn btn-secondary" onclick="window.closeOCRModal()">
                Hủy
              </button>
              <button class="btn btn-primary" onclick="window.applyOCRData()">
                Áp dụng vào form
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    setupOCRModalListeners();
  }

  function setupOCRModalListeners() {
    const fileInput = document.getElementById('ocrFileInput');
    const uploadArea = document.getElementById('ocrUploadArea');

    if (fileInput) {
      fileInput.addEventListener('change', handleFileSelect);
    }

    if (uploadArea) {
      uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('drag-over');
      });

      uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('drag-over');
      });

      uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('drag-over');
        
        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) {
          handleFiles(files);
        }
      });
    }
  }

  function handleFileSelect(event) {
    const files = Array.from(event.target.files);
    if (files.length > 0) {
      handleFiles(files);
    }
  }

  function handleFile(file) {
    handleFiles([file]);
  }

  function handleFiles(files) {
    if (files.length === 0) return;
    
    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        showError('Vui lòng chỉ chọn file ảnh');
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        showError('File ảnh quá lớn (tối đa 10MB)');
        return;
      }
    }

    window.currentOCRImages = [];
    let loadedCount = 0;

    files.forEach((file, index) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        window.currentOCRImages.push(e.target.result);
        loadedCount++;

        if (loadedCount === files.length) {
          displayPreviews();
        }
      };
      reader.readAsDataURL(file);
    });
  }

  function displayPreviews() {
    const uploadArea = document.getElementById('ocrUploadArea');
    const previewArea = document.getElementById('ocrPreviewArea');
    const previewImg1 = document.getElementById('ocrPreviewImg1');
    const previewImg2 = document.getElementById('ocrPreviewImg2');
    const previewItem2 = document.getElementById('ocrPreviewItem2');

    if (window.currentOCRImages.length > 0) {
      previewImg1.src = window.currentOCRImages[0];
    }

    if (window.currentOCRImages.length > 1) {
      previewImg2.src = window.currentOCRImages[1];
      previewItem2.style.display = 'block';
    } else {
      previewItem2.style.display = 'none';
    }

    if (uploadArea) uploadArea.style.display = 'none';
    if (previewArea) previewArea.style.display = 'block';
  }

  window.resetOCRUpload = function() {
    const uploadArea = document.getElementById('ocrUploadArea');
    const previewArea = document.getElementById('ocrPreviewArea');
    const resultArea = document.getElementById('ocrResultArea');
    const fileInput = document.getElementById('ocrFileInput');

    if (uploadArea) uploadArea.style.display = 'block';
    if (previewArea) previewArea.style.display = 'none';
    if (resultArea) resultArea.style.display = 'none';
    if (fileInput) fileInput.value = '';

    window.currentOCRImages = [];
    window.currentOCRData = null;
  };

  // NÂNG CẤP: Scan song song để tăng tốc (GIỮ NGUYÊN LOGIC)
  window.startOCRScan = async function() {
    if (!window.currentOCRImages || window.currentOCRImages.length === 0) {
      showError('Vui lòng chọn ảnh trước');
      return;
    }

    try {
      const previewArea = document.getElementById('ocrPreviewArea');
      if (previewArea) previewArea.style.display = 'none';

      showInfo(`Đang quét ${window.currentOCRImages.length} ảnh CCCD...`);

      const startTime = performance.now();
      
      // SONG SONG: Scan tất cả ảnh cùng lúc (tăng tốc)
      const scanPromises = window.currentOCRImages.map(img => scanImage(img));
      const results = await Promise.all(scanPromises);
      
      const endTime = performance.now();
      const duration = ((endTime - startTime) / 1000).toFixed(1);
      
      // GIỮ NGUYÊN LOGIC MERGE GỐC
      const mergedData = {
        cccd: '',
        name: '',
        dob: '',
        gender: '',
        nationality: '',
        hometown: '',
        address: '',
        issueDate: '',
        issuePlace: '',
        expiry: ''
      };

      const frontSide = results.find(r => r.name && r.name.length > 0);
      
      results.forEach(result => {
        Object.keys(mergedData).forEach(key => {
          if (key === 'cccd') {
            if (!mergedData.cccd && frontSide && result === frontSide && result.cccd) {
              mergedData.cccd = result.cccd;
            }
          }
          else if (!mergedData[key] && result[key]) {
            mergedData[key] = result[key];
          }
        });
      });
      
      window.currentOCRData = mergedData;
      
      displayOCRResults(mergedData, duration);
      
      showSuccess(`Đã quét ${window.currentOCRImages.length} ảnh thành công! (${duration}s)`);
    } catch (error) {
      console.error('[OCR] Error:', error);
      showError('Không thể quét ảnh: ' + error.message);
      window.resetOCRUpload();
    }
  };

  // THÊM: Hiển thị thống kê
  function displayOCRResults(data, duration = 0) {
    const resultArea = document.getElementById('ocrResultArea');
    const resultFields = document.getElementById('ocrResultFields');
    const statsDiv = document.getElementById('ocrStats');

    if (!resultArea || !resultFields) return;

    // Tính số trường đã điền
    const requiredFields = ['cccd', 'name', 'dob', 'gender', 'address', 'issueDate'];
    const filledCount = requiredFields.filter(f => data[f] && data[f].length > 0).length;
    const totalFields = requiredFields.length;

    // Hiển thị stats
    if (statsDiv && duration > 0) {
      statsDiv.innerHTML = `
        <div class="ocr-stats-box">
          <div class="stat-item">
            <span class="stat-label">Trường đã điền:</span>
            <span class="stat-value">${filledCount}/${totalFields}</span>
          </div>
        </div>
      `;
    }

    const fields = [
      { label: 'Số CCCD', value: data.cccd, key: 'cccd' },
      { label: 'Họ tên', value: data.name, key: 'name' },
      { label: 'Ngày sinh', value: data.dob, key: 'dob' },
      { label: 'Giới tính', value: data.gender, key: 'gender' },
      { label: 'Địa chỉ', value: data.address, key: 'address' },
      { label: 'Ngày cấp', value: data.issueDate, key: 'issueDate' },
      { label: 'Nơi cấp', value: data.issuePlace, key: 'issuePlace' }
    ];

    resultFields.innerHTML = fields.map(field => `
      <div class="ocr-result-field ${field.value ? 'filled' : 'empty'}">
        <label>${field.label}:</label>
        <input type="text" 
               id="ocr_${field.key}" 
               value="${field.value || ''}" 
               placeholder="Không nhận diện được">
      </div>
    `).join('');

    resultArea.style.display = 'block';
  }

  window.applyOCRData = function() {
    if (!window.currentOCRData) {
      showError('Không có dữ liệu để áp dụng');
      return;
    }

    const ocrData = {};
    ['cccd', 'name', 'dob', 'gender', 'address', 'issueDate', 'issuePlace'].forEach(key => {
      const input = document.getElementById(`ocr_${key}`);
      if (input && input.value.trim()) {
        ocrData[key] = input.value.trim();
      }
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
        const fieldMapping = {
          'name': 'Name',
          'gender': 'Gender',
          'dob': 'Date',
          'cccd': 'CCCD',
          'issuePlace': 'Noi_Cap',
          'issueDate': 'Ngay_Cap',
          'address': 'Address'
        };
        
        let filledCount = 0;
        Object.keys(ocrData).forEach(key => {
          const value = ocrData[key];
          if (!value) return;
          
          const phBaseName = fieldMapping[key];
          if (!phBaseName) return;
          
          if (key === 'address') {
            let addressInput = subgroupDiv.querySelector(`[data-ph^="${phBaseName}"]`);
            
            if (!addressInput) {
              const provinceInput = subgroupDiv.querySelector(`[data-level="province"]`);
              const wardInput = subgroupDiv.querySelector(`[data-level="ward"]`);
              const villageInput = subgroupDiv.querySelector(`[data-level="village"]`);
              
              if (provinceInput || wardInput || villageInput) {
                const parts = value.split(',').map(p => p.trim());
                
                if (parts.length >= 3) {
                  let province = parts[parts.length - 1];
                  if (!province.startsWith('tỉnh ') && !province.startsWith('thành phố ')) {
                    province = 'tỉnh ' + province;
                  }
                  
                  let ward = parts[parts.length - 2];
                  if (!ward.startsWith('xã ') && !ward.startsWith('phường ') && !ward.startsWith('thị trấn ')) {
                    ward = 'xã ' + ward;
                  }
                  
                  const village = parts.slice(0, parts.length - 2).join(', ');
                  
                  if (provinceInput) {
                    provinceInput.value = province;
                    provinceInput.dispatchEvent(new Event('input', { bubbles: true }));
                    provinceInput.dispatchEvent(new Event('change', { bubbles: true }));
                    filledCount++;
                  }
                  
                  setTimeout(() => {
                    if (wardInput) {
                      wardInput.disabled = false;
                      wardInput.value = ward;
                      wardInput.dispatchEvent(new Event('input', { bubbles: true }));
                      wardInput.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    
                    setTimeout(() => {
                      if (villageInput) {
                        villageInput.disabled = false;
                        villageInput.value = village;
                        villageInput.dispatchEvent(new Event('input', { bubbles: true }));
                        villageInput.dispatchEvent(new Event('change', { bubbles: true }));
                      }
                    }, 300);
                  }, 300);
                  
                  filledCount += 2;
                }
                
                return;
              }
            }
            
            if (addressInput) {
              addressInput.value = value;
              addressInput.dispatchEvent(new Event('input', { bubbles: true }));
              addressInput.dispatchEvent(new Event('change', { bubbles: true }));
              filledCount++;
            }
            
            return;
          }
          
          let input = subgroupDiv.querySelector(`[data-ph^="${phBaseName}"]`);
          
          if (input) {
            if (key === 'gender') {
              input.value = value === 'Nam' ? 'Ông' : 'Bà';
            } else {
              input.value = value;
            }
            
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
            input.dispatchEvent(new Event('blur', { bubbles: true }));
            
            input.focus();
            input.blur();
            
            filledCount++;
          }
        });
        
        showSuccess(`Đã điền ${filledCount} trường vào form`);
        return;
      }
    }
    
    const mapping = {
      'cccd': ['CCCD', 'So_CCCD', 'CCCD1', 'CCCD2'],
      'name': ['Name', 'Ten', 'Ho_Ten', 'Name1', 'Name2'],
      'dob': ['Date', 'Ngay_Sinh', 'DOB', 'Ngay_Sinh1', 'Ngay_Sinh2'],
      'gender': ['Gender', 'Gioi_Tinh', 'Gender1', 'Gender2'],
      'address': ['Address', 'Dia_Chi', 'Noi_Thuong_Tru', 'Address1', 'Address2'],
      'issueDate': ['Ngay_Cap', 'Ngay_Cap_CCCD', 'Ngay_CapD'],
      'issuePlace': ['Noi_Cap', 'Noi_Cap_CCCD', 'Noi_CapD']
    };

    Object.keys(ocrData).forEach(key => {
      const value = ocrData[key];
      const possibleFields = mapping[key] || [];

      possibleFields.forEach(fieldName => {
        const input = document.querySelector(`[data-ph="${fieldName}"]`);
        if (input && !input.value) {
          input.value = value;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    });

    if (ocrData.gender) {
      const genderInput = document.querySelector('[data-ph="Gender"]') || document.querySelector('[data-ph="Gender1"]');
      if (genderInput && !genderInput.value) {
        genderInput.value = ocrData.gender === 'Nam' ? 'Ông' : 'Bà';
        genderInput.dispatchEvent(new Event('change', { bubbles: true }));
      }

      const sexInput = document.querySelector('[data-ph="Sex"]') || document.querySelector('[data-ph="Sex1"]');
      if (sexInput && !sexInput.value) {
        sexInput.value = ocrData.gender;
        sexInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  }

  window.closeOCRModal = function() {
    const modal = document.getElementById('ocrScanModal');
    if (modal) {
      modal.remove();
    }
    window.currentOCRImages = [];
    window.currentOCRData = null;
  };

  window.openOCRScanner = openScanModal;

  if (typeof window !== 'undefined') {
    window.ocrScanner = {
      openScanModal,
      scanImage,
      terminateWorker
    };
  }

  window.addEventListener('beforeunload', () => {
    terminateWorker();
  });
})();