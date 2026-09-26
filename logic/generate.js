const fs = require("fs");
const PizZip = require("pizzip");
const Docxtemplater = require("docxtemplater");
const expressionParser = require("docxtemplater/expressions.js");
const { getPlaceholders, resolveAliasToFieldName } = require("./placeholder");
const path = require("path");
const { toTitleCase, replaceM2InXml, replaceDongSuperscriptInXml, toSuperscript, checkRemovalPolicy, cleanCommaSegments } = require("./xmlUtils");
const { processDateVnLegalExport, parseFlexibleDateVnLegal } = require("../renderer/helpers/dateVnLegalFormat.js");

function getConfigPath(fileName) {
  try {
    const { app } = require('electron');
    const os = require('os');
    
    if (app.isPackaged) {
      const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
      const userDataDir = path.join(localAppData, 'TheWord', 'user-data');
      return path.join(userDataDir, fileName);
    } else {
      return path.join(__dirname, '..', 'renderer', 'config', fileName);
    }
  } catch (e) {
    return path.join(__dirname, '..', 'renderer', 'config', fileName);
  }
}

let cachedFieldTypeMapForExport = null;
let cachedFieldTypeMapMtimeMs = 0;

let cachedLandTypesMap = null;
let cachedLandTypesMtimeMs = 0;

let cachedMeasurementPrices = null;
let cachedMeasurementPricesMtimeMs = 0;

let cachedLandPrices = null;
let cachedLandPricesMtimeMs = 0;

function getFieldTypeMapFromBaseConfig() {
  const basePath = getConfigPath('baseConfig.json');
  try {
    const stats = fs.statSync(basePath);
    if (cachedFieldTypeMapForExport && cachedFieldTypeMapMtimeMs === stats.mtimeMs) return cachedFieldTypeMapForExport;
    const base = JSON.parse(fs.readFileSync(basePath, 'utf8'));
    const fieldTypeMap = {};
    if (base.fieldSchemas) {
      Object.values(base.fieldSchemas).forEach(schema => {
        (schema.fields || []).forEach(f => {
          if (f.name) fieldTypeMap[f.name] = { type: f.type };
        });
      });
    }
    cachedFieldTypeMapForExport = fieldTypeMap;
    cachedFieldTypeMapMtimeMs = stats.mtimeMs;
    return cachedFieldTypeMapForExport;
  } catch (e) {
    cachedFieldTypeMapForExport = {};
  }
  return cachedFieldTypeMapForExport;
}

function getCachedLandTypesMap() {
  const landTypesPath = getConfigPath('land_types.json');
  try {
    const stats = fs.statSync(landTypesPath);
    if (cachedLandTypesMap && cachedLandTypesMtimeMs === stats.mtimeMs) return cachedLandTypesMap;
    cachedLandTypesMap = JSON.parse(fs.readFileSync(landTypesPath, 'utf8'));
    cachedLandTypesMtimeMs = stats.mtimeMs;
    return cachedLandTypesMap;
  } catch (e) {
    cachedLandTypesMap = {};
    return {};
  }
}

function getCachedMeasurementPrices() {
  const measurementPricesPath = getConfigPath('measurement_prices.json');
  try {
    const stats = fs.statSync(measurementPricesPath);
    if (cachedMeasurementPrices && cachedMeasurementPricesMtimeMs === stats.mtimeMs) return cachedMeasurementPrices;
    cachedMeasurementPrices = JSON.parse(fs.readFileSync(measurementPricesPath, 'utf8'));
    cachedMeasurementPricesMtimeMs = stats.mtimeMs;
    return cachedMeasurementPrices;
  } catch (e) {
    cachedMeasurementPrices = null;
    return null;
  }
}

function getCachedLandPrices() {
  const landPricesPath = getConfigPath('land_prices.json');
  try {
    const stats = fs.statSync(landPricesPath);
    if (cachedLandPrices && cachedLandPricesMtimeMs === stats.mtimeMs) return cachedLandPrices;
    const rawData = JSON.parse(fs.readFileSync(landPricesPath, 'utf8'));
    cachedLandPrices = convertLandPricesToFlat(rawData);
    cachedLandPricesMtimeMs = stats.mtimeMs;
    return cachedLandPrices;
  } catch (e) {
    cachedLandPrices = [];
    return [];
  }
}

const LAND_TYPE_ORDER = [
  'ODT', 'ONT', 'CLN', 'CHN', 'NTS', 'LUA', 'LUC', 'LUK', 'RSX',
  'LNP', 'RDD', 'RPH', 'RSN', 'CNT', 'LMU', 'NKH', 'HNK',
  'OTC', 'TSC', 'CQA', 'CQP', 'CAN', 'DSN', 'DVH', 'DXH', 'DYT',
  'DGD', 'DTT', 'DKH', 'DMT', 'DKT', 'DNG', 'DSK', 'CSK', 'SCC',
  'SKK', 'SKN', 'SCT', 'TMD', 'SKC', 'SKS', 'CCC', 'DGT', 'DTL',
  'DCT', 'DPC', 'DDD', 'DRA', 'DNL', 'DBV', 'DCH', 'DKV', 'TON',
  'TIN', 'NTD', 'TVC', 'MNC', 'SON', 'PNK', 'CSD', 'CGT', 'BCS',
  'DCS', 'NCS', 'MCS', 'NHK'
];

function sortCodesByLandTypeOrder(codes) {
  return codes.sort((a, b) => {
    const indexA = LAND_TYPE_ORDER.indexOf(a);
    const indexB = LAND_TYPE_ORDER.indexOf(b);
    if (indexA !== -1 && indexB !== -1) return indexA - indexB;
    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;
    return a.localeCompare(b);
  });
}

let landTypesMap = getCachedLandTypesMap();

function convertLandPricesToFlat(landPricesData) {
  if (Array.isArray(landPricesData)) { return landPricesData;}
  const flat = [];
  Object.entries(landPricesData).forEach(([landType, communes]) => {
    Object.entries(communes).forEach(([commune, communeData]) => {
      const items = Array.isArray(communeData) ? communeData : (communeData?.items && Array.isArray(communeData.items) ? communeData.items : []);
      items.forEach(item => {
        flat.push({ landType, commune, ...item });
      });
    });
  });
  return flat;
}

function numberToVietnameseWords(number) {
  number = Number(number);
  if (!Number.isFinite(number) || isNaN(number)) return "";
  if (number === 0) return "không đồng";
  const units = ["", "nghìn", "triệu", "tỷ"];
  const words = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
  function readThreeDigits(n, isHighestOrder = false) {
    n = Number(n);
    let hundred = Math.floor(n / 100);
    let ten = Math.floor((n % 100) / 10);
    let unit = n % 10;
    let str = "";
    if (hundred) str += words[hundred] + " trăm";
    else if (n >= 10 && !isHighestOrder) str += "không trăm"; 
    if (ten > 1) {
      str += (str ? " " : "") + words[ten] + " mươi";
      if (unit) {
        if (unit === 1) str += " mốt";
        else if (unit === 5) str += " lăm";
        else str += " " + words[unit];
      }
    } else if (ten === 1) {
      str += (str ? " " : "") + "mười";
      if (unit) {
        if (unit === 5) str += " lăm";
        else str += " " + words[unit];
      }
    } else if (ten === 0 && unit) {
      if (hundred) str += " lẻ";
      if (unit) str += (str ? " " : "") + words[unit];
    }
    return str;
  }
  let i = 0;
  let result = [];
  while (number > 0) {
    const chunk = number % 1000;
    if (chunk) {
      const isHighestOrder = Math.floor(number / 1000) === 0;
      const chunkWords = readThreeDigits(chunk, isHighestOrder);
      result.unshift((chunkWords + (units[i] ? " " + units[i] : "")).trim());
    }
    number = Math.floor(number / 1000);
    i++;
  }
  return (result.join(" ").replace(/ +/g, " ").trim() + " đồng chẵn").replace(/ +/g, " ").trim();
}

function sanitizeStringValue(value) {
  if (typeof value !== 'string') return value;
  let result = value;
  if (result.includes('m2')) {result = result.replace(/m2/g, 'm²');}
  if (result.includes('{') || result.includes('}')) {result = result.replace(/[{}]/g, '');}
  return result;
}

function processAreaFields(dataObj, phMapping = {}, aliasMap = {}) {
  Object.keys(dataObj).forEach(key => {
    const realFieldName = aliasMap[key] || key;
    const fieldInfo = phMapping[realFieldName] || phMapping[key];
    const isAreaType = fieldInfo && (fieldInfo.type === 'compass' || fieldInfo.type === 'area-input');
    const isAreaField = key.match(/^S(_[A-Z]+)?(\d*)$/) || key.match(/^SV(\d*)$/) || key.match(/^DT(_[A-Z]+)?(\d*)$/);
    const isRealFieldArea = realFieldName.match(/^S(_[A-Z]+)?(\d*)$/) || realFieldName.match(/^SV(\d*)$/) || realFieldName.match(/^DT(_[A-Z]+)?(\d*)$/);
    let isAreaAlias = false;
    if (fieldInfo && fieldInfo.aliases) {
      const aliases = Array.isArray(fieldInfo.aliases) ? fieldInfo.aliases : [fieldInfo.aliases];
      isAreaAlias = aliases.some(alias => 
        alias.match(/^S(_[A-Z]+)?(\d*)$/) || 
        alias.match(/^SV(\d*)$/) || 
        alias.match(/^DT(_[A-Z]+)?(\d*)$/)
      );
    }
    
    const isPlainS = /^S\d*$/.test(key);
    
    if ((isAreaType || isAreaField || isRealFieldArea || isAreaAlias) && dataObj[key] && typeof dataObj[key] === 'string') {
      const value = dataObj[key].trim();
      if (value && !value.includes('m²') && !isNaN(parseFloat(value))) {
        if (!isPlainS) {
          dataObj[key] = `${value}m²`;
        }
      }
    }
  });
}

function processHTSDValue(value, printMode) {
  if (printMode && typeof printMode === 'string') {printMode = printMode.trim().toLowerCase();}
  if (!value) return '';
  const parts = value.split('|');
  const textPart = parts.find(p => isNaN(parseFloat(p)) && p.trim() !== '');
  const numbers = parts.filter(p => !isNaN(parseFloat(p)));
  if (printMode === 'loai2') {
    if (numbers.length > 0) {
      const areaText = [];
      const chungValue = parseFloat(numbers[0] || 0);
      const riengValue = parseFloat(numbers[1] || 0);
      areaText.push(chungValue > 0 ? `Sử dụng chung: ${numbers[0]}m²` : `Sử dụng chung: không m²`);
      areaText.push(riengValue > 0 ? `Sử dụng riêng: ${numbers[1]}m²` : `Sử dụng riêng: không m²`);
      const result = areaText.join('; ');
      return result;
    }
    return '';
  }
  
  if (printMode === 'loai1') {
    const result = textPart || '';
    return result;
  }
  
  if (printMode === 'both') {return value;}

  const outputs = [];
  if (textPart) outputs.push(textPart);
  if (numbers.length > 0) {
    const chungValue = parseFloat(numbers[0] || 0);
    const riengValue = parseFloat(numbers[1] || 0);
    if (chungValue > 0) {
      outputs.push(`Sử dụng chung: ${numbers[0]}m²`);
    } else if (numbers[0] !== undefined) {
      outputs.push(`Sử dụng chung: không m²`);
    }
    if (riengValue > 0) {
      outputs.push(`Sử dụng riêng: ${numbers[1]}m²`);
    } else if (numbers[1] !== undefined) {
      outputs.push(`Sử dụng riêng: không m²`);
    }
  }
  const result = outputs.join('; ');
  return result;
}

function processHTSDFields(dataObj, phMapping = {}) {
  Object.keys(dataObj).forEach(key => {
    const fieldInfo = phMapping[key];
    const isHTSDCustomField = fieldInfo && fieldInfo.type === 'htsd_custom';
    if (!isHTSDCustomField) return;
    if (typeof dataObj[key] !== 'object' && typeof dataObj[key] !== 'string') {return;}
    let value, printMode;
    if (typeof dataObj[key] === 'object' && dataObj[key] !== null) {
      value = dataObj[key].value;
      printMode = dataObj[key].printMode;
    } else if (typeof dataObj[key] === 'string') {
      value = dataObj[key];
    }
    const result = processHTSDValue(value, printMode);
    dataObj[key] = result;
  });
}

function processSLFields(dataObj) {
  const slFields = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLK', 'SLO'];
  Object.keys(dataObj).forEach(key => {
    const match = key.match(/^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLK|SLO)(\d*)$/);
    if (!match) return;
    const baseName = match[1];
    const suffix = match[2] || '';
    const value = dataObj[key];
    const txtKey = `${baseName}${suffix}TXT`;
    if (value && value.toString().trim()) {dataObj[txtKey] = 'Đạt yêu cầu';}
  });
}

function processCurrencyFields(dataObj, phMapping = {}) {
  Object.keys(phMapping).forEach(ph => {
    const fieldDef = phMapping[ph];
    if (fieldDef && fieldDef.type === 'currency' && dataObj[ph]) {
      const txtKey = `${ph}TXT`;
      if (!dataObj[txtKey] || dataObj[txtKey] === '') {
        const rawValue = typeof dataObj[ph] === 'string' ? dataObj[ph].replace(/,/g, '') : dataObj[ph];
        const numValue = Number(rawValue);
        if (!isNaN(numValue) && numValue > 0) {
          dataObj[txtKey] = numberToVietnameseWords(numValue);
        }
      }
      if (fieldDef.aliases) {
        const match = ph.match(/^([A-Za-z_]+?)(\d*)$/);
        const suffix = match ? match[2] : '';
        const aliasTextKey = `${fieldDef.aliases}${suffix}TXT`;
        if (dataObj[txtKey] !== undefined && (!dataObj[aliasTextKey] || dataObj[aliasTextKey] === '')) {
          dataObj[aliasTextKey] = dataObj[txtKey];
        }
      }
    }
  });
}

function processMeasurementPriceFields(dataObj) {
  const priceData = getCachedMeasurementPrices();
  if (!priceData || !priceData.areas) return;

  const suffixes = new Set(['']);
  Object.keys(dataObj).forEach(key => {
    const match = key.match(/^(Dchi_dat_m)(\d+)$/);
    if (match && match[2]) suffixes.add(match[2]);
  });

  suffixes.forEach(suffix => {
    const addressMKey = `Dchi_dat_m${suffix}`;
    const addressD = dataObj[addressMKey];
    
    if (!addressD) return;
    const addressText = String(addressD).toLowerCase();
    const wardMatch = addressText.match(/(xã|phường|thị trấn|đặc khu)\s+[^,]+/i);
    const wardName = wardMatch ? wardMatch[0].trim() : addressText.trim();
    const provinceMatch = addressText.match(/^(tỉnh|thành phố|tp\.?|tp)\s+[^,]+/i);
    const provinceName = provinceMatch ? provinceMatch[0].trim() : '';
    const areaInfo = priceData.areas.find(area => {
      if (!area?.name || !area?.province) return false;
      const areaProvince = String(area.province || '').trim().toLowerCase();
      const areaWard = String(area.name || '').trim().toLowerCase();
      const provinceOk = !provinceName || areaProvince === provinceName || areaProvince.includes(provinceName) || provinceName.includes(areaProvince);
      const wardOk = !wardName || areaWard === wardName || areaWard.includes(wardName) || wardName.includes(areaWard);
      return provinceOk && wardOk;
    });
    
    if (!areaInfo) return;
    
    dataObj[`HSKV${suffix}`] = areaInfo.HSKV;
    const priceRanges = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG', 'SLH', 'SLQ', 'SLK', 'SLO'];
    let totalValue = 0;
    priceRanges.forEach(rangeId => {
      const quantityKey = `${rangeId}${suffix}`;
      const quantity = parseFloat(String(dataObj[quantityKey] || 0).replace(/,/g, '.')) || 0;
      const unitPrice = Number(areaInfo.prices?.[rangeId] || 0) || 0;
      const totalPrice = quantity * unitPrice;
      dataObj[`${rangeId}${suffix}VND`] = totalPrice > 0 ? formatCurrency(totalPrice) : '';
      dataObj[`${rangeId}${suffix}TXT`] = unitPrice > 0 ? formatCurrency(unitPrice) : '';
      if (quantity > 0) { totalValue += totalPrice;}
    });
    dataObj[`CTDV${suffix}`] = totalValue > 0 ? formatCurrency(totalValue) : '';
    dataObj[`CTDVTXT${suffix}`] = totalValue > 0 ? numberToVietnameseWords(totalValue) : '';
    dataObj[`Tong_st${suffix}`] = totalValue > 0 ? totalValue.toString() : '';
    dataObj[`Tong_stTXT${suffix}`] = totalValue > 0 ? totalValue.toString() : '';
  });
}

function formatCurrency(value) {
  if (!value || isNaN(value)) return '';
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function parseLandPriceSelection(value) {
  if (typeof value !== 'string') return [];
  if (value.startsWith('[')) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (typeof parsed[0] === 'string') { return parsed.map((id, index) => ({ id, position: index + 1 }));}
        if (parsed[0] && parsed[0].id) { return parsed;}
      }
    } catch (e) {}
    return [];
  }
  if (value.startsWith('lp_')) { return [{ id: value, position: 1 }];}
  return [];
}

function formatLandPriceItems(landPrices, withPrice = false, includeName = false) {
  return landPrices.map((landPrice) => {
    const roadFrom = landPrice.roadFrom || '';
    const roadTo = landPrice.roadTo || '';
    const position = landPrice.position || 1;
    const subUnit = landPrice.subUnit || '';
    
    // Format tùy theo includeName
    let result = '';
    
    if (roadFrom && roadTo && roadFrom.trim() && roadTo.trim() && roadFrom !== '-' && roadTo !== '-') {
      // Có cả roadFrom và roadTo
      if (includeName && subUnit) {
        result = `${subUnit}: Từ ${roadFrom} đến ${roadTo}`;
      } else {
        result = `Đoạn từ ${roadFrom} đến ${roadTo}`;
      }
    } else if (roadFrom && roadFrom.trim() && roadFrom !== '-') {
      // Chỉ có roadFrom
      if (includeName && subUnit) {
        result = `${subUnit}: Từ ${roadFrom}`;
      } else {
        result = `Đoạn từ ${roadFrom}`;
      }
    } else if (roadTo && roadTo.trim() && roadTo !== '-') {
      // Chỉ có roadTo
      if (includeName && subUnit) {
        result = `${subUnit}: Đến ${roadTo}`;
      } else {
        result = `Đến ${roadTo}`;
      }
    } else {
      // Không có thông tin đường
      if (includeName && subUnit) {
        result = `${subUnit}: Vị trí ${position}`;
      } else {
        result = `Vị trí ${position}`;
      }
    }
    
    // Thêm giá nếu cần
    if (withPrice) {
      const priceField = `vt${position}`;
      const price = landPrice[priceField] || 0;
      if (price > 0) {
        const priceInVND = price * 1000;
        const formattedPrice = priceInVND.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        result += `; Giá đất: ${formattedPrice} đồng/m²`;
      }
    }
    
    return result + ';';
  }).join(' ');
}

function applyLandPriceFormatting(data, landPricesData, phMapping = {}) {
  Object.keys(data).forEach(key => {
    const value = data[key];
    const selections = parseLandPriceSelection(value);
    if (selections.length === 0) return;
    const landPrices = selections
      .map(item => {
        const lp = landPricesData.find(price => price.id === item.id);
        return lp ? { ...lp, position: item.position } : null;
      })
      .filter(Boolean);
    if (landPrices.length === 0) return;
    
    // Format bình thường (không có tên đường)
    data[key] = formatLandPriceItems(landPrices, false, false);
    
    // Tự động tạo variant với VND (có giá)
    data[`${key}VND`] = formatLandPriceItems(landPrices, true, false);
    
    // Tự động tạo variant với TXT (có tên đường, không giá)
    data[`${key}TXT`] = formatLandPriceItems(landPrices, false, true);
    
    // Tự động tạo variant với TXT_VND (có tên đường và giá)
    data[`${key}TXT_VND`] = formatLandPriceItems(landPrices, true, true);
    
    // Tự động tạo variant với _NAME (chỉ lấy danh sách tên đường/subUnit duy nhất)
    const uniqueSubUnits = [...new Set(landPrices.map(lp => lp.subUnit).filter(Boolean))];
    data[`${key}_NAME`] = uniqueSubUnits.length > 0 ? uniqueSubUnits.join(', ') : '';
  });
}

function computeCtdvTaxValues(data) {
  Object.keys(data).forEach(ctdvKey => {
    const match = ctdvKey.match(/^CTDV(\d*)$/);
    if (!match) return;
    const suffix = match[1];
    const thueKey = `Thue${suffix}`;
    const thueVndKey = `ThueVND${suffix}`;
    const gtttKey = `GTTT${suffix}`;
    const ctdvValue = parseFloat(String(data[ctdvKey] || '0').replace(/,/g, '')) || 0;
    const thueValue = parseFloat(String(data[thueKey] || '0').replace(/,/g, '')) || 0;
    if (ctdvValue > 0 && thueValue >= 0) {
      const thueVndValue = ctdvValue * (thueValue / 100);
      const gtttValue = ctdvValue + thueVndValue;
      data[thueVndKey] = thueVndValue.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      data[gtttKey] = gtttValue.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    } else {
      data[thueVndKey] = '';
      data[gtttKey] = ctdvValue > 0 ? ctdvValue.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '';
    }
  });
}

function collectLoaiDatSuffixes(data) {
  const suffixes = new Set(['']);
  Object.keys(data).forEach(k => {
    const numericMatch = k.match(/^MDSD_dat(?:_[SD])?(\d+)$/);
    if (numericMatch && numericMatch[1]) { suffixes.add(numericMatch[1]); }
    const letterMatch = k.match(/^MDSD_dat_([A-Z])(?:_[SD])?(\d*)$/);
    if (letterMatch) {
      const letter = letterMatch[1];
      const number = letterMatch[2] || '';
      suffixes.add(`_${letter}${number}`);
    }
    const otherFieldMatch = k.match(/^[A-Za-z_]+?(\d+)$/);
    if (otherFieldMatch && otherFieldMatch[1]) { suffixes.add(otherFieldMatch[1]);}
  });
  return suffixes;
}

function getLoaiDatFieldNames(suffix) {
  if (suffix.startsWith('_')) {
    const match = suffix.match(/^_([A-Z])(\d*)$/);
    if (match) {
      const letter = match[1];
      const number = match[2];
      return {
        loaiDatKey: `MDSD_dat_${letter}${number}`,
        loaiDatSKey: `MDSD_dat_${letter}_S${number}`,
        loaiDatDKey: `MDSD_dat_${letter}_D${number}`
      };
    }
    return {
      loaiDatKey: `MDSD_dat${suffix}`,
      loaiDatSKey: `MDSD_dat${suffix}_S`,
      loaiDatDKey: `MDSD_dat${suffix}_D`
    };
  }
  return {
    loaiDatKey: suffix ? `MDSD_dat${suffix}` : 'MDSD_dat',
    loaiDatSKey: suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S',
    loaiDatDKey: suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D'
  };
}

function processDiaChiNgayFields(dataObj, phMapping = {}) {
  const suffixes = new Set(['']);
  Object.keys(dataObj).forEach(key => {
    const diaChiMatch = key.match(/^Ten_xa(\d+)$/);
    if (diaChiMatch) suffixes.add(diaChiMatch[1]);
    const ngayMatch = key.match(/^Ngay_Xnhan(\d+)$/);
    if (ngayMatch) suffixes.add(ngayMatch[1]);
  });
  
  suffixes.forEach(suffix => {
    const diaChiKey = suffix ? `Ten_xa${suffix}` : 'Ten_xa';
    const ngayKey = suffix ? `Ngay_Xnhan${suffix}` : 'Ngay_Xnhan';
    const ngayFullKey = suffix ? `Ngay_Full${suffix}` : 'Ngay_Full';
    const diaChi = dataObj[diaChiKey] ? dataObj[diaChiKey].trim() : '';
    const ngayStr = dataObj[ngayKey] ? dataObj[ngayKey].trim() : '';
    let diaChiPart = diaChi || '............';
    if (diaChi) {diaChiPart = toTitleCase(diaChi);}
    let ngayPart = '';
    const parsedNgay = ngayStr ? parseFlexibleDateVnLegal(ngayStr) : null;
    if (parsedNgay && parsedNgay.d != null && parsedNgay.m != null && parsedNgay.y != null) {
      const dd = String(parsedNgay.d).padStart(2, '0');
      const mm = String(parsedNgay.m).padStart(2, '0');
      ngayPart = `ngày ${dd} tháng ${mm} năm ${parsedNgay.y}`;
    } else if (parsedNgay && parsedNgay.y != null && parsedNgay.d == null) {
      ngayPart = `ngày......tháng.....năm ${parsedNgay.y}`;
    } else if (ngayStr) {
      const currentYear = new Date().getFullYear();
      ngayPart = `ngày......tháng.....năm ${currentYear}`;
    } else {
      const currentYear = new Date().getFullYear();
      ngayPart = `ngày......tháng.....năm ${currentYear}`;
    }
    dataObj[ngayFullKey] = `${diaChiPart}, ${ngayPart}`;
    const isVnLegalDate = phMapping[ngayKey] && phMapping[ngayKey].type === 'date_vn_legal';
    if (ngayStr && !isVnLegalDate) {
      if (parsedNgay && parsedNgay.d != null && parsedNgay.m != null && parsedNgay.y != null) {
        dataObj[ngayKey] = `Ngày ${String(parsedNgay.d).padStart(2, '0')} tháng ${String(parsedNgay.m).padStart(2, '0')} năm ${parsedNgay.y}`;
      } else if (parsedNgay && parsedNgay.y != null && parsedNgay.d == null) {
        dataObj[ngayKey] = `Ngày.....tháng.......năm ${parsedNgay.y}`;
      } else {
        const currentYear = new Date().getFullYear();
        dataObj[ngayKey] = `Ngày.....tháng.......năm ${currentYear}`;
      }
    } else if (!ngayStr) {
      const currentYear = new Date().getFullYear();
      dataObj[ngayKey] = `Ngày.....tháng.......năm ${currentYear}`;
    }
  });
}

function parseChiaLDStorageEntry(entry) {
  const parts = entry.split('|').map(p => p.trim());
  if (parts.length < 2 || !parts[0]) return null;
  const code = parts[0].toUpperCase();
  if (parts.length >= 5) {
    return { code, private: parts[1], share: parts[2], than: parts[3], ng: parts[4] };
  }
  if (parts.length === 4) {
    return { code, private: parts[1], share: '', than: parts[2], ng: parts[3] };
  }
  if (parts.length === 3) {
    return { code, private: parts[1], share: '', than: parts[2], ng: '' };
  }
  return { code, private: parts[1], share: '', than: '', ng: '' };
}

function formatChiaLDAreaCellForWord(value) {
  if (!value) return '';
  return String(value).trim().replace(/\s*m²?\s*$/i, '').replace(/\s*m2\s*$/i, '');
}

function getChiaLDColumnKeys(chiaLDKey) {
  const suffix = chiaLDKey === 'Chia_LD' ? '' : chiaLDKey.replace(/^Chia_LD/, '');
  const base = suffix ? `Chia_LD${suffix}` : 'Chia_LD';
  return {
    htKey: base,
    private: `${base}_private`,
    share: `${base}_share`,
    code: `${base}_code`,
    than: `${base}_than`,
    ng: `${base}_ng`
  };
}

function getChiaLDKeyFromColumnPlaceholder(ph) {
  const match = ph.match(/^Chia_LD(\d*)_(private|share|code|than|ng)$/);
  if (!match) return null;
  return match[1] ? `Chia_LD${match[1]}` : 'Chia_LD';
}

function parseChiaLDEntriesFromValue(chiaLDValue) {
  if (!chiaLDValue?.trim() || !chiaLDValue.includes('|')) return [];
  return chiaLDValue.split(';').map(e => e.trim()).filter(Boolean).map(parseChiaLDStorageEntry).filter(Boolean);
}

function collectChiaLDTableEntries(dataObj) {
  const result = {};
  Object.keys(dataObj).forEach(key => {
    if (key !== 'Chia_LD' && !/^Chia_LD\d+$/.test(key)) return;
    const entries = parseChiaLDEntriesFromValue(dataObj[key]);
    if (entries.length) result[key] = entries;
  });
  return result;
}

function escapeXmlText(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildSplitPlaceholderRegex(ph) {
  const chars = ph.split('').map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const inner = chars.join('(?:<[^>]+>)*');
  return new RegExp(`\\{(?:<[^>]+>)*\\{(?:<[^>]+>)*${inner}(?:<[^>]+>)*\\}(?:<[^>]+>)*\\}`, 'gi');
}

function replacePlaceholderInXml(content, ph, value) {
  return content.replace(buildSplitPlaceholderRegex(ph), escapeXmlText(value));
}

function cellContainsChiaLDPlaceholder(tcContent, chiaLDKey) {
  if (buildSplitPlaceholderRegex(chiaLDKey).test(tcContent)) return true;
  const clean = tcContent.replace(/<[^>]*>/g, '');
  const escaped = chiaLDKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\{\\{\\s*${escaped}\\s*\\}\\}`, 'i').test(clean);
}

function findChiaLDStartCellIndex(trContent, chiaLDKey) {
  const cells = [...trContent.matchAll(/<w:tc\b([^>]*)>([\s\S]*?)<\/w:tc>/g)];
  for (let i = 0; i < cells.length; i++) {
    if (cellContainsChiaLDPlaceholder(cells[i][2], chiaLDKey)) return i;
  }
  return 0;
}

function setCellText(tcContent, text) {
  const safe = escapeXmlText(text);
  if (/<w:t[^>]*>[\s\S]*?<\/w:t>/.test(tcContent)) {
    return tcContent.replace(/(<w:t(?:\s+xml:space="preserve")?>)[^<]*(<\/w:t>)/, `$1${safe}$2`);
  }
  if (/<w:p\b/.test(tcContent)) {
    return tcContent.replace(/(<w:p\b[^>]*>)([\s\S]*?)(<\/w:p>)/, (m, open, inner, close) => {
      const cleaned = inner.replace(/<w:r[\s\S]*?<\/w:r>/g, '');
      return `${open}${cleaned}<w:r><w:t xml:space="preserve">${safe}</w:t></w:r>${close}`;
    });
  }
  return `${tcContent}<w:p><w:r><w:t xml:space="preserve">${safe}</w:t></w:r></w:p>`;
}

function fillChiaLDMultiCellRow(template, entry) {
  const values = [
    formatChiaLDAreaCellForWord(entry.private),
    formatChiaLDAreaCellForWord(entry.share),
    entry.code || '',
    entry.than || '',
    entry.ng || ''
  ];
  const startCellIndex = template.startCellIndex ?? 0;
  let cellIndex = 0;
  let valueIndex = 0;
  const content = template.trContent.replace(/<w:tc\b([^>]*)>([\s\S]*?)<\/w:tc>/g, (tcMatch, tcAttrs, tcContent) => {
    if (cellIndex < startCellIndex) {
      cellIndex += 1;
      return tcMatch;
    }
    if (valueIndex >= values.length) {
      cellIndex += 1;
      return tcMatch;
    }
    let cellBody = tcContent;
    if (valueIndex === 0 && cellContainsChiaLDPlaceholder(cellBody, template.htKey)) {
      cellBody = cellBody.replace(buildSplitPlaceholderRegex(template.htKey), '');
    }
    const filled = setCellText(cellBody, values[valueIndex]);
    valueIndex += 1;
    cellIndex += 1;
    return `<w:tc${tcAttrs}>${filled}</w:tc>`;
  });
  const trAttrs = template.trAttrs ? ` ${template.trAttrs.trim()}` : '';
  return `<w:tr${trAttrs}>${content}</w:tr>`;
}

function fillChiaLDColumnRow(template, entry, cols) {
  let content = template.trContent;
  const mapping = {
    [cols.private]: formatChiaLDAreaCellForWord(entry.private),
    [cols.share]: formatChiaLDAreaCellForWord(entry.share),
    [cols.code]: entry.code || '',
    [cols.than]: entry.than || '',
    [cols.ng]: entry.ng || ''
  };
  Object.entries(mapping).forEach(([ph, val]) => {
    content = replacePlaceholderInXml(content, ph, val);
  });
  const trAttrs = template.trAttrs ? ` ${template.trAttrs.trim()}` : '';
  return `<w:tr${trAttrs}>${content}</w:tr>`;
}

function buildChiaLDTableRow(entry, template) {
  if (template.mode === 'columns') {
    return fillChiaLDColumnRow(template, entry, getChiaLDColumnKeys(template.htKey));
  }
  return fillChiaLDMultiCellRow(template, entry);
}

function extractChiaLDTableRowTemplates(xmlString) {
  const templates = {};
  const newXml = xmlString.replace(/<w:tr\b([^>]*)>([\s\S]*?)<\/w:tr>/g, (match, trAttrs, trContent) => {
    const cleanText = trContent.replace(/<[^>]*>/g, '');
    const cells = [...trContent.matchAll(/<w:tc\b([^>]*)>([\s\S]*?)<\/w:tc>/g)];

    if (/\{\{[^}]*Chia_LD\d*_(?:private|share|code|than|ng)[^}]*\}\}/i.test(cleanText)) {
      const chiaLDKeys = new Set();
      cleanText.replace(/\{\{\s*(Chia_LD\d*_(?:private|share|code|than|ng))\s*\}\}/gi, (_, ph) => {
        const chiaLDKey = getChiaLDKeyFromColumnPlaceholder(ph.trim());
        if (chiaLDKey) chiaLDKeys.add(chiaLDKey);
      });
      const chiaLDKey = [...chiaLDKeys][0];
      if (!chiaLDKey) return match;
      templates[chiaLDKey] = { trAttrs, trContent, mode: 'columns', htKey: chiaLDKey };
      return `<!--TNG_ChiaLD_ROW:${chiaLDKey}-->`;
    }

    const chiaLDMatch = cleanText.match(/\{\{\s*(Chia_LD\d*)\s*\}\}/i);
    if (chiaLDMatch) {
      const chiaLDKey = chiaLDMatch[1] || 'Chia_LD';
      const startCellIndex = findChiaLDStartCellIndex(trContent, chiaLDKey);
      if (cells.length - startCellIndex >= 5) {
        templates[chiaLDKey] = { trAttrs, trContent, mode: 'multi-cell', htKey: chiaLDKey, startCellIndex, cellCount: cells.length };
        return `<!--TNG_ChiaLD_ROW:${chiaLDKey}-->`;
      }
    }
    return match;
  });
  return { xml: newXml, templates };
}

function processChiaLDTableRowsInXml(xmlString, chiaLDEntriesByKey, templates) {
  if (!templates || Object.keys(templates).length === 0) return xmlString;
  return xmlString.replace(/<!--TNG_ChiaLD_ROW:([^>]+)-->/g, (match, chiaLDKey) => {
    const template = templates[chiaLDKey];
    const entries = chiaLDEntriesByKey?.[chiaLDKey];
    if (!template || !entries?.length) return '';
    return entries.map(entry => buildChiaLDTableRow(entry, template)).join('');
  });
}

function ensureChiaLDFieldsFromMdsd(dataObj) {
  const suffixes = new Set(['']);
  Object.keys(dataObj).forEach(key => {
    const match = key.match(/^(?:MDSD_dat_S|MDSD_dat_D)(\d*)$/);
    if (match) suffixes.add(match[1]);
  });

  suffixes.forEach(suffix => {
    const mdsdSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
    const mdsdDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
    const thsdKey = suffix ? `THSD_dat${suffix}` : 'THSD_dat';
    const chiaLDKey = suffix ? `Chia_LD${suffix}` : 'Chia_LD';
    if (dataObj[chiaLDKey]?.trim()) return;
    const mdsdSValue = dataObj[mdsdSKey] || dataObj[mdsdDKey] || '';
    const thsdValue = dataObj[thsdKey] || '';
    if (!mdsdSValue && !thsdValue) return;
    const entries = mdsdSValue.split(';').map(e => e.trim()).filter(Boolean);
    const thsdParts = thsdValue.split(';').map(e => e.trim()).filter(Boolean);
    const chiaLDEntries = [];

    entries.forEach((entry, index) => {
      let landCode = '';
      let privateArea = '';

      const pipeMatch = entry.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/i);
      if (pipeMatch) {
        landCode = pipeMatch[1].toUpperCase();
        privateArea = pipeMatch[2];
      } else {
        const spaceMatch = entry.match(/^(\d+(?:\.\d+)?)\s*m²\s*:?\s*([A-Z]+)$/i);
        if (spaceMatch) {
          privateArea = spaceMatch[1];
          landCode = spaceMatch[2].toUpperCase();
        }
      }

      if (!landCode || !privateArea) return;

      let than = '';
      if (thsdParts[index]) {
        const thsdMatch = thsdParts[index].match(/:\s*(.+)$/);
        if (thsdMatch) than = thsdMatch[1].trim();
      }
      chiaLDEntries.push(`${landCode}|${privateArea}||${than}|`);
    });
    if (chiaLDEntries.length) dataObj[chiaLDKey] = chiaLDEntries.join('; ');
  });
}

function processChiaLDFields(dataObj) {
  ensureChiaLDFieldsFromMdsd(dataObj);
  dataObj.__chiaLDTableEntries = collectChiaLDTableEntries(dataObj);
}

function sanitizeDataStrings(dataObj) { Object.keys(dataObj).forEach(key => {dataObj[key] = sanitizeStringValue(dataObj[key]);});}
function processMSTFields(dataObj) {
  Object.keys(dataObj).forEach(key => {
    if (key.includes('MST') && typeof dataObj[key] === 'string' && dataObj[key].trim()) {
      const rawMST = dataObj[key].replace(/\./g, '');
      if (typeof window !== 'undefined' && window.formatMSTForWord) {
        dataObj[key] = window.formatMSTForWord(rawMST);
      } else {
        if (rawMST.length === 13) {
          dataObj[key] = `${rawMST.slice(0, 10)}-${rawMST.slice(10, 13)}`;
        } else {
          dataObj[key] = rawMST;
        }
      }
    }
  });
}

function processPriceLandFields(dataObj, phMapping = {}) {
  Object.keys(dataObj).forEach(key => {
    const fieldInfo = phMapping[key];
    const isPriceLandField = fieldInfo && fieldInfo.type === 'price_land';
    if (isPriceLandField && dataObj[key] && typeof dataObj[key] === 'string') {
      const value = dataObj[key].trim();
      if (!value) return;
      const parts = value.split('|').map(p => p.trim()).filter(Boolean);
      const formattedParts = parts.map(part => {
        const match = part.match(/^VT(\d+):(.+)$/);
        if (!match) return part;
        const position = match[1];
        const priceStr = match[2].replace(/\./g, '');
        const priceInThousands = parseFloat(priceStr);
        if (isNaN(priceInThousands)) return part;
        const priceInVND = priceInThousands * 1000;
        const formattedPrice = priceInVND.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return `Vị trí ${position}: ${formattedPrice} đồng/m²`;
      });
      dataObj[key] = formattedParts.join('; ');
    }
  });
}

function processLandTypeSizeFields(dataObj, phMapping = {}) {
  Object.keys(dataObj).forEach(key => {
    const fieldInfo = phMapping[key];
    const isLandTypeSizeField = fieldInfo && fieldInfo.type === 'land_type_size';
    if (isLandTypeSizeField && dataObj[key] && typeof dataObj[key] === 'string') {
      const value = dataObj[key].trim();
      if (!value) return;
      try {
        const pairs = value.split(';').map(p => p.trim()).filter(Boolean);
        const parsed = pairs.map(pair => {
          let code = '', area = '', formattedCode = pair, formattedName = pair;
          if (pair.includes('m²')) {
            const match = pair.match(/(\d+(?:\.\d+)?)m²\s*([A-Z]+)/i);
            if (match) {
              area = match[1];
              code = match[2].toUpperCase();
              formattedCode = `${area}m²: ${code}`;
              formattedName = `${area}m²: ${landTypesMap[code] || code}`;
            }
          } else {
            const pipeMatch = pair.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)$/i);
            if (pipeMatch) {
              code = pipeMatch[1].toUpperCase();
              area = pipeMatch[2];
              formattedCode = `${area}m²: ${code}`;
              formattedName = `${area}m²: ${landTypesMap[code] || code}`;
            } else {
              const pipeOnlyMatch = pair.match(/^([A-Z]+)\|$/i);
              if (pipeOnlyMatch) {
                code = pipeOnlyMatch[1].toUpperCase();
                formattedCode = code;
                formattedName = landTypesMap[code] || code;
              } else {
                const codeOnlyMatch = pair.match(/^([A-Z]+)$/i);
                if (codeOnlyMatch) {
                  code = codeOnlyMatch[1].toUpperCase();
                  formattedCode = code;
                  formattedName = landTypesMap[code] || code;
                }
              }
            }
          }
          return { code, formattedCode, formattedName };
        }).filter(p => p.code);
        parsed.sort((a, b) => {
          const indexA = LAND_TYPE_ORDER.indexOf(a.code);
          const indexB = LAND_TYPE_ORDER.indexOf(b.code);
          if (indexA !== -1 && indexB !== -1) return indexA - indexB;
          if (indexA !== -1) return -1;
          if (indexB !== -1) return 1;
          return a.code.localeCompare(b.code);
        });
        dataObj[key] = parsed.map(p => p.formattedCode).join('; ');
        const stxtKey = `${key}TXT`;
        dataObj[stxtKey] = parsed.map(p => p.formattedName).join('; ');
      } catch (e) {
        console.error('[processLandTypeSizeFields] Error:', e);
      }
    }
  });
}

function parseLandTypeAreaEntry(entry) {
  const trimmed = entry.trim();
  if (!trimmed) return null;

  const pipeMatch = trimmed.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/i);
  if (pipeMatch) {
    return { code: pipeMatch[1].toUpperCase(), area: parseFloat(pipeMatch[2]) };
  }

  const detailMatch = trimmed.match(/^([A-Z]+)\|[^|]*\|(\d+(?:\.\d+)?)/i);
  if (detailMatch) {
    return { code: detailMatch[1].toUpperCase(), area: parseFloat(detailMatch[2]) };
  }

  const formattedMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*m[²2]?\s*:?\s*([A-Z]+)/i);
  if (formattedMatch) {
    return { code: formattedMatch[2].toUpperCase(), area: parseFloat(formattedMatch[1]) };
  }

  return null;
}

function formatTDTinhArea(total) {
  if (!Number.isFinite(total)) return '';
  return total % 1 === 0 ? String(Math.round(total)) : String(total);
}

function computeTDTich_LD(dataObj) {
  const suffixes = new Set(['']);
  Object.keys(dataObj).forEach(key => {
    const match = key.match(/^(?:MDSD_dat_S|MDSD_dat_D)(\d*)$/);
    if (match) suffixes.add(match[1]);
  });

  const codeTotals = {};
  const codeOrder = [];

  suffixes.forEach(suffix => {
    const mdsdSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
    const mdsdDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
    const sourceKey = dataObj[mdsdSKey]?.trim() ? mdsdSKey : (dataObj[mdsdDKey]?.trim() ? mdsdDKey : '');
    const rawValue = sourceKey ? String(dataObj[sourceKey]).trim() : '';
    if (!rawValue) return;
    rawValue.split(';').map(e => e.trim()).filter(Boolean).forEach(entry => {
      const parsed = parseLandTypeAreaEntry(entry);
      if (!parsed || !parsed.code || !Number.isFinite(parsed.area)) return;
      if (!codeTotals[parsed.code]) codeOrder.push(parsed.code);
      codeTotals[parsed.code] = Math.round(((codeTotals[parsed.code] || 0) + parsed.area) * 100) / 100;
    });
  });
  const sortedCodes = sortCodesByLandTypeOrder([...codeOrder]);
  const parts = sortedCodes.map(code => `${code}: ${formatTDTinhArea(codeTotals[code])}m²`);
  if (parts.length) {
    dataObj.TDTich_LD = parts.join('; ');
  } else {
    delete dataObj.TDTich_LD;
  }
}

function computeTDTich_LDC(dataObj) {
  const suffixes = new Set(['']);
  Object.keys(dataObj).forEach(key => {
    const match = key.match(/^MDSD_dat_C_S(\d*)$/);
    if (match) suffixes.add(match[1]);
  });
  const codeTotals = {};
  const codeOrder = [];
  suffixes.forEach(suffix => {
    const mdsdCKey = suffix ? `MDSD_dat_C_S${suffix}` : 'MDSD_dat_C_S';
    const rawValue = dataObj[mdsdCKey]?.trim() ? String(dataObj[mdsdCKey]).trim() : '';
    if (!rawValue) return;
    rawValue.split(';').map(e => e.trim()).filter(Boolean).forEach(entry => {
      const parsed = parseLandTypeAreaEntry(entry);
      if (!parsed || !parsed.code || !Number.isFinite(parsed.area)) return;
      if (!codeTotals[parsed.code]) codeOrder.push(parsed.code);
      codeTotals[parsed.code] = Math.round(((codeTotals[parsed.code] || 0) + parsed.area) * 100) / 100;
    });
  });
  const sortedCodes = sortCodesByLandTypeOrder([...codeOrder]);
  const parts = sortedCodes.map(code => `${code}: ${formatTDTinhArea(codeTotals[code])}m²`);
  if (parts.length) {
    dataObj.TDTich_LDC = parts.join('; ');
  } else {
    delete dataObj.TDTich_LDC;
  }
}

function computeTgiam_TLD(dataObj) {
  const suffixes = new Set(['']);
  Object.keys(dataObj).forEach(key => {
    const match = key.match(/^(?:MDSD_dat_S|MDSD_dat_D)(\d*)$/);
    if (match) suffixes.add(match[1]);
  });

  const currentTotals = {};
  const oldTotals = {};
  const codeOrder = [];
  suffixes.forEach(suffix => {
    const mdsdSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
    const mdsdDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
    const mdsdCKey = suffix ? `MDSD_dat_C_S${suffix}` : 'MDSD_dat_C_S';
    const curSource = dataObj[mdsdSKey]?.trim() ? mdsdSKey : (dataObj[mdsdDKey]?.trim() ? mdsdDKey : '');
    const oldSource = mdsdCKey;
    const curVal = curSource ? String(dataObj[curSource]).trim() : '';
    const oldVal = dataObj[oldSource]?.trim() ? String(dataObj[oldSource]).trim() : '';
    const parse = (raw) => {
      const totals = {};
      raw.split(';').map(e => e.trim()).filter(Boolean).forEach(entry => {
        const parsed = parseLandTypeAreaEntry(entry);
        if (!parsed || !parsed.code || !Number.isFinite(parsed.area)) return;
        if (!(parsed.code in totals)) codeOrder.push(parsed.code);
        totals[parsed.code] = Math.round(((totals[parsed.code] || 0) + parsed.area) * 100) / 100;
      });
      return totals;
    };

    const curParsed = parse(curVal);
    Object.entries(curParsed).forEach(([code, area]) => { currentTotals[code] = Math.round(((currentTotals[code] || 0) + area) * 100) / 100; });
    const oldParsed = parse(oldVal);
    Object.entries(oldParsed).forEach(([code, area]) => { oldTotals[code] = Math.round(((oldTotals[code] || 0) + area) * 100) / 100; });
  });

  const allCodes = [...new Set([...codeOrder])];
  const sortedCodes = sortCodesByLandTypeOrder(allCodes);
  if (sortedCodes.length === 0) { delete dataObj.Tgiam_TLD; return; }
  const seen = new Set();
  const orderedCodes = sortedCodes.filter(c => { if (seen.has(c)) return false; seen.add(c); return true; });
  const parts = [];
  orderedCodes.forEach(code => {
    const cur = currentTotals[code] || 0;
    const old = oldTotals[code] || 0;
    const diff = Math.round((cur - old) * 100) / 100;
    if (diff > 0) {
      parts.push(`${code} tăng ${formatTDTinhArea(diff)}m²`);
    } else if (diff < 0) {
      parts.push(`${code} giảm ${formatTDTinhArea(Math.abs(diff))}m²`);
    }
  });
  if (parts.length > 0) {
    dataObj.Tgiam_TLD = parts.join('; ');
  } else {
    delete dataObj.Tgiam_TLD;
  }
}

function computeLD_VT(dataObj) {
  const suffixes = new Set(['']);
  Object.keys(dataObj).forEach(key => {
    const match = key.match(/^(?:MDSD_dat_S|MDSD_dat_D)(\d*)$/);
    if (match) suffixes.add(match[1]);
  });

  const codeInfo = {};
  suffixes.forEach(suffix => {
    const mdsdDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
    const mdsdSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
    const dVal = dataObj[mdsdDKey]?.toString().trim();
    const sVal = dataObj[mdsdSKey]?.toString().trim();
    const rawValue = (dVal && dVal !== 'undefined' && dVal !== '') ? dVal : (sVal || '');
    if (!rawValue) return;
    rawValue.split(';').map(e => e.trim()).filter(Boolean).forEach(entry => {
      if (entry.includes('Loại đất')) return;
      const pipeCount = (entry.match(/\|/g) || []).length;
      let code, location, areaStr;
      if (pipeCount === 0) {
        return;
      } else if (pipeCount === 1) {
        const pipeIdx = entry.indexOf('|');
        code = entry.substring(0, pipeIdx).trim().toUpperCase();
        areaStr = entry.substring(pipeIdx + 1).trim();
        location = '';
      } else {
        const pipeIdx = entry.indexOf('|');
        code = entry.substring(0, pipeIdx).trim().toUpperCase();
        const rest = entry.substring(pipeIdx + 1);
        const parts = rest.split('|');
        location = parts[0]?.trim() || '';
        areaStr = parts[1]?.trim() || parts[2]?.trim() || '';
      }

      if (!code) return;
      const area = parseFloat(areaStr);
      if (!codeInfo[code]) codeInfo[code] = { locationNums: new Set(), totalArea: 0 };
      if (location) {
        const locationNums = location.split(',')
          .map(s => s.trim())
          .filter(Boolean)
          .map(s => parseInt(s, 10))
          .filter(n => !isNaN(n));
        locationNums.forEach(n => codeInfo[code].locationNums.add(n));
      }
      if (Number.isFinite(area) && area > 0) {
        const sum = codeInfo[code].totalArea + area;
        codeInfo[code].totalArea = Math.round((sum + Number.EPSILON) * 100) / 100;
      }
    });
  });

  const codes = Object.keys(codeInfo);
  if (codes.length === 0) { delete dataObj.LD_VT; return; }
  const sortedCodes = sortCodesByLandTypeOrder(codes);
  const COL1 = 30;
  const COL2 = 44;
  const COL3 = COL2 + 20;
  const lines = sortedCodes.map(code => {
    const info = codeInfo[code];
    const areaVal = info.totalArea;
    const areaStr = areaVal % 1 === 0 ? String(Math.round(areaVal)) : String(areaVal);
    const sortedLocations = [...info.locationNums].sort((a, b) => a - b);
    const locStr = sortedLocations.length > 0 ? sortedLocations.join(', ') : '';
    
    if (locStr) {
      const part1 = `+ Loại đất ${code}`;
      const part2 = `Vị trí: ${locStr}`;
      const part3 = `Diện tích: ${areaStr}m².`;
      return (
        part1.padEnd(COL1, ' ') +
        part2.padEnd(COL2, ' ') +
        part3.padStart(COL3 - COL2, ' ')
      );
    }
    const part1 = `+ Loại đất ${code}`;
    const part3 = `Diện tích: ${areaStr}m².`;
    return part1.padEnd(COL3 - part3.length, ' ') + part3;
  });
  dataObj.LD_VT = lines.join('\n');
}

function handleTemplateError(error, templatePath, phase = 'compile') {
  if (error.properties) {
    let errorsArray = [];
    if (Array.isArray(error.properties.errors)) {
      errorsArray = error.properties.errors;
    } else if (Array.isArray(error.properties)) {
      errorsArray = error.properties;
    } else if (error.properties.id === 'multi_error' && error.properties.errors) {
      errorsArray = error.properties.errors;
    }
    if (errorsArray.length > 0) {
      const scopeParserErrors = errorsArray.filter(e => {
        const explanation = (e.explanation || '').toLowerCase();
        const message = (e.message || '').toLowerCase();
        const id = (e.properties?.id || '').toLowerCase();
        return explanation.includes('scope parser') || explanation.includes('compilation failed') || explanation.includes('failed to compile') || message.includes('scope parser') || id.includes('scopeparser');
      });
      
      if (scopeParserErrors.length > 0) {
        const invalidTags = [];
        scopeParserErrors.forEach(e => {
          if (e.properties && e.properties.xtag) {
            invalidTags.push(e.properties.xtag.trim());
          } else {
            const explanation = e.explanation || e.message || '';
            let match = explanation.match(/tag\s+"([^"]+)"/i) || explanation.match(/tag\s+'([^']+)'/i) || explanation.match(/for\s+the\s+tag\s+"([^"]+)"/i) || explanation.match(/\{\{([^}]+)\}\}/);
            if (match && match[1]) { invalidTags.push(match[1].trim());}
          }
        });
        
        if (invalidTags.length > 0) {
          const uniqueTags = [...new Set(invalidTags)];
          const tagList = uniqueTags.map(tag => {
            const hasSpace = /\s/.test(tag);
            const hasSpecialChar = /[^a-zA-Z0-9_*]/.test(tag.replace(/\s/g, ''));
            let issue = '';
            if (hasSpace) issue = ' (có khoảng trắng)';
            else if (hasSpecialChar) issue = ' (có ký tự đặc biệt)';
            return `• {{${tag}}}${issue}`;
          }).join('\n');
          throw new Error(
            `Lỗi placeholder không hợp lệ trong file ${path.basename(templatePath)}:\n\n` +
            `Phát hiện lỗi ở:\n${tagList}`
          );
        }
        throw new Error(
          `Lỗi placeholder không hợp lệ trong file ${path.basename(templatePath)}:\n\n` +
          `Phát hiện ${scopeParserErrors.length} placeholder có vấn đề\n\n` +
          `Chi tiết lỗi:\n${scopeParserErrors.map((e, i) => `${i+1}. ${e.explanation || e.message}`).join('\n')}`
        );
      }
      
      const unopenedTagErrors = errorsArray.filter(e => (e.message && e.message.includes('Unopened tag')) || (e.explanation && e.explanation.includes('unopened')) || (e.properties?.id === 'unopened_tag'));
      
      if (unopenedTagErrors.length > 0) {
        const unopenedTags = [];
        unopenedTagErrors.forEach(e => {
          if (e.properties && e.properties.xtag) {
            unopenedTags.push(e.properties.xtag.trim());
          } else if (e.properties && e.properties.context) {
            const match = e.properties.context.match(/([A-Za-z_0-9]+)\s*}}/) || e.properties.context.match(/\s([A-Za-z_0-9]+)$/);
            if (match) {
              unopenedTags.push(match[1].trim());
            }
          }
        });
        
        if (unopenedTags.length > 0) {
          const uniqueTags = [...new Set(unopenedTags)];
          const tagList = uniqueTags.map(tag => {
            const cleanTag = tag.replace(/[;,.\-\s]+$/, '');
            return `• {${cleanTag} (thiếu dấu mở {)`;
          }).join('\n');
          throw new Error(
            `Lỗi cú pháp placeholder trong file ${path.basename(templatePath)}:\n\n` +
            `Phát hiện lỗi ở:\n${tagList}`
          );
        }
        throw new Error(
          `Lỗi cú pháp placeholder trong file ${path.basename(templatePath)}:\n\n` +
          `Phát hiện ${unopenedTagErrors.length} placeholder thiếu dấu mở {{`
        );
      }
      
      const unclosedTagErrors = errorsArray.filter(e => (e.message && e.message.includes('Unclosed tag')) || (e.explanation && e.explanation.includes('unclosed')) || (e.properties?.id === 'unclosed_tag'));
      
      if (unclosedTagErrors.length > 0) {
        const unclosedTags = [];
        unclosedTagErrors.forEach(e => {
          if (e.properties && e.properties.xtag) {
            unclosedTags.push(e.properties.xtag.trim());
          } else if (e.properties && e.properties.context) {
            const match = e.properties.context.match(/\{\{([^}]+)$/);
            if (match) { unclosedTags.push(match[1].trim());}
          }
        });
        
        if (unclosedTags.length > 0) {
          const uniqueTags = [...new Set(unclosedTags)];
          const tagList = uniqueTags.map(tag => {
            const cleanTag = tag.replace(/[;,.\-\s]+$/, '');
            return `• {{${cleanTag}}} (thiếu dấu })`;
          }).join('\n');
          throw new Error(
            `Lỗi cú pháp placeholder trong file ${path.basename(templatePath)}:\n\n` +
            `Phát hiện lỗi ở:\n${tagList}`
          );
        }
        throw new Error(
          `Lỗi cú pháp placeholder trong file ${path.basename(templatePath)}:\n\n` +
          `Phát hiện ${unclosedTagErrors.length} placeholder thiếu dấu đóng }}`
        );
      }
    }
  }

  if (error.properties && error.properties.id === 'unopened_tag') {
    let tagName = '';
    if (error.properties.xtag) {
      tagName = error.properties.xtag.trim().replace(/[;,.\-\s]+$/, '');
    } else if (error.properties.context) {
      const match = error.properties.context.match(/([A-Za-z_0-9]+)\s*}}/) || error.properties.context.match(/\s([A-Za-z_0-9]+)$/);
      if (match) {tagName = match[1].trim();}
    }
    if (tagName) {
      throw new Error(
        `Lỗi cú pháp placeholder trong file ${path.basename(templatePath)}:\n\n` +
        `Phát hiện lỗi ở:\n• {${tagName} (thiếu dấu mở {)`
      );
    }
    throw new Error(
      `Lỗi cú pháp placeholder trong file ${path.basename(templatePath)}:\n\n` +
      `Phát hiện placeholder thiếu dấu mở {{`
    );
  }

  if (error.properties && error.properties.id === 'unclosed_tag') {
    let tagName = '';
    if (error.properties.xtag) {
      tagName = error.properties.xtag.trim().replace(/[;,.\-\s]+$/, '');
    } else if (error.properties.context) {
      const match = error.properties.context.match(/\{\{([^}]+)$/);
      if (match) {tagName = match[1].trim();}
    }
    if (tagName) {
      throw new Error(
        `Lỗi cú pháp placeholder trong file ${path.basename(templatePath)}:\n\n` +
        `Phát hiện lỗi ở:\n• {{${tagName}}} (thiếu dấu })`
      );
    }
    throw new Error(
      `Lỗi cú pháp placeholder trong file ${path.basename(templatePath)}:\n\n` +
      `Phát hiện placeholder thiếu dấu đóng }}`
    );
  }
  
  let msg = `Lỗi ${phase} template ${path.basename(templatePath)}: ${error.message}`;

  if (error.properties && Array.isArray(error.properties.errors)) {
    const details = error.properties.errors.map((e, idx) => {
      const expl = e.explanation || e.message || JSON.stringify(e);
      const context = e.context ? JSON.stringify(e.context, null, 2) : '';
      return `${idx + 1}. ${expl}${context ? '\n   Chi tiết: ' + context : ''}`;
    }).join('\n');
    msg += '\n\nChi tiết:\n' + details;
  }
  throw new Error(msg);
}

function markElementWithPlaceholders(xmlString, tagPattern, templatePhs, options, markerPrefix) {
  const regex = new RegExp(`<${tagPattern}\\b([^>]*)>([\\s\\S]*?)<\\/${tagPattern.split('\\b')[0]}>`, 'g');
  return xmlString.replace(regex, (match, attrs, content) => {
    const cleanText = content.replace(/<[^>]*>/g, "");
    const placeholdersFound = templatePhs.filter(ph => {
      const phPattern = ph.split('').map(char => {return char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');}).join('\\s*');
      const phRegex = new RegExp(`\\{\\{\\s*${phPattern}\\s*\\}\\}`, 'i');
      return phRegex.test(cleanText);
    });
    if (placeholdersFound.length === 0) return match;
    const subgroupsFound = [];
    if (options && options.phMapping) {
      placeholdersFound.forEach(ph => {
        let phDef = options.phMapping[ph];
        if (!phDef && options.aliasMap && options.aliasMap[ph]) {
          const resolvedPh = options.aliasMap[ph];
          phDef = options.phMapping[resolvedPh];
        }
        if (phDef && phDef.subgroup) {subgroupsFound.push(phDef.subgroup);}
      });
    }
    const marker = `<!--${markerPrefix}:${placeholdersFound.join(',')}:${subgroupsFound.join(',')}-->`;
    const tagName = tagPattern.split('\\b')[0];
    if (markerPrefix === 'TNG_TB') {return `${marker}<${tagName}${attrs}>${content}</${tagName}>`;}
    return `<${tagName}${attrs ? ' ' + attrs : ''}>${marker}${content}</${tagName}>`;
  });
}

function processDuplicateAddresses(data, phMapping = {}) {
  if (!data._duplicateRemovalSet) {data._duplicateRemovalSet = new Set();}
  const groupedNoiTt = new Map();
  Object.keys(data).forEach(key => {
    const match = key.match(/^(Noi_tt)(\d*)$/);
    if (!match) return;
    const value = data[key] && data[key].trim ? data[key].trim() : '';
    if (!value) return;
    const phDef = phMapping[key];
    const groupName = (phDef && phDef.group) || 'default';
    if (!groupedNoiTt.has(groupName)) {groupedNoiTt.set(groupName, []);}
    const suffix = match[2] || '';
    const number = suffix ? parseInt(suffix) : 0;
    groupedNoiTt.get(groupName).push({ key, number, value });
  });
  
  groupedNoiTt.forEach((addresses, groupName) => {
    if (addresses.length < 2) return;
    addresses.sort((a, b) => a.number - b.number);
    let currentGroup = [addresses[0]];
    for (let i = 1; i < addresses.length; i++) {
      if (addresses[i].value === currentGroup[0].value) {
        currentGroup.push(addresses[i]);
      } else {
        if (currentGroup.length >= 2) {
          for (let j = 0; j < currentGroup.length - 1; j++) {
            data._duplicateRemovalSet.add(currentGroup[j].key);
          }
        }
        currentGroup = [addresses[i]];
      }
    }
    if (currentGroup.length >= 2) {
      for (let j = 0; j < currentGroup.length - 1; j++) {
        data._duplicateRemovalSet.add(currentGroup[j].key);
      }
    }
  });
  
  const groupedDchiDat = new Map();
  Object.keys(data).forEach(key => {
    const match = key.match(/^(Dchi_dat)(\d*)$/);
    if (!match) return;
    const value = data[key] && data[key].trim ? data[key].trim() : '';
    if (!value) return;
    const phDef = phMapping[key];
    const groupName = (phDef && phDef.group) || 'default';
    if (!groupedDchiDat.has(groupName)) {groupedDchiDat.set(groupName, []);}
    const suffix = match[2] || '';
    const number = suffix ? parseInt(suffix) : 0;
    groupedDchiDat.get(groupName).push({ key, number, value });
  });
  
  groupedDchiDat.forEach((addresses, groupName) => {
    if (addresses.length < 2) return;
    addresses.sort((a, b) => a.number - b.number);
    let currentGroup = [addresses[0]];
    for (let i = 1; i < addresses.length; i++) {
      if (addresses[i].value === currentGroup[0].value) {
        currentGroup.push(addresses[i]);
      } else {
        if (currentGroup.length >= 2) {
          for (let j = 0; j < currentGroup.length - 1; j++) {
            data._duplicateRemovalSet.add(currentGroup[j].key);
          }
        }
        currentGroup = [addresses[i]];
      }
    }
    if (currentGroup.length >= 2) {
      for (let j = 0; j < currentGroup.length - 1; j++) {
        data._duplicateRemovalSet.add(currentGroup[j].key);
      }
    }
  });
}

function shouldRemoveDuplicateAddressLine(placeholders, data, phMapping = {}) {
  const addressPlaceholders = placeholders.filter(ph => ph.match(/^(Noi_tt)(\d*)(\*|_STAR)?$/));
  const dchiDatPlaceholders = placeholders.filter(ph => ph.match(/^(Dchi_dat)(\d*)(\*|_STAR)?$/));
  const hasAddressPlaceholders = addressPlaceholders.length > 0;
  const hasDchiDatPlaceholders = dchiDatPlaceholders.length > 0;
  if (!hasAddressPlaceholders && !hasDchiDatPlaceholders) return false;
  if (hasAddressPlaceholders) {
    const nonAddressPlaceholders = placeholders.filter(ph => !ph.match(/^(Noi_tt)(\d*)(\*|_STAR)?$/));
    if (nonAddressPlaceholders.length === 0 && addressPlaceholders.length === 1) {
      const ph = addressPlaceholders[0];
      const hasProtectionMark = ph.endsWith('*') || ph.endsWith('_STAR');
      if (hasProtectionMark) return false;
      const cleanPh = ph.replace(/(\*|_STAR)$/, '');
      if (data[cleanPh] === '' || !data[cleanPh]) return true;
      if (data._duplicateRemovalSet && data._duplicateRemovalSet.has(cleanPh)) return true;
    }
  }
  
  if (hasDchiDatPlaceholders) {
    const nonDchiDatPlaceholders = placeholders.filter(ph => !ph.match(/^(Dchi_dat)(\d*)(\*|_STAR)?$/));
    if (nonDchiDatPlaceholders.length === 0 && dchiDatPlaceholders.length === 1) {
      const ph = dchiDatPlaceholders[0];
      const hasProtectionMark = ph.endsWith('*') || ph.endsWith('_STAR');
      if (hasProtectionMark) return false;
      const cleanPh = ph.replace(/(\*|_STAR)$/, '');
      if (data[cleanPh] === '' || !data[cleanPh]) return true;
      if (data._duplicateRemovalSet && data._duplicateRemovalSet.has(cleanPh)) return true;
    }
  }
  return false;
}

function processXmlWithMarkers(xmlString, data, options) {
  return xmlString.replace(/<w:p\b([^>]*)>([\s\S]*?)<\/w:p>/g, (match, paraAttrs, paraContent) => {
    const markerMatch = paraContent.match(/^<!--TNG_PH:([^:]*):([^:]*)-->/);
    if (!markerMatch) return match;
    const placeholders = markerMatch[1] ? markerMatch[1].split(',').filter(Boolean) : [];
    const subgroups = markerMatch[2] ? markerMatch[2].split(',').filter(Boolean) : [];
    const contentWithoutMarker = paraContent.replace(/^<!--TNG_PH:[^>]*-->/, '');
    const hasConditionalField = placeholders.some(ph => 
      ph === 'Cnhat_CG_Gthong' || ph === 'Tdoi_DV_Hchinh' || ph.match(/^(Cnhat_CG_Gthong|Tdoi_DV_Hchinh)\d*$/)
    );
    if (hasConditionalField) {
      const conditionalPlaceholders = placeholders.filter(ph => 
        ph === 'Cnhat_CG_Gthong' || ph === 'Tdoi_DV_Hchinh' || ph.match(/^(Cnhat_CG_Gthong|Tdoi_DV_Hchinh)\d*$/)
      );
      const allConditionalEmpty = conditionalPlaceholders.every(ph => {
        const value = data[ph];
        return !value || value.toString().trim() === '';
      });
      if (allConditionalEmpty) {return '';}
    }
    const hasSLPlaceholder = placeholders.some(ph => /^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLK|SLO)(\d*)$/.test(ph));
    if (hasSLPlaceholder) {
      const slPlaceholders = placeholders.filter(ph => /^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLK|SLO)(\d*)$/.test(ph));
      const allSLEmpty = slPlaceholders.every(ph => {
        const value = data[ph];
        return !value || value.toString().trim() === '' || value === '0';
      });
      if (allSLEmpty) {return '';}
    }
    
    if (subgroups.length > 0) {
      const shouldRemove = checkRemovalPolicy(new Set(subgroups), placeholders, options, data);
      if (shouldRemove) {return '';}
    }
    
    if (shouldRemoveDuplicateAddressLine(placeholders, data, options.phMapping)) {return '';}
    const textNodes = [];
    contentWithoutMarker.replace(/<w:t[^>]*>([^<]*)<\/w:t>/g, (_, text) => {textNodes.push(text); return _;});
    const fullText = textNodes.join('');
    let finalContent = contentWithoutMarker;
    if (/,\s*,/.test(fullText)) {
      const cleanedText = cleanCommaSegments(fullText);
      if (fullText !== cleanedText) {
        let isFirstTextNode = true;
        finalContent = contentWithoutMarker.replace(/<w:t([^>]*)>[^<]*<\/w:t>/g, (m, attrs) => {
          if (isFirstTextNode) {
            isFirstTextNode = false;
            return `<w:t${attrs}>${cleanedText}</w:t>`;
          }
          return '';
        });
      }
    }
    return `<w:p${paraAttrs ? ' ' + paraAttrs : ''}>${finalContent}</w:p>`;
  });
}

function processXmlWithTextboxMarkers(xmlString, data, options) {
  return xmlString.replace(/<!--TNG_TB:([^:]*):([^:]*)--><mc:AlternateContent\b([^>]*)>([\s\S]*?)<\/mc:AlternateContent>/g, 
    (match, placeholders, subgroups, attrs, content) => {
      const placeholderList = placeholders ? placeholders.split(',').filter(Boolean) : [];
      const subgroupList = subgroups ? subgroups.split(',').filter(Boolean) : [];
      if (subgroupList.length > 0) {
        const shouldRemove = checkRemovalPolicy(new Set(subgroupList), placeholderList, options, data);
        if (shouldRemove) return '';
      }
      if (shouldRemoveDuplicateAddressLine(placeholderList, data, options.phMapping)) {return '';}
      return `<mc:AlternateContent${attrs}>${content}</mc:AlternateContent>`;
    });
}

function processXmlWithTableMarkers(xmlString, data, options) {
  return xmlString.replace(/<w:tr\b([^>]*)>([\s\S]*?)<\/w:tr>/g, (match, trAttrs, trContent) => {
    const markerMatch = trContent.match(/^<!--TNG_TR:([^:]*):([^:]*)-->/);
    if (!markerMatch) return match;
    const placeholders = markerMatch[1] ? markerMatch[1].split(',').filter(Boolean) : [];
    const subgroups = markerMatch[2] ? markerMatch[2].split(',').filter(Boolean) : [];
    const hasSLPlaceholder = placeholders.some(ph => /^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLK|SLO)(\d*)$/.test(ph));
    if (hasSLPlaceholder) {
      const slPlaceholders = placeholders.filter(ph => /^(SLA|SLB|SLC|SLD|SLE|SLF|SLG|SLH|SLQ|SLK|SLO)(\d*)$/.test(ph));
      const allSLEmpty = slPlaceholders.every(ph => {
        const value = data[ph];
        return !value || value.toString().trim() === '' || value === '0';
      });
      if (allSLEmpty) {return '';}
    }
    if (subgroups.length > 0) {
      const shouldRemove = checkRemovalPolicy(new Set(subgroups), placeholders, options, data);
      if (shouldRemove) return '';
    }
    if (shouldRemoveDuplicateAddressLine(placeholders, data, options.phMapping)) {return '';}
    const contentWithoutMarker = trContent.replace(/^<!--TNG_TR:[^>]*-->/, '');
    return `<w:tr${trAttrs ? ' ' + trAttrs : ''}>${contentWithoutMarker}</w:tr>`;
  });
}

function markParagraphsWithPlaceholders(xmlString, templatePhs, options) {
  return markElementWithPlaceholders(xmlString, 'w:p', templatePhs, options, 'TNG_PH');
}

function markTextboxesWithPlaceholders(xmlString, templatePhs, options) {
  return markElementWithPlaceholders(xmlString, 'mc:AlternateContent', templatePhs, options, 'TNG_TB');
}

function markTablesWithPlaceholders(xmlString, templatePhs, options) {
  return markElementWithPlaceholders(xmlString, 'w:tr', templatePhs, options, 'TNG_TR');
}

async function generateDocx(templatePath, data, outputPath, options = {}) {
  try {
 content = fs.readFileSync(templatePath);
    const zip = new PizZip(content);
    const templatePhs = getPlaceholders(templatePath);
    let baseConfig = null;
    try {
      const baseConfigPath = path.join(__dirname, '..', 'renderer', 'config', 'baseConfig.json');
      baseConfig = JSON.parse(fs.readFileSync(baseConfigPath, 'utf8'));
    } catch (e) {}
    
    const enabledGroups = options.enabledGroups || new Set();
    const phMapping = options.phMapping || {};
    if (enabledGroups.size > 0) {
      const disabledPlaceholders = new Set();
      Object.keys(phMapping).forEach(ph => {
        const fieldInfo = phMapping[ph];
        if (fieldInfo && fieldInfo.group && !enabledGroups.has(fieldInfo.group)) {
          disabledPlaceholders.add(ph);
        }
      });
      
      disabledPlaceholders.forEach(ph => {
        if (data[ph] !== undefined) {delete data[ph];}
        const txtKey = `${ph}TXT`;
        if (data[txtKey] !== undefined) {delete data[txtKey];}
      });
    }
    
    const aliasMap = {};
    if (baseConfig) {
      templatePhs.forEach(ph => {
        const resolvedName = resolveAliasToFieldName(ph, baseConfig);
        if (resolvedName !== ph) {aliasMap[ph] = resolvedName;}
        if (ph.endsWith('TXT')) {
          const baseWithSuffix = ph.slice(0, -3); 
          const match = baseWithSuffix.match(/^([A-Za-z_]+?)(\d*)$/);
          if (match) {
            const baseName = match[1];
            const suffix = match[2] || '';
            const resolvedBase = resolveAliasToFieldName(baseName, baseConfig);
            if (resolvedBase !== baseName) {
              const txtAlias = resolvedBase + suffix + 'TXT';
              aliasMap[ph] = txtAlias;
            }
          }
        }
      });
    }
    
    const docXml = zip.files["word/document.xml"].asText();
    const optionsWithAlias = { ...options, aliasMap };
    let markedXml = markParagraphsWithPlaceholders(docXml, templatePhs, optionsWithAlias);
    markedXml = markTablesWithPlaceholders(markedXml, templatePhs, optionsWithAlias);
    markedXml = markTextboxesWithPlaceholders(markedXml, templatePhs, optionsWithAlias);
    const chiaLDExtract = extractChiaLDTableRowTemplates(markedXml);
    markedXml = chiaLDExtract.xml;
    const chiaLDRowTemplates = chiaLDExtract.templates;
    zip.file("word/document.xml", markedXml);
    
    let doc;
    try {
      const customParser = function(tag) {
        const cleanTag = tag.replace(/\*$/, '');
        return {
          get: function(scope) {
            return scope[cleanTag];
          }
        };
      };
      
      doc = new Docxtemplater(zip, {
        parser: customParser,
        paragraphLoop: true,
        linebreaks: true,
        nullGetter: () => "",
        delimiters: { start: "{{", end: "}}" },
        modules: []
      });
    } catch (error) {
      handleTemplateError(error, templatePath, 'biên dịch');
    }
    
    Object.keys(data).forEach(k => {
      const fieldInfo = options.phMapping ? options.phMapping[k] : null;
      const isHTSDCustomField = fieldInfo && fieldInfo.type === 'htsd_custom';
      if (isHTSDCustomField && typeof data[k] === 'object') return;
      const isMultiDateField = fieldInfo && fieldInfo.type === 'multi-date';
      if (isMultiDateField && typeof data[k] === 'string' && data[k].startsWith('[')) {
        try {
          const dates = JSON.parse(data[k]);
          if (Array.isArray(dates) && dates.length > 0) {
            data[k] = dates.join(', ');
          } else {
            data[k] = '';
          }
        } catch (e) {}
      }
      
      if (typeof data[k] === 'string') {
        const datetimeMatch = data[k].match(/^(\d{1,2}):(\d{1,2})\s*-\s*(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (datetimeMatch) {
          const [, hour, minute, day, month, year] = datetimeMatch;
          data[k] = `${hour} giờ ${minute} phút, ngày ${day} tháng ${month} năm ${year}`;
        }
      }
      
      if (data[k] === null || data[k] === undefined) {
        data[k] = "";
      } else if (typeof data[k] !== 'string' && !isHTSDCustomField) {
        data[k] = String(data[k]);
      }
    });
    
    const noiCapKeys = Object.keys(data).filter(k => k.match(/^Noi_cap(\d*)$/));
    noiCapKeys.forEach(noiCapKey => {
      const suffix = noiCapKey.replace('Noi_cap', '');
      const ccKey = `CC${suffix}`;
      const noiCapValue = data[noiCapKey];
      
      if (noiCapValue && typeof noiCapValue === 'string') {
        const noiCapLower = noiCapValue.toLowerCase().trim();
        if (noiCapLower.includes('cục cảnh sát') || noiCapLower.includes('cục cảnh sát qlhc về ttxh')) {
          data[ccKey] = 'CCCD số';
        } else if (noiCapLower.includes('bộ công an')) {
          data[ccKey] = 'Căn cước số';
        } else {
          data[ccKey] = 'CCCD số';
        }
      } else {
        data[ccKey] = 'CCCD số';
      }
    });
    
    computeCtdvTaxValues(data);
    processMeasurementPriceFields(data);
    const landTypeMap = getCachedLandTypesMap();
    
    const loaiDatKeys = Object.keys(data).filter(k => k.match(/^MDSD_dat(?:_([A-Z]))?(?:_[SD])?(\d*)$/));
    const suffixes = collectLoaiDatSuffixes(data);
    const landPricesData = getCachedLandPrices();
    
    applyLandPriceFormatting(data, landPricesData);
    processCMNDField(data, '');
    computeTDTich_LD(data);
    computeTDTich_LDC(data);
    computeTgiam_TLD(data);
    computeLD_VT(data);
    suffixes.forEach(suffix => {
      generateLandTypeFormatsForSuffix(data, suffix);
      processLoaiDatFields(data, suffix, landTypeMap);
      processTDCSPLField(data, suffix);
      processCMNDField(data, suffix);
    });
    
    const tongStSlFields = ['SLA', 'SLB', 'SLC', 'SLD', 'SLE', 'SLF', 'SLG'];
    const tongStKeys = Object.keys(data).filter(k => k.match(/^Tong_st\d*$/));
    tongStKeys.forEach(tongStKey => {
      const suffix = tongStKey.replace('Tong_st', '');
      let total = 0;
      let hasAnyValue = false;
      tongStSlFields.forEach(field => {
        const fieldKey = `${field}${suffix}`;
        if (data[fieldKey]) {
          const value = parseFloat(String(data[fieldKey]).replace(/,/g, '.')) || 0;
          if (value > 0) {
            total += value;
            hasAnyValue = true;
          }
        }
      });
      if (hasAnyValue) { data[tongStKey] = total.toString();}
    });
    
    const combinableFields = [
      { old: 'Noi_tt_c', new: 'Noi_tt_m', main: 'Noi_tt' },
      { old: 'Dchi_dat_c', new: 'Dchi_dat_m', main: 'Dchi_dat' }
    ];
    
    combinableFields.forEach(({ old, new: newField, main }) => {
      const suffixes = new Set(['']);
      Object.keys(data).forEach(key => {
        const matchOld = key.match(new RegExp(`^${old.replace('_', '_')}(\\d*)$`));
        const matchNew = key.match(new RegExp(`^${newField.replace('_', '_')}(\\d*)$`));
        if (matchOld && matchOld[1]) suffixes.add(matchOld[1]);
        if (matchNew && matchNew[1]) suffixes.add(matchNew[1]);
      });
      
      suffixes.forEach(suffix => {
        const oldKey = old + suffix;
        const newKey = newField + suffix;
        const mainKey = main + suffix;
        const oldValue = data[oldKey]?.trim?.() || '';
        const newValue = data[newKey]?.trim?.() || '';
        if (oldValue || newValue) {
          if (oldValue && newValue) {
            data[mainKey] = `${oldValue} (nay là ${newValue})`;
          } else if (oldValue) {
            data[mainKey] = oldValue;
          } else if (newValue) {
            data[mainKey] = newValue;
          }
        }
      });
    });
    
    Object.keys(phMapping).forEach(ph => {
      const fieldDef = phMapping[ph];
      if (fieldDef.type === 'land_type' && data[ph]) {processLandTypeToText(data, ph, landTypeMap);}
    });

    const fullData = {};
    templatePhs.forEach(ph => {
      if (aliasMap[ph]) {
        const realFieldName = aliasMap[ph];
        const value = data[realFieldName];
        const fieldInfo = phMapping[ph] || phMapping[realFieldName];
        const isHTSDCustomField = fieldInfo && fieldInfo.type === 'htsd_custom';
        if (value !== undefined && typeof value === 'object' && value !== null && isHTSDCustomField) {
          fullData[ph] = { ...value };
        } else {
          fullData[ph] = value !== undefined ? value : '';
        }
      } else {
        const value = data[ph];
        const fieldInfo = phMapping[ph];
        const isHTSDCustomField = fieldInfo && fieldInfo.type === 'htsd_custom';
        if (value !== undefined && typeof value === 'object' && value !== null && isHTSDCustomField) {
          fullData[ph] = { ...value };
        } else {
          fullData[ph] = value !== undefined ? value : '';
        }
      }
      if (ph.endsWith('TXT')) {
        const baseField = ph.slice(0, -3);
        const realBaseField = aliasMap[baseField] || baseField;
        if (!fullData[realBaseField] && data[realBaseField]) {
          fullData[realBaseField] = data[realBaseField];
        }
      }
      // Xử lý placeholder với đuôi _NAME (lấy danh sách subUnit)
      if (ph.endsWith('_NAME')) {
        const baseField = ph.slice(0, -5);
        const realBaseField = aliasMap[baseField] || baseField;
        if (!fullData[realBaseField] && data[realBaseField]) {
          fullData[realBaseField] = data[realBaseField];
        }
      }
    });

    templatePhs.forEach(ph => {
      const nameTMatch = ph.match(/^NameT(\d+)$/);
      const tenTMatch = ph.match(/^TenT(\d+)$/);
      const tenXaMatch = ph.match(/^Ten_xa(\d*)$/);
      const tenXaUpperMatch = ph.match(/^TEN_XA(\d*)$/);
      if (nameTMatch) {
        const baseValue = data[`Name${nameTMatch[1]}`] || fullData[`Name${nameTMatch[1]}`] || '';
        if (baseValue && baseValue.trim()) {
          fullData[ph] = toTitleCase(baseValue);
        } else {
          delete fullData[ph];
        }
      } else if (tenTMatch) {
        const baseValue = data[`Name${tenTMatch[1]}`] || fullData[`Name${tenTMatch[1]}`] || '';
        if (baseValue && baseValue.trim()) {
          fullData[ph] = toTitleCase(baseValue);
        } else {
          delete fullData[ph];
        }
      } else if (tenXaMatch) {
        const suffix = tenXaMatch[1] || '';
        const baseValue = data[`Ten_xa${suffix}`] || fullData[`Ten_xa${suffix}`] || '';
        if (baseValue && baseValue.trim()) {
          fullData[ph] = toTitleCase(baseValue.trim());
        } else {
          delete fullData[ph];
        }
      } else if (tenXaUpperMatch) {
        const suffix = tenXaUpperMatch[1] || '';
        const baseValue = data[`Ten_xa${suffix}`] || fullData[`Ten_xa${suffix}`] || '';
        if (baseValue && baseValue.trim()) {
          fullData[ph] = baseValue.trim().toUpperCase();
        } else {
          delete fullData[ph];
        }
      }
    });
    
    processHTSDFields(data, options.phMapping);
    processMeasurementPriceFields(data);
    processSLFields(data);
    processCurrencyFields(data, options.phMapping);
    sanitizeDataStrings(data);
    processMSTFields(data);
    processDiaChiNgayFields(data, phMapping);
    processChiaLDFields(data);
    processDateVnLegalExport(data, phMapping);
    processPriceLandFields(data, options.phMapping);
    computeTDTich_LD(data);
    computeTDTich_LDC(data);
    computeTgiam_TLD(data);
    processLandTypeSizeFields(data, options.phMapping);
    processAreaFields(data, options.phMapping, aliasMap);
    processDuplicateAddresses(data, options.phMapping);
    Object.keys(data).forEach(key => {if (!fullData[key]) {fullData[key] = data[key];}});
    processDiaChiNgayFields(fullData, phMapping);
    processChiaLDFields(fullData);
    processDateVnLegalExport(fullData, phMapping);
    processHTSDFields(fullData, options.phMapping);
    processMeasurementPriceFields(fullData);
    computeCtdvTaxValues(fullData);
    processSLFields(fullData);
    processCurrencyFields(fullData, options.phMapping);
    sanitizeDataStrings(fullData);
    processMSTFields(fullData);
    processPriceLandFields(fullData, options.phMapping);
    computeTDTich_LD(fullData);
    computeTDTich_LDC(fullData);
    computeTgiam_TLD(fullData);
    processLandTypeSizeFields(fullData, options.phMapping);
    processAreaFields(fullData, options.phMapping, aliasMap);
    processDuplicateAddresses(fullData, options.phMapping);
    const processedData = applyDotPlaceholder(fullData, options.phMapping || {}, options.visibleSubgroups);
    Object.keys(processedData).forEach(key => {
      const fieldInfo = options.phMapping ? options.phMapping[key] : null;
      const isHTSDCustomField = fieldInfo && fieldInfo.type === 'htsd_custom';
      if (isHTSDCustomField && typeof processedData[key] === 'object' && processedData[key] !== null) {
        const value = processedData[key].value;
        const printMode = processedData[key].printMode;
        processedData[key] = processHTSDValue(value, printMode);
      }
    });
    
    const filteredData = { ...processedData };
    if (baseConfig && baseConfig.fieldSchemas) {
      Object.keys(baseConfig.fieldSchemas).forEach(schemaName => {
        const schema = baseConfig.fieldSchemas[schemaName];
        if (schema.fields) {
          schema.fields.forEach(field => {
            if (field.exportWord === false) {
              const baseName = field.name;
              Object.keys(filteredData).forEach(key => {
                if (key === baseName || key.match(new RegExp(`^${baseName}\\d+$`))) {
                  delete filteredData[key];
                }
              });
            }
          });
        }
      });
    }
    
    try {
      doc.render(filteredData);
    } catch (error) {
      handleTemplateError(error, templatePath, 'render');
    }
    
    try {
      const renderedZip = doc.getZip();
      Object.keys(renderedZip.files).forEach(filename => {
        if (filename.endsWith('.xml') && !renderedZip.files[filename].dir) {
          let xml = renderedZip.files[filename].asText();
          xml = replaceM2InXml(xml);
          if (filename === 'word/document.xml') {
            xml = processChiaLDTableRowsInXml(xml, processedData.__chiaLDTableEntries, chiaLDRowTemplates);
            xml = processXmlWithTableMarkers(xml, processedData, optionsWithAlias);
            xml = processXmlWithTextboxMarkers(xml, processedData, optionsWithAlias);
            xml = processXmlWithMarkers(xml, processedData, optionsWithAlias);
          } else {
            xml = cleanDoubleCommasInXml(xml);
          }
          renderedZip.file(filename, xml);
        }
      });
    } catch (e) {}
    const buffer = doc.getZip().generate({type: "nodebuffer", compression: "DEFLATE"});
    fs.writeFileSync(outputPath, buffer);
    return outputPath;
  } catch (error) {
    throw error;
  }
}

function applyDotPlaceholder(data, phMapping, visibleSubgroups) {
  const processedData = { ...data };
  Object.keys(phMapping).forEach(ph => {
    const fieldDef = phMapping[ph];
    if (!fieldDef.dotPlaceholder) return;
    if (fieldDef.subgroup && visibleSubgroups && !visibleSubgroups.has(fieldDef.subgroup)) return;
    const value = processedData[ph];
    const isEmpty = !value || (typeof value === 'string' && value.trim() === '');
    if (isEmpty) {processedData[ph] = fieldDef.dotPlaceholder;}
  });
  return processedData;
}

function generateLandTypeFormatsForSuffix(data, suffix) {
  let loaiDatKey, loaiDatSKey, loaiDatDKey;
  if (suffix.startsWith('_')) {
    const match = suffix.match(/^_([A-Z])(\d*)$/);
    if (match) {
      const letter = match[1];
      const number = match[2];
      loaiDatKey = `MDSD_dat_${letter}${number}`;
      loaiDatSKey = `MDSD_dat_${letter}_S${number}`;
      loaiDatDKey = `MDSD_dat_${letter}_D${number}`;
    } else {
      loaiDatKey = `MDSD_dat${suffix}`;
      loaiDatSKey = `MDSD_dat${suffix}_S`;
      loaiDatDKey = `MDSD_dat${suffix}_D`;
    }
  } else {
    loaiDatKey = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
    loaiDatSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
    loaiDatDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
  }
  
  const hasLoaiDat = data.hasOwnProperty(loaiDatKey);
  const hasLoaiDatS = data.hasOwnProperty(loaiDatSKey);
  const hasLoaiDatD = data.hasOwnProperty(loaiDatDKey);
  if (!hasLoaiDat && !hasLoaiDatS && !hasLoaiDatD) {return;}
  const loaiDat = data[loaiDatKey];
  const loaiDatS = data[loaiDatSKey];
  const loaiDatD = data[loaiDatDKey];
  const hasDetailInD = loaiDatD && loaiDatD.includes('|') && loaiDatD.split(';').some(e => {
    const parts = e.split('|');
    return (parts[1] && parts[1].trim()) || (parts[2] && parts[2].trim());
  });
  
  const hasDetailInS = loaiDatS && loaiDatS.match(/\d+(?:\.\d+)?/);
  let sourceValue = null;
  let sourceType = null;
  if (hasDetailInD) {
    sourceValue = loaiDatD;
    sourceType = 'D';
  } else if (hasDetailInS) {
    sourceValue = loaiDatS;
    sourceType = 'S';
  } else if (loaiDatD && loaiDatD.trim()) {
    sourceValue = loaiDatD;
    sourceType = 'D';
  } else if (loaiDatS && loaiDatS.trim()) {
    sourceValue = loaiDatS;
    sourceType = 'S';
  } else if (loaiDat && loaiDat.trim()) {
    sourceValue = loaiDat;
    sourceType = 'basic';
  }

  if (!sourceValue) return;
  if (!loaiDat || !loaiDat.trim()) {
    if (sourceType === 'D') {
      data[loaiDatKey] = convertLoaiDatDtoBasic(sourceValue);
    } else if (sourceType === 'S') {
      data[loaiDatKey] = convertLoaiDatStoBasic(sourceValue);
    }
  }
  
  const shouldSyncSFromD = sourceType === 'D' && hasDetailInD;
  if (shouldSyncSFromD || !loaiDatS || !loaiDatS.trim()) {
    if (sourceType === 'D') {
      data[loaiDatSKey] = convertLoaiDatDtoS(sourceValue);
    } else if (sourceType === 'basic') {
      data[loaiDatSKey] = convertLoaiDatBasicToS(sourceValue);
    }
  }
  
  if (!loaiDatD || !loaiDatD.trim()) {
    if (sourceType === 'S') {
      data[loaiDatDKey] = convertLoaiDatStoD(sourceValue);
    } else if (sourceType === 'basic') {
      data[loaiDatDKey] = convertLoaiDatBasicToD(sourceValue);
    }
  }
}

function convertLoaiDatDtoS(loaiDatD) {
  const entries = loaiDatD.split(';').map(e => e.trim()).filter(Boolean);
  return entries.map(entry => {
    const parts = entry.split('|');
    const code = parts[0] ? parts[0].trim() : '';
    const area = parts[2] ? parts[2].trim() : '';
    return area ? `${code}|${area}` : code;
  }).filter(Boolean).join(';');
}

function convertLoaiDatDtoBasic(loaiDatD) {
  const entries = loaiDatD.split(';').map(e => e.trim()).filter(Boolean);
  const codes = entries.map(entry => {
    const parts = entry.split('|');
    return parts[0] ? parts[0].trim() : '';
  }).filter(Boolean);
  return codes.join('+');
}

function convertLoaiDatStoD(loaiDatS) {
  const entries = loaiDatS.split(';').map(e => e.trim()).filter(Boolean);
  return entries.map(entry => {
    const pipeMatch = entry.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)/i);
    if (pipeMatch) {return `${pipeMatch[1]}||${pipeMatch[2]}`;}
    const codeMatch = entry.match(/^([A-Z]+)$/i);
    if (codeMatch) {return `${codeMatch[1]}||`;}
    return `${entry}||`;
  }).join(';');
}

function convertLoaiDatStoBasic(loaiDatS) {
  const entries = loaiDatS.split(';').map(e => e.trim()).filter(Boolean);
  const codes = entries.map(entry => {
    const pipeMatch = entry.match(/^([A-Z]+)\|/i);
    if (pipeMatch) return pipeMatch[1];
    const codeMatch = entry.match(/^([A-Z]+)$/i);
    return codeMatch ? codeMatch[1] : '';
  }).filter(Boolean);
  return codes.join('+');
}

function convertLoaiDatBasicToD(loaiDat) {
  const codes = loaiDat.split('+').map(c => c.trim()).filter(Boolean);
  return codes.map(code => `${code}||`).join(';');
}

function convertLoaiDatBasicToS(loaiDat) {
  const codes = loaiDat.split('+').map(c => c.trim()).filter(Boolean);
  return codes.join(';');
}

function processLoaiDatFields(data, suffix, landTypeMap) {
  let loaiDatKey, loaiDatSKey, loaiDatDKey;
  if (suffix.startsWith('_')) {
    const match = suffix.match(/^_([A-Z])(\d*)$/);
    if (match) {
      const letter = match[1];
      const number = match[2];
      loaiDatKey = `MDSD_dat_${letter}${number}`;
      loaiDatSKey = `MDSD_dat_${letter}_S${number}`;
      loaiDatDKey = `MDSD_dat_${letter}_D${number}`;
    } else {
      loaiDatKey = `MDSD_dat${suffix}`;
      loaiDatSKey = `MDSD_dat${suffix}_S`;
      loaiDatDKey = `MDSD_dat${suffix}_D`;
    }
  } else {
    loaiDatKey = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
    loaiDatSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
    loaiDatDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
  }

  if (data[loaiDatSKey] && data[loaiDatSKey].trim()) {
    try {
      const pairs = data[loaiDatSKey].split(';').map(p => p.trim()).filter(Boolean);
      const parsed = pairs.map(pair => {
        const pipeMatch = pair.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)$/i);
        if (pipeMatch) {
          const code = pipeMatch[1].toUpperCase();
          const area = pipeMatch[2];
          return { code, formatted: `${area}m² ${code}` };
        }
        const codeOnlyMatch = pair.match(/^([A-Z]+)\|$/i);
        if (codeOnlyMatch) return { code: codeOnlyMatch[1], formatted: codeOnlyMatch[1] };
        const codeMatch = pair.match(/^([A-Z]+)$/i);
        if (codeMatch) return { code: codeMatch[1], formatted: pair };
        return { code: '', formatted: pair };
      }).filter(p => p.code);
      parsed.sort((a, b) => {
        const indexA = LAND_TYPE_ORDER.indexOf(a.code);
        const indexB = LAND_TYPE_ORDER.indexOf(b.code);
        if (indexA !== -1 && indexB !== -1) return indexA - indexB;
        if (indexA !== -1) return -1;
        if (indexB !== -1) return 1;
        return a.code.localeCompare(b.code);
      });
      data[loaiDatSKey] = parsed.map(p => p.formatted).join('; ');
    } catch (e) {}
  }
  
  if (data[loaiDatDKey] && typeof data[loaiDatDKey] === 'string' && data[loaiDatDKey].trim()) {
    try {
      const entries = data[loaiDatDKey].split(';').map(e => e.trim()).filter(Boolean);
      if (entries.length > 0) {
        const parsed = entries.map(entry => {
          const parts = entry.split('|');
          const code = parts[0] ? parts[0].trim().toUpperCase() : '';
          const location = parts[1] ? parts[1].trim() : '';
          const area = parts[2] ? parts[2].trim() : '';
          if (!code) return null;
          const locationPart = location ? `       Vị trí: ${location}` : '';
          const areaPart = area ? `                     Diện tích: ${area}m²` : '';
          return { code, text: `\t+ Loại đất: ${code}:${locationPart}${areaPart}.` };
        }).filter(Boolean);
        parsed.sort((a, b) => {
          const indexA = LAND_TYPE_ORDER.indexOf(a.code);
          const indexB = LAND_TYPE_ORDER.indexOf(b.code);
          if (indexA !== -1 && indexB !== -1) return indexA - indexB;
          if (indexA !== -1) return -1;
          if (indexB !== -1) return 1;
          return a.code.localeCompare(b.code);
        });
        data[loaiDatDKey] = parsed.map(p => p.text).join('\n');
      } else {
        data[loaiDatDKey] = '';
      }
    } catch (e) {
      data[loaiDatDKey] = '';
    }
  } else if (data[loaiDatDKey] !== undefined) {
    data[loaiDatDKey] = '';
  }
}

function processTDCSPLField(data, suffix) {
  const tdcsplKey = suffix ? `TDCSPL${suffix}` : 'TDCSPL';
  if (data[tdcsplKey] && data[tdcsplKey].trim()) {
    data[tdcsplKey] = `Thay đổi cơ sở pháp lý ngày ${data[tdcsplKey].trim()}`;
  }
}

function processCMNDField(data, suffix) {
  const cmndKey = suffix ? `CMND${suffix}` : 'CMND';
  if (data[cmndKey]) {
    data[cmndKey] = `CMND số: ${data[cmndKey]}`;
  }
}

function processLandTypeToText(data, fieldKey, landTypeMap) {
  const txtKey = `${fieldKey}TXT`;
  if (data[fieldKey] && data[fieldKey].trim()) {
    try {
      const expandedNames = data[fieldKey]
        .split('+')
        .map(s => s.trim())
        .filter(Boolean)
        .map(code => {
          const upperCode = code.toUpperCase();
          return landTypeMap[upperCode] || code;
        })
        .join(' và ');
      data[txtKey] = expandedNames;
    } catch (e) {
      data[txtKey] = data[fieldKey];
    }
  }
}

function cleanDoubleCommasInXml(xml) {
  return xml.replace(/<w:p\b([^>]*)>([\s\S]*?)<\/w:p>/g, (match, paraAttrs, paraContent) => {
    const textNodes = [];
    paraContent.replace(/<w:t[^>]*>([^<]*)<\/w:t>/g, (_, text) => {
      textNodes.push(text);
      return _;
    });
    const fullText = textNodes.join('');
    if (!/,\s*,\s*(,\s*)+/.test(fullText) && !fullText.includes(', ,')) {return match;}
    let paraModified = false;
    const cleanedPara = paraContent.replace(/<w:t([^>]*)>([^<>&]*)<\/w:t>/g, (textMatch, attrs, textContent) => {
      if (!textContent || textContent.trim().length === 0) return textMatch;
      if (/,\s*,\s*/.test(textContent)) {
        paraModified = true;
        return `<w:t${attrs}>${textContent.replace(/(,\s*){2,}/g, '')}</w:t>`;
      }
      return textMatch;
    });
    return paraModified ? `<w:p${paraAttrs}>${cleanedPara}</w:p>` : match;
  });
}

function clearExportCache() {
  cachedFieldTypeMapForExport = null;
  cachedFieldTypeMapMtimeMs = 0;
  cachedLandTypesMap = null;
  cachedLandTypesMtimeMs = 0;
  cachedMeasurementPrices = null;
  cachedMeasurementPricesMtimeMs = 0;
  cachedLandPrices = null;
  cachedLandPricesMtimeMs = 0;
}

module.exports = { generateDocx, applyDotPlaceholder, processFormDataForExport, clearExportCache };

function processFormDataForExport(data, phMapping = {}) {
  const processedData = { ...data };
  Object.keys(processedData).forEach(key => {
    const gtMatch = key.match(/^GT(\d*)$/);
    if (gtMatch) {
      const suffix = gtMatch[1] || '';
      const gtValue = processedData[key];
      if (gtValue) {
        const sexKey = suffix ? `Sex${suffix}` : 'Sex';
        const gtLowerKey = suffix ? `gt${suffix}` : 'gt';
        if (gtValue === 'Ông' || gtValue === 'ông') {
          processedData[sexKey] = 'Nam';
          processedData[gtLowerKey] = 'ông';
        } else if (gtValue === 'Bà' || gtValue === 'bà') {
          processedData[sexKey] = 'Nữ';
          processedData[gtLowerKey] = 'bà';
        }
      }
    }

    const nameMatch = key.match(/^Name(\d+)$/);
    if (nameMatch) {
      const number = nameMatch[1];
      const nameValue = processedData[key];
      if (nameValue && nameValue.trim()) {
        const nameTKey = `NameT${number}`;
        processedData[nameTKey] = toTitleCase(nameValue.trim());
      }
    }
  });
  
  const landTypeMap = getCachedLandTypesMap();
  const landPricesData = getCachedLandPrices();
  
  delete processedData.Ngay_Full;
  Object.keys(processedData).forEach(key => {
    if (key.match(/^Ngay_Full\d+$/)) delete processedData[key];
  });
  
  const noiCapKeys = Object.keys(processedData).filter(k => k.match(/^Noi_cap(\d*)$/));
  noiCapKeys.forEach(noiCapKey => {
    const suffix = noiCapKey.replace('Noi_cap', '');
    const ccKey = `CC${suffix}`;
    const noiCapValue = processedData[noiCapKey];
    if (noiCapValue && typeof noiCapValue === 'string') {
      const noiCapLower = noiCapValue.toLowerCase().trim();
      if (noiCapLower.includes('cục cảnh sát') || noiCapLower.includes('cục cảnh sát qlhc về ttxh')) {
        processedData[ccKey] = 'CCCD số';
      } else if (noiCapLower.includes('bộ công an')) {
        processedData[ccKey] = 'Căn cước số';
      } else {
        processedData[ccKey] = 'CCCD số';
      }
    } else {
      processedData[ccKey] = 'CCCD số';
    }
  });
  
  computeCtdvTaxValues(processedData);
  processMeasurementPriceFields(processedData);
  computeTDTich_LD(processedData);
  computeTgiam_TLD(processedData);
  computeLD_VT(processedData);
  applyLandPriceFormatting(processedData, landPricesData);
  const loaiDatKeys = Object.keys(processedData).filter(k => k.match(/^MDSD_dat(?:_([A-Z]))?(?:_[SD])?(\d*)$/));
  const suffixes = collectLoaiDatSuffixes(processedData);
  suffixes.forEach(suffix => {
    generateLandTypeFormatsForSuffix(processedData, suffix);
    processLoaiDatFieldsForExcel(processedData, suffix, landTypeMap);
  });
  processDateVnLegalExport(processedData, getFieldTypeMapFromBaseConfig());
  return processedData;
}

function processLoaiDatFieldsForExcel(data, suffix, landTypeMap) {
  let loaiDatKey, loaiDatSKey, loaiDatDKey;
  if (suffix.startsWith('_')) {
    const match = suffix.match(/^_([A-Z])(\d*)$/);
    if (match) {
      const letter = match[1];
      const number = match[2];
      loaiDatKey = `MDSD_dat_${letter}${number}`;
      loaiDatSKey = `MDSD_dat_${letter}_S${number}`;
      loaiDatDKey = `MDSD_dat_${letter}_D${number}`;
    } else {
      loaiDatKey = `MDSD_dat${suffix}`;
      loaiDatSKey = `MDSD_dat${suffix}_S`;
      loaiDatDKey = `MDSD_dat${suffix}_D`;
    }
  } else {
    loaiDatKey = suffix ? `MDSD_dat${suffix}` : 'MDSD_dat';
    loaiDatSKey = suffix ? `MDSD_dat_S${suffix}` : 'MDSD_dat_S';
    loaiDatDKey = suffix ? `MDSD_dat_D${suffix}` : 'MDSD_dat_D';
  }
  
  if (data[loaiDatSKey] && data[loaiDatSKey].trim()) {
    try {
      const pairs = data[loaiDatSKey].split(';').map(p => p.trim()).filter(Boolean);
      const formattedPairs = pairs.map(pair => {
        const pipeMatch = pair.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)$/i);
        if (pipeMatch) {
          const code = pipeMatch[1].toUpperCase();
          const area = pipeMatch[2];
          const landTypeName = landTypeMap[code] || code;
          return `${area}m²: ${landTypeName}`;
        }
        return pair;
      });
      data[loaiDatSKey] = formattedPairs.join('; ');
    } catch (e) {}
  }
  
  if (data[loaiDatDKey] && typeof data[loaiDatDKey] === 'string' && data[loaiDatDKey].trim()) {
    try {
      const entries = data[loaiDatDKey].split(';').map(e => e.trim()).filter(Boolean);
      if (entries.length > 0) {
        const formattedEntries = entries.map((entry, index) => {
          const parts = entry.split('|');
          if (parts.length >= 1) {
            const code = parts[0] ? parts[0].trim() : '';
            const location = parts[1] ? parts[1].trim() : '';
            const area = parts[2] ? parts[2].trim() : '';
            if (!code) return '';
            const locationPart = location ? ` Vị trí: ${location}` : '';
            const areaPart = area ? ` Diện tích: ${area}m²` : '';
            return `Loại đất ${index + 1}: ${code}:${locationPart}${areaPart}`;
          }
          return '';
        }).filter(Boolean);
        data[loaiDatDKey] = formattedEntries.join('; ');
      } else {
        data[loaiDatDKey] = '';
      }
    } catch (e) {
      data[loaiDatDKey] = '';
    }
  } else if (data[loaiDatDKey] !== undefined) {
    data[loaiDatDKey] = '';
  }
}