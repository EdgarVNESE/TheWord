const { ipcMain, dialog, app, shell } = require("electron");
const path = require("path");
const StorageService = require("../services/storageService");
const FileService = require("../services/fileService");

let storageService;
let fileService;

function init(helpers) {
  storageService = new StorageService(
    helpers.getConfigDir,
    () => app.getPath('userData')
  );
  fileService = new FileService();
}

function register() {
  // Local storage handlers
  ipcMain.handle("read-local-storage", async (event) => {
    try {
      const data = storageService.readLocalStorage();
      return { success: true, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle("write-local-storage", async (event, data) => {
    try {
      storageService.writeLocalStorage(data);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // Session storage handlers
  ipcMain.handle("storage-read", async (event, storageType) => {
    try {
      const data = storageService.readSessionStorage();
      return { success: true, data };
    } catch (error) {
      console.error('[Storage] Read error:', error);
      return { success: false, error: error.message, data: {} };
    }
  });

  ipcMain.handle("storage-write", async (event, storageType, data) => {
    try {
      storageService.writeSessionStorage(data);
      return { success: true };
    } catch (error) {
      console.error('[Storage] Write error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("storage-export", async (event, storageType) => {
    try {
      const { filePath: savePath } = await dialog.showSaveDialog({
        title: `Export ${storageType} storage`,
        defaultPath: `theword_${storageType}_${Date.now()}.json`,
        filters: [{ name: 'JSON Files', extensions: ['json'] }]
      });

      if (!savePath) {
        return { success: false, error: 'Cancelled' };
      }

      storageService.exportStorage(savePath);
      return { success: true, exportPath: savePath };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("storage-import", async (event, storageType) => {
    try {
      const { filePaths } = await dialog.showOpenDialog({
        title: `Import ${storageType} storage`,
        filters: [{ name: 'JSON Files', extensions: ['json'] }],
        properties: ['openFile']
      });

      if (!filePaths || filePaths.length === 0) {
        return { success: false, error: 'Cancelled' };
      }

      storageService.importStorage(filePaths[0]);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // File operations
  ipcMain.handle("save-temp-file", async (event, { buffer, fileName }) => {
    try {
      return fileService.saveTempFile(buffer, fileName);
    } catch (error) {
      throw error;
    }
  });

  ipcMain.handle("copy-file-to-folder", async (event, { sourcePath, targetFolder, fileName }) => {
    try {
      return fileService.copyFileToFolder(sourcePath, targetFolder, fileName);
    } catch (err) {
      throw err;
    }
  });

  ipcMain.handle("open-file-path", async (event, filePath) => {
    try {
      fileService.openFile(filePath);
      await shell.openPath(filePath);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle("delete-file-path", async (event, filePath) => {
    try {
      fileService.deleteFile(filePath);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle("open-output-folder", async (event, filePath) => {
    try {
      const folderPath = fileService.getFolder(filePath);
      
      if (!folderPath) {
        const outputDir = path.join(__dirname, "..", "..", "output");
        if (fileService.folderExists(outputDir)) {
          await shell.openPath(outputDir);
          return { success: true };
        }
        return { success: false, error: 'Output folder not found' };
      }

      await shell.openPath(folderPath);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });
}

module.exports = { init, register };
