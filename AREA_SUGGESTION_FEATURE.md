# Tính năng Gợi ý Diện tích Tự động

## Tổng quan

Tính năng này giúp tự động mapping và gợi ý diện tích giữa các trường dữ liệu liên quan, giảm thiểu việc nhập liệu thủ công và tăng tính chính xác.

## Các tính năng chính

### 1. Mapping tự động giữa các trường

#### Mapping 1: DTich_dat_c ↔ MDSD_dat_C_S, MDSD_dat_C_D
- **DTich_dat_c**: Diện tích theo GCN (Giấy chứng nhận)
- **MDSD_dat_C_S**: Mục đích sử dụng đất theo GCN (có diện tích)
- **MDSD_dat_C_D**: Mục đích sử dụng đất theo GCN chi tiết (có vị trí và diện tích)

#### Mapping 2: S ↔ MDSD_dat_S, MDSD_dat_D
- **S**: Diện tích đất (m²)
- **MDSD_dat_S**: Mục đích sử dụng đất (có diện tích)
- **MDSD_dat_D**: Mục đích sử dụng đất chi tiết (có vị trí và diện tích)

### 2. Tự động điền diện tích còn lại

Khi bạn nhập **đầy đủ** diện tích trong các trường `MDSD_dat_S` hoặc `MDSD_dat_D`:
- Hệ thống sẽ tự động tính tổng diện tích **liên tục** khi bạn nhập
- Tự động cập nhật vào trường diện tích tương ứng (`DTich_dat_c` hoặc `S`)
- Nếu trường đích đã có giá trị, sẽ tự động cập nhật với giá trị mới

**Ví dụ:**
```
Nhập MDSD_dat_S: ONT|500
→ Tự động điền S: 500

Thêm loại đất: ONT|500;LUA|300
→ Tự động cập nhật S: 800

Thêm tiếp: ONT|500;LUA|300;BHK|200
→ Tự động cập nhật S: 1000
```

**Lưu ý:** Cập nhật diện tích có debounce 500ms để tránh cập nhật quá nhiều khi đang nhập.

### 3. Gợi ý diện tích khi nhập

Khi bạn đã nhập diện tích trong trường `S` hoặc `DTich_dat_c`, và sau đó focus vào các trường:
- `MDSD_dat_S`
- `MDSD_dat_D`
- `MDSD_dat_C_S`
- `MDSD_dat_C_D`

Hệ thống sẽ hiển thị một **tooltip gợi ý** với:
- 💡 Icon gợi ý
- Giá trị diện tích đã nhập
- Nút "Áp dụng" để tự động điền
- Nút "×" để đóng gợi ý

**Ví dụ:**
```
1. Nhập S: 800
2. Click vào MDSD_dat_S
3. Tooltip hiện: "💡 Gợi ý diện tích: 800 m²" [Áp dụng] [×]
4. Click "Áp dụng" → Diện tích 800 được tự động điền vào input area
```

## Cách sử dụng

### Trường hợp 1: Nhập diện tích trước, sau đó nhập loại đất

1. Nhập diện tích vào trường `S` hoặc `DTich_dat_c`
   ```
   S: 1000
   ```

2. Click vào trường `MDSD_dat_S` hoặc `MDSD_dat_D`

3. Tooltip gợi ý sẽ xuất hiện

4. Click "Áp dụng" để tự động điền diện tích

5. Chọn loại đất và hoàn tất

### Trường hợp 2: Nhập loại đất với diện tích đầy đủ

1. Click vào trường `MDSD_dat_S`

2. Nhập loại đất và diện tích:
   ```
   ONT|500
   LUA|300
   BHK|200
   ```

3. Khi hoàn tất (blur hoặc change event), hệ thống tự động:
   - Tính tổng: 500 + 300 + 200 = 1000
   - Điền vào trường `S`: 1000

## Hỗ trợ suffix

Tính năng hỗ trợ đầy đủ các trường:

### Trường hợp không có suffix (LAND có suffix rỗng "")
- `DTich_dat_c` ↔ `MDSD_dat_C_S`, `MDSD_dat_C_D`
- `S` ↔ `MDSD_dat_S`, `MDSD_dat_D`

### Trường hợp có suffix số
- `DTich_dat_c1`, `DTich_dat_c2`, ... ↔ `MDSD_dat_C_S1`, `MDSD_dat_C_D1`, ...
- `S1`, `S2`, `S3`, ... ↔ `MDSD_dat_S1`, `MDSD_dat_D1`, ...

### Trường hợp không áp dụng
Các trường có suffix chữ cái sẽ không áp dụng mapping tự động:
- `S_m`, `S_tt`, `S_PNN`, `S_NN` (các trường diện tích đặc biệt)
- `DTich_dat_m`, `DTich_tt` (các trường diện tích đặc biệt)

## Giao diện

### Tooltip gợi ý
- **Vị trí**: Hiển thị ngay dưới input field
- **Màu sắc**: Border xanh lá (#4CAF50)
- **Animation**: Fade in từ dưới lên
- **Tự động ẩn**: Khi click ra ngoài

### Dark Mode
Tooltip tự động thích ứng với chế độ tối:
- Background: #2d3348
- Text: #e2e8f0
- Border: #4CAF50

## Kỹ thuật

### Files liên quan
1. **renderer/handlers/other/areaSuggestionHandler.js**: Logic chính
2. **style.css**: Styles cho tooltip
3. **index.html**: Load script

### Events
- `area-value-changed`: Custom event khi diện tích thay đổi
- `input`: Lắng nghe thay đổi từ user
- `change`: Lắng nghe khi hoàn tất nhập liệu
- `focus`: Hiển thị gợi ý khi focus vào field

### DOM Observer
Sử dụng MutationObserver để tự động setup cho các elements mới được thêm vào DOM.

## Lợi ích

1. **Giảm thời gian nhập liệu**: Không cần nhập diện tích nhiều lần
2. **Tăng tính chính xác**: Tự động tính toán, giảm sai sót
3. **Trải nghiệm tốt hơn**: Gợi ý thông minh, không gây phiền nhiễu
4. **Linh hoạt**: Hỗ trợ nhiều trường hợp sử dụng khác nhau

## Lưu ý

- Tự động cập nhật diện tích **liên tục** khi bạn nhập thêm loại đất
- Có debounce 500ms để tránh cập nhật quá nhiều lần
- Tooltip chỉ hiển thị khi đã có giá trị diện tích trong trường nguồn
- Hỗ trợ cả chế độ sáng và tối
- Tương thích với tất cả các tính năng hiện có
- **LAND có suffix rỗng ""** nên các trường `S`, `DTich_dat_c`, `MDSD_dat_S`, `MDSD_dat_D`, `MDSD_dat_C_S`, `MDSD_dat_C_D` đều hoạt động bình thường
- Các trường có suffix chữ cái (như `S_m`, `S_tt`) sẽ không áp dụng mapping tự động

## Ví dụ thực tế

### Ví dụ 1: Nhập GCN
```
1. Nhập DTich_dat_c: 1500
2. Click vào MDSD_dat_C_S
3. Tooltip: "💡 Gợi ý diện tích: 1500 m²"
4. Click "Áp dụng"
5. Chọn loại đất: ONT
6. Kết quả: ONT|1500
```

### Ví dụ 2: Nhập nhiều loại đất (cập nhật liên tục)
```
1. Click vào MDSD_dat_S
2. Nhập: ONT|800
3. Tự động điền S: 800
4. Thêm: ONT|800;LUA|500
5. Tự động cập nhật S: 1300
6. Thêm: ONT|800;LUA|500;BHK|200
7. Tự động cập nhật S: 1500
8. Thông báo: "Đã cập nhật diện tích: 1500 m²"
```

### Ví dụ 3: Không có suffix (LAND)
```
1. Nhập S: 2000 (trường S không có suffix)
2. Click vào MDSD_dat_S (trường MDSD_dat_S không có suffix)
3. Tooltip: "💡 Gợi ý diện tích: 2000 m²"
4. Click "Áp dụng"
5. Nhập loại đất: ONT
6. Kết quả: ONT|2000
```
