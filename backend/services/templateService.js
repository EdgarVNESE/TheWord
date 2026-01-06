const path = require("path");
const fs = require("fs");
const { getPlaceholders } = require("../../logic/placeholder");

class TemplateService {
  constructor(getTemplatesDir, ensureTemplatesDir) {
    this.getTemplatesDir = getTemplatesDir;
    this.ensureTemplatesDir = ensureTemplatesDir;
  }

  loadPlaceholders(fileNames) {
    const placeholders = {};
    const templatesDir = this.getTemplatesDir();
    
    for (const fileName of fileNames) {
      const filePath = path.join(templatesDir, fileName);
      placeholders[fileName] = getPlaceholders(filePath);
    }
    return placeholders;
  }

  getTemplatesRoot() {
    return path.dirname(this.getTemplatesDir());
  }

  getTemplates() {
    const templatesDir = this.ensureTemplatesDir();
    const items = fs.readdirSync(templatesDir);
    const folders = [];

    for (const item of items) {
      const itemPath = path.join(templatesDir, item);
      const stat = fs.statSync(itemPath);
      if (stat.isDirectory()) {
        const filesInFolder = fs.readdirSync(itemPath).filter(f => f.endsWith(".docx"));
        folders.push({
          name: item,
          fileCount: filesInFolder.length,
          files: filesInFolder
        });
      }
    }
    return folders;
  }

  addTemplate(filePaths) {
    const destDir = this.getTemplatesDir();
    const addedFiles = [];

    filePaths.forEach((fp) => {
      const dest = path.join(destDir, path.basename(fp));
      fs.copyFileSync(fp, dest);
      addedFiles.push(dest);
    });

    return addedFiles;
  }

  deleteTemplate(fileName) {
    const templatesDir = this.getTemplatesDir();
    const filePath = path.join(templatesDir, fileName);
    
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  }

  getTemplatePath(fileName) {
    const templatesDir = this.getTemplatesDir();
    const filePath = path.join(templatesDir, fileName);
    
    if (!fs.existsSync(filePath)) {
      throw new Error('File không tồn tại');
    }
    return filePath;
  }

  folderExists(folderPath) {
    return fs.existsSync(folderPath);
  }

  getFilesInFolder(folderPath) {
    if (!fs.existsSync(folderPath)) {
      return [];
    }
    return fs.readdirSync(folderPath).filter(file => file.endsWith('.docx'));
  }

  getFilePlaceholders(folderPath, fileName) {
    if (!fs.existsSync(folderPath)) {
      return [];
    }
    const filePath = path.join(folderPath, fileName);
    if (!fs.existsSync(filePath)) {
      return [];
    }
    return getPlaceholders(filePath);
  }

  getTemplatePlaceholders(folderPath) {
    if (!fs.existsSync(folderPath)) {
      return [];
    }
    
    const files = fs.readdirSync(folderPath).filter(file => file.endsWith('.docx'));
    const allPlaceholders = new Set();
    
    for (const file of files) {
      const filePath = path.join(folderPath, file);
      const placeholders = getPlaceholders(filePath);
      placeholders.forEach(ph => allPlaceholders.add(ph));
    }
    
    return Array.from(allPlaceholders);
  }

  getPlaceholdersFromFile(filePath) {
    if (!fs.existsSync(filePath)) {
      return [];
    }
    return getPlaceholders(filePath);
  }
}

module.exports = TemplateService;
