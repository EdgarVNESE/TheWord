function getAvailableSubgroups(groupMapping, groupKey, phMapping) {
  if (!groupMapping || !groupMapping.subgroups) return [];
  return groupMapping.subgroups.filter(sg => {
    const subId = getSubgroupId(sg);
    const subIndex = groupMapping.subgroups.findIndex(s => {
      const sId = getSubgroupId(s);
      return sId === subId;
    });
    const suffix = groupMapping.suffixes?.[subIndex] || '';
    const phEntries = Object.keys(phMapping || {});
    const exactMatch = phEntries.some(ph => {
      const phDef = phMapping[ph];
      if (!phDef || phDef.group !== groupKey) return false;
      if (suffix) {
        const match = ph.match(/^([A-Za-z_]+?)(\d+)$/);
        return match && match[2] === String(suffix) && phDef.subgroup === subId;
      }
      return !/\d+$/.test(ph) && phDef.subgroup === subId;
    });

    if (exactMatch) return true;

    if (groupKey === 'LAND' && /^INFO\d*$/.test(subId)) {
      return phEntries.some(ph => {
        const phDef = phMapping[ph];
        return phDef && phDef.group === groupKey;
      });
    }

    return false;
  });
}

function resolveAlias(placeholder, config) {
  const match = placeholder.match(/^([A-Za-z_]+?)(\d*)$/);
  if (!match) return placeholder;
  const [, baseName, suffix = ''] = match;
  if (!config.fieldSchemas) return placeholder;
  for (const schema of Object.values(config.fieldSchemas)) {
    if (!schema.fields) continue;
    const field = schema.fields.find(f => f.aliases === baseName);
    if (field) return field.name + suffix;
  }
  return placeholder;
}

function getSubgroupId(sg) {return typeof sg === 'string' ? sg : sg.id;}
function resolveAliases(placeholders, config) {return placeholders.map(ph => resolveAlias(ph, config));}
function hasNumericSuffix(placeholder) {return /\d+$/.test(placeholder);}
function parsePlaceholder(placeholder) {
  const match = placeholder.match(/^([A-Za-z_]+?)(\d*)$/);
  if (!match) return null;
  return {
    baseName: match[1],
    suffix: match[2] || ''
  };
}

if (typeof window !== 'undefined') {
  window.PlaceholderHelpers = {getAvailableSubgroups, resolveAlias, resolveAliases, getSubgroupId, hasNumericSuffix, parsePlaceholder};
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {getAvailableSubgroups, resolveAlias, resolveAliases, getSubgroupId, hasNumericSuffix, parsePlaceholder};
}