# TÓM TẮT VỀ TÁC PHẨM PHẦN MềM THEWORD

## I. THÔNG TIN CHUNG

**Tên tác phẩm**: TheWord - Hệ thống tự động hóa văn bản địa chính  
**Phiên bản**: v10.6.0  
**Tác giả**: Lưu Tùng (LuuTung0102)  
**Chủ sở hữu**: BBCOIN  
**Năm phát triển**: 2026  
**Loại hình**: Phần mềm ứng dụng (Application Software)  
**Nền tảng**: Desktop Application (Windows)  
**Giấy phép**: ISC License (Proprietary)

---

## II. CHỨC NĂNG CHÍNH

### 1. Mục đích sử dụng
Phần mềm tự động hóa quy trình tạo văn bản pháp lý trong lĩnh vực địa chính, bao gồm:
- Hợp đồng chuyển nhượng/tặng cho quyền sử dụng đất
- Đơn xin cấp/đổi giấy chứng nhận quyền sử dụng đất
- Biên nhận, hợp đồng dịch vụ
- Các văn bản hành chính khác

### 2. Chức năng cốt lõi (20+ tính năng)

#### A. Quản lý và tạo văn bản
1. **Template Management**: Quản lý mẫu Word với auto-detection placeholder
2. **Dynamic Form Builder**: Tự động tạo form từ placeholder (20+ field types)
3. **Document Generation**: Xuất file Word tự động với docxtemplater
4. **Preview System**: Xem trước văn bản trước khi xuất

#### B. Quản lý dữ liệu
5. **Profile Management**: Quản lý hồ sơ theo cấu trúc Xã/Hồ sơ (SQLite)
6. **Session Storage**: Lưu trữ session với 3 merge strategies thông minh
7. **Data Reuse System**: Tái sử dụng dữ liệu với fuzzy matching
8. **History Tracking**: Lưu lịch sử xuất file với timestamp

#### C. Hệ thống địa chỉ và đất đai
9. **Địa chỉ 4 cấp**: Tỉnh → Huyện → Xã → Thôn/Xóm (editable dropdown)
10. **Land Type 3 variants**: Basic ↔ Size ↔ Detail (auto-sync 2 chiều)
11. **THSD tự động**: Tự động tạo thời hạn sử dụng đất từ loại đất
12. **THan_canXnhan tự động**: Tự động tạo thạch cận xác nhận
13. **Land Price System**: Tra cứu và tính giá đất theo vị trí
14. **Measurement Price**: Tính giá đo đạc theo diện tích

#### D. Công nghệ hỗ trợ
15. **OCR Scanner**: Quét CCCD với Tesseract.js (offline, tiếng Việt)
16. **Image Processing**: Xử lý ảnh với Sharp (rotate, crop, sharpen)
17. **Excel Integration**: Import/Export dữ liệu từ Excel
18. **Backup/Restore**: Sao lưu và khôi phục dữ liệu

#### E. Tối ưu hóa
19. **Form Validation**: Validation với auto-scroll to error
20. **Cleanup System**: Disposer Bags để tránh memory leaks
21. **Dark Mode**: Chế độ sáng/tối
22. **Keyboard Shortcuts**: Phím tắt tăng tốc độ làm việc

---

## III. THÀNH PHẦN CẤU THÀNH

### 1. Kiến trúc hệ thống (Electron Architecture)

```
┌─────────────────────────────────────────────────────┐
│                  ELECTRON APP                        │
├─────────────────────────────────────────────────────┤
│  Main Process (Node.js)                             │
│  ├─ IPC Handlers (20+ handlers)                     │
│  ├─ Database Manager (SQLite)                       │
│  ├─ Document Generator (docxtemplater)              │
│  ├─ File System Operations                          │
│  └─ OCR Service (Tesseract.js)                      │
├─────────────────────────────────────────────────────┤
│  Renderer Process (Browser)                         │
│  ├─ UI Layer (HTML/CSS/JavaScript)                  │
│  ├─ Form Builder (Dynamic forms)                    │
│  ├─ State Manager (Application state)               │
│  ├─ Profile Manager (Multi-profile)                 │
│  ├─ Session Storage Manager (3 strategies)          │
│  └─ Event Handlers (50+ handlers)                   │
├─────────────────────────────────────────────────────┤
│  Storage Layer                                       │
│  ├─ SQLite Database (Profiles, metadata)            │
│  ├─ File Storage (Sessions, configs)                │
│  └─ Encrypted Export (AES-256-CBC)                  │
└─────────────────────────────────────────────────────┘
```

### 2. Cấu trúc thư mục (50+ files)

```
TheWord/
├── main.js                          # Main process entry (1730 lines)
├── package.json                     # Dependencies & build config
├── icon.ico                         # Application icon
│
├── logic/                           # Business logic (Main process)
│   ├── database.js                  # SQLite operations (500+ lines)
│   ├── generate.js                  # Document generation (1730 lines)
│   ├── placeholder.js               # Placeholder detection
│   ├── searchAPI.js                 # Search functionality
│   ├── storageAdapter.js            # Storage adapter
│   ├── xmlUtils.js                  # XML processing
│   └── fieldDefinitionHelper.js     # Field definitions
│
├── renderer/                        # Renderer process (UI)
│   ├── mainApp.js                   # App controller (800+ lines)
│   ├── appBootstrap.js              # Bootstrap logic
│   │
│   ├── config/                      # Configuration files
│   │   ├── baseConfig.json          # Base field schemas (2000+ lines)
│   │   ├── address.json             # 63 tỉnh thành (4 cấp)
│   │   ├── land_types.json          # 80+ loại đất
│   │   ├── land_prices.json         # Bảng giá đất
│   │   ├── measurement_prices.json  # Giá đo đạc
│   │   ├── local_storage.json       # Local storage config
│   │   ├── configLoader.js          # Config loader
│   │   └── regexConstants.js        # Regex patterns
│   │
│   ├── core/                        # Core modules (20+ files)
│   │   ├── formBuilder.js           # Form generation (200+ lines)
│   │   ├── formHelpers.js           # Form utilities (3298 lines)
│   │   ├── formValidator.js         # Validation logic
│   │   ├── formReorderMode.js       # Reorder fields
│   │   ├── profileManager.js        # Profile management (400+ lines)
│   │   ├── profileHelper.js         # Profile utilities
│   │   ├── sessionStorageManager.js # Session storage (991 lines)
│   │   ├── stateManager.js          # State management
│   │   ├── storageInit.js           # Storage initialization
│   │   ├── configManager.js         # Config management
│   │   ├── configGenerator.js       # Config generation
│   │   ├── personDataService.js     # Person data service
│   │   ├── dataSuggestion.js        # Data suggestions (740 lines)
│   │   ├── placeholderAnalyzer.js   # Placeholder analysis
│   │   ├── placeholderDetector.js   # Placeholder detection
│   │   ├── landPriceManager.js      # Land price management
│   │   ├── notificationManager.js   # Notifications
│   │   ├── fileStorage.js           # File storage
│   │   ├── baseModal.js             # Modal base class
│   │   ├── darkMode.js              # Dark mode toggle
│   │   ├── electron-imports.js      # Electron APIs
│   │   └── utils.js                 # Utility functions
│   │
│   ├── handlers/                    # Event handlers (15+ files)
│   │   ├── genericFormHandler.js    # Form handler (truncated)
│   │   ├── fileManager.js           # File operations
│   │   ├── templateManager.js       # Template management
│   │   ├── ocrScanner.js            # OCR functionality (400+ lines)
│   │   ├── previewHandler.js        # Preview logic (400+ lines)
│   │   ├── historyLoader.js         # History loading
│   │   ├── managementPage.js        # Management UI
│   │   ├── personManager.js         # Person management
│   │   ├── storageManager.js        # Storage UI
│   │   ├── profileManagerUI.js      # Profile UI
│   │   ├── landPriceUI.js           # Land price UI
│   │   ├── measurementPriceManager.js # Measurement price
│   │   ├── placeholderConfigWizard.js # Config wizard
│   │   ├── keyboardShortcuts.js     # Keyboard shortcuts
│   │   ├── backupReminder.js        # Backup reminder
│   │   ├── helpContent.html         # Help content
│   │   │
│   │   └── other/                   # Specialized handlers
│   │       ├── inputFields.js       # 20+ input types
│   │       ├── dataFiller.js        # Data filling
│   │       ├── landTypeHandlers.js  # Land type sync (truncated)
│   │       ├── areaInputHandler.js  # Area suggestions
│   │       ├── areaSuggestionHandler.js # Area tooltips
│   │       └── subgroupRenderer.js  # Subgroup rendering
│   │
│   ├── helpers/                     # Helper functions
│   │   ├── formHelpers.js           # Form utilities
│   │   ├── placeholderHelpers.js    # Placeholder helpers
│   │   ├── landTypeProcessor.js     # Land type processing
│   │   ├── otherHelpers.js          # Other utilities
│   │   ├── dateVnLegalFormat.js     # VN date format
│   │   └── configWizard.js          # Config wizard
│   │
│   └── styles/                      # CSS styles
│       └── formReorderMode.css      # Reorder mode styles
│
├── scripts/                         # Background scripts
│   ├── ocrService.js                # OCR service
│   └── vie.traineddata              # Tesseract Vietnamese data
│
├── templates/                       # Word templates (100+ files)
│   ├── Chuyển Nhượng-Tặng cho/
│   ├── Thừa kế/
│   ├── Cấp GCN/
│   └── ... (nhiều thư mục khác)
│
├── installer/                       # Installer files
│   ├── installer.nsi                # NSIS script
│   ├── license-check.nsh            # License check
│   ├── header.bmp                   # Installer header
│   └── wizard.bmp                   # Installer wizard
│
├── index.html                       # Main HTML
├── style.css                        # Main CSS
└── build-installer.js               # Build script
```

### 3. Thống kê mã nguồn

- **Tổng số files**: 100+ files
- **Tổng số dòng code**: ~20,000+ lines JavaScript
- **Main process**: ~5,000 lines
- **Renderer process**: ~15,000 lines
- **Config files**: ~3,000 lines JSON
- **Số lượng modules**: 50+ modules
- **Số lượng handlers**: 70+ handlers

---

## IV. CẤU TẠO KỸ THUẬT

### 1. Công nghệ sử dụng

#### A. Core Technologies
- **Electron** v38.2.2 - Desktop framework
- **Node.js** - Backend runtime
- **JavaScript ES6+** - Programming language
- **HTML5/CSS3** - UI markup

#### B. Document Processing (4 libraries)
- **docxtemplater** v3.66.7 - Word template engine
- **pizzip** v3.2.0 - ZIP handling
- **mammoth** v1.8.0 - Word to HTML converter
- **@xmldom/xmldom** v0.8.11 - XML parser

#### C. Database & Storage (1 library)
- **better-sqlite3** v12.9.0 - SQLite database

#### D. OCR & Image Processing (2 libraries)
- **tesseract.js** v7.0.0 - OCR engine
- **sharp** v0.34.5 - Image processing

#### E. Excel Processing (2 libraries)
- **exceljs** v4.4.0 - Excel read/write
- **xlsx** v0.18.5 - Excel parser

#### F. UI Components (2 libraries)
- **flatpickr** v4.6.13 - Date picker
- **angular-expressions** v1.5.1 - Expression parser

#### G. Build Tools (2 libraries)
- **electron-builder** v24.13.3 - Build tool
- **electron-rebuild** v3.2.9 - Native rebuild

**Tổng cộng**: 16 thư viện mã nguồn mở (tất cả đều cho phép sử dụng thương mại)

### 2. Thuật toán độc đáo

#### A. Land Type Auto-Sync (3 variants)
```javascript
// Thuật toán sync 2 chiều giữa 3 formats
Basic: "ONT+CLN"
  ↕ (bi-directional sync)
Size: "ONT|500;CLN|1000"
  ↕ (bi-directional sync)
Detail: "ONT|Địa điểm|500;CLN|Vườn|1000"

// Đặc biệt: Giữ nguyên vị trí khi sync từ Detail
```

#### B. Session Storage Merge (3 strategies)
```javascript
// So sánh dữ liệu cũ và mới
if (identical) → "IDENTICAL" → Không tạo bản ghi mới
else if (only_additions) → "ONLY_ADDITIONS" → Merge vào cũ
else → "HAS_CHANGES" → Tạo bản ghi mới với timestamp
```

#### C. Fuzzy Matching (Data Suggestion)
```javascript
// Tính similarity score
if (exact_match) → 100%
else if (contains) → 80%
else if (word_matching) → 60-70%
// Chỉ hiển thị kết quả >= 80%
```

#### D. Cleanup System (Disposer Bags)
```javascript
// Tránh memory leaks
DisposerBag {
  add(listener) → disposers.push(cleanup_function)
  dispose() → disposers.forEach(fn => fn())
}
// Auto-cleanup khi component unmount
```

### 3. Cơ sở dữ liệu

#### SQLite Schema
```sql
-- Profiles table
CREATE TABLE profiles (
  id INTEGER PRIMARY KEY,
  commune TEXT,
  profile TEXT,
  created_at INTEGER,
  updated_at INTEGER,
  metadata TEXT
);

-- Sessions table (file-based JSON)
{
  "MEN1_20260526_143022": {
    "Name": "Nguyễn Văn A",
    "CCCD": "001234567890",
    ...
  },
  "INFO1_20260526_143025": {
    "GCN_so": "ABC123",
    "TDS": "100",
    ...
  }
}
```

---

## V. TÍNH NĂNG ĐỘC ĐÁO

### 1. Hệ thống địa chỉ 4 cấp với editable dropdown
- Cấp 4 (Thôn/Xóm) cho phép nhập thủ công
- Cascading select tự động
- 63 tỉnh thành đầy đủ

### 2. Land type auto-sync giữa 3 formats
- Bi-directional sync
- Location preservation
- Smart conversion

### 3. Session Storage với 3 merge strategies
- Entity detection
- Cross-profile reference
- Versioned keys

### 4. OCR tiếng Việt offline
- Tesseract.js với trained data
- Image preprocessing
- Auto-fill form

### 5. Smart data suggestions
- Fuzzy matching (80%+)
- Cross-profile search
- BCN/BNCN auto-detection

### 6. Cleanup system
- Disposer Bags pattern
- Auto-cleanup listeners
- Memory leak prevention

### 7. 20+ input field types
- Custom UI cho từng loại
- Validation riêng
- Event handlers riêng

---

## VI. PHẠM VI ỨNG DỤNG

### 1. Đối tượng sử dụng
- Văn phòng công chứng
- Văn phòng đăng ký đất đai
- Phòng Tài nguyên và Môi trường
- Trung tâm hành chính công
- Các tổ chức/cá nhân làm dịch vụ địa chính

### 2. Lĩnh vực áp dụng
- Địa chính (chính)
- Pháp lý (phụ)
- Hành chính công (phụ)

### 3. Quy mô triển khai
- Desktop application (single-user)
- Offline operation (100%)
- Local data storage
- No internet required

---

## VII. GIÁ TRỊ SÁNG TẠO

### 1. Về mặt kỹ thuật
✅ Thuật toán land type sync 3 variants (độc đáo)
✅ Session storage với 3 merge strategies (thông minh)
✅ Fuzzy matching với BCN/BNCN detection (sáng tạo)
✅ Cleanup system với Disposer Bags (tối ưu)
✅ Địa chỉ 4 cấp với editable dropdown (linh hoạt)

### 2. Về mặt nghiệp vụ
✅ Tự động hóa quy trình tạo văn bản địa chính
✅ Tái sử dụng dữ liệu thông minh
✅ OCR quét CCCD tiếng Việt offline
✅ Quản lý hồ sơ đa cấp
✅ Tính giá đất/đo đạc tự động

### 3. Về mặt người dùng
✅ Giao diện thân thiện, dễ sử dụng
✅ Tốc độ xử lý nhanh (< 5s xuất file)
✅ Không cần internet (100% offline)
✅ Dark mode bảo vệ mắt
✅ Keyboard shortcuts tăng năng suất

---

## VIII. KẾT LUẬN

**TheWord v10.6.0** là một phần mềm ứng dụng hoàn chỉnh với:
- **20+ chức năng** tự động hóa quy trình địa chính
- **50+ modules** được tổ chức khoa học
- **20,000+ dòng code** JavaScript chất lượng cao
- **16 thư viện** mã nguồn mở (hợp pháp)
- **7 thuật toán độc đáo** sáng tạo
- **100% offline** operation

Phần mềm thể hiện sự sáng tạo cao trong việc kết hợp công nghệ hiện đại với nghiệp vụ địa chính Việt Nam, mang lại giá trị thực tiễn cho người sử dụng.

---

**Tài liệu này phục vụ cho mục đích đăng ký bản quyền tác phẩm phần mềm tại Việt Nam.**
