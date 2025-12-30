// OCR Parser - Improved logic for CCCD parsing
(function() {
  
  function parseCCCDText(text) {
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

    // === PARSE MRZ (Machine Readable Zone) - Mặt sau CCCD ===
    const cleanText = fullText.replace(/\s+/g, '');
    const mrzPattern = /(?:ID|1D)VNM(\d{9})(\d)(\d{6})(\d)([MF<])(\d{6})(\d)/i;
    const mrzMatch = cleanText.match(mrzPattern);
    
    if (mrzMatch) {
      const mrzCCCD = mrzMatch[1];
      const mrzDOB = mrzMatch[3];
      const mrzGenderCode = mrzMatch[5];
      const mrzExpiry = mrzMatch[6];
      
      if (!result.cccd && mrzCCCD) {
        result.cccd = mrzCCCD;
      }
      
      if (!result.dob && mrzDOB && mrzDOB.length === 6) {
        const yy = parseInt(mrzDOB.substring(0, 2));
        const mm = parseInt(mrzDOB.substring(2, 4));
        const dd = parseInt(mrzDOB.substring(4, 6));
        const yyyy = yy > 30 ? 1900 + yy : 2000 + yy;
        
        if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
          result.dob = `${String(dd).padStart(2, '0')}/${String(mm).padStart(2, '0')}/${yyyy}`;
        }
      }
      
      if (!result.gender && mrzGenderCode && mrzGenderCode !== '<') {
        result.gender = mrzGenderCode.toUpperCase() === 'M' ? 'Nam' : 'Nữ';
      }
      
      if (mrzExpiry && mrzExpiry.length === 6) {
        const yy = parseInt(mrzExpiry.substring(0, 2));
        const mm = parseInt(mrzExpiry.substring(2, 4));
        const dd = parseInt(mrzExpiry.substring(4, 6));
        const yyyy = yy > 30 ? 1900 + yy : 2000 + yy;
        
        if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
          result.expiry = `${String(dd).padStart(2, '0')}/${String(mm).padStart(2, '0')}/${yyyy}`;
        }
      }
    }
    
    const mrzNamePattern = /VNM[A-Z0-9]{20,}([A-Z]{2,}<<[A-Z<]+)/i;
    const mrzNameMatch = cleanText.match(mrzNamePattern);
    if (mrzNameMatch && !result.name) {
      const namePart = mrzNameMatch[1].replace(/</g, ' ').trim();
      if (namePart.length >= 5) {
        result.name = namePart;
      }
    }

    // === SỐ CCCD ===
    if (!result.cccd) {
      const noMatch = fullText.match(/(?:No:|số\/|sá\/|xe:)\s*(\d{12})/i);
      if (noMatch) {
        result.cccd = noMatch[1];
      }
    }
    
    if (!result.cccd) {
      const mrzMatch12 = fullText.match(/VNM(\d{12})</i);
      if (mrzMatch12) {
        result.cccd = mrzMatch12[1];
      }
    }
    
    if (!result.cccd) {
      const cccd12 = fullText.match(/\b0\d{11}\b/);
      if (cccd12) {
        result.cccd = cccd12[0];
      }
    }
    
    if (!result.cccd) {
      const cccd9 = fullText.match(/\b\d{9}\b/);
      if (cccd9) {
        result.cccd = cccd9[0];
      }
    }

    // === NGÀY THÁNG ===
    const allDates = [];
    const dateRegex = /(\d{2})[\/\-\.](\d{2})[\/\-\.](\d{4})/g;
    let match;
    while ((match = dateRegex.exec(fullText)) !== null) {
      const day = parseInt(match[1]);
      const month = parseInt(match[2]);
      const year = parseInt(match[3]);
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12 && year >= 1940 && year <= 2100) {
        const date = `${match[1]}/${match[2]}/${match[3]}`;
        if (!allDates.includes(date)) {
          allDates.push(date);
        }
      }
    }

    // === PARSE LINES ===
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineLower = line.toLowerCase().replace(/\s+/g, '');
      const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
      const prevLine = i > 0 ? lines[i - 1] : '';

      // === HỌ TÊN ===
      if (!result.name) {
        if (lineLower.includes('hovaten') || lineLower.includes('fullname')) {
          const cleanName = nextLine.replace(/[^a-zA-ZÀ-ỹ\s]/g, '').trim().toUpperCase();
          if (cleanName.length >= 5 && cleanName.split(' ').length >= 2) {
            result.name = cleanName;
          }
        }
        else if (line.match(/^[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ\s]{8,}$/)) {
          const words = line.trim().split(/\s+/);
          if (words.length >= 2 && words.length <= 6 && !line.match(/\d/) &&
              !line.includes('SOCIALIST') && !line.includes('REPUBLIC') && 
              !line.includes('IDENTITY') && !line.includes('CARD') &&
              !line.includes('CONG HOA') && !line.includes('VIET NAM')) {
            result.name = line.trim();
          }
        }
        else if (line.includes('<<') && line.match(/[A-Z]{3,}/)) {
          const mrzParts = line.split('<<');
          if (mrzParts.length >= 2) {
            const namePart = mrzParts[mrzParts.length - 1].replace(/</g, ' ').trim();
            if (namePart.length >= 5) {
              result.name = namePart;
            }
          }
        }
      }

      // === NGÀY SINH ===
      if (!result.dob && (lineLower.includes('ngaysinh') || lineLower.includes('dateofbirth'))) {
        const combinedText = line + ' ' + nextLine;
        const fixedText = combinedText.replace(/O/g, '0').replace(/[lI]/g, '1');
        const dobMatch = fixedText.match(/(\d{2})[\/\s]+(\d{2})[\/\s]+(\d{4})/);
        if (dobMatch) {
          const year = parseInt(dobMatch[3]);
          if (year >= 1940 && year < 2010) {
            result.dob = `${dobMatch[1]}/${dobMatch[2]}/${dobMatch[3]}`;
          }
        }
      }

      // === GIỚI TÍNH ===
      if (!result.gender) {
        const inlineGenderMatch = line.match(/(?:Sox|Sex|Giới\s*tính)[:\s]+(Nam|Nữ|Nu|Male|Female)/i);
        if (inlineGenderMatch) {
          const genderValue = inlineGenderMatch[1].toLowerCase();
          result.gender = (genderValue === 'nam' || genderValue === 'male') ? 'Nam' : 'Nữ';
        }
        else if (lineLower.includes('gioitinh') || lineLower.includes('sex') || lineLower.includes('sox')) {
          const genderText = (line + ' ' + nextLine).toLowerCase();
          if (genderText.includes('nam') || genderText.includes('male')) {
            result.gender = 'Nam';
          } else if (genderText.includes('nữ') || genderText.includes('nu') || genderText.includes('female')) {
            result.gender = 'Nữ';
          }
        }
        else if (prevLine && (prevLine.toLowerCase().includes('gioi') || prevLine.toLowerCase().includes('sex') || prevLine.toLowerCase().includes('sox'))) {
          if (line.toLowerCase().includes('nam') || line.toLowerCase().includes('male')) {
            result.gender = 'Nam';
          } else if (line.toLowerCase().includes('nữ') || line.toLowerCase().includes('nu')) {
            result.gender = 'Nữ';
          }
        }
      }

      // === ĐỊA CHỈ THƯỜNG TRÚ ===
      if (!result.address) {
        if (lineLower.includes('noithuongtru') || lineLower.includes('placeofresidence') || 
            lineLower.includes('thuongtru') || lineLower.includes('resdence') || 
            lineLower.includes('residence') || lineLower.includes('gtrú')) {
          
          for (let j = i + 1; j < Math.min(i + 6, lines.length); j++) {
            const nextL = lines[j];
            const nextLower = nextL.toLowerCase();
            
            if (nextL.match(/\d{2}[\/\-\.]\d{2}/) || 
                nextLower.includes('đặc') || nextLower.includes('đắc') || 
                nextLower.includes('personal') || nextLower.includes('ngày')) {
              break;
            }
            
            if (nextL.match(/\d{5,}/) || nextL.match(/[VI]{2,}/) || nextL.length < 10) {
              continue;
            }
            
            if (nextL.includes(',') && nextL.length > 15) {
              result.address = nextL
                .replace(/[`\-_=:\.]+/g, '')
                .replace(/\s+/g, ' ')
                .replace(/,+/g, ',')
                .replace(/\s*,\s*/g, ', ')
                .trim();
              break;
            }
          }
        }
      }
      
      if (!result.address && line.length > 20 && line.includes(',')) {
        const provinces = ['Đắk Lắk', 'Dak Lak', 'Hà Nội', 'Ha Noi', 'Hồ Chí Minh', 'Ho Chi Minh', 
                         'Đà Nẵng', 'Da Nang', 'Hải Phòng', 'Hai Phong', 'Cần Thơ', 'Can Tho',
                         'Nam Định', 'Nam Dinh'];
        const hasProvince = provinces.some(p => line.includes(p));
        const hasJunk = line.match(/\d{5,}/) || line.match(/[VI]{2,}/);
        const prevLower = prevLine.toLowerCase();
        const isHometown = prevLower.includes('que') || prevLower.includes('origin') || 
                          prevLower.includes('ongin') || prevLower.includes('quequan') || 
                          prevLower.includes('placeoforigin');
        
        if (hasProvince && !hasJunk && !isHometown) {
          result.address = line
            .replace(/[`\-_=:\.]+/g, '')
            .replace(/\s+/g, ' ')
            .replace(/,+/g, ',')
            .replace(/\s*,\s*/g, ', ')
            .trim();
        }
      }

      // === NGÀY CẤP ===
      if (!result.issueDate) {
        if (lineLower.includes('ngaycap') || lineLower.includes('dateofissue') || 
            lineLower.includes('date,month,year') || lineLower.includes('oate,month,year') ||
            lineLower.includes('thang,nam') || lineLower.includes('ilc,month') ||
            lineLower.includes('ualt') || lineLower.includes('ngay.thang')) {
          
          let foundDate = false;
          for (let j = i; j < Math.min(i + 3, lines.length) && !foundDate; j++) {
            const searchLine = lines[j];
            const fixedText = searchLine.replace(/O/g, '0').replace(/[lI]/g, '1');
            
            let issueMatch = fixedText.match(/(\d{2})[\/\-\.\s]+(\d{2,3})[\/\-\.\s]+(\d{4})/);
            if (issueMatch) {
              let day = parseInt(issueMatch[1]);
              let month = parseInt(issueMatch[2]);
              const year = parseInt(issueMatch[3]);
              
              if (year >= 2015 && year <= new Date().getFullYear() + 1) {
                if (month > 12) {
                  const monthStr = String(month);
                  if (monthStr.startsWith('0') && monthStr.length === 3) {
                    month = parseInt(monthStr.substring(1));
                  }
                }
                
                if (day > 31) day = 31;
                if (day === 0) day = 1;
                if (month === 0) month = 5;
                if (month > 12) month = 12;
                
                result.issueDate = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
                foundDate = true;
              }
            }
          }
        }
      }

      // === NƠI CẤP ===
      if (!result.issuePlace) {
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
        }
        
        if (!result.issuePlace && (lineLower.includes('noicap') || lineLower.includes('placeofissue'))) {
          if (nextLine && nextLine.length > 5 && !nextLine.match(/\d{2}[\/\-\.]/)) {
            const nextLower = nextLine.toLowerCase();
            if (nextLower.includes('cục') || nextLower.includes('cảnh') || nextLower.includes('canh') || 
                nextLower.includes('quản') || nextLower.includes('quan')) {
              result.issuePlace = 'Cục Cảnh sát QLHC về TTXH';
            } else if (nextLower.includes('bộ') && nextLower.includes('công')) {
              result.issuePlace = 'Bộ công an';
            } else {
              result.issuePlace = nextLine.trim();
            }
          }
        }
        
        if (!result.issuePlace && lineLower.includes('bộ') && lineLower.includes('công')) {
          result.issuePlace = 'Bộ công an';
        }
      }
    }

    // === SMART DATE INFERENCE ===
    if (allDates.length > 0) {
      if (!result.dob) {
        const birthDates = allDates.filter(d => {
          const year = parseInt(d.split('/')[2]);
          return year >= 1940 && year < 2010;
        });
        if (birthDates.length > 0) {
          result.dob = birthDates[0];
        }
      }
      
      if (!result.issueDate) {
        const issueDates = allDates.filter(d => {
          const year = parseInt(d.split('/')[2]);
          return year >= 2015 && year <= new Date().getFullYear() + 1;
        });
        if (issueDates.length > 0) {
          const date = issueDates[0];
          const parts = date.split('/');
          let day = parseInt(parts[0]);
          let month = parseInt(parts[1]);
          const year = parseInt(parts[2]);
          
          if (day > 31) day = 31;
          if (month > 12) month = 12;
          if (month === 0) month = 5;
          
          result.issueDate = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
        }
      }
    }
    
    // === FALLBACK: Tìm ngày cấp từ text thô ===
    if (!result.issueDate) {
      const datePattern3 = /(\d{2})[\/\-\.](\d{3})[\/\-\.](\d{4})/g;
      let match;
      while ((match = datePattern3.exec(fullText)) !== null) {
        let day = parseInt(match[1]);
        let monthStr = match[2];
        const year = parseInt(match[3]);
        
        if (year >= 2015 && year <= new Date().getFullYear() + 1) {
          let month = parseInt(monthStr.substring(1));
          
          if (day > 31) day = 31;
          if (day === 0) day = 1;
          if (month === 0) month = 5;
          if (month > 12) month = 12;
          
          result.issueDate = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
          break;
        }
      }
    }
    
    if (!result.issueDate) {
      const datePattern = /(\d{2})[\/\-\.](\d{2})[\/\-\.](\d{4})/g;
      let match;
      while ((match = datePattern.exec(fullText)) !== null) {
        let day = parseInt(match[1]);
        let month = parseInt(match[2]);
        const year = parseInt(match[3]);
        
        if (year >= 2015 && year <= new Date().getFullYear() + 1) {
          if (day > 31) day = 31;
          if (day === 0) day = 1;
          if (month === 0) month = 5;
          if (month > 12) month = 12;
          
          result.issueDate = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
          break;
        }
      }
    }

    // === SMART ADDRESS DETECTION ===
    if (!result.address) {
      const provinces = ['Đắk Lắk', 'Dak Lak', 'Hà Nội', 'Ha Noi', 'Hồ Chí Minh', 'Ho Chi Minh', 
                       'Đà Nẵng', 'Da Nang', 'Hải Phòng', 'Hai Phong', 'Cần Thơ', 'Can Tho',
                       'Nam Định', 'Nam Dinh'];
      
      for (const province of provinces) {
        const regex = new RegExp(`([^\\n\\.]{10,}${province})`, 'i');
        const match = fullText.match(regex);
        if (match) {
          const addressCandidate = match[1].trim();
          if (addressCandidate.includes(',') && !addressCandidate.match(/\d{5,}/)) {
            result.address = addressCandidate
              .replace(/[`\-_=:\.]+/g, '')
              .replace(/\s+/g, ' ')
              .replace(/,+/g, ',')
              .replace(/\s*,\s*/g, ', ')
              .trim();
            break;
          }
        }
      }
    }
    
    if (!result.address) {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.includes(',') && line.length > 20) {
          const provinces = ['Đắk Lắk', 'Dak Lak', 'Hà Nội', 'Ha Noi', 'Hồ Chí Minh', 'Ho Chi Minh', 
                           'Đà Nẵng', 'Da Nang', 'Hải Phòng', 'Hai Phong', 'Cần Thơ', 'Can Tho',
                           'Nam Định', 'Nam Dinh'];
          const hasProvince = provinces.some(p => line.includes(p));
          const hasJunk = line.match(/\d{5,}/) || line.match(/[VI]{2,}/);
          
          if (hasProvince && !hasJunk) {
            const prevLine = i > 0 ? lines[i - 1].toLowerCase() : '';
            if (!prevLine.includes('que') && !prevLine.includes('origin')) {
              result.address = line
                .replace(/[`\-_=:\.]+/g, '')
                .replace(/\s+/g, ' ')
                .replace(/,+/g, ',')
                .replace(/\s*,\s*/g, ', ')
                .trim();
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

    return result;
  }

  if (typeof window !== 'undefined') {
    window.parseCCCDText = parseCCCDText;
  }
})();
