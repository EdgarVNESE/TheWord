(function() {
  class PlaceholderDetector {
    detectNewPlaceholders(filePlaceholders, existingConfig) {
      if (!filePlaceholders || !Array.isArray(filePlaceholders)) {
        return {
          newPlaceholders: [],
          existingPlaceholders: [],
          allPlaceholders: []
        };
      }

      const existingPlaceholderNames = this._extractExistingPlaceholderNames(existingConfig);
      const newPlaceholders = [];
      const existingPlaceholders = [];
      const seenBaseNames = new Set();

      filePlaceholders.forEach(placeholder => {
        const baseName = this._extractBaseName(placeholder);
        
        if (existingPlaceholderNames.has(baseName)) {
          existingPlaceholders.push(placeholder);
        } else if (!seenBaseNames.has(baseName)) {
          // Chỉ thêm baseName một lần duy nhất
          newPlaceholders.push(baseName);
          seenBaseNames.add(baseName);
        }
      });

      return {
        newPlaceholders,
        existingPlaceholders,
        allPlaceholders: filePlaceholders,
        hasNewPlaceholders: newPlaceholders.length > 0
      };
    }

    _extractExistingPlaceholderNames(existingConfig) {
      const placeholderNames = new Set();

      if (!existingConfig || !existingConfig.fieldSchemas) {
        return placeholderNames;
      }

      Object.values(existingConfig.fieldSchemas).forEach(schema => {
        if (schema.fields && Array.isArray(schema.fields)) {
          schema.fields.forEach(field => {
            if (field.name) {
              placeholderNames.add(field.name);
            }
          });
        }
      });

      return placeholderNames;
    }

    _extractBaseName(placeholder) {
      return placeholder.replace(/\d+$/, '');
    }

    createFieldDefinition(placeholder, config) {
      const baseName = this._extractBaseName(placeholder);
      
      const fieldDef = {
        name: baseName,
        label: config.label,
        type: config.type,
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
            fieldDef.placeholder = `Nhập ${config.label.toLowerCase()}`;
            break;
          default:
            break;
        }
      }

      if (config.type === 'select') {
        fieldDef.options = [];
      }

      return fieldDef;
    }

    updateConfigWithNewPlaceholders(existingConfig, placeholderConfigs) {
      const updatedConfig = JSON.parse(JSON.stringify(existingConfig));
      const placeholdersBySchema = {};
      Object.entries(placeholderConfigs).forEach(([placeholder, config]) => {
        const schema = config.schema;
        if (!placeholdersBySchema[schema]) {
          placeholdersBySchema[schema] = [];
        }
        placeholdersBySchema[schema].push({ placeholder, config });
      });

      Object.entries(placeholdersBySchema).forEach(([schemaName, placeholders]) => {
        if (!updatedConfig.fieldSchemas[schemaName]) {
          updatedConfig.fieldSchemas[schemaName] = {
            description: this._getSchemaDescription(schemaName),
            applicableTo: this._getDefaultApplicableTo(schemaName),
            fields: []
          };
        }

        placeholders.forEach(({ placeholder, config }) => {
          const baseName = this._extractBaseName(placeholder);
          const existingField = updatedConfig.fieldSchemas[schemaName].fields.find(f => f.name === baseName);
          if (!existingField) {
            const fieldDef = this.createFieldDefinition(placeholder, config);
            updatedConfig.fieldSchemas[schemaName].fields.push(fieldDef);
          }
        });
      });

      return updatedConfig;
    }

    _getSchemaDescription(schemaName) {
      const descriptions = {
        'PersonalInfo': 'Thông tin cá nhân',
        'LandInfo': 'Thông tin đất đai',
        'PageInfo': 'Thông tin trang'
      };
      return descriptions[schemaName] || 'Thông tin';
    }

    _getDefaultApplicableTo(schemaName) {
      const defaults = {
        'PersonalInfo': ['BCN', 'BNCN', 'BCT', 'NCN'],
        'LandInfo': ['LAND'],
        'PageInfo': ['PAGE']
      };
      return defaults[schemaName] || [];
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PlaceholderDetector;
  }
  if (typeof window !== 'undefined') {
    window.PlaceholderDetector = PlaceholderDetector;
  }
})();
