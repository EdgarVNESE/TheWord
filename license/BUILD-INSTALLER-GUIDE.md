# 🔨 Hướng Dẫn Build Installer TheWord

## Bước 1: Chuẩn Bị

### 1.1. Cài NSIS
1. Download NSIS: https://nsis.sourceforge.io/Download
2. Cài đặt (chọn Full installation)
3. Cài plugin `inetc`:
   - Download: https://nsis.sourceforge.io/Inetc_plug-in
   - Extract file `inetc.dll`
   - Copy vào: `C:\Program Files (x86)\NSIS\Plugins\x86-unicode\`

### 1.2. Cấu Hình API URL
1. Mở file: `installer/license-check.nsh`
2. Tìm dòng:
   ```nsh
   !define API_URL "https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
   ```
3. Thay `YOUR_SCRIPT_ID` bằng URL thật từ Google Sheets Apps Script

## Bước 2: Build Installer

### Cách 1: Dùng Script Tự Động (Khuyến nghị)
```bash
node build-installer.js
```

Script sẽ tự động:
1. Build Electron app (`npm run build:win`)
2. Tìm NSIS
3. Build installer với NSIS
4. Tạo file: `dist/TheWord-Setup-6.7.0.exe`

### Cách 2: Build Thủ Công
```bash
# 1. Build Electron
npm run build:win

# 2. Build installer với NSIS
cd installer
makensis installer-with-license.nsi
```

## Bước 3: Test Installer

1. Chạy `TheWord-Setup-6.7.0.exe`
2. Thấy trang "Kích Hoạt TheWord"
3. Bấm "Gửi mã máy" → Kiểm tra Google Sheet có row mới
4. Vào Google Sheet → Active machine → Copy key
5. Nhập key vào installer → Bấm "Kiểm tra"
6. Nếu đúng → Cài đặt thành công

## Troubleshooting

### Lỗi: "inetc plugin not found"
→ Cài plugin inetc (xem bước 1.1)

### Lỗi: "NSIS not found"
→ Thêm NSIS vào PATH hoặc cài lại NSIS

### API không hoạt động
→ Check URL trong `license-check.nsh` đã đúng chưa

## Files Quan Trọng

- `installer/license-check.nsh` - Logic check license (CẤU HÌNH API URL Ở ĐÂY!)
- `installer/installer-with-license.nsi` - Main installer script
- `build-installer.js` - Script build tự động
