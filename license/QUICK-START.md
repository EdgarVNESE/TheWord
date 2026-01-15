# 🚀 Quick Start - Google Sheets Admin (5 phút)

## Bước 1: Tạo Google Sheet (1 phút)

1. Vào: https://sheets.google.com
2. Tạo sheet mới
3. Đặt tên: **TheWord Activations**
4. Tạo header row:

| A | B | C | D | E |
|---|---|---|---|---|
| **Machine ID** | **Activation Key** | **Created Date** | **Status** | **Notes** |

## Bước 2: Thêm Apps Script (2 phút)

1. Click **Extensions** → **Apps Script**
2. Xóa code mẫu
3. Copy paste code từ file `GOOGLE-SHEETS-ADMIN.md` (section "Bước 2")
4. Click **Save** (💾)
5. Đặt tên: **TheWord Activation API**
6. Đóng tab Apps Script

## Bước 3: Deploy API (1 phút)

1. Trong Apps Script, click **Deploy** → **New deployment**
2. Click ⚙️ → Chọn **Web app**
3. Cấu hình:
   - Execute as: **Me**
   - Who has access: **Anyone** ⚠️ (quan trọng!)
4. Click **Deploy**
5. **Copy Web app URL** (lưu lại!)
6. Click **Done**

## Bước 4: Kiểm Tra Menu (30 giây)

1. Quay lại Google Sheet
2. Refresh trang (F5)
3. Đợi 5 giây
4. Thấy menu **🔐 TheWord** xuất hiện bên cạnh Help

**Nếu không thấy:**
- Vào Apps Script → Click **Run** → Chọn **setupMenu** → Run
- Quay lại Sheet → Refresh

## Bước 5: Test (30 giây)

### Test Register:
```
https://script.google.com/macros/s/YOUR_URL/exec?action=register&machine_id=TEST123
```
→ Phải trả về: `pending`

### Kiểm tra Sheet:
→ Phải thấy row mới với Machine ID = TEST123

### Test Active:
1. Click menu **🔐 TheWord** → **✅ Active Machine**
2. Nhập: `2` (số thứ tự row)
3. Copy key được tạo

### Test Check:
```
https://script.google.com/macros/s/YOUR_URL/exec?action=check&machine_id=TEST123&key=YOUR_KEY
```
→ Phải trả về: `1`

## ✅ Xong!

Bây giờ bạn có:
- ✅ API endpoint để TheWord gọi
- ✅ Admin page để quản lý activations
- ✅ Menu để active machines
- ✅ Free vĩnh viễn, không tốn tiền

## 🔗 Bước Tiếp Theo

1. Copy **Web app URL** 
2. Dán vào file `installer/license-check.nsh` của TheWord
3. Build installer
4. Test với user thật

## ❓ Troubleshooting

### Menu không hiện?
→ Vào Apps Script → Run function **setupMenu** → Refresh sheet

### API trả về HTML thay vì số?
→ Check deployment: **Who has access** phải là **Anyone**

### API không hoạt động?
→ Test URL trực tiếp trong browser → Check console log

## 📞 Support

Nếu gặp vấn đề, check file `GOOGLE-SHEETS-ADMIN.md` để xem hướng dẫn chi tiết.
