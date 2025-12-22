# Test Suggestion Data Mapping - Final Version

## Mô tả logic

### 1. Dữ liệu thông thường (không có suggestion)
- So sánh với dữ liệu trong hệ thống
- Nếu khác hoặc chưa có → **Tạo session mới**

### 2. Dữ liệu từ suggestion
- **NO_CHANGE**: Tạo reference đến session gốc
- **ONLY_ADDITIONS**: Cập nhật dữ liệu mới vào session gốc + Tạo reference
- **HAS_MODIFICATIONS**:
  - Nếu chỉ thay đổi land types/HTSD: Cập nhật vào session gốc (không tạo reference)
  - Nếu có thay đổi khác: **Tạo session mới** với data thật

## Cấu trúc dữ liệu

### Reference (không thay đổi hoặc chỉ thêm dữ liệu)
```json
{
  "MEN_20241222_130000": {
    "fromProfile": "2",
    "sourceGroup": "MEN_20241222_120000"
  }
}
```

### Data thật (có thay đổi lớn)
```json
{
  "MEN_20241222_130000": {
    "Name": "Trần Văn B",
    "Gender": "Ông",
    "Date": "01/01/1990",
    "CCCD": "001234567890"
  }
}
```

## Các trường hợp test

### 1. Tạo mới - Không có suggestion
**Bước:**
1. Đang làm việc với Profile 1
2. Nhập dữ liệu mới "Nguyễn Văn A"
3. Không có suggestion (dữ liệu chưa tồn tại)
4. Lưu

**Kết quả:**
```json
{
  "MEN_20241222_100000": {
    "Name": "Nguyễn Văn A",
    "Gender": "Ông",
    "Date": "01/01/1990",
    "CCCD": "001234567890"
  }
}
```
- Tạo session mới với timestamp mới

### 2. Chọn suggestion - Không thay đổi (NO_CHANGE)
**Bước:**
1. Profile 1 đang làm việc
2. Profile 2 có "Nguyễn Văn A" với groupKey "MEN_20241222_120000"
3. Nhập "Nguyễn Văn A", chọn suggestion từ Profile 2
4. Không chỉnh sửa gì
5. Lưu

**Kết quả:**

Profile 1 - Tạo reference:
```json
{
  "MEN_20241222_130000": {
    "fromProfile": "2",
    "sourceGroup": "MEN_20241222_120000"
  }
}
```

Profile 2 - Không thay đổi:
```json
{
  "MEN_20241222_120000": {
    "Name": "Nguyễn Văn A",
    "Gender": "Ông",
    "Date": "01/01/1990",
    "CCCD": "001234567890"
  }
}
```

### 3. Chọn suggestion - Chỉ thêm dữ liệu (ONLY_ADDITIONS)
**Bước:**
1. Profile 1 đang làm việc
2. Profile 2 có "Nguyễn Văn A" với groupKey "MEN_20241222_120000"
3. Chọn suggestion từ Profile 2
4. Thêm số điện thoại "0123456789"
5. Lưu

**Kết quả:**

Profile 1 - Tạo reference:
```json
{
  "MEN_20241222_130000": {
    "fromProfile": "2",
    "sourceGroup": "MEN_20241222_120000"
  }
}
```

Profile 2 - Session gốc được cập nhật:
```json
{
  "MEN_20241222_120000": {
    "Name": "Nguyễn Văn A",
    "Gender": "Ông",
    "Date": "01/01/1990",
    "CCCD": "001234567890",
    "SDT": "0123456789"  // ← Dữ liệu mới được thêm vào session gốc
  }
}
```

### 4. Chọn suggestion - Chỉ thay đổi land types/HTSD
**Bước:**
1. Profile 1 đang làm việc
2. Profile 2 có thông tin thửa đất với groupKey "INFO_20241222_120000"
3. Chọn suggestion từ Profile 2
4. Chỉ thay đổi loại đất (Loai_Dat_D)
5. Lưu

**Kết quả:**

Profile 1: Không có session mới (không tạo reference)

Profile 2 - Session gốc được cập nhật:
```json
{
  "INFO_20241222_120000": {
    "QSH": "Quyền sở hữu",
    "TDS": "123",
    "Loai_Dat": "ONT",
    "Loai_Dat_F": "ONT 100",
    "Loai_Dat_D": "ONT|Địa chỉ mới|100"  // ← Cập nhật
  }
}
```
- Land types được sync tự động

### 5. Chọn suggestion - Có thay đổi lớn (HAS_MODIFICATIONS)
**Bước:**
1. Profile 1 đang làm việc
2. Profile 2 có "Nguyễn Văn A" với groupKey "MEN_20241222_120000"
3. Chọn suggestion từ Profile 2
4. Thay đổi tên thành "Trần Văn B"
5. Lưu

**Kết quả:**

Profile 1 - Tạo session mới với data thật:
```json
{
  "MEN_20241222_130000": {
    "Name": "Trần Văn B",
    "Gender": "Ông",
    "Date": "01/01/1990",
    "CCCD": "001234567890"
  }
}
```

Profile 2 - Không thay đổi:
```json
{
  "MEN_20241222_120000": {
    "Name": "Nguyễn Văn A",
    "Gender": "Ông",
    "Date": "01/01/1990",
    "CCCD": "001234567890"
  }
}
```

### 6. Tái sử dụng dữ liệu (dropdown) - Không thay đổi
**Bước:**
1. Profile 1 có "Nguyễn Văn A" với groupKey "MEN_20241222_100000"
2. Tạo hợp đồng mới, chọn "Tái sử dụng dữ liệu" từ dropdown
3. Chọn "Nguyễn Văn A"
4. Không chỉnh sửa gì
5. Lưu

**Kết quả:**
- **KHÔNG tạo session mới**
- **KHÔNG tạo reference**
- Dữ liệu vẫn chỉ có ở "MEN_20241222_100000"

**Lý do**: Tái sử dụng từ cùng profile không cần reference vì có thể dùng trực tiếp session gốc

### 7. Tái sử dụng dữ liệu (dropdown) - Có thay đổi
**Bước:**
1. Profile 1 có "Nguyễn Văn A" với groupKey "MEN_20241222_100000"
2. Tạo hợp đồng mới, chọn "Tái sử dụng dữ liệu"
3. Chọn "Nguyễn Văn A"
4. Thay đổi tên thành "Nguyễn Văn B"
5. Lưu

**Kết quả:**
```json
{
  "MEN_20241222_110000": {
    "Name": "Nguyễn Văn B",
    "Gender": "Ông",
    "Date": "01/01/1990",
    "CCCD": "001234567890"
  }
}
```
- Tạo session mới với dữ liệu đã thay đổi
- Session gốc không bị ảnh hưởng

### 8. Đọc dữ liệu reference
**Khi gọi `getMenGroupData("1", "MEN_20241222_130000")`:**
- Hệ thống kiểm tra có `fromProfile` và `sourceGroup` không
- Nếu có, tự động lấy dữ liệu từ profile nguồn
- Trả về dữ liệu đầy đủ từ session gốc

## Phân biệt Suggestion vs Tái sử dụng

### Suggestion (từ profile khác):
- Nguồn: Profile khác (ví dụ: Profile 2)
- Khi không thay đổi: **Tạo reference**
- Khi thêm dữ liệu: Cập nhật session gốc + **Tạo reference**
- Lý do: Cần track dữ liệu từ profile khác

### Tái sử dụng (từ dropdown, cùng profile):
- Nguồn: Cùng profile hiện tại
- Khi không thay đổi: **KHÔNG tạo gì** (dùng trực tiếp session gốc)
- Khi thêm dữ liệu: Cập nhật session gốc, **KHÔNG tạo reference**
- Lý do: Không cần reference vì đã ở cùng profile

## Code changes

### sessionStorageManager.js

#### Xử lý dữ liệu từ suggestion:
1. **NO_CHANGE**: 
   - Tạo session mới với reference (`fromProfile`, `sourceGroup`)
   - Không duplicate dữ liệu

2. **ONLY_ADDITIONS**: 
   - Cập nhật dữ liệu mới vào session gốc
   - Tạo session mới với reference

3. **HAS_MODIFICATIONS**:
   - Nếu chỉ thay đổi land types/HTSD:
     - Cập nhật vào session gốc
     - Sync land types
     - Không tạo session mới
   - Nếu có thay đổi khác:
     - Tạo session mới với data thật

#### Resolve reference:
- `getMenGroupData()`: Tự động resolve reference
  - Kiểm tra `fromProfile` và `sourceGroup`
  - Lấy dữ liệu từ profile nguồn
  - Trả về dữ liệu đầy đủ

- `getAvailableMenGroups()`: Resolve reference để hiển thị
  - Lấy tên từ dữ liệu nguồn
  - Thêm icon 🔗 cho reference

## Lợi ích

1. **Tiết kiệm dung lượng**: Reference chỉ lưu 2 field thay vì toàn bộ dữ liệu
2. **Dữ liệu nhất quán**: Cập nhật vào session gốc giúp tất cả reference đều được cập nhật
3. **Dễ quản lý**: Biết được hợp đồng nào dùng dữ liệu từ đâu
4. **Tự động cập nhật**: Khi thêm thông tin vào session gốc, tất cả reference đều có dữ liệu mới

## Ví dụ thực tế

### Scenario: Tạo 3 hợp đồng cho cùng 1 người

**Hợp đồng 1** (Profile 1):
```json
{
  "MEN_20241222_100000": {
    "Name": "Nguyễn Văn A",
    "Gender": "Ông",
    "Date": "01/01/1990",
    "CCCD": "001234567890"
  }
}
```

**Hợp đồng 2** - Chọn suggestion, không đổi:
```json
{
  "MEN_20241222_110000": {
    "fromProfile": "1",
    "sourceGroup": "MEN_20241222_100000"
  }
}
```
→ Tiết kiệm ~200 bytes

**Hợp đồng 3** - Chọn suggestion, thêm SĐT:
```json
// Reference
{
  "MEN_20241222_120000": {
    "fromProfile": "1",
    "sourceGroup": "MEN_20241222_100000"
  }
}

// Session gốc được cập nhật
{
  "MEN_20241222_100000": {
    "Name": "Nguyễn Văn A",
    "Gender": "Ông",
    "Date": "01/01/1990",
    "CCCD": "001234567890",
    "SDT": "0123456789"  // ← Thêm vào gốc
  }
}
```
→ Tiết kiệm ~180 bytes
→ **Bonus**: Hợp đồng 2 cũng tự động có SĐT!

**Tổng tiết kiệm**: ~380 bytes cho 3 hợp đồng
**Với 100 hợp đồng**: ~38KB tiết kiệm

## Lưu ý

1. **Xóa session gốc**: Cần kiểm tra xem có reference nào đang dùng không
2. **Export Word**: Cần resolve reference trước khi export
3. **Backup**: Reference vẫn hoạt động sau khi restore
4. **Cross-profile**: Reference có thể trỏ đến profile khác
