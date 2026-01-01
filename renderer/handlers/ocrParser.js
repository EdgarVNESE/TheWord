(function() {
  
  function cleanOCRText(text) {
    return text
      .replace(/[|]/g, 'I')
      .replace(/[ÖöQq]/g, (m, offset, str) => {
        if (offset > 0 && offset < str.length - 1) {
          const after = str.substring(offset + 1, offset + 3);
          if (/\d/.test(after)) return '0';
        }
        return m;
      })
      .replace(/[òóỏõọôồốổỗộơờớởỡợ]/gi, (m) => {
        const lower = m.toLowerCase();
        if ('òóỏõọôồốổỗộơờớởỡợ'.includes(lower)) return m.toUpperCase() === m ? 'O' : 'o';
        return m;
      })
      .replace(/[l1]/g, (m, offset, str) => {
        if (offset > 0 && offset < str.length - 1) {
          const before = str[offset - 1];
          const after = str[offset + 1];
          if (/\d/.test(before) || /\d/.test(after)) return '1';
        }
        return m;
      })
      .replace(/[Ss]ố/gi, 'Số')
      .replace(/[Nn]gày/gi, 'Ngày')
      .replace(/[Hh]ọ/gi, 'Họ')
      .replace(/[Tt]ên/gi, 'tên');
  }
  
  function parseCCCDText(text) {
    text = cleanOCRText(text);
    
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

    const cleanText = fullText.replace(/\s+/g, '');
    
    if (!result.cccd) {
      const noMatch = fullText.match(/(?:No:|Số\/|Số:|No\s*:|N[o0]\s*:)\s*([0OÖQq]\d[\d\s]{9,11})/i);
      if (noMatch) {
        result.cccd = noMatch[1].replace(/[OÖQq\s]/g, (m) => m === ' ' ? '' : '0').substring(0, 12);
      }
    }
    
    if (!result.cccd) {
      const matches = fullText.match(/(?<!\d)([0OÖQq]\d[\d\s]{9,11})(?!\d)/g);
      if (matches && matches.length > 0) {
        result.cccd = matches[0].replace(/[OÖQq\s]/g, (m) => m === ' ' ? '' : '0').substring(0, 12);
      }
    }
    
    if (!result.cccd) {
      const cccd9 = fullText.match(/(?<!\d)(\d{9})(?!\d)/);
      if (cccd9) {
        result.cccd = cccd9[1];
      }
    }
    
    if (!result.cccd) {
      const mrzMatch = text.match(/[0OÖQq]\d{11}<</);
      if (mrzMatch) {
        result.cccd = mrzMatch[0].substring(0, 12).replace(/[OÖQq]/g, '0');
      }
    }
    
    if (!result.cccd) {
      const mrzFullMatch = text.match(/1DVNM2D(\d{9})(\d{3})/);
      if (mrzFullMatch) {
        result.cccd = '0' + mrzFullMatch[1];
      }
    }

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

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineLower = line.toLowerCase().replace(/\s+/g, '');
      const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
      const prevLine = i > 0 ? lines[i - 1] : '';

      if (!result.name) {
        if (lineLower.includes('hovaten') || lineLower.includes('fullname') || lineLower.includes('họvàtên') || lineLower.includes('họtên')) {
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
              !line.includes('CĂN CƯỚC') && !line.includes('CÔNG DÂN') &&
              !line.includes('CĂN CƯOC') && !line.includes('CONG DÂN') &&
              !line.includes('INDEPENDENCE') && !line.includes('FREEDOM') &&
              !line.includes('HAPPINESS') && !line.includes('CITIZEN') &&
              !line.includes('CỤC TRƯỞNG') && !line.includes('CỤC TRƯỜNG') &&
              !line.includes('CỤC CÁNH') && !line.includes('CÁNH SÁT') &&
              !line.includes('QUẢN LÝ') && !line.includes('HÀNH CHÍNH')) {
            result.name = line.trim();
          }
        }
      }

      if (!result.dob && (lineLower.includes('ngaysinh') || lineLower.includes('dateofbirth') || lineLower.includes('ngàysinh'))) {
        const combinedText = line + ' ' + nextLine;
        const fixedText = combinedText.replace(/[O]/g, '0').replace(/[lI|]/g, '1').replace(/[Ss]/g, '5');
        const dobMatch = fixedText.match(/(\d{2})[\/\s\-\.]+(\d{2})[\/\s\-\.]+(\d{4})/);
        if (dobMatch) {
          const year = parseInt(dobMatch[3]);
          if (year >= 1940 && year < 2010) {
            result.dob = `${dobMatch[1]}/${dobMatch[2]}/${dobMatch[3]}`;
          }
        }
      }

      if (!result.gender) {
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
                if (month === 0) month = 1;
                if (month > 12) month = 12;
                
                const daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
                if (day > daysInMonth[month - 1]) {
                  if (month === 6 && day === 31) {
                    month = 5;
                  } else {
                    day = daysInMonth[month - 1];
                  }
                }
                
                result.issueDate = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
                foundDate = true;
              }
            }
          }
        }
      }

      if (!result.issuePlace) {
        const issuePatterns = [
          /Cục.*(?:Cảnh|CẢNH|CANH|CÁNH).*(?:SÁT|SAT)/i,
          /(?:QUẢN|QUAN).*LÝ.*HÀNH.*CHÍNH/i,
          /Cục.*TRƯỞNG/i,
          /CỤC.*(?:TRƯỜNG|TRUONG|TRƯỞNG)/i,
          /QLHC.*TTXH/i,
          /QUẢN.*LÝ.*HÀNH/i,
          /TRẬT.*TỰ.*XÃ.*HỘI/i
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
          if (month === 0) month = 1;
          
          const daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
          if (day > daysInMonth[month - 1]) {
            if (month === 6 && day === 31) {
              month = 5;
            } else {
              day = daysInMonth[month - 1];
            }
          }
          
          result.issueDate = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
        }
      }
    }

    if (!result.address) {
      const addressMatch = fullText.match(/Thôn\s+\d+[.,]\s*Ea\s+[^,]+,\s*Ea\s+[^,]+,\s*Đắk\s+Lắk/i);
      if (addressMatch) {
        result.address = addressMatch[0].replace(/\s+/g, ' ').replace(/,\s*/g, ', ').replace(/\.\s*/g, ', ').trim();
      }
    }
    
    if (!result.address) {
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes('Đắk Lắk')) {
          const addressParts = [];
          
          if (i > 0) {
            const prevLine = lines[i - 1].trim();
            if (prevLine.length > 5 && 
                !prevLine.includes('Do ga') && 
                !prevLine.match(/^\d{6,}/) &&
                prevLine.match(/[a-zA-ZÀ-ỹ]/)) {
              addressParts.push(prevLine);
            }
          }
          
          addressParts.push(lines[i].trim());
          
          if (addressParts.length > 0) {
            let addr = addressParts.join(' ')
              .replace(/\s+/g, ' ')
              .replace(/,\s*/g, ', ')
              .replace(/\.\s+/g, ', ')
              .replace(/Do\s+ga\s+VI\s+đê\s+G1\s+\d+\s*/i, '')
              .replace(/.*(?:Nơi thường trú|Place of residence)[^\d,]*/i, '')
              .trim();
            if (addr.match(/^\d+[.,\s]/)) {
              addr = 'Thôn ' + addr;
            }
            result.address = addr;
            break;
          }
        }
      }
    }
    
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
        
        const startMatch = addr.match(/(Thôn|\d+[.,\s]|[A-ZÀ-Ỹ][a-zà-ỹ]+)/);
        if (startMatch) {
          addr = addr.substring(addr.indexOf(startMatch[0]));
          if (addr.match(/^\d+[.,\s]/)) {
            addr = 'Thôn ' + addr;
          }
        }
        result.address = addr;
      }
    }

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