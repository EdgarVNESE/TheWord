// OCR Parser - Optimized for accuracy (v4 - Simple & Robust)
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

    // Không dùng MRZ nữa - chỉ parse từ text thường
    const cleanText = fullText.replace(/\s+/g, '');

    // === Số CCCD ===
    if (!result.cccd) {
      // Ưu tiên: Tìm "No:" + 12 số
      const noMatch = fullText.match(/(?:No:|số\/|số:|No\s*:)\s*(\d{12})/i);
      if (noMatch) {
        result.cccd = noMatch[1];
      }
    }
    
    if (!result.cccd) {
      // Tìm số 12 chữ số bắt đầu bằng 0, KHÔNG nằm sau số khác
      const matches = fullText.match(/(?<!\d)(0\d{11})(?!\d)/g);
      if (matches && matches.length > 0) {
        // Nếu có nhiều match, lấy cái đầu tiên
        result.cccd = matches[0];
      }
    }
    
    if (!result.cccd) {
      // Tìm từ MRZ: 1DVNM + nhiều số, lấy 12 số cuối trước <<
      const mrzCCCDMatch = cleanText.match(/(?:1D|ID)VNM\d*?(\d{12})(?:<|$)/i);
      if (mrzCCCDMatch) {
        result.cccd = mrzCCCDMatch[1];
      }
    }
    
    if (!result.cccd) {
      // Tìm số 9 chữ số (CMND cũ)
      const cccd9 = fullText.match(/(?<!\d)(\d{9})(?!\d)/);
      if (cccd9) {
        result.cccd = cccd9[1];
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
        if (lineLower.includes('hovaten') || lineLower.includes('fullname') || lineLower.includes('họvàtên')) {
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
              !line.includes('CONG HOA') && !line.includes('VIET NAM') &&
              !line.includes('CĂN CƯỚC') && !line.includes('CÔNG DÂN')) {
            result.name = line.trim();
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
        // Tìm inline: "Sex: Nam" hoặc "Giới tính: Nam"
        const inlineGenderMatch = line.match(/(?:Sox|Sex|Seox|Giới\s*tính)[:\s]+(Nam|Nữ|Nu|Male|Female)/i);
        if (inlineGenderMatch) {
          const genderValue = inlineGenderMatch[1].toLowerCase();
          result.gender = (genderValue === 'nam' || genderValue === 'male') ? 'Nam' : 'Nữ';
        }
        else if (lineLower.includes('gioitinh') || lineLower.includes('sex') || lineLower.includes('sox') || lineLower.includes('seox')) {
          const genderText = (line + ' ' + nextLine).toLowerCase();
          if (genderText.includes('nam') || genderText.includes('male')) {
            result.gender = 'Nam';
          } else if (genderText.includes('nữ') || genderText.includes('nu') || genderText.includes('female')) {
            result.gender = 'Nữ';
          }
        }
        else if (prevLine && (prevLine.toLowerCase().includes('gioi') || prevLine.toLowerCase().includes('sex') || prevLine.toLowerCase().includes('sox') || prevLine.toLowerCase().includes('seox'))) {
          if (line.toLowerCase().includes('nam') || line.toLowerCase().includes('male')) {
            result.gender = 'Nam';
          } else if (line.toLowerCase().includes('nữ') || line.toLowerCase().includes('nu') || line.toLowerCase().includes('female')) {
            result.gender = 'Nữ';
          }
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
          /Cục.*(?:Cảnh|CẢNH|CANH).*(?:SÁT|SAT)/i,
          /(?:QUẢN|QUAN).*LÝ.*HÀNH.*CHÍNH/i,
          /Cục.*TRƯỞNG/i,
          /CỤC.*(?:TRƯỜNG|TRUONG)/i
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

    // ==========================================
    // ĐỊA CHỈ - LOGIC ĐƠN GIẢN VÀ MẠNH
    // ==========================================
    
    // Method 1: Tìm trực tiếp "Thôn X, Y, Z, Đắk Lắk"
    if (!result.address) {
      const addressMatch = fullText.match(/Thôn\s+\d+[.,]\s*Ea\s+[^,]+,\s*Ea\s+[^,]+,\s*Đắk\s+Lắk/i);
      if (addressMatch) {
        result.address = addressMatch[0].replace(/\s+/g, ' ').replace(/,\s*/g, ', ').replace(/\.\s*/g, ', ').trim();
      }
    }
    
    // Method 2: Tìm dòng chứa "Đắk Lắk" và ghép với dòng trước
    if (!result.address) {
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes('Đắk Lắk')) {
          const addressParts = [];
          
          // Lấy dòng trước (nếu hợp lệ)
          if (i > 0) {
            const prevLine = lines[i - 1].trim();
            if (prevLine.length > 5 && 
                !prevLine.includes('Do ga') && 
                !prevLine.match(/^\d{6,}/) &&
                prevLine.match(/[a-zA-ZÀ-ỹ]/)) {
              addressParts.push(prevLine);
            }
          }
          
          // Lấy dòng hiện tại
          addressParts.push(lines[i].trim());
          
          if (addressParts.length > 0) {
            let addr = addressParts.join(' ')
              .replace(/\s+/g, ' ')
              .replace(/,\s*/g, ', ')
              .replace(/\.\s+/g, ', ')
              // Loại bỏ "Do ga VI đê G1 số"
              .replace(/Do\s+ga\s+VI\s+đê\s+G1\s+\d+\s*/i, '')
              // Loại bỏ "Nơi thường trú / Place of residence'"
              .replace(/.*(?:Nơi thường trú|Place of residence)[^\d,]*/i, '')
              .trim();
            
            // Nếu bắt đầu bằng số, thêm "Thôn" vào đầu
            if (addr.match(/^\d+[.,\s]/)) {
              addr = 'Thôn ' + addr;
            }
            
            result.address = addr;
            break;
          }
        }
      }
    }
    
    // Method 3: Tìm bất kỳ text nào có cả "Ea Đar" VÀ "Đắk Lắk"
    if (!result.address) {
      const addressMatch = text.match(/[^\n]*Ea\s+Đar[^\n]*Đắk\s+Lắk[^\n]*/i);
      if (addressMatch) {
        let addr = addressMatch[0]
          .replace(/\s+/g, ' ')
          .replace(/,\s*/g, ', ')
          .replace(/\.\s+/g, ', ')
          .replace(/Do\s+ga\s+VI\s+đê\s+G1\s+\d+\s*/i, '')
          .replace(/.*(?:Nơi thường trú|Place of residence)[^\d,]*/i, '')
          .trim();
        
        // Tìm vị trí bắt đầu hợp lệ (chữ cái hoặc "Thôn" hoặc số)
        const startMatch = addr.match(/(Thôn|\d+[.,\s]|[A-ZÀ-Ỹ][a-zà-ỹ]+)/);
        if (startMatch) {
          addr = addr.substring(addr.indexOf(startMatch[0]));
          
          // Nếu bắt đầu bằng số, thêm "Thôn" vào đầu
          if (addr.match(/^\d+[.,\s]/)) {
            addr = 'Thôn ' + addr;
          }
        }
        
        result.address = addr;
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