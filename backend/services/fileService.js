const path = require("path");
const fs = require("fs");
const os = require("os");

class FileService {
  saveTempFile(buffer, fileName) {
    const tempDir = os.tmpdir();
    const tempPath = path.join(tempDir, fileName);
    fs.writeFileSync(tempPath, Buffer.from(buffer));
    return tempPath;
  }

  copyFileToFolder(sourcePath, targetFolder, fileName) {
    if (!fs.existsSync(sourcePath)) {
      throw new Error('Không tìm thấy file nguồn');
    }
    
    if (!fs.existsSync(targetFolder)) {
      fs.mkdirSync(targetFolder, { recursive: true });
    }

    let targetPath = path.join(targetFolder, fileName);
    let finalFileName = fileName;
    let counter = 1;

    // Handle duplicate filenames
    while (fs.existsSync(targetPath)) {
      const ext = path.extname(fileName);
      const name = path.basename(fileName, ext);
      finalFileName = `${name}_${counter}${ext}`;
      targetPath = path.join(targetFolder, finalFileName);
      counter++;
    }

    fs.copyFileSync(sourcePath, targetPath);
    
    // Try to cleanup source
    try {
      fs.unlinkSync(sourcePath);
    } catch (cleanupError) {
      // Ignore cleanup errors
    }

    return finalFileName;
  }

  openFile(filePath) {
    if (!fs.existsSync(filePath)) {
      throw new Error('Không tìm thấy file');
    }
    return filePath;
  }

  deleteFile(filePath) {
    if (!fs.existsSync(filePath)) {
      throw new Error('Không tìm thấy file');
    }
    fs.unlinkSync(filePath);
  }

  getFolder(filePath) {
    if (!filePath) {
      return null;
    }
    
    const folderPath = path.dirname(filePath);
    if (!fs.existsSync(folderPath)) {
      return null;
    }
    
    return folderPath;
  }

  fileExists(filePath) {
    return fs.existsSync(filePath);
  }

  folderExists(folderPath) {
    return fs.existsSync(folderPath);
  }

  ensureFolder(folderPath) {
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }
    return folderPath;
  }
}

module.exports = FileService;
