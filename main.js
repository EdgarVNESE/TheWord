const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const ipcHandlers = require("./backend/ipc");

// ==================== PATH HELPERS ====================
function getTemplatesDir() {
  if (app.isPackaged) {
    const installDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord');
    return path.join(installDir, 'templates');
  } else {
    return path.join(__dirname, 'templates');
  }
}

function getConfigDir() {
  if (app.isPackaged) {
    const installDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord');
    return path.join(installDir, 'renderer', 'config');
  } else {
    return path.join(__dirname, 'renderer', 'config');
  }
}

// ==================== DIRECTORY SETUP ====================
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

function deleteFolderRecursive(folderPath) {
  if (!fs.existsSync(folderPath)) {
    return;
  }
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

function ensureTemplatesDir() {
  const templatesDir = getTemplatesDir();
  const installDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord');
  const resourceTemplatesDir = path.join(installDir, 'resources', 'templates');

  if (!fs.existsSync(templatesDir)) {
    fs.mkdirSync(templatesDir, { recursive: true });
  }

  if (app.isPackaged) {
    if (fs.readdirSync(templatesDir).length === 0 && fs.existsSync(resourceTemplatesDir)) {
      copyFolderRecursive(resourceTemplatesDir, templatesDir);
    }
    if (fs.existsSync(resourceTemplatesDir)) {
      try {
        deleteFolderRecursive(resourceTemplatesDir);
      } catch (err) {
        console.error('Không thể xóa templates trong resources:', err);
      }
    }
  }

  return templatesDir;
}

function ensureConfigDir() {
  const configDir = getConfigDir();
  const installDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'TheWord');
  const resourceConfigDir = path.join(installDir, 'resources', 'renderer', 'config');

  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  if (app.isPackaged) {
    if (fs.readdirSync(configDir).length === 0 && fs.existsSync(resourceConfigDir)) {
      copyFolderRecursive(resourceConfigDir, configDir);
    }
    if (fs.existsSync(resourceConfigDir)) {
      try {
        deleteFolderRecursive(resourceConfigDir);
      } catch (err) {
        console.error('Không thể xóa config trong resources:', err);
      }
    }
  }

  return configDir;
}

// ==================== WINDOW MANAGEMENT ====================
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
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.loadFile("index.html");
  mainWindow.webContents.session.webSecurity = false;

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ==================== APP LIFECYCLE ====================
app.whenReady().then(() => {
  ensureTemplatesDir();
  ensureConfigDir();

  // Register all IPC handlers
  ipcHandlers.registerAll({
    getTemplatesDir,
    getConfigDir,
    ensureTemplatesDir,
    ensureConfigDir
  });

  createWindow();
});

app.on('before-quit', async (event) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app-before-quit');
    event.preventDefault();
    setTimeout(() => {
      app.exit(0);
    }, 500);
  }
});

app.on('will-quit', async () => {
  await ipcHandlers.cleanup();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
