# 📄 TheWord - Hệ Thống Tự Động Hóa Tạo Văn Bản

## 📋 Mục Lục
- [Tổng Quan](#-tổng-quan)
- [Tính Năng Chính](#-tính-năng-chính)
- [Tính Năng Mới v6.9](#-tính-năng-mới-v69)
- [Tính Năng Mới v6.8](#-tính-năng-mới-v68)
- [Tính Năng Mới v6.7](#-tính-năng-mới-v67)
- [Cài Đặt](#-cài-đặt)
- [Hướng Dẫn Sử Dụng](#-hướng-dẫn-sử-dụng)
- [Kiến Trúc Hệ Thống](#-kiến-trúc-hệ-thống)
- [Công Nghệ](#-công-nghệ)

---

## 🆕 Tính Năng Mới (v6.9)

### 1. Placeholder Config Wizard - Tự động cấu hình Placeholder mới 🔍

**Vấn đề giải quyết:** Khi upload file Word mới có placeholder chưa tồn tại trong hệ thống, phải chỉnh sửa config.json thủ công rất mất thời gian và dễ sai

**Tính năng:**
- **Tự động phát hiện placeholder mới**: Quét toàn bộ file Word và so sánh với config hiện tại
- **Wizard cấu hình trực quan**: Modal giao diện đẹp để cấu hình từng placeholder
- **Validation mạnh mẽ**: Kiểm tra đầy đủ thông tin trước khi lưu
- **Tự động cập nhật config**: Thêm placeholder mới vào config.json tự động
- **Không cho phép lưu nếu thiếu thông tin**: Đảm bảo config luôn đầy đủ

**Quy trình sử dụng:**
```
1. Upload file Word mới vào hệ thống
   ↓
2. Hệ thống tự động quét và phát hiện placeholder
   ↓
3. Nếu có placeholder mới → Hiển thị Wizard cấu hình
   ↓
4. Người dùng nhập thông tin cho từng placeholder:
   - Label (Tên hiển thị): VD: "Họ và tên", "CCCD"
   - Type (Kiểu dữ liệu): text, number, date, select, address-select, v.v.
   - Schema (Nhóm): PersonalInfo, LandInfo, PageInfo
   - Required (Bắt buộc): Checkbox tick/untick
   - Placeholder (Text gợi ý): Tùy chọn, VD: "Nhập họ và tên..."
   ↓
5. Click "Lưu" → Hệ thống tự động cập nhật config.json
   ↓
6. Tiếp tục với wizard cấu hình template thông thường
```

**Thông tin cần cấu hình:**

| Trường | Mô tả | Bắt buộc | Ví dụ |
|--------|-------|----------|-------|
| **Label** | Tên hiển thị trên form | ✅ | "Họ và tên", "Số CCCD" |
| **Type** | Kiểu dữ liệu | ✅ | text, number, date, select, address-select, currency, compass, area-input, land_type, htsd_custom |
| **Schema** | Nhóm thuộc về | ✅ | PersonalInfo, LandInfo, PageInfo |
| **Required** | Bắt buộc nhập | ✅ (Mặc định: checked) | Tick = bắt buộc, Untick = không bắt buộc |
| **Placeholder** | Text gợi ý | ❌ (Tùy chọn) | "Nhập họ và tên...", "VD: 001234567890" |

**Lợi ích:**
- ⚡ Tiết kiệm thời gian: Không cần chỉnh sửa JSON thủ công
- ✅ Giảm lỗi: Validation đảm bảo config luôn đúng
- 🎨 Trực quan: Giao diện đẹp, dễ sử dụng
- 🔒 An toàn: Không cho phép lưu nếu thiếu thông tin
- 📝 Linh hoạt: Hỗ trợ đầy đủ 14 kiểu dữ liệu

### 2. Bảng Giá Đất - Quản lý và Tính toán Tự động 📊

**Vấn đề giải quyết:** Cần tra cứu và tính toán giá đất theo loại đất và địa chỉ, thủ công mất thời gian và dễ sai

**Tính năng:**
- **Quản lý bảng giá**: CRUD đầy đủ cho bảng giá đất
- **Tìm kiếm thông minh**: Tìm theo địa chỉ, loại đất, giá
- **Tính toán tự động**: Tự động tính giá dựa trên diện tích và đơn giá
- **Import/Export**: Backup và restore dữ liệu bảng giá
- **Validation**: Kiểm tra dữ liệu đầu vào chặt chẽ
```
**Cách sử dụng:**
```
1. Click nút "📊" ở header (bên cạnh nút Help)
2. Modal "Quản lý Bảng giá đất" hiện ra
3. Thêm/Sửa/Xóa bảng giá
4. Tìm kiếm theo địa chỉ, loại đất, giá
5. Tính toán tự động: Diện tích × Đơn giá = Tổng giá
6. Export/Import để backup dữ liệu
```

**Lợi ích:**
- 📊 Quản lý tập trung: Tất cả bảng giá ở một nơi
- ⚡ Tính toán nhanh: Tự động tính giá, không cần máy tính
- 🔍 Tìm kiếm dễ dàng: Nhiều tiêu chí tìm kiếm
- 💾 Backup an toàn: Export/Import dễ dàng

### 3. Tự động thêm "m²" cho Area Fields 📏

**Vấn đề giải quyết:** Trước đây chỉ hardcode một số field như S, SV, DT để tự động thêm "m²", không linh hoạt

**Tính năng:**
- **Type-based detection**: Dựa vào type của field thay vì tên field
- **Auto-append m²**: Tự động thêm "m²" khi xuất Word
- **Flexible**: Bất kỳ field nào có type `compass` hoặc `area-input` đều được xử lý
- **Backward compatible**: Vẫn hỗ trợ regex pattern cũ (S, SV, DT)

**Ví dụ:**
```javascript
// Config: { "name": "NewArea", "type": "compass" }
// Input: { NewArea: "100" }
// Output trong Word: { NewArea: "100m²" }
```

---

## 🆕 Tính Năng Mới (v6.8)
## 🎯 Tổng Quan
**TheWord** là hệ thống quản lý và tự động hóa văn bản pháp lý dựa trên Electron. Không chỉ đơn thuần xuất văn bản nhanh, TheWord còn cung cấp giải pháp toàn diện cho việc:

- **Quản lý dữ liệu khách hàng**: Lưu trữ, tái sử dụng và đồng bộ thông tin khách hàng qua nhiều hồ sơ
- **Quản lý mẫu hợp đồng**: Tổ chức các file Word template theo loại (Hợp đồng chuyển nhượng, Giấy ủy quyền, Thuế, Hôn nhân...)
- **Xuất văn bản tự động**: Tạo file Word từ template với dữ liệu đã điền, nhanh chóng và chính xác

### Quy Trình Làm Việc
```
Chọn Folder Template → Chọn File .docx → Điền Form / Tái sử dụng dữ liệu → Xuất Văn Bản ✅
```
### 100% Offline
- Không cần internet sau khi cài đặt
- Dữ liệu lưu trữ local
- Kiểm soát quyền riêng tư hoàn toàn
### ⚠️ Lưu Ý Quan Trọng
- **Chỉ hỗ trợ định dạng .docx** (Word 2007+)
- **File .doc (Word 97-2003) KHÔNG hoạt động**
- Xem [Hỗ Trợ Định Dạng File](#-hỗ-trợ-định-dạng-file) để biết cách chuyển đổi
---
## ✨ Tính Năng Chính
### 📝 Tạo Form Thông Minh
- **Tự động tạo form** từ placeholder trong template
- **16+ loại trường**: text, number, date, select, address, money, land-type, HTSD, area-input, và nhiều hơn
- **Validation thông minh** với phản hồi trực quan và tự động chuyển tab
- **Tự động format**: CCCD (9/12 số), Tiền (1,000,000), Ngày tháng, Số điện thoại
- **Nhập địa chỉ linh hoạt**: Tự động gợi ý từ database HOẶC nhập thủ công cho thôn/xóm
- **Area input**: Gợi ý diện tích từ loại đất với keyboard navigation
### 🏷️ Hệ Thống Loại Đất Nâng Cao
- **3 định dạng thông minh**:
  - `Loai_Dat`: Mã cơ bản (CLN+NST)
  - `Loai_Dat_F`: Có diện tích (CLN|1236.5)
  - `Loai_Dat_D`: Chi tiết với vị trí (CLN|Vị trí|1236.5)
- **Tự động đồng bộ** giữa các định dạng
- **Chuyển đổi tự động** khi tái sử dụng giữa các template
### 🔄 Hệ Thống HTSD (Hình Thức Sử Dụng Đất) - MỚI
- **2 chế độ hiển thị**:
  - **Loại 1**: Dropdown (Sử dụng chung/Sử dụng riêng)
  - **Loại 2**: Nhập diện tích (m² Chung + m² Riêng)
- **Toggle linh hoạt**: Bật/tắt từng loại độc lập hoặc cả 2
- **Tự động sync**: Thay đổi HTSD tự động cập nhật vào session gốc
- **Hỗ trợ tái sử dụng**: Giữ nguyên printMode khi reuse data
- **Logic đặc biệt**: Không ảnh hưởng merge logic (giống Loai_Dat_D)
### 🗺️ Hệ Thống Địa Chỉ Linh Hoạt
- **4 cấp cascading**: Tỉnh → Xã → Thôn/Xóm → Đường
- **Hành vi dropdown thông minh**:
  - Tỉnh & Xã: Phải chọn từ database
  - Thôn/Xóm: **Chọn từ danh sách HOẶC nhập thủ công** nếu không có
- **Tự động gợi ý với tìm kiếm**: Gõ để lọc kết quả phù hợp
- **Điều hướng bàn phím**: Hỗ trợ phím mũi tên, Enter, Tab
- **Bảo toàn dữ liệu**: Lưu và khôi phục đúng cả nhập thủ công
- **Hỗ trợ tái sử dụng**: Tất cả thành phần địa chỉ kể cả thôn/xóm thủ công
### 👥 Quản Lý Dữ Liệu Người (USER UQ)
- **LocalStorage** cho người thường dùng (PERSON1, PERSON2, ...)
- **CRUD đầy đủ** với validation
- **Chọn nhanh** với preview trực quan
- **Tự động tạo ID** và nhãn tiếng Việt
- **Profile-specific**: Dữ liệu được lưu riêng cho từng profile
### 📁 Hệ Thống Profile (Bộ Hồ Sơ)
- **Multi-profile support**: Tạo và quản lý nhiều bộ hồ sơ độc lập
- **Isolated storage**: Mỗi profile có session storage riêng
- **Profile indicator**: Hiển thị profile đang active ở header
- **Auto-select**: Tự động chọn profile gần nhất khi khởi động
- **Easy switching**: Chuyển đổi profile dễ dàng qua Management Page
### ⚙️ Management Page (Trang Quản Lý)
- **Centralized hub**: Giao diện tập trung cho tất cả chức năng quản lý
- **4 modules**: File Word, Profile, USER UQ, Storage Management
- **Card-based UI**: Giao diện trực quan dễ sử dụng
- **Quick access**: Truy cập nhanh từ header button
### 🔄 Tái Sử Dụng Dữ Liệu Thông Minh
- **Profile-based Storage** cho dữ liệu với logic merge thông minh
- **Tự động khôi phục** - tự động lưu và khôi phục session khi khởi động lại
- **Cross-profile Reference** - có thể tái sử dụng dữ liệu từ profile khác
- **3 chiến lược merge**: NO_CHANGE, ONLY_ADDITIONS, HAS_MODIFICATIONS
- **Dropdown "Tái Sử Dụng"** với timestamp để theo dõi phiên bản dữ liệu
- **Sync thông minh**: 
  - **Chỉ thay đổi loại đất hoặc HTSD**: Merge trực tiếp vào profile gốc, không tạo session mới
  - **Thay đổi field khác**: Tạo session mới với versioned key (timestamp)
  - **Cùng profile hay khác profile**: Logic xử lý giống nhau - đều merge vào profile gốc
  - **Template placeholders**: Chỉ so sánh các field có trong template hiện tại, bỏ qua field không có
  - **Auto-sync land types**: Tự động đồng bộ giữa 3 format (basic/F/D) khi thay đổi
  - **HTSD sync**: Tự động cập nhật HTSD vào profile gốc khi thay đổi
### 🗂️ Quản Lý Subgroup Động
- **Thêm/Xóa** subgroup (người, phần) động
- **Kiểm soát hiển thị** không mất dữ liệu
- **Tự động refresh** UI sau thay đổi
- **Dọn dẹp event listener** đúng cách để tránh memory leak
### 📊 UI/UX Chuyên Nghiệp
- **Layout 2 màu**: Panel xanh (nhập liệu) + Panel cam (chọn folder)
- **Dark Mode**: Chế độ giao diện tối giảm mỏi mắt, tự động lưu preference
- **Taskbar navigation** để chuyển section nhanh
- **Keyboard shortcuts** cho các thao tác thường dùng
- **Responsive design** cho mọi kích thước màn hình
- **Toast notifications** thay thế alert/confirm cũ
- **Loading overlay** khi xuất file
- **Smart input fields**: Tự động gợi ý với fallback thủ công để linh hoạt tối đa
### ⚡ Tối Ưu Hiệu Năng
- **Render form**: < 200ms
- **Validation**: < 50ms
- **Xuất file**: < 5 giây
- **Sử dụng RAM**: ~100-150MB với templates
### 🛡️ Hệ Thống Validation Thông Minh
- **Highlight lỗi trực quan**: Viền đỏ + nền hồng + animation rung
- **Tự động chuyển tab** đến vị trí lỗi
- **Tự động scroll & focus** để UX tốt hơn
- **Thông báo lỗi theo nhóm** theo section
- **Tự động xóa** styling lỗi khi user bắt đầu gõ
- **Regex constants** để validation nhất quán
- **Xử lý đặc biệt** cho trường địa chỉ (4 cấp dropdown)
- **Validation HTSD**: Kiểm tra printMode và value
---
## 🆕 Tính Năng Mới (v6.8)

### 1. Preview Văn Bản Trong Hệ Thống 👁️

**Vấn đề giải quyết:** Cần kiểm tra nội dung văn bản trước khi xuất file cuối cùng, nhưng không muốn phải mở Word

**Tính năng:**
- **Preview trực tiếp trong app**: Xem nội dung văn bản ngay trong giao diện hệ thống
- **Không cần mở Word**: Tiết kiệm thời gian, không cần chờ Word khởi động
- **Hiển thị HTML**: Convert Word sang HTML để hiển thị nhanh và mượt
- **Giữ nguyên format**: Bảo toàn font chữ, bảng biểu, định dạng văn bản
- **Modal toàn màn hình**: Xem preview thoải mái với modal lớn, có scroll
- **Tùy chọn mở Word**: Vẫn có thể mở trong Word nếu cần kiểm tra chi tiết
- **Auto cleanup**: Tự động xóa file preview sau khi hoàn tất

**Quy trình sử dụng:**
```
1. Điền form như bình thường
2. Bấm "XUẤT WORD" → Hiện modal preview với nội dung văn bản
3. Xem preview trực tiếp trong app (scroll để đọc toàn bộ)
4. Nếu cần kiểm tra kỹ → Bấm "Mở trong Word"
5. Nếu OK → Bấm "Xác nhận xuất file"
6. Nếu cần sửa → Bấm "Đóng" và chỉnh sửa form
```

**Lợi ích:**
- ⚡ Nhanh hơn 10x so với mở Word
- 👀 Xem trực tiếp trong app, không cần chuyển cửa sổ
- 📱 Responsive, xem được trên mọi kích thước màn hình
- 🎨 Giữ nguyên format: font Times New Roman, bảng biểu, in đậm, in nghiêng
- 💾 Tiết kiệm tài nguyên, không cần khởi động Word
- ✅ Phát hiện lỗi nhanh trước khi xuất file chính thức

**Công nghệ:**
- Sử dụng thư viện `mammoth.js` để convert Word → HTML
- Render HTML với CSS giống Word (Times New Roman, 12pt, justify)
- Hỗ trợ đầy đủ: paragraphs, tables, bold, italic, underline, headings, lists

**Lưu ý:**
- Preview HTML có thể khác nhẹ so với Word (do giới hạn của HTML)
- Nếu cần kiểm tra chính xác 100%, vẫn nên mở trong Word
- File preview tự động cleanup, không chiếm dung lượng
- Preview hoạt động hoàn toàn offline

---
## 🆕 Tính Năng Mới (v6.7)

### 1. License Activation System 🔐

**Vấn đề giải quyết:** Cần kiểm soát việc cài đặt và phân phối phần mềm

**Tính năng:**
- **Online License Verification**: Xác thực license key qua Google Apps Script API
- **Machine ID Based**: Mỗi máy có ID duy nhất (UUID hoặc ComputerName-ProcessorName)
- **Admin Management**: Quản lý activations qua Google Sheets (miễn phí vĩnh viễn)
- **Offline Fallback**: Hỗ trợ gửi mã máy qua email/chat khi không có internet
- **No Manual Activation**: Bắt buộc phải kết nối server để kiểm tra key
- **Status Tracking**: Theo dõi trạng thái pending/active/revoked

**Quy trình kích hoạt:**
```
1. User chạy installer → Nhập mã máy
2. Bấm "Gửi mã máy" → API lưu vào Google Sheet (status: pending)
3. Admin vào Google Sheet → Active machine → Tạo key
4. Admin gửi key cho user (qua email/chat)
5. User nhập key → Bấm "Kiểm tra" → API verify
6. Nếu hợp lệ → Cài đặt thành công ✅
```

**Cách hoạt động:**
```
Installer Page:
├─ Bước 1: Mã máy của bạn
│  ├─ Hiển thị Machine ID (16 ký tự)
│  ├─ Nút "Gửi mã máy" → API register
│  └─ Nút "Sao chép" → Mở file text để copy
│
└─ Bước 2: Nhập mã kích hoạt
   ├─ Input field cho activation key
   └─ Nút "Kiểm tra" → API verify → Enable Next button
```

**API Endpoints (Google Apps Script):**
- `?action=register&machine_id=XXX` → Trả về: pending/active/revoked
- `?action=check&machine_id=XXX&key=YYY` → Trả về: 1 (OK) / 0 (Fail) / revoked

**Admin Management (Google Sheets):**
- **Menu "🔐 TheWord"** với 3 chức năng:
  - ✅ Active Machine: Tạo key cho machine pending
  - 📊 Thống Kê: Xem số liệu activations
  - 🔗 Lấy API URL: Copy URL để dùng trong installer
- **Auto-generate keys**: Format XXXX-XXXX-XXXX-XXXX
- **Status management**: pending → active → revoked
- **Timestamp tracking**: Created date cho mỗi activation

**Lợi ích:**
- Kiểm soát phân phối phần mềm
- Miễn phí vĩnh viễn (Google Sheets)
- Không cần VPS/hosting
- Quản lý dễ dàng qua giao diện Google Sheets
- Có thể thu hồi license bất cứ lúc nào
- Theo dõi số lượng activations

**Lưu ý:**
- Cần internet khi cài đặt để verify license
- Machine ID dựa trên hardware, thay đổi hardware có thể cần active lại
- Admin có thể revoke license bất cứ lúc nào
- Xem chi tiết tại: `license/GOOGLE-SHEETS-ADMIN.md`

### 2. Mã Hóa Dữ Liệu Export/Import 🔐

**Vấn đề giải quyết:** File JSON export chứa thông tin khách hàng bị lộ khi chia sẻ hoặc backup

**Tính năng:**
- **Mã hóa AES-256-CBC**: Dữ liệu được mã hóa trước khi xuất file
- **Extension mới**: Đổi từ `.json` sang `.twdata` để phân biệt file đã mã hóa
- **Tự động giải mã**: Import file tự động giải mã và validate dữ liệu
- **Error handling**: Thông báo lỗi tiếng Việt nếu file không hợp lệ hoặc bị hỏng
- **Customizable key**: Có thể tùy chỉnh `ENCRYPTION_KEY` trong `main.js`

```
**Cách hoạt động:**
```
Export:
1. Đọc dữ liệu JSON từ storage
2. Mã hóa bằng AES-256-CBC với IV ngẫu nhiên
3. Lưu file .twdata (không đọc được bằng text editor)

Import:
1. Đọc file .twdata
2. Giải mã dữ liệu
3. Validate JSON và lưu vào storage
```

**Lợi ích:**
- Bảo vệ thông tin khách hàng khi backup hoặc chia sẻ
- Không ai có thể đọc nội dung file export
- Tương thích ngược: File cũ vẫn import được (nếu chưa mã hóa)

---
## 🆕 Tính Năng Mới (v6.6)

### 1. Tối Ưu Cấu Trúc Lưu Trữ ⭐

**Vấn đề giải quyết:** Khi update app, user bị mất config mới hoặc mất data đã customize

**Thay đổi cấu trúc:**

| Folder/File | Vị trí | Update behavior |
|-------------|--------|-----------------|
| `templates/` | AppData/Local/TheWord/templates/ | User chỉnh sửa, giữ nguyên khi update |
| `renderer/config/*` | Trong app.asar | Update theo version mới |
| `local_storage.json` | AppData/Local/TheWord/user-data/ | User chỉnh sửa, giữ nguyên khi update |

**Lợi ích:**
- Config hệ thống (`config.json`, `address.json`, `land_types.json`) update theo version mới
- Data user (`local_storage.json`) không bị mất khi update
- Templates user tự thêm được giữ nguyên
- App khởi động nhanh hơn (config đọc từ asar)

### 2. Smart Config Merge System 🔄

**Vấn đề giải quyết:** Khi update version mới có thêm fields trong `templates/*/config.json` hoặc thêm file `.docx` mới, user không nhận được

**Tính năng:**
- **Auto-detect update**: Phát hiện khi có version mới với config khác
- **Deep merge config**: Merge config cũ và mới một cách thông minh
- **Preserve user .docx**: File Word user đã chỉnh sửa không bị ghi đè
- **Add new .docx files**: Copy file Word mới mà user chưa có
- **Add new fields**: Thêm fields mới từ version mới vào config cũ
- **Format preservation**: Giữ đúng format JSON (compact arrays, proper indentation)

**Logic merge:**
```
Cài đặt lần đầu (folder templates trống):
└─ Copy toàn bộ templates/ từ resources
   ├─ Tất cả file .docx
   └─ Tất cả config.json

Update version mới (folder templates đã có):
├─ Folder template mới → Copy toàn bộ
└─ Folder template đã có:
    ├─ Merge config.json (thêm fields mới, giữ data cũ)
    ├─ Copy file .docx MỚI (chưa có trong folder user)
    └─ KHÔNG ghi đè file .docx user đã sửa
```

**Ví dụ update .docx:**
```
User có: file1.docx, file2.docx (đã sửa)
Version mới: file1.docx, file2.docx, file3.docx, file4.docx

Kết quả:
├─ file1.docx → Giữ nguyên (user đã có)
├─ file2.docx → Giữ nguyên (user đã sửa)
├─ file3.docx → Copy mới ✅
└─ file4.docx → Copy mới ✅
```

**Ví dụ merge config:**
```javascript
// Config cũ (user đang dùng)
{
  "templates": [
    { "id": "hd-thue", "name": "Thuế" },
    { "id": "custom", "name": "User thêm" }  // User tự thêm
  ],
  "fieldSchemas": {
    "PersonalInfo": {
      "fields": [{ "name": "Name", "label": "Tên" }]
    }
  }
}

// Config mới (version mới)
{
  "templates": [
    { "id": "hd-thue", "name": "Thuế", "newField": true }
  ],
  "fieldSchemas": {
    "PersonalInfo": {
      "fields": [
        { "name": "Name", "label": "Tên" },
        { "name": "Phone", "label": "SĐT" }  // Field mới
      ]
    }
  }
}

// Kết quả sau merge
{
  "templates": [
    { "id": "hd-thue", "name": "Thuế", "newField": true },  // Merged
    { "id": "custom", "name": "User thêm" }  // Giữ nguyên
  ],
  "fieldSchemas": {
    "PersonalInfo": {
      "fields": [
        { "name": "Name", "label": "Tên" },
        { "name": "Phone", "label": "SĐT" }  // Thêm mới
      ]
    }
  }
}
```

**Lợi ích:**
- User không mất data khi update
- File .docx đã chỉnh sửa được bảo toàn
- Tự động nhận fields mới từ developer
- Không cần manual migration
- Format config đẹp, dễ đọc

### 3. Optimized UI Components 🎨

**Cải tiến giao diện:**
- **Modal "Cấu hình Template"**: Thu nhỏ nội dung bên trong, dễ nhìn hơn
- **Modal "Quản lý File Word"**: 
  - Sidebar tăng lên 300px (từ 240px)
  - File list thu nhỏ, gọn gàng hơn
  - Icon và text size tối ưu
- **Nơi cấp CCCD**: Đổi từ "Công an T. Đắk Lắk" → "Bộ công an"

### 4. Textbox Auto-Remove 📦

**Vấn đề giải quyết:** Khi không điền subgroup, textbox trong Word template báo lỗi thay vì tự động xóa

**Tính năng:**
- **Auto-detect textbox**: Tự động phát hiện textbox (`<mc:AlternateContent>`) chứa placeholder
- **Smart removal**: Xóa toàn bộ textbox khi subgroup không được điền
- **No errors**: Không còn báo lỗi khi bỏ trống subgroup có textbox
- **Consistent behavior**: Hoạt động giống như paragraph và table row

**Logic hoạt động:**
```
Textbox có placeholder {{Name1}}
├─ Subgroup MEN1 visible → Giữ textbox, điền dữ liệu
└─ Subgroup MEN1 không visible → Xóa toàn bộ textbox
```

### 5. Code Refactoring 🛠️

**Cải tiến:**
- **Gộp localStorageLoader.js vào personDataService.js**: Giảm số file, code gọn hơn
- **Global formatConfig function**: Dùng chung cho merge và write config
- **Cleaner main.js**: Loại bỏ code duplicate
- **Better separation**: Tách rõ logic cho templates, config, và user data

---
## 🆕 Tính Năng Mới (v6.5)
### 1. OCR Scanner - Quét CCCD Tự Động ⭐
**Vấn đề giải quyết:** Nhập thông tin từ CCCD thủ công mất thời gian và dễ sai
**Tính năng:**
- **100% Offline**: Sử dụng Tesseract.js với trained data tiếng Việt (vie.traineddata), không cần internet
- **Dual-side scanning**: Quét cả 2 mặt CCCD cùng lúc
  - **Mặt trước**: Số CCCD, Họ tên, Ngày sinh, Giới tính, Địa chỉ
  - **Mặt sau**: Ngày cấp, Nơi cấp
- **Vietnamese OCR Engine**: 
  - Sử dụng Tesseract LSTM engine với trained data tiếng Việt
  - Whitelist ký tự tiếng Việt để tăng độ chính xác
  - Tự động nhận diện dấu thanh và ký tự đặc biệt (à, á, ả, ã, ạ, ă, â, đ, ê, ô, ơ, ư...)
- **Smart parsing**: 
  - Tự động nhận diện các trường thông tin từ text thường
  - Không dùng MRZ để tránh lỗi OCR
  - Format ngày tháng tự động (DD/MM/YYYY)
  - Tự động thêm "Thôn" nếu địa chỉ bắt đầu bằng số
- **Auto-fill form**: Tự động điền vào các trường tương ứng
- **Optimized preprocessing**: 
  - Auto-rotate để xử lý ảnh nghiêng
  - Scale lên 2000px width cho độ phân giải tối ưu
  - Grayscale + Normalize + Sharpen để tăng độ rõ nét
  - Padding trắng 20px để OCR engine xử lý tốt hơn
- **Universal support**: Nút quét xuất hiện cho tất cả PersonalInfo subgroups
- **Editable results**: Cho phép kiểm tra và chỉnh sửa trước khi áp dụng
```
**Cách sử dụng:**
```
1. Click nút "📷 Quét CCCD" bên cạnh subgroup (MEN1, MEN2, WOMAN...)
2. Chọn 2 ảnh CCCD (mặt trước và mặt sau)
3. Đợi xử lý OCR (5-10 giây cho 2 ảnh)
4. Kiểm tra kết quả trong modal
5. Chỉnh sửa nếu cần
6. Click "Áp dụng vào form"
```
**Kết quả nhận diện:**
- ✅ Số CCCD (12 số hoặc 9 số) - độ chính xác cao với whitelist
- ✅ Họ tên (từ text thường, nhận diện dấu tiếng Việt chính xác)
- ✅ Ngày sinh (DD/MM/YYYY) - tự động sửa lỗi OCR ngày tháng
- ✅ Giới tính (Nam/Nữ)
- ✅ Địa chỉ (tự động format với "Thôn", nhận diện dấu tiếng Việt)
- ✅ Ngày cấp (DD/MM/YYYY) - tự động sửa lỗi OCR
- ✅ Nơi cấp (Cục Cảnh sát QLHC về TTXH / Bộ Công an)
**Lợi ích:**
- Tiết kiệm 70-80% thời gian nhập liệu
- Giảm lỗi đánh máy, đặc biệt với ký tự tiếng Việt
- Hoạt động hoàn toàn offline với engine LSTM tối ưu
- Độ chính xác cao hơn 10-15% nhờ whitelist và trained data tiếng Việt
- Hỗ trợ cả CCCD 9 số và 12 số
- Tự động xử lý ảnh nghiêng và chất lượng thấp
**Lưu ý:**
- Chất lượng ảnh ảnh hưởng đến độ chính xác
- Nên chụp ảnh rõ nét, ánh sáng đều (hệ thống có thể xử lý ảnh nghiêng nhẹ)
- Luôn kiểm tra và chỉnh sửa kết quả trước khi áp dụng
- OCR đã được tối ưu cho tiếng Việt nhưng không 100% chính xác với ảnh chất lượng rất thấp
### 2. Upgraded UI Components 🎨
**Vấn đề giải quyết:** Giao diện các nút và dropdown cần hiện đại hơn
**OCR Scan Button:**
- SVG camera icon thay vì emoji 📷
- Text "Quét CCCD" rõ ràng
- Gradient background: `#8b5cf6 → #7c3aed` (tím)
- Shimmer effect khi hover
- Icon bounce animation
- Dark mode support
- Padding: 8px 14px, border-radius: 8px
**Export Word Button:**
- SVG document icon thay vì emoji 📤
- Gradient green: `#10b981 → #059669`
- Shimmer effect khi hover
- Disabled state: Gray gradient với opacity 0.6
- Dark mode với màu phù hợp
- Icon bounce animation
- Padding: 1rem 2rem, border-radius: 12px
**Dropdown Enhancements:**
- **Land Type Dropdown**: 
  - Giảm kích thước 20% (padding 9px 12px, font 0.8125rem)
  - Custom scrollbar (width 6px, gradient thumb)
  - Max-height: 240px
  - Không có emoji icons
- **Address Dropdown**: 
  - Class riêng `.address-dropdown`
  - SlideUp animation
  - Padding 9px 12px
  - Dark mode support
- **Reuse Dropdown**: 
  - Giữ design đơn giản (không gradient)
  - Chỉ giữ emoji ✨ cho "Nhập mới"
  - Padding 8px 12px
**Data Suggestion Modal:**
- **Fixed layout**: Badges ở 2 góc đối diện
  - Top left: "80% khớp" (green badge)
  - Top right: "📁 Bộ 1" (blue badge)
  - Center: Data fields
  - Bottom right: "✓ Chọn dữ liệu này" button
- **Unique CSS classes**: `.data-suggestion-item` tách biệt khỏi dropdown styles
- **No CSS conflicts**: Mỗi component có class riêng
### 3. User Experience Improvements 🚀
**Vấn đề giải quyết:** Một số chi tiết UX cần cải thiện
**Tính năng:**
- **Prevent text selection**: Không thể tô đen labels, buttons, badges, headers
  - `user-select: none` cho tất cả UI elements
  - Vẫn cho phép select text trong input/textarea
- **Consistent styling**: Tất cả buttons và dropdowns có style thống nhất
- **Better visual hierarchy**: Dễ phân biệt các thành phần UI
- **Smooth animations**: Transitions mượt mà cho tất cả interactions
**Lợi ích:**
- Giao diện chuyên nghiệp hơn
- Không bị select nhầm text khi click
- Trải nghiệm người dùng mượt mà
- Dark mode hoàn chỉnh cho tất cả components
---
## 🆕 Tính Năng v6.4
### 1. Area Input System (Trường Diện Tích Đất Trồng)
**Vấn đề giải quyết:** Cần nhập diện tích đất trồng với gợi ý từ dữ liệu loại đất
**Tính năng:**
- **Smart suggestions**: Tự động lấy diện tích từ Loai_Dat_F/D fields
- **Dropdown gợi ý**: Hiển thị danh sách diện tích có sẵn
- **Keyboard navigation**: Hỗ trợ phím mũi tên, Enter, Escape
- **Hover effects**: Giao diện trực quan với selected state
- **Multi-field support**: SV, SV2, SV3... mỗi field có gợi ý riêng
- **Template-aware**: Hoạt động cả khi template không có Loai_Dat_F/D fields
- **Session fallback**: Lấy từ session storage khi template thiếu fields
```
**Cách sử dụng:**
```
1. Thêm placeholder {{SV}} vào template Word
2. Form tự động tạo area-input field
3. Click vào field để xem dropdown gợi ý
4. Chọn từ dropdown hoặc nhập thủ công
5. Khi "Tái data", dropdown không tự động hiện (chỉ khi click)
```
**Logic hoạt động:**
- **Có Loai_Dat_F/D trong template**: Lấy trực tiếp từ input fields
- **Không có trong template**: Tìm trong session storage dựa trên QSH, TDS, TBD
- **Tự động sort**: Diện tích được sắp xếp từ nhỏ đến lớn
- **No auto-fill**: Field trống khi init, chỉ fill khi user action
**Lợi ích:**
- Giảm lỗi nhập liệu
- Tăng tốc độ làm việc
- Nhất quán với dữ liệu loại đất
- UX tốt với keyboard support
### 2. Enhanced UI/UX Improvements
**Vấn đề giải quyết:** Giao diện cần cải thiện về độ rõ ràng và dễ đọc
**Tính năng:**
- **Bolder borders**: Viền input fields dày hơn (1.5px) và đậm hơn
  - Light mode: #64748b (xám xanh đậm)
  - Dark mode: #94a3b8 (xám xanh sáng)
- **Bolder titles**: Font-weight 700 cho tiêu đề form groups
- **Better contrast**: Text và borders dễ nhìn hơn
- **Removed underlines**: Xóa gạch ngang dưới tiêu đề form groups
- **Smaller dropdown text**: Font-size 13px cho area suggestions
- **Spellcheck disabled**: Tắt gạch đỏ spell checker cho tất cả inputs
**Cải thiện:**
```
Trước: Viền 1px, màu nhạt, khó nhìn
Sau:  Viền 1.5px, màu đậm, rõ ràng
Trước: Font-weight 600, gạch ngang dưới tiêu đề
Sau:  Font-weight 700, không gạch ngang
Trước: Spell checker gạch đỏ "xã", "Ea"
Sau:  Không có gạch đỏ (spellcheck="false")
```
**Lợi ích:**
- Dễ phân biệt các fields
- Giảm mỏi mắt khi làm việc lâu
- Giao diện chuyên nghiệp hơn
- Không bị phân tâm bởi spell checker
### 3. Comprehensive Dark Mode Support
**Vấn đề giải quyết:** Dark mode chưa đầy đủ cho tất cả components
**Tính năng mới:**
- **Date picker dark mode**: Flatpickr calendar với theme tối
  - Background tối, text sáng
  - Hover effects phù hợp
  - Selected date với màu xanh đậm
  - Today indicator rõ ràng
- **Area input dark mode**: Dropdown suggestions với theme tối
- **Better borders**: Viền rõ ràng hơn trong dark mode
**Lợi ích:**
- Dark mode hoàn chỉnh cho tất cả UI
- Nhất quán về màu sắc và contrast
- Trải nghiệm tốt hơn khi làm việc ban đêm
---
## 🆕 Tính Năng v6.3
### 1. Dark Mode (Chế Độ Tối)
**Vấn đề giải quyết:** Mỏi mắt khi làm việc lâu trong môi trường thiếu ánh sáng
**Tính năng:**
- **Toggle button**: Nút 🌙/☀️ để chuyển đổi nhanh
- **Auto-save preference**: Lưu tự động vào localStorage
- **Smooth transition**: Animation mượt mà khi chuyển theme
- **Comprehensive support**: Tất cả component đều có dark mode
- **Better contrast**: Text và input fields dễ đọc hơn
- **Bolder fonts**: Chữ đậm hơn cho cả light và dark mode
```
**Cách sử dụng:**
```
1. Click nút 🌙/☀️ ở header (bên cạnh "Bộ hồ sơ")
2. Theme tự động chuyển đổi
3. Preference được lưu và áp dụng lại khi mở app
```
**Lợi ích:**
- Giảm mỏi mắt khi làm việc lâu
- Phù hợp môi trường tối (ban đêm)
- Tiết kiệm pin trên màn hình OLED
- Giao diện hiện đại và chuyên nghiệp
### 2. Keyboard Shortcuts (Phím Tắt)
**Vấn đề giải quyết:** Cần thao tác nhanh mà không cần dùng chuột
**Tính năng:**
- **Ctrl + P**: Xuất Word nhanh
- **Ctrl + S**: Lưu dữ liệu form
- **Ctrl + R**: Reset form (có xác nhận)
- **Ctrl + N**: Tạo profile mới
- **Ctrl + F**: Chuyển profile

```
**Cách hoạt động:**
```
1. Nhấn tổ hợp phím
2. Hệ thống tự động kiểm tra điều kiện
3. Thực hiện thao tác hoặc hiện thông báo lỗi
4. Ctrl + P và Ctrl + S hoạt động ngay cả khi đang nhập liệu
```
**Lợi ích:**
- Tăng tốc độ làm việc
- Giảm thao tác chuột
- Workflow mượt mà hơn
- Phù hợp với power users
### 3. Hệ Thống Quản Lý Tập Trung
**Vấn đề giải quyết:** Các chức năng quản lý rải rác, khó truy cập
**Tính năng:**
- **Management Page**: Giao diện tập trung cho tất cả chức năng quản lý
- **4 module chính**:
  - 📄 **Quản lý file Word**: Upload, xóa, xem template files
  - 📁 **Quản lý hồ sơ**: Tạo, chọn, xóa các bộ hồ sơ (profiles)
  - 👥 **USER UQ**: Quản lý dữ liệu người dùng ủy quyền
  - 💾 **Quản lý dữ liệu**: Import/Export session storage


**Cách sử dụng:**
```
1. Click nút "⚙️ Quản lý" ở header
2. Chọn module cần sử dụng
3. Thực hiện các thao tác quản lý
4. Đóng modal để quay lại làm việc
```
**Lợi ích:**
- Truy cập nhanh tất cả chức năng quản lý
- Giao diện trực quan với card-based design
- Tách biệt rõ ràng giữa làm việc và quản lý
### 4. Hệ Thống Profile (Bộ Hồ Sơ)
**Vấn đề giải quyết:** Cần làm việc với nhiều bộ dữ liệu khác nhau độc lập
**Tính năng:**
- **Multi-profile support**: Tạo và quản lý nhiều bộ hồ sơ
- **Isolated storage**: Mỗi profile có session storage riêng
- **Profile metadata**: Tracking lastUsed, createdAt
- **Auto-select**: Tự động chọn profile gần nhất khi khởi động
- **Profile indicator**: Hiển thị profile đang active ở header
```
**Cách sử dụng:**
```
1. Mở "⚙️ Quản lý" → "📁 Quản lý hồ sơ"
2. Tạo profile mới với tên mô tả
3. Chọn profile để làm việc
4. Tất cả dữ liệu session được lưu riêng cho profile đó
5. Chuyển profile bất cứ lúc nào
```
**Lợi ích:**
- Làm việc với nhiều khách hàng/dự án độc lập
- Không lo dữ liệu bị lẫn lộn
- Dễ dàng chuyển đổi giữa các bộ hồ sơ
### 5. File-based Storage System
**Vấn đề giải quyết:** Browser storage có giới hạn và khó backup
**Tính năng:**
- **File storage**: Session data được lưu vào file thay vì browser storage
- **Profile-specific**: Mỗi profile có file storage riêng
- **Import/Export**: Dễ dàng backup và restore dữ liệu
- **No size limit**: Không bị giới hạn như localStorage


**Cách hoạt động:**
```
1. Mỗi profile có file: storage/profile_<id>_session.json
2. Tự động lưu khi export văn bản
3. Tự động load khi chọn profile
4. Import/Export qua Management Page
```
**Lợi ích:**
- Không giới hạn dung lượng
- Dễ backup và chia sẻ
- Tách biệt dữ liệu giữa profiles
---
## 🆕 Tính Năng v6.2
### 1. Xuất Dữ Liệu Vào Textbox
**Vấn đề giải quyết:** Trước đây chỉ hỗ trợ xuất vào text runs, không hỗ trợ textbox trong Word
**Tính năng:**
- **Textbox detection**: Tự động phát hiện và xử lý textbox trong template
- **Smart mapping**: Map placeholder trong textbox với data chính xác
- **Preserve formatting**: Giữ nguyên format của textbox (border, background, font...)
- **Mixed content**: Hỗ trợ cả text runs và textbox trong cùng một document
```
**Cách sử dụng:**
```
1. Tạo textbox trong Word template
2. Thêm placeholder {{FieldName}} vào textbox
3. TheWord tự động phát hiện và điền dữ liệu
4. Format của textbox được giữ nguyên
```
**Lợi ích:**
- Linh hoạt hơn trong thiết kế template
- Hỗ trợ layout phức tạp với textbox
- Không cần workaround với text runs
### 2. Dynamic Field Types (Loại Bỏ Hardcode)
**Vấn đề giải quyết:** Field types bị hardcode trong code, khó mở rộng và maintain
**Tính năng:**
- **Config-driven types**: Field types được định nghĩa trong config, không hardcode
- **Easy extension**: Thêm field type mới chỉ cần update config
- **Type validation**: Tự động validate dựa trên type definition
- **Flexible mapping**: Map type với handler tương ứng động
**Trước đây (Hardcoded):**
```javascript
if (fieldName.includes('CCCD')) {
  // Hardcode logic cho CCCD
} else if (fieldName.includes('Money')) {
  // Hardcode logic cho Money
}
```
**Bây giờ (Dynamic):**
```javascript
const fieldType = config.getFieldType(fieldName);
const handler = typeHandlers[fieldType];
handler.process(value);
```
**Lợi ích:**
- Dễ thêm field type mới
- Code sạch hơn, dễ maintain
- Tách biệt logic và configuration
- Giảm coupling giữa các module
### 3. Unified Land Type Communication
**Vấn đề giải quyết:** Logic giao tiếp giữa 3 loại đất (basic, F, D) phức tạp và không nhất quán
**Tính năng:**
- **Single source of truth**: Xác định rõ field nào là "source" khi sync
- **Bidirectional sync**: Sync 2 chiều giữa các format
- **Smart detection**: Tự động phát hiện format nào được user edit
- **Consistent conversion**: Logic convert giữa các format thống nhất
**Flow mới:**
```
User edit Loai_Dat_D (detail)
  ↓
  Set data-synced-from attribute
  ↓
  Auto sync → Loai_Dat_F (size)
  ↓
  Auto sync → Loai_Dat (basic)
  ↓
  Session save: Chỉ track Loai_Dat_D là source
  ↓
  Convert từ D → F và D → basic
```
**Lợi ích:**
- Logic rõ ràng, dễ hiểu
- Không bị conflict khi sync
- Dễ debug khi có vấn đề
- Consistent behavior
### 4. Enhanced Generate.js
**Vấn đề giải quyết:** generate.js cũ khó maintain, logic phức tạp
**Cải tiến:**
- **Modular structure**: Tách logic thành các module nhỏ
- **Better error handling**: Xử lý lỗi chi tiết hơn
- **Type-aware processing**: Xử lý dựa trên field type
- **Cleaner code**: Loại bỏ code duplicate và hardcode
**Ví dụ cải tiến:**
```javascript
// Trước: Hardcode
function processField(field, value) {
  if (field === 'Money') {
    return formatMoney(value);
  } else if (field === 'Date') {
    return formatDate(value);
  }
  // ... nhiều if-else
}
// Sau: Dynamic
function processField(field, value, type) {
  const processor = processors[type];
  return processor ? processor(value) : value;
}
```
**Lợi ích:**
- Dễ thêm processor mới
- Code ngắn gọn hơn
- Performance tốt hơn
- Dễ test
---
## 🆕 Tính Năng v6.0-6.1
### 1. Hệ Thống HTSD (Hình Thức Sử Dụng Đất)
**Vấn đề giải quyết:** Cần nhập hình thức sử dụng đất linh hoạt với 2 cách hiển thị khác nhau
**Tính năng:**
- **Dual-mode input**: 
  - Loại 1: Dropdown chọn "Sử dụng chung" hoặc "Sử dụng riêng"
  - Loại 2: Nhập diện tích m² Chung và m² Riêng
- **Toggle buttons**: Bật/tắt từng loại độc lập
- **Smart sync**: Tự động cập nhật vào session gốc khi thay đổi
- **Base type matching**: INFO, INFO2, INFO3... đều sync với nhau
- **Không ảnh hưởng merge**: Giống Loai_Dat_D, không tham gia phân tích merge
```
**Cách sử dụng:**
```
1. Thêm placeholder {{HTSD}} vào template Word
2. Form tự động tạo HTSD field với 2 toggle buttons
3. Bật Loại 1 để nhập dropdown
4. Bật Loại 2 để nhập diện tích
5. Có thể bật cả 2 để xuất cả 2 loại
6. Khi tái sử dụng, HTSD tự động sync với session gốc
```
**Ví dụ output:**
- Loại 1: "Sử dụng chung"
- Loại 2: "1500m² Chung; 250m² Riêng"
- Both: "Sử dụng chung|1500|250"
### 2. Tự Động Khôi Phục Session
**Vấn đề giải quyết:** Mất dữ liệu khi app bị tắt đột ngột hoặc crash
**Tính năng:**
- **Auto-save**: Tự động lưu session vào localStorage trước khi đóng app
- **Restore modal**: Hỏi người dùng khi khởi động lại: "Khôi phục" hoặc "Làm mới"
- **Preserve work**: Giữ nguyên toàn bộ công việc nếu app crash
- **Disable option**: Có thể tắt bằng `localStorage.setItem('disable_auto_restore', 'true')`

```
**Cách hoạt động:**
```
1. User đang làm việc → App tắt đột ngột
2. Mở lại app → Modal hiện lên
3. Chọn "Khôi phục" → Dữ liệu được load lại
4. Chọn "Làm mới" → Bắt đầu session mới
```
### 3. Nhập Thôn/Xóm Thủ Công
**Vấn đề giải quyết:** Nhiều thôn/xóm không có trong database
**Tính năng:**
- **Flexible input**: Chọn từ dropdown HOẶC nhập thủ công
- **Smart placeholder**: "Chọn hoặc nhập thôn/xóm..."
- **Data preservation**: Lưu và khôi phục đúng cả nhập thủ công
- **Reuse support**: Tái sử dụng hoạt động với cả manual entries
```
**Cách sử dụng:**
```
1. Chọn Tỉnh và Xã
2. Trường Thôn/Xóm active
3. Nếu có trong database → Chọn từ dropdown
4. Nếu không có → Gõ trực tiếp tên thôn/xóm
5. Enter hoặc Tab để chuyển field tiếp theo
```
### 4. Smart Session Merge Logic
**Vấn đề giải quyết:** Xung đột dữ liệu khi tái sử dụng và chỉnh sửa
**Tính năng:**
- **3-level analysis**: NO_CHANGE, ONLY_ADDITIONS, HAS_MODIFICATIONS
- **Cross-file deduplication**: Tự động loại bỏ dữ liệu trùng lặp
- **Versioned keys**: Tạo timestamp key khi có modification
- **Smart merge**: Merge ONLY_ADDITIONS, tạo version mới cho MODIFICATIONS
- **Special fields**: HTSD và Loai_Dat_D không ảnh hưởng merge logic
**Logic hoạt động:**
```
Tái sử dụng INFO:
├─ Không thay đổi → NO_CHANGE → Không tạo session mới
├─ Thêm field mới → ONLY_ADDITIONS → Merge vào INFO gốc
├─ Sửa field cũ → HAS_MODIFICATIONS → Tạo INFO_timestamp mới
└─ Sửa HTSD → Không coi là modification → Sync với INFO gốc
```
### 5. Base Type Matching cho HTSD
**Vấn đề giải quyết:** INFO và INFO2 không sync HTSD với nhau
**Tính năng:**
- **Base type comparison**: So sánh base type thay vì exact match
- **Smart grouping**: INFO, INFO2, INFO3... đều là base type "INFO"
- **Cross-suffix sync**: Thay đổi HTSD trong INFO2 → Sync với INFO gốc
- **Type isolation**: INFO và MEN không sync với nhau (khác base type)
**Ví dụ:**
```
File A: INFO có HTSD = "Sử dụng riêng"
File A: INFO2 có HTSD = "Sử dụng chung"
File B: Tái sử dụng INFO2 cho form INFO
       → Sửa HTSD thành "Sử dụng riêng"
       → INFO2 trong File A cũng thành "Sử dụng riêng" (sync)
```
### 6. Improved Validation System
**Vấn đề giải quyết:** Validation không rõ ràng, khó tìm lỗi
**Tính năng:**
- **Visual feedback**: Red border + pink background + shake animation
- **Auto navigation**: Tự động chuyển tab và scroll đến lỗi đầu tiên
- **Grouped errors**: Lỗi được nhóm theo section/subgroup
- **Auto-clear**: Xóa styling lỗi khi user bắt đầu gõ
- **HTSD validation**: Kiểm tra printMode (không được "both") và value
**Error types:**
```
- Required field empty
- CCCD format invalid (phải 9 hoặc 12 số)
- Phone format invalid (phải 10 số)
- Email format invalid
- Address incomplete (thiếu Tỉnh hoặc Xã)
- HTSD printMode = "both" (không hợp lệ)
- HTSD không có printMode
```
---
## 🔧 Cài Đặt
### Yêu Cầu Hệ Thống
- Node.js >= 14.x
- npm >= 6.x
- 4GB RAM (khuyến nghị 8GB)
- 500MB dung lượng trống
- **Template Word phải định dạng .docx** (không phải .doc)
- **NSIS 3.x** (chỉ cần khi build installer)
### Cài Đặt Nhanh
```bash
# Clone repository
git clone https://github.com/LuuTung0102/TheWord.git
cd TheWord
# Cài đặt dependencies
npm install
# Chạy ứng dụng
npm start
```
### Build Production
#### Build Electron App
```bash
# Windows
npm run build:win
# macOS
npm run build:mac
# Linux
npm run build:linux
```
#### Build Installer với License Key (Windows)
**Yêu cầu:**
- NSIS 3.x: https://nsis.sourceforge.io/Download
- Google Apps Script API đã setup (xem `license/GOOGLE-SHEETS-ADMIN.md`)

**Build installer:**
```bash
# Build tự động (Electron + NSIS)
npm run build:installer
# Hoặc chỉ NSIS (nếu đã có Electron build)
cd installer
makensis installer.nsi
```
**Output:**
- File: `dist/TheWord-Setup.exe` (~160 MB)
- Yêu cầu license key khi cài đặt
- Kết nối Google Apps Script API để verify

**Cấu hình API URL:**
```nsh
# Trong file installer/license-check.nsh
!define API_URL "https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
```

**Tính năng installer:**
- ✅ Xác thực license key online qua Google Apps Script
- ✅ Machine ID based activation
- ✅ Admin management qua Google Sheets
- ✅ Status tracking (pending/active/revoked)
- ✅ Tùy chọn Desktop shortcut
- ✅ Start Menu shortcuts
- ✅ Uninstaller đầy đủ

**Xem thêm:**
- [license/GOOGLE-SHEETS-ADMIN.md](license/GOOGLE-SHEETS-ADMIN.md) - Hướng dẫn setup Google Sheets
- [license/BUILD-INSTALLER-GUIDE.md](license/BUILD-INSTALLER-GUIDE.md) - Hướng dẫn build installer
- [license/QUICK-START.md](license/QUICK-START.md) - Hướng dẫn nhanh
---
## 📖 Hướng Dẫn Sử Dụng
### 1. Chọn Folder Template
1. Mở TheWord
2. Panel bên phải (màu cam): Chọn folder template
3. Hệ thống tự động load tất cả file **.docx** trong folder
   - **Lưu ý**: Chỉ hỗ trợ .docx, không hỗ trợ .doc
### 2. Chọn File Word
1. Click folder để mở rộng và xem các file
2. Click file để chọn
3. Form tự động tạo từ placeholder trong file
### 3. Chọn/Tạo Bộ Hồ Sơ (Profile)
1. Nếu chưa có profile, hệ thống sẽ yêu cầu tạo
2. Click "⚙️ Quản lý" → "📁 Quản lý hồ sơ"
3. Tạo profile mới hoặc chọn profile có sẵn
4. Profile đang active hiển thị ở header
### 4. Điền Form
1. Panel bên trái (màu xanh): Điền tất cả trường bắt buộc
2. Sử dụng tính năng thông minh:
   - **Date Picker**: Click field để chọn ngày
   - **Address Select**: 4 cấp cascading dropdown với nhập thủ công
     - Tỉnh & Xã: Chọn từ dropdown
     - Thôn/Xóm: Chọn từ dropdown HOẶC gõ thủ công nếu không có
   - **Land Type**: Dropdown với autocomplete
   - **HTSD**: Toggle Loại 1 (dropdown) hoặc Loại 2 (diện tích)
   - **CCCD**: Tự động format khi gõ
   - **Money**: Tự động format với dấu phẩy ngăn cách
### 5. Sử Dụng HTSD (Hình Thức Sử Dụng Đất)
1. Tìm field "Hình thức sử dụng đất"
2. **Loại 1** (Dropdown):
   - Click toggle "Loại 1"
   - Chọn "Sử dụng chung" hoặc "Sử dụng riêng"
3. **Loại 2** (Diện tích):
   - Click toggle "Loại 2"
   - Nhập m² Chung và m² Riêng
4. **Cả 2**: Bật cả 2 toggle để xuất cả 2 loại
5. Khi tái sử dụng, HTSD tự động sync với session gốc
### 6. Tái Sử Dụng Dữ Liệu (Optional)
1. Tìm dropdown "Tái Sử Dụng"
2. Chọn từ dữ liệu đã lưu trong profile hiện tại hoặc profile khác
3. Form tự động điền với dữ liệu đã chọn
4. Chỉnh sửa nếu cần:
   - **Chỉ thay đổi loại đất hoặc HTSD**: Dữ liệu được merge trực tiếp vào profile gốc
   - **Thay đổi field khác**: Tạo session mới với timestamp
5. **Logic thống nhất**: Dù dùng dữ liệu từ profile hiện tại hay profile khác, cách xử lý đều giống nhau
### 7. Quản Lý Người (Optional)
1. Click "⚙️ Quản lý" ở header
2. Chọn "👥 USER UQ"
3. Thêm/Sửa/Xóa người dùng ủy quyền
4. Họ xuất hiện để chọn nhanh trong form
5. Dữ liệu được lưu riêng cho từng profile
### 8. Xuất Văn Bản
1. Kiểm tra tất cả trường bắt buộc đã điền
2. Click "📤 XUẤT WORD"
3. Chọn thư mục lưu
4. Đợi xử lý (< 5 giây)
5. Dialog thành công với tùy chọn mở thư mục
---
## ⌨️ Phím Tắt (Keyboard Shortcuts)
TheWord hỗ trợ các phím tắt để tăng tốc độ làm việc:
### Phím Tắt Chính
| Phím Tắt | Chức Năng | Mô Tả |
|----------|-----------|-------|
| `Ctrl + P` | Xuất Word | Xuất văn bản ra file Word (giống nút "XUẤT WORD") |
| `Ctrl + S` | Lưu Dữ Liệu | Lưu dữ liệu form hiện tại vào session storage |
| `Ctrl + R` | Reset Form | Xóa tất cả dữ liệu trong form (có xác nhận) |
| `Ctrl + N` | Tạo Profile Mới | Mở quản lý profile và tạo profile mới |
| `Ctrl + F` | Chuyển Profile | Mở quản lý profile để chuyển đổi |
### Lưu Ý Quan Trọng
- **Ctrl + P** và **Ctrl + S** hoạt động ngay cả khi đang focus vào input field
- **Ctrl + R**, **Ctrl + N**, **Ctrl + F** chỉ hoạt động khi KHÔNG focus vào input field
- Phím tắt tự động kiểm tra điều kiện (ví dụ: phải chọn file trước khi xuất)
- Thông báo rõ ràng nếu không thể thực hiện thao tác
### Ví Dụ Sử Dụng
**Workflow nhanh:**
```
1. Chọn folder và file
2. Điền form
3. Ctrl + S → Lưu dữ liệu
4. Ctrl + P → Xuất Word
5. Ctrl + R → Reset form để làm văn bản mới
```
**Quản lý profile nhanh:**
```
1. Ctrl + N → Tạo profile mới cho khách hàng mới
2. Ctrl + F → Chuyển giữa các profile
```
---
## 🌙 Dark Mode (Chế Độ Tối)
TheWord hỗ trợ chế độ giao diện tối để giảm mỏi mắt khi làm việc lâu.
### Cách Bật/Tắt Dark Mode
1. Tìm nút 🌙/☀️ ở góc trên bên trái (bên cạnh "Bộ hồ sơ")
2. Click để chuyển đổi giữa Light Mode và Dark Mode
3. Preference được lưu tự động và áp dụng lại khi mở app
### Tính Năng Dark Mode
✅ **Tự động lưu**: Preference được lưu vào localStorage  
✅ **Chuyển đổi mượt mà**: Animation transition khi chuyển theme  
✅ **Icon động**: 🌙 (Light Mode) ↔ ☀️ (Dark Mode)  
✅ **Toàn diện**: Tất cả component đều hỗ trợ dark mode  
✅ **Contrast tốt**: Text dễ đọc, input fields rõ ràng  
✅ **Font đậm hơn**: Chữ được tăng độ đậm cho dễ đọc hơn  
### Màu Sắc Dark Mode
**Nền:**
- Nền chính: #1a1d29 (Xanh đen nhẹ)
- Nền phụ: #242938 (Xám xanh)
- Panel dữ liệu: #2a3f5f (Xanh đậm)
- Panel template: #4a3520 (Nâu ấm)
**Text:**
- Text chính: #e2e8f0 (Trắng xám dễ đọc)
- Text phụ: #cbd5e1 (Xám sáng)
- Input fields: #1a1f2e (Tối hơn nền)
**Accent:**
- Accent blue: #4a90e2 (Xanh sáng)
- Hover: #357abd (Xanh đậm)
### Lợi Ích
- 👁️ **Giảm mỏi mắt** khi làm việc lâu
- 🌃 **Phù hợp môi trường tối** (ban đêm, phòng thiếu ánh sáng)
- 💡 **Tiết kiệm pin** trên màn hình OLED
- 🎨 **Giao diện hiện đại** và chuyên nghiệp
### Các Component Được Hỗ Trợ
✅ Main panels (data & template)  
✅ Form inputs, selects, textareas  
✅ Buttons và tabs  
✅ Modals (person, config, file, management)  
✅ Dropdowns & suggestions  
✅ Notifications & alerts  
✅ Land type tags  
✅ Address selectors  
✅ Validation errors  
✅ Scrollbars  
---
## 🗺️ Hướng Dẫn Nhập Địa Chỉ
### Cách Sử Dụng Trường Địa Chỉ
**Chọn Tỉnh:**
1. Click hoặc focus vào trường Tỉnh
2. Gõ để tìm kiếm (ví dụ: "Đắk Lắk")
3. Dùng phím mũi tên để điều hướng gợi ý
4. Enter hoặc click để chọn
**Chọn Xã:**
1. Sau khi chọn Tỉnh, trường Xã active
2. Gõ để tìm trong tỉnh đã chọn
3. Chọn từ dropdown
**Nhập Thôn/Xóm (Linh Hoạt):**
1. Sau khi chọn Xã, trường Thôn/Xóm active
2. **Tùy chọn A - Chọn từ danh sách:**
   - Nếu xã có thôn/xóm trong database, dropdown hiện gợi ý
   - Gõ để lọc, chọn từ danh sách
3. **Tùy chọn B - Nhập thủ công:**
   - Nếu không có gợi ý HOẶC thôn/xóm không có trong danh sách
   - Đơn giản gõ tên thôn/xóm trực tiếp
   - Enter hoặc Tab để chuyển field tiếp theo
4. **Nhập thủ công sẽ được lưu** và có thể tái sử dụng sau
**Mẹo:**
- Dùng Tab để chuyển nhanh giữa các trường
- Esc để đóng dropdown
- Nhập thôn/xóm thủ công được hỗ trợ đầy đủ trong tái sử dụng
- Định dạng địa chỉ lưu: "Thôn/Xóm, Xã, Tỉnh"
---
## 🏗️ Kiến Trúc Hệ Thống
### Cấu Trúc Project
```
TheWord/
├── renderer/
│   ├── config/              # Constants & configuration
│   │   ├── baseConstants.js
│   │   ├── regexConstants.js
│   │   ├── config.json
│   │   ├── local_storage.json
│   │   ├── land_types.json
│   │   └── address.json
│   ├── core/                # Core services
│   │   ├── stateManager.js
│   │   ├── formValidator.js
│   │   ├── notificationManager.js
│   │   ├── personDataService.js
│   │   ├── profileManager.js         ← Profile management
│   │   ├── sessionStorageManager.js  ← Smart merge & HTSD sync
│   │   ├── fileStorage.js            ← File-based storage
│   │   ├── storageInit.js            ← Storage initialization
│   │   └── ... (utilities khác)
│   ├── handlers/            # UI handlers
│   │   ├── genericFormHandler.js
│   │   ├── exportHandler.js
│   │   ├── fileManager.js
│   │   ├── personManager.js
│   │   ├── profileManagerUI.js       ← Profile UI
│   │   ├── managementPage.js         ← Management hub
│   │   ├── storageManager.js         ← Storage UI
│   │   ├── other/
│   │   │   ├── inputFields.js
│   │   │   ├── landTypeHandlers.js
│   │   │   ├── subgroupRenderer.js
│   │   │   └── dataFiller.js
│   │   └── ... (handlers khác)
│   └── mainApp.js           # Main application
├── logic/
│   ├── generate.js          # Word document generation
│   ├── placeholder.js       # Placeholder extraction
│   └── xmlUtils.js          # XML utilities
├── templates/               # Template folders với configs
├── index.html               # Main HTML
├── main.js                  # Electron main process
└── style.css                # Styles
```
### Luồng Dữ Liệu
**Render Form:**
1. User chọn template file
2. `templateManager.js` load config
3. `genericFormHandler.js` render form fields
4. Setup event listeners cho tất cả inputs
5. Auto-load session data trước nếu có
**Validation Flow:**
1. User click "Xuất Word"
2. `formValidator.js` thu thập và validate form data
3. Nếu có lỗi:
   - Highlight error fields (viền đỏ + nền hồng)
   - Hiện grouped error notification
   - Tự động chuyển đến tab lỗi đầu tiên
   - Smooth scroll đến field lỗi đầu tiên
4. Nếu hợp lệ, tiến hành export
**Export Flow:**
1. Thu thập form data từ tất cả inputs
2. Xử lý data (auto-convert, format, cleanup)
3. Lưu vào session storage với smart merge
4. Gọi `logic/generate.js` để tạo Word file
5. Hiện success notification với tùy chọn mở folder
**Data Reuse Flow:**
1. Khi export, profile storage lưu data với merge logic
2. Form tiếp theo hiện dropdown "Tái Sử Dụng" với saved data (cả profile hiện tại và profile khác)
3. Chọn dropdown option để auto-fill form
4. Auto-convert land types để match template format
5. **Chỉ thay đổi loại đất/HTSD**: Merge trực tiếp vào profile gốc, không tạo session mới
6. **Thay đổi field khác**: Tạo session mới với versioned key (timestamp)
7. **Logic thống nhất**: Cùng profile hay khác profile đều xử lý giống nhau
### Session Storage Manager - Chi Tiết
**Smart Merge Logic:**
```javascript
analyzeChanges(sourceData, currentData) {
  // Chỉ so sánh các field có trong template hiện tại
  // Bỏ qua field không có trong template (VTTD, AddressQS, TTGLVD...)
  // Return: NO_CHANGE | ONLY_ADDITIONS | HAS_MODIFICATIONS
}
```
**Special Fields Handling:**
```javascript
onlyLandTypesOrHTSDChanged(newData, oldData) {
  // Lọc chỉ các field có trong template hiện tại
  // Kiểm tra xem chỉ có Loai_Dat*, HTSD*, SV* thay đổi không
  // Nếu có field khác thay đổi → return false
  // Nếu chỉ special fields → return true
}
```
**Merge Strategy:**
```
NO_CHANGE:
  → Kiểm tra HTSD có thay đổi không
  → Nếu có: Cập nhật HTSD vào profile gốc
  → Không tạo session mới
ONLY_ADDITIONS:
  → Merge field mới vào profile gốc
  → Sync HTSD nếu có thay đổi
  → Không tạo session mới
HAS_MODIFICATIONS:
  → Kiểm tra onlyLandTypesOrHTSDChanged
  → Nếu true: Merge vào profile gốc, không tạo session mới
  → Nếu false: Tạo versioned key mới (GROUP_timestamp)
Cross-Profile vs Same-Profile:
  → Logic xử lý giống nhau
  → Đều cập nhật vào profile gốc
  → Đều không tạo session mới khi chỉ thay đổi special fields
```
---
## 📁 Hỗ Trợ Định Dạng File
### ✅ Định Dạng Hỗ Trợ
- **.docx** (Office Open XML) - Word 2007 trở lên
- Đây là **DUY NHẤT** định dạng được hỗ trợ
### ❌ KHÔNG Hỗ Trợ
- **.doc** (Office 97-2003 Binary Format)
- **.rtf** (Rich Text Format)
- **.odt** (OpenDocument Text)
- **.pdf** (Portable Document Format)
### Tại Sao Chỉ .docx?
1. **Chuẩn hiện đại**: .docx là chuẩn Microsoft Word từ 2007
2. **Dựa trên XML**: .docx là ZIP archive chứa XML, dễ parse và modify
3. **Hỗ trợ thư viện**: Docxtemplater chỉ hỗ trợ .docx
4. **Tính năng tốt hơn**: .docx hỗ trợ nhiều tính năng và đáng tin cậy hơn .doc cũ
### Cách Chuyển Đổi .doc sang .docx
**Dùng Microsoft Word:**
1. Mở file .doc trong Microsoft Word
2. Click **File** → **Save As**
3. Chọn **Word Document (*.docx)** từ dropdown format
4. Click **Save**
**Dùng LibreOffice (Miễn phí):**
1. Tải và cài đặt [LibreOffice](https://www.libreoffice.org/)
2. Mở file .doc trong LibreOffice Writer
3. Click **File** → **Save As**
4. Chọn **Office Open XML Text (.docx)** từ dropdown format
5. Click **Save**
**Chuyển đổi hàng loạt:**
- Dùng tính năng batch conversion của Microsoft Word
- Hoặc dùng online converters (cẩn thận với văn bản nhạy cảm)
---
## 💻 Công Nghệ
### Core
- **Electron** 38.2.2 - Desktop application framework
- **Node.js** - Runtime environment
- **Vanilla JavaScript** - Không dependencies framework
### Document Processing
- **Docxtemplater** 3.66.7 - Word template engine (**.docx only**)
- **PizZip** 3.2.0 - ZIP file handling cho .docx archives
- **SAX** 1.4.3 - XML streaming parser
- **xmldom** 0.6.0 - XML DOM parser
### OCR & Image Processing
- **Tesseract.js** 5.1.1 - OCR engine với LSTM (100% offline)
- **vie.traineddata** - Trained data tiếng Việt cho Tesseract
- **Sharp** - Image preprocessing (rotate, scale, grayscale, normalize, sharpen)
### UI Components
- **Flatpickr** 4.6.13 - Date picker với Vietnamese locale
- **Custom CSS** - Responsive design system với gradient effects
- **SVG Icons** - Modern icon system
### Utilities
- **adm-zip** 0.5.16 - ZIP archive creation
- **angular-expressions** 1.5.1 - Expression parser
---
## 🔧 Hướng Dẫn Kỹ Thuật (Cho Developers)
### Thêm Field Type Mới
**Bước 1: Định nghĩa type trong config**
```javascript
// renderer/config/config.json
{
  "fieldSchemas": {
    "mySchema": {
      "fields": [
        {
          "name": "MyField",
          "type": "my_custom_type",
          "required": true
        }
      ]
    }
  }
}
```
**Bước 2: Tạo handler trong formHelpers.js**
```javascript
// renderer/core/formHelpers.js
function setupMyCustomTypeInput(el) {
  el.addEventListener('input', (e) => {
    // Custom logic
  });
}
// Export
window.setupMyCustomTypeInput = setupMyCustomTypeInput;
```
**Bước 3: Đăng ký trong reSetupAllInputs**
```javascript
// renderer/core/formHelpers.js
function reSetupAllInputs() {
  // ... existing code
  document.querySelectorAll('input[data-type="my_custom_type"]').forEach(input => {
    setupMyCustomTypeInput(input);
  });
}
```
**Bước 4: Thêm processor trong generate.js (nếu cần)**
```javascript
// logic/generate.js
const processors = {
  my_custom_type: (value) => {
    // Custom processing
    return processedValue;
  }
};
```
### Thêm Conversion Logic Cho Land Type
**Trong landTypeHandlers.js:**
```javascript
// renderer/handlers/other/landTypeHandlers.js
// Thêm conversion function
function convertMyFormatToBasic(value) {
  // Parse và convert
  return basicFormat;
}
// Export
window.LandTypeHandlers = {
  // ... existing
  convertMyFormatToBasic,
};
```
### Customize Session Merge Logic
**Trong sessionStorageManager.js:**
```javascript
// renderer/core/sessionStorageManager.js
function analyzeChanges(sourceData, currentData) {
  // Thêm field đặc biệt không ảnh hưởng merge
  const specialFields = ['HTSD', 'Loai_Dat_D', 'MySpecialField'];
  // Logic phân tích
  // ...
}
```
### Debug Tips
**1. Enable console logs:**
```javascript
// Thêm vào đầu file cần debug
const DEBUG = true;
function log(...args) {
  if (DEBUG) console.log('[ModuleName]', ...args);
}
```
**2. Kiểm tra session data:**
```javascript
// Trong DevTools Console
JSON.parse(sessionStorage.getItem('theword_session_data'))
```
**3. Kiểm tra field attributes:**
```javascript
// Trong DevTools Console
document.querySelector('[data-ph="Loai_Dat_D"]').getAttribute('data-synced-from')
```
**4. Test validation:**
```javascript
// Trong DevTools Console
window.validateForm()
```
### Performance Optimization
**1. DOM Caching:**
```javascript
// Sử dụng stateManager để cache DOM queries
const element = window.stateManager.getElement('myId');
```
**2. Event Delegation:**
```javascript
// Thay vì attach nhiều listeners
document.addEventListener('click', (e) => {
  if (e.target.matches('.my-button')) {
    // Handle click
  }
});
```
**3. Debounce Input:**
```javascript
function debounce(func, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}
input.addEventListener('input', debounce(handleInput, 300));
```
### Testing
**Manual Testing Checklist:**
- [✔] Form render đúng với tất cả field types
- [✔] Validation hoạt động cho tất cả trường
- [✔] Tái sử dụng data không mất thông tin
- [✔] Land type sync đúng giữa các format
- [✔] HTSD sync với session gốc
- [✔] Export file Word thành công
- [✔] Textbox được điền đúng
- [✔] Session được lưu và khôi phục đúng
**Common Issues:**
- **Form không render**: Kiểm tra config.json syntax
- **Validation fail**: Kiểm tra regex patterns
- **Sync không hoạt động**: Kiểm tra data-synced-from attribute
- **Export lỗi**: Kiểm tra placeholder format trong Word
---
## 🐛 Troubleshooting
### Hệ thống chỉ chấp nhận file .docx, không phải .doc
- **TheWord chỉ hỗ trợ định dạng .docx** (Office Open XML)
- **File .doc (Office 97-2003) KHÔNG được hỗ trợ**
- **Giải pháp**: Chuyển đổi .doc sang .docx:
  - Mở file .doc trong Microsoft Word
  - File → Save As → Chọn "Word Document (*.docx)"
  - Hoặc dùng LibreOffice Writer (miễn phí) để chuyển đổi
### Form không điền đúng
- Placeholder có thể bị tách ra nhiều text runs trong Word
- Giải pháp: Xóa và gõ lại placeholder không format
- Không dùng bold/italic trên placeholder
### Lỗi validation CCCD
- Phải chính xác 9 hoặc 12 số
- Giải pháp: Xóa tất cả ký tự không phải số
- Auto-formatting xảy ra khi nhập
### Session data không lưu
- Kiểm tra browser localStorage đã bật
- Xóa cache và khởi động lại app
- Kiểm tra dung lượng đĩa còn trống
### Thôn/xóm không điền khi tái sử dụng
- Đảm bảo xã đã được chọn trước
- Nhập thôn/xóm thủ công giờ đã được hỗ trợ đầy đủ
- Kiểm tra định dạng address string đúng (Thôn/Xóm, Xã, Tỉnh)
### HTSD không sync
- Kiểm tra base type có giống nhau không (INFO vs INFO2 → OK, INFO vs MEN → Không)
- Đảm bảo đã bật ít nhất 1 toggle (Loại 1 hoặc Loại 2)
- Kiểm tra printMode không phải "both" (không hợp lệ)
### Export rất chậm
- Template lớn (> 50MB) mất nhiều thời gian hơn
- Đóng các ứng dụng không dùng
- Dùng SSD để I/O file nhanh hơn
---
## 📝 Lịch Sử Phiên Bản
### v7.1 - Template Management & Placeholder Config Wizard (Current)

#### 1. BaseConfig.json - Cấu Hình Tập Trung 📋
**Vấn đề giải quyết:** Mỗi template folder có config.json riêng, khó quản lý và dễ trùng lặp

**Tính năng:**
- **Centralized configuration**: Tất cả groups, fieldSchemas, fieldMappings được định nghĩa trong `baseConfig.json`
- **Template-specific config**: Mỗi template chỉ cần khai báo `templates` array và `templateName`
- **Auto-merge system**: Hệ thống tự động merge baseConfig với template config
- **Reduced duplication**: Không cần copy-paste groups và fields cho mỗi template
- **Easier maintenance**: Thay đổi 1 lần trong baseConfig áp dụng cho tất cả templates

**Cấu trúc mới:**
```
renderer/config/baseConfig.json (Cấu hình chung)
├─ groups: Tất cả groups (BD, BUQ, BCN, LAND, PAGE...)
├─ fieldSchemas: Tất cả field definitions (PersonalInfo, LandInfo, PageInfo)
└─ fieldMappings: Mapping giữa groups và subgroups

templates/*/config.json (Cấu hình riêng)
├─ templates: Danh sách file .docx trong folder
└─ templateName: Tên hiển thị của template folder
```

**Lợi ích:**
- Giảm 80% code duplicate giữa các template configs
- Thêm field mới chỉ cần sửa 1 file baseConfig.json
- Template config ngắn gọn, dễ đọc
- Dễ maintain và scale khi có nhiều templates

#### 2. Template Manager Improvements 🗂️
**Vấn đề giải quyết:** Giao diện quản lý template cũ không trực quan, khó thêm/xóa file Word

**Cải tiến:**
- **Visual template cards**: Hiển thị template folders dạng card với icon 📁
- **File count display**: Hiển thị số lượng file Word trong mỗi folder
- **Add/Remove actions**: Nút + và 🗑️ rõ ràng cho từng template
- **Two-panel layout**: Panel trái (available) và panel phải (selected)
- **Search functionality**: Tìm kiếm template nhanh chóng
- **Template count badges**: Hiển thị số lượng templates đã chọn/có sẵn

**Giao diện mới:**
```
📂 Mẫu có sẵn (5)          ✅ Đã chọn (2)
┌─────────────────┐        ┌─────────────────┐
│ 📁 HĐ chuyển    │        │ 📁 Giấy Ủy Quyền│
│ nhượng          │        │ 2 files Word    │
│ 3 files Word    │        │      [🗑️]       │
│      [+]        │        └─────────────────┘
└─────────────────┘        ┌─────────────────┐
┌─────────────────┐        │ 📁 Thuế         │
│ 📁 Hôn nhân     │        │ 4 files Word    │
│ 2 files Word    │        │      [🗑️]       │
│      [+]        │        └─────────────────┘
└─────────────────┘
```

**Lợi ích:**
- UX tốt hơn, trực quan hơn
- Dễ quản lý nhiều templates
- Thao tác nhanh với 1 click
- Hiển thị thông tin rõ ràng

#### 3. Placeholder Config Wizard - Tự Động Cấu Hình 🔍
**Vấn đề giải quyết:** Khi thêm file Word mới có placeholder chưa có trong config, phải edit JSON thủ công

**Tính năng:**
- **Auto-detect new placeholders**: Tự động phát hiện placeholders mới khi upload file Word
- **Interactive wizard**: Modal giao diện đẹp để cấu hình từng placeholder
- **Full field configuration**:
  - Label (Tên hiển thị): VD "Họ và tên", "CCCD"
  - Type (Kiểu dữ liệu): text, number, date, select, address-select, currency, compass, land_type...
  - Schema (Nhóm): PersonalInfo, LandInfo, PageInfo
  - Required (Bắt buộc): Checkbox
  - Placeholder (Text gợi ý): Tùy chọn
  - Order (Thứ tự hiển thị): 1-999
  - Dấu chấm khi trống: Checkbox (mutual exclusive với Required)
- **Validation**: Không cho lưu nếu thiếu thông tin bắt buộc
- **Auto-update config**: Tự động thêm vào config.json sau khi lưu
- **Error messages**: Thông báo lỗi rõ ràng bằng tiếng Việt

**Quy trình:**
```
1. Upload file Word mới
   ↓
2. Hệ thống quét placeholders
   ↓
3. Phát hiện placeholder mới → Hiện Wizard
   ↓
4. Cấu hình từng placeholder:
   - Label: "Họ và tên"
   - Type: text
   - Schema: PersonalInfo
   - Required: ✓
   - Order: 2
   ↓
5. Click "Lưu" → Auto-update config.json
   ↓
6. Tiếp tục với template wizard
```

**Lợi ích:**
- Không cần edit JSON thủ công
- Giảm lỗi cấu hình
- Tiết kiệm thời gian
- Giao diện trực quan, dễ sử dụng
- Validation đảm bảo config đúng

#### 4. File Manager Enhancements 📄
**Vấn đề giải quyết:** Khó quản lý file Word trong template, không xem được placeholders

**Cải tiến:**
- **File list view**: Hiển thị tất cả file Word trong template folder
- **View placeholders**: Xem danh sách placeholders trong mỗi file
- **Delete files**: Xóa file Word không cần thiết
- **Upload new files**: Thêm file Word mới vào template
- **Placeholder preview**: Xem trước placeholders trước khi cấu hình
- **File metadata**: Hiển thị tên file, số placeholders

**Giao diện:**
```
📄 Quản lý File Word - HĐ chuyển nhượng
┌────────────────────────────────────┐
│ HĐ chuyển nhượng.docx              │
│ 25 placeholders                    │
│ [👁️ Xem] [🗑️ Xóa]                 │
├────────────────────────────────────┤
│ HĐ chuyển nhượng(HGĐ).docx        │
│ 30 placeholders                    │
│ [👁️ Xem] [🗑️ Xóa]                 │
└────────────────────────────────────┘
[+ Thêm file Word mới]
```

**Lợi ích:**
- Quản lý file Word dễ dàng
- Xem placeholders trước khi cấu hình
- Xóa file không cần thiết
- Thêm file mới nhanh chóng

#### 5. Code Architecture Improvements 🏗️
**Cải tiến kỹ thuật:**
- **configLoader.js**: Module mới để load và merge baseConfig với template config
- **Enhanced templateManager.js**: Refactor để hỗ trợ visual cards và actions
- **placeholderConfigWizard.js**: Modal wizard hoàn chỉnh với validation
- **Modular design**: Tách rõ concerns giữa config loading, template management, và placeholder configuration
- **Better error handling**: Xử lý edge cases khi config thiếu hoặc sai format

**Lợi ích:**
- Code dễ maintain
- Dễ extend thêm tính năng
- Performance tốt hơn
- Ít bugs hơn

### v7.0 - Template Auto-Show Logic & Config Wizard Improvements

#### 1. Template Auto-Show Logic cho MEN Subgroups 🎯
**Vấn đề giải quyết:** Khi template có nhiều MEN subgroups (MEN1-MEN20), hệ thống không biết nên hiển thị MEN nào đầu tiên

**Tính năng:**
- **Template-aware placeholder mapping**: Tự động phân tích placeholders trong template để xác định MEN nào thuộc group nào
- **Auto-show smallest MEN**: Tự động hiển thị MEN có số nhỏ nhất từ danh sách placeholders của template
- **Smart group detection**: Phân biệt chính xác BCN và BNCN dựa trên template placeholders thay vì config
- **Intelligent rendering**: Chỉ render các subgroups thực sự có trong template

**Ví dụ hoạt động:**
```
Template "HĐ chuyển nhượng.docx":
- BCN có placeholders: MEN2, MEN1 → Auto hiện MEN1 (nhỏ nhất)
- BNCN có placeholders: MEN11, MEN12 → Auto hiện MEN11 (nhỏ nhất)
- LAND có placeholders: INFO → Auto hiện INFO
```

**Lợi ích:**
- Giao diện sạch sẽ, chỉ hiện những gì cần thiết
- Tự động chọn MEN phù hợp với template
- Giảm confusion khi có nhiều MEN options
- Logic thông minh dựa trên nội dung template thực tế

#### 2. Config Wizard UI Improvements 🎨
**Vấn đề giải quyết:** Giao diện config wizard phức tạp, khó sử dụng với dropdown + button

**Cải tiến:**
- **Direct button interface**: Thay thế dropdown + add button bằng các button trực tiếp cho từng subgroup
- **Compact button grid**: Layout gọn gàng với buttons được sắp xếp theo grid
- **Smart availability**: Tự động ẩn subgroups đã được sử dụng trong groups khác
- **Cleaner UI**: Loại bỏ message "Tất cả subgroups đã được thêm"
- **One-click selection**: Click trực tiếp vào MEN1, MEN2, INFO... để thêm ngay

**Trước và sau:**
```
Trước: [Dropdown MEN1-20] [+ Thêm] → Phức tạp, 2 bước
Sau:  [MEN1] [MEN2] [MEN3] ... → Đơn giản, 1 click
```

**Lợi ích:**
- UX tốt hơn, thao tác nhanh hơn
- Giao diện trực quan, dễ hiểu
- Giảm số bước thao tác từ 2 xuống 1
- Tự động prevent conflicts giữa groups

#### 3. Icon Management & Cleanup 🧹
**Vấn đề giải quyết:** Có các icons không cần thiết gây rối giao diện

**Thay đổi:**
- **Removed edit icon (✏️)**: Loại bỏ nút edit khỏi config wizard subgroup items
- **Removed visibility icon (👁️/🙈)**: Loại bỏ nút show/hide khỏi config wizard
- **Preserved OCR functionality**: Giữ nguyên nút OCR (📷) trong main form
- **Kept delete icon (🗑️)**: Vẫn giữ nút delete cho subgroup management

**Lợi ích:**
- Giao diện sạch sẽ hơn
- Tập trung vào chức năng chính
- Giảm confusion với quá nhiều buttons
- OCR vẫn hoạt động bình thường

#### 4. Template Configuration Fixes 🔧
**Vấn đề giải quyết:** Template "Giấy Ủy Quyền" báo lỗi "chưa nhận được dữ liệu"

**Sửa lỗi:**
- **Removed localStorage source**: Loại bỏ `"source": "localStorage"` khỏi BNUQ group
- **Updated suffix mapping**: Chỉ sử dụng MEN11 với suffix "11" để match template placeholders
- **Fixed data flow**: Cho phép nhập form thay vì tìm trong localStorage

**Kết quả:**
- Template "Giấy Ủy Quyền" hoạt động bình thường
- Không còn lỗi "chưa nhận được dữ liệu"
- Form có thể nhập dữ liệu mới

#### 5. Person Naming Convention Update 👥
**Vấn đề giải quyết:** Tên người dùng "Người 1, Người 2" quá dài

**Thay đổi:**
- **New naming format**: Đổi từ "Người X" sang "NV X" (Nhân viên X)
- **Auto migration**: Tự động convert tên cũ sang format mới khi load data
- **Backward compatibility**: Vẫn đọc được data cũ và tự động update
- **Consistent display**: Tất cả UI đều hiển thị format "NV X"

**Ví dụ:**
```
Trước: "Người 1", "Người 2", "Người 3"
Sau:   "NV 1", "NV 2", "NV 3"
```

**Lợi ích:**
- Tên ngắn gọn hơn, tiết kiệm không gian UI
- Dễ đọc và nhận diện
- Migration tự động, không mất dữ liệu
- Format chuyên nghiệp hơn

#### 6. Code Quality & Architecture 🏗️
**Cải tiến kỹ thuật:**
- **Enhanced genericFormHandler.js**: Thêm `buildTemplateAwarePlaceholderMapping` function
- **Improved template analysis**: Logic phân tích template placeholders chính xác hơn
- **Better error handling**: Xử lý edge cases khi template không có placeholders
- **Cleaner config wizard code**: Refactor UI generation logic
- **Migration system**: Hệ thống migration tự động cho person names

**Lợi ích:**
- Code dễ maintain và extend
- Performance tốt hơn
- Ít bugs hơn
- Dễ debug và troubleshoot

### v6.5 - OCR Scanner & UI Upgrades
- **OCR Scanner System**: Quét CCCD tự động với Tesseract.js + Vietnamese trained data
  - 100% offline với vie.traineddata
  - Dual-side scanning (mặt trước + mặt sau)
  - Vietnamese LSTM engine với whitelist ký tự tiếng Việt
  - Optimized preprocessing: rotate, scale, grayscale, normalize, sharpen
  - Smart parsing với auto-correction cho ngày tháng
  - Auto-fill form fields
  - Universal support cho tất cả PersonalInfo subgroups
  - Độ chính xác cao hơn 10-15% so với engine mặc định
- **Upgraded UI Components**:
  - OCR Scan Button: SVG icon, gradient tím, shimmer effect
  - Export Word Button: SVG icon, gradient xanh, disabled state
  - Land Type Dropdown: Giảm 20% kích thước, custom scrollbar
  - Address Dropdown: Class riêng, slideUp animation
  - Reuse Dropdown: Design đơn giản, chỉ giữ emoji ✨
  - Data Suggestion Modal: Fixed layout với badges ở 2 góc đối diện
- **UX Improvements**:
  - Prevent text selection cho UI elements (user-select: none)
  - Consistent styling cho tất cả buttons và dropdowns
  - Better visual hierarchy
  - Smooth animations
- **Bug Fixes**:
  - Fixed CSS conflicts giữa modal và dropdown suggestions
  - Fixed OCR icon không hiện ở một số templates
  - Fixed address fields bị disabled sau OCR fill
### v6.4 - Area Input System & UI/UX Enhancements
- **Area Input System**: Trường diện tích đất trồng (SV) với smart suggestions
  - Tự động lấy diện tích từ Loai_Dat_F/D fields
  - Dropdown gợi ý với keyboard navigation
  - Hỗ trợ multi-field (SV, SV2, SV3...)
  - Template-aware với session fallback
  - No auto-fill on init
- **Enhanced UI/UX**:
  - Viền input fields dày hơn (1.5px) và đậm hơn
  - Tiêu đề form groups đậm hơn (font-weight 700)
  - Xóa gạch ngang dưới tiêu đề
  - Tắt spell checker (không gạch đỏ)
  - Dropdown text nhỏ gọn hơn (13px)
- **Comprehensive Dark Mode**:
  - Date picker (Flatpickr) dark mode
  - Area input dropdown dark mode
  - Better contrast và borders
### v6.3 - Management System, Profile Support, Dark Mode & Keyboard Shortcuts
- **Dark Mode**: Chế độ giao diện tối với auto-save preference và smooth transition
- **Keyboard Shortcuts**: 5 phím tắt chính (Ctrl+P, Ctrl+S, Ctrl+R, Ctrl+N, Ctrl+F)
- **Bolder Fonts**: Tăng độ đậm chữ cho cả light và dark mode để dễ đọc hơn
- **Management Page**: Giao diện tập trung cho tất cả chức năng quản lý (File, Profile, User, Storage)
- **Profile System**: Hỗ trợ nhiều bộ hồ sơ độc lập với storage riêng
- **File-based Storage**: Session storage được lưu vào file thay vì browser storage
- **Profile Indicator**: Hiển thị profile đang active ở header
- **Auto Profile Selection**: Tự động chọn profile gần nhất khi khởi động
- **Improved UX**: Tách biệt rõ ràng giữa làm việc và quản lý
- **Storage Management**: Import/Export session data dễ dàng
### v6.2 - Generate.js Enhancement & Dynamic Field Types
- **Textbox output support**: Hệ thống có thể xuất dữ liệu vào ô textbox trong Word
- **Dynamic field types**: Loại bỏ hardcode, field types được xác định động từ config
- **Unified land type communication**: Logic giao tiếp giữa các loại đất (basic, F, D) thống nhất và rõ ràng hơn
- **Improved generate.js**: Code generation logic được tối ưu và dễ maintain
- **Better type handling**: Xử lý các loại field linh hoạt hơn, không phụ thuộc vào hardcode
- **Enhanced data mapping**: Mapping giữa placeholder và data chính xác hơn
### v6.1 - Code Optimization & Session Logic Enhancement
- **Major refactoring**: formHelpers.js giảm từ 1763 dòng xuống ~900 dòng (49%)
- **Helper functions**: Tạo các helper chung để tái sử dụng code
- **Unified merge logic**: 
  - Dùng dữ liệu từ profile hiện tại và profile khác được xử lý giống nhau
  - Chỉ thay đổi loại đất/HTSD → Merge vào profile gốc, không tạo session mới
  - Thay đổi field khác → Tạo session mới với versioned key
  - Template-aware comparison: Chỉ so sánh field có trong template hiện tại
- **Better code maintainability**: Code ngắn gọn, dễ đọc, dễ maintain
- **Performance**: Giảm memory footprint và tăng tốc độ xử lý
### v6.0 - HTSD System & Smart Session Sync
- **Hệ thống HTSD** với dual-mode input (Loại 1 + Loại 2)
- **Smart HTSD sync** với base type matching
- **Tự động khôi phục session** khi khởi động lại
- **Nhập thôn/xóm thủ công** khi không có trong database
- **Improved validation** với HTSD printMode check
- **Base type comparison** cho cross-suffix sync (INFO, INFO2, INFO3...)
- **Special field handling**: HTSD và Loai_Dat_D không ảnh hưởng merge logic
### v5.6 - Flexible Village Input System
- **Manual village input** khi không có trong database
- **Smart dropdown behavior**: Hiện gợi ý khi có, cho phép gõ khi không
- **Improved data reuse**: Village values được bảo toàn đúng khi reuse
- **Better UX**: Cập nhật placeholder "Chọn hoặc nhập thôn/xóm..."
- **No data loss**: Manual entries được lưu và khôi phục đúng
### v5.5 - Smart Land Type Storage & Auto-Conversion
- Đơn giản hóa logic loại đất với auto 3-format generation
- Smart conversion dựa trên template type
- Không mất dữ liệu khi reuse
- Cải thiện session merge strategy
### v5.4 - Enhanced Reuse Dropdown & Land Type Conversion
- Fixed dropdown event listener management
- Smart land type conversion giữa các formats
- Improved UI với styling và animations tốt hơn
- Better responsiveness khi chuyển tab
### v5.3 - Smart Validation System
- Visual error highlighting với animations
- Auto tab switching đến vị trí lỗi
- Regex constants centralization
- DOM element caching (70% cải thiện hiệu năng)
- Address field special handling
### v5.2 - Notification System Overhaul
- Professional toast notifications
- Confirm dialogs với overlay
- HTML-safe notification system
- Auto-dismiss với manual close option
### v5.1 - File Manager & Config Wizard
- Auto placeholder detection và classification
- Smart config generation
- File manager với add/delete/view
- Session storage với smart merge logic
### v5.0 - Person Management System
- LocalStorage cho quản lý người
- CRUD operations với validation
- Auto-generate IDs và names
- Label management bằng tiếng Việt
### v4.0+ - Previous versions
- Session storage và data reuse
- Land type detail system (D/F/Basic formats)
- Dynamic subgroup management
---
## 🤝 Contributing
1. Fork repository
2. Tạo feature branch (`git checkout -b feature/YourFeature`)
3. Commit changes (`git commit -m 'Add YourFeature'`)
4. Push to branch (`git push origin feature/YourFeature`)
5. git restore . (quay ngược lại dữ liệu mới nhất trên Github)
6. Mở Pull Request
---
## 📄 License
ISC License - Xem file LICENSE để biết chi tiết
---
## 👨‍💻 Tác Giả
**LuuTung0102**
- GitHub: [@LuuTung0102](https://github.com/LuuTung0102)
---

**Made with ❤️ by LuuTung0102**