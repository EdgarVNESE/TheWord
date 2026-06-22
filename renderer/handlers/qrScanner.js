(function() {
  const jsQR = require('jsqr');

  async function scanQRCode(imageDataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code) {
          try {
            const data = parseQRData(code.data);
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
    const lines = raw.split('\n');
    const result = {
      cccd: '',
      name: '',
      dob: '',
      gender: '',
      hometown: '',
      address: '',
      issueDate: '',
      issuePlace: '',
      _raw: raw
    };

    for (const line of lines) {
      const trimmed = line.trim();
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx === -1) continue;

      const key = trimmed.substring(0, colonIdx).trim().toLowerCase();
      const value = trimmed.substring(colonIdx + 1).trim();

      switch (key) {
        case 'id':
        case 'so':
        case 'number':
          result.cccd = value.replace(/\s/g, '');
          break;
        case 'name':
        case 'ho va ten':
        case 'full name':
        case 'hoten':
          result.name = normalizeName(value);
          break;
        case 'birth':
        case 'dob':
        case 'ngay sinh':
        case 'date of birth':
          result.dob = parseVietnameseDate(value);
          break;
        case 'sex':
        case 'gender':
        case 'gioi tinh':
        case 'gt':
          result.gender = parseGender(value);
          break;
        case 'home':
        case 'hometown':
        case 'que quan':
        case 'place of origin':
        case 'birth place':
          result.hometown = value;
          break;
        case 'address':
        case 'resident':
        case 'thuong tru':
        case 'permanent address':
          result.address = value;
          break;
        case 'issue date':
        case 'date of issue':
        case 'ngay cap':
        case 'doe':
        case 'doc':
          result.issueDate = parseVietnameseDate(value);
          break;
        case 'issue place':
        case 'noi cap':
        case 'poi':
          result.issuePlace = value;
          break;
      }
    }

    if (!result.cccd) {
      const cccdMatch = raw.match(/\b(\d{9}|\d{12})\b/);
      if (cccdMatch) result.cccd = cccdMatch[1];
    }

    return result;
  }

  function normalizeName(name) {
    return name.trim().toUpperCase();
  }

  function parseVietnameseDate(value) {
    const cleaned = value.replace(/\s+/g, ' ').trim();
    const formats = [
      /(\d{2})\/(\d{2})\/(\d{4})/,
      /(\d{4})-(\d{2})-(\d{2})/,
      /(\d{2})-(\d{2})-(\d{4})/,
      /(\d{2})\.(\d{2})\.(\d{4})/,
    ];

    for (const fmt of formats) {
      const m = cleaned.match(fmt);
      if (m) {
        if (fmt.source.startsWith('(\\d{4})')) {
          return `${m[3].padStart(2,'0')}/${m[2].padStart(2,'0')}/${m[1]}`;
        }
        return `${m[1].padStart(2,'0')}/${m[2].padStart(2,'0')}/${m[3]}`;
      }
    }

    const isoMatch = cleaned.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return `${isoMatch[3].padStart(2,'0')}/${isoMatch[2].padStart(2,'0')}/${isoMatch[1]}`;
    }

    return cleaned;
  }

  function parseGender(value) {
    const v = value.toLowerCase().trim();
    if (['nam', 'male', 'm'].includes(v)) return 'Nam';
    if (['nu', 'nữ', 'female', 'f'].includes(v)) return 'Nữ';
    return value;
  }

  window.qrScanner = { scanQRCode, parseQRData };

  window.startQRScan = async function() {
    const hasFront = !!window.currentOCRFrontImage;
    const hasBack = !!window.currentOCRBackImage;

    const imageDataUrl = hasBack ? window.currentOCRBackImage : (hasFront ? window.currentOCRFrontImage : null);
    const side = hasBack ? 'mặt sau (QR)' : 'mặt trước';

    if (!imageDataUrl) {
      showError('Vui lòng chọn ảnh CCCD có mã QR');
      return;
    }

    document.getElementById('ocrUploadContainer').style.display = 'none';
    document.getElementById('ocrProgressArea').style.display = 'block';
    document.getElementById('ocrProgressText').textContent = 'Đang quét mã QR...';

    try {
      const startTime = performance.now();
      const result = await scanQRCode(imageDataUrl);
      const duration = ((performance.now() - startTime) / 1000).toFixed(1);

      const merged = {
        cccd: result.data.cccd || '',
        name: result.data.name || '',
        dob: result.data.dob || '',
        gender: result.data.gender || '',
        hometown: result.data.hometown || '',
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
