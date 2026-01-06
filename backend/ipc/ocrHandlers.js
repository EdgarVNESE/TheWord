const { ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const ocrService = require("../../scripts/ocrService");

function init(helpers) {
  // No helpers needed for OCR
}

function register() {
  ipcMain.handle("save-temp-image", async (event, base64Data, side) => {
    try {
      const tempDir = path.join(os.tmpdir(), 'theword_ocr');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
      const fileName = `cccd_${side}_${Date.now()}.png`;
      const filePath = path.join(tempDir, fileName);
      const buffer = Buffer.from(base64Data, 'base64');
      fs.writeFileSync(filePath, buffer);
      return filePath;
    } catch (error) {
      throw new Error(`Failed to save temp image: ${error.message}`);
    }
  });

  ipcMain.handle("delete-temp-file", async (event, filePath) => {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      return true;
    } catch (error) {
      return false;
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
}

async function cleanup() {
  await ocrService.terminate();
}

module.exports = { init, register, cleanup };
