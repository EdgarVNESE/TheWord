const path = require("path");
const fs = require("fs");

class StorageService {
  constructor(getConfigDir, getUserDataPath) {
    this.getConfigDir = getConfigDir;
    this.getUserDataPath = getUserDataPath;
  }

  getStorageFilePath() {
    const userDataPath = this.getUserDataPath();
    const storageDir = path.join(userDataPath, 'storage');
    
    if (!fs.existsSync(storageDir)) {
      fs.mkdirSync(storageDir, { recursive: true, mode: 0o755 });
    }
    
    return path.join(storageDir, 'session_storage.json');
  }

  // Local storage operations
  readLocalStorage() {
    const configDir = this.getConfigDir();
    const userLocalStoragePath = path.join(configDir, "local_storage.json");

    if (fs.existsSync(userLocalStoragePath)) {
      const data = fs.readFileSync(userLocalStoragePath, 'utf8');
      return JSON.parse(data);
    }

    // Try default path
    const defaultPath = path.join(__dirname, "..", "..", "renderer", "config", "local_storage.json");
    if (fs.existsSync(defaultPath)) {
      const defaultData = fs.readFileSync(defaultPath, 'utf8');
      
      // Copy to user config dir
      if (!fs.existsSync(configDir)) {
        fs.mkdirSync(configDir, { recursive: true });
      }
      fs.writeFileSync(userLocalStoragePath, defaultData, 'utf8');
      
      return JSON.parse(defaultData);
    }

    return { saved_people: [], label_config: {} };
  }

  writeLocalStorage(data) {
    const configDir = this.getConfigDir();
    
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
    
    const localStoragePath = path.join(configDir, "local_storage.json");
    fs.writeFileSync(localStoragePath, JSON.stringify(data, null, 2), 'utf8');
  }

  // Session storage operations
  readSessionStorage() {
    const filePath = this.getStorageFilePath();
    
    if (!fs.existsSync(filePath)) {
      return {};
    }
    
    const fileContent = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(fileContent);
  }

  writeSessionStorage(data) {
    const filePath = this.getStorageFilePath();
    const jsonString = JSON.stringify(data, null, 2);
    const tempPath = filePath + '.tmp';

    // Write to temp file first for atomic operation
    fs.writeFileSync(tempPath, jsonString, 'utf8');
    
    if (!fs.existsSync(tempPath)) {
      throw new Error('Failed to write temp file');
    }

    fs.renameSync(tempPath, filePath);
    
    if (!fs.existsSync(filePath)) {
      throw new Error('Failed to rename temp file to final file');
    }
  }

  exportStorage(exportPath) {
    const filePath = this.getStorageFilePath();
    
    if (!fs.existsSync(filePath)) {
      throw new Error('Storage file not found');
    }
    
    fs.copyFileSync(filePath, exportPath);
    return exportPath;
  }

  importStorage(importPath) {
    const fileContent = fs.readFileSync(importPath, 'utf8');
    const data = JSON.parse(fileContent);
    const filePath = this.getStorageFilePath();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return data;
  }
}

module.exports = StorageService;
