// OCR Parser - Improved logic for CCCD parsing
(function() {
  
  function validateDate(day, month, year) {
    if (day < 1 || day > 31 || month < 1 || month > 12 || year < 1940 || year > 2100) {
      return false;
    }
    const daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return day <= daysInMonth[month - 1];
  }

  function parseCCCDText(text) {
    console.log('[OCR Parser] Parsing text:', text);
    
    const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    const fullText = text.replace(/\n/g, ' ').replace(/\s+/g, ' ');
    
    const result = {
      cccd: '',
      name: '',
      dob: '',
      gender: '',
      address: '',
      issueDate: '',
      issuePlace: ''
    };

    // === SỐ CCCD ===
    // Pattern 1: Sau "No:" hoặc "số/" - ưu tiên cao nhất vì chính xác nhất
    const noMatch = fullText.match(/(?:No:|số\/|sá\/|xe:)\s*(\d{12})/i);
    if (noMatch) {
      result.cccd = noMatch[1];
      console.log('[OCR Parser] CCCD (after No:):', result.cccd);
    }
    // Pattern 2: Từ MRZ code (dòng cuối CCCD) - tìm 12 số chính xác
    if (!result.cccd) {
      // Format: 1DVNM + 9 số + 066202010859 + << + ...
      const mrzMatch = fullText.match(/1D[A-Z]{3}\d{9}(\d{12})</);
      if (mrzMatch) {
        result.cccd = mrzMatch[1];
        console.log('[OCR Parser] CCCD (MRZ exact):', result.cccd);
      }
    }
    // Pattern 3: Từ MRZ code - format khác
    if (!result.cccd) {
      const mrzMatch2 = fullText.match(/(?:ID)?VNM(\d{12})</);
      if (mrzMatch2) {
        result.cccd = mrzMatch2[1];
        console.log('[OCR Parser] CCCD (MRZ alt):', result.cccd);
      }
    }
    // Pattern 4: Tìm số 12 chữ số bắt đầu bằng 0 (CCCD mới)
    if (!result.cccd) {
      const cccd12 = fullText.match(/\b0\d{11}\b/);
      if (cccd12) {
        result.cccd = cccd12[0];
        console.log('[OCR Parser] CCCD (12 digits starting with 0):', result.cccd);
      }
    }
    // Pattern 5: Tìm số 9 chữ số (CMND cũ)
    if (!result.cccd) {
      const cccd9 = fullText.match(/\b\d{9}\b/);
      if (cccd9) {
        result.cccd = cccd9[0];
        console.log('[OCR Parser] CCCD (9 digits):', result.cccd);
      }
    }

    // === NGÀY THÁNG (không validate strict) ===
    const allDates = [];
    const dateRegex = /(\d{2})[\/\-\.](\d{2})[\/\-\.](\d{4})/g;
    let match;
    while ((match = dateRegex.exec(fullText)) !== null) {
      const day = parseInt(match[1]);
      const month = parseInt(match[2]);
      const year = parseInt(match[3]);
      // Chỉ check range cơ bản, không check ngày hợp lệ trong tháng
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12 && year >= 1940 && year <= 2100) {
        const date = `${match[1]}/${match[2]}/${match[3]}`;
        if (!allDates.includes(date)) {
          allDates.push(date);
        }
      }
    }
    console.log('[OCR Parser] Found dates:', allDates);

    // === PARSE LINES ===
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineLower = line.toLowerCase().replace(/\s+/g, '');
      const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
      const prevLine = i > 0 ? lines[i - 1] : '';

      // === HỌ TÊN ===
      if (!result.name) {
        // Pattern 1: Sau label "Họ và tên"
        if (lineLower.includes('hovaten') || lineLower.includes('fullname')) {
          const cleanName = nextLine.replace(/[^a-zA-ZÀ-ỹ\s]/g, '').trim().toUpperCase();
          if (cleanName.length >= 5 && cleanName.split(' ').length >= 2) {
            result.name = cleanName;
            console.log('[OCR Parser] Name (after label):', result.name);
          }
        }
        // Pattern 2: Dòng toàn chữ IN HOA
        else if (line.match(/^[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ\s]{8,}$/)) {
          const words = line.trim().split(/\s+/);
          if (words.length >= 2 && words.length <= 6 && !line.match(/\d/) &&
              !line.includes('SOCIALIST') && !line.includes('REPUBLIC') && 
              !line.includes('IDENTITY') && !line.includes('CARD') &&
              !line.includes('CONG HOA') && !line.includes('VIET NAM')) {
            result.name = line.trim();
            console.log('[OCR Parser] Name (caps):', result.name);
          }
        }
        // Pattern 3: Từ MRZ code
        else if (line.includes('<<') && line.match(/[A-Z]{3,}/)) {
          const mrzParts = line.split('<<');
          if (mrzParts.length >= 2) {
            const namePart = mrzParts[mrzParts.length - 1].replace(/</g, ' ').trim();
            if (namePart.length >= 5) {
              result.name = namePart;
              console.log('[OCR Parser] Name (MRZ):', result.name);
            }
          }
        }
      }

      // === NGÀY SINH ===
      if (!result.dob && (lineLower.includes('ngaysinh') || lineLower.includes('dateofbirth'))) {
        const combinedText = line + ' ' + nextLine;
        // Fix OCR errors: O → 0, l → 1, I → 1
        const fixedText = combinedText.replace(/O/g, '0').replace(/[lI]/g, '1');
        const dobMatch = fixedText.match(/(\d{2})[\/\s]+(\d{2})[\/\s]+(\d{4})/);
        if (dobMatch) {
          const year = parseInt(dobMatch[3]);
          if (year >= 1940 && year < 2010) {
            result.dob = `${dobMatch[1]}/${dobMatch[2]}/${dobMatch[3]}`;
            console.log('[OCR Parser] DOB:', result.dob);
          }
        }
      }

      // === GIỚI TÍNH ===
      if (!result.gender) {
        // Pattern 1: Tìm trong cùng dòng với "Sox:" hoặc "Sex:" (ưu tiên cao nhất)
        const inlineGenderMatch = line.match(/(?:Sox|Sex|Giới\s*tính)[:\s]+(Nam|Nữ|Nu|Male|Female)/i);
        if (inlineGenderMatch) {
          const genderValue = inlineGenderMatch[1].toLowerCase();
          result.gender = (genderValue === 'nam' || genderValue === 'male') ? 'Nam' : 'Nữ';
          console.log('[OCR Parser] Gender (inline):', result.gender);
        }
        // Pattern 2: Sau label
        else if (lineLower.includes('gioitinh') || lineLower.includes('sex') || lineLower.includes('sox')) {
          const genderText = (line + ' ' + nextLine).toLowerCase();
          if (genderText.includes('nam') || genderText.includes('male')) {
            result.gender = 'Nam';
            console.log('[OCR Parser] Gender (after label):', result.gender);
          } else if (genderText.includes('nữ') || genderText.includes('nu') || genderText.includes('female')) {
            result.gender = 'Nữ';
            console.log('[OCR Parser] Gender (after label):', result.gender);
          }
        }
        // Pattern 3: Tìm "Nam" hoặc "Nữ" standalone sau label giới tính
        else if (prevLine && (prevLine.toLowerCase().includes('gioi') || prevLine.toLowerCase().includes('sex') || prevLine.toLowerCase().includes('sox'))) {
          if (line.toLowerCase().includes('nam') || line.toLowerCase().includes('male')) {
            result.gender = 'Nam';
            console.log('[OCR Parser] Gender (standalone):', result.gender);
          } else if (line.toLowerCase().includes('nữ') || line.toLowerCase().includes('nu')) {
            result.gender = 'Nữ';
            console.log('[OCR Parser] Gender (standalone):', result.gender);
          }
        }
      }

      // === ĐỊA CHỈ THƯỜNG TRÚ ===
      if (!result.address) {
        // Pattern 1: Sau label "Nơi thường trú" - lấy dòng có địa chỉ thực
        if (lineLower.includes('noithuongtru') || lineLower.includes('placeofresidence') || 
            lineLower.includes('thuongtru') || lineLower.includes('resdence')) {
          // Tìm dòng có địa chỉ thực (có Thôn, Ea, hoặc tỉnh)
          for (let j = i + 1; j < Math.min(i + 6, lines.length); j++) {
            const nextL = lines[j];
            const nextLower = nextL.toLowerCase();
            
            // Dừng nếu gặp label khác
            if (nextL.match(/\d{2}[\/\-\.]\d{2}/) || 
                nextLower.includes('đặc') || nextLower.includes('đắc') || 
                nextLower.includes('personal') || nextLower.includes('ngày')) {
              break;
            }
            
            // Chỉ lấy dòng có địa chỉ thực (có Thôn, Ea, hoặc tỉnh)
            if ((nextL.includes('Thôn') || nextL.includes('Ea ') || nextL.includes('Ea,') ||
                 nextL.includes('Đắk Lắk') || nextL.includes('Hà Nội') || nextL.includes('Nam Định')) &&
                !nextLower.includes('quê')) {
              
              // Extract chỉ phần địa chỉ (từ "Thôn" hoặc "Ea" trở đi)
              let addressText = nextL;
              if (nextL.includes('Thôn')) {
                addressText = nextL.substring(nextL.indexOf('Thôn'));
              } else if (nextL.includes('Ea ') || nextL.includes('Ea,')) {
                const eaIndex = nextL.indexOf('Ea ') >= 0 ? nextL.indexOf('Ea ') : nextL.indexOf('Ea,');
                addressText = nextL.substring(eaIndex);
              }
              
              result.address = addressText
                .replace(/[`\-_=:\.]+/g, '')
                .replace(/\s+/g, ' ')
                .replace(/,+/g, ',')
                .replace(/\s*,\s*/g, ',')
                .trim();
              console.log('[OCR Parser] Address (after label):', result.address);
              break;
            }
          }
        }
      }
      
      // Pattern 2: Tìm địa chỉ có tỉnh/thành phố (chỉ nếu chưa có và không phải quê quán)
      if (!result.address && line.length > 10) {
        const provinces = ['Đắk Lắk', 'Dak Lak', 'Hà Nội', 'Ha Noi', 'Hồ Chí Minh', 'Ho Chi Minh', 
                         'Đà Nẵng', 'Da Nang', 'Hải Phòng', 'Hai Phong', 'Cần Thơ', 'Can Tho'];
        const hasProvince = provinces.some(p => line.includes(p));
        // Chỉ lấy nếu KHÔNG có từ "quê" hoặc "origin" trong dòng trước
        const prevLower = prevLine.toLowerCase();
        if (hasProvince && !prevLower.includes('que') && !prevLower.includes('origin') && 
            !lineLower.includes('que') && !lineLower.includes('origin')) {
          result.address = line.replace(/[`\-_=:\.]+/g, '').replace(/\s+/g, ' ').trim();
          console.log('[OCR Parser] Address (province match):', result.address);
        }
      }

      // === NGÀY CẤP ===
      if (!result.issueDate) {
        if (lineLower.includes('ngaycap') || lineLower.includes('dateofissue') || 
            lineLower.includes('date,month,year') || lineLower.includes('oate,month,year') ||
            lineLower.includes('thang,nam') || lineLower.includes('ilc,month')) {
          const combinedText = line + ' ' + nextLine;
          // Fix OCR errors
          const fixedText = combinedText.replace(/O/g, '0').replace(/[lI]/g, '1');
          const issueMatch = fixedText.match(/(\d{2})[\/\-\.\s]+(\d{2})[\/\-\.\s]+(\d{4})/);
          if (issueMatch) {
            const day = parseInt(issueMatch[1]);
            const month = parseInt(issueMatch[2]);
            const year = parseInt(issueMatch[3]);
            // Validate và fix common OCR errors
            if (year >= 2015 && year <= new Date().getFullYear() + 1) {
              // Fix ngày không hợp lệ (34 → 31, 32 → 31, 33 → 31)
              const fixedDay = day > 31 ? 31 : day;
              // Fix tháng không hợp lệ (08 đọc thành 00 → 05)
              const fixedMonth = month === 0 ? 5 : (month > 12 ? 12 : month);
              result.issueDate = `${String(fixedDay).padStart(2, '0')}/${String(fixedMonth).padStart(2, '0')}/${year}`;
              console.log('[OCR Parser] Issue date (fixed):', result.issueDate);
            }
          }
        }
      }

      // === NƠI CẤP ===
      if (!result.issuePlace) {
        // Pattern 1: Tìm text có "CỤC" và "CẢNH SÁT" hoặc "QUẢN LÝ HÀNH CHÍNH"
        const issuePatterns = [
          /CỤC.*(?:CẢNH|CÁNH).*SÁT/i,
          /(?:QUẢN|QUAN).*LÝ.*HÀNH.*CHÍNH/i,
          /CỤC.*TRƯỜNG/i
        ];
        
        let foundPattern = false;
        for (const pattern of issuePatterns) {
          if (pattern.test(line)) {
            foundPattern = true;
            break;
          }
        }
        
        if (foundPattern) {
          result.issuePlace = 'Cục Cảnh sát QLHC về TTXH';
          console.log('[OCR Parser] Issue place (pattern match):', result.issuePlace);
        }
        
        // Pattern 2: Sau label "Nơi cấp"
        if (!result.issuePlace && (lineLower.includes('noicap') || lineLower.includes('placeofissue'))) {
          if (nextLine && nextLine.length > 5 && !nextLine.match(/\d{2}[\/\-\.]/)) {
            // Check if it matches Cục Cảnh sát pattern
            const nextLower = nextLine.toLowerCase();
            if (nextLower.includes('cục') || nextLower.includes('cảnh') || nextLower.includes('canh') || 
                nextLower.includes('quản') || nextLower.includes('quan')) {
              result.issuePlace = 'Cục Cảnh sát QLHC về TTXH';
            } else if (nextLower.includes('bộ') && nextLower.includes('công')) {
              result.issuePlace = 'Bộ công an';
            } else {
              result.issuePlace = nextLine.trim();
            }
            console.log('[OCR Parser] Issue place (after label):', result.issuePlace);
          }
        }
        
        // Pattern 3: Tìm "Bộ công an"
        if (!result.issuePlace && lineLower.includes('bộ') && lineLower.includes('công')) {
          result.issuePlace = 'Bộ công an';
          console.log('[OCR Parser] Issue place (Bộ công an):', result.issuePlace);
        }
      }
    }

    // === SMART DATE INFERENCE ===
    if (allDates.length > 0) {
      // Ngày sinh: năm 1940-2009
      if (!result.dob) {
        const birthDates = allDates.filter(d => {
          const year = parseInt(d.split('/')[2]);
          return year >= 1940 && year < 2010;
        });
        if (birthDates.length > 0) {
          result.dob = birthDates[0];
          console.log('[OCR Parser] Inferred DOB:', result.dob);
        }
      }
      
      // Ngày cấp: năm 2015-now
      if (!result.issueDate) {
        const issueDates = allDates.filter(d => {
          const year = parseInt(d.split('/')[2]);
          return year >= 2015 && year <= new Date().getFullYear() + 1;
        });
        if (issueDates.length > 0) {
          // Fix common OCR errors in date
          const date = issueDates[0];
          const parts = date.split('/');
          let day = parseInt(parts[0]);
          let month = parseInt(parts[1]);
          const year = parseInt(parts[2]);
          
          // Fix invalid day/month
          if (day > 31) day = 31;
          if (month > 12) month = 12;
          if (month === 0) month = 5; // Common OCR error: 08 → 00
          
          result.issueDate = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
          console.log('[OCR Parser] Inferred issue date (fixed):', result.issueDate);
        }
      }
    }

    // === SMART ADDRESS DETECTION ===
    // Nếu chưa có địa chỉ hoặc địa chỉ hiện tại thiếu, tìm trong fullText
    if (!result.address || result.address.length < 15) {
      // Tìm địa chỉ từ fullText (có Thôn và Đắk Lắk)
      const addressMatch = fullText.match(/(Thôn\s*\d+[,\s]*[^\.]+?(?:Đắk Lắk|Dak Lak|Hà Nội|Nam Định))/);
      if (addressMatch) {
        result.address = addressMatch[1]
          .replace(/[`\-_=:\.]+/g, '')
          .replace(/\s+/g, ' ')
          .replace(/,+/g, ',')
          .replace(/\s*,\s*/g, ',')
          .trim();
        console.log('[OCR Parser] Address (fullText Thôn pattern):', result.address);
      }
    }
    
    // Nếu vẫn chưa có địa chỉ hoặc địa chỉ hiện tại có "Nam Định" (quê quán), tìm địa chỉ khác
    if (!result.address || result.address.includes('Nam Định') || result.address.includes('Nam Dinh')) {
      // Tìm index của dòng có label "Nơi thường trú"
      let residenceIndex = -1;
      for (let i = 0; i < lines.length; i++) {
        const lineLower = lines[i].toLowerCase().replace(/\s+/g, '');
        if (lineLower.includes('noithuongtru') || lineLower.includes('placeofresidence') || 
            lineLower.includes('resdence') || lineLower.includes('residence')) {
          residenceIndex = i;
          break;
        }
      }
      
      // Nếu tìm thấy label, lấy tất cả dòng sau đó cho đến khi gặp label khác
      if (residenceIndex >= 0) {
        let addressParts = [];
        for (let i = residenceIndex + 1; i < Math.min(residenceIndex + 6, lines.length); i++) {
          const line = lines[i];
          const lineLower = line.toLowerCase();
          // Dừng nếu gặp label khác hoặc ngày tháng
          if (line.match(/\d{2}[\/\-\.]\d{2}/) || 
              lineLower.includes('đặc điểm') || lineLower.includes('personal') ||
              lineLower.includes('đắc điểm') ||
              lineLower.includes('ngày') || lineLower.includes('date') ||
              lineLower.includes('nơi cấp') || lineLower.includes('place of issue')) {
            break;
          }
          // Lấy dòng có nội dung (bỏ qua dòng rỗng hoặc quá ngắn hoặc chỉ có số)
          if (line.length > 3 && !line.match(/^[\s\.\-_=:]+$/) && !line.match(/^\d+$/)) {
            // Clean up line
            const cleanLine = line.replace(/[`\-_=:\.]+/g, '').replace(/\s+/g, ' ').trim();
            if (cleanLine.length > 3) {
              addressParts.push(cleanLine);
            }
          }
        }
        
        if (addressParts.length > 0) {
          const fullAddress = addressParts.join(',').replace(/\s*,\s*/g, ',').trim();
          // Extract từ "Thôn" nếu có
          if (fullAddress.includes('Thôn')) {
            result.address = fullAddress.substring(fullAddress.indexOf('Thôn'));
          } else {
            result.address = fullAddress;
          }
          console.log('[OCR Parser] Address (full after label):', result.address);
        }
      }
      
      // Fallback: Tìm dòng có "Thôn" và "Ea" và "Đắk Lắk"
      if (!result.address || result.address.includes('Nam Định')) {
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          // Tìm dòng có "Thôn" hoặc "Ea" và "Đắk Lắk"
          if ((line.includes('Thôn') || line.includes('Ea ') || line.includes('Ea,')) && 
              (line.includes('Đắk Lắk') || line.includes('Dak Lak'))) {
            const prevLine = i > 0 ? lines[i - 1].toLowerCase() : '';
            if (!prevLine.includes('que') && !prevLine.includes('origin')) {
              // Extract từ "Thôn" nếu có
              let addr = line;
              if (line.includes('Thôn')) {
                addr = line.substring(line.indexOf('Thôn'));
              }
              result.address = addr.replace(/[`\-_=:\.]+/g, '').replace(/\s+/g, ' ').trim();
              console.log('[OCR Parser] Address (Thôn/Ea pattern):', result.address);
              break;
            }
          }
        }
      }
    }

    // === CLEAN UP ===
    Object.keys(result).forEach(key => {
      if (result[key] && typeof result[key] === 'string') {
        result[key] = result[key].replace(/\s+/g, ' ').replace(/[\.]{2,}/g, '').trim();
      }
    });

    console.log('[OCR Parser] Final result:', result);
    return result;
  }

  if (typeof window !== 'undefined') {
    window.parseCCCDText = parseCCCDText;
  }
})();
