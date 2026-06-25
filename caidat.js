const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

try {
  execSync('npm run build:win', { stdio: 'inherit' });
} catch (error) {
  console.error('❌ Lỗi khi build Electron:', error.message);
  process.exit(1);
}

let nsisPath = 'makensis';
const possiblePaths = [
  'C:\\Program Files (x86)\\NSIS\\makensis.exe',
  'C:\\Program Files\\NSIS\\makensis.exe',
  path.join(process.env.ProgramFiles || 'C:\\Program Files', 'NSIS', 'makensis.exe'),
  path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'NSIS', 'makensis.exe')
];

let nsisFound = false;

try {
  execSync('makensis /VERSION', { stdio: 'pipe' });
  nsisFound = true;
} catch (error) {
  for (const testPath of possiblePaths) {
    if (fs.existsSync(testPath)) {
      nsisPath = `"${testPath}"`;
      nsisFound = true;
      break;
    }
  }
}

if (!nsisFound) {
  console.error('❌ Không tìm thấy NSIS!');
  console.error('Vui lòng tải và cài đặt NSIS từ: https://nsis.sourceforge.io/Download');
  console.error('Hoặc thêm NSIS vào PATH.\n');
  process.exit(1);
}

const installerDir = path.join(__dirname, 'installer');
const wizardBmp = path.join(installerDir, 'wizard.bmp');
const headerBmp = path.join(installerDir, 'header.bmp');

const nsiFile = path.join(installerDir, 'installer.nsi');

try {
  execSync(`${nsisPath} "${nsiFile}"`, { stdio: 'inherit' });
} catch (error) {
  console.error('❌ Lỗi khi build installer:', error.message);
  process.exit(1);
}
