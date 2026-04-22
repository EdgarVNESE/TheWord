# Changelog: Chuyển nút "Lịch sử" vào Subgroup

## Tóm tắt
Chuyển nút "Lịch sử" từ footer panel (index.html) vào header của subgroup đầu tiên trong tab đầu tiên của file. Nút chỉ hiển thị khi file có lịch sử xuất Word.

## Quy tắc hiển thị

### ✅ Nút hiển thị khi:
1. Là subgroup đầu tiên (first visible subgroup)
2. Của group đầu tiên (first group trong config.groups)
3. File hiện tại có lịch sử xuất Word trong metadata

### ❌ Nút KHÔNG hiển thị khi:
1. Không phải subgroup đầu tiên
2. Không phải group đầu tiên
3. File chưa từng được xuất Word (không có trong wordFiles)
4. Chưa chọn profile hoặc file

## Ví dụ

### File có lịch sử:
```
┌─────────────────────────────────────────────────┐
│ [Tab BCN*] [Tab BNCN] [Tab CSPL] ...           │ ← Tab đầu tiên
├─────────────────────────────────────────────────┤
│  Bên chuyển nhượng 1                           │ ← Subgroup đầu tiên
│  [🔄 Lịch sử] [📷 Quét CCCD]                   │ ← Nút hiển thị!
│  ─────────────────────────────────────────────  │
│  Bên chuyển nhượng 2                           │
│  [➕ Bên chuyển nhượng]                         │ ← Không có nút
│                                                 │
│ [Tab BNCN] ...                                  │
│  Bên nhận chuyển nhượng 1                      │
│  [📷 Quét CCCD]                                 │ ← Không có nút (không phải tab đầu)
└─────────────────────────────────────────────────┘
```

### File chưa có lịch sử:
```
┌─────────────────────────────────────────────────┐
│ [Tab BCN*] [Tab BNCN] [Tab CSPL] ...           │
├─────────────────────────────────────────────────┤
│  Bên chuyển nhượng 1                           │
│  [📷 Quét CCCD]                                 │ ← Không có nút Lịch sử
│  ─────────────────────────────────────────────  │
│  Bên chuyển nhượng 2                           │
│  [➕ Bên chuyển nhượng]                         │
└─────────────────────────────────────────────────┘
```

## Thay đổi chi tiết

### 1. **index.html**
- ❌ Xóa nút `loadHistoryBtn` khỏi `.footer-actions`
- Nút này trước đây nằm giữa các nút "KIỂM TRA" và "XUẤT WORD"

### 2. **renderer/handlers/other/subgroupRenderer.js**
- ✅ Thêm function `checkFileHasHistory()` để kiểm tra file có lịch sử không
- ✅ Thêm logic xác định subgroup đầu tiên: `isFirstVisibleSubgroup`
- ✅ Thêm logic xác định group đầu tiên: `isFirstGroup`
- ✅ Thêm HTML cho nút "Lịch sử": `historyButtonHtml`
- ✅ Nút chỉ hiển thị khi: `isFirstVisibleSubgroup && isFirstGroup && hasFileHistory`
- ✅ Có class `load-history-subgroup-btn` và attributes `data-group`, `data-subgroup`

```javascript
// Helper function to check if current file has history
function checkFileHasHistory() {
  try {
    const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
    if (!currentProfile) return false;
    
    const { commune, profile } = currentProfile;
    const currentFileName = window.mainAppInstance?.selectedFile;
    if (!currentFileName) return false;
    
    const metadata = window.profileManager?.getProfileMetadata?.() || {};
    const profileMeta = metadata[commune]?.[profile];
    
    if (!profileMeta || !profileMeta.wordFiles) return false;
    
    const fileHistory = profileMeta.wordFiles[currentFileName];
    return fileHistory && Object.keys(fileHistory).length > 0;
  } catch (error) {
    return false;
  }
}

// In renderSingleSubgroup:
const isFirstGroup = allGroups.length > 0 && allGroups[0] === groupKey;
const hasFileHistory = checkFileHasHistory();

const historyButtonHtml = (isFirstVisibleSubgroup && isFirstGroup && hasFileHistory) ? `
  <button class="load-history-subgroup-btn" ...>
    ...
  </button>
` : '';
```

### 3. **renderer/mainApp.js**
- ✅ Thêm event listener cho `.load-history-subgroup-btn`
- ✅ Sử dụng event delegation để xử lý click
- ✅ Gọi `window.historyLoader.loadHistoryForCurrentFile()` khi click

```javascript
// Handle history button click
if (e.target.closest('.load-history-subgroup-btn')) {
  if (window.historyLoader) {
    window.historyLoader.loadHistoryForCurrentFile();
  }
}
```

### 4. **renderer/handlers/historyLoader.js**
- ✅ Xóa method `init()` (không còn cần thiết)
- ✅ Xóa event listener cho `#loadHistoryBtn` (không còn tồn tại)
- ✅ Giữ nguyên logic `loadHistoryForCurrentFile()`

### 5. **style.css**
- ✅ Thêm styles cho `.load-history-subgroup-btn`
- ✅ Gradient màu tím (purple): `#8b5cf6` → `#7c3aed`
- ✅ Hover effects, animations, và dark mode support
- ✅ Tương tự style của `.scan-cccd-subgroup-btn` nhưng với màu khác

## Lợi ích

### 1. **UX tốt hơn**
- Nút "Lịch sử" gần với dữ liệu hơn (trong form thay vì ở footer)
- Dễ tiếp cận hơn khi đang nhập liệu
- Không cần scroll xuống footer để load lịch sử
- Chỉ hiển thị khi thực sự có lịch sử → giảm clutter

### 2. **Trực quan hơn**
- Nút xuất hiện ngay trên subgroup đầu tiên của tab đầu tiên
- Người dùng biết rõ nút này liên quan đến dữ liệu form
- Icon và màu sắc phù hợp (màu tím cho "history")
- Không hiển thị nút vô ích khi chưa có lịch sử

### 3. **Nhất quán**
- Cùng vị trí với các nút khác: "Quét CCCD", "Thêm", "Xóa"
- Cùng style và animation pattern
- Responsive với dark mode

### 4. **Hiệu quả**
- Mỗi file chỉ có 1 nút duy nhất (không lặp lại ở mỗi tab)
- Kiểm tra điều kiện trước khi render → performance tốt
- Tự động ẩn/hiện khi có/không có lịch sử

## Vị trí nút trong UI

```
┌─────────────────────────────────────────────────┐
│ [Tab BCN] [Tab BNCN] [Tab CSPL] ...            │
├─────────────────────────────────────────────────┤
│                                                 │
│  Bên chuyển nhượng 1                           │
│  ┌──────────────────────────────────────────┐  │
│  │ Bên chuyển nhượng 1                      │  │
│  │         [🔄 Lịch sử] [📷 Quét CCCD] [❌] │  │ ← Nút ở đây!
│  ├──────────────────────────────────────────┤  │
│  │ Tái sử dụng: [Dropdown]                 │  │
│  │ Giới tính: [___]  Họ tên: [___]         │  │
│  │ ...                                      │  │
│  └──────────────────────────────────────────┘  │
│                                                 │
│  Bên chuyển nhượng 2                           │
│  ┌──────────────────────────────────────────┐  │
│  │ Bên chuyển nhượng 2                      │  │
│  │                    [➕ Bên chuyển nhượng] │  │ ← Không có nút Lịch sử
│  └──────────────────────────────────────────┘  │
│                                                 │
└─────────────────────────────────────────────────┘
```

## Testing

### Test cases:
1. ✅ Nút chỉ xuất hiện ở subgroup đầu tiên của group đầu tiên
2. ✅ Nút chỉ xuất hiện khi file có lịch sử trong metadata
3. ✅ Nút không xuất hiện ở các tab khác
4. ✅ Nút không xuất hiện khi file chưa từng xuất Word
5. ✅ Click nút → load dữ liệu từ lịch sử
6. ✅ Nút có style đúng (màu tím, hover, animation)
7. ✅ Dark mode hoạt động đúng
8. ✅ Không còn nút cũ ở footer
9. ✅ Event listener hoạt động với event delegation

### Test scenarios:

#### Scenario 1: File có lịch sử
```
Given: File "HĐ chuyển nhượng.docx" đã xuất Word trước đó
When: Mở file
Then: Nút "Lịch sử" hiển thị ở tab BCN, subgroup đầu tiên
And: Không hiển thị ở các tab/subgroup khác
```

#### Scenario 2: File chưa có lịch sử
```
Given: File "Giấy ủy quyền.docx" chưa từng xuất Word
When: Mở file
Then: Nút "Lịch sử" KHÔNG hiển thị
```

#### Scenario 3: Chuyển file
```
Given: Đang xem file có lịch sử (nút hiển thị)
When: Chuyển sang file khác không có lịch sử
Then: Nút biến mất
When: Chuyển lại file có lịch sử
Then: Nút xuất hiện lại
```

## Migration Notes

- Không cần migration data
- Không breaking changes
- Chỉ thay đổi vị trí UI
- Logic load history giữ nguyên 100%
