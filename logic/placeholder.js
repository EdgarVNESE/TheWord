const fs = require("fs");
const PizZip = require("pizzip");

function getPlaceholders(filePath) {
  try {
    const content = fs.readFileSync(filePath, "binary");
    const zip = new PizZip(content);
    const xml = zip.files["word/document.xml"].asText();
    const { normalizePlaceholders } = require("./xmlUtils");
    let cleanedXml = normalizePlaceholders(xml);
    let cleanText = cleanedXml.replace(/<[^>]*>/g, "");
    cleanText = cleanText.replace(/\s+/g, " ").trim();
    const regex = /{{(.*?)}}/g;
    let match;
    const placeholders = [];
    while ((match = regex.exec(cleanText)) !== null) {
      let ph = match[1].trim();
      if (ph && (ph.length === 1 || /^[a-zA-Z_][a-zA-Z0-9_]*\*?$/.test(ph))) {
        ph = ph.replace(/\*$/, '');
        placeholders.push(ph);
      }
    }
    return [...new Set(placeholders)];
  } catch (error) {
    return [];
  }
}

function resolveAliasToFieldName(placeholder, baseConfig) {
  if (!baseConfig || !baseConfig.fieldSchemas) return placeholder;
  const match = placeholder.match(/^([A-Za-z_]+?)(\d*)$/);
  if (!match) return placeholder;
  const baseName = match[1];
  const suffix = match[2] || '';
  for (const schema of Object.values(baseConfig.fieldSchemas)) {
    if (!schema.fields) continue;
    for (const field of schema.fields) {
      if (field.aliases === baseName) {return field.name + suffix;}
    }
  }
  return placeholder;
}

module.exports = { 
  getPlaceholders, 
  resolveAliasToFieldName 
};