const Tesseract = require('tesseract.js');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

let worker = null;

function getScriptsDir() {
  if (process.resourcesPath && fs.existsSync(path.join(process.resourcesPath, 'scripts'))) {
    return path.join(process.resourcesPath, 'scripts');
  }
  return path.join(__dirname);
}

async function initWorker() {
  if (worker) return worker;
  
  const scriptsDir = getScriptsDir();
  const langPath = scriptsDir;
  
  worker = await Tesseract.createWorker('vie', 1, {
    langPath: langPath,
    cachePath: langPath,
    logger: m => {
      if (m.status === 'recognizing text') {
        process.stdout.write(`\r[OCR] ${Math.round(m.progress * 100)}%`);
      }
    }
  });
  
  return worker;
}

async function preprocessImage(inputBuffer, side = 'front') {
  try {
    let img = sharp(inputBuffer);
    
    img = img.rotate();
    
    const metadata = await sharp(inputBuffer).metadata();
    
    const targetWidth = 2000;
    if (metadata.width < targetWidth) {
      img = img.resize({ 
        width: targetWidth, 
        withoutEnlargement: false,
        fit: 'inside',
        kernel: 'lanczos3'
      });
    }
    
    img = img.grayscale();
    img = img.normalize();
    img = img.sharpen({ sigma: 0.8 });
    img = img.extend({ 
      top: 20, 
      bottom: 20, 
      left: 20, 
      right: 20, 
      background: { r: 255, g: 255, b: 255 } 
    });
    
    return await img.png().toBuffer();
    
  } catch (err) {
    return inputBuffer;
  }
}

async function recognizeImage(imageBuffer, side = 'front') {
  const startTime = Date.now();
  
  try {
    const processedBuffer = await preprocessImage(imageBuffer, side);
    
    await initWorker();
    
    const { data } = await Promise.race([
      worker.recognize(processedBuffer, {
        tessedit_pageseg_mode: '3',
        preserve_interword_spaces: '1'
      }),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('OCR timeout (60s)')), 60000)
      )
    ]);
    
    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`\n[OCR] ${side}: ${duration}s, ${Math.round(data.confidence)}%`);
    
    const result = parseAllFields(data.text);
    result.success = true;
    result._rawText = data.text.substring(0, 500);
    result._confidence = Math.round(data.confidence);
    
    return result;
    
  } catch (error) {
    if (worker) {
      try {
        await worker.terminate();
      } catch (e) {}
      worker = null;
    }
    
    return { success: false, error: error.message };
  }
}

function parseAllFields(text) {
  /**
   * Parse all CCCD fields regardless of which side
   * Returns all found fields
   */
  const data = {
    cccd: '',
    name: '',
    dob: '',
    gender: '',
    hometown: '',
    address: '',
    issueDate: '',
    issuePlace: ''
  };
  
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  
  // CCCD (12 digits) - can be on either side
  const cccdMatch = text.replace(/\s/g, '').match(/(\d{12})/);
  if (cccdMatch) {
    data.cccd = cccdMatch[1];
  }
  
  // Name - look for after "Full name" or "Họ và tên"
  for (let i = 0; i < lines.length; i++) {
    if (/(?:Full\s*name|Họ\s*và\s*tên)/i.test(lines[i])) {
      for (let j = i + 1; j < Math.min(i + 3, lines.length); j++) {
        const candidate = lines[j];
        if (/^[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ][A-Za-zÀ-ỹ\s]+$/.test(candidate) && candidate.length >= 3) {
          data.name = candidate.toUpperCase();
          break;
        }
      }
      if (data.name) break;
    }
  }
  
  // DOB - flexible date pattern
  let dobMatch = text.match(/(?:Date\s*of\s*b[ií]rth|Ngày\s*sinh)[:\s]*(\d{1,2})\s*[\/\-\.\s]+(\d{1,2})\s*[\/\-\.\s]+(\d{4})/i);
  if (dobMatch) {
    const [, d, m, y] = dobMatch;
    const year = parseInt(y);
    if (year >= 1900) {
      data.dob = `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
    }
  }
  
  // Gender
  const genderMatch = text.match(/(?:Se[x]+|Giới\s*tính)[:\s]*(Nam|Nữ|Nu|Male|Female)/i);
  if (genderMatch) {
    const g = genderMatch[1].toLowerCase();
    data.gender = (g === 'nam' || g === 'male') ? 'Nam' : 'Nữ';
  }
  
  // Hometown
  for (let i = 0; i < lines.length; i++) {
    if (/(?:Place\s*of\s*origin|Quê\s*quán)/i.test(lines[i])) {
      if (i + 1 < lines.length) {
        const nextLine = lines[i + 1];
        if (!/(?:residence|thường\s*trú|nơi)/i.test(nextLine) && nextLine.length > 5) {
          data.hometown = nextLine.replace(/^[;:\s]+/, '').trim();
          break;
        }
      }
    }
  }
  
  // Address
  let addressParts = [];
  let foundResidence = false;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    if (/(?:residence|thường\s*trú|residernice)/i.test(line)) {
      foundResidence = true;
      const addrMatch = line.match(/(?:residence|thường\s*trú|residernice)[:\s]*(.+)/i);
      if (addrMatch) {
        const addr = addrMatch[1].trim();
        if (addr.length > 3) {
          addressParts.push(addr);
        }
      }
      continue;
    }
    
    if (foundResidence) {
      if (/(?:expiry|có\s*giá\s*trị|date\s*of\s*exp|đặc\s*điểm)/i.test(line)) break;
      if (/^\d{1,2}\s*[\/\-\.]\s*\d{1,2}\s*[\/\-\.]\s*\d{4}/.test(line)) break;
      
      if (line.length > 2) {
        addressParts.push(line);
        if (addressParts.length >= 3) break;
      }
    }
  }
  
  if (addressParts.length > 0) {
    data.address = addressParts.join(', ')
      .replace(/[\/⁄]/g, ',')
      .replace(/\s+/g, ' ')
      .trim();
  }
  
  // Issue date - look for any valid date in range 2015-2030
  const dateMatches = [...text.matchAll(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/g)];
  for (const match of dateMatches) {
    let day = parseInt(match[1]);
    let month = parseInt(match[2]);
    const year = parseInt(match[3]);
    
    // Fix common OCR errors
    if (day > 31) {
      if (day >= 30 && day <= 39) day = day - 30;
      else if (day >= 40 && day <= 49) day = day - 40;
    }
    
    // Check if it's issue date (2015-2030)
    if (year >= 2015 && year <= 2030 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      data.issueDate = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
      break;
    }
  }
  
  // Issue place - look for keywords
  const textUpper = text.toUpperCase();
  if (textUpper.includes('CỤC') || textUpper.includes('CẢNH SÁT') || textUpper.includes('QLHC')) {
    data.issuePlace = 'Cục Cảnh sát QLHC về TTXH';
  } else if (textUpper.includes('BỘ CÔNG AN')) {
    data.issuePlace = 'Bộ Công an';
  }
  
  return data;
}

async function terminate() {
  if (worker) {
    await worker.terminate();
    worker = null;
    console.log('[OCR] Worker terminated');
  }
}

module.exports = {
  recognizeImage,
  terminate
};
