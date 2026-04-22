# Luồng hoạt động của historyLoader.js

## Tổng quan
`historyLoader.js` cho phép người dùng tái sử dụng dữ liệu từ các lần xuất Word trước đó bằng cách load lại các nhóm dữ liệu (groups) đã được lưu trong session storage.

## Cấu trúc dữ liệu

### 1. Profile Metadata Structure
```javascript
{
  "theword_profiles_metadata": {
    "Xã Ea Kar": {
      "Hồ sơ 1": {
        "createdAt": 1713600000000,
        "lastUsed": 1713600000000,
        "wordFiles": {
          "HĐ chuyển nhượng.docx": {
            "MEN1": "MEN1_20260420_092322",
            "LEGAL": "LEGAL_20260420_092322",
            "INFO": "INFO_20260420_092322",
            "ASSET": "ASSET_20260420_102641",
            "CONTRACT": "CONTRACT_20260420_105312"
          },
          "Giấy ủy quyền.docx": {
            "HOME": "HOME_20260421_135757"
          }
        }
      }
    }
  }
}
```

### 2. Group Mappings
`groupMappings` là một object map giữa:
- **Key**: Subgroup ID (ví dụ: "MEN1", "LEGAL", "INFO")
- **Value**: Saved group key với timestamp (ví dụ: "MEN1_20260420_092322")

## Luồng hoạt động chi tiết

### A. Khi xuất Word (Export)

#### 1. Thu thập dữ liệu (previewHandler.js)
```javascript
// Bước 1: Xác định các subgroups đang hiển thị
const visibleSubgroups = window.visibleSubgroups; // Set(['MEN1', 'LEGAL', 'INFO'])

// Bước 2: Lọc các subgroups thực sự được sử dụng
const usedGroupPrefixes = new Set();
// Duyệt qua formData để tìm các field có giá trị
// Thêm group prefix tương ứng vào usedGroupPrefixes

// Bước 3: Tạo groupMappings
const groupMappings = {};
visibleSubgroups.forEach(subgroupId => {
  // Bỏ qua localStorage subgroups
  if (localStorageSubgroups.has(subgroupId)) return;
  
  // Bỏ qua subgroups không được sử dụng
  if (!usedGroupPrefixes.has(subgroupId)) return;
  
  // Tìm saved group key tương ứng
  let matchedGroupKey = null;
  
  // Cách 1: Từ subgroupToSavedGroupKeyMap
  if (subgroupToSavedGroupKeyMap.has(subgroupId)) {
    matchedGroupKey = subgroupToSavedGroupKeyMap.get(subgroupId);
  }
  
  // Cách 2: Tìm trong profileData theo base key
  else {
    const candidates = [];
    for (const [savedGroupKey, savedGroupData] of Object.entries(profileData)) {
      const baseGroupKey = savedGroupKey.replace(/_\d{8}_\d{6,9}$/, '');
      if (baseGroupKey === subgroupId) {
        candidates.push(savedGroupKey);
      }
    }
    
    // Sắp xếp theo timestamp (mới nhất trước)
    if (candidates.length > 0) {
      candidates.sort((a, b) => {
        const timestampA = a.match(/_(\d{8}_\d{6,9})$/)?.[1] || '';
        const timestampB = b.match(/_(\d{8}_\d{6,9})$/)?.[1] || '';
        return timestampB.localeCompare(timestampA);
      });
      matchedGroupKey = candidates[0];
    }
  }
  
  if (matchedGroupKey) {
    groupMappings[subgroupId] = matchedGroupKey;
  }
});
```

#### 2. Lưu vào metadata (profileManager.js)
```javascript
// Sau khi xuất Word thành công
if (Object.keys(groupMappings).length > 0) {
  window.profileManager.trackWordFileUsage(
    profileId.commune,        // "Xã Ea Kar"
    profileId.profile,        // "Hồ sơ 1"
    exportData.fileName,      // "HĐ chuyển nhượng.docx"
    groupMappings            // { MEN1: "MEN1_20260420_092322", ... }
  );
}

// Trong trackWordFileUsage:
function trackWordFileUsage(commune, profileName, wordFileName, groupMappings) {
  updateProfileMetadata(commune, profileName, false, wordFileName, groupMappings);
  
  // Clear cache để refresh UI
  if (window.clearBCNBNCNCache) {
    window.clearBCNBNCNCache();
  }
}

// Trong updateProfileMetadata:
function updateProfileMetadata(commune, profileName, isNewProfile, wordFileName, groupMappings) {
  const metadata = getProfileMetadata();
  
  if (!metadata[commune]) metadata[commune] = {};
  if (!metadata[commune][profileName]) {
    metadata[commune][profileName] = {
      createdAt: Date.now(),
      lastUsed: Date.now(),
      wordFiles: {}
    };
  }
  
  // Cập nhật wordFiles
  if (wordFileName && groupMappings) {
    if (!metadata[commune][profileName].wordFiles) {
      metadata[commune][profileName].wordFiles = {};
    }
    metadata[commune][profileName].wordFiles[wordFileName] = groupMappings;
  }
  
  // Lưu vào session storage
  window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
}
```

### B. Khi load lại dữ liệu (History Loader)

#### 1. Người dùng click nút "LỊCH SỬ"
```javascript
loadHistoryForCurrentFile() {
  // Lấy thông tin profile hiện tại
  const currentProfile = window.profileHelper?.getCurrentProfileInfo?.();
  // { commune: "Xã Ea Kar", profile: "Hồ sơ 1" }
  
  // Lấy file đang được chọn
  const currentFileName = window.mainAppInstance?.selectedFile;
  // "HĐ chuyển nhượng.docx"
  
  // Lấy metadata
  const metadata = window.profileManager?.getProfileMetadata();
  const profileMeta = metadata[commune]?.[profile];
  
  // Kiểm tra có wordFiles không
  if (!profileMeta || !profileMeta.wordFiles) {
    showWarning('Chưa có lịch sử xuất Word cho hồ sơ này');
    return;
  }
  
  // Lấy groupMappings cho file hiện tại
  const fileHistory = profileMeta.wordFiles[currentFileName];
  // { MEN1: "MEN1_20260420_092322", LEGAL: "LEGAL_20260420_092322", ... }
  
  if (!fileHistory) {
    showWarning(`Chưa có lịch sử xuất cho file: ${currentFileName}`);
    return;
  }
  
  // Load dữ liệu
  this.loadDataFromHistory(fileHistory, currentFileName);
}
```

#### 2. Load dữ liệu từ groupMappings
```javascript
async loadDataFromHistory(groupMappings, fileName) {
  // groupMappings = { MEN1: "MEN1_20260420_092322", LEGAL: "LEGAL_20260420_092322" }
  
  // Lấy profile data
  const allProfiles = window.profileManager?.getAllProfiles?.();
  const profileData = allProfiles[commune]?.[profile];
  // profileData = {
  //   "MEN1_20260420_092322": { Ten_MEN1: "Nguyễn Văn A", ... },
  //   "LEGAL_20260420_092322": { Ten_LEGAL: "Trần Thị B", ... }
  // }
  
  // Lấy config của file
  const selectedFile = window.currentTemplate?.selectedFile;
  const placeholders = selectedFile.placeholders;
  // placeholders = {
  //   placeholders: {
  //     MEN1: ["MEN1", "MEN11"],
  //     LEGAL: ["LEGAL"],
  //     INFO: ["INFO"]
  //   }
  // }
  
  // Xử lý từng group
  this.processGroupMappings(groupMappings, profileData, placeholders, fileName);
}
```

#### 3. Xử lý từng group mapping
```javascript
async processGroupMappings(groupMappings, profileData, currentConfig, fileName) {
  // Bước 1: Tạo map subgroup -> parent group (tab)
  const subgroupToGroupMap = {};
  for (const [groupKey, subgroups] of Object.entries(currentConfig.placeholders)) {
    if (Array.isArray(subgroups)) {
      subgroups.forEach(subgroup => {
        subgroupToGroupMap[subgroup] = groupKey;
      });
    }
  }
  // subgroupToGroupMap = { MEN1: "MEN1", MEN11: "MEN1", LEGAL: "LEGAL" }
  
  // Bước 2: Duyệt qua từng group trong groupMappings
  for (const [groupKey, groupId] of Object.entries(groupMappings)) {
    // groupKey = "MEN1", groupId = "MEN1_20260420_092322"
    
    // Lấy dữ liệu của group
    const groupData = profileData[groupId];
    if (!groupData) continue;
    
    // Tìm parent group (tab)
    const parentGroup = subgroupToGroupMap[groupKey];
    // parentGroup = "MEN1"
    
    // Chuyển sang tab tương ứng
    const targetBtn = document.querySelector(`.taskbar-btn[data-section="${parentGroup}"]`);
    targetBtn.click();
    
    // Đợi tab chuyển
    await new Promise(resolve => setTimeout(resolve, 50));
    
    // Tìm dropdown "Tái sử dụng" cho subgroup này
    const activeSection = document.querySelector('.form-section.active');
    const dropdowns = activeSection.querySelectorAll('.reuse-dropdown-menu');
    
    let targetDropdown = null;
    for (const dropdown of dropdowns) {
      const targetSubgroup = dropdown.getAttribute('data-target-subgroup');
      if (targetSubgroup === groupKey) {
        targetDropdown = dropdown;
        break;
      }
    }
    
    if (!targetDropdown) continue;
    
    // Tìm option có groupId tương ứng
    const options = targetDropdown.querySelectorAll('.reuse-option');
    let targetOption = null;
    
    for (const option of options) {
      const value = option.getAttribute('data-value');
      // value format: "fileName|groupKey"
      if (value && value.includes(groupId)) {
        targetOption = option;
        break;
      }
    }
    
    if (!targetOption) continue;
    
    // Click vào option để trigger reuse logic
    targetOption.click();
    
    // Đợi trước khi xử lý group tiếp theo
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  
  // Bước 3: Re-setup inputs để cập nhật display
  if (window.reSetupAllInputs) {
    setTimeout(() => {
      window.reSetupAllInputs();
    }, 100);
  }
  
  showSuccess(`Đã load dữ liệu từ: ${fileName}`);
}
```

## Ví dụ cụ thể

### Tình huống
1. User đang ở hồ sơ "Xã Ea Kar / Hồ sơ 1"
2. User chọn file "HĐ chuyển nhượng.docx"
3. User đã xuất Word trước đó với các groups:
   - MEN1 → MEN1_20260420_092322
   - LEGAL → LEGAL_20260420_092322
   - INFO → INFO_20260420_092322

### Khi click "LỊCH SỬ"

1. **Lấy metadata**:
```javascript
metadata["Xã Ea Kar"]["Hồ sơ 1"].wordFiles["HĐ chuyển nhượng.docx"]
// Returns: { MEN1: "MEN1_20260420_092322", LEGAL: "LEGAL_20260420_092322", INFO: "INFO_20260420_092322" }
```

2. **Load dữ liệu từ profile**:
```javascript
profileData["MEN1_20260420_092322"]  // { Ten_MEN1: "Nguyễn Văn A", CCCD_MEN1: "001234567890" }
profileData["LEGAL_20260420_092322"] // { Ten_LEGAL: "Trần Thị B", CCCD_LEGAL: "009876543210" }
profileData["INFO_20260420_092322"]  // { Dia_chi: "123 Đường ABC" }
```

3. **Tự động fill form**:
   - Chuyển sang tab "MEN1"
   - Tìm dropdown "Tái sử dụng" cho MEN1
   - Click vào option có value chứa "MEN1_20260420_092322"
   - Lặp lại cho LEGAL và INFO

## Lợi ích

1. **Tiết kiệm thời gian**: Không cần nhập lại dữ liệu đã từng sử dụng
2. **Tính nhất quán**: Đảm bảo dữ liệu giống với lần xuất trước
3. **Dễ sử dụng**: Chỉ cần 1 click để load lại toàn bộ dữ liệu
4. **Theo dõi lịch sử**: Biết được file nào đã xuất với dữ liệu nào

## Lưu ý kỹ thuật

1. **Timestamp format**: `YYYYMMDD_HHMMSS` hoặc `YYYYMMDD_HHMMSSMMM`
2. **Group key format**: `{BASE_KEY}_{TIMESTAMP}` (ví dụ: `MEN1_20260420_092322`)
3. **Storage location**: Session storage với key `theword_profiles_metadata`
4. **Cache clearing**: Sau khi update metadata, cần clear cache để refresh UI
5. **Tab switching**: Cần đợi 50ms sau mỗi lần chuyển tab để đảm bảo DOM đã render
