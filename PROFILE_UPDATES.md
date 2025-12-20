# Cập nhật Hệ thống Bộ Hồ Sơ

## Các tính năng mới

### 1. Tự chọn số bộ hồ sơ
- Khi tạo bộ hồ sơ mới, bạn có thể:
  - **Nhập số tùy chỉnh**: VD: 100, 2024, 999...
  - **Để trống**: Hệ thống tự động tạo số tiếp theo (1, 2, 3...)
- Hệ thống sẽ **kiểm tra trùng** và thông báo nếu số đã tồn tại

### 2. Hiển thị 10 bộ gần nhất
- Mặc định chỉ hiển thị **10 bộ hồ sơ được sử dụng gần nhất**
- Sắp xếp theo thời gian sử dụng (mới nhất lên đầu)
- Hiển thị thời gian sử dụng cuối:
  - "Vừa xong" (< 1 phút)
  - "X phút trước" (< 1 giờ)
  - "X giờ trước" (< 24 giờ)
  - "X ngày trước" (< 7 ngày)
  - Ngày cụ thể (> 7 ngày)

### 3. Tìm kiếm bộ hồ sơ
- Ô tìm kiếm ở đầu danh sách
- Tìm theo:
  - Số bộ hồ sơ
  - Tên bộ hồ sơ
- Kết quả tìm kiếm hiển thị ngay lập tức

### 4. Nút hiển thị tất cả
- **"📋 Hiển thị tất cả"**: Xem toàn bộ bộ hồ sơ
- **"📋 Hiển thị 10 gần nhất"**: Quay lại chế độ mặc định
- Nút tự động chuyển đổi giữa 2 chế độ

### 5. Bắt buộc chọn bộ hồ sơ trước khi làm việc ⚠️
- **Không thể click vào folder** nếu chưa chọn bộ hồ sơ
- **Không thể click vào file** nếu chưa chọn bộ hồ sơ
- Hệ thống sẽ:
  - Hiển thị thông báo: "⚠️ Vui lòng chọn bộ hồ sơ trước khi làm việc"
  - **Tự động mở trang quản lý profile** sau 0.5 giây
  - User phải chọn hoặc tạo bộ hồ sơ mới

## Cách sử dụng

### Tạo bộ hồ sơ mới
1. Click **"⚙️ Quản lý"** → **"💾 Quản lý Hồ sơ"**
2. Click **"➕ Tạo hồ sơ mới"**
3. Nhập số mong muốn (hoặc để trống)
4. Hệ thống sẽ:
   - Kiểm tra trùng
   - Tạo bộ hồ sơ mới
   - Tự động chọn bộ mới
   - **Clear form hiện tại** (bắt đầu với form trống)

### Chọn bộ hồ sơ khác
1. Mở **"💾 Quản lý Hồ sơ"**
2. Click **"✓ Chọn"** trên bộ hồ sơ muốn dùng
3. Hệ thống sẽ:
   - Chuyển sang bộ hồ sơ đó
   - **Refresh Person Manager** (nếu đang mở)
   - **Reload form hiện tại** để cập nhật dropdown "Tái sử dụng"
   - **Hiển thị dữ liệu** từ bộ hồ sơ mới trong dropdown
   - Cập nhật indicator

### Tìm kiếm bộ hồ sơ
1. Mở **"💾 Quản lý Hồ sơ"**
2. Gõ số hoặc tên vào ô **"🔍 Tìm kiếm bộ hồ sơ..."**
3. Danh sách tự động lọc

### Xem tất cả bộ hồ sơ
1. Mở **"💾 Quản lý Hồ sơ"**
2. Click **"📋 Hiển thị tất cả"**
3. Xem toàn bộ danh sách
4. Click **"📋 Hiển thị 10 gần nhất"** để quay lại

## Thông báo

### Thành công
- ✅ "Đã tạo Bộ hồ sơ X và tự động chọn làm hồ sơ hiện tại"
- ✅ "Đã chọn Bộ hồ sơ X"
- ✅ "Đã xóa Bộ hồ sơ X"

### Cảnh báo
- ⚠️ "Vui lòng chọn bộ hồ sơ trước khi làm việc" (khi click folder/file mà chưa chọn bộ hồ sơ)

### Lỗi
- ❌ "Bộ hồ sơ số X đã tồn tại" (khi tạo trùng)
- ❌ "Số bộ hồ sơ phải là số nguyên dương" (khi nhập sai định dạng)
- ❌ "Không thể chọn/xóa hồ sơ này"

## Tính năng tự động refresh hệ thống

### Khi chọn bộ hồ sơ
Hệ thống tự động refresh:
1. **Person Manager** - Reload danh sách PERSON từ bộ hồ sơ mới
2. **Form hiện tại** - Reload form để cập nhật dropdown "Tái sử dụng"
3. **Dropdown tái sử dụng** - Hiển thị dữ liệu từ bộ hồ sơ mới
4. **Dispatch event** - Các component khác có thể lắng nghe event `profile-changed`

### Khi tạo bộ hồ sơ mới
- Hệ thống refresh tương tự
- Form được reload với dropdown trống (vì bộ mới chưa có dữ liệu)

### Event System
Các component có thể lắng nghe sự kiện:
```javascript
window.addEventListener('profile-changed', (e) => {
  const profileId = e.detail.profileId;
  // Xử lý khi profile thay đổi
});
```

## Ví dụ sử dụng

### Trường hợp 1: Đánh số theo tháng
```
Bộ 202401: Hồ sơ tháng 1/2024
Bộ 202402: Hồ sơ tháng 2/2024
Bộ 202403: Hồ sơ tháng 3/2024
```

### Trường hợp 2: Đánh số theo khách hàng
```
Bộ 1001: Khách hàng A
Bộ 1002: Khách hàng B
Bộ 2001: Khách hàng C (loại khác)
```

### Trường hợp 3: Đánh số tự động
```
Bộ 1: Hồ sơ đầu tiên
Bộ 2: Hồ sơ thứ hai
Bộ 3: Hồ sơ thứ ba
```

## Kỹ thuật

### Metadata
Hệ thống lưu metadata cho mỗi bộ hồ sơ:
```javascript
{
  "1": { lastUsed: 1703001234567 },
  "2": { lastUsed: 1703005678901 },
  "100": { lastUsed: 1703009876543 }
}
```

### API mới
```javascript
// Kiểm tra bộ hồ sơ tồn tại
window.profileManager.profileExists("100") // true/false

// Lấy metadata
window.profileManager.getProfileMetadata()
// Returns: { "1": { lastUsed: ... }, ... }

// Tạo với số tùy chỉnh
window.profileManager.createProfile("100")
// Throws error nếu trùng
```

## Files đã thay đổi

1. **renderer/core/profileManager.js**
   - Thêm `PROFILE_METADATA_KEY`
   - Thêm `getProfileMetadata()`
   - Thêm `updateProfileMetadata()`
   - Thêm `profileExists()`
   - Cập nhật `createProfile()` để nhận customId
   - Cập nhật `selectProfile()` để lưu lastUsed
   - Cập nhật `deleteProfile()` để xóa metadata

2. **renderer/handlers/profileManagerUI.js**
   - Thêm `showAll` và `searchQuery` state
   - Thêm search box và toggle button trong UI
   - Thêm `handleToggleShowAll()`
   - Thêm `handleSearch()`
   - Thêm `formatLastUsed()`
   - Thêm `showCreateProfileModal()` - Modal tùy chỉnh thay prompt()
   - Thêm `refreshSystemAfterProfileChange()` - **Refresh toàn bộ hệ thống**
     - Reload Person Manager
     - Reload form hiện tại
     - Cập nhật dropdown "Tái sử dụng"
     - Dispatch event `profile-changed`
   - Cập nhật `handleCreateProfile()` để:
     - Hiển thị modal nhập số
     - Refresh hệ thống khi tạo mới
   - Cập nhật `handleSelectProfile()` để:
     - **Refresh hệ thống** khi chọn profile
   - Cập nhật `renderProfileList()` để:
     - Lọc theo search
     - Sắp xếp theo lastUsed
     - Giới hạn 10 bộ
     - Hiển thị thời gian sử dụng

3. **style.css**
   - Thêm `.profile-search-box` và input styles
   - Thêm `.profile-list-footer`
   - Thêm `.profile-hidden-count`
   - Thêm `.create-profile-modal-*` - Styles cho modal tạo profile
   - Thêm animations: `fadeIn`, `slideUp`
   - Cập nhật `.profile-manager-header` layout

4. **renderer/mainApp.js** ⚠️ MỚI
   - Cập nhật `selectFolder()` để:
     - **Kiểm tra bộ hồ sơ đã chọn chưa**
     - Hiển thị cảnh báo nếu chưa chọn
     - Tự động mở trang quản lý profile
   - Cập nhật `selectFile()` để:
     - **Kiểm tra bộ hồ sơ đã chọn chưa**
     - Hiển thị cảnh báo nếu chưa chọn
     - Tự động mở trang quản lý profile

## Lưu ý

- **Dữ liệu độc lập** - Mỗi bộ có dữ liệu riêng, không ảnh hưởng lẫn nhau
- **Không thể xóa bộ đang chọn** - Phải chọn bộ khác trước khi xóa
- **Tự động lưu** - Dữ liệu được lưu vào bộ đang chọn khi xuất Word
- **Số tự động tăng** - Bộ mới luôn có số lớn hơn bộ cuối cùng
- **Chọn trong session** - Profile được chọn chỉ lưu trong session hiện tại, không persist
- **Thêm/Sửa/Xóa** - Chỉ áp dụng cho bộ đang chọn
- **⚠️ Bắt buộc chọn bộ hồ sơ** - Phải chọn bộ hồ sơ trước khi click folder/file
- **Tự động mở profile management** - Nếu chưa chọn bộ hồ sơ, hệ thống tự động mở trang quản lý
- Metadata được lưu trong session storage
- Thời gian sử dụng được cập nhật mỗi khi chọn bộ hồ sơ
- Tìm kiếm không phân biệt hoa thường
- Số bộ hồ sơ phải là số nguyên dương

