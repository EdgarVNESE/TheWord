# Address Dropdown Smart Positioning

## Vấn đề (Problem)
Dropdown địa chỉ luôn mở lên trên (`bottom: 100%`), gây khó khăn khi input ở gần đầu màn hình.

The address dropdown always opens upward (`bottom: 100%`), causing issues when the input is near the top of the screen.

## Giải pháp (Solution)
Dropdown giờ đây **tự động chọn hướng mở** (lên trên hoặc xuống dưới) dựa trên vị trí của input trên màn hình.

The dropdown now **automatically chooses the opening direction** (upward or downward) based on the input's position on the screen.

## Logic hoạt động (How it works)

### 1. Tính toán không gian (Space Calculation)
```javascript
const rect = inputElement.getBoundingClientRect();
const viewportHeight = window.innerHeight;
const spaceBelow = viewportHeight - rect.bottom;  // Khoảng trống bên dưới
const spaceAbove = rect.top;                       // Khoảng trống bên trên
const dropdownHeight = 240;                        // Chiều cao tối đa của dropdown
```

### 2. Quyết định hướng mở (Direction Decision)
```javascript
// Nếu không đủ chỗ bên dưới NHƯNG có đủ chỗ bên trên
if (spaceBelow < dropdownHeight && spaceAbove > spaceBelow) {
  dropdown.classList.add('open-upward');   // Mở lên trên
} else {
  dropdown.classList.add('open-downward'); // Mở xuống dưới (mặc định)
}
```

### 3. Ưu tiên (Priority)
1. **Mặc định**: Mở xuống dưới (user experience tốt hơn)
2. **Nếu không đủ chỗ dưới**: Kiểm tra chỗ trên
3. **Nếu trên có nhiều chỗ hơn**: Mở lên trên
4. **Nếu cả 2 đều không đủ**: Vẫn mở xuống (có scrollbar)

## CSS Classes

### `.address-dropdown` (Base)
```css
position: absolute;
left: 0;
right: 0;
max-height: 240px;
overflow-y: auto;
/* Không có top/bottom mặc định */
```

### `.address-dropdown.open-upward` (Mở lên trên)
```css
bottom: 100%;
margin-bottom: 6px;
box-shadow: 0 -10px 28px rgba(59, 130, 246, 0.22), 0 -4px 10px rgba(0, 0, 0, 0.08);
animation: dropdownSlideUp 0.2s cubic-bezier(0.4, 0, 0.2, 1);
```

### `.address-dropdown.open-downward` (Mở xuống dưới)
```css
top: 100%;
margin-top: 6px;
box-shadow: 0 10px 28px rgba(59, 130, 246, 0.22), 0 4px 10px rgba(0, 0, 0, 0.08);
animation: dropdownSlideDown 0.2s cubic-bezier(0.4, 0, 0.2, 1);
```

## Animations

### Slide Up (Mở lên trên)
```css
@keyframes dropdownSlideUp {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```

### Slide Down (Mở xuống dưới)
```css
@keyframes dropdownSlideDown {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```

## Ví dụ (Examples)

### Trường hợp 1: Input ở giữa màn hình
```
┌─────────────────────┐
│                     │
│   [Input Field]     │ ← spaceAbove = 300px
│   ▼                 │
│   ┌───────────┐     │
│   │ Dropdown  │     │ ← Mở xuống (spaceBelow = 400px > 240px)
│   └───────────┘     │
│                     │
└─────────────────────┘
```

### Trường hợp 2: Input ở gần cuối màn hình
```
┌─────────────────────┐
│                     │
│   ┌───────────┐     │
│   │ Dropdown  │     │ ← Mở lên trên (spaceAbove = 500px > spaceBelow = 100px)
│   └───────────┘     │
│   ▲                 │
│   [Input Field]     │ ← spaceBelow = 100px < 240px
│                     │
└─────────────────────┘
```

### Trường hợp 3: Input ở đầu màn hình
```
┌─────────────────────┐
│   [Input Field]     │ ← spaceAbove = 50px
│   ▼                 │
│   ┌───────────┐     │
│   │ Dropdown  │     │ ← Vẫn mở xuống (mặc định, có scrollbar)
│   │ (scroll)  │     │
│   └───────────┘     │
│                     │
└─────────────────────┘
```

## Dark Mode Support
Cả 2 hướng đều có dark mode với shadow phù hợp:
- **Upward**: `box-shadow: 0 -10px 28px rgba(0, 0, 0, 0.5), 0 -4px 10px rgba(74, 144, 226, 0.25);`
- **Downward**: `box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5), 0 4px 10px rgba(74, 144, 226, 0.25);`

## Files đã thay đổi (Changed Files)

### 1. `style.css`
- Thêm class `.open-upward` và `.open-downward`
- Thêm animation `dropdownSlideDown`
- Cập nhật dark mode cho cả 2 hướng
- Xóa `bottom: 100%` mặc định

### 2. `renderer/core/formHelpers.js`
- Thêm logic tính toán không gian trong `showDropdown()`
- Tự động thêm class `open-upward` hoặc `open-downward`
- Xóa class cũ trước khi thêm class mới

## Lợi ích (Benefits)
✅ Dropdown luôn hiển thị tối ưu dựa trên vị trí
✅ Không bị che khuất bởi header hoặc footer
✅ UX tốt hơn cho mọi vị trí input
✅ Animation mượt mà cho cả 2 hướng
✅ Dark mode hoàn chỉnh
✅ Tự động, không cần config thủ công

## Lưu ý (Notes)
- Logic ưu tiên mở xuống dưới (user experience tốt hơn)
- Chỉ mở lên trên khi thực sự cần thiết
- Dropdown có scrollbar nếu nội dung quá dài
- Hoạt động với tất cả 3 dropdown: Province, Ward, Village
