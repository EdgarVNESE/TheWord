# TÀI LIỆU ĐĂNG KÝ BẢN QUYỀN PHẦN MỀM

## TÊN PHẦN MỀM: PM TÍCH HỢP HỒ SƠ ĐỊA CHÍNH

---

## I. THÔNG TIN CHUNG

1. **Tên phần mềm**: PM TÍCH HỢP HỒ SƠ ĐỊA CHÍNH
2. **Phiên bản**: 10.6.0
3. **Tác giả**: LuuTung0102
4. **Năm phát triển**: 2024-2026
5. **Nền tảng**: Windows (Electron Framework v38.2.2)
6. **Ngôn ngữ lập trình**: JavaScript, Node.js, HTML, CSS
7. **Loại phần mềm**: Ứng dụng Desktop - Quản lý và tự động hóa văn bản pháp lý
8. **Giấy phép**: ISC License

---

## II. MÔ TẢ TỔNG QUAN

PM TÍCH HỢP HỒ SƠ ĐỊA CHÍNH là hệ thống phần mềm chuyên nghiệp được thiết kế để tự động hóa quy trình tạo và quản lý văn bản pháp lý trong lĩnh vực địa chính. Phần mềm giúp tiết kiệm thời gian, giảm thiểu sai sót và tăng hiệu quả công việc cho các cán bộ địa chính, văn phòng công chứng, và các tổ chức liên quan.

### Đặc điểm nổi bật:
- **100% Offline**: Hoạt động hoàn toàn không cần internet sau khi cài đặt
- **Bảo mật cao**: Dữ liệu lưu trữ local, mã hóa AES-256-CBC
- **Tự động hóa thông minh**: Tạo văn bản từ template Word với placeholder
- **Quản lý đa hồ sơ**: Hỗ trợ làm việc với nhiều bộ hồ sơ độc lập
- **OCR tích hợp**: Quét CCCD tự động điền thông tin (Tesseract.js)
- **Giao diện thân thiện**: Dark mode, keyboard shortcuts, responsive design

---

## III. KIẾN TRÚC HỆ THỐNG

### 1. Kiến trúc tổng thể

```
┌─────────────────────────────────────────────────────────────┐
│                    ELECTRON MAIN PROCESS                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │   main.js    │  │  generate.js │  │  database.js │     │
│  │ (IPC Handler)│  │ (Docx Export)│  │  (SQLite)    │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
└─────────────────────────────────────────────────────────────┘
                            ↕ IPC
┌─────────────────────────────────────────────────────────────┐
│                  ELECTRON RENDERER PROCESS                   │
│  ┌──────────────────────────────────────────────────────┐  │
│  │                   index.html (UI)                     │  │
│  └──────────────────────────────────────────────────────┘  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │  mainApp.js  │  │ formBuilder  │  │profileManager│     │
│  │ (Controller) │  │  (UI Logic)  │  │ (Data Mgmt)  │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ ocrScanner   │  │previewHandler│  │storageAdapter│     │
│  │(Tesseract.js)│  │  (Mammoth)   │  │  (File I/O)  │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
└─────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────┐
│                      DATA STORAGE LAYER                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ storage.db   │  │ Templates/   │  │ Config Files │     │
│  │  (SQLite)    │  │  (*.docx)    │  │   (*.json)   │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
└─────────────────────────────────────────────────────────────┘
```

### 2. Cấu trúc thư mục

```
TheWord/
├── main.js                    # Main process entry point
├── index.html                 # UI entry point
├── package.json               # Dependencies & metadata
├── icon.ico                   # Application icon
│
├── logic/                     # Business logic layer
│   ├── database.js           # SQLite database operations
│   ├── generate.js           # Document generation engine
│   ├── placeholder.js        # Placeholder extraction
│   ├── storageAdapter.js     # Storage abstraction
│   ├── searchAPI.js          # Search functionality
│   ├── xmlUtils.js           # XML processing utilities
│   └── fieldDefinitionHelper.js  # Field definition helpers
│
├── renderer/                  # Renderer process
│   ├── mainApp.js            # Main application controller
│   ├── appBootstrap.js       # Bootstrap initialization
│   │
│   ├── core/                 # Core modules
│   │   ├── formBuilder.js    # Dynamic form generation
│   │   ├── profileManager.js # Profile management
│   │   ├── storageInit.js    # Storage initialization
│   │   ├── stateManager.js   # Application state
│   │   ├── configManager.js  # Configuration management
│   │   ├── landPriceManager.js  # Land price calculations
│   │   ├── notificationManager.js  # Toast notifications
│   │   ├── personDataService.js  # Person data CRUD
│   │   ├── placeholderAnalyzer.js  # Placeholder analysis
│   │   ├── placeholderDetector.js  # New placeholder detection
│   │   ├── configGenerator.js  # Auto config generation
│   │   ├── dataSuggestion.js  # Data reuse suggestions
│   │   ├── formValidator.js  # Form validation
│   │   ├── formReorderMode.js  # Form field reordering
│   │   ├── darkMode.js       # Dark mode toggle
│   │   ├── baseModal.js      # Modal base class
│   │   └── utils.js          # Utility functions
│   │
│   ├── handlers/             # Event handlers
│   │   ├── genericFormHandler.js  # Generic form handling
│   │   ├── templateManager.js  # Template management
│   │   ├── fileManager.js    # File operations
│   │   ├── ocrScanner.js     # OCR CCCD scanning
│   │   ├── previewHandler.js # Document preview
│   │   ├── managementPage.js # Management UI
│   │   ├── profileManagerUI.js  # Profile UI
│   │   ├── personManager.js  # Person data UI
│   │   ├── storageManager.js # Storage UI
│   │   ├── landPriceUI.js    # Land price UI
│   │   ├── measurementPriceManager.js  # Measurement pricing
│   │   ├── placeholderConfigWizard.js  # Placeholder wizard
│   │   ├── keyboardShortcuts.js  # Keyboard shortcuts
│   │   ├── backupReminder.js # Backup reminders
│   │   ├── historyLoader.js  # History loading
│   │   └── other/            # Other handlers
│   │       ├── inputFields.js
│   │       ├── subgroupRenderer.js
│   │       ├── landTypeHandlers.js
│   │       ├── areaInputHandler.js
│   │       ├── areaSuggestionHandler.js
│   │       └── dataFiller.js
│   │
│   ├── helpers/              # Helper functions
│   │   ├── configWizard.js
│   │   ├── dateVnLegalFormat.js
│   │   ├── formHelpers.js
│   │   ├── landTypeProcessor.js
│   │   ├── otherHelpers.js
│   │   └── placeholderHelpers.js
│   │
│   ├── config/               # Configuration files
│   │   ├── baseConfig.json   # Base field definitions
│   │   ├── config.json       # Main configuration
│   │   ├── address.json      # Address database
│   │   ├── land_types.json   # Land type definitions
│   │   ├── land_prices.json  # Land price data
│   │   ├── measurement_prices.json  # Measurement pricing
│   │   ├── local_storage.json  # Local storage data
│   │   ├── regexConstants.js # Validation regex
│   │   └── configLoader.js   # Config loader
│   │
│   └── styles/               # CSS stylesheets
│       └── formReorderMode.css
│
├── templates/                # Document templates
│   ├── Biên nhận - Hợp đồng/
│   ├── Chuyển nhượng-Tặng cho/
│   ├── Chuyển mục đích/
│   ├── Cung cấp thông tin/
│   ├── Đăng ký cấp mới/
│   ├── Đăng ký biến động/
│   ├── Cấp lại-cấp đổi-biến động/
│   ├── Phân chia di sản-tài sản/
│   ├── Thông báo thuế/
│   ├── Tờ trình - Quyết định/
│   └── Tổng hợp/
│       └── [Each folder contains]
│           ├── config.json   # Template configuration
│           └── *.docx        # Word templates
│
├── scripts/                  # Utility scripts
│   ├── ocrService.js        # OCR service
│   └── vie.traineddata      # Vietnamese OCR data
│
├── installer/                # Installer resources
│   ├── installer.nsi        # NSIS installer script
│   ├── license-check.nsh    # License check script
│   ├── header.bmp           # Installer header
│   └── wizard.bmp           # Installer wizard image
│
├── license/                  # License documentation
│   └── GOOGLE-SHEETS-ADMIN.md
│
├── dist/                     # Build output
└── node_modules/             # Dependencies
```

---

## IV. CHỨC NĂNG CHI TIẾT

### A. Quản lý Template và Tạo Văn bản
- Tự động tạo form từ placeholder trong file Word (.docx)
- Xuất văn bản Word tự động với docxtemplater
- Preview văn bản trước khi xuất (mammoth.js)
- Hỗ trợ 16+ loại trường dữ liệu
**Danh sách đầy đủ**:
1. text, number, date, date_vn_legal, multi-date, datetime
2. address-select (4 cấp), compass (4 hướng), currency
3. land_type, land_type_size, land_type_detail
4. area-input (với suggestions), htsd_custom
5. land_price_ref, price_land
6. select-or-textarea, text-or-dots
7. tel, email, textarea, options

**Mỗi loại có**:
- Custom UI riêng
- Validation riêng
- Event handlers riêng
- Cleanup logic riêng

### B. Quản lý Hồ sơ (Profile Management)
- Multi-profile support với SQLite
- Isolated storage cho từng hồ sơ
- Auto-select profile gần nhất
- Profile metadata tracking

### C. Quản lý Dữ liệu Nhân viên (Person Data)
- CRUD operations với localStorage
- Profile-specific data
- Data reuse với smart suggestions
- Cross-profile reference

### D. OCR Scanner (Quét CCCD)
- Tesseract.js với trained data tiếng Việt
- Dual-side scanning (mặt trước + mặt sau)
- Auto-fill form từ kết quả OCR
- Image preprocessing (rotate, scale, sharpen)

### E. Hệ thống Địa chỉ 3 cấp kết hợp cả cũ và mới
- Cascading dropdowns: Tỉnh → Xã → Thôn/Xóm/Đường - cho phép nhập thủ công
- 63 tỉnh thành mới với dữ liệu đầy đủ trong `address.json`
- Cascading select với auto-update
- Keyboard navigation (Arrow keys, Enter, Escape)
- Search trong dropdown

### F. Hệ thống Loại Đất
- 3 định dạng: Basic, F (có diện tích), D (chi tiết vị trí)
- Tự động đồng bộ giữa các định dạng
- Chuyển đổi tự động khi tái sử dụng
- Land type database với 50+ loại đất

**Code minh họa** (landTypeHandlers.js):
```javascript
// Sync từ Detail → Size → Basic
function syncDtoS() {
  const entries = loaiDatDInput.value.split(';');
  const converted = entries.map(entry => {
    const parts = entry.split('|');
    const code = parts[0];
    const area = parts[2];
    return code && area ? `${code}|${area}` : code;
  });
  loaiDatSInput.value = converted.join(';');
}

### Ví dụ trực quan:
1. **Basic (MDSD_dat)**: `ONT+CLN` (mã loại đất, ngăn cách bằng +)
2. **Size (MDSD_dat_S)**: `ONT|500;CLN|1000` (mã|diện tích, ngăn cách bằng ;)
3. **Detail (MDSD_dat_D)**: `ONT|Địa điểm|500;CLN|Vườn cà phê|1000` (mã|vị trí|diện tích)

### G. Hệ thống HTSD (Hình thức sử dụng đất)
- 2 chế độ: Dropdown (Chung/Riêng) và Nhập diện tích
- Toggle linh hoạt giữa các chế độ
- Tự động sync vào session gốc
- Hỗ trợ tái sử dụng với printMode

### H. Bảng Giá Đất
- CRUD đầy đủ cho bảng giá
- Tìm kiếm theo địa chỉ, loại đất, giá
- Tính toán tự động: Diện tích × Đơn giá
- Import/Export để backup

### J. Giá Đo Đạc
- Quản lý giá đo đạc theo khu vực
- Tự động tính tổng chi phí
- Hỗ trợ nhiều loại đo đạc (SLA-SLO)
- Integration với địa chỉ

### K.THSD VÀ THAN_CANXNHAN TỰ ĐỘNG (Tự động hóa)
**THSD (Thời hạn sử dụng đất)**:
- Tự động tạo từ land type codes
- ONT/ODT → "lâu dài"
- Các loại khác → "     " (để điền tay)
- Format: `ONT: lâu dài; CLN:     `

**THan_canXnhan (Thạch cận xác nhận)**:
- Tự động tạo từ land type với diện tích
- Format: `500m² ONT + 1000m² CLN đến ngày    `
- Skip ONT, ODT (không cần xác nhận)

### L. Placeholder Config Wizard
- Tự động phát hiện placeholder mới
- Wizard cấu hình trực quan
- Validation mạnh mẽ
- Tự động cập nhật config.json

### Q. Form Validation System
- Highlight lỗi trực quan (viền đỏ + animation)
- Tự động chuyển tab đến vị trí lỗi
- Regex validation cho CCCD, SDT, MST
- Validation theo nhóm section

### W. STORAGE VỚI 3 MERGE STRATEGIES (Độc đáo)
**Mô tả**: Hệ thống lưu trữ session với 3 chiến lược merge thông minh

**3 chiến lược**:
1. **IDENTICAL**: Dữ liệu giống hệt → Không tạo bản ghi mới
2. **ONLY_ADDITIONS**: Chỉ thêm field mới → Merge vào bản ghi cũ
3. **HAS_CHANGES**: Có thay đổi field cũ → Tạo bản ghi mới với timestamp

**Thuật toán**:
```javascript
function compareData(oldData, newData) {
  let hasAdditions = false;
  let hasChanges = false;
  
  for (const key of Object.keys(newData)) {
    if (oldData[key] === undefined) {
      hasAdditions = true;
    } else if (oldData[key] !== newData[key]) {
      hasChanges = true;
    }
  }
  
  if (hasChanges) return "HAS_CHANGES";
  if (hasAdditions) return "ONLY_ADDITIONS";
  return "IDENTICAL";
}
```

**Tính năng nổi bật**:
- Entity detection (nhận diện entity giống nhau qua core identity fields)
- Cross-profile support (tái sử dụng dữ liệu từ profile khác)
- Reference system (lưu reference thay vì duplicate)
- Versioned keys (tạo key với timestamp để tránh conflict)

### R. Storage & Encryption
- SQLite database với better-sqlite3
- AES-256-CBC encryption cho export/import
- File-based session storage
- Auto-save và auto-restore

### S. Dark Mode & UI/UX
- Toggle dark/light mode với localStorage
- Smooth transitions
- Comprehensive component support
- Keyboard shortcuts (Ctrl+P, Ctrl+S, Ctrl+R, Ctrl+N, Ctrl+F)

### T. License Activation System
- Online verification qua Google Apps Script API
- Machine ID based activation
- Admin management qua Google Sheets
- Status tracking: pending/active/revoked

### Y. Management Page
- Centralized hub cho tất cả chức năng quản lý
- 4 modules: File Word, Profile, USER UQ, Storage
- Card-based UI
- Quick access từ header

### U. DATA SUGGESTION VỚI FUZZY MATCHING (Độc đáo)
**Mô tả**: Hệ thống gợi ý dữ liệu thông minh với fuzzy matching

**Thuật toán similarity**:
```javascript
function calculateSimilarity(search, value) {
  if (value === search) return 100;
  if (value.includes(search)) return 80;
  if (search.includes(value)) return 70;
  
  // Word matching
  const searchWords = search.split(/\s+/);
  const valueWords = value.split(/\s+/);
  const matchCount = searchWords.filter(w => valueWords.includes(w)).length;
  return (matchCount / Math.max(searchWords.length, valueWords.length)) * 60;
}
```

**Tính năng nổi bật**:
- Fuzzy matching với similarity score (60-100%)
- Cross-profile search (tìm trên tất cả profiles)
- BCN/BNCN auto-detection (tự động phát hiện Bên chuyển quyền)
- Profile navigation (chuyển đến profile chứa dữ liệu gốc)
- History loading (tự động load lịch sử khi chuyển profile)

### I.DYNAMIC SUBGROUP RENDERER
- **Reuse data dropdown**: Dropdown chọn dữ liệu để tái sử dụng
- **Add/Remove subgroup**: Thêm/xóa subgroup động
- **OCR button**: Nút quét CCCD cho PersonalInfo subgroup
- **History button**: Nút load lịch sử (chỉ hiện ở subgroup đầu tiên)
- **Smart filtering**: Lọc subgroups theo placeholder có trong template

### O.CLEANUP SYSTEM VỚI DISPOSER BAGS (Tối ưu hiệu năng)
**Mô tả**: Hệ thống quản lý cleanup tự động để tránh memory leaks

**Disposer Pattern**:
```javascript
function createDisposerBag() {
  const disposers = [];
  return {
    add(disposer) {
      disposers.push(disposer);
    },
    dispose() {
      while (disposers.length) {
        const disposer = disposers.pop();
        disposer();
      }
    }
  };
}
```

**Hỗ trợ cleanup cho**:
- Event listeners
- Timeouts/Intervals
- MutationObservers
- WebSockets
- File system watchers

**Lợi ích**:
- Tránh memory leaks
- Performance tốt hơn
- Code sạch hơn, dễ maintain

## IV. CÔNG NGHỆ SỬ DỤNG

### Core Dependencies:
```json
{
  "electron": "^38.2.2",
  "better-sqlite3": "^12.9.0",
  "docxtemplater": "^3.66.7",
  "pizzip": "^3.2.0",
  "tesseract.js": "^7.0.0",
  "mammoth": "^1.8.0",
  "flatpickr": "^4.6.13",
  "exceljs": "^4.4.0",
  "sharp": "^0.34.5",
  "xlsx": "^0.18.5"
}
```

### Build Tools:
- electron-builder: ^24.13.3
- NSIS installer với license check

## V. FLOWCHART CHÍNH

### 1. Quy trình tạo văn bản:
```
[Chọn Folder] → [Chọn File .docx] → [Tự động tạo Form]
     ↓
[Điền dữ liệu / Tái sử dụng] → [Validation]
     ↓
[Preview văn bản] → [Xác nhận] → [Xuất Word] → [Lưu vào Profile]
```

### 2. Quy trình OCR CCCD:
```
[Upload ảnh CCCD] → [Preprocessing] → [Tesseract OCR]
     ↓
[Parse kết quả] → [Hiển thị modal] → [Chỉnh sửa]
     ↓
[Áp dụng vào form] → [Auto-fill các trường]
```

### 3. Quy trình quản lý Profile:
```
[Tạo Profile mới] → [Chọn Profile] → [Làm việc]
     ↓
[Lưu dữ liệu vào SQLite] → [Track Word file usage]
     ↓
[Export/Import] → [Backup/Restore]
```

## VI. SCREENSHOTS VÀ GIAO DIỆN

### Các màn hình chính cần chụp:
1. Màn hình chính với 2 panel (Data + Template)

2. Form nhập liệu với các loại trường

3. Modal quét CCCD với kết quả OCR

4. Preview văn bản trước khi xuất

5. Management Page với 4 modules

6. Profile Manager

7. Person Data Manager

8. Template Manager

9. Storage Manager

10. Bảng giá đất

11. Bảng giá đo đạc theo khu vực

12. Dark mode

13. Placeholder Config Wizard

14. Modal tìm kiếm thông minh (DataSuggestion).


## VII. MÃ NGUỒN QUAN TRỌNG

### File cần đính kèm code:
1. `main.js` - Main process entry (1730 lines)
2. `logic/generate.js` - Document generation engine (1730 lines)
3. `logic/database.js` - SQLite operations (500+ lines)
4. `renderer/mainApp.js` - Application controller (800+ lines)
5. `renderer/core/formBuilder.js` - Form generation (200+ lines)
6. `renderer/core/profileManager.js` - Profile management (400+ lines)
7. `renderer/handlers/ocrScanner.js` - OCR functionality (400+ lines)
8. `renderer/handlers/previewHandler.js` - Preview logic (400+ lines)


