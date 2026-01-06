const path = require("path");
const fs = require("fs");

class ConfigService {
  constructor(getConfigDir) {
    this.getConfigDir = getConfigDir;
  }

  loadMainConfig() {
    const configDir = this.getConfigDir();
    const configPath = path.join(configDir, "config.json");
    
    if (!fs.existsSync(configPath)) {
      return null;
    }
    
    const configData = fs.readFileSync(configPath, 'utf8');
    return JSON.parse(configData);
  }

  loadAddresses() {
    const addressPath = path.join(__dirname, "..", "..", "data", "address.json");
    
    if (!fs.existsSync(addressPath)) {
      return [];
    }
    
    const data = fs.readFileSync(addressPath, "utf8");
    return JSON.parse(data);
  }

  readFolderConfig(folderPath) {
    const configPath = path.join(folderPath, "config.json");
    
    if (!fs.existsSync(configPath)) {
      return null;
    }
    
    const data = fs.readFileSync(configPath, "utf8");
    return JSON.parse(data);
  }

  writeFolderConfig(folderPath, config) {
    const configPath = path.join(folderPath, "config.json");
    const formattedConfig = this.formatConfig(config);
    fs.writeFileSync(configPath, formattedConfig, "utf8");
  }

  backupFolderConfig(folderPath) {
    const configPath = path.join(folderPath, "config.json");
    
    if (!fs.existsSync(configPath)) {
      return null;
    }
    
    const timestamp = Date.now();
    const backupPath = path.join(folderPath, `config.backup.${timestamp}.json`);
    fs.copyFileSync(configPath, backupPath);
    
    return backupPath;
  }

  restoreFolderConfig(backupPath, folderPath) {
    if (!fs.existsSync(backupPath)) {
      throw new Error('Không tìm thấy file backup');
    }
    
    const configPath = path.join(folderPath, "config.json");
    fs.copyFileSync(backupPath, configPath);
  }

  formatConfig(obj, indent = 0) {
    const spaces = '  '.repeat(indent);
    const nextSpaces = '  '.repeat(indent + 1);

    if (Array.isArray(obj)) {
      if (obj.length === 0) return '[]';

      const isPrimitiveArray = obj.every(item =>
        typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean' || item === null
      );

      if (isPrimitiveArray) {
        return JSON.stringify(obj);
      }

      const isCompactArray = obj.every(item => {
        if (typeof item !== 'object' || item === null || Array.isArray(item)) return false;
        const values = Object.values(item);
        const hasNestedStructure = values.some(v =>
          (typeof v === 'object' && v !== null && !Array.isArray(v)) ||
          (Array.isArray(v) && v.length > 0 && typeof v[0] === 'object')
        );
        return !hasNestedStructure;
      });

      if (isCompactArray) {
        const items = obj.map(item => nextSpaces + JSON.stringify(item)).join(',\n');
        return '[\n' + items + '\n' + spaces + ']';
      } else {
        const items = obj.map(item => nextSpaces + this.formatConfig(item, indent + 1)).join(',\n');
        return '[\n' + items + '\n' + spaces + ']';
      }
    } else if (typeof obj === 'object' && obj !== null) {
      const keys = Object.keys(obj);
      if (keys.length === 0) return '{}';

      const items = keys.map(key => {
        const value = obj[key];
        const formattedValue = this.formatConfig(value, indent + 1);
        return `${nextSpaces}"${key}": ${formattedValue}`;
      }).join(',\n');

      return '{\n' + items + '\n' + spaces + '}';
    } else {
      return JSON.stringify(obj);
    }
  }
}

module.exports = ConfigService;
