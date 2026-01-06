const { ipcMain, dialog, app } = require("electron");
const path = require("path");
const DocumentService = require("../services/documentService");

let documentService;
let getTemplatesDir;

function init(helpers) {
  getTemplatesDir = helpers.getTemplatesDir;
  documentService = new DocumentService(
    helpers.getTemplatesDir,
    () => app.getPath("temp")
  );
}

function register() {
  ipcMain.handle("export-word", async (event, { folderName, data, exportType }) => {
    try {
      if (exportType === "zip") {
        const { filePath } = await dialog.showSaveDialog({
          title: "Chọn nơi lưu file ZIP",
          defaultPath: `${folderName}.zip`,
          filters: [{ name: "Zip Files", extensions: ["zip"] }],
        });
        if (!filePath) return null;
        
        return await documentService.exportToZip(folderName, data, filePath);
      } else {
        const { filePaths } = await dialog.showOpenDialog({
          title: "Chọn thư mục lưu file Word",
          properties: ["openDirectory"],
        });
        if (!filePaths || !filePaths[0]) return null;
        
        return await documentService.exportToFolder(folderName, data, filePaths[0]);
      }
    } catch (err) {
      return null;
    }
  });

  ipcMain.handle("export-single-document", async (event, { folderPath, fileName, formData, options }) => {
    try {
      const projectRoot = path.dirname(getTemplatesDir());
      const fullFolderPath = path.join(projectRoot, folderPath);

      const defaultFolder = global.lastOutputFolder || app.getPath('downloads');
      const result = await dialog.showOpenDialog({
        title: 'Chọn thư mục lưu văn bản',
        defaultPath: defaultFolder,
        properties: ['openDirectory', 'createDirectory']
      });

      if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
        throw new Error('Người dùng đã hủy chọn thư mục');
      }

      const outputFolder = result.filePaths[0];
      global.lastOutputFolder = outputFolder;

      const exportResult = await documentService.exportSingleDocument(
        fullFolderPath,
        fileName,
        formData,
        outputFolder,
        options
      );

      return {
        success: true,
        outputPath: exportResult.outputPath,
        generatedPath: exportResult.outputPath,
        fileName: exportResult.fileName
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
      const generatedPaths = await documentService.exportDocuments(templateName, formData);
      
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
}

module.exports = { init, register };
