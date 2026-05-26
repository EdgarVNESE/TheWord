# CÁC THỨ VIỆN MÃ NGUỒN MỞ SỬ DỤNG TRONG HỆ THỐNG

## ⚠️ QUAN TRỌNG: KHAI BÁO SỬ DỤNG MÃ NGUỒN MỞ

Phần mềm TheWord v10.6.0 sử dụng các thư viện mã nguồn mở sau đây. Tất cả các thư viện đều tuân thủ giấy phép của chúng.

---

## 1. DEPENDENCIES (Thư viện chính)

### 1.1. Electron Framework
- **Package**: `electron` v38.2.2
- **Giấy phép**: MIT License
- **Mục đích**: Framework để xây dựng ứng dụng desktop cross-platform
- **Website**: https://www.electronjs.org/
- **Sử dụng trong**: Toàn bộ ứng dụng (main process + renderer process)

### 1.2. Document Processing

#### a) docxtemplater
- **Package**: `docxtemplater` v3.66.7
- **Giấy phép**: MIT License
- **Mục đích**: Thay thế placeholder trong file Word (.docx)
- **Website**: https://docxtemplater.com/
- **Sử dụng trong**: `logic/generate.js` - Xuất file Word

#### b) pizzip
- **Package**: `pizzip` v3.2.0
- **Giấy phép**: MIT License
- **Mục đích**: Xử lý file ZIP (file .docx là file ZIP)
- **Website**: https://github.com/open-xml-templating/pizzip
- **Sử dụng trong**: `logic/generate.js` - Load và save file Word

#### c) mammoth
- **Package**: `mammoth` v1.8.0
- **Giấy phép**: BSD-2-Clause License
- **Mục đích**: Chuyển đổi .docx sang HTML để preview
- **Website**: https://github.com/mwilliamson/mammoth.js
- **Sử dụng trong**: `renderer/handlers/previewHandler.js` - Preview văn bản

#### d) @xmldom/xmldom
- **Package**: `@xmldom/xmldom` v0.8.11
- **Giấy phép**: MIT License
- **Mục đích**: Parse và manipulate XML (cấu trúc bên trong .docx)
- **Website**: https://github.com/xmldom/xmldom
- **Sử dụng trong**: `logic/xmlUtils.js` - Xử lý XML trong Word

#### e) sax
- **Package**: `sax` v1.4.3
- **Giấy phép**: ISC License
- **Mục đích**: SAX parser cho XML
- **Website**: https://github.com/isaacs/sax-js
- **Sử dụng trong**: Xử lý XML trong docxtemplater

### 1.3. Database

#### better-sqlite3
- **Package**: `better-sqlite3` v12.9.0
- **Giấy phép**: MIT License
- **Mục đích**: SQLite database driver (synchronous)
- **Website**: https://github.com/WiseLibs/better-sqlite3
- **Sử dụng trong**: `logic/database.js` - Quản lý hồ sơ và dữ liệu

### 1.4. OCR (Optical Character Recognition)

#### tesseract.js
- **Package**: `tesseract.js` v7.0.0
- **Giấy phép**: Apache License 2.0
- **Mục đích**: OCR engine để quét CCCD
- **Website**: https://tesseract.projectnaptha.com/
- **Sử dụng trong**: 
  - `renderer/handlers/ocrScanner.js` - Quét CCCD
  - `scripts/ocrService.js` - OCR service
  - `scripts/vie.traineddata` - Trained data tiếng Việt

### 1.5. Image Processing

#### sharp
- **Package**: `sharp` v0.34.5
- **Giấy phép**: Apache License 2.0
- **Mục đích**: Xử lý ảnh (resize, rotate, crop, sharpen)
- **Website**: https://sharp.pixelplumbing.com/
- **Sử dụng trong**: `renderer/handlers/ocrScanner.js` - Preprocessing ảnh CCCD

### 1.6. Excel Processing

#### a) exceljs
- **Package**: `exceljs` v4.4.0
- **Giấy phép**: MIT License
- **Mục đích**: Đọc/ghi file Excel (.xlsx)
- **Website**: https://github.com/exceljs/exceljs
- **Sử dụng trong**: Import/Export dữ liệu từ Excel

#### b) xlsx
- **Package**: `xlsx` v0.18.5
- **Giấy phép**: Apache License 2.0
- **Mục đích**: Parse và generate file Excel
- **Website**: https://sheetjs.com/
- **Sử dụng trong**: Xử lý file Excel

### 1.7. UI Components

#### a) flatpickr
- **Package**: `flatpickr` v4.6.13
- **Giấy phép**: MIT License
- **Mục đích**: Date picker component
- **Website**: https://flatpickr.js.org/
- **Sử dụng trong**: `renderer/handlers/other/inputFields.js` - Date input fields

#### b) angular-expressions
- **Package**: `angular-expressions` v1.5.1
- **Giấy phép**: MIT License
- **Mục đích**: Expression parser cho docxtemplater
- **Website**: https://github.com/peerigon/angular-expressions
- **Sử dụng trong**: `logic/generate.js` - Parse expressions trong Word

---

## 2. DEV DEPENDENCIES (Thư viện phát triển)

### 2.1. electron-builder
- **Package**: `electron-builder` v24.13.3
- **Giấy phép**: MIT License
- **Mục đích**: Build và package ứng dụng Electron
- **Website**: https://www.electron.build/
- **Sử dụng trong**: Build process (npm run build)

### 2.2. electron-rebuild
- **Package**: `electron-rebuild` v3.2.9
- **Giấy phép**: MIT License
- **Mục đích**: Rebuild native modules cho Electron
- **Website**: https://github.com/electron/rebuild
- **Sử dụng trong**: Postinstall script

---

## 3. TỔNG HỢP GIẤY PHÉP

### 3.1. MIT License (Phổ biến nhất)
**Số lượng**: 11 packages
- electron, docxtemplater, pizzip, @xmldom/xmldom
- better-sqlite3, exceljs, flatpickr, angular-expressions
- electron-builder, electron-rebuild

**Đặc điểm**: 
- Cho phép sử dụng thương mại
- Cho phép sửa đổi và phân phối
- Yêu cầu giữ nguyên thông báo bản quyền

### 3.2. Apache License 2.0
**Số lượng**: 3 packages
- tesseract.js, sharp, xlsx

**Đặc điểm**:
- Cho phép sử dụng thương mại
- Cho phép sửa đổi và phân phối
- Yêu cầu ghi rõ các thay đổi
- Cung cấp bảo vệ bằng sáng chế

### 3.3. BSD-2-Clause License
**Số lượng**: 1 package
- mammoth

**Đặc điểm**:
- Cho phép sử dụng thương mại
- Cho phép sửa đổi và phân phối
- Yêu cầu giữ nguyên thông báo bản quyền

### 3.4. ISC License
**Số lượng**: 1 package
- sax

**Đặc điểm**:
- Tương tự MIT License
- Cho phép sử dụng thương mại
- Cho phép sửa đổi và phân phối

---

## 4. TUÂN THỦ GIẤY PHÉP

### 4.1. Yêu cầu chung
✅ **Đã thực hiện**:
- Giữ nguyên thông báo bản quyền của các thư viện
- Không xóa license notices trong node_modules
- Khai báo sử dụng trong tài liệu

✅ **Cần thực hiện khi phân phối**:
- Đính kèm file LICENSE.txt của phần mềm
- Đính kèm thông tin về các thư viện mã nguồn mở sử dụng
- Có thể tạo file THIRD_PARTY_LICENSES.txt

### 4.2. Không vi phạm
- ✅ Tất cả các giấy phép đều cho phép sử dụng thương mại
- ✅ Không có giấy phép GPL (copyleft) yêu cầu mở mã nguồn
- ✅ Không có giấy phép hạn chế sử dụng

---

## 5. KHUYẾN NGHỊ

### 5.1. Trong tài liệu đăng ký bản quyền
**Nên ghi rõ**:
```
Phần mềm sử dụng các thư viện mã nguồn mở sau:
- Electron (MIT) - Framework ứng dụng desktop
- docxtemplater (MIT) - Xử lý file Word
- better-sqlite3 (MIT) - Database SQLite
- tesseract.js (Apache 2.0) - OCR engine
- sharp (Apache 2.0) - Xử lý ảnh
- mammoth (BSD-2-Clause) - Preview Word
- Và các thư viện khác (xem file THIRD_PARTY_LICENSES.txt)

Tất cả các thư viện đều tuân thủ giấy phép của chúng.
Mã nguồn độc quyền của phần mềm thuộc về tác giả.
```

### 5.2. Tạo file THIRD_PARTY_LICENSES.txt
**Nội dung gợi ý**:
```
THIRD PARTY LICENSES

This software uses the following open source libraries:

1. Electron v38.2.2 (MIT License)
   Copyright (c) Electron contributors
   https://github.com/electron/electron

2. docxtemplater v3.66.7 (MIT License)
   Copyright (c) Edgar Hipp
   https://github.com/open-xml-templating/docxtemplater

[... tiếp tục cho các thư viện khác ...]

Full license texts are available in the node_modules folder.
```

### 5.3. Trong file About/Help
**Hiển thị**:
```
TheWord v10.6.0
© BBCOIN 2026. All rights reserved.
Developed by Lưu Tùng

Built with:
- Electron (MIT)
- docxtemplater (MIT)
- tesseract.js (Apache 2.0)
- And other open source libraries

See THIRD_PARTY_LICENSES.txt for details.
```

---

## 6. KẾT LUẬN

### ✅ Hợp pháp hoàn toàn
- Tất cả các thư viện đều có giấy phép cho phép sử dụng thương mại
- Không có xung đột giấy phép
- Tuân thủ đầy đủ các yêu cầu của giấy phép

### 📝 Cần làm
1. Tạo file `THIRD_PARTY_LICENSES.txt` liệt kê đầy đủ các thư viện
2. Ghi rõ trong tài liệu đăng ký bản quyền về việc sử dụng mã nguồn mở
3. Đính kèm thông tin giấy phép khi phân phối

### 💡 Lưu ý
- Mã nguồn của phần mềm (logic nghiệp vụ, UI, thuật toán) là **độc quyền**
- Các thư viện mã nguồn mở chỉ là **công cụ hỗ trợ**
- Không ảnh hưởng đến quyền sở hữu trí tuệ của phần mềm

---

**Tổng kết**: Phần mềm sử dụng 16 thư viện mã nguồn mở, tất cả đều có giấy phép cho phép sử dụng thương mại. Cần khai báo rõ ràng trong tài liệu đăng ký bản quyền.
