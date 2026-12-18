const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const crypto = require("crypto");
const zlib = require("zlib");
const { pipeline } = require("stream/promises");
const mammoth = require("mammoth");
const { generateDocx, clearExportCache } = require("./logic/generate");
const { getPlaceholders } = require("./logic/placeholder");
const { createFieldDefinition } = require("./logic/fieldDefinitionHelper");
const StorageAdapter = require("./logic/storageAdapter");
const SearchAPI = require("./logic/searchAPI");
const UpdateChecker = require("./logic/updateChecker");
const ENCRYPTION_KEY_SOURCE = 'TheWord2026SecretKey!@#$%^&*()NG';
const ENCRYPTION_IV_LENGTH = 16;
const TWDATA_MAGIC = 'TWD1';
const TWDATA_VERSION = 1;
const TWDATA_FLAG_GZIP = 1 << 0;

let storageAdapter = null;
let searchAPI = null;
let isShuttingDown = false;
let shutdownPromise = null;
let shutdownFallbackTimer = null;
const configCache = new Map();
const configMapCache = new Map();
const jsonCache = new Map();
const statementCache = new Map();
const CACHE_LIMITS = {
  config: 32,
  configMap: 16,
  json: 64,
  statement: 128
};
const CACHE_TTL_MS = {
  config: 5 * 60 * 1000,
  configMap: 10 * 60 * 1000,
  json: 2 * 60 * 1000,
  statement: 15 * 60 * 1000
};

function wait(ms) { 
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getCacheEntry(cache, key) {
  const entry = cache.get(key);
  if (!entry) { return null;}
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  cache.delete(key);
  cache.set(key, entry);
  return entry.value;
}

function setCacheEntry(cache, key, value, ttlMs, limit) {
  cache.delete(key);
  cache.set(key, { value, expiresAt: Date.now() + ttlMs});
  while (cache.size > limit) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) { break;}
    cache.delete(oldestKey);
  }
}

function readJsonFileCached(filePath) {
  try {
    const stats = fs.statSync(filePath);
    const cachedData = getCacheEntry(jsonCache, filePath);
    if (cachedData && cachedData.mtimeMs === stats.mtimeMs && cachedData.size === stats.size) {
      return cachedData.data;
    }
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    setCacheEntry(jsonCache, filePath, { mtimeMs: stats.mtimeMs, size: stats.size, data }, CACHE_TTL_MS.json, CACHE_LIMITS.json);
    return data;
  } catch (error) {
    jsonCache.delete(filePath);
    throw error;
  }
}

function invalidateConfigCache(filePath) {
  if (filePath) {
    configCache.delete(filePath);
    configMapCache.delete(filePath);
    jsonCache.delete(filePath);
    statementCache.delete(filePath);
    return;
  }
  configCache.clear();
  configMapCache.clear();
  jsonCache.clear();
  statementCache.clear();
}

function convertLandPricesToFlat(landPricesData) {
  if (Array.isArray(landPricesData)) { return landPricesData;}
  const flat = [];
  Object.entries(landPricesData).forEach(([landType, communes]) => {
    Object.entries(communes).forEach(([commune, communeData]) => {
      const items = Array.isArray(communeData) ? communeData : (communeData?.items && Array.isArray(communeData.items) ? communeData.items : []);
      items.forEach(item => {
        flat.push({ landType, commune, ...item });
      });
    });
  });
  return flat;
}

async function closeStorageAdapterWithTimeout(timeoutMs = 5000) {
  if (!storageAdapter) { 
    return { success: true, message: 'Storage adapter not initialized' };
  }
  const startTime = Date.now();
  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => { 
    timeoutId = setTimeout(() => {
      const elapsed = Date.now() - startTime;
      console.error(`❌ Storage close timed out after ${elapsed}ms`);
      reject(new Error(`Storage close timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });
  
  const closePromise = (async () => {
    try {
      const result = await Promise.resolve(storageAdapter.close());
      const elapsed = Date.now() - startTime;
      return result || { success: true };
    } catch (error) {
      const elapsed = Date.now() - startTime;
      console.error(`❌ Error closing storage after ${elapsed}ms:`, error);
      throw error;
    }
  })();
  
  try {
    return await Promise.race([closePromise, timeoutPromise]);
  } catch (error) {
    console.error('❌ Storage close failed:', error.message);
    return { success: false, error: error.message };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function shutdownApplication() {
  if (shutdownPromise) { return shutdownPromise;}
  
  shutdownPromise = (async () => {
    const shutdownStart = Date.now();
    let fallbackTriggered = false;
    const fallbackTimeoutMs = 30000;
    shutdownFallbackTimer = setTimeout(() => {
      fallbackTriggered = true;
      const elapsed = Date.now() - shutdownStart;
      console.error(`❌ Graceful shutdown exceeded ${fallbackTimeoutMs}ms after ${elapsed}ms. Forcing exit.`);
      app.exit(1);
    }, fallbackTimeoutMs);
    
    try {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('app-before-quit');
        await wait(250);
      }
      try {
        await cleanupTrackedFiles();
      } catch (cleanupError) {
        console.warn('⚠️ Temp file cleanup warning:', cleanupError.message);
      }
      const closeResult = await closeStorageAdapterWithTimeout(10000);
      if (!closeResult.success) {
        console.error('❌ Database close failed:', closeResult.error);
        console.warn('⚠️ Proceeding with shutdown despite database close failure');
      }
      const shutdownDuration = Date.now() - shutdownStart;
      return { success: true, duration: shutdownDuration };
    } catch (error) {
      const shutdownDuration = Date.now() - shutdownStart;
      console.error(`❌ Shutdown encountered an error after ${shutdownDuration}ms:`, error);
      return { success: false, error: error.message, duration: shutdownDuration };
    } finally {
      if (shutdownFallbackTimer) {
        clearTimeout(shutdownFallbackTimer);
        shutdownFallbackTimer = null;
      }
      if (!fallbackTriggered) {
        app.exit(0);
      }
    }
  })();
  return shutdownPromise;
}

function getUserDataDir() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  return path.join(localAppData, 'TheWord', 'user-data');
}

function getPackagedConfigPath(fileName) {
  if (!app.isPackaged) { 
    return path.join(__dirname, 'renderer', 'config', fileName);
  }
  const packedAppConfigPath = path.join(process.resourcesPath, 'app.asar', 'renderer', 'config', fileName);
  if (fs.existsSync(packedAppConfigPath)) { 
    return packedAppConfigPath;
  }
  return path.join(process.resourcesPath, 'renderer', 'config', fileName);
}

function getAppVersion() {
  try {
    return app.getVersion();
  } catch (error) {
    try {
      return require('./package.json').version;
    } catch (readError) {
      return '0.0.0';
    }
  }
}

function compareAppVersions(left, right) {
  const leftParts = String(left || '0').split('.').map(part => parseInt(part, 10) || 0);
  const rightParts = String(right || '0').split('.').map(part => parseInt(part, 10) || 0);
  const maxLength = Math.max(leftParts.length, rightParts.length);
  for (let index = 0; index < maxLength; index++) {
    const leftValue = leftParts[index] || 0;
    const rightValue = rightParts[index] || 0;
    if (leftValue !== rightValue) return leftValue - rightValue;
  }
  return 0;
}

function getUserDataVersionPath() { 
  return path.join(getUserDataDir(), 'app-version.json');
}

function readStoredAppVersion() {
  const versionPath = getUserDataVersionPath();
  if (!fs.existsSync(versionPath)) return null;
  try {
    const metadata = JSON.parse(fs.readFileSync(versionPath, 'utf8'));
    return metadata.version || null;
  } catch (error) {
    console.warn('⚠️ Failed to read user-data app version:', error.message);
    return null;
  }
}

function resolveStoredAppVersion() {
  const storedVersion = readStoredAppVersion();
  if (storedVersion) return storedVersion;
  const userDataDir = getUserDataDir();
  if (!fs.existsSync(userDataDir)) return null;
  const markerFiles = ['baseConfig.json', 'land_prices.json', 'measurement_prices.json', 'address.json'];
  const hasExistingUserData = markerFiles.some(fileName => fs.existsSync(path.join(userDataDir, fileName)));
  return hasExistingUserData ? '0.0.0' : null;
}

function writeStoredAppVersion(version) {
  const userDataDir = getUserDataDir();
  if (!fs.existsSync(userDataDir)) { fs.mkdirSync(userDataDir, { recursive: true });}
  fs.writeFileSync(
    getUserDataVersionPath(),
    JSON.stringify({ version, syncedAt: new Date().toISOString() }, null, 2),
    'utf8'
  );
}

function copyPackagedConfigToUserData(fileName, { overwrite = false } = {}) {
  const sourcePath = getPackagedConfigPath(fileName);
  const targetPath = path.join(getUserDataDir(), fileName);
  if (!fs.existsSync(sourcePath)) {
    console.warn(`⚠️ Source file not found for sync: ${sourcePath}`);
    return false;
  }
  if (fs.existsSync(targetPath) && !overwrite) { 
    return false;
  }
  const targetDir = path.dirname(targetPath);
  if (!fs.existsSync(targetDir)) { 
    fs.mkdirSync(targetDir, { recursive: true });
  }
  fs.copyFileSync(sourcePath, targetPath);
  return true;
}

function syncPackagedUserDataFiles() {
  if (!app.isPackaged) { return;}
  const userDataDir = getUserDataDir();
  if (!fs.existsSync(userDataDir)) { 
    fs.mkdirSync(userDataDir, { recursive: true });
  }
  const currentVersion = getAppVersion();
  const storedVersion = resolveStoredAppVersion();
  const isFirstInstall = !storedVersion;
  const isUpgrade = !!storedVersion && compareAppVersions(currentVersion, storedVersion) > 0;
  const overwriteOnUpgrade = ['measurement_prices.json', 'land_prices.json', 'baseConfig.json','local_storage.json'];
  const isUpdateOnly = process.env.UPDATE_ONLY_MODE === 'true';
  const filesToOverwrite = isUpdateOnly ? ['baseConfig.json'] : overwriteOnUpgrade;
  const preserveOnUpgrade = ['address.json'];

  if (isUpgrade) {
    for (const fileName of filesToOverwrite) {
      copyPackagedConfigToUserData(fileName, { overwrite: true });
    }
    for (const fileName of preserveOnUpgrade) {
      copyPackagedConfigToUserData(fileName, { overwrite: false });
    }
    writeStoredAppVersion(currentVersion);
    return;
  }

  const bootstrapFiles = [...overwriteOnUpgrade, ...preserveOnUpgrade];
  for (const fileName of bootstrapFiles) { copyPackagedConfigToUserData(fileName, { overwrite: false });}
  if (isFirstInstall || compareAppVersions(currentVersion, storedVersion) !== 0) { writeStoredAppVersion(currentVersion);}
}

function getStorageFilePath() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const storageDir = path.join(localAppData, 'TheWord', 'storage');
  if (!fs.existsSync(storageDir)) {
    try {
      fs.mkdirSync(storageDir, { recursive: true, mode: 0o755 });
    } catch (error) {
      console.error('❌ Error creating storage directory:', error);
      throw error;
    }
  }
  return path.join(storageDir, 'storage.db');
}

function migrateDatabaseIfNeeded() {
  try {
    const correctPath = getStorageFilePath();
    if (fs.existsSync(correctPath)) { return correctPath;}
    
    const oldPaths = [
      path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord', 'storage', 'storage.db'),
      path.join(os.homedir(), 'AppData', 'Roaming', 'TheWord', 'storage.db'),
      path.join(os.homedir(), 'AppData', 'Roaming', 'TheWord', 'storage', 'storage.db'),
      path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord', 'user-data', 'storage', 'storage.db')
    ];
    
    for (const oldPath of oldPaths) {
      if (fs.existsSync(oldPath)) {
        const targetDir = path.dirname(correctPath);
        if (!fs.existsSync(targetDir)) { fs.mkdirSync(targetDir, { recursive: true });}
        fs.copyFileSync(oldPath, correctPath);
        const walPath = oldPath + '-wal';
        const shmPath = oldPath + '-shm';
        if (fs.existsSync(walPath)) { fs.copyFileSync(walPath, correctPath + '-wal');}
        if (fs.existsSync(shmPath)) { fs.copyFileSync(shmPath, correctPath + '-shm');}
        break;
      }
    }
    return correctPath;
  } catch (error) {
    console.error('❌ Error during database migration:', error);
    return getStorageFilePath();
  }
}

function deriveEncryptionKey() { 
  return crypto.createHash('sha256').update(ENCRYPTION_KEY_SOURCE).digest();
}

function createTempFilePath(prefix, ext) {
  const tempDir = os.tmpdir();
  const randomId = crypto.randomBytes(8).toString('hex');
  return path.join(tempDir, `${prefix}_${Date.now()}_${randomId}${ext}`);
}

function readTwdHeader(fd) {
  const header = Buffer.alloc(12);
  fs.readSync(fd, header, 0, 12, 0);
  if (header.subarray(0, 4).toString('utf8') !== TWDATA_MAGIC) { 
    throw new Error('Invalid .twdata file format');
  }
  const fileVersion = header.readUInt8(4);
  const flags = header.readUInt8(5);
  const reserved = header.readUInt16BE(6);
  const metaLength = header.readUInt32BE(8);
  if (fileVersion !== TWDATA_VERSION) { 
    throw new Error(`Unsupported .twdata version: ${fileVersion}`);
  }
  if (reserved !== 0) { 
    throw new Error('Invalid .twdata header');
  }
  return { flags, metaLength };
}

function readTwdMetadata(fd, metaLength) {
  const metaBuffer = Buffer.alloc(metaLength);
  fs.readSync(fd, metaBuffer, 0, metaLength, 12);
  const iv = Buffer.alloc(ENCRYPTION_IV_LENGTH);
  fs.readSync(fd, iv, 0, ENCRYPTION_IV_LENGTH, 12 + metaLength);
  return { metaBuffer, iv, dataStart: 12 + metaLength + ENCRYPTION_IV_LENGTH };
}

async function encryptStreamToFile(inputStream, outputPath, metadata = {}, { gzip = false } = {}) {
  const key = deriveEncryptionKey();
  const iv = crypto.randomBytes(ENCRYPTION_IV_LENGTH);
  const metaBuffer = Buffer.from(JSON.stringify(metadata), 'utf8');
  const header = Buffer.alloc(12);
  header.write(TWDATA_MAGIC, 0, 'utf8');
  header.writeUInt8(TWDATA_VERSION, 4);
  header.writeUInt8(gzip ? TWDATA_FLAG_GZIP : 0, 5);
  header.writeUInt16BE(0, 6);
  header.writeUInt32BE(metaBuffer.length, 8);
  const output = fs.createWriteStream(outputPath);
  output.write(header);
  output.write(metaBuffer);
  output.write(iv);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  const stages = [inputStream];
  if (gzip) { stages.push(zlib.createGzip()); }
  stages.push(cipher, output);
  await pipeline(...stages);
}

async function decryptStreamToFile(inputPath, outputPath) {
  const fd = fs.openSync(inputPath, 'r');
  try {
    const { flags, metaLength } = readTwdHeader(fd);
    const { metaBuffer, iv, dataStart } = readTwdMetadata(fd, metaLength);
    const key = deriveEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
    const input = fs.createReadStream(inputPath, { start: dataStart });
    const output = fs.createWriteStream(outputPath);
    const stages = [input, decipher];
    if ((flags & TWDATA_FLAG_GZIP) !== 0) { 
      stages.push(zlib.createGunzip());
    }
    stages.push(output);
    await pipeline(...stages);
    return JSON.parse(metaBuffer.toString('utf8'));
  } finally {
    fs.closeSync(fd);
  }
}

function decodePathIfNeeded(inputPath) {
  try {
    if (inputPath && inputPath.includes('%')) { 
      return decodeURIComponent(inputPath);
    }
    return inputPath;
  } catch (error) {
    return inputPath;
  }
}

function normalizeSafePath(inputPath) {
  if (!inputPath || typeof inputPath !== 'string') { 
    throw new Error('Đường dẫn không hợp lệ');
  }
  return path.resolve(decodePathIfNeeded(inputPath));
}

function isPathInside(childPath, parentPath) {
  const relative = path.relative(parentPath, childPath);
  return relative && !relative.startsWith('..') && !path.isAbsolute(relative);
}

function getAllowedFileRoots() {
  const roots = [];
  const userDataDir = getUserDataDir();
  roots.push(userDataDir);
  roots.push(getTemplatesDir());
  roots.push(path.join(__dirname, 'renderer', 'config'));
  roots.push(path.join(__dirname, 'output'));
  if (!app.isPackaged) { roots.push(__dirname);}
  return roots.map(root => path.resolve(root));
}

function assertAllowedAppPath(inputPath, kind = 'file') {
  const safePath = normalizeSafePath(inputPath);
  const allowedRoots = getAllowedFileRoots();
  const allowed = allowedRoots.some(root => safePath === root || isPathInside(safePath, root));
  if (!allowed) { 
    throw new Error(`Đường dẫn ${kind} không được phép`);
  }
  return safePath;
}

function assertAllowedFolderPath(inputPath) { 
  return assertAllowedAppPath(inputPath, 'folder');
}

function getTemplatesDir() {
  if (app.isPackaged) {
    const installDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord');
    return path.join(installDir, 'templates');
  } else {
    return path.join(__dirname, 'templates');
  }
}

function getConfigDir() {
  return path.join(__dirname, 'renderer', 'config');
}

function getLocalStoragePath() {
  if (!app.isPackaged) { return path.join(__dirname, 'renderer', 'config', 'local_storage.json');}
  const userDataDir = getUserDataDir();
  return path.join(userDataDir, 'local_storage.json');
}

function getLandPriceStoragePath() {
  if (!app.isPackaged) { return path.join(__dirname, 'renderer', 'config', 'land_prices.json');}
  const userDataDir = getUserDataDir();
  return path.join(userDataDir, 'land_prices.json');
}

function getMeasurementPriceStoragePath() {
  if (!app.isPackaged) { return path.join(__dirname, 'renderer', 'config', 'measurement_prices.json');}
  const userDataDir = getUserDataDir();
  return path.join(userDataDir, 'measurement_prices.json');
}

function getAddressStoragePath() {
  if (!app.isPackaged) { return path.join(__dirname, 'renderer', 'config', 'address.json');}
  const userDataDir = getUserDataDir();
  return path.join(userDataDir, 'address.json');
}

function getBaseConfigPath() {
  if (!app.isPackaged) { return path.join(__dirname, 'renderer', 'config', 'baseConfig.json');}
  const userDataDir = getUserDataDir();
  return path.join(userDataDir, 'baseConfig.json');
}

function ensureBaseConfig() {
  if (!app.isPackaged) {
    const devConfigPath = path.join(__dirname, 'renderer', 'config', 'baseConfig.json');
    if (!fs.existsSync(devConfigPath)) { 
      console.error('baseConfig.json not found in dev mode at:', devConfigPath);
    }
    return;
  }
  
  const baseConfigPath = getBaseConfigPath();
  const baseConfigDir = path.dirname(baseConfigPath);
  if (!fs.existsSync(baseConfigDir)) { 
    fs.mkdirSync(baseConfigDir, { recursive: true });
  }
  
  let sourceConfigPath;
  if (app.isPackaged) {
    sourceConfigPath = path.join(process.resourcesPath, 'app.asar', 'renderer', 'config', 'baseConfig.json');
    if (!fs.existsSync(sourceConfigPath)) {
      sourceConfigPath = path.join(process.resourcesPath, 'renderer', 'config', 'baseConfig.json');
    }
  } else {
    sourceConfigPath = path.join(__dirname, 'renderer', 'config', 'baseConfig.json');
  }
  
  if (!fs.existsSync(baseConfigPath)) {
    if (fs.existsSync(sourceConfigPath)) {
      fs.copyFileSync(sourceConfigPath, baseConfigPath);
    }
  }
}

function ensureTemplatesDir() {
  const templatesDir = getTemplatesDir();
  const installDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord');
  const resourceTemplatesDir = path.join(installDir, 'resources', 'templates');
  if (!fs.existsSync(templatesDir)) { 
    fs.mkdirSync(templatesDir, { recursive: true });
  }
  if (app.isPackaged && fs.existsSync(resourceTemplatesDir)) {
    const userTemplatesEmpty = fs.readdirSync(templatesDir).length === 0;
    if (userTemplatesEmpty) {
      copyFolderRecursive(resourceTemplatesDir, templatesDir);
    } else {
      mergeTemplates(resourceTemplatesDir, templatesDir);
    }
    try {
      deleteFolderRecursiveSafe(resourceTemplatesDir, 2, 100);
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
      if (fs.existsSync(sourceConfigPath)) { 
        mergeConfigJson(sourceConfigPath, targetConfigPath);
      }
      const sourceFiles = fs.readdirSync(sourceFolderPath);
      for (const file of sourceFiles) {
        if (file.endsWith('.docx')) {
          const sourceFilePath = path.join(sourceFolderPath, file);
          const targetFilePath = path.join(targetFolderPath, file);
          if (!fs.existsSync(targetFilePath)) { 
            fs.copyFileSync(sourceFilePath, targetFilePath);
          }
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
    } else if (typeof newObj[key] === 'object' && newObj[key] !== null && typeof result[key] === 'object' && result[key] !== null && !Array.isArray(newObj[key])) {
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
        if (!oldMap.has(newItem[idKey])) {
          result.push(newItem);
        }
      }
      return result;
    }
  }
  return oldArr;
}

function ensureLocalStorage() {
  const localStoragePath = getLocalStoragePath();
  const localStorageDir = path.dirname(localStoragePath);
  if (!fs.existsSync(localStorageDir)) { 
    fs.mkdirSync(localStorageDir, { recursive: true });
  }
  if (!fs.existsSync(localStoragePath)) {
    const defaultPath = app.isPackaged ? getPackagedConfigPath('local_storage.json') : path.join(__dirname, 'renderer', 'config', 'local_storage.json');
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
  if (!fs.existsSync(landPriceDir)) { 
    fs.mkdirSync(landPriceDir, { recursive: true });
  }
  if (!fs.existsSync(landPricePath)) {
    const defaultPath = app.isPackaged ? getPackagedConfigPath('land_prices.json') : path.join(__dirname, 'renderer', 'config', 'land_prices.json');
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
  if (!fs.existsSync(measurementPriceDir)) { 
    fs.mkdirSync(measurementPriceDir, { recursive: true });
  }
  if (!fs.existsSync(measurementPricePath)) {
    const defaultPath = app.isPackaged ? getPackagedConfigPath('measurement_prices.json') : path.join(__dirname, 'renderer', 'config', 'measurement_prices.json');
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
  if (!fs.existsSync(addressDir)) { 
    fs.mkdirSync(addressDir, { recursive: true });
  }
  let defaultPath;
  if (app.isPackaged) {
    defaultPath = path.join(process.resourcesPath, 'app.asar', 'renderer', 'config', 'address.json');
    if (!fs.existsSync(defaultPath)) { 
      defaultPath = path.join(process.resourcesPath, 'renderer', 'config', 'address.json');
    }
  } else {
    defaultPath = path.join(__dirname, 'renderer', 'config', 'address.json');
  }
  
  if (!fs.existsSync(addressPath)) {
    if (fs.existsSync(defaultPath)) {
      fs.copyFileSync(defaultPath, addressPath);
    } else {
      fs.writeFileSync(addressPath, JSON.stringify([], null, 2), 'utf8');
    }
  } 
  return addressPath;
}

function copyFolderRecursive(source, target) {
  if (!fs.existsSync(target)) { 
    fs.mkdirSync(target, { recursive: true });
  }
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

function delayMs(ms) { 
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function deleteFolderRecursiveSafe(folderPath, maxRetries = 3, retryDelay = 100) {
  if (!fs.existsSync(folderPath)) { return true;}
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (fs.rmSync) {
        fs.rmSync(folderPath, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
        return true;
      } else {
        deleteFolderRecursiveLegacy(folderPath);
        return true;
      }
    } catch (error) {
      if (attempt < maxRetries) {
        const delay = retryDelay * Math.pow(2, attempt);
        await delayMs(delay);
      } else {
        return false;
      }
    }
  }
  return false;
}

function deleteFolderRecursiveLegacy(folderPath) {
  if (!fs.existsSync(folderPath)) {return;}
  const files = fs.readdirSync(folderPath);
  files.forEach(file => {
    const filePath = path.join(folderPath, file);
    if (fs.statSync(filePath).isDirectory()) {
      deleteFolderRecursiveLegacy(filePath);
    } else {
      fs.unlinkSync(filePath);
    }
  });
  fs.rmdirSync(folderPath);
}

async function deleteFileSafe(filePath, maxRetries = 3, retryDelay = 100) {
  if (!fs.existsSync(filePath)) { return true;}
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      fs.unlinkSync(filePath);
      return true;
    } catch (error) {
      if (attempt < maxRetries) {
        if (error.code === 'EBUSY' || error.code === 'EPERM' || error.code === 'EACCES') {
          const delay = retryDelay * Math.pow(2, attempt);
          await delayMs(delay);
        } else {
          return false;
        }
      } else {
        return false;
      }
    }
  }
  return false;
}

const tempFilesTracker = new Set();

function trackTempFile(filePath) { 
  tempFilesTracker.add(filePath);
}

async function cleanupTrackedFiles() {
  let cleaned = 0;
  let failed = 0;
  for (const filePath of Array.from(tempFilesTracker)) {
    if (await deleteFileSafe(filePath, 2, 50)) {
      tempFilesTracker.delete(filePath);
      cleaned++;
    } else {
      failed++;
    }
  }
  return { cleaned, failed };
}

async function cleanupTempFiles() {
  try {
    const tempDir = os.tmpdir();
    let totalCleaned = 0;
    let totalFailed = 0;
    
    const previewDir = path.join(tempDir, 'theword_preview');
    if (fs.existsSync(previewDir)) {
      if (deleteFolderRecursiveSafe(previewDir, 2, 100)) {
        totalCleaned++;
      } else {
        totalFailed++;
      }
    }
    
    const ocrDir = path.join(tempDir, 'theword_ocr');
    if (fs.existsSync(ocrDir)) {
      if (deleteFolderRecursiveSafe(ocrDir, 2, 100)) {
        totalCleaned++;
      } else {
        totalFailed++;
      }
    }
    
    try {
      const tempFiles = fs.readdirSync(tempDir);
      const now = Date.now();
      const maxAge = 24 * 60 * 60 * 1000;
      
      for (const file of tempFiles) {
        let shouldDelete = false;
        let filePath = null;
        
        try {
          if (file.startsWith('preview_') && file.endsWith('.docx')) {
            filePath = path.join(tempDir, file);
            shouldDelete = true;
          } else if (file.endsWith('.tmp.json')) {
            filePath = path.join(tempDir, file);
            shouldDelete = true;
          } else if (file.startsWith('theword_') || file.includes('.import.') || file.includes('.export.') || file.includes('.restore.')) {
            filePath = path.join(tempDir, file);
            shouldDelete = true;
          }
          
          if (shouldDelete && filePath) {
            const stats = fs.statSync(filePath);
            if (now - stats.mtimeMs > maxAge) {
              if (stats.isDirectory()) {
                if (deleteFolderRecursiveSafe(filePath, 1, 50)) {
                  totalCleaned++;
                } else {
                  totalFailed++;
                }
              } else {
                if (deleteFileSafe(filePath, 1, 50)) {
                  totalCleaned++;
                } else {
                  totalFailed++;
                }
              }
            }
          }
        } catch (fileError) {
          continue;
        }
      }
    } catch (readError) {}
    await cleanupTrackedFiles();
  } catch (error) {}
}

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({width: 1100, height: 900, icon: path.join(__dirname, 'icon.ico'), autoHideMenuBar: true,
    frame: true, show: false, titleBarStyle: 'default', webPreferences: { nodeIntegration: true, contextIsolation: false},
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
    if (!fs.existsSync(fileDir)) { 
      fs.mkdirSync(fileDir, { recursive: true });
    }

    if (!fs.existsSync(filePath)) { 
      return { success: true, data: [] };
    }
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
    if (!fs.existsSync(fileDir)) { 
      fs.mkdirSync(fileDir, { recursive: true });
    }
    const jsonString = JSON.stringify(data, null, 2);
    fs.writeFileSync(filePath, jsonString, 'utf8');
    clearExportCache();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("measurement-price-read", async () => {
  try {
    const filePath = getMeasurementPriceStoragePath();
    const fileDir = path.dirname(filePath);
    if (!fs.existsSync(fileDir)) { 
      fs.mkdirSync(fileDir, { recursive: true });
    }
    if (!fs.existsSync(filePath)) {
      const defaultData = { priceRanges: [], provinces: [] };
      fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2), 'utf8');
      return defaultData;
    }
    const fileContent = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(fileContent);
  } catch (error) {
    console.error('Error reading measurement price data:', error);
    return { priceRanges: [], provinces: [] };
  }
});

ipcMain.handle("measurement-price-write", async (event, data) => {
  try {
    const filePath = getMeasurementPriceStoragePath();
    const fileDir = path.dirname(filePath);
    if (!fs.existsSync(fileDir)) { 
      fs.mkdirSync(fileDir, { recursive: true });
    }
    const jsonString = JSON.stringify(data, null, 2);
    fs.writeFileSync(filePath, jsonString, 'utf8');
    clearExportCache();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("clear-export-cache", async () => {
  try {
    clearExportCache();
    invalidateConfigCache();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("address-read", async () => {
  try {
    const filePath = getAddressStoragePath();
    const fileDir = path.dirname(filePath);
    if (!fs.existsSync(fileDir)) { 
      fs.mkdirSync(fileDir, { recursive: true });
    }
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
    if (!fs.existsSync(fileDir)) { 
      fs.mkdirSync(fileDir, { recursive: true });
    }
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

app.whenReady().then(async () => {
  syncPackagedUserDataFiles();
  ensureTemplatesDir();
  ensureLocalStorage();
  ensureLandPriceStorage();
  ensureMeasurementPriceStorage();
  ensureAddressStorage();
  ensureBaseConfig();
  initializeStorage();
  createWindow();
  
  setImmediate(() => {
    cleanupTempFiles().catch(err => {
      console.error('Background cleanup error:', err);
    });
  });

  setTimeout(() => { checkForAppUpdates();}, 3000);
});

app.on('before-quit', (event) => {
  if (isShuttingDown) { return; }
  event.preventDefault();
  isShuttingDown = true;
  shutdownApplication().finally(() => { isShuttingDown = false;});
});

ipcMain.handle("get-templates-root", async () => { 
  return path.dirname(getTemplatesDir());
});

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
    if (!buffer || !fileName || typeof fileName !== 'string') { 
      throw new Error('Invalid buffer or fileName');
    }

    const sanitizedName = path.basename(fileName);
    if (!sanitizedName || sanitizedName.length === 0 || sanitizedName === '.' || sanitizedName === '..') {
      throw new Error('Invalid file name');
    }
    
    const ext = path.extname(sanitizedName).toLowerCase();
    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff', '.webp', '.json', '.txt', '.docx'];
    if (!allowedExtensions.includes(ext)) { throw new Error(`File extension ${ext} not allowed for temp files`);}
    const isWordDocument = ext === '.docx';
    const tempDir = os.tmpdir();
    const thewordTempDir = path.join(tempDir, 'theword_ocr');
    if (!fs.existsSync(thewordTempDir)) { 
      fs.mkdirSync(thewordTempDir, { recursive: true, mode: 0o755 });
    }
    const timestamp = Date.now();
    const randomId = crypto.randomBytes(8).toString('hex');
    const nameWithoutExt = path.basename(sanitizedName, ext);
    const uniqueFileName = `theword_${timestamp}_${randomId}_${nameWithoutExt}${ext}`;
    const tempPath = path.join(thewordTempDir, uniqueFileName);
    const relativePath = path.relative(thewordTempDir, tempPath);
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) { 
      throw new Error('Invalid temp file path');
    }
    fs.writeFileSync(tempPath, Buffer.from(buffer), { mode: 0o644 });
    trackTempFile(tempPath);
    return tempPath;
  } catch (error) {
    console.error('❌ Error in save-temp-file:', error);
    throw error;
  }
});

ipcMain.handle("delete-temp-file", async (event, filePath) => {
  try {
    if (!filePath || typeof filePath !== 'string') { 
      return { success: false, error: 'Invalid file path' };
    }

    const normalizedPath = path.normalize(filePath);
    const systemTempDir = os.tmpdir();
    const allowedDirs = [
      path.join(systemTempDir, 'theword_ocr'),
      path.join(systemTempDir, 'theword_preview'),
      systemTempDir
    ];
    
    const isAllowed = allowedDirs.some(allowedDir => {
      const relative = path.relative(allowedDir, normalizedPath);
      return relative && !relative.startsWith('..') && !path.isAbsolute(relative);
    });
    
    const isInTempDir = normalizedPath.startsWith(systemTempDir);
    const fileName = path.basename(normalizedPath);
    const isTheWordFile = fileName.startsWith('theword_') || fileName.startsWith('preview_') || fileName.endsWith('.tmp.json');
    
    if (!isAllowed || !isInTempDir || !isTheWordFile) {
      console.warn(`⚠️ Rejected delete attempt for unauthorized path: ${filePath}`);
      return { success: false, error: 'Unauthorized file path' };
    }
    
    if (!fs.existsSync(normalizedPath)) {
      return { success: true, deleted: false, message: 'File does not exist' };
    }
    
    tempFilesTracker.delete(normalizedPath);
    const deleted = await deleteFileSafe(normalizedPath, 3, 100);
    if (!deleted) { 
      console.warn(`⚠️ Could not delete temp file (may be locked): ${normalizedPath}`);
    }
    
    const tempDir = path.join(os.tmpdir(), 'theword_ocr');
    if (fs.existsSync(tempDir)) {
      try {
        const files = fs.readdirSync(tempDir);
        if (files.length === 0) { fs.rmdirSync(tempDir);}
      } catch (err) {}
    }
    
    return { success: true, deleted: deleted };
  } catch (error) {
    console.error('❌ Error in delete-temp-file:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("load-main-config", async () => {
  try {
    const configDir = getConfigDir();
    const configPath = path.join(configDir, "config.json");
    if (!fs.existsSync(configPath)) { return null;}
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
    const safePath = assertAllowedAppPath(filePath);
    const exists = fs.existsSync(safePath);
    return exists;
  } catch (err) {
    return false;
  }
});

ipcMain.handle("read-file-content", async (event, filePath) => {
  try {
    const safePath = assertAllowedAppPath(filePath);
    if (!fs.existsSync(safePath)) { 
      throw new Error(`File not found: ${safePath}`);
    }
    const content = fs.readFileSync(safePath, 'utf-8');
    return content;
  } catch (err) {
    throw err;
  }
});

ipcMain.handle("get-files-in-folder", async (event, folderPath) => {
  try {
    const safeFolderPath = assertAllowedFolderPath(folderPath);
    if (!fs.existsSync(safeFolderPath)) { return [];}
    const files = fs.readdirSync(safeFolderPath).filter(file => file.endsWith('.docx'));
    return files;  
  } catch (err) {
    return [];
  }
});

ipcMain.handle("get-file-placeholders", async (event, folderPath, fileName) => {
  try {
    const safeFolderPath = assertAllowedFolderPath(folderPath);
    if (!fs.existsSync(safeFolderPath)) { return [];}
    const safeFileName = path.basename(fileName || '');
    const filePath = path.join(safeFolderPath, safeFileName);
    if (!fs.existsSync(filePath)) { return [];}
    const placeholders = getPlaceholders(filePath);
    return placeholders;
  } catch (err) {
    return [];
  }
});

ipcMain.handle("get-template-placeholders", async (event, folderPath) => {
  try {
    const safeFolderPath = assertAllowedFolderPath(folderPath);
    if (!fs.existsSync(safeFolderPath)) { return [];}
    const files = fs.readdirSync(safeFolderPath).filter(file => file.endsWith('.docx'));
    const allPlaceholders = new Set();
    for (const file of files) {
      const filePath = path.join(safeFolderPath, file);
      const placeholders = getPlaceholders(filePath);
      placeholders.forEach(ph => allPlaceholders.add(ph));
    }
    const result = Array.from(allPlaceholders);
    return result;
  } catch (err) {
    return [];
  }
});

ipcMain.handle("export-single-document", async (event, { folderPath, fileName, formData, options, commune, profileName, exportYear }) => {
  try {
    const projectRoot = path.dirname(getTemplatesDir());
    const fullFolderPath = path.join(projectRoot, folderPath);
    const filePath = path.join(fullFolderPath, fileName);
    if (!fs.existsSync(filePath)) { 
      throw new Error(`Không tìm thấy file: ${fileName} trong ${folderPath}`);
    }
    
    let exportFileName = fileName;
    if (profileName) {
      const fileNameWithoutExt = path.basename(fileName, '.docx');
      const sanitizedProfileName = profileName.replace(/[<>:"/\\|?*]/g, '_');
      exportFileName = `${fileNameWithoutExt}-${sanitizedProfileName}.docx`;
    }
    
    let defaultPath;
    let defaultFolder;
    if (commune && profileName) {
      const baseFolder = await getOrCreateBaseFolder();
      if (baseFolder) {
        const folderName = path.basename(folderPath);
        const sanitizedProfileName = profileName.replace(/[<>:"/\\|?*]/g, '_');
        const year = exportYear || new Date().getFullYear();
        
        let villageName = null;
        if (formData && formData._selectedVillage) {
          villageName = formData._selectedVillage.trim();
          delete formData._selectedVillage;
        }
        
        const sanitizedVillageName = villageName ? villageName.replace(/[<>:"/\\|?*]/g, '_') : null;
        const yearFolder = path.join(baseFolder, String(year));
        const communeFolder = path.join(yearFolder, commune);
        const villageFolder = sanitizedVillageName ? path.join(communeFolder, sanitizedVillageName) : communeFolder;
        const profileSubFolder = path.join(villageFolder, sanitizedProfileName);
        const templateSubFolder = path.join(profileSubFolder, folderName);
        
        if (!fs.existsSync(yearFolder)) {
          fs.mkdirSync(yearFolder, { recursive: true });
        }
        if (!fs.existsSync(communeFolder)) {
          fs.mkdirSync(communeFolder, { recursive: true });
        }
        if (sanitizedVillageName && !fs.existsSync(villageFolder)) {
          fs.mkdirSync(villageFolder, { recursive: true });
        }
        if (!fs.existsSync(profileSubFolder)) {
          fs.mkdirSync(profileSubFolder, { recursive: true });
        }
        if (!fs.existsSync(templateSubFolder)) {
          fs.mkdirSync(templateSubFolder, { recursive: true });
        }
        
        defaultFolder = templateSubFolder;
        defaultPath = path.join(templateSubFolder, exportFileName);
      } else {
        defaultFolder = global.lastOutputFolder || app.getPath('downloads');
        defaultPath = path.join(defaultFolder, exportFileName);
      }
    } else {
      defaultFolder = global.lastOutputFolder || app.getPath('downloads');
      defaultPath = path.join(defaultFolder, exportFileName);
    }
    
    const result = await dialog.showSaveDialog({
      title: 'Lưu văn bản',
      defaultPath: defaultPath,
      filters: [
        { name: 'Word Documents', extensions: ['docx'] },
        { name: 'All Files', extensions: ['*'] }
      ],
      properties: ['createDirectory']
    });
    if (result.canceled || !result.filePath) { 
      throw new Error('Người dùng đã hủy lưu văn bản');
    }
    const outputPath = result.filePath;
    const outputFolder = path.dirname(outputPath);
    global.lastOutputFolder = outputFolder;
    const generateOptions = options ? {
      phMapping: options.phMapping || {}, 
      visibleSubgroups: options.visibleSubgroups ? new Set(options.visibleSubgroups) : new Set(),
      enabledGroups: options.enabledGroups ? new Set(options.enabledGroups) : new Set()
    } : {};
    await generateDocx(filePath, formData, outputPath, generateOptions);
    if (!fs.existsSync(outputPath)) { 
      throw new Error('Tạo văn bản thất bại');
    }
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
    if (!fs.existsSync(localStorageDir)) { 
      fs.mkdirSync(localStorageDir, { recursive: true });
    }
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
    if (!fs.existsSync(localStorageDir)) { 
      fs.mkdirSync(localStorageDir, { recursive: true });
    }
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
    if (!fs.existsSync(sourcePath)) { 
      throw new Error('Không tìm thấy file nguồn');
    }
    if (!fs.existsSync(targetFolder)) { 
      fs.mkdirSync(targetFolder, { recursive: true });
    }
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
    if (!fs.existsSync(filePath)) { 
      throw new Error('Không tìm thấy file');
    }
    await shell.openPath(filePath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("delete-file-path", async (event, filePath) => {
  try {
    const safePath = assertAllowedAppPath(filePath);
    if (!fs.existsSync(safePath)) { 
      throw new Error('Không tìm thấy file');
    }
    fs.unlinkSync(safePath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("rename-file", async (event, { oldPath, newPath }) => {
  try {
    const safeOldPath = assertAllowedAppPath(oldPath);
    const safeNewPath = assertAllowedAppPath(newPath);
    if (!fs.existsSync(safeOldPath)) { 
      throw new Error('Không tìm thấy file cũ');
    }
    if (safeOldPath.toLowerCase() !== safeNewPath.toLowerCase() && fs.existsSync(safeNewPath)) { 
      throw new Error('File mới đã tồn tại');
    }
    fs.renameSync(safeOldPath, safeNewPath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle("read-folder-config", async (event, folderPath) => {
  try {
    const safeFolderPath = assertAllowedFolderPath(folderPath);
    const configPath = path.join(safeFolderPath, "config.json");
    if (!fs.existsSync(configPath)) { return null;}
    const data = fs.readFileSync(configPath, "utf8");
    return JSON.parse(data);
  } catch (err) {
    throw new Error(`Không thể đọc config: ${err.message}`);
  }
});

ipcMain.handle("write-folder-config", async (event, folderPath, config) => {
  try {
    const safeFolderPath = assertAllowedFolderPath(folderPath);
    const configPath = path.join(safeFolderPath, "config.json");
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
    if (!fs.existsSync(configPath)) { return null;}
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
    if (!fs.existsSync(backupPath)) { 
      throw new Error('Không tìm thấy file backup');
    }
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

function initializeStorage() {
  const dbPath = migrateDatabaseIfNeeded();
  storageAdapter = new StorageAdapter(dbPath);
  if (storageAdapter.db) { 
    searchAPI = new SearchAPI(storageAdapter.db);
  }
}

ipcMain.handle("storage-read", async (event, storageType) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    return await storageAdapter.read();
  } catch (error) {
    console.error('❌ Error in storage-read:', error);
    return { success: false, error: error.message, data: {} };
  }
});

ipcMain.handle("storage-write", async (event, storageType, data) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    return await storageAdapter.write(data);
  } catch (error) {
    console.error('❌ Error in storage-write:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("storage-backup", async (event) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const { filePath: savePath } = await dialog.showSaveDialog({
      title: 'Backup Database',
      defaultPath: `theword_backup_${new Date().toISOString().split('T')[0]}.db`,
      filters: [{ name: 'SQLite Database', extensions: ['db'] }]
    });
    if (!savePath) { return { success: false, error: 'Cancelled' };}
    return await storageAdapter.backup(savePath);
  } catch (error) {
    console.error('❌ Error in storage-backup:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("storage-clear-all", async (event) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const t0 = Date.now();
    const deletedGroups = storageAdapter.db.getAllDataGroupCount();
    const deletedProfiles = storageAdapter.db.getAllProfileCount();
    let success = false;
    try {
      success = storageAdapter.db.clearAllData();
    } catch (clearError) {
      console.error('❌ clearAllData error:', clearError);
      return { success: false, error: clearError.message || String(clearError) };
    }
    return {
      success,
      message: `Đã xóa ${deletedProfiles} profiles và ${deletedGroups} data groups trong ${Date.now() - t0}ms`,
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
    if (!storageAdapter) { initializeStorage();}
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

ipcMain.handle("save-data-groups-batch", async (event, commune, profile, groupsMap) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const profileExists = await storageAdapter.profileExists(commune, profile);
    if (!profileExists) {
      const createResult = await storageAdapter.createProfile(commune, profile);
      if (!createResult.success) {
        return { success: false, error: createResult.error };
      }
    }
    const t0 = Date.now();
    storageAdapter.db.batchSaveDataGroups(commune, profile, groupsMap);
    return { success: true, time: Date.now() - t0 };
  } catch (error) {
    console.error('❌ Error in save-data-groups-batch:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("delete-data-group", async (event, commune, profile, groupKey) => {
  try {
    if (!storageAdapter) { initializeStorage();}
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

ipcMain.handle("reload-session-data", async (event) => {
  try {
    return { success: true };
  } catch (error) {
    console.error('❌ Error in reload-session-data handler:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("delete-profile", async (event, commune, profile) => {
  try {
    if (!storageAdapter) { initializeStorage();}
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
    if (!storageAdapter) { initializeStorage();}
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
    if (!storageAdapter) { initializeStorage();}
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
    if (!storageAdapter) { initializeStorage();}
    const t0 = Date.now();
    const profiles = await storageAdapter.getAllProfilesStructured();
    return { success: true, data: profiles };
  } catch (error) {
    console.error('❌ Error in get-all-profiles:', error);
    return { success: false, error: error.message, data: {} };
  }
});

ipcMain.handle("get-profile-data", async (event, commune, profileName) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const data = await storageAdapter.getProfileData(commune, profileName);
    return { success: true, data };
  } catch (error) {
    console.error('❌ Error in get-profile-data:', error);
    return { success: false, error: error.message, data: {} };
  }
});

ipcMain.handle("vacuum-analyze", async () => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const result = storageAdapter.db.vacuumAndAnalyze();
    return { success: result };
  } catch (error) {
    console.error('❌ Error in vacuum-analyze:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("search-data-similar", async (event, { field, value, groupType, excludeCommune, excludeProfile, matchType, limit }) => {
  try {
    if (!storageAdapter) { initializeStorage(); }
    const results = storageAdapter.searchDataByField(field, value, groupType, excludeCommune, excludeProfile, matchType, limit);
    return { success: true, data: results };
  } catch (error) {
    console.error('Error in search-data-similar:', error);
    return { success: false, error: error.message, data: [] };
  }
});

ipcMain.handle("find-profiles-by-fromref", async (event, { sourceCommune, sourceProfile, sourceGroup }) => {
  try {
    if (!storageAdapter) { initializeStorage(); }
    const results = storageAdapter.findProfilesByFromRef(sourceCommune, sourceProfile, sourceGroup);
    return { success: true, data: results };
  } catch (error) {
    console.error('Error in find-profiles-by-fromref:', error);
    return { success: false, error: error.message, data: [] };
  }
});

ipcMain.handle("find-profiles-referencing-result", async (event, { targetCommune, targetProfile }) => {
  try {
    if (!storageAdapter) { initializeStorage(); }
    const results = storageAdapter.findProfilesReferencingResult(targetCommune, targetProfile);
    return { success: true, data: results };
  } catch (error) {
    console.error('Error in find-profiles-referencing-result:', error);
    return { success: false, error: error.message, data: [] };
  }
});

ipcMain.handle("get-all-communes", async () => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const communes = await storageAdapter.getAllCommunes();
    return { success: true, data: communes };
  } catch (error) {
    console.error('❌ Error in get-all-communes:', error);
    return { success: false, error: error.message, data: [] };
  }
});

ipcMain.handle("delete-commune", async (event, communeName) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const result = await storageAdapter.deleteCommune(communeName);
    if (result) {
      return { success: true };
    } else {
      return { success: false, error: 'Commune not found or already deleted' };
    }
  } catch (error) {
    console.error('❌ Error in delete-commune:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-commune-profiles", async (event, commune) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const profiles = await storageAdapter.getCommuneProfiles(commune);
    return { success: true, data: profiles };
  } catch (error) {
    console.error('❌ Error in get-commune-profiles:', error);
    return { success: false, error: error.message, data: [] };
  }
});

ipcMain.handle("get-profile-metadata-all", async () => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const metadata = await storageAdapter.getAllProfileMetadata();
    return { success: true, data: metadata };
  } catch (error) {
    console.error('❌ Error in get-profile-metadata-all:', error);
    return { success: false, error: error.message, data: {} };
  }
});

ipcMain.handle("create-profile", async (event, commune, profileName) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const result = await storageAdapter.createProfile(commune, profileName);
    return result;
  } catch (error) {
    console.error('❌ Error in create-profile:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("update-profile-last-used", async (event, commune, profileName) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const result = await storageAdapter.updateProfileLastUsed(commune, profileName);
    return result;
  } catch (error) {
    console.error('❌ Error in update-profile-last-used:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("profile-exists", async (event, commune, profileName) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const exists = await storageAdapter.profileExists(commune, profileName);
    return { success: true, exists };
  } catch (error) {
    console.error('❌ Error in profile-exists:', error);
    return { success: false, error: error.message, exists: false };
  }
});

ipcMain.handle("sync-word-file-mappings", async (event, commune, profileName, wordFiles) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const result = await storageAdapter.syncWordFileMappings(commune, profileName, wordFiles);
    return result;
  } catch (error) {
    console.error('❌ Error in sync-word-file-mappings:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-word-file-mappings", async (event, commune, profileName) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const result = await storageAdapter.getWordFileMappingsWithId(commune, profileName);
    return result;
  } catch (error) {
    console.error('❌ Error in get-word-file-mappings:', error);
    return { success: false, error: error.message, data: {} };
  }
});

ipcMain.handle("storage-export", async (event, storageType) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const { filePath: savePath } = await dialog.showSaveDialog({
      title: `Export ${storageType} storage`,
      defaultPath: `Data_BackUp_${Date.now()}.twdata`,
      filters: [{ name: 'Encrypted Data', extensions: ['twdata'] }]
    });

    if (!savePath) {
      return { success: false, error: 'Cancelled' };
    }
    const dbPath = storageAdapter.db.dbPath;
    if (!fs.existsSync(dbPath)) { 
      throw new Error('Database file not found');
    }

    const metadata = {
      exportedAt: Date.now(),
      exportedFrom: 'SQLite',
      version: TWDATA_VERSION,
      type: 'full-storage',
      storageType: storageType || 'full'
    };
    const tempOutput = `${savePath}.part`;
    try {
      await encryptStreamToFile(fs.createReadStream(dbPath), tempOutput, metadata, { gzip: true });
      fs.renameSync(tempOutput, savePath);
      return { success: true, exportPath: savePath };
    } finally {
      if (fs.existsSync(tempOutput)) { try { fs.unlinkSync(tempOutput); } catch (_) {} }
    }
  } catch (error) {
    console.error('❌ Error in storage-export:', error);
    return { success: false, error: error.message };
  }
});

let baseFolderPath = null;

async function getOrCreateBaseFolder() {
  if (baseFolderPath && fs.existsSync(baseFolderPath)) { return baseFolderPath;}
  const settingsPath = path.join(app.getPath('userData'), 'base-folder-settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const content = fs.readFileSync(settingsPath, 'utf8');
      const settings = JSON.parse(content);
      if (settings.baseFolder && fs.existsSync(settings.baseFolder)) {
        baseFolderPath = settings.baseFolder;
        return baseFolderPath;
      }
    } catch (error) {
      console.error('Error loading base folder settings:', error);
    }
  }
  const defaultFolder = 'D:\\Ho So Dia Chinh';
  if (fs.existsSync('D:\\')) {
    try {
      if (!fs.existsSync(defaultFolder)) {
        fs.mkdirSync(defaultFolder, { recursive: true });
      }
      saveBaseFolderSettings(defaultFolder);
      return defaultFolder;
    } catch (error) {
      console.error('Error creating default folder on D:\\', error);
    }
  }
  const fallbackFolder = 'C:\\Ho So Dia Chinh';
  
  try {
    if (!fs.existsSync(fallbackFolder)) {
      fs.mkdirSync(fallbackFolder, { recursive: true });
    }
    saveBaseFolderSettings(fallbackFolder);
    return fallbackFolder;
  } catch (error) {
    console.error('Error creating fallback folder:', error);
    return null;
  }
}

function saveBaseFolderSettings(folder) {
  const settingsPath = path.join(app.getPath('userData'), 'base-folder-settings.json');
  fs.writeFileSync(settingsPath, JSON.stringify({ baseFolder: folder }, null, 2));
  baseFolderPath = folder;
}

ipcMain.handle("get-base-folder", async () => {
  try {
    const settingsPath = path.join(app.getPath('userData'), 'base-folder-settings.json');
    const folder = await getOrCreateBaseFolder();
    return { success: true, folder,  userDataPath: app.getPath('userData'),
      settingsPath,
      settingsExists: fs.existsSync(settingsPath)
    };
  } catch (error) {
    console.error('❌ Error in get-base-folder:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("set-base-folder", async (event, folderPath) => {
  try {
    if (!folderPath) { 
      return { success: false, error: 'Folder path is required' };
    }
    if (!fs.existsSync(folderPath)) { 
      fs.mkdirSync(folderPath, { recursive: true });
    }
    saveBaseFolderSettings(folderPath);
    return { success: true, folder: folderPath };
  } catch (error) {
    console.error('❌ Error in set-base-folder:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("choose-base-folder", async () => {
  try {
    const result = await dialog.showOpenDialog({
      title: 'Chọn thư mục gốc "Ho So Dia Chinh"',
      properties: ['openDirectory', 'createDirectory'],
      buttonLabel: 'Chọn thư mục này'
    });
    
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return { success: false, error: 'Cancelled' };
    }
    
    const selectedPath = result.filePaths[0];
    saveBaseFolderSettings(selectedPath);
    return { success: true, folder: selectedPath };
  } catch (error) {
    console.error('❌ Error in choose-base-folder:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("scan-year-folders", async () => {
  try {
    const baseFolder = await getOrCreateBaseFolder();
    if (!baseFolder) { 
      return { success: true, years: [] }; 
    }
    const entries = fs.readdirSync(baseFolder, { withFileTypes: true });
    const yearSet = new Set();
    for (const entry of entries) {
      if (!entry.isDirectory()) { continue;}
      if (/^\d{4}$/.test(entry.name)) { yearSet.add(parseInt(entry.name, 10));}
    }
    const years = [...yearSet].sort((a, b) => b - a);
    return { success: true, years };
  } catch (error) {
    console.error('❌ Error in scan-year-folders:', error);
    return { success: true, years: [] };
  }
});

ipcMain.handle("scan-village-folders", async (event, { year, commune }) => {
  try {
    const baseFolder = await getOrCreateBaseFolder();
    if (!baseFolder || !year || !commune) { 
      return { success: true, villages: [] }; 
    }
    const communePath = path.join(baseFolder, String(year), commune);
    if (!fs.existsSync(communePath)) { 
      return { success: true, villages: [] };
    }
    const entries = fs.readdirSync(communePath, { withFileTypes: true });
    const villages = [];
    
    for (const entry of entries) {
      if (!entry.isDirectory()) { continue;}
      villages.push(entry.name);
    }
    
    return { success: true, villages: villages.sort() };
  } catch (error) {
    console.error('❌ Error in scan-village-folders:', error);
    return { success: true, villages: [] };
  }
});

ipcMain.handle("scan-commune-folders", async (event, { year }) => {
  try {
    const baseFolder = await getOrCreateBaseFolder();
    
    if (!baseFolder || !year) { 
      return { success: true, communes: [] }; 
    }
    const yearPath = path.join(baseFolder, String(year));
    
    if (!fs.existsSync(yearPath)) { 
      return { success: true, communes: [] };
    }
    const entries = fs.readdirSync(yearPath, { withFileTypes: true });
    const communes = entries
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)
      .sort();
    
    return { success: true, communes };
  } catch (error) {
    console.error('❌ Error in scan-commune-folders:', error);
    return { success: true, communes: [] };
  }
});

ipcMain.handle("scan-profile-folders", async (event, { year, commune, village }) => {
  try {
    const baseFolder = await getOrCreateBaseFolder();
    
    if (!baseFolder || !year || !commune) { 
      return { success: true, profiles: [] }; 
    }
    
    let profilePath;
    if (village) {
      profilePath = path.join(baseFolder, String(year), commune, village);
    } else {
      profilePath = path.join(baseFolder, String(year), commune);
    }
    
    if (!fs.existsSync(profilePath)) { 
      return { success: true, profiles: [] };
    }
    
    const entries = fs.readdirSync(profilePath, { withFileTypes: true });
    const profiles = [];
    
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const entryPath = path.join(profilePath, entry.name);
      const hasTwdata = fs.readdirSync(entryPath).some(file => file.endsWith('.twdata'));
      
      if (hasTwdata) {
        profiles.push(entry.name);
      }
    }
    
    return { success: true, profiles: profiles.sort() };
  } catch (error) {
    console.error('❌ Error in scan-profile-folders:', error);
    return { success: true, profiles: [] };
  }
});

ipcMain.handle("scan-twdata-files", async (event, { year, commune, village, profile }) => {
  try {
    const baseFolder = await getOrCreateBaseFolder();
    
    if (!baseFolder || !year || !commune || !profile) { 
      return { success: true, files: [] }; 
    }
    
    let profilePath;
    if (village) {
      profilePath = path.join(baseFolder, String(year), commune, village, profile);
    } else {
      profilePath = path.join(baseFolder, String(year), commune, profile);
    }
    
    if (!fs.existsSync(profilePath)) { 
      return { success: true, files: [] };
    }
    
    const entries = fs.readdirSync(profilePath, { withFileTypes: true });
    const files = [];
    
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.twdata')) continue;
      
      const filePath = path.join(profilePath, entry.name);
      try {
        const stats = fs.statSync(filePath);
        const sizeKB = (stats.size / 1024).toFixed(2);
        const modified = new Date(stats.mtime).toLocaleDateString('vi-VN');
        
        files.push({
          name: entry.name,
          path: filePath,
          size: `${sizeKB} KB`,
          modified: modified
        });
      } catch (err) {
        console.warn('Cannot stat file:', filePath, err);
      }
    }
    
    files.sort((a, b) => a.name.localeCompare(b.name));
    return { success: true, files };
  } catch (error) {
    console.error('❌ Error in scan-twdata-files:', error);
    return { success: true, files: [] };
  }
});

ipcMain.handle("check-folder-has-twdata", async (event, { year, commune, folderName }) => {
  try {
    const baseFolder = await getOrCreateBaseFolder();
    if (!baseFolder || !year || !commune || !folderName) {
      return { success: false, hasTwdata: false };
    }
    
    const folderPath = path.join(baseFolder, String(year), commune, folderName);
    if (!fs.existsSync(folderPath)) {
      return { success: false, hasTwdata: false };
    }
    
    const entries = fs.readdirSync(folderPath);
    const hasTwdata = entries.some(file => file.endsWith('.twdata'));
    
    return { success: true, hasTwdata, folderPath };
  } catch (error) {
    console.error('❌ Error in check-folder-has-twdata:', error);
    return { success: false, hasTwdata: false, error: error.message };
  }
});
    
ipcMain.handle("storage-import-from-file", async (event, { filePath, targetCommune, targetProfile }) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    if (!fs.existsSync(filePath)) {
      throw new Error('File không tồn tại: ' + filePath);
    }
    const tempDecryptedPath = path.join(os.tmpdir(), `decrypt_${Date.now()}_${crypto.randomBytes(8).toString('hex')}.db`);
    const metadata = await decryptStreamToFile(filePath, tempDecryptedPath);
    
    if (!metadata || metadata.version !== TWDATA_VERSION) {
      if (fs.existsSync(tempDecryptedPath)) { try { fs.unlinkSync(tempDecryptedPath); } catch (_) {} }
      if (fs.existsSync(`${tempDecryptedPath}-wal`)) { try { fs.unlinkSync(`${tempDecryptedPath}-wal`); } catch (_) {} }
      if (fs.existsSync(`${tempDecryptedPath}-shm`)) { try { fs.unlinkSync(`${tempDecryptedPath}-shm`); } catch (_) {} }
      return {
        success: false,
        error: 'File không đúng định dạng. Chỉ hỗ trợ file .twdata streaming mới.'
      };
    }
    
    const Database = require('better-sqlite3');
    const importDb = new Database(tempDecryptedPath, { readonly: true });
    
    try {
      let actualProfileName = targetProfile;
      let actualCommune = targetCommune;
      
      if (metadata.type === 'single-profile' && metadata.profileName) {
        actualProfileName = metadata.profileName;
        actualCommune = metadata.commune || targetCommune;
      } else {
        const communes = importDb.prepare('SELECT * FROM communes').all();
        if (communes.length > 0) {
          const firstCommune = communes[0];
          actualCommune = firstCommune.name;
          
          const profiles = importDb.prepare('SELECT * FROM profiles WHERE commune_id = ?').all(firstCommune.id);
          if (profiles.length > 0) {
            actualProfileName = profiles[0].name;
          }
        }
      }
      
      const existingProfile = storageAdapter.db.getProfile(actualCommune, actualProfileName);
      if (existingProfile) {
        importDb.close();
        if (fs.existsSync(tempDecryptedPath)) { fs.unlinkSync(tempDecryptedPath); }
        if (fs.existsSync(`${tempDecryptedPath}-wal`)) { try { fs.unlinkSync(`${tempDecryptedPath}-wal`); } catch (_) {} }
        if (fs.existsSync(`${tempDecryptedPath}-shm`)) { try { fs.unlinkSync(`${tempDecryptedPath}-shm`); } catch (_) {} }
        return {
          success: false,
          alreadyExists: true,
          profileName: actualProfileName,
          commune: actualCommune,
          error: `Profile "${actualProfileName}" đã tồn tại trong xã "${actualCommune}"`
        };
      }

      const importCommune = importDb.prepare('SELECT * FROM communes WHERE name = ?').get(actualCommune);
      if (!importCommune) {
        importDb.close();
        if (fs.existsSync(tempDecryptedPath)) { fs.unlinkSync(tempDecryptedPath); }
        return { success: false, error: 'Không tìm thấy xã trong file import' };
      }
      
      const importProfile = importDb.prepare('SELECT * FROM profiles WHERE commune_id = ? AND name = ?').get(importCommune.id, actualProfileName);
      if (!importProfile) {
        importDb.close();
        if (fs.existsSync(tempDecryptedPath)) { fs.unlinkSync(tempDecryptedPath); }
        return { success: false, error: `Không tìm thấy profile "${actualProfileName}" trong file import` };
      }

      const dataGroups = importDb.prepare('SELECT * FROM data_groups WHERE profile_id = ?').all(importProfile.id);
      const mappings = importDb.prepare('SELECT * FROM word_files_mapping WHERE profile_id = ?').all(importProfile.id);
      const parsedGroups = [];
      for (const group of dataGroups) {
        parsedGroups.push({
          group_key: group.group_key,
          group_type: group.group_type,
          data: typeof group.data === 'string' ? JSON.parse(group.data) : group.data
        });
      }

      const wordFiles = {};
      for (const mapping of mappings) {
        if (!wordFiles[mapping.word_file]) { wordFiles[mapping.word_file] = {}; }
        wordFiles[mapping.word_file][mapping.placeholder] = mapping.group_key;
      }

      importDb.close();

      const importTransaction = storageAdapter.db.transaction(() => {
        storageAdapter.db.createProfile(actualCommune, actualProfileName, importProfile.created_at, importProfile.last_used);
        for (const group of parsedGroups) {
          storageAdapter.db.saveDataGroup(actualCommune, actualProfileName, group.group_key, group.group_type, group.data, false);
        }
        if (Object.keys(wordFiles).length > 0) {
          storageAdapter.db.syncWordFileMappings(actualCommune, actualProfileName, wordFiles);
        }
      });
      importTransaction();
      
      if (fs.existsSync(tempDecryptedPath)) { fs.unlinkSync(tempDecryptedPath); }
      if (fs.existsSync(`${tempDecryptedPath}-wal`)) { try { fs.unlinkSync(`${tempDecryptedPath}-wal`); } catch (_) {} }
      if (fs.existsSync(`${tempDecryptedPath}-shm`)) { try { fs.unlinkSync(`${tempDecryptedPath}-shm`); } catch (_) {} }
      
      return { 
        success: true, 
        importedCount: parsedGroups.length,
        profileName: actualProfileName,
        commune: actualCommune,
        message: `Đã import ${parsedGroups.length} nhóm dữ liệu vào profile "${actualProfileName}"`
      };
    } catch (importError) {
      try { importDb.close(); } catch (_) {}
      if (fs.existsSync(tempDecryptedPath)) { fs.unlinkSync(tempDecryptedPath); }
      if (fs.existsSync(`${tempDecryptedPath}-wal`)) { try { fs.unlinkSync(`${tempDecryptedPath}-wal`); } catch (_) {} }
      if (fs.existsSync(`${tempDecryptedPath}-shm`)) { try { fs.unlinkSync(`${tempDecryptedPath}-shm`); } catch (_) {} }
      throw importError;
    }
  } catch (error) {
    console.error('❌ Error importing twdata file:', error);
    return { 
      success: false, 
      error: error.message 
    };
  }
});

ipcMain.handle("profile-export", async (event, { commune, profileName, selectedFile = null, autoSave = false, exportYear, exportVillage }) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const tempDbPath = storageAdapter.db.exportProfileToDatabase(commune, profileName);

    try {
      let defaultPath;
      let defaultDir;
      
      if (autoSave && selectedFile) {
        const baseFolder = await getOrCreateBaseFolder();
        if (!baseFolder) {
          return { success: false, error: 'Chưa cấu hình thư mục gốc "Ho So Dia Chinh"' };
        }
        
        const templatesDir = getTemplatesDir();
        let templateFolder = null;
        const folders = fs.readdirSync(templatesDir, { withFileTypes: true }).filter(item => item.isDirectory()).map(item => item.name);
        
        for (const folder of folders) {
          const folderPath = path.join(templatesDir, folder);
          const files = fs.readdirSync(folderPath);
          if (files.includes(selectedFile)) {
            templateFolder = folder;
            break;
          }
        }
        
        if (!templateFolder) { 
          return { success: false, error: 'Không tìm thấy folder chứa file Word' };
        }
        
        const year = exportYear || new Date().getFullYear();
        const yearFolder = path.join(baseFolder, String(year));
        const communeFolder = path.join(yearFolder, commune);
        
        let targetFolder = communeFolder;
        if (exportVillage && exportVillage.trim()) {
          const sanitizedVillage = exportVillage.trim().replace(/[<>:"/\\|?*]/g, '_');
          targetFolder = path.join(communeFolder, sanitizedVillage);
        }
        
        const sanitizedProfileName = profileName.replace(/[<>:"/\\|?*]/g, '_');
        const profileSubFolder = path.join(targetFolder, sanitizedProfileName);
        
        if (!fs.existsSync(yearFolder)) {
          fs.mkdirSync(yearFolder, { recursive: true });
        }
        if (!fs.existsSync(communeFolder)) {
          fs.mkdirSync(communeFolder, { recursive: true });
        }
        if (targetFolder !== communeFolder && !fs.existsSync(targetFolder)) {
          fs.mkdirSync(targetFolder, { recursive: true });
        }
        if (!fs.existsSync(profileSubFolder)) {
          fs.mkdirSync(profileSubFolder, { recursive: true });
        }
        
        const fileName = `${sanitizedProfileName}.twdata`;
        defaultDir = profileSubFolder;
        defaultPath = path.join(profileSubFolder, fileName);
      } else {
        const sanitizedProfileName = profileName.replace(/[<>:"/\\|?*]/g, '_');
        defaultPath = `${sanitizedProfileName}.twdata`;
      }
      
      const result = await dialog.showSaveDialog({
        title: `Lưu hồ sơ ${profileName}`,
        defaultPath: defaultPath,
        filters: [{ name: 'Encrypted Data', extensions: ['twdata'] }],
        properties: defaultDir ? [] : undefined
      });
      
      if (result.canceled || !result.filePath) {
        return { success: false, error: 'Cancelled' };
      }
      
      const savePath = result.filePath;

      const metadata = {
        exportedAt: Date.now(),
        exportedFrom: 'SQLite',
        version: TWDATA_VERSION,
        type: 'single-profile',
        commune,
        profileName
      };
      const tempOutput = `${savePath}.part`;
      await encryptStreamToFile(fs.createReadStream(tempDbPath), tempOutput, metadata, { gzip: true });
      fs.renameSync(tempOutput, savePath);
      return { success: true, exportPath: savePath };
    } finally {
      if (fs.existsSync(tempDbPath)) { try { fs.unlinkSync(tempDbPath); } catch (_) {} }
    }
  } catch (error) {
    console.error('❌ Error in profile-export:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("storage-import", async (event, storageType) => {
  try {
    const { filePaths } = await dialog.showOpenDialog({
      title: `Import ${storageType} storage`,
      filters: [{ name: 'Encrypted Data', extensions: ['twdata'] }],
      properties: ['openFile']
    });
    if (!filePaths || filePaths.length === 0) { return { success: false, error: 'Cancelled' };}
    const importPath = filePaths[0];
    if (!fs.existsSync(importPath)) { return { success: false, error: 'File không tồn tại' };}
    if (!storageAdapter) { initializeStorage();}

    const tempDbPath = `${storageAdapter.db.dbPath}.restore.${Date.now()}`;
    let metadata;
    try {
      metadata = await decryptStreamToFile(importPath, tempDbPath);
    } catch (error) {
      return { success: false, error: error.message };
    }

    if (!metadata || metadata.version !== TWDATA_VERSION) {
      if (fs.existsSync(tempDbPath)) { try { fs.unlinkSync(tempDbPath); } catch (_) {} }
      if (fs.existsSync(`${tempDbPath}-wal`)) { try { fs.unlinkSync(`${tempDbPath}-wal`); } catch (_) {} }
      if (fs.existsSync(`${tempDbPath}-shm`)) { try { fs.unlinkSync(`${tempDbPath}-shm`); } catch (_) {} }
      return {
        success: false,
        error: 'File không đúng định dạng. Chỉ hỗ trợ file .twdata streaming mới.'
      };
    }

    const Database = require('better-sqlite3');
    const importDb = new Database(tempDbPath, { readonly: true });
    try {
      if (metadata.type === 'single-profile') {
        const { commune, profileName } = metadata;
        const existingProfile = storageAdapter.db.getProfile(commune, profileName);
        if (existingProfile) {
          importDb.close();
          if (fs.existsSync(tempDbPath)) { try { fs.unlinkSync(tempDbPath); } catch (_) {} }
          if (fs.existsSync(`${tempDbPath}-wal`)) { try { fs.unlinkSync(`${tempDbPath}-wal`); } catch (_) {} }
          if (fs.existsSync(`${tempDbPath}-shm`)) { try { fs.unlinkSync(`${tempDbPath}-shm`); } catch (_) {} }
          return {
            success: false,
            alreadyExists: true,
            commune: commune,
            profileName: profileName,
            error: `Profile "${profileName}" đã tồn tại trong xã "${commune}"`
          };
        }

        const importCommune = importDb.prepare('SELECT * FROM communes WHERE name = ?').get(commune);
        if (!importCommune) {
          return { success: false, error: 'Không tìm thấy xã trong file import' };
        }
        const importProfile = importDb.prepare('SELECT * FROM profiles WHERE commune_id = ? AND name = ?').get(importCommune.id, profileName);
        if (!importProfile) {
          return { success: false, error: 'Không tìm thấy profile trong file import' };
        }

        const dataGroups = importDb.prepare('SELECT * FROM data_groups WHERE profile_id = ?').all(importProfile.id);
        const mappings = importDb.prepare('SELECT * FROM word_files_mapping WHERE profile_id = ?').all(importProfile.id);
        const parsedGroups = [];
        for (const group of dataGroups) {
          parsedGroups.push({
            group_key: group.group_key,
            group_type: group.group_type,
            data: typeof group.data === 'string' ? JSON.parse(group.data) : group.data
          });
        }

        const wordFiles = {};
        for (const mapping of mappings) {
          if (!wordFiles[mapping.word_file]) { wordFiles[mapping.word_file] = {}; }
          wordFiles[mapping.word_file][mapping.placeholder] = mapping.group_key;
        }

        const importTransaction = storageAdapter.db.transaction(() => {
          storageAdapter.db.createProfile(commune, profileName, importProfile.created_at, importProfile.last_used);
          for (const group of parsedGroups) {
            storageAdapter.db.saveDataGroup(commune, profileName, group.group_key, group.group_type, group.data, false);
          }
          if (Object.keys(wordFiles).length > 0) {
            storageAdapter.db.syncWordFileMappings(commune, profileName, wordFiles);
          }
        });
        importTransaction();

        return {
          success: true,
          importedProfiles: 1,
          profiles: [{ commune, profileName }],
          message: `Import profile thành công!\n\nProfile: ${profileName}\nXã: ${commune}\nData groups: ${parsedGroups.length}`
        };
      }

      let importedProfiles = 0;
      let skippedProfiles = 0;
      let importedGroups = 0;
      const importedProfilesList = [];
      const parseErrors = [];
      const importCommunes = importDb.prepare('SELECT * FROM communes').all();
      const profilesData = [];

      for (const commune of importCommunes) {
        const importProfiles = importDb.prepare('SELECT * FROM profiles WHERE commune_id = ?').all(commune.id);
        for (const profile of importProfiles) {
          const existingProfile = storageAdapter.db.getProfile(commune.name, profile.name);
          if (existingProfile) {
            skippedProfiles++;
            continue;
          }
          const dataGroups = importDb.prepare('SELECT * FROM data_groups WHERE profile_id = ?').all(profile.id);
          const mappings = importDb.prepare('SELECT * FROM word_files_mapping WHERE profile_id = ?').all(profile.id);
          const parsedGroups = [];
          for (const group of dataGroups) {
            try {
              parsedGroups.push({
                group_key: group.group_key,
                group_type: group.group_type,
                data: typeof group.data === 'string' ? JSON.parse(group.data) : group.data
              });
            } catch (parseError) {
              parseErrors.push({ commune: commune.name, profile: profile.name, group_key: group.group_key, group_type: group.group_type, error: parseError.message });
            }
          }
          if (parseErrors.length > 0) { break;}
          const wordFiles = {};
          for (const mapping of mappings) {
            if (!wordFiles[mapping.word_file]) { wordFiles[mapping.word_file] = {}; }
            wordFiles[mapping.word_file][mapping.placeholder] = mapping.group_key;
          }
          profilesData.push({ commune: commune.name, profile, parsedGroups, wordFiles });
        }
      }

      if (parseErrors.length > 0) {
        const errorDetails = parseErrors.slice(0, 10).map(e => `  - ${e.commune}/${e.profile}/${e.group_key}: ${e.error}`).join('\n');
        const moreErrors = parseErrors.length > 10 ? `\n  ... và ${parseErrors.length - 10} lỗi khác` : '';
        return { success: false, error: `Không thể parse dữ liệu của ${parseErrors.length} group(s):\n${errorDetails}${moreErrors}` };
      }

      const txn = storageAdapter.db.transaction(() => {
        for (const profileData of profilesData) {
          storageAdapter.db.createProfile(profileData.commune, profileData.profile.name, profileData.profile.created_at, profileData.profile.last_used);
          importedProfiles++;
          importedProfilesList.push({ commune: profileData.commune, profileName: profileData.profile.name });
          for (const group of profileData.parsedGroups) {
            storageAdapter.db.saveDataGroup(profileData.commune, profileData.profile.name, group.group_key, group.group_type, group.data, false);
            importedGroups++;
          }
          if (Object.keys(profileData.wordFiles).length > 0) {
            storageAdapter.db.syncWordFileMappings(profileData.commune, profileData.profile.name, profileData.wordFiles);
          }
        }
      });
      txn();
      return {
        success: true,
        importedProfiles,
        importedGroups,
        skippedProfiles,
        profiles: importedProfilesList,
        message: `Import database thành công!\n\n✅ Đã import: ${importedProfiles} profiles\n\n⏭️ Đã bỏ qua: ${skippedProfiles} profiles (đã tồn tại)`
      };
    } finally {
      importDb.close();
      if (fs.existsSync(tempDbPath)) { try { fs.unlinkSync(tempDbPath); } catch (_) {} }
      if (fs.existsSync(`${tempDbPath}-wal`)) { try { fs.unlinkSync(`${tempDbPath}-wal`); } catch (_) {} }
      if (fs.existsSync(`${tempDbPath}-shm`)) { try { fs.unlinkSync(`${tempDbPath}-shm`); } catch (_) {} }
    }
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
    const t0 = Date.now();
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
    const t0 = Date.now();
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

ipcMain.handle("get-template-folders", async (event) => {
  try {
    const templatesDir = getTemplatesDir();
    if (!fs.existsSync(templatesDir)) { 
      return { success: true, folders: [] };
    }
    const items = fs.readdirSync(templatesDir, { withFileTypes: true });
    const folders = items.filter(item => item.isDirectory()).map(item => item.name).sort();
    return { success: true, folders };
  } catch (error) {
    console.error('❌ [Main] Error in get-template-folders:', error);
    return { success: false, error: error.message, folders: [] };
  }
});

ipcMain.handle("get-profiles-by-folder", async (event, folderName) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    if (!folderName) { 
      return { success: false, error: 'Folder name is required' };
    }
    const templatesDir = getTemplatesDir();
    const folderPath = path.join(templatesDir, folderName);
    if (!fs.existsSync(folderPath)) { 
      return { success: true, profiles: [] };
    }
    const files = fs.readdirSync(folderPath).filter(file => file.endsWith('.docx') && !file.startsWith('~$'));
    if (files.length === 0) { return { success: true, profiles: [] };}
    const db = storageAdapter.db.db;
    const placeholders = files.map(() => '?').join(',');
    const query = `
      SELECT DISTINCT c.name as commune_name, p.name as profile_name
      FROM profiles p
      INNER JOIN communes c ON c.id = p.commune_id
      INNER JOIN word_files_mapping wfm ON wfm.profile_id = p.id
      WHERE wfm.word_file IN (${placeholders})
      ORDER BY c.name, p.name
    `;
    
    const profiles = db.prepare(query).all(...files);
    
    return { 
      success: true, 
      profiles: profiles.map(p => ({
        commune: p.commune_name,
        profile: p.profile_name
      }))
    };
  } catch (error) {
    console.error('❌ [Main] Error in get-profiles-by-folder:', error);
    return { success: false, error: error.message, profiles: [] };
  }
});

ipcMain.handle("generate-preview", async (event, { folderPath, fileName, formData, options }) => {
  try {
    if (!folderPath || !fileName || !formData) { 
      throw new Error('Missing required parameters');
    }
    const sanitizedFileName = path.basename(fileName);
    if (!sanitizedFileName || sanitizedFileName === '.' || sanitizedFileName === '..') {
      throw new Error('Invalid file name');
    }
    
    const ext = path.extname(sanitizedFileName).toLowerCase();
    if (ext !== '.docx') { 
      throw new Error('Only .docx files are allowed for preview');
    }
    
    const projectRoot = path.dirname(getTemplatesDir());
    const fullFolderPath = path.join(projectRoot, folderPath);
    const filePath = path.join(fullFolderPath, sanitizedFileName);
    
    if (!fs.existsSync(filePath)) {
      throw new Error(`Không tìm thấy file: ${sanitizedFileName} trong ${folderPath}`);
    }
    
    const previewTempDir = path.join(os.tmpdir(), 'theword_preview');
    if (!fs.existsSync(previewTempDir)) {
      fs.mkdirSync(previewTempDir, { recursive: true, mode: 0o755 });
    }
    
    const timestamp = Date.now();
    const randomId = crypto.randomBytes(6).toString('hex');
    const nameWithoutExt = path.basename(sanitizedFileName, ext);
    const previewFileName = `preview_${timestamp}_${randomId}_${nameWithoutExt}.docx`;
    const previewPath = path.join(previewTempDir, previewFileName);
    const relativePath = path.relative(previewTempDir, previewPath);
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
      throw new Error('Invalid preview file path');
    }
    
    const generateOptions = options ? {
      phMapping: options.phMapping || {}, 
      visibleSubgroups: options.visibleSubgroups ? new Set(options.visibleSubgroups) : new Set(),
      enabledGroups: options.enabledGroups ? new Set(options.enabledGroups) : new Set()
    } : {};
    
    await generateDocx(filePath, formData, previewPath, generateOptions);
    if (!fs.existsSync(previewPath)) { 
      throw new Error('Tạo preview thất bại');
    }
    trackTempFile(previewPath);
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
      success: true, previewPath: null, fileName: fileName, fileSize: stats.size,
      timestamp: timestamp, html: html, messages: messages
    };
  } catch (err) {
    return {
      success: false,
      error: err.message
    };
  }
});

ipcMain.handle("delete-preview-file", async (event, filePath) => {
  try {
    if (!filePath || typeof filePath !== 'string') { 
      return { success: false, error: 'Invalid file path' };
    }
    const normalizedPath = path.normalize(filePath);
    const systemTempDir = os.tmpdir();
    const previewDir = path.join(systemTempDir, 'theword_preview');
    const relative = path.relative(previewDir, normalizedPath);
    const isInPreviewDir = relative && !relative.startsWith('..') && !path.isAbsolute(relative);
    const isInTempDir = normalizedPath.startsWith(systemTempDir);
    const fileName = path.basename(normalizedPath);
    const isPreviewFile = fileName.startsWith('preview_') && fileName.endsWith('.docx');
    
    if (!isInPreviewDir || !isInTempDir || !isPreviewFile) {
      console.warn(`⚠️ Rejected preview delete attempt for unauthorized path: ${filePath}`);
      return { success: false, error: 'Unauthorized file path' };
    }
    
    if (!fs.existsSync(normalizedPath)) { 
      return { success: true, deleted: false, message: 'File does not exist' };
    }
    
    const deleted = deleteFileSafe(normalizedPath, 3, 100);
    if (!deleted) {
      console.warn(`⚠️ Could not delete preview file (may be locked): ${normalizedPath}`);
      return { success: false, error: 'Failed to delete file' };
    }
    
    try {
      if (fs.existsSync(previewDir)) {
        const files = fs.readdirSync(previewDir);
        if (files.length === 0) {
          fs.rmdirSync(previewDir);
        }
      }
    } catch (err) {}
    return { success: true, deleted: true };
  } catch (error) {
    console.error('❌ Error in delete-preview-file:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("read-base-config", async () => {
  try {
    const baseConfigPath = getBaseConfigPath();
    if (!fs.existsSync(baseConfigPath)) { 
      throw new Error('baseConfig.json not found');
    }
    const config = readJsonFileCached(baseConfigPath);
    return config;
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("save-base-config", async (event, config) => {
  try {
    const baseConfigPath = getBaseConfigPath();
    const baseConfigDir = path.dirname(baseConfigPath);
    const backupPath = baseConfigPath.replace('.json', `.backup.${Date.now()}.json`);
    if (fs.existsSync(baseConfigPath)) { 
      fs.copyFileSync(baseConfigPath, backupPath);
    }
    const formattedConfig = formatConfig(config);
    fs.writeFileSync(baseConfigPath, formattedConfig, 'utf-8');
    try {
      const files = fs.readdirSync(baseConfigDir);
      const backupFiles = files
        .filter(file => file.startsWith('baseConfig.backup.') && file.endsWith('.json'))
        .map(file => ({ name: file, path: path.join(baseConfigDir, file), timestamp: parseInt(file.match(/baseConfig\.backup\.(\d+)\.json/)?.[1] || '0')}))
        .sort((a, b) => b.timestamp - a.timestamp);
      const maxBackups = 2;
      if (backupFiles.length > maxBackups) {
        const filesToDelete = backupFiles.slice(maxBackups);
        filesToDelete.forEach(file => {
          try {
            fs.unlinkSync(file.path);
          } catch (err) {
            console.error(`Failed to delete backup ${file.name}:`, err);
          }
        });
      }
    } catch (cleanupError) {
      console.error('Error cleaning up old backups:', cleanupError);
    }
    return { success: true, backupPath };
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("write-base-config", async (event, placeholderConfigs) => {
  try {
    const baseConfigPath = getBaseConfigPath();
    if (!fs.existsSync(baseConfigPath)) { 
      throw new Error(`baseConfig.json không tồn tại tại: ${baseConfigPath}`);
    }
    try {
      fs.accessSync(baseConfigPath, fs.constants.W_OK);
    } catch (err) {
      throw new Error(`Không có quyền ghi vào baseConfig.json tại: ${baseConfigPath}`);
    }
    
    const config = readJsonFileCached(baseConfigPath);
    const placeholdersBySchema = {};
    Object.entries(placeholderConfigs).forEach(([placeholder, configData]) => {
      const schema = configData.schema;
      if (!schema || schema === '') { 
        throw new Error(`Placeholder "${placeholder}" không có schema. Vui lòng chọn nhóm (PersonalInfo/LandInfo/AssetInfo/ContractInfo/PageInfo).`);
      } 
      if (!config.fieldSchemas[schema]) { 
        throw new Error(`Schema "${schema}" không tồn tại trong baseConfig.`);
      }
      if (!placeholdersBySchema[schema]) { placeholdersBySchema[schema] = [];}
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
      invalidateConfigCache(baseConfigPath);
      clearExportCache();
    }
    return { success: true };
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("delete-field-from-base-config", async (event, { schemaName, fieldName }) => {
  try {
    const baseConfigPath = getBaseConfigPath();
    const config = readJsonFileCached(baseConfigPath);
    if (!config.fieldSchemas || !config.fieldSchemas[schemaName]) { 
      throw new Error(`Schema "${schemaName}" not found in baseConfig`);
    }
    const schema = config.fieldSchemas[schemaName];
    const fieldIndex = schema.fields.findIndex(f => f.name === fieldName);
    if (fieldIndex === -1) {
      throw new Error(`Field "${fieldName}" not found in schema "${schemaName}"`);
    }
    schema.fields.splice(fieldIndex, 1);
    fs.writeFileSync(baseConfigPath, formatConfig(config), 'utf-8');
    invalidateConfigCache(baseConfigPath);
    clearExportCache();
    return { success: true };
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("update-field-in-base-config", async (event, { schemaName, fieldName, updatedField }) => {
  try {
    const baseConfigPath = getBaseConfigPath();
    const config = readJsonFileCached(baseConfigPath);
    if (!config.fieldSchemas || !config.fieldSchemas[schemaName]) { 
      throw new Error(`Schema "${schemaName}" not found in baseConfig`);
    }
    const schema = config.fieldSchemas[schemaName];
    const fieldIndex = schema.fields.findIndex(f => f.name === fieldName);
    if (fieldIndex === -1) {
      throw new Error(`Field "${fieldName}" not found in schema "${schemaName}"`);
    }
    schema.fields[fieldIndex] = updatedField;
    fs.writeFileSync(baseConfigPath, formatConfig(config), 'utf-8');
    invalidateConfigCache(baseConfigPath);
    clearExportCache();
    return { success: true };
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("update-field-options", async (event, { fieldName, newOptions }) => {
  try {
    if (!fieldName) { throw new Error('Field name is required');}
    const baseConfigPath = getBaseConfigPath();
    const content = fs.readFileSync(baseConfigPath, 'utf-8');
    const config = JSON.parse(content);
    let fieldFound = false;
    for (const schemaName in config.fieldSchemas) {
      const schema = config.fieldSchemas[schemaName];
      const field = schema.fields?.find(f => f.name === fieldName);
      if (field) {
        field.options = newOptions;
        fieldFound = true;
        break;
      }
    }
    if (!fieldFound) { 
      throw new Error(`Field "${fieldName}" not found in baseConfig`);
    }
    fs.writeFileSync(baseConfigPath, formatConfig(config), 'utf-8');
    invalidateConfigCache(baseConfigPath);
    return { success: true };
  } catch (error) {
    throw error;
  }
});

ipcMain.handle("write-json-file", async (event, { path: filePath, data }) => {
  try {
    if (!filePath) { 
      throw new Error('File path is required');
    }
    const fullPath = path.isAbsolute(filePath) ? assertAllowedAppPath(filePath) : assertAllowedAppPath(path.join(__dirname, filePath));
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const jsonContent = JSON.stringify(data, null, 2);
    fs.writeFileSync(fullPath, jsonContent, 'utf-8');
    return { success: true, path: fullPath };
  } catch (error) {
    console.error('Error writing JSON file:', error);
    throw error;
  }
});

app.on('will-quit', async () => {
  try {
    const tmpDir = os.tmpdir();
    const files = fs.readdirSync(tmpDir);
    files.forEach(file => {
      if (file.endsWith('.tmp.ico') || file.includes('.restore.')) {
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
      row.eachCell((cell) => {cell.border = defaultBorder;});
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

ipcMain.handle("get-word-file-mappings-with-id", async (event, communeName, profileName) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const result = await storageAdapter.getWordFileMappingsWithId(communeName, profileName);
    return result;
  } catch (error) {
    console.error('❌ Error in get-word-file-mappings-with-id:', error);
    return { success: false, error: error.message, data: [] };
  }
});

ipcMain.handle("get-word-file-mappings-by-file", async (event, communeName, profileName, wordFile) => {
  try {
    if (!storageAdapter) { initializeStorage();}
    const result = await storageAdapter.getWordFileMappingsByFile(communeName, profileName, wordFile);
    return result;
  } catch (error) {
    console.error('❌ Error in get-word-file-mappings-by-file:', error);
    return { success: false, error: error.message, data: [] };
  }
});

function loadBaseConfigMaps() {
  const baseConfigPath = getBaseConfigPath();
  const cached = getCacheEntry(configMapCache, baseConfigPath);
  if (cached) { return cached;}
  const fieldOrderMap = {};
  const fieldLabelMap = {};
  const fieldSchemaMap = {};
  const aliasToMainMap = {};
  try {
    const baseConfig = readJsonFileCached(baseConfigPath);
    if (baseConfig.fieldSchemas) {
      Object.entries(baseConfig.fieldSchemas).forEach(([schemaName, schema]) => {
        if (schema.fields && Array.isArray(schema.fields)) {
          schema.fields.forEach(field => {
            fieldOrderMap[field.name] = field.order || 999;
            fieldLabelMap[field.name] = field.label || field.name;
            fieldSchemaMap[field.name] = schemaName;
            if (field.aliases) {
              const aliases = field.aliases.split(',').map(a => a.trim());
              aliases.forEach(alias => {
                fieldOrderMap[alias] = field.order || 999;
                fieldLabelMap[alias] = field.label || field.name;
                fieldSchemaMap[alias] = schemaName;
                aliasToMainMap[alias] = field.name;
              });
            }
          });
        }
      });
    }
  } catch (error) {
    console.warn('Could not load baseConfig for field ordering:', error.message);
  }

  const maps = { fieldOrderMap, fieldLabelMap, fieldSchemaMap, aliasToMainMap };
  setCacheEntry(configMapCache, baseConfigPath, maps, CACHE_TTL_MS.configMap, CACHE_LIMITS.configMap);
  return maps;
}

function getBaseNameAndSuffix(fieldName) {
  const match = fieldName.match(/^([A-Za-z_]+?)(\d*)$/);
  if (match) {return { baseName: match[1], suffix: match[2] || '' };}
  return { baseName: fieldName, suffix: '' };
}

function mergeProfileDataGroups(dataGroups, commune, storageAdapter, aliasToMainMap = {}) {
  const allFields = new Set();
  const mergedData = {};
  const suffixCounter = {};

  dataGroups.forEach(group => {
    if (!group.data || typeof group.data !== 'object') return;
    const groupKey = group.group_key || '';
    const groupMatch = groupKey.match(/^([A-Z]+)(\d*)(?:_\d{8}_\d{6,9})?$/);
    let groupType = '';
    let groupSuffix = '';
    if (groupMatch) {groupType = groupMatch[1]; groupSuffix = groupMatch[2] || '';}
    let dataToProcess = group.data;
    if (group.data.fromProfile && group.data.sourceGroup) {
      const refCommune = group.data.fromProfile.commune || commune;
      const refProfileName = group.data.fromProfile.profile;
      const refSourceGroup = group.data.sourceGroup;
      try {
        const refDataGroups = storageAdapter.db.getAllDataGroups(refCommune, refProfileName);
        const refGroup = refDataGroups.find(g => g.group_key === refSourceGroup);
        if (refGroup && refGroup.data) {
          dataToProcess = refGroup.data;
        } else {
          console.warn(`Reference not found: ${refCommune}/${refProfileName}/${refSourceGroup}`);
          return;
        }
      } catch (error) {
        console.error(`Error resolving reference:`, error);
        return;
      }
    }
    
    Object.keys(dataToProcess).forEach(fieldName => {
      if (fieldName === 'fromProfile' || fieldName === 'sourceGroup') return;
      const fieldMatch = fieldName.match(/^([A-Za-z_]+?)(\d*)$/);
      if (fieldMatch) {
        const fieldBase = fieldMatch[1];
        const autoGeneratedFields = ['gt', 'NameT', 'Sex', 'Ngay_Full', 'TDTich_LD', 'TDTich_LDC'];
        if (autoGeneratedFields.includes(fieldBase)) {return;}
      }
      
      const fieldValue = dataToProcess[fieldName];
      let finalFieldName = fieldName;

      if (fieldMatch) {
        const fieldBase = fieldMatch[1];
        const fieldSuffix = fieldMatch[2];
        if (aliasToMainMap[fieldBase]) {
          finalFieldName = aliasToMainMap[fieldBase] + fieldSuffix;
        } else if (groupSuffix && groupType) {
          if (!fieldSuffix) {
            finalFieldName = `${fieldBase}${groupSuffix}`;
          } else {
            finalFieldName = fieldName;
          }
        }
      }
      
      if (mergedData[finalFieldName] !== undefined && mergedData[finalFieldName] !== null && mergedData[finalFieldName] !== '') {
        const baseMatch = finalFieldName.match(/^([A-Za-z_]+?)(\d*)$/);
        if (baseMatch) {
          const base = baseMatch[1];
          const currentSuffix = baseMatch[2];
          if (!suffixCounter[base]) { suffixCounter[base] = new Set();}
          if (currentSuffix && currentSuffix !== '') { suffixCounter[base].add(parseInt(currentSuffix));}
          let nextSuffix = 1;
          if (currentSuffix && currentSuffix !== '') {
            const parsedSuffix = parseInt(currentSuffix);
            if (!isNaN(parsedSuffix)) {
              nextSuffix = parsedSuffix + 1;
            }
          }
          
          while (suffixCounter[base].has(nextSuffix) || mergedData[`${base}${nextSuffix}`] !== undefined) { nextSuffix++;}
          suffixCounter[base].add(nextSuffix);
          finalFieldName = `${base}${nextSuffix}`;
        }
      } else {
        const baseMatch = finalFieldName.match(/^([A-Za-z_]+?)(\d*)$/);
        if (baseMatch) {
          const base = baseMatch[1];
          const currentSuffix = baseMatch[2];
          if (!suffixCounter[base]) { suffixCounter[base] = new Set();}
          if (currentSuffix && currentSuffix !== '') {
            const parsedSuffix = parseInt(currentSuffix);
            if (!isNaN(parsedSuffix)) {
              suffixCounter[base].add(parsedSuffix);
            }
          }
        }
      }
      allFields.add(finalFieldName);
      mergedData[finalFieldName] = fieldValue;
    });
  });
  return { allFields, mergedData };
}

function filterMdsdFields(fields) {
  const fieldArray = Array.from(fields);
  const loaiDatGroups = {};
  
  fieldArray.forEach(fieldName => {
    const match = fieldName.match(/^MDSD_dat(_([A-Z]))?(_(D|S))?(\d+)?$/);
    if (match) {
      const letter = match[2] || '';
      const sizeDetail = match[4] || '';
      const numSuffix = match[5] || '';
      const baseKey = `MDSD_dat${letter ? `_${letter}` : ''}${numSuffix}`;
      const variantType = sizeDetail ? `_${sizeDetail}` : '';
      const fullVariant = `MDSD_dat${letter ? `_${letter}` : ''}${variantType}${numSuffix}`;
      if (!loaiDatGroups[baseKey]) { loaiDatGroups[baseKey] = [];}
      loaiDatGroups[baseKey].push({ fieldName, variant: fullVariant });
    }
  });
  
  const toRemove = new Set();
  Object.values(loaiDatGroups).forEach(group => {
    if (group.length > 1) {
      group.sort((a, b) => {
        const getPriority = (variant) => {
          if (variant.includes('_D')) return 3;
          if (variant.includes('_S')) return 2;
          return 1;
        };
        return getPriority(b.variant) - getPriority(a.variant);
      });
      for (let i = 1; i < group.length; i++) {
        toRemove.add(group[i].fieldName);
      }
    }
  });
  return fieldArray.filter(field => !toRemove.has(field));
}

function sortFields(fields, fieldOrderMap, fieldSchemaMap) {
  return Array.from(fields).sort((a, b) => {
    const { baseName: baseA, suffix: suffixA } = getBaseNameAndSuffix(a);
    const { baseName: baseB, suffix: suffixB } = getBaseNameAndSuffix(b);
    const schemaA = fieldSchemaMap[baseA] || fieldSchemaMap[a] || 'Unknown';
    const schemaB = fieldSchemaMap[baseB] || fieldSchemaMap[b] || 'Unknown';
    const numSuffixA = suffixA ? parseInt(suffixA) : 0;
    const numSuffixB = suffixB ? parseInt(suffixB) : 0;
    if (schemaA === 'PersonalInfo' && schemaB !== 'PersonalInfo') return -1;
    if (schemaA !== 'PersonalInfo' && schemaB === 'PersonalInfo') return 1;
    if (schemaA === 'PersonalInfo' && schemaB === 'PersonalInfo') {
      if (numSuffixA !== numSuffixB) return numSuffixA - numSuffixB;
      const orderA = fieldOrderMap[baseA] || fieldOrderMap[a] || 999;
      const orderB = fieldOrderMap[baseB] || fieldOrderMap[b] || 999;
      if (orderA !== orderB) return orderA - orderB;
      return baseA.localeCompare(baseB);
    }
    if (numSuffixA !== numSuffixB) return numSuffixA - numSuffixB;
    const schemaOrder = { 'PersonalInfo': 1, 'LandInfo': 2, 'ContractInfo': 3, 'PageInfo': 4, 'AssetInfo': 5 };
    const orderSchemaA = schemaOrder[schemaA] || 999;
    const orderSchemaB = schemaOrder[schemaB] || 999;
    if (orderSchemaA !== orderSchemaB) return orderSchemaA - orderSchemaB;
    const orderA = fieldOrderMap[baseA] || fieldOrderMap[a] || 999;
    const orderB = fieldOrderMap[baseB] || fieldOrderMap[b] || 999;
    if (orderA !== orderB) return orderA - orderB;
    return baseA.localeCompare(baseB);
  });
}

function createHeaders(fieldArray, fieldLabelMap, fieldSchemaMap) {
  const headers = ['STT', 'Tên hồ sơ', 'Ngày tạo'];
  fieldArray.forEach(fieldName => {
    const { baseName, suffix } = getBaseNameAndSuffix(fieldName);
    let label = fieldLabelMap[baseName] || fieldLabelMap[fieldName] || fieldName;
    const schema = fieldSchemaMap[baseName] || fieldSchemaMap[fieldName]; 
    if (suffix) {
      if (baseName.toLowerCase() === 'name') {
        label = `Họ và tên ${suffix}`;
      } else {
        label = `${label} ${suffix}`;
      }
    }
    if (schema === 'PageInfo') {
      if (fieldName === 'GenderPG' || baseName === 'GenderPG') {
        label = `[CQ] ${label}`;
      } else if (fieldName === 'NamePG' || baseName === 'NamePG') {
        label = `[CQ] ${label}`;
      }
    }
    headers.push(label);
  });
  return headers;
}

function styleHeaderRow(headerRow) {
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
}

function formatColumns(worksheet, fieldArray, fieldSchemaMap) {
  const path = require('path');
  const baseConfigPath = getBaseConfigPath();
  let fieldTypeMap = {};
  try {
    const baseConfig = readJsonFileCached(baseConfigPath);
    if (baseConfig.fieldSchemas) {
      Object.values(baseConfig.fieldSchemas).forEach(schema => {
        if (schema.fields && Array.isArray(schema.fields)) {
          schema.fields.forEach(field => {
            fieldTypeMap[field.name] = field.type;
          });
        }
      });
    }
  } catch (e) {}
  
  const alwaysTextFields = ['CCCD', 'MST', 'SDT', 'Phone', 'Fax', 'S_vaoso', 'GCN_so'];
  
  fieldArray.forEach((fieldName, index) => {
    const colIndex = index + 4;
    const column = worksheet.getColumn(colIndex);
    const { baseName } = getBaseNameAndSuffix(fieldName);
    const fieldType = fieldTypeMap[baseName] || fieldTypeMap[fieldName];
    const isAlwaysText = alwaysTextFields.some(textField => baseName === textField || fieldName === textField || baseName.includes(textField));
    
    if (isAlwaysText || fieldType === 'date' || fieldType === 'date_vn_legal' || fieldType === 'text' || fieldType === 'textarea' || fieldType === 'select' || fieldType === 'select-or-textarea') {
      column.numFmt = '@';
    } else if (fieldType === 'currency' || fieldType === 'number' || fieldType === 'compass') {
      column.numFmt = '#,##0';
    } else {
      column.numFmt = '@';
    }
  });
}

function addDataRows(worksheet, profilesData, fieldArray, processFormDataForExport) {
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
  
  profilesData.forEach((profile, index) => {
    const processedData = processFormDataForExport(profile.data);
    const rowData = [
      index + 1,
      profile.profileName,
      profile.createdAt ? new Date(profile.createdAt).toLocaleDateString('vi-VN') : ''
    ];
    
    fieldArray.forEach(fieldName => {
      let value = processedData[fieldName];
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
    row.eachCell((cell) => {cell.border = defaultBorder;});
  });
}

function autoFitColumns(worksheet, headers) {
  worksheet.columns.forEach((column, index) => {
    let maxLength = headers[index] ? headers[index].length : 10;
    column.eachCell({ includeEmpty: false }, (cell) => {
      const cellValue = cell.value ? String(cell.value) : '';
      if (cellValue.length > maxLength) { maxLength = cellValue.length;}
    });
    column.width = Math.min(maxLength + 2, 50);
  });
}

ipcMain.handle("export-commune-to-excel", async (event, { commune, dateFrom, dateTo }) => {
  try {
    const ExcelJS = require('exceljs');
    const { processFormDataForExport } = require('./logic/generate.js');
    if (!storageAdapter) { initializeStorage();}
    const { fieldOrderMap, fieldLabelMap, fieldSchemaMap, aliasToMainMap } = loadBaseConfigMaps();
    const profiles = storageAdapter.db.getProfilesByCommune(commune);
    if (!profiles || profiles.length === 0) { return { success: false, error: `Không có hồ sơ nào trong xã "${commune}"` };}
    const _getLastWord = (str) => { if (!str) return ''; const p = str.trim().split(/\s+/); for (let i = p.length - 1; i >= 0; i--) { if (!/^\d+$/.test(p[i])) return p[i]; } return p[p.length - 1]; };
    profiles.sort((a, b) => { const cmp = _getLastWord(a.name).localeCompare(_getLastWord(b.name), 'vi', { sensitivity: 'base' }); return cmp !== 0 ? cmp : (a.name || '').localeCompare(b.name || '', 'vi', { sensitivity: 'base' }); });
    let filteredProfiles = profiles;
    if (dateFrom || dateTo) {
      let fromDate = null;
      let toDate = null;
      
      if (dateFrom) {
        const [month, year] = dateFrom.split('/');
        fromDate = new Date(parseInt(year), parseInt(month) - 1, 1);
      }

      if (dateTo) {
        const [month, year] = dateTo.split('/');
        toDate = new Date(parseInt(year), parseInt(month) - 1, 1);
        toDate.setMonth(toDate.getMonth() + 1);
        toDate.setDate(0);
        toDate.setHours(23, 59, 59, 999);
      }
      
      filteredProfiles = profiles.filter(profile => {
        if (!profile.created_at) return false;
        const createdDate = new Date(profile.created_at);
        if (fromDate && createdDate < fromDate) return false;
        if (toDate && createdDate > toDate) return false;
        return true;
      });
    }
    
    if (filteredProfiles.length === 0) {
      return { success: false, error: 'Không có hồ sơ nào trong khoảng thời gian đã chọn' };
    }
    
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(commune);
    const allFieldsSet = new Set();
    const profilesData = [];
    
    for (const profile of filteredProfiles) {
      const dataGroups = storageAdapter.db.getAllDataGroups(commune, profile.name);
      if (dataGroups.length === 0) {continue;}
      const { allFields, mergedData } = mergeProfileDataGroups(dataGroups, commune, storageAdapter, aliasToMainMap);
      if (allFields.size === 0) {continue;}
      allFields.forEach(field => allFieldsSet.add(field));
      profilesData.push({
        profileName: profile.name,
        createdAt: profile.created_at,
        data: mergedData
      });
    }
    
    const filteredFields = filterMdsdFields(allFieldsSet);
    const fieldArray = sortFields(new Set(filteredFields), fieldOrderMap, fieldSchemaMap).filter(field => !field.startsWith('Chia_LD'));
    const headers = createHeaders(fieldArray, fieldLabelMap, fieldSchemaMap);
    const headerRow = worksheet.addRow(headers);
    styleHeaderRow(headerRow);
    formatColumns(worksheet, fieldArray, fieldSchemaMap);
    addDataRows(worksheet, profilesData, fieldArray, processFormDataForExport);
    autoFitColumns(worksheet, headers);
    const defaultFileName = `${commune}_${new Date().toISOString().split('T')[0]}.xlsx`;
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
    console.error('❌ Error in export-commune-to-excel:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("export-all-communes-to-excel", async (event, { communes, dateFrom, dateTo }) => {
  try {
    const ExcelJS = require('exceljs');
    const { processFormDataForExport } = require('./logic/generate.js');
    if (!storageAdapter) { initializeStorage();}
    const { fieldOrderMap, fieldLabelMap, fieldSchemaMap, aliasToMainMap } = loadBaseConfigMaps();
    const workbook = new ExcelJS.Workbook();
    let totalProfiles = 0;
    
    for (const commune of communes) {
      const profiles = storageAdapter.db.getProfilesByCommune(commune);
      if (!profiles || profiles.length === 0) continue;
      const _getLastWord2 = (str) => { if (!str) return ''; const p = str.trim().split(/\s+/); for (let i = p.length - 1; i >= 0; i--) { if (!/^\d+$/.test(p[i])) return p[i]; } return p[p.length - 1]; };
      profiles.sort((a, b) => { const cmp = _getLastWord2(a.name).localeCompare(_getLastWord2(b.name), 'vi', { sensitivity: 'base' }); return cmp !== 0 ? cmp : (a.name || '').localeCompare(b.name || '', 'vi', { sensitivity: 'base' }); });
      let filteredProfiles = profiles;
      if (dateFrom || dateTo) {
        let fromDate = null;
        let toDate = null;
        
        if (dateFrom) {
          const [month, year] = dateFrom.split('/');
          fromDate = new Date(parseInt(year), parseInt(month) - 1, 1);
        }

        if (dateTo) {
          const [month, year] = dateTo.split('/');
          toDate = new Date(parseInt(year), parseInt(month) - 1, 1);
          toDate.setMonth(toDate.getMonth() + 1);
          toDate.setDate(0);
          toDate.setHours(23, 59, 59, 999);
        }
        
        filteredProfiles = profiles.filter(profile => {
          if (!profile.created_at) return false;
          const createdDate = new Date(profile.created_at);
          if (fromDate && createdDate < fromDate) return false;
          if (toDate && createdDate > toDate) return false;
          return true;
        });
      }
      
      if (filteredProfiles.length === 0) continue;
      const worksheet = workbook.addWorksheet(commune);
      const allFieldsSet = new Set();
      const profilesData = [];
      
      for (const profile of filteredProfiles) {
        const dataGroups = storageAdapter.db.getAllDataGroups(commune, profile.name);
        if (dataGroups.length === 0) {continue;}
        const { allFields, mergedData } = mergeProfileDataGroups(dataGroups, commune, storageAdapter, aliasToMainMap);
        if (allFields.size === 0) {continue;}
        allFields.forEach(field => allFieldsSet.add(field));
        profilesData.push({profileName: profile.name, createdAt: profile.created_at, data: mergedData});
      }

      const filteredFields = filterMdsdFields(allFieldsSet);
      const fieldArray = sortFields(new Set(filteredFields), fieldOrderMap, fieldSchemaMap).filter(field => !field.startsWith('Chia_LD'));
      const headers = createHeaders(fieldArray, fieldLabelMap, fieldSchemaMap);
      const headerRow = worksheet.addRow(headers);
      styleHeaderRow(headerRow);
      formatColumns(worksheet, fieldArray, fieldSchemaMap);
      addDataRows(worksheet, profilesData, fieldArray, processFormDataForExport);
      autoFitColumns(worksheet, headers);
      totalProfiles += profilesData.length;
    }
    
    if (totalProfiles === 0) { return { success: false, error: 'Không có hồ sơ nào để xuất' };}
    
    const defaultFileName = `TatCaXa_${new Date().toISOString().split('T')[0]}.xlsx`;
    const { filePath, canceled } = await dialog.showSaveDialog({
      title: 'Chọn nơi lưu file Excel',
      defaultPath: path.join(app.getPath('downloads'), defaultFileName),
      filters: [
        { name: 'Excel Files', extensions: ['xlsx'] },
        { name: 'All Files', extensions: ['*'] }
      ],
      properties: ['createDirectory']
    });
    
    if (canceled || !filePath) { return { success: false, error: 'Đã hủy' };}
    await workbook.xlsx.writeFile(filePath);
    await shell.openPath(path.dirname(filePath));
    return { success: true, filePath: filePath, totalProfiles };
  } catch (error) {
    console.error('❌ Error in export-all-communes-to-excel:', error);
    return { success: false, error: error.message };
  }
});

function processFormDataForImport(data, fieldTypeMap = null) {
  const processedData = { ...data };
  const path = require('path');
  const baseConfigPath = getBaseConfigPath();
  let resolvedFieldTypeMap = fieldTypeMap;
  if (!resolvedFieldTypeMap) {
    resolvedFieldTypeMap = {};
    try {
      const baseConfig = readJsonFileCached(baseConfigPath);
      if (baseConfig.fieldSchemas) {
        Object.values(baseConfig.fieldSchemas).forEach(schema => {
          if (schema.fields && Array.isArray(schema.fields)) {
            schema.fields.forEach(field => {
              resolvedFieldTypeMap[field.name] = field.type;
              if (field.aliases) {
                const aliases = field.aliases.split(',').map(a => a.trim());
                aliases.forEach(alias => { resolvedFieldTypeMap[alias] = field.type;});
              }
            });
          }
        });
      }
    } catch (e) {}
  }

  const landTypesPath = path.join(__dirname, 'renderer', 'config', 'land_types.json');
  let reverseLandTypeMap = {};
  try {
    const landTypeMap = readJsonFileCached(landTypesPath);
    Object.entries(landTypeMap).forEach(([code, name]) => { reverseLandTypeMap[name] = code;});
  } catch (e) {}
  
  const landPricesPath = path.join(__dirname, 'renderer', 'config', 'land_prices.json');
  let landPricesData = [];
  try {
    const rawData = readJsonFileCached(landPricesPath);
    landPricesData = convertLandPricesToFlat(rawData);
  } catch (e) {}
  
  const getBaseName = (fieldName) => {
    const match = fieldName.match(/^([A-Za-z_]+?)(\d*)$/);
    return match ? match[1] : fieldName;
  };
  
  Object.keys(processedData).forEach(key => {
    const baseName = getBaseName(key);
    const fieldType = resolvedFieldTypeMap[baseName] || resolvedFieldTypeMap[key];
    const value = processedData[key];
    
    if (!value || typeof value !== 'string') return;
    if (fieldType === 'currency') {
      if (/^[\d,]+$/.test(value.trim())) {
        processedData[key] = value.replace(/,/g, '');
      }
    }
    
    else if (fieldType === 'land_type_size') {
      if (value.includes('m²:')) {
        try {
          const pairs = value.split(';').map(p => p.trim()).filter(Boolean);
          const parsedPairs = pairs.map(pair => {
            const match = pair.match(/^(\d+(?:\.\d+)?)m²:\s*(.+)$/);
            if (match) {
              const area = match[1];
              const landTypeName = match[2].trim();
              const code = reverseLandTypeMap[landTypeName] || landTypeName;
              return `${code}|${area}`;
            }
            return pair;
          });
          processedData[key] = parsedPairs.join(';');
        } catch (e) {}
      }
    }
    
    else if (fieldType === 'land_type_detail') {
      if (value.includes('Loại đất')) {
        try {
          const entries = value.split(';').map(e => e.trim()).filter(Boolean);
          const parsedEntries = entries.map(entry => {
            const codeMatch = entry.match(/Loại đất \d+:\s*([A-Z]+):/i);
            const locationMatch = entry.match(/Vị trí\s+(\d+)/);
            const areaMatch = entry.match(/Diện tích:\s*(\d+(?:\.\d+)?)m²/);
            if (codeMatch) {
              const code = codeMatch[1];
              const location = locationMatch ? locationMatch[1] : '';
              const area = areaMatch ? areaMatch[1] : '';
              return `${code}|${location}|${area}`;
            }
            return entry;
          });
          processedData[key] = parsedEntries.join(';');
        } catch (e) {}
      }
    }
    
    else if (fieldType === 'land_price_ref') {
      if (value.includes('Vị trí')) {
        try {
          const items = value.split(';').map(v => v.trim()).filter(Boolean);
          const landPriceIds = items.map(item => {
            const positionMatch = item.match(/Vị trí\s+(\d+)/);
            const position = positionMatch ? parseInt(positionMatch[1]) : 1;
            const description = item.replace(/:\s*Vị trí\s+\d+.*$/, '').trim();
            const matchingLandPrice = landPricesData.find(lp => {
              const parts = [];
              if (lp.subUnit && lp.subUnit.trim()) parts.push(lp.subUnit);
              if (lp.roadFrom && lp.roadFrom.trim() && lp.roadFrom !== '-') {
                parts.push(`đoạn từ ${lp.roadFrom}`);
              }
              if (lp.roadTo && lp.roadTo.trim() && lp.roadTo !== '-') {
                parts.push(`đến ${lp.roadTo}`);
              }
              
              let text;
              if (parts.length > 0) {
                text = parts.join(' ');
              } else {
                const landType = lp.landType || '';
                const isRiceLand = ['LUK', 'LUA', 'LUC'].includes(landType.toUpperCase());
                text = isRiceLand ? 'Đất NN' : landType;
              }
              return text === description;
            });
            
            if (matchingLandPrice) { return { id: matchingLandPrice.id, position };}
            return null;
          }).filter(Boolean);
          if (landPriceIds.length > 0) {
            processedData[key] = JSON.stringify(landPriceIds);
          }
        } catch (e) {}
      }
    }

    else if (fieldType === 'price_land') {
      if (value.includes('Giá đất:')) {
        try {
          const priceMatch = value.match(/Giá đất:\s*([\d,]+)\s*đồng\/m²/);
          if (priceMatch) {
            const priceInVND = priceMatch[1].replace(/,/g, '');
            const priceInThousands = Math.round(parseFloat(priceInVND) / 1000);
            processedData[key] = priceInThousands.toString();
          }
        } catch (e) {}
      }
    }
  
    else if (fieldType === 'htsd_custom') {
      if (typeof value === 'string' && value.trim()) {
        if (value.includes('m² Chung') || value.includes('m² Riêng')) {
          const chungMatch = value.match(/(\d+(?:\.\d+)?)m² Chung/);
          const riengMatch = value.match(/(\d+(?:\.\d+)?)m² Riêng/);
          const chung = chungMatch ? chungMatch[1] : '0';
          const rieng = riengMatch ? riengMatch[1] : '0';
          processedData[key] = {
            value: `Sử dụng chung|${chung}|${rieng}`,
            printMode: 'loai2'
          };
        }
        else {
          processedData[key] = {
            value: value.trim(),
            printMode: 'loai1'
          };
        }
      }
    }
    
    else if (typeof value === 'string' && /^[\d,]+$/.test(value.trim())) {
      processedData[key] = value.replace(/,/g, '');
    }
  });

  delete processedData.CC;
  Object.keys(processedData).forEach(key => {
    if (key.match(/^CC\d+$/)) delete processedData[key];
    if (key.match(/^ThueVND\d*$/)) delete processedData[key];
  });
  
  return processedData;
}

ipcMain.handle("import-excel-to-profiles", async (event, { buffer, fileName }) => {
  try {
    const ExcelJS = require('exceljs');
    if (!storageAdapter) { initializeStorage();}
    const { fieldLabelMap, aliasToMainMap } = loadBaseConfigMaps();
    const labelToFieldMap = {};
    const { fieldSchemaMap } = loadBaseConfigMaps();
    const fieldTypeMap = {};
    try {
      const baseConfig = readJsonFileCached(getBaseConfigPath());
      if (baseConfig.fieldSchemas) {
        Object.values(baseConfig.fieldSchemas).forEach(schema => {
          if (schema.fields && Array.isArray(schema.fields)) {
            schema.fields.forEach(field => {
              fieldTypeMap[field.name] = field.type;
            });
          }
        });
      }
    } catch (e) {
      console.warn('⚠️ Could not load fieldTypeMap:', e.message);
    }
    
    Object.entries(fieldLabelMap).forEach(([fieldName, label]) => {
      if (aliasToMainMap[fieldName]) {return;}
      labelToFieldMap[label] = fieldName;
    });
    
    labelToFieldMap['[CQ] Giới tính'] = 'GenderPG';
    labelToFieldMap['[CQ] Họ và tên'] = 'NamePG';
    labelToFieldMap['Giới tính'] = 'GT';
    labelToFieldMap['Họ và tên'] = 'Name';
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(buffer));
    let totalProfiles = 0;
    let imported = 0;
    let updated = 0;
    let skipped = 0;
    
    for (const worksheet of workbook.worksheets) {
      const commune = worksheet.name;
      const headerRow = worksheet.getRow(1);
      const headers = [];
      headerRow.eachCell((cell, colNumber) => {
        let headerValue = cell.value;
        if (headerValue && typeof headerValue === 'object') {
          if (headerValue.richText) {
            headerValue = headerValue.richText.map(t => t.text).join('');
          } else if (headerValue.text !== undefined) {
            headerValue = headerValue.text;
          } else {
            headerValue = cell.text || String(headerValue);
          }
        }
        headers[colNumber] = headerValue;
      });
      const profileNameCol = headers.indexOf('Tên hồ sơ');
      const createdAtCol = headers.indexOf('Ngày tạo');
      const sttCol = headers.indexOf('STT');
      
      if (profileNameCol === -1) {
        console.warn(`⚠️ No "Tên hồ sơ" column found in sheet ${commune}, skipping`);
        continue;
      }
      
      let rowCount = 0;
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const profileName = row.getCell(profileNameCol).value;
        if (!profileName) return;
        rowCount++;
        totalProfiles++;
        
        try {
          const existingProfile = storageAdapter.db.getProfile(commune, String(profileName));
          let isNew = false;
          if (!existingProfile) {
            let createdAtTimestamp = Date.now();
            if (createdAtCol !== -1) {
              const createdAtValue = row.getCell(createdAtCol).value;
              if (createdAtValue instanceof Date) {
                createdAtTimestamp = createdAtValue.getTime();
              } else if (typeof createdAtValue === 'string' && createdAtValue.trim()) {
                const dateMatch = createdAtValue.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
                if (dateMatch) {
                  const day = parseInt(dateMatch[1]);
                  const month = parseInt(dateMatch[2]) - 1;
                  const year = parseInt(dateMatch[3]);
                  const parsedDate = new Date(year, month, day);
                  if (!isNaN(parsedDate.getTime())) {
                    createdAtTimestamp = parsedDate.getTime();
                  }
                }
              } else if (typeof createdAtValue === 'number') {
                createdAtTimestamp = createdAtValue;
              }
            }
            storageAdapter.db.createProfile(commune, String(profileName), createdAtTimestamp, createdAtTimestamp);
            isNew = true;
          }
          
          const profileData = {};
          let fieldCount = 0;
          let emptyCount = 0;
          
          headers.forEach((header, colNumber) => {
            if (colNumber === 0 || colNumber === sttCol || colNumber === profileNameCol || colNumber === createdAtCol) return;
            if (!header) return;
            const cell = row.getCell(colNumber);
            let value = cell.value;
            if (value && typeof value === 'object') {
              if (value.richText) {
                value = value.richText.map(t => t.text).join('');
              }
              else if (value.result !== undefined) {
                value = value.result;
              }
              else if (value.text !== undefined) {
                value = value.text;
              }
              else if (value instanceof Date) {
                const day = String(value.getDate()).padStart(2, '0');
                const month = String(value.getMonth() + 1).padStart(2, '0');
                const year = value.getFullYear();
                value = `${day}/${month}/${year}`;
              }
              else {
                value = cell.text || String(value);
              }
            }
            
            const isEmpty = value === null || value === undefined || value === '' || (typeof value === 'string' && value.trim() === '');
            if (isEmpty) {emptyCount++; return;}
            let fieldName = header;
            const labelMatch = header.match(/^(.+?)\s+(\d+)$/);
            
            if (labelMatch) {
              const baseLabel = labelMatch[1];
              const suffix = labelMatch[2];
              const baseFieldName = labelToFieldMap[baseLabel];
              if (baseFieldName) {
                fieldName = `${baseFieldName}${suffix}`;
              } else {
                fieldName = header;
              }
            } else {
              const mapped = labelToFieldMap[header];
              if (mapped) {
                fieldName = mapped;
              } else {
                fieldName = header;
              }
            }
            
            const { baseName } = getBaseNameAndSuffix(fieldName);
            const isIDField = ['CCCD', 'MST', 'S_vaoso', 'GCN_so'].includes(baseName);
            
            if (isIDField && typeof value === 'number') {
              value = String(value);
              if (baseName === 'CCCD' && value.length < 12) {value = value.padStart(12, '0');}
              else if (baseName === 'MST' && value.length < 10) {
                value = value.padStart(10, '0');
              }
            }
            
            profileData[fieldName] = value;
            fieldCount++;
          });

          let cleanedProfileData = {};
          try {
            cleanedProfileData = processFormDataForImport(profileData, fieldTypeMap);
          } catch (processError) {
            console.error(`  ❌ processFormDataForImport failed:`, processError.message);
            console.error(processError.stack);
            cleanedProfileData = profileData;
          }
          
          if (Object.keys(cleanedProfileData).length > 0) {
            const oldGroups = storageAdapter.db.getAllDataGroups(commune, String(profileName));
            let deletedCount = 0;
            oldGroups.forEach(group => {
              try {
                const deleted = storageAdapter.db.deleteDataGroup(commune, String(profileName), group.group_key);
                if (deleted) deletedCount++;
              } catch (err) {
                console.warn(`⚠️ Delete failed for ${group.group_key}:`, err.message);
              }
            });
            
            const groupedData = {}; 
            const schemaGroups = {}; 
            const { fieldSchemaMap } = loadBaseConfigMaps();
            const hasTenPGWithSuffix = Object.keys(cleanedProfileData).some(f => /^TenPG\d+$/.test(f));
            const hasGTPGField = 'GTPG' in cleanedProfileData;
            const treatAsPersonalInfo = hasTenPGWithSuffix;
            if (treatAsPersonalInfo) {}
            
            Object.entries(cleanedProfileData).forEach(([fieldName, value]) => {
              const { baseName, suffix } = getBaseNameAndSuffix(fieldName);
              let schema = fieldSchemaMap[baseName] || fieldSchemaMap[fieldName];
              if (treatAsPersonalInfo) {
                if (baseName === 'GTPG' || fieldName === 'GTPG') {
                  schema = 'PersonalInfo';
                  const groupSuffix = suffix || '1';
                  if (!groupedData[groupSuffix]) {groupedData[groupSuffix] = {};}
                  groupedData[groupSuffix]['GT'] = value;
                  return;
                } else if (baseName === 'TenPG' || fieldName === 'TenPG') {
                  schema = 'PersonalInfo';
                  const groupSuffix = suffix || '1';
                  if (!groupedData[groupSuffix]) {groupedData[groupSuffix] = {};}
                  groupedData[groupSuffix]['Name'] = value;
                  return;
                }
              }
              
              if (Object.keys(groupedData).length + Object.keys(schemaGroups).length < 5) {}
              if (schema === 'PersonalInfo') {
                const groupSuffix = suffix || '1';
                if (!groupedData[groupSuffix]) {groupedData[groupSuffix] = {};}
                groupedData[groupSuffix][baseName] = value;
              }
              else if (schema === 'LandInfo') {
                const groupKey = suffix ? `INFO${suffix}` : 'INFO';
                if (!schemaGroups[groupKey]) {schemaGroups[groupKey] = {};}
                schemaGroups[groupKey][baseName] = value;
              }
              else if (schema === 'AssetInfo') {
                const groupKey = suffix ? `ASSET${suffix}` : 'ASSET';
                if (!schemaGroups[groupKey]) {schemaGroups[groupKey] = {};}
                schemaGroups[groupKey][baseName] = value;
              }
              else if (schema === 'ContractInfo') {
                const groupKey = suffix ? `CONTRACT${suffix}` : 'CONTRACT';
                if (!schemaGroups[groupKey]) {schemaGroups[groupKey] = {};}
                schemaGroups[groupKey][baseName] = value;
              }
              else if (schema === 'PageInfo') {
                if (!schemaGroups['HOME']) {schemaGroups['HOME'] = {};}
                schemaGroups['HOME'][fieldName] = value;
              }
              else {
                console.warn(`⚠️ Unknown schema for field ${fieldName}: ${schema}`);
              }
            });
            
            Object.entries(groupedData).forEach(([suffix, data]) => {});
            Object.entries(schemaGroups).forEach(([groupType, data]) => {});
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            const day = String(now.getDate()).padStart(2, '0');
            const hours = String(now.getHours()).padStart(2, '0');
            const minutes = String(now.getMinutes()).padStart(2, '0');
            const seconds = String(now.getSeconds()).padStart(2, '0');
            const milliseconds = String(now.getMilliseconds()).padStart(3, '0');
            const timestamp = `${year}${month}${day}_${hours}${minutes}${seconds}${milliseconds}`;
            let savedCount = 0;
            
            for (const [suffix, data] of Object.entries(groupedData)) {
              const groupKey = `MEN${suffix}_${timestamp}`;
              try {
                storageAdapter.db.saveDataGroup(commune, String(profileName), groupKey, `MEN${suffix}`, data, false);
                savedCount++;
              } catch (saveError) {
                console.error(`❌ Failed to save ${groupKey}:`, saveError.message);
              }
            }
          
            for (const [groupType, data] of Object.entries(schemaGroups)) {
              if (Object.keys(data).length === 0) continue;
              const groupKey = `${groupType}_${timestamp}`;
              try {
                storageAdapter.db.saveDataGroup(commune, String(profileName), groupKey, groupType, data, false);
                savedCount++;
              } catch (saveError) {
                console.error(`❌ Failed to save ${groupKey}:`, saveError.message);
              }
            }
            const verifyGroups = storageAdapter.db.getAllDataGroups(commune, String(profileName));
            if (savedCount > 0) {
              if (isNew) {
                imported++;
              } else {
                updated++;
              }
            } else {
              skipped++;
            }
          } else {
            skipped++;
          }
        } catch (error) {
          console.error(`❌ Error processing row ${rowNumber}:`, error.message);
          console.error(error.stack);
          skipped++;
        }
      });
    }
    return { success: true, totalProfiles, imported: imported + updated, skipped};
  } catch (error) {
    console.error('❌ Import error:', error);
    console.error(error.stack);
    return { success: false, error: error.message };
  }
});

function readGitHubToken() {
  try {
    const tokenPath = path.join(__dirname, '.github-token');
    if (!fs.existsSync(tokenPath)) { return null;}
    const content = fs.readFileSync(tokenPath, 'utf8');
    const token = content.split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('#'))[0];
    return token || null;
  } catch (error) {
    console.warn('Failed to read GitHub token:', error.message);
    return null;
  }
}

function readDownloadLink() {
  try {
    const linkPath = path.join(__dirname, '.download-link');
    if (!fs.existsSync(linkPath)) { return null;}
    const content = fs.readFileSync(linkPath, 'utf8');
    const link = content.split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('#') && line.startsWith('http'))[0];
    return link || null;
  } catch (error) {
    console.warn('Failed to read download link:', error.message);
    return null;
  }
}

async function checkForAppUpdates() {
  try {
    const currentVersion = getAppVersion();
    const githubToken = readGitHubToken();
    const downloadLink = readDownloadLink();
    const updateChecker = new UpdateChecker({
      owner: 'LuuTung0102',
      repo: 'TheWord',
      currentVersion: currentVersion,
      userDataDir: getUserDataDir(),
      targetBranch: 'quy',
      token: githubToken,
      downloadLink: downloadLink
    });
    const updateInfo = await updateChecker.checkForUpdates(); 
    if (updateInfo && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-available', updateInfo);
    }
  } catch (error) {
    console.error('Error checking for updates:', error);
  }
}

ipcMain.handle('check-for-updates', async () => {
  try {
    const currentVersion = getAppVersion();
    const githubToken = readGitHubToken();
    const updateChecker = new UpdateChecker({
      owner: 'LuuTung0102',
      repo: 'TheWord',
      currentVersion: currentVersion,
      userDataDir: getUserDataDir(),
      targetBranch: 'quy',
      token: githubToken
    });
    return await updateChecker.forceCheck();
  } catch (error) {
    console.error('Error force checking updates:', error);
    return null;
  }
});

ipcMain.handle('skip-update-version', async (event, version) => {
  try {
    const githubToken = readGitHubToken();
    const updateChecker = new UpdateChecker({
      owner: 'LuuTung0102',
      repo: 'TheWord',
      currentVersion: getAppVersion(),
      userDataDir: getUserDataDir(),
      targetBranch: 'quy',
      token: githubToken
    });
    updateChecker.skipVersion(version);
    return { success: true };
  } catch (error) {
    console.error('Error skipping update version:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-current-version', async () => { 
  return getAppVersion();
});

ipcMain.handle('open-external-url', async (event, url) => {
  try {
    await shell.openExternal(url);
    return { success: true };
  } catch (error) {
    console.error('Error opening external URL:', error);
    return { success: false, error: error.message };
  }
});