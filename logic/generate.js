 const fs = require("fs");
  const PizZip = require("pizzip");
  const Docxtemplater = require("docxtemplater");
  const expressionParser = require("docxtemplater/expressions.js");
  const { getPlaceholders } = require("./placeholder");
  const path = require("path");
  const sax = require("sax");
  const { escapeXml, toTitleCase, replaceM2InXml, checkRemovalPolicy, cleanCommaSegments } = require("./xmlUtils");

  function processXmlWithMarkers(xmlString, data, options) {
    return xmlString.replace(/<w:p\b([^>]*)>([\s\S]*?)<\/w:p>/g, (match, paraAttrs, paraContent) => {
      const markerMatch = paraContent.match(/^<!--TNG_PH:([^:]*):([^:]*)-->/);
      if (!markerMatch) {
        return match;
      } 
      
      const placeholders = markerMatch[1] ? markerMatch[1].split(',').filter(Boolean) : [];
      const subgroups = markerMatch[2] ? markerMatch[2].split(',').filter(Boolean) : [];
      const contentWithoutMarker = paraContent.replace(/^<!--TNG_PH:[^>]*-->/, '');
      if (subgroups.length > 0) {
        const subgroupsSet = new Set(subgroups);
        const shouldRemove = checkRemovalPolicy(subgroupsSet, placeholders, options, data);
        if (shouldRemove) {
          return '';
        }
      }
      
      const textNodes = [];
      contentWithoutMarker.replace(/<w:t[^>]*>([^<]*)<\/w:t>/g, (textMatch, text) => {
        textNodes.push(text);
        return textMatch;
      });
      const fullText = textNodes.join('');
      let finalContent = contentWithoutMarker;
      const hasDoubleComma = /,\s*,/.test(fullText);
      if (hasDoubleComma) {
        const cleanedText = cleanCommaSegments(fullText);   
        if (fullText !== cleanedText) {
          let isFirstTextNode = true;
          finalContent = contentWithoutMarker.replace(/<w:t([^>]*)>[^<]*<\/w:t>/g, (match, attrs) => {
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

  function applyDotPlaceholder(data, phMapping, visibleSubgroups) {
    const processedData = { ...data };
    Object.keys(phMapping).forEach(ph => {
      const fieldDef = phMapping[ph];
      if (!fieldDef.dotPlaceholder) {
        return;
      }
      
      if (fieldDef.subgroup && visibleSubgroups && !visibleSubgroups.has(fieldDef.subgroup)) {
        return;
      }
      
      const value = processedData[ph];
      const isEmpty = !value || (typeof value === 'string' && value.trim() === '');
      if (isEmpty) {
        processedData[ph] = fieldDef.dotPlaceholder;
      }
    });
    
    return processedData;
  }

  function markParagraphsWithPlaceholders(xmlString, templatePhs, options) {
    return xmlString.replace(/<w:p\b([^>]*)>([\s\S]*?)<\/w:p>/g, (match, paraAttrs, paraContent) => {
      let cleanText = paraContent.replace(/<[^>]*>/g, "");
      const placeholdersInPara = templatePhs.filter(ph => {
        const phPattern = ph.split('').join('\\s*');
        const regex = new RegExp(`\\{\\{\\s*${phPattern}\\s*\\}\\}`, 'i');
        return regex.test(cleanText);
      });
      if (placeholdersInPara.length === 0) {
        return match;
      }
      const subgroupsInPara = [];
      if (options && options.phMapping) {
        placeholdersInPara.forEach(ph => {
          const phDef = options.phMapping[ph];
          if (phDef && phDef.subgroup) {
            subgroupsInPara.push(phDef.subgroup);
          }
        });
      }
      const marker = `<!--TNG_PH:${placeholdersInPara.join(',')}:${subgroupsInPara.join(',')}-->`;
      return `<w:p${paraAttrs ? ' ' + paraAttrs : ''}>${marker}${paraContent}</w:p>`;
    });
  }

  function markTextboxesWithPlaceholders(xmlString, templatePhs, options) {
    return xmlString.replace(/<mc:AlternateContent\b([^>]*)>([\s\S]*?)<\/mc:AlternateContent>/g, (match, attrs, content) => {
      let cleanText = content.replace(/<[^>]*>/g, "");
      const placeholdersInTextbox = templatePhs.filter(ph => {
        const phPattern = ph.split('').join('\\s*');
        const regex = new RegExp(`\\{\\{\\s*${phPattern}\\s*\\}\\}`, 'i');
        return regex.test(cleanText);
      });
      if (placeholdersInTextbox.length === 0) {
        return match;
      }
      const subgroupsInTextbox = [];
      if (options && options.phMapping) {
        placeholdersInTextbox.forEach(ph => {
          const phDef = options.phMapping[ph];
          if (phDef && phDef.subgroup) {
            subgroupsInTextbox.push(phDef.subgroup);
          }
        });
      }
      const marker = `<!--TNG_TB:${placeholdersInTextbox.join(',')}:${subgroupsInTextbox.join(',')}-->`;
      return `${marker}<mc:AlternateContent${attrs}>${content}</mc:AlternateContent>`;
    });
  }

  function processXmlWithTextboxMarkers(xmlString, data, options) {
    return xmlString.replace(/<!--TNG_TB:([^:]*):([^:]*)--><mc:AlternateContent\b([^>]*)>([\s\S]*?)<\/mc:AlternateContent>/g, 
      (match, placeholders, subgroups, attrs, content) => {
        const placeholderList = placeholders ? placeholders.split(',').filter(Boolean) : [];
        const subgroupList = subgroups ? subgroups.split(',').filter(Boolean) : [];
        
        if (subgroupList.length > 0) {
          const subgroupsSet = new Set(subgroupList);
          const shouldRemove = checkRemovalPolicy(subgroupsSet, placeholderList, options, data);
          if (shouldRemove) {
            return '';
          }
        }
        
        return `<mc:AlternateContent${attrs}>${content}</mc:AlternateContent>`;
      });
  }

  function markTablesWithPlaceholders(xmlString, templatePhs, options) {
    return xmlString.replace(/<w:tr\b([^>]*)>([\s\S]*?)<\/w:tr>/g, (match, trAttrs, trContent) => {
      let cleanText = trContent.replace(/<[^>]*>/g, "");
      const placeholdersInRow = templatePhs.filter(ph => {
        const phPattern = ph.split('').join('\\s*');
        const regex = new RegExp(`\\{\\{\\s*${phPattern}\\s*\\}\\}`, 'i');
        return regex.test(cleanText);
      });
      if (placeholdersInRow.length === 0) {
        return match;
      }
      const subgroupsInRow = [];
      if (options && options.phMapping) {
        placeholdersInRow.forEach(ph => {
          const phDef = options.phMapping[ph];
          if (phDef && phDef.subgroup) {
            subgroupsInRow.push(phDef.subgroup);
          }
        });
      }
      const marker = `<!--TNG_TR:${placeholdersInRow.join(',')}:${subgroupsInRow.join(',')}-->`;
      return `<w:tr${trAttrs ? ' ' + trAttrs : ''}>${marker}${trContent}</w:tr>`;
    });
  }

  function processXmlWithTableMarkers(xmlString, data, options) {
    return xmlString.replace(/<w:tr\b([^>]*)>([\s\S]*?)<\/w:tr>/g, (match, trAttrs, trContent) => {
      const markerMatch = trContent.match(/^<!--TNG_TR:([^:]*):([^:]*)-->/);
      if (!markerMatch) {
        return match;
      }
      const placeholders = markerMatch[1] ? markerMatch[1].split(',').filter(Boolean) : [];
      const subgroups = markerMatch[2] ? markerMatch[2].split(',').filter(Boolean) : [];
      if (subgroups.length > 0) {
        const subgroupsSet = new Set(subgroups);
        const shouldRemove = checkRemovalPolicy(subgroupsSet, placeholders, options, data);
        if (shouldRemove) {
          return ''; 
        }
      }
      const contentWithoutMarker = trContent.replace(/^<!--TNG_TR:[^>]*-->/, '');
      return `<w:tr${trAttrs ? ' ' + trAttrs : ''}>${contentWithoutMarker}</w:tr>`;
    });
  }

  async function generateDocx(templatePath, data, outputPath, options = {}) {
    try {
      const stats = fs.statSync(templatePath);
      const fileSizeInMB = stats.size / (1024 * 1024);
      const useStreaming = true;
      const content = fs.readFileSync(templatePath);
      const zip = new PizZip(content);
      const templatePhs = getPlaceholders(templatePath);
      const docXml = zip.files["word/document.xml"].asText();
      let markedXml = markParagraphsWithPlaceholders(docXml, templatePhs, options);
      markedXml = markTablesWithPlaceholders(markedXml, templatePhs, options);
      markedXml = markTextboxesWithPlaceholders(markedXml, templatePhs, options);
      zip.file("word/document.xml", markedXml);
      let doc;
      try {
        doc = new Docxtemplater(zip, {
          parser: expressionParser,
          paragraphLoop: true,
          linebreaks: true,
          nullGetter: () => "", 
          delimiters: { start: "{{", end: "}}" },
          modules: []
        });
      } catch (error) {
        const isUnclosedTagError = error.message && (
          error.message.includes('Unclosed tag') || 
          error.message.includes('Multi error')
        );
        if (isUnclosedTagError && error.properties && Array.isArray(error.properties.errors)) {
          const hasUnclosedTags = error.properties.errors.some(e => 
            (e.message && e.message.includes('Unclosed tag')) ||
            (e.explanation && e.explanation.includes('Unclosed tag'))
          );
          if (hasUnclosedTags) {
            const msg = `❌ Lỗi cú pháp placeholder trong file ${path.basename(templatePath)}:\n\n` +
              `📝 Hướng dẫn khắc phục:\n` +
              `1. Kiểm tra xem placeholder đã dùng font Times New Roman chưa\n` +
              `2. Kiểm tra cấu trúc {{Placeholder}} - phải có đúng 2 ngoặc nhọn mở và đóng\n` +
              `3. Nếu vẫn lỗi: Xóa placeholder đó đi và gõ lại từ đầu\n` +
              `4. Đảm bảo không có ký tự đặc biệt hoặc khoảng trắng thừa trong {{Placeholder}}`;
            throw new Error(msg);
          }
        }
        let msg = `❌ Lỗi biên dịch template ${path.basename(templatePath)}: ${error.message}`;
        if (error.properties && Array.isArray(error.properties.errors)) {
          const details = error.properties.errors.map((e, idx) => {
            const expl = e.explanation || e.message || JSON.stringify(e);
            const context = e.context ? JSON.stringify(e.context, null, 2) : '';
            return `${idx + 1}. ${expl}${context ? '\n   Chi tiết: ' + context : ''}`;
          }).join('\n');
          msg += '\n📋 Chi tiết:\n' + details;
        }
        throw new Error(msg);
      }
      Object.keys(data).forEach(k => {
        const isHTSDField = (k === 'HTSD' || k.match(/^HTSD\d*$/)) && !k.includes('_');
        if (isHTSDField && typeof data[k] === 'object') {
          return;
        }
        
        if (typeof data[k] === 'string') {
          const datetimeMatch = data[k].match(/^(\d{1,2}):(\d{1,2})\s*-\s*(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
          if (datetimeMatch) {
            const [, hour, minute, day, month, year] = datetimeMatch;
            data[k] = `${hour} giờ ${minute} phút, ngày ${day} tháng ${month} năm ${year}`;
          }
        }
        
        if (data[k] === null || data[k] === undefined) data[k] = "";
        else if (typeof data[k] !== 'string') data[k] = String(data[k]);
      });
      const landTypesPath = path.join(__dirname, '..', 'renderer', 'config', 'land_types.json');
      let landTypeMap = null;
      try {
        landTypeMap = JSON.parse(fs.readFileSync(landTypesPath, 'utf8'));
      } catch (error) {
        landTypeMap = {};
      }
      const loaiDatKeys = Object.keys(data).filter(k => k.match(/^Loai_Dat(_[FD])?(\d*)$/));
      const suffixes = new Set(['']);
      loaiDatKeys.forEach(k => {
        const match = k.match(/^Loai_Dat(_[FD])?(\d+)$/);
        if (match && match[2]) suffixes.add(match[2]);
      });
      suffixes.forEach(suffix => {
        const loaiDatKey = suffix ? `Loai_Dat${suffix}` : 'Loai_Dat';
        const loaiDatFKey = suffix ? `Loai_Dat_F${suffix}` : 'Loai_Dat_F';
        const loaiDatDKey = suffix ? `Loai_Dat_D${suffix}` : 'Loai_Dat_D';
        if (data[loaiDatKey] && data[loaiDatKey].trim()) {
          try {
            const expandedNames = data[loaiDatKey]
              .split('+')
              .map(s => s.trim().toUpperCase())
              .filter(Boolean)
              .map(code => landTypeMap[code] || code)
              .join(' và ');
            data[loaiDatKey] = expandedNames;
          } catch (error) {
          }
        }
        if (data[loaiDatFKey] && data[loaiDatFKey].trim()) {
          try {
            let formattedValue = data[loaiDatFKey];
            const pairs = formattedValue.split(';').map(p => p.trim()).filter(Boolean);
            const formattedPairs = pairs.map(pair => {
              const pipeMatch = pair.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)$/i);
              if (pipeMatch) {
                const code = pipeMatch[1].toUpperCase();
                const area = pipeMatch[2];
                return `${area}m² ${code}`;
              }
              if (pair.match(/^\d+(?:\.\d+)?\s*m²\s*[A-Z]+$/i)) {
                return pair;
              }
              return pair;
            });
            data[loaiDatFKey] = formattedPairs.join('; ');
          } catch (error) {
          }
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
                  const locationPart = location ? `       ${location}` : '';
                  const areaPart = area ? `                     Diện tích: ${area}m²` : '';
                  return `\t+ Loại đất ${index + 1}: ${code}:${locationPart}${areaPart}.`;
                }
                return '';
              }).filter(Boolean);
              if (formattedEntries.length > 0) {
                data[loaiDatDKey] = formattedEntries.join('\n');
              } else {
                data[loaiDatDKey] = '';
              }
            } else {
              data[loaiDatDKey] = '';
            }
          } catch (error) {
            data[loaiDatDKey] = '';
          }
        } else {
          if (data[loaiDatDKey] !== undefined) {
            data[loaiDatDKey] = '';
          }
        }
      });
      suffixes.forEach(suffix => {
        const tdcsplKey = suffix ? `TDCSPL${suffix}` : 'TDCSPL';
        if (data[tdcsplKey] && data[tdcsplKey].trim()) {
          const dateValue = data[tdcsplKey].trim();
          data[tdcsplKey] = `. Thay đổi cơ sở pháp lý ngày ${dateValue}`;
        }
      });
      const fullData = {};
      templatePhs.forEach(ph => {
        fullData[ph] = data[ph] !== undefined ? data[ph] : '';
      });
      templatePhs.forEach(ph => {
        const nameTMatch = ph.match(/^NameT(\d+)$/);
        if (nameTMatch) {
          const number = nameTMatch[1];
          const baseNamePh = `Name${number}`;
          const baseValue = data[baseNamePh] || fullData[baseNamePh] || '';
          if (baseValue && baseValue.trim()) {
            fullData[ph] = toTitleCase(baseValue);
          } else {
            delete fullData[ph];
          }
        }
      });
      Object.keys(data).forEach(key => {
        const isHTSDField = (key === 'HTSD' || key.match(/^HTSD\d*$/)) && !key.includes('_');
        if (isHTSDField) {
          let value, printMode;
          if (typeof data[key] === 'object' && data[key] !== null) {
            value = data[key].value;
            printMode = data[key].printMode;
          } else if (typeof data[key] === 'string') {
            value = data[key];
          }
          if (!value) {
            data[key] = '';
            return;
          }
          const parts = value.split('|');
          const selectOptions = ['Sử dụng chung', 'Sử dụng riêng'];
          const selectValue = parts.find(p => selectOptions.includes(p));
          const numbers = parts.filter(p => !selectOptions.includes(p) && !isNaN(parseFloat(p)));
          if (printMode === 'loai2') {
             if (numbers.length > 0) {
              const areaText = [];
              const chungValue = parseFloat(numbers[0] || 0);
              const riengValue = parseFloat(numbers[1] || 0);
              if (chungValue > 0) {
                areaText.push(`${numbers[0]}m² Chung`);
              } else {
                areaText.push(`Không m² Chung`);
              }
              if (riengValue > 0) {
                areaText.push(`${numbers[1]}m² Riêng`);
              } else {
                areaText.push(`Không m² Riêng`);
              }
              data[key] = areaText.join('; ');
            } else {
              data[key] = '';
            }
          } else if (printMode === 'loai1') {
             data[key] = selectValue || '';
          } else if (printMode === 'both') {
             data[key] = value;
          } else {
            const outputs = [];
            if (selectValue) {
               outputs.push(selectValue);
            }
            if (numbers.length > 0) {
              const chungValue = parseFloat(numbers[0] || 0);
              const riengValue = parseFloat(numbers[1] || 0);
              if (chungValue > 0) {
                outputs.push(`${numbers[0]}m² Chung`);
              } else if (numbers[0] !== undefined) {
                outputs.push(`Không m² Chung`);
              }
              if (riengValue > 0) {
                outputs.push(`${numbers[1]}m² Riêng`);
              } else if (numbers[1] !== undefined) {
                outputs.push(`Không m² Riêng`);
              }
            }
             data[key] = outputs.join('; ');
          }
        }
        if (typeof data[key] === 'string') {
          if (data[key] && data[key].includes('m2')) {
            data[key] = data[key].replace(/m2/g, 'm²');
          }
          if (data[key] && (data[key].includes('{') || data[key].includes('}'))) {
            data[key] = data[key].replace(/[{}]/g, '');
          }
        }
      });
      Object.keys(data).forEach(key => {
        const isAreaField = key.match(/^S(_[A-Z]+)?(\d*)$/) || 
                           key.match(/^SV(\d*)$/) || 
                           key.match(/^DT(_[A-Z]+)?(\d*)$/);
        if (isAreaField && data[key] && typeof data[key] === 'string') {
          const value = data[key].trim();
          if (value && !value.includes('m²') && !isNaN(parseFloat(value))) {
            data[key] = `${value}m²`;
          }
        }
      });
      Object.keys(fullData).forEach(key => {
        const isHTSDField = (key === 'HTSD' || key.match(/^HTSD\d*$/)) && !key.includes('_');
        if (isHTSDField) {
          let value, printMode;
          if (typeof fullData[key] === 'object' && fullData[key] !== null) {
            value = fullData[key].value;
            printMode = fullData[key].printMode;
          } else if (typeof fullData[key] === 'string') {
            value = fullData[key];
          }
          if (!value) {
            fullData[key] = '';
            return;
          }
          const parts = value.split('|');
          const selectOptions = ['Sử dụng chung', 'Sử dụng riêng'];
          const selectValue = parts.find(p => selectOptions.includes(p));
          const numbers = parts.filter(p => !selectOptions.includes(p) && !isNaN(parseFloat(p)));
          if (printMode === 'loai2') {
            if (numbers.length > 0) {
              const areaText = [];
              const chungValue = parseFloat(numbers[0] || 0);
              const riengValue = parseFloat(numbers[1] || 0);
              if (chungValue > 0) {
                areaText.push(`${numbers[0]}m² Chung`);
              } else {
                areaText.push(`Không m² Chung`);
              }
              if (riengValue > 0) {
                areaText.push(`${numbers[1]}m² Riêng`);
              } else {
                areaText.push(`Không m² Riêng`);
              }
              fullData[key] = areaText.join('; ');
            } else {
              fullData[key] = '';
            }
          } else if (printMode === 'loai1') {
            fullData[key] = selectValue || '';
          } else if (printMode === 'both') {
            fullData[key] = value;
          } else {
            const outputs = [];
            if (selectValue) {
               outputs.push(selectValue);
            }
            if (numbers.length > 0) {
              const chungValue = parseFloat(numbers[0] || 0);
              const riengValue = parseFloat(numbers[1] || 0);
              if (chungValue > 0) {
                outputs.push(`${numbers[0]}m² Chung`);
              } else if (numbers[0] !== undefined) {
                outputs.push(`Không m² Chung`);
              }
              if (riengValue > 0) {
                outputs.push(`${numbers[1]}m² Riêng`);
              } else if (numbers[1] !== undefined) {
                outputs.push(`Không m² Riêng`);
              }
            }
             fullData[key] = outputs.join('; ');
          }
        }
        if (typeof fullData[key] === 'string') {
          if (fullData[key] && fullData[key].includes('m2')) {
            fullData[key] = fullData[key].replace(/m2/g, 'm²');
          }
          if (fullData[key] && (fullData[key].includes('{') || fullData[key].includes('}'))) {
            fullData[key] = fullData[key].replace(/[{}]/g, '');
          }
        }
      });
      Object.keys(fullData).forEach(key => {
        const isAreaField = key.match(/^S(_[A-Z]+)?(\d*)$/) || 
                           key.match(/^SV(\d*)$/) || 
                           key.match(/^DT(_[A-Z]+)?(\d*)$/);
        if (isAreaField && fullData[key] && typeof fullData[key] === 'string') {
          const value = fullData[key].trim();
          if (value && !value.includes('m²') && !isNaN(parseFloat(value))) {
            fullData[key] = `${value}m²`;
          }
        }
      });
      const processedData = applyDotPlaceholder(fullData, options.phMapping || {}, options.visibleSubgroups);
      try {
        doc.render(processedData);
      } catch (error) {
        const isUnclosedTagError = error.message && (
          error.message.includes('Unclosed tag') || 
          error.message.includes('Multi error')
        );
        if (isUnclosedTagError && error.properties && Array.isArray(error.properties.errors)) {
          const hasUnclosedTags = error.properties.errors.some(e => 
            (e.message && e.message.includes('Unclosed tag')) ||
            (e.explanation && e.explanation.includes('Unclosed tag'))
          );
          if (hasUnclosedTags) {
            const msg = `❌ Lỗi cú pháp placeholder trong file ${path.basename(templatePath)}:\n\n` +
              `📝 Hướng dẫn khắc phục:\n` +
              `1. Kiểm tra xem placeholder đã dùng font Times New Roman chưa\n` +
              `2. Kiểm tra cấu trúc {{Placeholder}} - phải có đúng 2 ngoặc nhọn mở và đóng\n` +
              `3. Nếu vẫn lỗi: Xóa placeholder đó đi và gõ lại từ đầu\n` +
              `4. Đảm bảo không có ký tự đặc biệt hoặc khoảng trắng thừa trong {{Placeholder}}`;
            throw new Error(msg);
          }
        }
        let msg = `Lỗi render template ${path.basename(templatePath)}: ${error.message}`;
        if (error.properties && Array.isArray(error.properties.errors)) {
          const details = error.properties.errors.map((e, idx) => {
            const expl = e.explanation || e.message || JSON.stringify(e);
            return `${idx + 1}. ${expl}`;
          }).join('\n');
          msg += '\nChi tiết:\n' + details;
        }
        throw new Error(msg);
      }
      try {
        const renderedZip = doc.getZip();
        const xmlProcessingPromises = [];
        Object.keys(renderedZip.files).forEach(filename => {
          if (filename.endsWith('.xml') && !renderedZip.files[filename].dir) {
            let xml = renderedZip.files[filename].asText();
            xml = replaceM2InXml(xml);
            if (filename === 'word/document.xml') {
              xml = processXmlWithTableMarkers(xml, processedData, options);
              xml = processXmlWithTextboxMarkers(xml, processedData, options);
              xml = processXmlWithMarkers(xml, processedData, options);
              renderedZip.file(filename, xml);
            } else {
              xml = xml.replace(/<w:p\b([^>]*)>([\s\S]*?)<\/w:p>/g, (match, paraAttrs, paraContent) => {
                const textNodes = [];
                paraContent.replace(/<w:t[^>]*>([^<]*)<\/w:t>/g, (textMatch, text) => {
                  textNodes.push(text);
                  return textMatch;
                });
                const fullText = textNodes.join('');
                if (!/,\s*,\s*(,\s*)+/.test(fullText) && !fullText.includes(', ,')) {
                  return match;
                } 
                let paraModified = false;
                const cleanedPara = paraContent.replace(/<w:t([^>]*)>([^<>&]*)<\/w:t>/g, (textMatch, attrs, textContent) => {
                  if (!textContent || textContent.trim().length === 0) {
                    return textMatch;
                  }
                  if (/,\s*,\s*/.test(textContent)) {
                    const cleaned = textContent.replace(/(,\s*){2,}/g, '');
                    paraModified = true;
                    return `<w:t${attrs}>${cleaned}</w:t>`;
                  }
                  return textMatch;
                });
                if (paraModified) {
                  return `<w:p${paraAttrs}>${cleanedPara}</w:p>`;
                }
                return match;
              });
              renderedZip.file(filename, xml);
            }
          }
        });
        await Promise.all(xmlProcessingPromises);
      } catch (cleanupError) {
      }
      const buffer = doc.getZip().generate({
        type: "nodebuffer",
        compression: "DEFLATE"
      });
      fs.writeFileSync(outputPath, buffer);
      return outputPath;
    } catch (error) {  
      throw error;
    }
  }

  module.exports = { generateDocx, applyDotPlaceholder };