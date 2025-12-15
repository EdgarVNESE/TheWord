 const fs = require("fs");
  const PizZip = require("pizzip");
  const Docxtemplater = require("docxtemplater");
  const expressionParser = require("docxtemplater/expressions.js");
  const { getPlaceholders } = require("./placeholder");
  const path = require("path");
  const sax = require("sax");
  const { escapeXml, toTitleCase, replaceM2InXml, checkRemovalPolicy } = require("./xmlUtils");

  function cleanupXmlWithStreaming(xmlString, options, data) {
    return new Promise((resolve, reject) => {
      const parser = sax.createStream(true, { trim: false, normalize: false, lowercase: false });
      let output = [];
      let inParagraph = false;
      let paragraphBuffer = [];
      let paragraphAttrs = '';
      let paragraphTextNodes = [];
      let inText = false;
      let textAttrs = '';
      let textContent = '';

      parser.on('opentag', (node) => {
        const tagName = node.name;
        const attrs = Object.keys(node.attributes)
          .map(key => `${key}="${escapeXml(String(node.attributes[key]))}"`)
          .join(' ');
        const openTag = attrs ? `<${tagName} ${attrs}>` : `<${tagName}>`;

        if (tagName === 'w:p') {
          inParagraph = true;
          paragraphBuffer = [];
          paragraphAttrs = attrs;
          paragraphTextNodes = [];
        } else if (tagName === 'w:t') {
          inText = true;
          textAttrs = attrs;
          textContent = '';
        }

        if (inParagraph) {
          paragraphBuffer.push(openTag);
        } else {
          output.push(openTag);
        }
      });

      parser.on('text', (text) => {
        if (inText) {
          textContent += text;
        } else if (inParagraph) {
          paragraphBuffer.push(text);
        } else {
          output.push(text);
        }
      });

      parser.on('closetag', (tagName) => {
        if (tagName === 'w:t' && inText) {
          const escapedText = escapeXml(textContent);
          
          const textOutput = textAttrs 
            ? `<w:t ${textAttrs}>${escapedText}</w:t>`
            : `<w:t>${escapedText}</w:t>`;
          
          if (inParagraph) {
            paragraphBuffer.push(textOutput);
            paragraphTextNodes.push(textContent);
          } else {
            output.push(textOutput);
          }
          
          inText = false;
          textContent = '';
        } else if (tagName === 'w:p' && inParagraph) {
          const fullText = paragraphTextNodes.join('');
          const placeholders = [];
          const phRegex = /\{\{([^}]+)\}\}/g;
          let m;
          while ((m = phRegex.exec(fullText)) !== null) {
          placeholders.push(m[1].trim());
          }
          
          const subgroupsInParagraph = new Set();
          if (options?.phMapping) {
            placeholders.forEach(ph => {
            const def = options.phMapping[ph];
            if (def?.subgroup) {
            subgroupsInParagraph.add(def.subgroup);
            }
          });
          }

          const shouldRemove = checkRemovalPolicy(
          subgroupsInParagraph,
          placeholders,
          options,
          data
          );
          
           if (shouldRemove) {            
           } else {
              const cleanedContent = paragraphBuffer.join('')
              .replace(/<w:t([^>]*)>([^<]*)<\/w:t>/g, (match, attrs, text) => {
              if (!text) return match;
              const cleaned = text
              .replace(/(,\s*){2,}/g, ', ')
              .replace(/^\s*,\s*|\s*,\s*$/g, '');
              return `<w:t${attrs}>${cleaned}</w:t>`;
            });
          output.push(`<w:p>${cleanedContent}</w:p>`);
          }
      inParagraph = false;
      paragraphBuffer = [];
      paragraphTextNodes = [];
    }
  });
  });
}

  function applyDotPlaceholder(data, phMapping) {
    const processedData = { ...data };
    
    Object.keys(phMapping).forEach(ph => {
      const fieldDef = phMapping[ph];
      if (fieldDef.type !== 'text-or-dots') {
        return;
      }
      const value = processedData[ph];
      const isEmpty = !value || (typeof value === 'string' && value.trim() === '');
      
      if (isEmpty) {
        const dotPlaceholder = fieldDef.dotPlaceholder || "...........";
        processedData[ph] = dotPlaceholder;
      }
    });
    
    return processedData;
  }

  async function generateDocx(templatePath, data, outputPath, options = {}) {
    try {
      const stats = fs.statSync(templatePath);
      const fileSizeInMB = stats.size / (1024 * 1024);
      const useStreaming = fileSizeInMB > 10;

      const content = fs.readFileSync(templatePath);
      const zip = new PizZip(content);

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
              if (pair.includes('m²')) {
                const m2Match = pair.match(/^(\d+(?:\.\d+)?)\s*m²\s*(.+)$/i);
                if (m2Match) {
                  const area = m2Match[1];
                  const rest = m2Match[2].trim();
                  if (/^[A-Z]{2,4}$/.test(rest)) {
                    return `${area}m² ${rest}`;
                  } else {
                    const foundCode = Object.keys(landTypeMap).find(code => landTypeMap[code] === rest);
                    if (foundCode) {
                      return `${area}m² ${foundCode}`;
                    }
                    return pair;
                  }
                }
                return pair;
              }
              let match = pair.match(/^(\d+(?:\.\d+)?)\s*m2\s*([A-Z]+)$/i);
              if (match) {
                const area = match[1];
                const code = match[2].toUpperCase();
                return `${area}m² ${code}`;
              }
              match = pair.match(/^([A-Z]+)\s+(\d+(?:\.\d+)?)$/i);
              if (match) {
                const code = match[1].toUpperCase();
                const area = match[2];
                return `${area}m² ${code}`;
              }
              match = pair.match(/^(\d+(?:\.\d+)?)\s*m2\s*(.+)$/i);
              if (match) {
                const area = match[1];
                const nameOrCode = match[2].trim();
                if (/^[A-Z]{2,4}$/.test(nameOrCode)) {
                  return `${area}m² ${nameOrCode}`;
                } else {
                  const foundCode = Object.keys(landTypeMap).find(code => landTypeMap[code] === nameOrCode);
                  if (foundCode) {
                    return `${area}m² ${foundCode}`;
                  }
                }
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
                  
                  const locationPart = location ? `   ${location}` : '';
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
      
      const templatePhs = getPlaceholders(templatePath);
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
              if (numbers[0]) areaText.push(`${numbers[0]}m² Chung`);
              if (numbers[1]) areaText.push(`${numbers[1]}m² Riêng`);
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
              if (numbers[0]) outputs.push(`${numbers[0]}m² Chung`);
              if (numbers[1]) outputs.push(`${numbers[1]}m² Riêng`);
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
              if (numbers[0]) areaText.push(`${numbers[0]}m² Chung`);
              if (numbers[1]) areaText.push(`${numbers[1]}m² Riêng`);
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
              if (numbers[0]) outputs.push(`${numbers[0]}m² Chung`);
              if (numbers[1]) outputs.push(`${numbers[1]}m² Riêng`);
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

      const processedData = applyDotPlaceholder(fullData, options.phMapping || {});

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
        
        // Post-processing: Apply m² replacement and cleanup to ALL XML files
        const xmlProcessingPromises = [];
        
        Object.keys(renderedZip.files).forEach(filename => {
          if (filename.endsWith('.xml') && !renderedZip.files[filename].dir) {
            let xml = renderedZip.files[filename].asText();
            
            // Replace m2 with m²
            xml = replaceM2InXml(xml);
            
            // Cleanup double commas in paragraphs
            if (useStreaming && filename === 'word/document.xml') {
              // For large files, use streaming cleanup
              const cleanupPromise = cleanupXmlWithStreaming(xml, options, processedData)
                .then(cleanedXml => {
                  renderedZip.file(filename, cleanedXml);
                })
                .catch(() => {
                  renderedZip.file(filename, xml);
                });
              xmlProcessingPromises.push(cleanupPromise);
            } else {
              // For normal files, use regex cleanup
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