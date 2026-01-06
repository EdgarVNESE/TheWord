const { ipcMain } = require("electron");
const ConfigService = require("../services/configService");

let configService;

function init(helpers) {
  configService = new ConfigService(helpers.getConfigDir);
}

function register() {
  ipcMain.handle("load-main-config", async () => {
    try {
      return configService.loadMainConfig();
    } catch (err) {
      return null;
    }
  });

  ipcMain.handle("load-addresses", async () => {
    try {
      return configService.loadAddresses();
    } catch (err) {
      return [];
    }
  });

  ipcMain.handle("read-folder-config", async (event, folderPath) => {
    try {
      return configService.readFolderConfig(folderPath);
    } catch (err) {
      throw new Error(`Không thể đọc config: ${err.message}`);
    }
  });

  ipcMain.handle("write-folder-config", async (event, folderPath, config) => {
    try {
      configService.writeFolderConfig(folderPath, config);
      return true;
    } catch (err) {
      throw new Error(`Không thể ghi config: ${err.message}`);
    }
  });

  ipcMain.handle("backup-folder-config", async (event, folderPath) => {
    try {
      return configService.backupFolderConfig(folderPath);
    } catch (err) {
      throw new Error(`Không thể tạo backup: ${err.message}`);
    }
  });

  ipcMain.handle("restore-folder-config", async (event, backupPath, folderPath) => {
    try {
      configService.restoreFolderConfig(backupPath, folderPath);
      return true;
    } catch (err) {
      throw new Error(`Không thể khôi phục config: ${err.message}`);
    }
  });
}

module.exports = { init, register };
