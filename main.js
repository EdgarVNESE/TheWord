const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const crypto = require("crypto");
const AdmZip = require("adm-zip");
const mammoth = require("mammoth");
const { generateDocx } = require("./logic/generate");
const { getPlaceholders } = require("./logic/placeholder");
const { createFieldDefinition } = require("./logic/fieldDefinitionHelper");
const ENCRYPTION_KEY = 'TheWord2026SecretKey!@#$%^&*()NG';
const ENCRYPTION_IV_LENGTH = 16;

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
    } else if (typeof newObj[key] === 'object' && newObj[key] !== null &&
               typeof result[key] === 'object' && result[key] !== null &&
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
      for (const newItem of newArr) {
        if (!oldMap.has(newItem[idKey])) {result.push(newItem);}
      }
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
          if (now - stats.mtimeMs > maxAge) {
            fs.unlinkSync(filePath);
          }
        } catch (err) {}
      }
      if (file.endsWith('.tmp.json')) {
        try {
          const filePath = path.join(tempDir, file);
          const stats = fs.statSync(filePath);
          if (now - stats.mtimeMs > maxAge) {
            fs.unlinkSync(filePath);
          }
        } catch (err) {}
      }
    }
  } catch (error) {}
}

let mainWindow = null;
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 900,
    icon: path.join(__dirname, 'icon.ico'),
    autoHideMenuBar: true,
    frame: true,
    show: false,
    titleBarStyle: 'default',
    webPreferences: { nodeIntegration: true, contextIsolation: false},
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
    
    if (!fs.existsSync(filePath)) {
      ensureAddressStorage();
    }
    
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
    
    return {
      filePath: result.filePath,
      canceled: result.canceled
    };
    } catch (error) {
      return {
        filePath: null,
        canceled: true,
        error: error.message
      };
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
  createWindow();
});

app.on('before-quit', async (event) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app-before-quit');
    event.preventDefault();
    setTimeout(() => {app.exit(0);}, 500);
  }
});

ipcMain.handle("load-placeholders", async (event, fileNames) => {
  try {
    const placeholders = {};
    const templatesDir = getTemplatesDir();
    for (const fileName of fileNames) {
      const filePath = path.join(templatesDir, fileName);
      placeholders[fileName] = getPlaceholders(filePath);
    }
    return placeholders;
  } catch (err) {
    return {};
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

ipcMain.handle("load-addresses", async () => {
  try {
    const addressPath = path.join(__dirname, "data", "address.json");
    if (!fs.existsSync(addressPath)) {return [];}
    const data = fs.readFileSync(addressPath, "utf8");
    return JSON.parse(data);
  } catch (err) {
    return [];
  }
});

ipcMain.handle("add-template", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    filters: [{ name: "Word", extensions: ["docx"] }],
    properties: ["openFile", "multiSelections"],
  });
  if (canceled || !filePaths.length) return null;
  const destDir = getTemplatesDir();
  filePaths.forEach((fp) => {
    const dest = path.join(destDir, path.basename(fp));
    fs.copyFileSync(fp, dest);
  });
  return filePaths;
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

ipcMain.handle("upload-template", async (event, filePath) => {
  try {
    const destDir = ensureTemplatesDir();
    const fileName = path.basename(filePath);
    const dest = path.join(destDir, fileName);
    let finalDest = dest;
    let counter = 1;
    while (fs.existsSync(finalDest)) {
      const ext = path.extname(fileName);
      const name = path.basename(fileName, ext);
      finalDest = path.join(destDir, `${name}_${counter}${ext}`);
      counter++;
    }
    fs.copyFileSync(filePath, finalDest);
    try {
      fs.unlinkSync(filePath);
    } catch (cleanupError) {}
    return path.basename(finalDest);
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("delete-template", async (event, fileName) => {
  const templatesDir = getTemplatesDir();
  const filePath = path.join(templatesDir, fileName);
  if (fs.existsSync(filePath)) {fs.unlinkSync(filePath);}
  return true;
});

ipcMain.handle("open-template-file", async (event, fileName) => {
  try {
    const templatesDir = getTemplatesDir();
    const filePath = path.join(templatesDir, fileName);
    if (!fs.existsSync(filePath)) {throw new Error('File không tồn tại');}
    await shell.openPath(filePath);
    return true;
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("export-word", async (event, { folderName, data, exportType }) => {
  try {
    const tempDir = path.join(app.getPath("temp"), "word_exports");
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
    const generatedPaths = [];
    const templatesDir = getTemplatesDir();
    const folderPath = path.join(templatesDir, folderName);
    const files = fs.readdirSync(folderPath).filter(f => f.endsWith(".docx"));
    for (const file of files) {
      const inputPath = path.join(folderPath, file);
      const outputPath = path.join(tempDir,`${path.parse(file).name}_filled.docx`);
      await generateDocx(inputPath, data, outputPath);
      generatedPaths.push(outputPath);
    }
    if (exportType === "zip") {
      const { filePath } = await dialog.showSaveDialog({
        title: "Chọn nơi lưu file ZIP",
        defaultPath: `${folderName}.zip`,
        filters: [{ name: "Zip Files", extensions: ["zip"] }],
      });
      if (!filePath) return null;
      const zip = new AdmZip();
      for (const docPath of generatedPaths) zip.addLocalFile(docPath);
      zip.writeZip(filePath);
      generatedPaths.forEach((p) => fs.unlinkSync(p));
      return filePath;
    } else {
      const { filePaths } = await dialog.showOpenDialog({title: "Chọn thư mục lưu file Word", properties: ["openDirectory"],});
      if (!filePaths || !filePaths[0]) return null;
      const saveDir = filePaths[0];
      for (const file of generatedPaths) {
        const dest = path.join(saveDir, path.basename(file));
        fs.copyFileSync(file, dest);
        fs.unlinkSync(file);
      }
      return saveDir;
    }
  } catch (err) {
    return null;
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
    const result = await dialog.showOpenDialog({
      title: 'Chọn thư mục lưu văn bản',
      defaultPath: defaultFolder,
      properties: ['openDirectory', 'createDirectory']
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {throw new Error('Người dùng đã hủy chọn thư mục');}
    const outputFolder = result.filePaths[0];
    global.lastOutputFolder = outputFolder;
    const outputFileName = fileName; 
    const outputPath = path.join(outputFolder, outputFileName);
    const generateOptions = options ? {phMapping: options.phMapping || {}, visibleSubgroups: options.visibleSubgroups ? new Set(options.visibleSubgroups) : new Set()} : {};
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

ipcMain.handle("export-documents", async (event, { templateName, formData }) => {
  try {
    const templatesRoot = getTemplatesDir();
    const folderPath = path.join(templatesRoot, templateName);
    if (!fs.existsSync(folderPath)) {throw new Error(`Không tìm thấy thư mục template: ${templateName}`);}
    const files = fs.readdirSync(folderPath).filter(file => file.endsWith('.docx'));
    if (files.length === 0) {throw new Error(`Không tìm thấy file Word nào trong ${templateName}`);}
    const generatedPaths = [];
    for (const file of files) {
      const filePath = path.join(folderPath, file);
      const outputPath = await generateDocx(filePath, formData);
      if (outputPath) {generatedPaths.push(outputPath);}
    }
    if (generatedPaths.length === 0) {throw new Error('Không có văn bản nào được tạo');}
    return {
      success: true,
      generatedPaths: generatedPaths,
      count: generatedPaths.length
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
  const userDataPath = app.getPath('userData');
  const storageDir = path.join(userDataPath, 'storage');
  if (!fs.existsSync(storageDir)) {
    try {
      fs.mkdirSync(storageDir, { recursive: true, mode: 0o755 });
    } catch (error) {
      throw error;
    }
  }
  return path.join(storageDir, 'session_storage.json');
}

ipcMain.handle("storage-read", async (event, storageType) => {
  try {
    const filePath = getStorageFilePath();
    if (!fs.existsSync(filePath)) {return { success: true, data: {} };}
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(fileContent);
    return { success: true, data: data };
  } catch (error) {
    return { success: false, error: error.message, data: {} };
  }
});

ipcMain.handle("storage-write", async (event, storageType, data) => {
  try {
    const filePath = getStorageFilePath();
    const jsonString = JSON.stringify(data, null, 2);
    const tempPath = filePath + '.tmp';
    fs.writeFileSync(tempPath, jsonString, 'utf8');
    if (!fs.existsSync(tempPath)) {throw new Error('Failed to write temp file');}
    fs.renameSync(tempPath, filePath);
    if (!fs.existsSync(filePath)) {throw new Error('Failed to rename temp file to final file');}
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("storage-export", async (event, storageType) => {
  try {
    const filePath = getStorageFilePath();
    if (!fs.existsSync(filePath)) {return { success: false, error: 'File not found' };}
    const { filePath: savePath } = await dialog.showSaveDialog({
      title: `Export ${storageType} storage`,
      defaultPath: `theword_${storageType}_${Date.now()}.twdata`,
      filters: [{ name: 'TheWord Encrypted Data', extensions: ['twdata'] }]
    });
    if (!savePath) {return { success: false, error: 'Cancelled' };}
    const rawData = fs.readFileSync(filePath, 'utf8');
    const jsonData = JSON.parse(rawData);
    const encryptedData = encryptData(jsonData);
    fs.writeFileSync(savePath, encryptedData, 'utf8');
    return { success: true, exportPath: savePath };
  } catch (error) {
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
    if (!filePaths || filePaths.length === 0) {return { success: false, error: 'Cancelled' };}
    const importPath = filePaths[0];
    const encryptedContent = fs.readFileSync(importPath, 'utf8');
    const data = decryptData(encryptedContent);
    const filePath = getStorageFilePath();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return { success: true };
  } catch (error) {
    if (error.message.includes('decipher') || error.message.includes('decrypt')) {return { success: false, error: 'File không hợp lệ hoặc đã bị hỏng' };}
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
    const generateOptions = options ? {phMapping: options.phMapping || {}, visibleSubgroups: options.visibleSubgroups ? new Set(options.visibleSubgroups) : new Set()} : {};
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

ipcMain.handle("delete-preview-file", async (event, filePath) => {return { success: true };});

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

ipcMain.handle("get-base-config-info", async () => {
  try {
    const baseConfigPath = getBaseConfigPath();
    const isPackaged = app.isPackaged;
    const exists = fs.existsSync(baseConfigPath);
    
    let writable = false;
    let size = 0;
    
    if (exists) {
      try {
        fs.accessSync(baseConfigPath, fs.constants.W_OK);
        writable = true;
        const stats = fs.statSync(baseConfigPath);
        size = stats.size;
      } catch (err) {
        writable = false;
      }
    }
    
    return {
      path: baseConfigPath,
      isPackaged,
      exists,
      writable,
      size
    };
  } catch (error) {
    return {
      error: error.message
    };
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
      if (!schema || schema === '') {throw new Error(`Placeholder "${placeholder}" không có schema. Vui lòng chọn nhóm (PersonalInfo/LandInfo/PageInfo).`);} 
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
    const fs = require('fs');
    const path = require('path');
    let landPricesData = [];
    try {
      const landPricesPath = path.join(__dirname, 'renderer', 'config', 'land_prices.json');
      landPricesData = JSON.parse(fs.readFileSync(landPricesPath, 'utf8'));
    } catch (e) {
      console.error('Failed to load land prices:', e);
    }
    
    const formatLandPriceValue = (value) => {
      if (typeof value !== 'string' || (!value.startsWith('[') && !value.startsWith('lp_'))) {return value;}
      let dataArray = [];
      if (value.startsWith('[')) {
        try {
          const parsed = JSON.parse(value);
          if (parsed.length > 0) {
            if (typeof parsed[0] === 'string') {
              dataArray = parsed.map((id, index) => ({ id, position: index + 1 }));
            } else if (parsed[0].id) {
              dataArray = parsed;
            }
          }
        } catch (e) {
          return value;
        }
      } else if (value.startsWith('lp_')) {
        dataArray = [{ id: value, position: 1 }];
      }
      
      const landPrices = dataArray.map(item => {
        const lp = landPricesData.find(lp => lp.id === item.id);
        return lp ? { ...lp, position: item.position } : null;
      }).filter(Boolean);
      
      if (landPrices.length > 0) {
        const formatted = landPrices.map((landPrice) => {
          const parts = [];
          if (landPrice.subUnit) parts.push(landPrice.subUnit);
          if (landPrice.roadFrom && landPrice.roadFrom.trim() && landPrice.roadFrom !== '-') {parts.push(`đoạn từ ${landPrice.roadFrom}`);}
          if (landPrice.roadTo && landPrice.roadTo.trim() && landPrice.roadTo !== '-') {parts.push(`đến ${landPrice.roadTo}`);}
          const text = parts.join(' ');
          const position = landPrice.position || 1;
          return `Vị trí ${position}: ${text}`;
        }).join('; ');
        return formatted;
      }
      return value;
    };
    
    let landTypesMap = {};
    try {
      const landTypesPath = path.join(__dirname, 'renderer', 'config', 'land_types.json');
      const landTypesData = fs.readFileSync(landTypesPath, 'utf8');
      landTypesMap = JSON.parse(landTypesData);
    } catch (e) {
      console.error('Error loading land_types.json:', e);
    }
    
    const formatLoaiDatF = (value) => {
      if (!value || typeof value !== 'string' || !value.trim()) {return value;}
      try {
        const pairs = value.split(';').map(p => p.trim()).filter(Boolean);
        const formattedPairs = pairs.map(pair => {
          const pipeMatch = pair.match(/^([A-Z]+)\|(\d+(?:\.\d+)?)$/i);
          if (pipeMatch) {
            const code = pipeMatch[1].toUpperCase();
            const area = pipeMatch[2];
            const landTypeName = landTypesMap[code] || code;
            return `${area}m²: ${landTypeName}`;
          }
          return pair;
        });
        return formattedPairs.join('; ');
      } catch (e) {
        return value;
      }
    };
    
    const formatLoaiDatD = (value) => {
      if (!value || typeof value !== 'string' || !value.trim()) {return value;}
      try {
        const entries = value.split(';').map(e => e.trim()).filter(Boolean);
        if (entries.length > 0) {
          const formattedEntries = entries.map((entry, index) => {
            const parts = entry.split('|');
            if (parts.length >= 1) {
              const code = parts[0] ? parts[0].trim() : '';
              const location = parts[1] ? parts[1].trim() : '';
              const area = parts[2] ? parts[2].trim() : '';
              if (!code) return '';
              const locationPart = location ? ` ${location}` : '';
              const areaPart = area ? ` Diện tích: ${area}m²` : '';
              return `Loại đất ${index + 1}: ${code}:${locationPart}${areaPart}`;
            }
            return '';
          }).filter(Boolean);
          return formattedEntries.join('; ');
        }
        return '';
      } catch (e) {
        return value;
      }
    };
    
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
      const rowData = [index + 1];
      placeholders.forEach((placeholder) => {
        let value = profile.data[placeholder.name];
        value = formatLandPriceValue(value);
        
        if (placeholder.name.match(/^MDSD_dat_F\d*$/)) {value = formatLoaiDatF(value);}
        if (placeholder.name.match(/^MDSD_dat_D\d*$/)) {value = formatLoaiDatD(value);}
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