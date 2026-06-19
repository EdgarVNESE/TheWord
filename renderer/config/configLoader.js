const { ipcRenderer } = require("electron");
const path = require("path");
const fs = require("fs");
let configCache = {};
let baseConfig = null;

async function loadBaseConfig() {
  if (baseConfig) return baseConfig;
  try {
    baseConfig = await ipcRenderer.invoke('read-base-config');
    if (typeof window !== 'undefined') {window.baseConfig = baseConfig;}
    return baseConfig;
  } catch (error) {
    console.error('Error loading baseConfig.json:', error);
    return null;
  }
}

async function loadFolderConfig(folderPath, forceReload = false) {
  try {
    const decodedFolderPath = decodeURIComponent(folderPath);
    if (forceReload && configCache[decodedFolderPath]) {delete configCache[decodedFolderPath];}
    if (configCache[decodedFolderPath]) {return configCache[decodedFolderPath];}
    const configPath = path.join(decodedFolderPath, 'config.json');
    const configExists = await ipcRenderer.invoke('check-file-exists', configPath);
    if (!configExists) {return null;}
    const configContent = await ipcRenderer.invoke('read-file-content', configPath);
    const folderConfig = JSON.parse(configContent);
    const base = await loadBaseConfig();
    const mergedConfig = {
      ...folderConfig,
      groups: base?.groups || [],
      fieldSchemas: base?.fieldSchemas || {},
      fieldMappings: []
    };
    
    if (base?.fieldMappings) {
      Object.keys(base.fieldMappings).forEach(schemaName => {
        const baseMappings = base.fieldMappings[schemaName];
        baseMappings.forEach(baseMapping => {
          const applicableGroups = baseMapping.applicableGroups || [];
          applicableGroups.forEach(group => {
            const mapping = {
              group: group,
              schema: schemaName,
              subgroups: baseMapping.subgroups,
              suffixes: baseMapping.suffixes,
              defaultGTs: baseMapping.defaultGTs
            };
            if (baseMapping.source) {mapping.source = baseMapping.source;}
            mergedConfig.fieldMappings.push(mapping);
          });
        });
      });
    }
    if (typeof window !== 'undefined') {
      window._lastLoadedFolderConfig = mergedConfig;
    }
    configCache[decodedFolderPath] = mergedConfig;
    return mergedConfig;
  } catch (error) {
    return null;
  }
}

function clearConfigCache(folderPath = null) {
  if (folderPath) {
    delete configCache[folderPath];
  } else {
    configCache = {};
    baseConfig = null;
  }
}

function validateDotPlaceholder(fieldDef, placeholder) {
  if (!fieldDef.hasOwnProperty('dotPlaceholder')) {return undefined;}
  if (typeof fieldDef.dotPlaceholder !== 'string') {return "...........";}
  return fieldDef.dotPlaceholder;
}

function buildPlaceholderMapping(config, actualPlaceholders = null) {
  if (!config) return {};
  const mapping = {};
  let normalizedPlaceholders = actualPlaceholders;
  if (actualPlaceholders && config.fieldSchemas) {
    normalizedPlaceholders = actualPlaceholders.map(placeholder => {
      const match = placeholder.match(/^([A-Za-z_]+?)(\d*)$/);
      if (!match) return placeholder;
      const baseName = match[1];
      const suffix = match[2] || '';
      for (const schema of Object.values(config.fieldSchemas)) {
        if (!schema.fields) continue;
        for (const field of schema.fields) {
          if (field.aliases === baseName) {return field.name + suffix;}
        }
      }
      return placeholder;
    });
    normalizedPlaceholders = [...new Set(normalizedPlaceholders)];
    const baseFieldsToAdd = window.processTXTPlaceholders(normalizedPlaceholders, config);
    if (baseFieldsToAdd.length > 0) {
      normalizedPlaceholders = [...normalizedPlaceholders, ...baseFieldsToAdd];
    }
  }

  const actualPhSet = normalizedPlaceholders ? new Set(normalizedPlaceholders) : null;
  const schemaFields = {};
  if (config.fieldSchemas) {
    Object.keys(config.fieldSchemas).forEach(schemaName => {
      const schema = config.fieldSchemas[schemaName];
      if (schema.fields && Array.isArray(schema.fields)) {
        schema.fields.forEach(field => {schemaFields[field.name] = field;});
      }
    });
  }

  if (config.fieldMappings) {
    config.fieldMappings.forEach(mappingDef => {
      const { group, subgroups, schema, suffixes, defaultGTs } = mappingDef;
      const schemaDef = config.fieldSchemas[schema];
      if (!schemaDef) return;
      subgroups.forEach((subgroupDef, subIndex) => {
        const subgroupId = typeof subgroupDef === 'string' ? subgroupDef : subgroupDef.id;
        const subgroupLabel = typeof subgroupDef === 'object' ? subgroupDef.label : subgroupDef;
        const suffix = (suffixes && suffixes[subIndex]) ? suffixes[subIndex] : '';
        schemaDef.fields.forEach(fieldDef => {
          const placeholder = `${fieldDef.name}${suffix}`;
          if (actualPhSet && !actualPhSet.has(placeholder)) {return;}
          const baseFieldName = fieldDef.name;
          if (!fieldDef.label) {
            let autoLabel = placeholder;
            autoLabel = autoLabel.replace(/[0-9_]+$/, '');
            autoLabel = autoLabel.replace(/([A-Z])/g, ' $1').trim();
            autoLabel = autoLabel.charAt(0).toUpperCase() + autoLabel.slice(1);
            fieldDef.label = autoLabel;
          }

          const fieldConfig = {...fieldDef, group: group, subgroup: subgroupId, subgroupLabel: subgroupLabel};
          if (fieldDef.hasOwnProperty('required')) {
            fieldConfig.required = fieldDef.required;
          } else if (!fieldConfig.hasOwnProperty('required')) {
            fieldConfig.required = false;
          }

          if (fieldDef.label) {fieldConfig.label = fieldDef.label;}
          if (baseFieldName === 'GT' && defaultGTs && defaultGTs[subIndex]) {fieldConfig.defaultValue = defaultGTs[subIndex];}
          if (placeholder.includes("Noi_tt")) {
            if (fieldConfig.type !== "address-select") {fieldConfig.type = "address-select";}
          }
          const validatedDotPlaceholder = validateDotPlaceholder(fieldDef, placeholder);
          if (validatedDotPlaceholder !== undefined) {fieldConfig.dotPlaceholder = validatedDotPlaceholder;}
          mapping[placeholder] = fieldConfig;
        });
      });
    });
  }

  
  if (normalizedPlaceholders && normalizedPlaceholders.length > 0) {
    const sortedPlaceholders = [...normalizedPlaceholders].sort((a, b) => {
      const aIsNameT = /^NameT\d+$/.test(a);
      const bIsNameT = /^NameT\d+$/.test(b);
      const aIsTXT = a.endsWith('TXT');
      const bIsTXT = b.endsWith('TXT');
      if (aIsTXT && !bIsTXT) return 1;
      if (!aIsTXT && bIsTXT) return -1;
      if (aIsNameT && !bIsNameT) return 1;
      if (!aIsNameT && bIsNameT) return -1;
      return 0;
    });

    sortedPlaceholders.forEach(placeholder => {
      if (mapping[placeholder]) return;
      const combinableFieldsPattern = /^(Noi_tt|Dchi_dat)(\d*)(?:\*|_STAR)?$/;
      const combinableMatch = placeholder.match(combinableFieldsPattern);
      if (combinableMatch) {
        const baseField = combinableMatch[1];
        const suffix = combinableMatch[2];
        let fieldConfig = null;
        if (config.fieldSchemas) {
          for (const schema of Object.values(config.fieldSchemas)) {
            if (schema.fields) {
              const found = schema.fields.find(f => f.name === baseField);
              if (found) {
                fieldConfig = found;
                break;
              }
            }
          }
        }
        
        const oldFieldKey = `${baseField}_c${suffix}`;
        if (!mapping[oldFieldKey]) {
          mapping[oldFieldKey] = {
            type: 'address-select',
            label: `${fieldConfig?.label || baseField} (cũ)${suffix ? ` ${suffix}` : ''}`,
            group: baseField === 'Noi_tt' ? 'MEN' : 'LAND',
            subgroup: baseField === 'Noi_tt' ? 'INFO' : 'INFO',
            required: false
          };
        }
        
        const newFieldKey = `${baseField}_m${suffix}`;
        if (!mapping[newFieldKey]) {
          mapping[newFieldKey] = {
            type: 'address-select',
            label: `${fieldConfig?.label || baseField} (mới)${suffix ? ` ${suffix}` : ''}`,
            group: baseField === 'Noi_tt' ? 'MEN' : 'LAND',
            subgroup: baseField === 'Noi_tt' ? 'INFO' : 'INFO',
            required: false
          };
        }
        
        mapping[placeholder] = {
          type: 'address-select',
          label: fieldConfig?.label || baseField,
          group: baseField === 'Noi_tt' ? 'MEN' : 'LAND',
          subgroup: baseField === 'Noi_tt' ? 'INFO' : 'INFO',
          required: false,
          hidden: true
        };
        return;
      }
      
      const baseName = placeholder.replace(/\d+$/, '');
      if (baseName === 'gt') {
        const suffix = placeholder.replace('gt', '');
        const GTKey = suffix ? `GT${suffix}` : 'GT';
        let targetGroup = null;
        let targetSubgroup = null;
        let targetSubgroupLabel = null;
        const nameKey = suffix ? `Name${suffix}` : 'Name';
        if (mapping[nameKey]) {
          targetGroup = mapping[nameKey].group;
          targetSubgroup = mapping[nameKey].subgroup;
          targetSubgroupLabel = mapping[nameKey].subgroupLabel;
        } else {
          if (config.fieldMappings) {
            for (const fieldMapping of config.fieldMappings) {
              const schema = config.fieldSchemas?.[fieldMapping.schema];
              if (schema && schema.fields) {
                const hasGT = schema.fields.some(f => f.name === 'GT');
                if (hasGT) {
                  const subgroupIndex = fieldMapping.suffixes?.indexOf(suffix);
                  if (subgroupIndex !== undefined && subgroupIndex >= 0 && fieldMapping.subgroups) {
                    const subgroupDef = fieldMapping.subgroups[subgroupIndex];
                    targetGroup = fieldMapping.group;
                    targetSubgroup = typeof subgroupDef === 'string' ? subgroupDef : subgroupDef.id;
                    targetSubgroupLabel = typeof subgroupDef === 'object' ? subgroupDef.label : subgroupDef;
                    break;
                  }
                }
              }
            }
          }

          if (!targetGroup) {
            targetGroup = 'PersonalInfo';
            targetSubgroup = suffix ? `MEN${suffix}` : 'MEN1';
            targetSubgroupLabel = 'Thông tin cá nhân';
          }
        }

        if (!mapping[GTKey]) {
          mapping[GTKey] = {type: 'select', options: ['Ông', 'Bà'], defaultValue: 'Ông', label: 'Giới tính',
            group: targetGroup, subgroup: targetSubgroup, subgroupLabel: targetSubgroupLabel, required: true
          };
        }

        mapping[placeholder] = {type: 'text', label: 'Giới tính (chữ thường)', group: targetGroup,
          subgroup: targetSubgroup, subgroupLabel: targetSubgroupLabel, required: false, hidden: true
        };
        return;
      }

      const autoGeneratedFields = ['Sex', 'NameT', 'Ngay_Full', 'TDTich_LD', 'TDTich_LDC', 'LD_VT', 'Tgiam_TLD'];
      if (autoGeneratedFields.includes(baseName)) {
        if ((baseName === 'TDTich_LD') && !mapping[placeholder]) {
          mapping[placeholder] = {
            type: 'text',
            label: 'Tổng diện tích loại đất',
            group: 'LAND',
            subgroup: 'INFO',
            required: false,
            hidden: true
          };
        }
        if ((baseName === 'TDTich_LDC') && !mapping[placeholder]) {
          mapping[placeholder] = {
            type: 'text',
            label: 'Tổng diện tích loại đất (cũ)',
            group: 'LAND',
            subgroup: 'INFO',
            required: false,
            hidden: true
          };
        }
        if ((baseName === 'LD_VT') && !mapping[placeholder]) {
          mapping[placeholder] = {
            type: 'text',
            label: 'Loại đất vị trí',
            group: 'LAND',
            subgroup: 'INFO',
            required: false,
            hidden: true
          };
        }
        if ((baseName === 'Tgiam_TLD') && !mapping[placeholder]) {
          mapping[placeholder] = {
            type: 'text',
            label: 'Tăng giảm từng loại đất',
            group: 'LAND',
            subgroup: 'INFO',
            required: false,
            hidden: true
          };
        }
        return;
      }
      if (config.fieldSchemas) {
        const match = placeholder.match(/^([A-Za-z_]+?)(\d*)$/);
        if (match) {
          const aliasBaseName = match[1];
          for (const schema of Object.values(config.fieldSchemas)) {
            if (!schema.fields) continue;
            for (const field of schema.fields) {
              if (field.aliases === aliasBaseName) {return;}
            }
          }
        }
      }

      let foundMatch = false;
      if (config.fieldMappings) {
        config.fieldMappings.forEach(mappingDef => {
          if (foundMatch) return;
          const { group, subgroups, schema, suffixes } = mappingDef;
          const schemaDef = config.fieldSchemas?.[schema];
          if (!schemaDef || !schemaDef.fields) return;
          subgroups.forEach((subgroupDef, subIndex) => {
            if (foundMatch) return;
            const subgroupId = typeof subgroupDef === 'string' ? subgroupDef : subgroupDef.id;
            const subgroupLabel = typeof subgroupDef === 'object' ? subgroupDef.label : subgroupDef;
            const suffix = (suffixes && suffixes[subIndex]) ? suffixes[subIndex] : '';
            schemaDef.fields.forEach(fieldDef => {
              if (foundMatch) return;
              const expectedPlaceholder = `${fieldDef.name}${suffix}`;
              if (placeholder === expectedPlaceholder) {
                const baseFieldName = fieldDef.name;
                const baseField = schemaFields[baseFieldName] || {};
                const fieldConfig = {...baseField, ...fieldDef, group: group, subgroup: subgroupId, subgroupLabel: subgroupLabel};
                if (fieldDef.hasOwnProperty('required')) {
                  fieldConfig.required = fieldDef.required;
                } else if (!fieldConfig.hasOwnProperty('required')) {
                  fieldConfig.required = false;
                }
                if (fieldDef.label) {
                  fieldConfig.label = fieldDef.label;
                } else if (!fieldConfig.label) {
                  let autoLabel = placeholder;
                  autoLabel = autoLabel.replace(/[0-9_]+$/, '');
                  autoLabel = autoLabel.replace(/([A-Z])/g, ' $1').trim();
                  autoLabel = autoLabel.charAt(0).toUpperCase() + autoLabel.slice(1);
                  fieldConfig.label = autoLabel;
                }
                if (placeholder.includes("Noi_tt")) {fieldConfig.type = "address-select";}
                const validatedDotPlaceholder = validateDotPlaceholder(fieldDef, placeholder);
                if (validatedDotPlaceholder !== undefined) {fieldConfig.dotPlaceholder = validatedDotPlaceholder;}
                mapping[placeholder] = fieldConfig;
                foundMatch = true;
              }
            });
          });
        });
      }

      if (!foundMatch) {
        if (placeholder.endsWith('TXT') || placeholder.endsWith('VND')) {
          const basePlaceholder = placeholder.slice(0, -3);
          if (mapping[basePlaceholder]) {
            mapping[placeholder] = { type: 'text',
              label: placeholder.endsWith('TXT') ? `${basePlaceholder} (Text)` : `${basePlaceholder} (VND)`,
              group: mapping[basePlaceholder].group, subgroup: mapping[basePlaceholder].subgroup,
              subgroupLabel: mapping[basePlaceholder].subgroupLabel, required: false, hidden: true
            };
            foundMatch = true;
          }
        }
        
        if (!foundMatch) {
          const fieldName = placeholder.replace(/\d+$/, '');
          const schemaField = schemaFields[fieldName];
          if (schemaField) {
            mapping[placeholder] = {...schemaField, group: 'UNKNOWN', subgroup: 'INFO'};
            if (schemaField.hasOwnProperty('required')) {
              mapping[placeholder].required = schemaField.required;
            } else {
              mapping[placeholder].required = false;
            }
            if (placeholder.includes("Noi_tt")) {mapping[placeholder].type = "address-select";}
            const validatedDotPlaceholder = validateDotPlaceholder(schemaField, placeholder);
            if (validatedDotPlaceholder !== undefined) {mapping[placeholder].dotPlaceholder = validatedDotPlaceholder;}
          } else {
            const baseField = schemaFields[fieldName];
            if (baseField) {
              let autoLabel = placeholder;
              autoLabel = autoLabel.replace(/[0-9_]+$/, '');
              autoLabel = autoLabel.replace(/([A-Z])/g, ' $1').trim();
              autoLabel = autoLabel.charAt(0).toUpperCase() + autoLabel.slice(1);
              mapping[placeholder] = {
                ...baseField,
                label: autoLabel, group: 'UNKNOWN', subgroup: 'INFO',
                required: baseField.hasOwnProperty('required') ? baseField.required : false
              };
              if (placeholder.includes("Noi_tt")) {mapping[placeholder].type = "address-select";}
            } else {
              const isAutoGenerated = /^NameT\d+$/.test(placeholder);
              if (isAutoGenerated) {
                const number = placeholder.match(/^NameT(\d+)$/)[1];
                const namePlaceholder = `Name${number}`;
                const nameMapping = mapping[namePlaceholder];
                mapping[placeholder] = {type: 'text', label: `Tên ${number} (Title Case)`, group: nameMapping ? nameMapping.group : 'UNKNOWN',
                  subgroup: nameMapping ? nameMapping.subgroup : 'INFO', required: false, hidden: true
                };
              } else {
                let autoLabel = placeholder;
                autoLabel = autoLabel.replace(/[0-9_]+$/, '');
                autoLabel = autoLabel.replace(/([A-Z])/g, ' $1').trim();
                autoLabel = autoLabel.charAt(0).toUpperCase() + autoLabel.slice(1);
                let group = 'UNKNOWN';
                let subgroup = 'INFO';
                let subgroupLabel = undefined;
                if (placeholder.endsWith('TXT')) {
                  const baseFieldName = placeholder.slice(0, -3);
                  if (mapping[baseFieldName]) {
                    group = mapping[baseFieldName].group;
                    subgroup = mapping[baseFieldName].subgroup;
                    subgroupLabel = mapping[baseFieldName].subgroupLabel;
                  }
                }
                mapping[placeholder] = {
                  type: placeholder.includes("Noi_tt") ? "address-select" : "text",
                  label: autoLabel, group: group, subgroup: subgroup,
                  subgroupLabel: subgroupLabel, required: false, hidden: placeholder.endsWith('TXT')
                };
              }
            }
          }
        }
      }
    });
  }

  if (config.customPlaceholders) {
    Object.keys(config.customPlaceholders).forEach(placeholder => {
      const customConfig = config.customPlaceholders[placeholder];
      if (mapping[placeholder]) {
        mapping[placeholder] = {...mapping[placeholder], ...customConfig};
      } else {
        mapping[placeholder] = {type: "text", ...customConfig};
      }
      const validatedDotPlaceholder = validateDotPlaceholder(mapping[placeholder], placeholder);
      if (validatedDotPlaceholder !== undefined) {mapping[placeholder].dotPlaceholder = validatedDotPlaceholder;}
    });
  }

  if (normalizedPlaceholders) {
    normalizedPlaceholders.forEach(placeholder => {
      const gtMatch = placeholder.match(/^gt(\d*)$/);
      if (gtMatch && mapping[placeholder]) {
        const suffix = gtMatch[1];
        const GTKey = suffix ? `GT${suffix}` : 'GT';
        if (!normalizedPlaceholders.includes(GTKey) && !mapping[GTKey]) {
          const gtMapping = mapping[placeholder];
          const nameKey = suffix ? `Name${suffix}` : 'Name';
          let targetGroup = gtMapping.group;
          let targetSubgroup = gtMapping.subgroup;

          if (mapping[nameKey]) {
            targetGroup = mapping[nameKey].group;
            targetSubgroup = mapping[nameKey].subgroup;
          }

          mapping[GTKey] = {type: 'select', options: ['Ông', 'Bà'], defaultValue: 'Ông', label: 'Giới tính',
            group: targetGroup, subgroup: targetSubgroup, subgroupLabel: mapping[nameKey]?.subgroupLabel || gtMapping.subgroupLabel,
            required: true
          };
        }
      }
    });
  }
  const loaiDatFields = Object.keys(mapping).filter(k => k.includes('MDSD_dat') || k.includes('SD'));
  if (loaiDatFields.length > 0) {}
  return mapping;
}

function getGroupLabels(config) {
  if (!config || !config.groups) return {};
  const labels = {};
  if (Array.isArray(config.groups)) { config.groups.forEach(group => {if (group.id && group.label) {labels[group.id] = group.label;}});} 
  else if (typeof config.groups === 'object') {
    Object.keys(config.groups).forEach(groupId => {labels[groupId] = config.groups[groupId].label || groupId;});
  }
  return labels;
}

function getSubgroupLabels(config) {
  if (!config) return {};
  const labels = {};
  if (config.fieldMappings) {
    config.fieldMappings.forEach(mapping => {
      const { subgroups } = mapping;
      if (Array.isArray(subgroups)) {
        subgroups.forEach(subgroupDef => {
          if (typeof subgroupDef === 'string') {
            labels[subgroupDef] = subgroupDef === 'INFO' ? 'Thông tin' : subgroupDef;
          } else if (typeof subgroupDef === 'object' && subgroupDef.id && subgroupDef.label) {
            labels[subgroupDef.id] = subgroupDef.label;
          }
        });
      }
    });
  }
  if (config.subgroupLabels) { Object.keys(config.subgroupLabels).forEach(subgroupId => {labels[subgroupId] = config.subgroupLabels[subgroupId];});}
  return labels;
}

if (typeof window !== 'undefined') {
  window.loadFolderConfig = loadFolderConfig;
  window.loadBaseConfig = loadBaseConfig;
  window.clearConfigCache = clearConfigCache;
  window.buildPlaceholderMapping = buildPlaceholderMapping;
  window.getGroupLabels = getGroupLabels;
  window.getSubgroupLabels = getSubgroupLabels;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    loadFolderConfig, 
    loadBaseConfig, 
    clearConfigCache, 
    buildPlaceholderMapping, 
    getGroupLabels, 
    getSubgroupLabels
  };
}