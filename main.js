const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const crypto = require("crypto");
const mammoth = require("mammoth");
const { generateDocx } = require("./logic/generate");
const { getPlaceholders } = require("./logic/placeholder");
const { createFieldDefinition } = require("./logic/fieldDefinitionHelper");
const StorageAdapter = require("./logic/storageAdapter");
const SearchAPI = require("./logic/searchAPI");
const ENCRYPTION_KEY = 'TheWord2026SecretKey!@#$%^&*()NG';
const ENCRYPTION_IV_LENGTH = 16;

let storageAdapter = null;
let searchAPI = null;

function encryptData(data) {
  const iv = crypto.randomBytes(ENCRYPTION_IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
  let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

function decryptData(encryptedData) {
  const parts = encryptedData.split(':');
  const iv = Buffer.from(parts[0], 'hex');
  const encrypted = parts[1];
  const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return JSON.parse(decrypted);
}

function decodePathIfNeeded(inputPath) {
  try {
    if (inputPath && inputPath.includes('%')) {return decodeURIComponent(inputPath);}
    return inputPath;
  } catch (error) {
    return inputPath;
  }
}

function getTemplatesDir() {
  if (app.isPackaged) {
    const installDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord');
    return path.join(installDir, 'templates');
  } else {
    return path.join(__dirname, 'templates');
  }
}

function getConfigDir() {return path.join(__dirname, 'renderer', 'config');}
function getLocalStoragePath() {
  if (app.isPackaged) {
    const userDataDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord', 'user-data');
    return path.join(userDataDir, 'local_storage.json');
  } else {
    return path.join(__dirname, 'renderer', 'config', 'local_storage.json');
  }
}

function getLandPriceStoragePath() {
  if (app.isPackaged) {
    const userDataDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord', 'user-data');
    return path.join(userDataDir, 'land_prices.json');
  } else {
    return path.join(__dirname, 'renderer', 'config', 'land_prices.json');
  }
}

function getMeasurementPriceStoragePath() {
  if (app.isPackaged) {
    const userDataDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord', 'user-data');
    return path.join(userDataDir, 'measurement_prices.json');
  } else {
    return path.join(__dirname, 'renderer', 'config', 'measurement_prices.json');
  }
}

function getAddressStoragePath() {
  if (app.isPackaged) {
    const userDataDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord', 'user-data');
    return path.join(userDataDir, 'address.json');
  } else {
    return path.join(__dirname, 'renderer', 'config', 'address.json');
  }
}

function getBaseConfigPath() {
  if (app.isPackaged) {
    const userDataDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord', 'user-data');
    return path.join(userDataDir, 'baseConfig.json');
  } else {
    return path.join(__dirname, 'renderer', 'config', 'baseConfig.json');
  }
}

function ensureBaseConfig() {
  const baseConfigPath = getBaseConfigPath();
  const baseConfigDir = path.dirname(baseConfigPath);
  if (!fs.existsSync(baseConfigDir)) {fs.mkdirSync(baseConfigDir, { recursive: true });}
  if (!fs.existsSync(baseConfigPath)) {
    let sourceConfigPath;
    if (app.isPackaged) {
      sourceConfigPath = path.join(process.resourcesPath, 'app.asar', 'renderer', 'config', 'baseConfig.json');
      if (!fs.existsSync(sourceConfigPath)) {
        sourceConfigPath = path.join(process.resourcesPath, 'renderer', 'config', 'baseConfig.json');
      }
    } else {
      sourceConfigPath = path.join(__dirname, 'renderer', 'config', 'baseConfig.json');
    }
    if (fs.existsSync(sourceConfigPath)) {
      fs.copyFileSync(sourceConfigPath, baseConfigPath);
    } else {}
  }
}

function ensureTemplatesDir() {
  const templatesDir = getTemplatesDir();
  const installDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord');
  const resourceTemplatesDir = path.join(installDir, 'resources', 'templates');
  if (!fs.existsSync(templatesDir)) {fs.mkdirSync(templatesDir, { recursive: true });}
  if (app.isPackaged && fs.existsSync(resourceTemplatesDir)) {
    const userTemplatesEmpty = fs.readdirSync(templatesDir).length === 0;
    if (userTemplatesEmpty) {
      copyFolderRecursive(resourceTemplatesDir, templatesDir);
    } else {
      mergeTemplates(resourceTemplatesDir, templatesDir);
    }
    try {
      deleteFolderRecursive(resourceTemplatesDir);
    } catch (err) {}
  }
  return templatesDir;
}

function mergeTemplates(sourceDir, targetDir) {
  const sourceFolders = fs.readdirSync(sourceDir);
  for (const folder of sourceFolders) {
    const sourceFolderPath = path.join(sourceDir, folder);
    const targetFolderPath = path.join(targetDir, folder);
    if (!fs.statSync(sourceFolderPath).isDirectory()) continue;
    if (!fs.existsSync(targetFolderPath)) {
      copyFolderRecursive(sourceFolderPath, targetFolderPath);
    } else {
      const sourceConfigPath = path.join(sourceFolderPath, 'config.json');
      const targetConfigPath = path.join(targetFolderPath, 'config.json');
      if (fs.existsSync(sourceConfigPath)) {mergeConfigJson(sourceConfigPath, targetConfigPath);}
      const sourceFiles = fs.readdirSync(sourceFolderPath);
      for (const file of sourceFiles) {
        if (file.endsWith('.docx')) {
          const sourceFilePath = path.join(sourceFolderPath, file);
          const targetFilePath = path.join(targetFolderPath, file);
          if (!fs.existsSync(targetFilePath)) {fs.copyFileSync(sourceFilePath, targetFilePath);}
        }
      }
    }
  }
}

function mergeConfigJson(sourcePath, targetPath) {
  try {
    const newConfig = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
    if (!fs.existsSync(targetPath)) {
      fs.copyFileSync(sourcePath, targetPath);
      return;
    }
    const oldConfig = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
    const mergedConfig = deepMergeConfig(oldConfig, newConfig);
    fs.writeFileSync(targetPath, formatConfig(mergedConfig), 'utf8');
  } catch (err) {}
}

function formatConfig(obj, indent = 0) {
  const spaces = '  '.repeat(indent);
  const nextSpaces = '  '.repeat(indent + 1);
  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]';
    const isPrimitiveArray = obj.every(item => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean' || item === null);
    if (isPrimitiveArray) {return JSON.stringify(obj);}
    const isCompactArray = obj.every(item => {
      if (typeof item !== 'object' || item === null || Array.isArray(item)) return false;
      const values = Object.values(item);
      const hasNestedStructure = values.some(v => (typeof v === 'object' && v !== null && !Array.isArray(v)) ||(Array.isArray(v) && v.length > 0 && typeof v[0] === 'object'));
      return !hasNestedStructure;
    });
    if (isCompactArray) {
      const items = obj.map(item => nextSpaces + JSON.stringify(item)).join(',\n');
      return '[\n' + items + '\n' + spaces + ']';
    } else {
      const items = obj.map(item => nextSpaces + formatConfig(item, indent + 1)).join(',\n');
      return '[\n' + items + '\n' + spaces + ']';
    }
  } else if (typeof obj === 'object' && obj !== null) {
    const keys = Object.keys(obj);
    if (keys.length === 0) return '{}';
    const items = keys.map(key => {
      const value = obj[key];
      const formattedValue = formatConfig(value, indent + 1);
      return `${nextSpaces}"${key}": ${formattedValue}`;
    }).join(',\n');
    return '{\n' + items + '\n' + spaces + '}';
  } else {
    return JSON.stringify(obj);
  }
}

function deepMergeConfig(oldObj, newObj) {
  const result = JSON.parse(JSON.stringify(oldObj));
  for (const key in newObj) {
    if (!(key in result)) {
      result[key] = JSON.parse(JSON.stringify(newObj[key]));
    } else if (Array.isArray(newObj[key]) && Array.isArray(result[key])) {
      result[key] = mergeArrays(result[key], newObj[key]);
    } else if (typeof newObj[key] === 'object' && newObj[key] !== null && typeof result[key] === 'object' && result[key] !== null &&
               !Array.isArray(newObj[key])) {
      result[key] = deepMergeConfig(result[key], newObj[key]);
    }
  }
  return result;
}

function mergeArrays(oldArr, newArr) {
  if (newArr.length > 0 && typeof newArr[0] === 'object' && newArr[0] !== null) {
    const idKey = newArr[0].id !== undefined ? 'id' : (newArr[0].name !== undefined ? 'name' : null);
    if (idKey) {
      const oldMap = new Map(oldArr.map(item => [item[idKey], item]));
      const newMap = new Map(newArr.map(item => [item[idKey], item]));
      const result = oldArr.map(oldItem => {
        const newItem = newMap.get(oldItem[idKey]);
        if (newItem) {return deepMergeConfig(oldItem, newItem);}
        return oldItem;
      });
      for (const newItem of newArr) {if (!oldMap.has(newItem[idKey])) {result.push(newItem);}}
      return result;
    }
  }
  return oldArr;
}

function ensureLocalStorage() {
  const localStoragePath = getLocalStoragePath();
  const localStorageDir = path.dirname(localStoragePath);
  if (!fs.existsSync(localStorageDir)) {fs.mkdirSync(localStorageDir, { recursive: true });}
  if (!fs.existsSync(localStoragePath)) {
    const defaultPath = path.join(__dirname, 'renderer', 'config', 'local_storage.json');
    if (fs.existsSync(defaultPath)) {
      fs.copyFileSync(defaultPath, localStoragePath);
    } else {
      fs.writeFileSync(localStoragePath, JSON.stringify({ saved_people: [] }, null, 2), 'utf8');
    }
  }
  return localStoragePath;
}

function ensureLandPriceStorage() {
  const landPricePath = getLandPriceStoragePath();
  const landPriceDir = path.dirname(landPricePath);
  if (!fs.existsSync(landPriceDir)) {fs.mkdirSync(landPriceDir, { recursive: true });}
  if (!fs.existsSync(landPricePath)) {
    const defaultPath = path.join(__dirname, 'renderer', 'config', 'land_prices.json');
    if (fs.existsSync(defaultPath)) {
      fs.copyFileSync(defaultPath, landPricePath);
    } else {
      fs.writeFileSync(landPricePath, JSON.stringify([], null, 2), 'utf8');
    }
  }
  return landPricePath;
}

function ensureMeasurementPriceStorage() {
  const measurementPricePath = getMeasurementPriceStoragePath();
  const measurementPriceDir = path.dirname(measurementPricePath);
  if (!fs.existsSync(measurementPriceDir)) {fs.mkdirSync(measurementPriceDir, { recursive: true });}
  if (!fs.existsSync(measurementPricePath)) {
    const defaultPath = path.join(__dirname, 'renderer', 'config', 'measurement_prices.json');
    if (fs.existsSync(defaultPath)) {
      fs.copyFileSync(defaultPath, measurementPricePath);
    } else {
      fs.writeFileSync(measurementPricePath, JSON.stringify({ areas: [] }, null, 2), 'utf8');
    }
  }
  return measurementPricePath;
}

function ensureAddressStorage() {
  const addressPath = getAddressStoragePath();
  const addressDir = path.dirname(addressPath);
  if (!fs.existsSync(addressDir)) {fs.mkdirSync(addressDir, { recursive: true });}
  if (!fs.existsSync(addressPath)) {
    let defaultPath;
    if (app.isPackaged) {
      defaultPath = path.join(process.resourcesPath, 'app.asar', 'renderer', 'config', 'address.json');
      if (!fs.existsSync(defaultPath)) {
        defaultPath = path.join(process.resourcesPath, 'renderer', 'config', 'address.json');
      }
    } else {
      defaultPath = path.join(__dirname, 'renderer', 'config', 'address.json');
    }
    if (fs.existsSync(defaultPath)) {
      fs.copyFileSync(defaultPath, addressPath);
    } else {
      fs.writeFileSync(addressPath, JSON.stringify([], null, 2), 'utf8');
    }
  }
  return addressPath;
}

function copyFolderRecursive(source, target) {
  if (!fs.existsSync(target)) {fs.mkdirSync(target, { recursive: true });}
  const files = fs.readdirSync(source);
  files.forEach(file => {
    const sourcePath = path.join(source, file);
    const targetPath = path.join(target, file);
    if (fs.statSync(sourcePath).isDirectory()) {
      copyFolderRecursive(sourcePath, targetPath);
    } else {
      fs.copyFileSync(sourcePath, targetPath);
    }
  });
}

function deleteFolderRecursive(folderPath) {
  if (!fs.existsSync(folderPath)) {return;}
  const files = fs.readdirSync(folderPath);
  files.forEach(file => {
    const filePath = path.join(folderPath, file);
    if (fs.statSync(filePath).isDirectory()) {
      deleteFolderRecursive(filePath);
    } else {
      fs.unlinkSync(filePath);
    }
  });
  fs.rmdirSync(folderPath);
}

function cleanupTempFiles() {
  try {
    const tempDir = os.tmpdir();
    const previewDir = path.join(tempDir, 'theword_preview');
    if (fs.existsSync(previewDir)) {
      try {
        deleteFolderRecursive(previewDir);
      } catch (err) {}
    }
    const tempFiles = fs.readdirSync(tempDir);
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000;
    for (const file of tempFiles) {
      if (file.startsWith('preview_') && file.endsWith('.docx')) {
        try {
          const filePath = path.join(tempDir, file);
          const stats = fs.statSync(filePath);
          if (now - stats.mtimeMs > maxAge) {fs.unlinkSync(filePath);}
        } catch (err) {}
      }
      if (file.endsWith('.tmp.json')) {
        try {
          const filePath = path.join(tempDir, file);
          const stats = fs.statSync(filePath);
          if (now - stats.mtimeMs > maxAge) {fs.unlinkSync(filePath);}
        } catch (err) {}
      }
    }
  } catch (error) {}
}

let mainWindow = null;
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 900,
    icon: path.join(__dirname, 'icon.ico'),
    autoHideMenuBar: true,
    frame: true,
    show: false,
    titleBarStyle: 'default',
    webPreferences: { 
      nodeIntegration: true, 
      contextIsolation: false
    },
  });
  mainWindow.once('ready-to-show', () => {mainWindow.show();});
  mainWindow.loadFile("index.html");
  mainWindow.webContents.session.webSecurity = false;
  mainWindow.on('closed', () => {mainWindow = null;});
}

ipcMain.handle("land-price-read", async () => {
  try {
    const filePath = getLandPriceStoragePath();
    const fileDir = path.dirname(filePath);
    if (!fs.existsSync(fileDir)) {fs.mkdirSync(fileDir, { recursive: true });}
    if (!fs.existsSync(filePath)) {return { success: true, data: [] };}
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(fileContent);
    return { success: true, data: data };
  } catch (error) {
    return { success: false, error: error.message, data: [] };
  }
});

ipcMain.handle("land-price-write", async (event, data) => {
  try {
    const filePath = getLandPriceStoragePath();
    const fileDir = path.dirname(filePath);
    if (!fs.existsSync(fileDir)) {fs.mkdirSync(fileDir, { recursive: true });}
    const jsonString = JSON.stringify(data, null, 2);
    fs.writeFileSync(filePath, jsonString, 'utf8');
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("measurement-price-read", async () => {
  try {
    const filePath = getMeasurementPriceStoragePath();
    const fileDir = path.dirname(filePath);
    if (!fs.existsSync(fileDir)) {fs.mkdirSync(fileDir, { recursive: true });}
    if (!fs.existsSync(filePath)) {
      const defaultData = { areas: [] };
      fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2), 'utf-8');
      return defaultData;
    }
    const fileContent = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(fileContent);
  } catch (error) {
    console.error('Error reading measurement price data:', error);
    return { areas: [] };
  }
});

ipcMain.handle("measurement-price-write", async (event, data) => {
  try {
    const filePath = getMeasurementPriceStoragePath();
    const fileDir = path.dirname(filePath);
    if (!fs.existsSync(fileDir)) {fs.mkdirSync(fileDir, { recursive: true });}
    const jsonString = JSON.stringify(data, null, 2);
    fs.writeFileSync(filePath, jsonString, 'utf8');
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("address-read", async () => {
  try {
    const filePath = getAddressStoragePath();
    const fileDir = path.dirname(filePath);
    if (!fs.existsSync(fileDir)) {fs.mkdirSync(fileDir, { recursive: true });}
    if (!fs.existsSync(filePath)) {ensureAddressStorage();}
    const fileContent = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(fileContent);
  } catch (error) {
    console.error('Error reading address data:', error);
    return [];
  }
});

ipcMain.handle("address-write", async (event, data) => {
  try {
    const filePath = getAddressStoragePath();
    const fileDir = path.dirname(filePath);
    if (!fs.existsSync(fileDir)) {fs.mkdirSync(fileDir, { recursive: true });}
    const formattedData = data.map(province => {
      const wards = province.wards.map(ward => {
        const villages = ward.villages.length === 0 ? '[]' : JSON.stringify(ward.villages);
        return `{"name": ${JSON.stringify(ward.name)}, "villages": ${villages}}`;
      }).join(',\n      ');
      return `  {\n    "name": ${JSON.stringify(province.name)},\n    "wards": [\n      ${wards}\n    ]\n  }`;
    }).join(',\n');
    const jsonString = `[\n${formattedData}\n]`;
    fs.writeFileSync(filePath, jsonString, 'utf8');
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("save-excel-dialog", async (event, defaultFileName) => {
  try {
    const result = await dialog.showSaveDialog({
      title: 'Nơi lưu file Excel',
      defaultPath: defaultFileName,
      filters: [
        { name: 'Excel Files', extensions: ['xlsx'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });
    return {filePath: result.filePath, canceled: result.canceled};
    } catch (error) {
      return {filePath: null, canceled: true, error: error.message};
    }
});

ipcMain.handle("save-excel-file", async (event, filePath, bufferArray) => {
  try {
    const buffer = Buffer.from(bufferArray);
    fs.writeFileSync(filePath, buffer);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

app.whenReady().then(() => {
  ensureTemplatesDir();
  ensureLocalStorage();
  ensureLandPriceStorage();
  ensureMeasurementPriceStorage();
  ensureAddressStorage();
  ensureBaseConfig();
  cleanupTempFiles();
  migrateStorageFromRoaming(); // Chuyển dữ liệu từ Roaming sang Local
  initializeStorage();
  createWindow();
});

app.on('before-quit', async (event) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app-before-quit');
    event.preventDefault();
    setTimeout(() => {
      if (storageAdapter) {
        storageAdapter.close();
      }
      app.exit(0);
    }, 500);
  }
});

ipcMain.handle("get-templates-root", async () => {return path.dirname(getTemplatesDir());});
ipcMain.handle("get-templates", async () => {
  try {
    const templatesDir = ensureTemplatesDir();
    const items = fs.readdirSync(templatesDir);
    const folders = [];
    for (const item of items) {
      const itemPath = path.join(templatesDir, item);
      const stat = fs.statSync(itemPath);
      if (stat.isDirectory()) {
        const filesInFolder = fs.readdirSync(itemPath).filter(f => f.endsWith(".docx")); 
        folders.push({name: item, fileCount: filesInFolder.length, files: filesInFolder});
      }
    }
    return folders;
  } catch (err) {
    return [];
  }
});

ipcMain.handle("save-temp-file", async (event, { buffer, fileName }) => {
  try {
    const tempDir = os.tmpdir();
    const tempPath = path.join(tempDir, fileName);
    fs.writeFileSync(tempPath, Buffer.from(buffer));
    return tempPath;
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("delete-temp-file", async (event, filePath) => {
  try {
    if (fs.existsSync(filePath)) {fs.unlinkSync(filePath);}
    const tempDir = path.join(os.tmpdir(), 'theword_ocr');
    if (fs.existsSync(tempDir)) {
      const files = fs.readdirSync(tempDir);
      if (files.length === 0) {fs.rmdirSync(tempDir);}
    }
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("load-main-config", async () => {
  try {
    const configDir = getConfigDir();
    const configPath = path.join(configDir, "config.json");
    if (!fs.existsSync(configPath)) {return null;}
    const configData = fs.readFileSync(configPath, 'utf8');
    const config = JSON.parse(configData);
    return config;
  } catch (err) {
    return null;
  }
});

ipcMain.handle("check-folder-exists", async (event, folderPath) => {
  try {
    const exists = fs.existsSync(folderPath);
    return exists;
  } catch (err) {
    return false;
  }
});

ipcMain.handle("check-file-exists", async (event, filePath) => {
  try {
    const exists = fs.existsSync(filePath);
    return exists;
  } catch (err) {
    return false;
  }
});

ipcMain.handle("read-file-content", async (event, filePath) => {
  try {
    if (!fs.existsSync(filePath)) {throw new Error(`File not found: ${filePath}`);}
    const content = fs.readFileSync(filePath, 'utf-8');
    return content;
  } catch (err) {
    throw err;
  }
});

ipcMain.handle("get-files-in-folder", async (event, folderPath) => {
  try {
    if (!fs.existsSync(folderPath)) {return [];}
    const files = fs.readdirSync(folderPath).filter(file => file.endsWith('.docx'));
    return files;  
  } catch (err) {
    return [];
  }
});

ipcMain.handle("get-file-placeholders", async (event, folderPath, fileName) => {
  try {
    if (!fs.existsSync(folderPath)) {return [];}
    const filePath = path.join(folderPath, fileName);
    if (!fs.existsSync(filePath)) {return [];}
    const placeholders = getPlaceholders(filePath);
    return placeholders;
  } catch (err) {
    return [];
  }
});

ipcMain.handle("get-template-placeholders", async (event, folderPath) => {
  try {
    if (!fs.existsSync(folderPath)) {return [];}
    const files = fs.readdirSync(folderPath).filter(file => file.endsWith('.docx'));
    const allPlaceholders = new Set();
    for (const file of files) {
      const filePath = path.join(folderPath, file);
      const placeholders = getPlaceholders(filePath);
      placeholders.forEach(ph => allPlaceholders.add(ph));
    }
    const result = Array.from(allPlaceholders);
    return result;
  } catch (err) {
    return [];
  }
});


ipcMain.handle("export-single-document", async (event, { folderPath, fileName, formData, options }) => {
  try {
    const projectRoot = path.dirname(getTemplatesDir());
    const fullFolderPath = path.join(projectRoot, folderPath);
    const filePath = path.join(fullFolderPath, fileName);
    if (!fs.existsSync(filePath)) {throw new Error(`Không tìm thấy file: ${fileName} trong ${folderPath}`);}
    const defaultFolder = global.lastOutputFolder || app.getPath('downloads');
    const result = await dialog.showSaveDialog({
      title: 'Lưu văn bản',
      defaultPath: path.join(defaultFolder, fileName),
      filters: [
        { name: 'Word Documents', extensions: ['docx'] },
        { name: 'All Files', extensions: ['*'] }
      ],
      properties: ['createDirectory']
    });
    
    if (result.canceled || !result.filePath) {throw new Error('Người dùng đã hủy lưu văn bản');}
    
    const outputPath = result.filePath;
    const outputFolder = path.dirname(outputPath);
    global.lastOutputFolder = outputFolder;
    const generateOptions = options ? {
      phMapping: options.phMapping || {}, 
      visibleSubgroups: options.visibleSubgroups ? new Set(options.visibleSubgroups) : new Set(),
      enabledGroups: options.enabledGroups ? new Set(options.enabledGroups) : new Set()
    } : {};
    await generateDocx(filePath, formData, outputPath, generateOptions);
    if (!fs.existsSync(outputPath)) {throw new Error('Tạo văn bản thất bại');}
    return {
      success: true,
      outputPath: outputPath,
      generatedPath: outputPath, 
      fileName: path.basename(outputPath)
    };    
  } catch (err) {
    return {
      success: false,
      error: err.message
    };
  }
});

ipcMain.handle("read-local-storage", async (event) => {
  try {
    const localStoragePath = getLocalStoragePath();
    const localStorageDir = path.dirname(localStoragePath);
    if (!fs.existsSync(localStorageDir)) {fs.mkdirSync(localStorageDir, { recursive: true });}
    if (fs.existsSync(localStoragePath)) {
      const data = fs.readFileSync(localStoragePath, 'utf8');
      return { success: true, data: JSON.parse(data) };
    }
    const defaultPath = path.join(__dirname, "renderer", "config", "local_storage.json");
    if (fs.existsSync(defaultPath)) {
      const defaultData = fs.readFileSync(defaultPath, 'utf8');
      fs.writeFileSync(localStoragePath, defaultData, 'utf8');
      return { success: true, data: JSON.parse(defaultData) };
    }
    return { success: true, data: { saved_people: [] } };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("write-local-storage", async (event, data) => {
  try {
    const localStoragePath = getLocalStoragePath();
    const localStorageDir = path.dirname(localStoragePath);
    if (!fs.existsSync(localStorageDir)) {fs.mkdirSync(localStorageDir, { recursive: true });}
    fs.writeFileSync(localStoragePath, JSON.stringify(data, null, 2), 'utf8');
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("open-output-folder", async (event, filePath) => {
  try {
    if (!filePath) {
      const outputDir = path.join(__dirname, "output");
      if (fs.existsSync(outputDir)) {
        await shell.openPath(outputDir);
        return { success: true };
      }
      return { success: false, error: 'Output folder not found' };
    }
    const folderPath = path.dirname(filePath);
    if (fs.existsSync(folderPath)) {
      await shell.openPath(folderPath);
      return { success: true };
    } else {
      return { success: false, error: 'Folder not found' };
    }
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("copy-file-to-folder", async (event, { sourcePath, targetFolder, fileName }) => {
  try {
    if (!fs.existsSync(sourcePath)) {throw new Error('Không tìm thấy file nguồn');}
    if (!fs.existsSync(targetFolder)) {fs.mkdirSync(targetFolder, { recursive: true });}
    let targetPath = path.join(targetFolder, fileName);
    let finalFileName = fileName;
    let counter = 1;
    while (fs.existsSync(targetPath)) {
      const ext = path.extname(fileName);
      const name = path.basename(fileName, ext);
      finalFileName = `${name}_${counter}${ext}`;
      targetPath = path.join(targetFolder, finalFileName);
      counter++;
    }
    fs.copyFileSync(sourcePath, targetPath); 
    try {
      fs.unlinkSync(sourcePath);
    } catch (cleanupError) {} 
    return finalFileName;
  } catch (err) {
    throw err;
  }
});

ipcMain.handle("open-file-path", async (event, filePath) => {
  try {
    if (!fs.existsSync(filePath)) {throw new Error('Không tìm thấy file');}
    await shell.openPath(filePath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("delete-file-path", async (event, filePath) => {
  try {
    if (!fs.existsSync(filePath)) {throw new Error('Không tìm thấy file');}
    fs.unlinkSync(filePath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("rename-file", async (event, { oldPath, newPath }) => {
  try {
    if (!fs.existsSync(oldPath)) {throw new Error('Không tìm thấy file cũ');}
    if (oldPath.toLowerCase() !== newPath.toLowerCase() && fs.existsSync(newPath)) {throw new Error('File mới đã tồn tại');}
    fs.renameSync(oldPath, newPath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("read-folder-config", async (event, folderPath) => {
  try {
    const configPath = path.join(folderPath, "config.json");
    if (!fs.existsSync(configPath)) {return null;}
    const data = fs.readFileSync(configPath, "utf8");
    return JSON.parse(data);
  } catch (err) {
    throw new Error(`Không thể đọc config: ${err.message}`);
  }
});

ipcMain.handle("write-folder-config", async (event, folderPath, config) => {
  try {
    const configPath = path.join(folderPath, "config.json");
    const formattedConfig = formatConfig(config);
    fs.writeFileSync(configPath, formattedConfig, "utf8");
    return true;
  } catch (err) {
    throw new Error(`Không thể ghi config: ${err.message}`);
  }
});

ipcMain.handle("backup-folder-config", async (event, folderPath) => {
  try {
    const configPath = path.join(folderPath, "config.json");
    if (!fs.existsSync(configPath)) {return null;}
    const timestamp = Date.now();
    const backupPath = path.join(folderPath, `config.backup.${timestamp}.json`);
    fs.copyFileSync(configPath, backupPath);
    return backupPath;
  } catch (err) {
    throw new Error(`Không thể tạo backup: ${err.message}`);
  }
});

ipcMain.handle("restore-folder-config", async (event, backupPath, folderPath) => {
  try {
    if (!fs.existsSync(backupPath)) {throw new Error('Không tìm thấy file backup');}
    const configPath = path.join(folderPath, "config.json");
    fs.copyFileSync(backupPath, configPath);
    return true;
  } catch (err) {
    throw new Error(`Không thể khôi phục config: ${err.message}`);
  }
});

ipcMain.handle("get-placeholders", async (event, filePath) => {
  try {
    if (!fs.existsSync(filePath)) {return [];}
    const placeholders = getPlaceholders(filePath);
    return placeholders;
  } catch (err) {
    return [];
  }
});

function getStorageFilePath() {
  // Sử dụng AppData\Local thay vì AppData\Roaming để tránh lag khi dữ liệu nhiều
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const userDataPath = path.join(localAppData, 'TheWord');
  const storageDir = path.join(userDataPath, 'storage');
  if (!fs.existsSync(storageDir)) {
    try {
      fs.mkdirSync(storageDir, { recursive: true, mode: 0o755 });
    } catch (error) {
      throw error;
    }
  }
  return path.join(storageDir, 'storage.db');
}

function migrateStorageFromRoaming() {
  try {
    // Đường dẫn cũ (Roaming)
    const oldUserDataPath = app.getPath('userData');
    const oldStorageDir = path.join(oldUserDataPath, 'storage');
    const oldStorageFile = path.join(oldStorageDir, 'storage.db');
    
    // Đường dẫn mới (Local)
    const newStorageFile = getStorageFilePath();
    
    // Nếu file cũ tồn tại và file mới chưa tồn tại, thực hiện migration
    if (fs.existsSync(oldStorageFile) && !fs.existsSync(newStorageFile)) {
      console.log('🔄 Migrating storage from Roaming to Local...');
      
      // Tạo thư mục đích nếu chưa có
      const newStorageDir = path.dirname(newStorageFile);
      if (!fs.existsSync(newStorageDir)) {
        fs.mkdirSync(newStorageDir, { recursive: true });
      }
      
      // Copy file database
      fs.copyFileSync(oldStorageFile, newStorageFile);
      
      // Copy các file backup nếu có
      const oldBackupFiles = fs.readdirSync(oldStorageDir).filter(f => f.startsWith('storage_backup_'));
      for (const backupFile of oldBackupFiles) {
        const oldBackupPath = path.join(oldStorageDir, backupFile);
        const newBackupPath = path.join(newStorageDir, backupFile);
        fs.copyFileSync(oldBackupPath, newBackupPath);
      }
      
      console.log('✅ Storage migration completed successfully');
      
      // Tùy chọn: Xóa file cũ sau khi migration thành công
      // Uncomment dòng dưới nếu muốn tự động xóa file cũ
      // fs.unlinkSync(oldStorageFile);
    }
  } catch (error) {
    console.error('❌ Error during storage migration:', error);
  }
}

function initializeStorage() {
  const dbPath = getStorageFilePath();
  storageAdapter = new StorageAdapter(dbPath);
  if (storageAdapter.db) {
    searchAPI = new SearchAPI(storageAdapter.db);
  }
}

ipcMain.handle("storage-read", async (event, storageType) => {
  try {
    if (!storageAdapter) {initializeStorage();}
    return await storageAdapter.read();
  } catch (error) {
    console.error('❌ Error in storage-read:', error);
    return { success: false, error: error.message, data: {} };
  }
});

ipcMain.handle("storage-write", async (event, storageType, data) => {
  try {
    if (!storageAdapter) {initializeStorage();}
    return await storageAdapter.write(data);
  } catch (error) {
    console.error('❌ Error in storage-write:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("storage-backup", async (event) => {
  try {
    if (!storageAdapter) {initializeStorage();}
    
    const { filePath: savePath } = await dialog.showSaveDialog({
      title: 'Backup Database',
      defaultPath: `theword_backup_${new Date().toISOString().split('T')[0]}.db`,
      filters: [{ name: 'SQLite Database', extensions: ['db'] }]
    });
    
    if (!savePath) {return { success: false, error: 'Cancelled' };}
    return await storageAdapter.backup(savePath);
  } catch (error) {
    console.error('❌ Error in storage-backup:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("storage-clear-all", async (event) => {
  try {
    if (!storageAdapter) {initializeStorage();}
    const communes = await storageAdapter.getAllCommunes();
    let deletedProfiles = 0;
    let deletedGroups = 0;
    
    for (const communeName of communes) {
      const result = await storageAdapter.getProfiles(communeName);
      if (!result.success) {
        console.warn(`⚠️ Failed to get profiles for commune: ${communeName}`);
        continue;
      }
      
      const profiles = result.data || [];
      for (const profile of profiles) {
        const groups = storageAdapter.db.getAllDataGroups(communeName, profile.name);
        deletedGroups += groups.length;
        const deleteResult = await storageAdapter.deleteProfile(communeName, profile.name);
        if (deleteResult.success) {
          deletedProfiles++;
        }
      }
    }
    
    if (storageAdapter.db) {
      const resetSuccess = storageAdapter.db.resetAllSequences();
    }
    
    return { 
      success: true, 
      message: `Đã xóa ${deletedProfiles} profiles và ${deletedGroups} data groups`,
      deletedProfiles,
      deletedGroups
    };
  } catch (error) {
    console.error('❌ Error in storage-clear-all:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("save-data-group", async (event, commune, profile, groupKey, data) => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    // Ensure target profile exists in SQLite
    const profileExists = await storageAdapter.profileExists(commune, profile);
    if (!profileExists) {
      const createResult = await storageAdapter.createProfile(commune, profile);
      if (!createResult.success) {
        console.error(`❌ Failed to create target profile: ${createResult.error}`);
        return { success: false, error: `Failed to create target profile: ${createResult.error}` };
      }
    }
    
    const groupType = groupKey.match(/^([A-Z0-9]+)/)?.[1] || groupKey;
    storageAdapter.db.saveDataGroup(commune, profile, groupKey, groupType, data, true);
    return { success: true };
  } catch (error) {
    console.error('❌ Error in save-data-group handler:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("delete-data-group", async (event, commune, profile, groupKey) => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const result = await storageAdapter.deleteDataGroup(commune, profile, groupKey);
    
    if (result.success) {
    } else {
      console.error(`❌ Failed to delete data group: ${result.error}`);
    }
    
    return result;
  } catch (error) {
    console.error('❌ Error in delete-data-group handler:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("delete-profile", async (event, commune, profile) => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const result = await storageAdapter.deleteProfile(commune, profile);
    if (result.success) {
    } else {
      console.error(`❌ Failed to delete profile: ${result.error}`);
    }
    
    return result;
  } catch (error) {
    console.error('❌ Error in delete-profile handler:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("rename-profile", async (event, commune, oldProfileName, newProfileName) => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const result = await storageAdapter.renameProfile(commune, oldProfileName, newProfileName);
    
    if (result.success) {
    } else {
      console.error(`❌ Failed to rename profile: ${result.error}`);
    }
    
    return result;
  } catch (error) {
    console.error('❌ Error in rename-profile handler:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("move-profile", async (event, fromCommune, profileName, toCommune, newProfileName = null) => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const result = await storageAdapter.moveProfile(fromCommune, profileName, toCommune, newProfileName);
    
    if (result.success) {
      const finalName = newProfileName || profileName;
    } else {
      console.error(`❌ Failed to move profile: ${result.error}`);
    }
    
    return result;
  } catch (error) {
    console.error('❌ Error in move-profile handler:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-all-profiles", async () => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const profiles = await storageAdapter.getAllProfilesStructured();
    return { success: true, data: profiles };
  } catch (error) {
    console.error('❌ Error in get-all-profiles:', error);
    return { success: false, error: error.message, data: {} };
  }
});

ipcMain.handle("get-profile-data", async (event, commune, profileName) => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const data = await storageAdapter.getProfileData(commune, profileName);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Error in get-profile-data:', error);
    return { success: false, error: error.message, data: {} };
  }
});

ipcMain.handle("get-all-communes", async () => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const communes = await storageAdapter.getAllCommunes();
    return { success: true, data: communes };
  } catch (error) {
    console.error('❌ Error in get-all-communes:', error);
    return { success: false, error: error.message, data: [] };
  }
});

ipcMain.handle("get-commune-profiles", async (event, commune) => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const profiles = await storageAdapter.getCommuneProfiles(commune);
    return { success: true, data: profiles };
  } catch (error) {
    console.error('❌ Error in get-commune-profiles:', error);
    return { success: false, error: error.message, data: [] };
  }
});

ipcMain.handle("get-profile-metadata-all", async () => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const metadata = await storageAdapter.getAllProfileMetadata();
    return { success: true, data: metadata };
  } catch (error) {
    console.error('❌ Error in get-profile-metadata-all:', error);
    return { success: false, error: error.message, data: {} };
  }
});

ipcMain.handle("create-profile", async (event, commune, profileName) => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const result = await storageAdapter.createProfile(commune, profileName);
    return result;
  } catch (error) {
    console.error('❌ Error in create-profile:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("update-profile-last-used", async (event, commune, profileName) => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const result = await storageAdapter.updateProfileLastUsed(commune, profileName);
    return result;
  } catch (error) {
    console.error('❌ Error in update-profile-last-used:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("profile-exists", async (event, commune, profileName) => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const exists = await storageAdapter.profileExists(commune, profileName);
    return { success: true, exists };
  } catch (error) {
    console.error('❌ Error in profile-exists:', error);
    return { success: false, error: error.message, exists: false };
  }
});


ipcMain.handle("storage-export", async (event, storageType) => {
  try {
    if (!storageAdapter) {
      initializeStorage();
    }
    
    const { filePath: savePath } = await dialog.showSaveDialog({
      title: `Export ${storageType} storage`,
      defaultPath: `theword_${storageType}_${Date.now()}.twdata`,
      filters: [{ name: 'TheWord Encrypted Data', extensions: ['twdata'] }]
    });
    
    if (!savePath) {
      return { success: false, error: 'Cancelled' };
    }

    // Export from SQLite database instead of memory cache
    console.log('📤 Exporting data from SQLite database...');
    
    // Get all profiles structured data from SQLite
    const profilesData = await storageAdapter.getAllProfilesStructured();
    const profilesMetadata = await storageAdapter.getAllProfileMetadata();
    
    const exportData = {
      theword_profiles: profilesData,
      theword_profiles_metadata: profilesMetadata,
      exportedAt: Date.now(),
      exportedFrom: 'SQLite',
      version: '1.0'
    };
    
    console.log(`📊 Export stats: ${Object.keys(profilesData).length} communes, ${Object.values(profilesData).reduce((total, commune) => total + Object.keys(commune).length, 0)} profiles`);
    
    const encryptedData = encryptData(exportData);
    fs.writeFileSync(savePath, encryptedData, 'utf8');
    
    console.log(`✅ Export completed: ${savePath}`);
    return { success: true, exportPath: savePath };
  } catch (error) {
    console.error('❌ Error in storage-export:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("profile-export", async (event, { profileId, exportData }) => {
  try {
    const { filePath: savePath } = await dialog.showSaveDialog({
      title: `Xuất hồ sơ ${profileId}`,
      defaultPath: `ho_so_${profileId}_${new Date().toISOString().split('T')[0]}.twdata`,
      filters: [{ name: 'TheWord Encrypted Data', extensions: ['twdata'] }]
    });
    if (!savePath) {return { success: false, error: 'Cancelled' };}
    
    const encryptedData = encryptData(exportData);
    fs.writeFileSync(savePath, encryptedData, 'utf8');
    return { success: true, exportPath: savePath };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("storage-import", async (event, storageType) => {
  try {
    const { filePaths } = await dialog.showOpenDialog({
      title: `Import ${storageType} storage`,
      filters: [{ name: 'TheWord Encrypted Data', extensions: ['twdata'] }],
      properties: ['openFile']
    });
    
    if (!filePaths || filePaths.length === 0) {
      return { success: false, error: 'Cancelled' };
    }
    
    const importPath = filePaths[0];
    const encryptedContent = fs.readFileSync(importPath, 'utf8');
    const data = decryptData(encryptedContent);
  
    if (!storageAdapter) {initializeStorage();}
    
    // Import into SQLite database instead of just memory cache
    console.log('📥 Importing data into SQLite database...');
    
    const profiles = data.theword_profiles || {};
    const metadata = data.theword_profiles_metadata || {};
    
    let importedProfiles = 0;
    let importedGroups = 0;
    let skippedProfiles = 0;
    
    // Import each profile into SQLite
    const txn = storageAdapter.db.transaction(() => {
      for (const [communeName, communeProfiles] of Object.entries(profiles)) {
        for (const [profileName, profileData] of Object.entries(communeProfiles)) {
          try {
            // Check if profile already exists
            const existingProfile = storageAdapter.db.getProfile(communeName, profileName);
            
            if (existingProfile) {
              console.log(`⚠️ Profile already exists, skipping: ${communeName}/${profileName}`);
              skippedProfiles++;
              continue;
            }
            
            // Get metadata for this profile
            const profileMetadata = metadata[communeName]?.[profileName] || {};
            const createdAt = profileMetadata.createdAt || Date.now();
            const lastUsed = profileMetadata.lastUsed || 0;
            
            // Create profile in SQLite
            storageAdapter.db.createProfile(communeName, profileName, createdAt, lastUsed);
            importedProfiles++;
            
            // Import all data groups for this profile
            for (const [groupKey, groupData] of Object.entries(profileData)) {
              const groupType = groupKey.match(/^([A-Z0-9]+)/)?.[1] || groupKey;
              storageAdapter.db.saveDataGroup(communeName, profileName, groupKey, groupType, groupData, false);
              importedGroups++;
            }
            
            // Import word file mappings
            const wordFiles = profileMetadata.wordFiles || {};
            for (const [wordFile, placeholders] of Object.entries(wordFiles)) {
              for (const [placeholder, groupKey] of Object.entries(placeholders)) {
                storageAdapter.db.saveWordFileMapping(communeName, profileName, wordFile, placeholder, groupKey);
              }
            }
            
            console.log(`✅ Imported profile: ${communeName}/${profileName} (${Object.keys(profileData).length} groups)`);
          } catch (error) {
            console.error(`❌ Error importing profile ${communeName}/${profileName}:`, error);
            skippedProfiles++;
          }
        }
      }
    });
    
    txn();
    
    console.log(`📊 Import completed: ${importedProfiles} profiles, ${importedGroups} data groups, ${skippedProfiles} skipped`);
    
    // Also update memory cache to reflect changes
    await storageAdapter.write(data);
    
    return { 
      success: true, 
      importedProfiles,
      importedGroups,
      skippedProfiles,
      message: `Import thành công: ${importedProfiles} profiles, ${importedGroups} data groups${skippedProfiles > 0 ? `, ${skippedProfiles} bị bỏ qua (đã tồn tại)` : ''}`
    };
  } catch (error) {
    console.error('❌ Error in storage-import:', error);
    if (error.message.includes('decipher') || error.message.includes('decrypt')) {
      return { success: false, error: 'File không hợp lệ hoặc đã bị hỏng' };
    }
    return { success: false, error: error.message };
  }
});

ipcMain.handle("search-profiles", async (event, query, options) => {
  try {
    if (!searchAPI) {
      return { success: false, error: 'Search API not initialized' };
    }
    const results = searchAPI.searchProfiles(query, options);
    return { success: true, data: results };
  } catch (error) {
    console.error('❌ Error in search-profiles:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("search-people", async (event, query, options) => {
  try {
    if (!searchAPI) {
      return { success: false, error: 'Search API not initialized' };
    }
    const results = searchAPI.searchPeople(query, options);
    return { success: true, data: results };
  } catch (error) {
    console.error('❌ Error in search-people:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("search-by-date-range", async (event, startDate, endDate, options) => {
  try {
    if (!searchAPI) {
      return { success: false, error: 'Search API not initialized' };
    }
    const results = searchAPI.searchByDateRange(startDate, endDate, options);
    return { success: true, data: results };
  } catch (error) {
    console.error('❌ Error in search-by-date-range:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-recent-profiles", async (event, limit, commune) => {
  try {
    if (!searchAPI) {
      return { success: false, error: 'Search API not initialized' };
    }
    const results = searchAPI.getRecentProfiles(limit, commune);
    return { success: true, data: results };
  } catch (error) {
    console.error('❌ Error in get-recent-profiles:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-stats-by-commune", async (event) => {
  try {
    if (!searchAPI) {
      return { success: false, error: 'Search API not initialized' };
    }
    const results = searchAPI.getStatsByCommune();
    return { success: true, data: results };
  } catch (error) {
    console.error('❌ Error in get-stats-by-commune:', error);
    return { success: false, error: error.message };
  }
});

const ocrService = require('./scripts/ocrService');

ipcMain.handle("save-temp-image", async (event, base64Data, side) => {
  try {
    const tempDir = path.join(os.tmpdir(), 'theword_ocr');
    if (!fs.existsSync(tempDir)) {fs.mkdirSync(tempDir, { recursive: true });}
    const fileName = `cccd_${side}_${Date.now()}.png`;
    const filePath = path.join(tempDir, fileName);
    const buffer = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(filePath, buffer);
    return filePath;
  } catch (error) {
    throw new Error(`Failed to save temp image: ${error.message}`);
  }
});

ipcMain.handle("run-ocr", async (event, imagePath, side) => {
  try {
    const imageBuffer = fs.readFileSync(imagePath);
    const result = await ocrService.recognizeImage(imageBuffer, side);
    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("generate-preview", async (event, { folderPath, fileName, formData, options }) => {
  try {
    const projectRoot = path.dirname(getTemplatesDir());
    const fullFolderPath = path.join(projectRoot, folderPath);
    const filePath = path.join(fullFolderPath, fileName);
    if (!fs.existsSync(filePath)) {throw new Error(`Không tìm thấy file: ${fileName} trong ${folderPath}`);}
    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 8);
    const previewFileName = `preview_${timestamp}_${randomId}_${fileName}`;
    const previewPath = path.join(os.tmpdir(), previewFileName);
    const generateOptions = options ? {
      phMapping: options.phMapping || {}, 
      visibleSubgroups: options.visibleSubgroups ? new Set(options.visibleSubgroups) : new Set(),
      enabledGroups: options.enabledGroups ? new Set(options.enabledGroups) : new Set()
    } : {};
    await generateDocx(filePath, formData, previewPath, generateOptions);
    if (!fs.existsSync(previewPath)) {throw new Error('Tạo preview thất bại');}
    
    const result = await mammoth.convertToHtml({ 
      path: previewPath,
      options: {
        styleMap: [
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh", 
          "p[style-name='Heading 3'] => h3:fresh",
          "p[style-name='Title'] => h1.title:fresh",
          "p[style-name='Subtitle'] => h2.subtitle:fresh"
        ]
      }
    });
    
    let html = result.value;
    const messages = result.messages;
    html = html
      .replace(/<p style="text-align: center">/g, '<p class="text-center">')
      .replace(/<strong>/g, '<strong class="bold">')
      .replace(/<table>/g, '<table class="word-table">')
      .replace(/<p>/g, '<p style="margin: 0 0 6pt 0; text-align: justify;">')
      .replace(/<h1>/g, '<h1 style="text-align: center; font-weight: bold; margin: 12pt 0 6pt 0; text-transform: uppercase;">')
      .replace(/<h2>/g, '<h2 style="text-align: center; font-weight: bold; margin: 12pt 0 6pt 0;">')
      .replace(/<h3>/g, '<h3 style="text-align: center; font-weight: bold; margin: 12pt 0 6pt 0;">');
    
    const stats = fs.statSync(previewPath);
    try {
      fs.unlinkSync(previewPath);
    } catch (cleanupError) {}

    return {
      success: true,
      previewPath: null,
      fileName: fileName,
      fileSize: stats.size,
      timestamp: timestamp,
      html: html,
      messages: messages
    };
  } catch (err) {
    return {
      success: false,
      error: err.message
    };
  }
});

ipcMain.handle("delete-preview-file", async (event, filePath) => {
  return { success: true };
});

ipcMain.handle("read-base-config", async () => {
  try {
    const baseConfigPath = getBaseConfigPath();
    if (!fs.existsSync(baseConfigPath)) {
      throw new Error('baseConfig.json not found');
    }
    const content = fs.readFileSync(baseConfigPath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("write-base-config", async (event, placeholderConfigs) => {
  try {
    const baseConfigPath = getBaseConfigPath();
    if (!fs.existsSync(baseConfigPath)) {throw new Error(`baseConfig.json không tồn tại tại: ${baseConfigPath}`);}
    try {
      fs.accessSync(baseConfigPath, fs.constants.W_OK);
    } catch (err) {
      throw new Error(`Không có quyền ghi vào baseConfig.json tại: ${baseConfigPath}`);
    }
    
    const content = fs.readFileSync(baseConfigPath, 'utf-8');
    const config = JSON.parse(content);
    const placeholdersBySchema = {};
    
    Object.entries(placeholderConfigs).forEach(([placeholder, configData]) => {
      const schema = configData.schema;
      if (!schema || schema === '') {throw new Error(`Placeholder "${placeholder}" không có schema. Vui lòng chọn nhóm (PersonalInfo/LegalInfo/LandInfo/AssetInfo/ContractInfo/PageInfo).`);} 
      if (!config.fieldSchemas[schema]) {throw new Error(`Schema "${schema}" không tồn tại trong baseConfig.`);}
      if (!placeholdersBySchema[schema]) {placeholdersBySchema[schema] = [];}
      placeholdersBySchema[schema].push({ placeholder, config: configData });
    });
    
    let hasChanges = false;
    
    Object.entries(placeholdersBySchema).forEach(([schemaName, placeholders]) => {
      const schema = config.fieldSchemas[schemaName];
      const existingFields = schema.fields || [];
      placeholders.forEach(({ placeholder, config: configData }) => {
        const fieldDef = createFieldDefinition(placeholder, configData);
        const exists = existingFields.some(field => field.name === fieldDef.name);
        if (!exists) {
          hasChanges = true;
          existingFields.push(fieldDef);
        }
      });
      
      if (hasChanges) {
        existingFields.sort((a, b) => {
          const orderA = a.order !== undefined ? a.order : 999;
          const orderB = b.order !== undefined ? b.order : 999;
          return orderA - orderB;
        });
        schema.fields = existingFields;
      }
    });
    
    if (hasChanges) {
      const formattedContent = formatConfig(config);
      fs.writeFileSync(baseConfigPath, formattedContent, 'utf-8');
    }
    return { success: true };
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("delete-field-from-base-config", async (event, { schemaName, fieldName }) => {
  try {
    const baseConfigPath = getBaseConfigPath();
    const content = fs.readFileSync(baseConfigPath, 'utf-8');
    const config = JSON.parse(content);
    if (!config.fieldSchemas || !config.fieldSchemas[schemaName]) {throw new Error(`Schema "${schemaName}" not found in baseConfig`);}
    const schema = config.fieldSchemas[schemaName];
    const fieldIndex = schema.fields.findIndex(f => f.name === fieldName);
    if (fieldIndex === -1) {throw new Error(`Field "${fieldName}" not found in schema "${schemaName}"`);}
    schema.fields.splice(fieldIndex, 1);
    fs.writeFileSync(baseConfigPath, formatConfig(config), 'utf-8');
    
    return { success: true };
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("update-field-options", async (event, { fieldName, options }) => {
  try {
    if (!fieldName) {throw new Error('Field name is required');}
    
    const baseConfigPath = getBaseConfigPath();
    const content = fs.readFileSync(baseConfigPath, 'utf-8');
    const config = JSON.parse(content);
    let fieldFound = false;
    
    for (const schemaName in config.fieldSchemas) {
      const schema = config.fieldSchemas[schemaName];
      const field = schema.fields?.find(f => f.name === fieldName);
      
      if (field) {
        field.options = options;
        fieldFound = true;
        break;
      }
    }
    
    if (!fieldFound) {throw new Error(`Field "${fieldName}" not found in baseConfig`);}
    fs.writeFileSync(baseConfigPath, formatConfig(config), 'utf-8');
    return { success: true };
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("write-json-file", async (event, { path: filePath, data }) => {
  try {
    if (!filePath) {throw new Error('File path is required');}
    const fullPath = path.isAbsolute(filePath) 
      ? filePath 
      : path.join(__dirname, filePath);

    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {fs.mkdirSync(dir, { recursive: true });}
    
    const jsonContent = JSON.stringify(data, null, 2);
    fs.writeFileSync(fullPath, jsonContent, 'utf-8');
    return { success: true, path: fullPath };
  } catch (error) {
    console.error('Error writing JSON file:', error);
    throw error;
  }
});

app.on('will-quit', async () => {
  await ocrService.terminate();
  try {
    const tmpDir = os.tmpdir();
    const files = fs.readdirSync(tmpDir);
    files.forEach(file => {
      if (file.endsWith('.tmp.ico')) {
        try {
          fs.unlinkSync(path.join(tmpDir, file));
        } catch (err) {}
      }
    });
  } catch (err) {}
});

ipcMain.handle("export-profiles-to-excel", async (event, { commune, folderName, fileName, profiles, placeholders }) => {
  try {
    const ExcelJS = require('exceljs');
    const { processFormDataForExport } = require('./logic/generate.js');
    
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Danh sách hồ sơ');
    const headers = ['STT', ...placeholders.map(p => p.label)];
    const headerRow = worksheet.addRow(headers);
    
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD3D3D3' }
    };
    headerRow.alignment = {
      wrapText: true,
      vertical: 'middle',
      horizontal: 'center'
    };
    headerRow.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });
    
    const defaultAlignment = {
      wrapText: true,
      vertical: 'middle',
      horizontal: 'center'
    };
    
    const defaultBorder = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };
    
    profiles.forEach((profile, index) => {
      const processedData = processFormDataForExport(profile.data);
      const rowData = [index + 1];
      placeholders.forEach((placeholder) => {
        let value = processedData[placeholder.name];
        
        if (value === null || value === undefined) {
          value = '';
        } else if (typeof value === 'object') {
          if (value.value !== undefined) {
            value = String(value.value);
          } else if (Array.isArray(value)) {
            value = value.map(v => {
              if (typeof v === 'object' && v.value !== undefined) {return v.value;}
              return v;
            }).join(', ');
          } else {
            const keys = Object.keys(value);
            if (keys.length === 1 && value[keys[0]]) {
              value = String(value[keys[0]]);
            } else {
              value = JSON.stringify(value);
            }
          }
        } else {
          value = String(value);
        }
        rowData.push(value);
      });
      const row = worksheet.addRow(rowData);
      row.alignment = defaultAlignment;
      row.eachCell((cell) => {
        cell.border = defaultBorder;
      });
    });
    
    worksheet.columns.forEach((column, index) => {
      let maxLength = headers[index] ? headers[index].length : 10;
      column.eachCell({ includeEmpty: false }, (cell) => {
        const cellValue = cell.value ? String(cell.value) : '';
        if (cellValue.length > maxLength) {maxLength = cellValue.length;}
      });
      column.width = Math.min(maxLength + 2, 50);
    });
    
    const fileNameWithoutExt = path.basename(fileName, '.docx');
    const defaultFileName = `${commune}_${fileNameWithoutExt}_${new Date().toISOString().split('T')[0]}.xlsx`;
    const { filePath, canceled } = await dialog.showSaveDialog({
      title: 'Chọn nơi lưu file Excel',
      defaultPath: path.join(app.getPath('downloads'), defaultFileName),
      filters: [
        { name: 'Excel Files', extensions: ['xlsx'] },
        { name: 'All Files', extensions: ['*'] }
      ],
      properties: ['createDirectory']
    });
    
    if (canceled || !filePath) {return { success: false, error: 'Đã hủy' };}
    await workbook.xlsx.writeFile(filePath);
    await shell.openPath(path.dirname(filePath));
    return { success: true, filePath: filePath };
  } catch (error) {
    return { success: false, error: error.message };
  }
});