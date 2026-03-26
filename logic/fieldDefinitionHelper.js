function createFieldDefinition(placeholder, config) {
  const baseName = placeholder.replace(/\d+$/, '');
  
  const fieldDef = {
    name: baseName,
    label: config.label,
    type: config.type,
    order: config.order || 999,
    required: config.required !== undefined ? config.required : true
  };
  
  if (config.placeholder && config.placeholder.trim() !== '') {
    fieldDef.placeholder = config.placeholder;
  }
  if (config.useDotPlaceholder) {
    fieldDef.dotPlaceholder = '........................';
  }
  if (!fieldDef.placeholder) {
    switch (config.type) {
      case 'text':
      case 'textarea':
      case 'number':
        break;
    }
  }
  if (config.type === 'select' || config.type === 'select-or-textarea') {
    fieldDef.options = config.options || [];
  }
  
  return fieldDef;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createFieldDefinition };
}
if (typeof window !== 'undefined') {
  window.FieldDefinitionHelper = { createFieldDefinition };
}
