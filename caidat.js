const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
console.log('🚀 Bắt đầu build TheWord Installer...\n');
console.log('📦 Bước 1: Build ứng dụng Electron...');

try {
  execSync('npm run build:win', { stdio: 'inherit' });
  console.log('✅ Build Electron thành công!\n');
} catch (error) {
  console.error('❌ Lỗi khi build Electron:', error.message);
  process.exit(1);
}

console.log('🔍 Bước 2: Tìm NSIS...');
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
  console.log('✅ NSIS đã có trong PATH!\n');
} catch (error) {
  for (const testPath of possiblePaths) {
    if (fs.existsSync(testPath)) {
      nsisPath = `"${testPath}"`;
      nsisFound = true;
      console.log(`✅ Tìm thấy NSIS tại: ${testPath}\n`);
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

console.log('🎨 Bước 3: Kiểm tra file ảnh...');
const installerDir = path.join(__dirname, 'installer');
const wizardBmp = path.join(installerDir, 'wizard.bmp');

if (!fs.existsSync(wizardBmp)) {
  console.log('⚠️  Chưa có wizard.bmp, sẽ bỏ qua...');
}

const headerBmp = path.join(installerDir, 'header.bmp');
if (!fs.existsSync(headerBmp)) {
  console.log('⚠️  Chưa có header.bmp, sẽ bỏ qua...');
}

console.log('');
console.log('🔨 Bước 4: Build installers với NSIS...');
console.log('');

// Build FULL installer
console.log('📦 Building FULL installer (with data overwrite)...');
const nsiFileFull = path.join(installerDir, 'installer.nsi');

try {
  execSync(`${nsisPath} "${nsiFileFull}"`, { stdio: 'inherit' });
  console.log('✅ FULL installer build thành công!');
  console.log('📁 File: dist\\Land file Trong Quy.exe\n');
} catch (error) {
  console.error('❌ Lỗi khi build FULL installer:', error.message);
  process.exit(1);
}

// Build UPDATE installer
console.log('📦 Building UPDATE installer (preserve user data)...');
const nsiFileUpdate = path.join(installerDir, 'installer-update.nsi');

try {
  execSync(`${nsisPath} "${nsiFileUpdate}"`, { stdio: 'inherit' });
  console.log('✅ UPDATE installer build thành công!');
  console.log('📁 File: dist\\Land file Trong Quy - Update.exe\n');
} catch (error) {
  console.error('❌ Lỗi khi build UPDATE installer:', error.message);
  process.exit(1);
}

console.log('🎉 Hoàn thành! Cả 2 bản installer đã sẵn sàng:');
console.log('');
console.log('📦 FULL INSTALLER (Ghi đè dữ liệu):');
console.log('   └─ dist\\Land file Trong Quy.exe');
console.log('   └─ Dùng cho: Cài mới hoặc reset toàn bộ dữ liệu');
console.log('');
console.log('🔄 UPDATE INSTALLER (Giữ dữ liệu):');
console.log('   └─ dist\\Land file Trong Quy - Update.exe');
console.log('   └─ Dùng cho: Cập nhật phiên bản mới, giữ nguyên dữ liệu người dùng');
console.log('');