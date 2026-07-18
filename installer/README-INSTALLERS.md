# TheWord Installer - Hướng dẫn sử dụng

## 📦 Hai phiên bản Installer

Khi chạy `node caidat.js`, hệ thống sẽ tạo ra **2 file installer**:

### 1️⃣ FULL INSTALLER
**File:** `dist\Land file Trong Quy.exe`

**Chức năng:**
- ✅ Cài đặt mới ứng dụng
- ✅ Cập nhật phiên bản mới
- ⚠️ **GHI ĐÈ TOÀN BỘ DỮ LIỆU** khi upgrade

**Các file bị ghi đè khi upgrade:**
- `land_prices.json` - Bảng giá đất
- `measurement_prices.json` - Bảng giá đo đạc
- `local_storage.json` - Cài đặt cục bộ
- `baseConfig.json` - Cấu hình cơ bản

**Khi nào dùng:**
- 🆕 Cài đặt lần đầu
- 🔄 Reset toàn bộ dữ liệu về mặc định
- 🗑️ Muốn xóa dữ liệu cũ và bắt đầu lại

---

### 2️⃣ UPDATE INSTALLER
**File:** `dist\Land file Trong Quy - Update.exe`

**Chức năng:**
- ✅ Cập nhật phiên bản mới
- ✅ **GIỮ NGUYÊN DỮ LIỆU NGƯỜI DÙNG**
- ⚠️ Không thể dùng để cài mới (phải có bản cũ)

**Các file được bảo vệ (KHÔNG bị ghi đè):**
- `land_prices.json` - Bảng giá đất của bạn
- `measurement_prices.json` - Bảng giá đo đạc của bạn
- `local_storage.json` - Cài đặt cục bộ của bạn

**Chỉ cập nhật:**
- `baseConfig.json` - Cấu hình cơ bản (nếu có thay đổi)
- Các file `.exe`, `.dll`, và code ứng dụng

**Khi nào dùng:**
- 🔄 Cập nhật tính năng mới
- 💾 Muốn giữ nguyên dữ liệu giá đất đã nhập
- 🛡️ An toàn khi upgrade giữa các máy khác nhau

---

## 🚀 Cách sử dụng

### Build cả 2 phiên bản
```bash
node caidat.js
```

Kết quả trong thư mục `dist/`:
```
dist/
├── Land file Trong Quy.exe          (FULL - Ghi đè dữ liệu)
└── Land file Trong Quy - Update.exe (UPDATE - Giữ dữ liệu)
```

---

## 📊 So sánh

| Tính năng | FULL Installer | UPDATE Installer |
|-----------|----------------|------------------|
| Cài mới | ✅ Có | ❌ Không (yêu cầu đã cài) |
| Cập nhật chức năng | ✅ Có | ✅ Có |
| Ghi đè giá đất | ⚠️ Có | ✅ KHÔNG |
| Ghi đè giá đo đạc | ⚠️ Có | ✅ KHÔNG |
| Ghi đè local storage | ⚠️ Có | ✅ KHÔNG |
| Backup tự động | ❌ Không | ✅ Có (trước khi update) |
| Cảnh báo người dùng | ❌ Không | ✅ Có |

---

## 🔧 Kỹ thuật

### FULL Installer
- File: `installer/installer.nsi`
- Logic: Ghi đè các file trong mảng `overwriteOnUpgrade`

### UPDATE Installer
- File: `installer/installer-update.nsi`
- Logic: 
  1. Backup dữ liệu người dùng vào `$TEMP`
  2. Cập nhật tất cả file ứng dụng
  3. Restore dữ liệu người dùng từ backup
  4. Set biến môi trường `UPDATE_ONLY_MODE=true`

### Code trong main.js
```javascript
const isUpdateOnly = process.env.UPDATE_ONLY_MODE === 'true';
const filesToOverwrite = isUpdateOnly 
  ? ['baseConfig.json']        // Chỉ cập nhật config
  : overwriteOnUpgrade;        // Ghi đè tất cả
```

---

## ⚠️ Lưu ý quan trọng

1. **Phân phối 2 file:**
   - Gửi FULL installer cho khách hàng mới
   - Gửi UPDATE installer cho khách hàng đã có sẵn dữ liệu

2. **Tên file rõ ràng:**
   - File UPDATE có chữ "Update" trong tên
   - Người dùng dễ phân biệt

3. **Cảnh báo khi dùng UPDATE:**
   - Installer sẽ hiển thị màn hình cảnh báo
   - Nếu chưa cài app, sẽ báo lỗi và dừng

4. **Backup dữ liệu:**
   - UPDATE installer tự động backup trước khi cập nhật
   - Nếu có lỗi, dữ liệu vẫn an toàn

---

## 🎯 Use Cases

### Scenario 1: Khách hàng mới
```
→ Dùng: Land file Trong Quy.exe (FULL)
→ Cài đặt mới hoàn toàn
```

### Scenario 2: Cập nhật tính năng mới (giữ dữ liệu)
```
→ Dùng: Land file Trong Quy - Update.exe (UPDATE)
→ Giữ nguyên bảng giá đã nhập
```

### Scenario 3: Reset dữ liệu về mặc định
```
→ Dùng: Land file Trong Quy.exe (FULL)
→ Ghi đè tất cả, như cài mới
```

### Scenario 4: Đồng bộ giữa máy A và máy B
```
Máy A (có dữ liệu):
1. Xuất land_prices.json ra Excel (có ID ẩn)
2. Cập nhật app bằng UPDATE installer

Máy B (mới):
1. Cài FULL installer
2. Nhập Excel từ máy A (giữ nguyên ID)
3. Các lần sau dùng UPDATE installer
```

---

## 📝 Version History

- **v1.0.0**: Phiên bản đầu tiên với 2 installer
  - FULL: Cài mới hoặc reset dữ liệu
  - UPDATE: Cập nhật giữ dữ liệu
