const fs = require('fs');
const path = require('path');

/**
 * Script reset tất cả config.json về trạng thái mặc định
 * Dùng khi chuyển code sang máy khác để xóa các cấu hình cũ
 * 
 * Cách dùng:
 *   node reset-template-configs.js
 * 
 * Script sẽ:
 * - Quét tất cả folders trong templates/
 * - Reset mỗi config.json về { "templates": [] }
 * - Xóa toàn bộ cấu hình groups, placeholders cũ
 */

function resetAllTemplateConfigs() {
  const templatesDir = path.join(__dirname, 'templates');
  
  if (!fs.existsSync(templatesDir)) {
    console.error(`❌ Không tìm thấy thư mục templates`);
    process.exit(1);
  }

  const folders = fs.readdirSync(templatesDir)
    .filter(item => {
      const itemPath = path.join(templatesDir, item);
      return fs.statSync(itemPath).isDirectory();
    });

  console.log(`\n🔄 RESET TẤT CẢ CẤU HÌNH TEMPLATE`);
  console.log(`📁 Thư mục: ${templatesDir}`);
  console.log(`📊 Tìm thấy: ${folders.length} folders\n`);
  console.log(`${'='.repeat(60)}`);

  let resetCount = 0;
  let alreadyEmptyCount = 0;
  let errorCount = 0;
  let noConfigCount = 0;

  const defaultConfig = {
    templates: []
  };

  folders.forEach(folder => {
    const configPath = path.join(templatesDir, folder, 'config.json');
    
    if (!fs.existsSync(configPath)) {
      console.log(`⚠️  ${folder}: Không có config.json`);
      noConfigCount++;
      return;
    }

    try {
      const configData = fs.readFileSync(configPath, 'utf8');
      const config = JSON.parse(configData);

      // Kiểm tra xem có cần reset không
      const needsReset = config.templates && config.templates.length > 0;
      
      if (needsReset) {
        // Reset về config mặc định
        fs.writeFileSync(
          configPath, 
          JSON.stringify(defaultConfig, null, 2), 
          'utf8'
        );
        console.log(`🔄 ${folder}: ĐÃ RESET (xóa ${config.templates.length} templates)`);
        resetCount++;
      } else {
        console.log(`✅ ${folder}: Đã rỗng (không cần reset)`);
        alreadyEmptyCount++;
      }
    } catch (error) {
      console.log(`❌ ${folder}: Lỗi - ${error.message}`);
      errorCount++;
    }
  });

  console.log(`${'='.repeat(60)}`);
  console.log(`\n📊 KẾT QUẢ:`);
  console.log(`   ✅ Đã reset:        ${resetCount} folders`);
  console.log(`   ✅ Đã rỗng sẵn:     ${alreadyEmptyCount} folders`);
  
  if (noConfigCount > 0) {
    console.log(`   ⚠️  Không có config: ${noConfigCount} folders`);
  }
  
  if (errorCount > 0) {
    console.log(`   ❌ Lỗi:             ${errorCount} folders`);
  }
  
  console.log(`   📁 Tổng cộng:       ${folders.length} folders`);
  console.log(`\n✅ HOÀN TẤT! Tất cả config đã được reset về trạng thái mặc định.`);
  console.log(`\n💡 Lưu ý: Người dùng cần cấu hình lại templates từ đầu.`);
}

// Hỏi xác nhận trước khi chạy
const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
📖 HƯỚNG DẪN SỬ DỤNG

Script này dùng để reset tất cả config.json trong templates/
về trạng thái mặc định { "templates": [] }

🎯 MỤC ĐÍCH:
   - Khi chuyển code sang máy khác
   - Khi muốn xóa tất cả cấu hình template cũ
   - Khi muốn bắt đầu cấu hình lại từ đầu

⚠️  CẢNH BÁO:
   - Lệnh này sẽ XÓA TẤT CẢ cấu hình templates hiện có
   - Không thể hoàn tác sau khi chạy
   - Nên backup trước nếu cần giữ lại cấu hình

🚀 CÁCH DÙNG:
   node reset-template-configs.js              # Chạy và xác nhận
   node reset-template-configs.js --force      # Chạy không cần xác nhận
   node reset-template-configs.js --help       # Hiện hướng dẫn này

📝 VÍ DỤ:
   # Trước khi commit code
   node reset-template-configs.js --force
   
   # Sau khi pull code về máy mới
   node reset-template-configs.js --force
`);
  process.exit(0);
}

if (args.includes('--force') || args.includes('-f')) {
  // Chạy ngay không cần xác nhận
  resetAllTemplateConfigs();
} else {
  // Hỏi xác nhận
  console.log(`\n⚠️  CẢNH BÁO: Lệnh này sẽ XÓA TẤT CẢ cấu hình templates!`);
  console.log(`\n💡 Để chạy mà không cần xác nhận:`);
  console.log(`   node reset-template-configs.js --force\n`);
  
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  rl.question('Bạn có chắc chắn muốn tiếp tục? (yes/no): ', (answer) => {
    rl.close();
    
    if (answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y') {
      resetAllTemplateConfigs();
    } else {
      console.log('\n❌ Đã hủy.');
      process.exit(0);
    }
  });
}
