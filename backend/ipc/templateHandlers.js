const { ipcMain, shell } = require("electron");
const TemplateService = require("../services/templateService");

let templateService;

function init(helpers) {
  templateService = new TemplateService(helpers.getTemplatesDir, helpers.ensureTemplatesDir);
}

function register() {
  ipcMain.handle("load-placeholders", async (event, fileNames) => {
    try {
      return templateService.loadPlaceholders(fileNames);
    } catch (err) {
      return {};
    }
  });

  ipcMain.handle("get-templates-root", async () => {
    return templateService.getTemplatesRoot();
  });

  ipcMain.handle("get-templates", async () => {
    try {
      return templateService.getTemplates();
    } catch (err) {
      return [];
    }
  });

  ipcMain.handle("add-template", async (event, filePaths) => {
    try {
      return templateService.addTemplate(filePaths);
    } catch (err) {
      return null;
    }
  });

  ipcMain.handle("delete-template", async (event, fileName) => {
    try {
      return templateService.deleteTemplate(fileName);
    } catch (err) {
      return false;
    }
  });

  ipcMain.handle("open-template-file", async (event, fileName) => {
    try {
      const filePath = templateService.getTemplatePath(fileName);
      await shell.openPath(filePath);
      return true;
    } catch (error) {
      throw error;
    }
  });

  ipcMain.handle("check-folder-exists", async (event, folderPath) => {
    return templateService.folderExists(folderPath);
  });

  ipcMain.handle("get-files-in-folder", async (event, folderPath) => {
    try {
      return templateService.getFilesInFolder(folderPath);
    } catch (err) {
      return [];
    }
  });

  ipcMain.handle("get-file-placeholders", async (event, folderPath, fileName) => {
    try {
      return templateService.getFilePlaceholders(folderPath, fileName);
    } catch (err) {
      return [];
    }
  });

  ipcMain.handle("get-template-placeholders", async (event, folderPath) => {
    try {
      return templateService.getTemplatePlaceholders(folderPath);
    } catch (err) {
      return [];
    }
  });

  ipcMain.handle("get-placeholders", async (event, filePath) => {
    try {
      return templateService.getPlaceholdersFromFile(filePath);
    } catch (err) {
      return [];
    }
  });
}

module.exports = { init, register };
