const path = require("path");
const fs = require("fs");
const AdmZip = require("adm-zip");
const { generateDocx } = require("../../logic/generate");

class DocumentService {
  constructor(getTemplatesDir, getTempDir) {
    this.getTemplatesDir = getTemplatesDir;
    this.getTempDir = getTempDir;
  }

  async exportToZip(folderName, data, outputPath) {
    const generatedPaths = await this.generateAllInFolder(folderName, data);
    
    const zip = new AdmZip();
    for (const docPath of generatedPaths) {
      zip.addLocalFile(docPath);
    }
    zip.writeZip(outputPath);
    
    // Cleanup temp files
    generatedPaths.forEach((p) => fs.unlinkSync(p));
    
    return outputPath;
  }

  async exportToFolder(folderName, data, outputDir) {
    const generatedPaths = await this.generateAllInFolder(folderName, data);
    
    for (const file of generatedPaths) {
      const dest = path.join(outputDir, path.basename(file));
      fs.copyFileSync(file, dest);
      fs.unlinkSync(file);
    }
    
    return outputDir;
  }

  async generateAllInFolder(folderName, data) {
    const tempDir = path.join(this.getTempDir(), "word_exports");
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const templatesDir = this.getTemplatesDir();
    const folderPath = path.join(templatesDir, folderName);
    const files = fs.readdirSync(folderPath).filter(f => f.endsWith(".docx"));
    
    const generatedPaths = [];
    for (const file of files) {
      const inputPath = path.join(folderPath, file);
      const outputPath = path.join(tempDir, `${path.parse(file).name}_filled.docx`);
      await generateDocx(inputPath, data, outputPath);
      generatedPaths.push(outputPath);
    }

    return generatedPaths;
  }

  async exportSingleDocument(folderPath, fileName, formData, outputFolder, options = {}) {
    const filePath = path.join(folderPath, fileName);
    
    if (!fs.existsSync(filePath)) {
      throw new Error(`Không tìm thấy file: ${fileName}`);
    }

    const outputPath = path.join(outputFolder, fileName);
    
    const generateOptions = {
      phMapping: options.phMapping || {},
      visibleSubgroups: options.visibleSubgroups ? new Set(options.visibleSubgroups) : new Set()
    };

    await generateDocx(filePath, formData, outputPath, generateOptions);

    if (!fs.existsSync(outputPath)) {
      throw new Error('Tạo văn bản thất bại');
    }

    return {
      outputPath,
      fileName: path.basename(outputPath)
    };
  }

  async exportDocuments(templateName, formData) {
    const templatesRoot = this.getTemplatesDir();
    const folderPath = path.join(templatesRoot, templateName);

    if (!fs.existsSync(folderPath)) {
      throw new Error(`Không tìm thấy thư mục template: ${templateName}`);
    }

    const files = fs.readdirSync(folderPath).filter(file => file.endsWith('.docx'));
    if (files.length === 0) {
      throw new Error(`Không tìm thấy file Word nào trong ${templateName}`);
    }

    const generatedPaths = [];
    for (const file of files) {
      const filePath = path.join(folderPath, file);
      const outputPath = await generateDocx(filePath, formData);
      if (outputPath) {
        generatedPaths.push(outputPath);
      }
    }

    if (generatedPaths.length === 0) {
      throw new Error('Không có văn bản nào được tạo');
    }

    return generatedPaths;
  }
}

module.exports = DocumentService;
