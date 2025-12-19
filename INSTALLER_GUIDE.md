# Hướng dẫn tạo Installer với License Key

## 📋 Tổng quan

Hệ thống installer này yêu cầu người dùng nhập **License Key hợp lệ** trước khi được phép cài đặt ứng dụng. License key **không có thời hạn** (vĩnh viễn).

## 🔑 License Keys mặc định

Các key sau được hard-code trong installer và có hiệu lực vĩnh viễn:

```
TW-ABCD-1234-5678-MASTER
TW-DEMO-TEST-FULL-ACCESS
TW-2024-PERM-ANENT-LICENS
TW-FULL-VERS-ION-2024
TW-PREM-IUM-LICE-NSE2024
```

## 🛠️ Yêu cầu

1. **Node.js** (đã cài)
2. **NSIS (Nullsoft Scriptable Install System)**
   - Tải từ: https://nsis.sourceforge.io/Download
   - Cài đặt và thêm vào PATH

## 📦 Cách build installer

### Bước 1: Cài đặt NSIS

**Windows:**
1. Tải NSIS từ https://nsis.sourceforge.io/Download
2. Cài đặt (mặc định vào `C:\Program Files (x86)\NSIS`)
3. Thêm vào PATH:
   - Mở System Properties → Environment Variables
   - Thêm `C:\Program Files (x86)\NSIS` vào PATH

### Bước 2: Build installer

```bash
# Chạy script tự động
node build-installer.js
```

Script này sẽ:
1. Build ứng dụng Electron (`npm run build:win`)
2. Kiểm tra NSIS đã cài đặt
3. Build installer với NSIS
4. Tạo file `dist/TheWord-Setup.exe`

### Bước 3: Test installer

1. Chạy `dist/TheWord-Setup.exe`
2. Nhập một trong các license key hợp lệ
3. Hoàn tất cài đặt

## ✏️ Tùy chỉnh License Keys

### Thêm key mới

Mở file `installer/license-check.nsh` và thêm key:

```nsis
!define VALID_KEY_6 "TW-YOUR-CUST-OM-KEYHERE"
```

Sau đó thêm vào logic kiểm tra:

```nsis
${ElseIf} $LicenseKey == "${VALID_KEY_6}"
  StrCpy $IsValidKey "1"
```

### Tạo key theo pattern

Format: `TW-XXXX-XXXX-XXXX-XXXXXX`
- Bắt đầu bằng `TW-`
- 4 nhóm ký tự, mỗi nhóm 4-6 ký tự
- Phân cách bằng dấu `-`
- Chỉ dùng chữ cái và số (A-Z, 0-9)

**Ví dụ:**
```
TW-2025-GOLD-EDIT-ION123
TW-COMP-ANY-NAME-ABC2025
TW-CUST-OMER-ID12-345678
```

## 🎨 Tùy chỉnh giao diện installer

### Thêm ảnh cho installer

1. **wizard.bmp** (164x314 pixels)
   - Ảnh hiển thị bên trái các trang installer
   - Đặt tại: `installer/wizard.bmp`

2. **header.bmp** (150x57 pixels)
   - Ảnh header ở đầu mỗi trang
   - Đặt tại: `installer/header.bmp`

### Thay đổi thông tin ứng dụng

Sửa trong `installer/installer.nsi`:

```nsis
!define APP_NAME "TheWord"
!define APP_VERSION "1.0.0"
!define APP_PUBLISHER "LuuTung0102"
!define APP_DESCRIPTION "Hệ thống tự động hóa văn bản Word"
```

## 🔒 Bảo mật

### Cách bảo vệ license keys

1. **Obfuscate NSIS script:**
   - Sử dụng NSIS plugins để mã hóa strings
   - Ví dụ: nsisunz, SimpleSC

2. **Server-side validation:**
   - Thay vì hard-code keys, gọi API để validate
   - Yêu cầu kết nối internet khi cài đặt

3. **Hardware binding:**
   - Bind key với hardware ID (CPU, MAC address)
   - Ngăn chặn chia sẻ key

### Ví dụ validate qua API

```nsis
; Thay thế logic validate bằng HTTP request
inetc::get "https://yourapi.com/validate?key=$LicenseKey" "$TEMP\result.txt"
Pop $0
${If} $0 == "OK"
  ; Key hợp lệ
${Else}
  ; Key không hợp lệ
${EndIf}
```

## 📝 Cấu trúc file

```
project/
├── installer/
│   ├── license-check.nsh      # Logic kiểm tra license
│   ├── installer.nsi          # NSIS script chính
│   ├── wizard.bmp             # Ảnh wizard (optional)
│   └── header.bmp             # Ảnh header (optional)
├── build-installer.js         # Script build tự động
├── icon.ico                   # Icon ứng dụng
├── LICENSE.txt                # License agreement
└── dist/
    ├── win-unpacked/          # Build Electron
    └── TheWord-Setup.exe      # Installer output
```

## 🚀 Build cho production

### Build và ký số (code signing)

```bash
# 1. Build installer
node build-installer.js

# 2. Ký số với certificate
signtool sign /f "certificate.pfx" /p "password" /t http://timestamp.digicert.com "dist/TheWord-Setup.exe"
```

### Tạo checksum

```bash
# SHA256
certutil -hashfile "dist/TheWord-Setup.exe" SHA256 > "dist/TheWord-Setup.exe.sha256"
```

## ❓ Troubleshooting

### Lỗi: "makensis: command not found"

**Giải pháp:**
- Cài đặt NSIS
- Thêm NSIS vào PATH
- Hoặc chạy từ thư mục NSIS: `"C:\Program Files (x86)\NSIS\makensis.exe" installer\installer.nsi`

### Lỗi: "Can't open script file"

**Giải pháp:**
- Kiểm tra đường dẫn file .nsi
- Chạy từ thư mục gốc project

### Installer không hiện dialog license key

**Giải pháp:**
- Kiểm tra file `license-check.nsh` đã được include
- Kiểm tra dòng `Page custom LicenseKeyPage LicenseKeyPageLeave` trong installer.nsi

## 📚 Tài liệu tham khảo

- NSIS Documentation: https://nsis.sourceforge.io/Docs/
- NSIS Modern UI: https://nsis.sourceforge.io/Docs/Modern%20UI%202/Readme.html
- Custom Pages: https://nsis.sourceforge.io/Custom_page_to_enter_a_username_and_password

## 💡 Tips

1. **Test kỹ trước khi phân phối:**
   - Test trên máy sạch (chưa cài Node.js, Electron)
   - Test với các key hợp lệ và không hợp lệ
   - Test uninstaller

2. **Phân phối keys:**
   - Tạo key riêng cho từng khách hàng
   - Lưu database keys đã phát hành
   - Có cơ chế thu hồi key nếu cần

3. **Update mechanism:**
   - Thêm auto-update vào ứng dụng
   - Không yêu cầu nhập lại key khi update
