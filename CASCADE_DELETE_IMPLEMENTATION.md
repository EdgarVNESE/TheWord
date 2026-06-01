# Cascade Delete & Edit Source Data Implementation

## Tổng quan
1. **Cascade Delete**: Khi xóa một data group gốc (source), tất cả các data group được tạo từ nó (derived data) sẽ tự động bị xóa theo.
2. **Edit Source Data**: Khi chỉnh sửa một derived data, hệ thống sẽ tự động chỉnh sửa data gốc thay vì tạo bản sao riêng.

## Cơ chế hoạt động

### 1. Cấu trúc dữ liệu
- **Data gốc**: Dữ liệu bình thường, ví dụ:
  ```json
  {
    "Name": "Nguyễn Văn A",
    "CCCD": "123456789",
    ...
  }
  ```
  Group key: `MEN11_20260522_073906`

- **Derived data**: Dữ liệu được tạo từ data suggestion, có cấu trúc:
  ```json
  {
    "fromProfile": {
      "commune": "Xã Ea Kar",
      "profile": "Hồ sơ 1"
    },
    "sourceGroup": "MEN11_20260522_073906"
  }
  ```
  Group key: `MEN1_20260522_112320`

### 2. Luồng xử lý cascade delete

#### Backend (database.js)
1. Tìm tất cả data groups trong database
2. Parse JSON của mỗi data group
3. Kiểm tra nếu có `fromProfile` và `sourceGroup` trỏ đến data group đang xóa
4. Xóa tất cả derived data groups trước
5. Xóa data group gốc
6. Trả về kết quả với số lượng cascade deleted

```javascript
// Trong database.js
deleteDataGroup(communeName, profileName, groupKey) {
  // 1. Tìm tất cả derived groups
  const allDataGroups = findDerivedStmt.all();
  const derivedGroups = [];
  
  allDataGroups.forEach(row => {
    const data = JSON.parse(row.data);
    if (data.fromProfile?.commune === communeName && 
        data.fromProfile?.profile === profileName && 
        data.sourceGroup === groupKey) {
      derivedGroups.push(row);
    }
  });
  
  // 2. Xóa derived groups
  derivedGroups.forEach(derived => {
    deleteStmt.run(derived.id);
  });
  
  // 3. Xóa source group
  stmt.run(profile.id, groupKey);
  
  return { success: true, cascadeDeleted: derivedGroups.length };
}
```

#### Frontend (profileManager.js)
1. Gọi backend để xóa (backend xử lý cascade delete)
2. Cập nhật cache frontend:
   - Xóa data group gốc khỏi cache
   - Tìm và xóa tất cả derived groups khỏi cache
3. Trả về kết quả với số lượng cascade deleted

```javascript
// Trong profileManager.js
async function deleteDataGroup(commune, profileName, groupKey) {
  // 1. Gọi backend
  const result = await window.ipcRenderer.invoke('delete-data-group', ...);
  
  // 2. Cập nhật cache
  delete profileData[groupKey];
  
  // 3. Tìm và xóa derived groups trong cache
  Object.keys(profiles).forEach(c => {
    Object.keys(profiles[c]).forEach(p => {
      Object.keys(profiles[c][p]).forEach(gKey => {
        const gData = profiles[c][p][gKey];
        if (gData.fromProfile?.commune === commune && 
            gData.fromProfile?.profile === profileName && 
            gData.sourceGroup === groupKey) {
          delete profiles[c][p][gKey];
        }
      });
    });
  });
  
  return { success: true, cascadeDeleted: result.cascadeDeleted };
}
```

#### UI (genericFormHandler.js)
Hiển thị thông báo với số lượng data đã xóa:

```javascript
const result = await window.profileManager.deleteDataGroup(...);
if (result.success) {
  let message = `Đã xóa ${displayName}`;
  if (result.cascadeDeleted > 0) {
    message += ` và ${result.cascadeDeleted} dữ liệu liên quan`;
  }
  showSuccess(message);
}
```

## Các file đã thay đổi

1. **d:\TheWord\logic\database.js**
   - Cập nhật `deleteDataGroup()` để tìm và xóa derived groups

2. **d:\TheWord\logic\storageAdapter.js**
   - Cập nhật `deleteDataGroup()` để truyền `cascadeDeleted` count

3. **d:\TheWord\renderer\core\profileManager.js**
   - Cập nhật `deleteDataGroup()` để xử lý cascade delete trong cache

4. **d:\TheWord\renderer\handlers\genericFormHandler.js**
   - Cập nhật UI để hiển thị thông báo cascade delete

## Ví dụ sử dụng

### Trường hợp 1: Xóa data gốc
```
Profile: Xã Ea Kar / Hồ sơ 1
Data gốc: MEN11_20260522_073906 (Nguyễn Văn A)

Derived data:
- Xã Ea Kar / Hồ sơ 1 / MEN1_20260522_112320
- Xã Ea Kar / Hồ sơ 2 / MEN2_20260522_113000

Khi xóa MEN11_20260522_073906:
✅ Xóa MEN11_20260522_073906
✅ Cascade xóa MEN1_20260522_112320
✅ Cascade xóa MEN2_20260522_113000

Thông báo: "Đã xóa Nguyễn Văn A (MEN11_20260522_073906) và 2 dữ liệu liên quan"
```

### Trường hợp 2: Xóa derived data
```
Profile: Xã Ea Kar / Hồ sơ 1
Derived data: MEN1_20260522_112320

Khi xóa MEN1_20260522_112320:
✅ Xóa MEN1_20260522_112320
❌ KHÔNG xóa data gốc MEN11_20260522_073906

Thông báo: "Đã xóa MEN1_20260522_112320"
```

## Lưu ý
- Cascade delete chỉ áp dụng khi xóa data gốc (source)
- Xóa derived data KHÔNG ảnh hưởng đến data gốc
- Cascade delete hoạt động cross-profile (có thể xóa data ở profile khác)
- Backend và frontend đều xử lý cascade delete để đảm bảo đồng bộ

---

## 2. Edit Source Data (Chỉnh sửa dữ liệu gốc)

### Cơ chế
Khi người dùng bấm nút "Chỉnh sửa" (✏️) trên một derived data, hệ thống sẽ:
1. Phát hiện đây là derived data (có `fromProfile` và `sourceGroup`)
2. Tự động load data gốc từ profile gốc
3. Hiển thị cảnh báo cho user biết đang chỉnh sửa data gốc
4. Khi lưu, cập nhật vào data gốc thay vì derived data
5. Tất cả derived data sẽ tự động phản ánh thay đổi (vì chúng chỉ là reference)

### Luồng xử lý

#### File: reuseDataEditor.js

**1. Load Data (`loadDataFromDatabase`)**
```javascript
async loadDataFromDatabase() {
  const groupData = window.sessionStorageManager?.getMenGroupData?.(
    this.currentFileName, 
    this.currentGroupKey
  );
  
  // Kiểm tra nếu là derived data
  if (groupData.fromProfile && groupData.sourceGroup) {
    // Load data gốc
    const sourceCommune = groupData.fromProfile.commune;
    const sourceProfile = groupData.fromProfile.profile;
    const sourceGroupKey = groupData.sourceGroup;
    
    const sourceProfileData = window.profileManager?.getProfileData?.(
      sourceCommune, 
      sourceProfile
    );
    
    // Lưu thông tin source để dùng khi save
    this.sourceInfo = {
      commune: sourceCommune,
      profile: sourceProfile,
      groupKey: sourceGroupKey
    };
    
    // Load data gốc
    this.currentData = JSON.parse(JSON.stringify(
      sourceProfileData[sourceGroupKey]
    ));
    
    // Hiển thị thông báo
    showInfo(`Đang chỉnh sửa dữ liệu gốc từ: ${sourceCommune} - ${sourceProfile}`);
  } else {
    // Data gốc, xử lý bình thường
    this.sourceInfo = null;
    this.currentData = JSON.parse(JSON.stringify(groupData));
  }
}
```

**2. Hiển thị UI (`openEditor`)**
```javascript
async openEditor(fileName, groupKey) {
  await this.loadDataFromDatabase();
  
  if (this.sourceInfo) {
    // Hiển thị cảnh báo trong modal
    fileNameEl.innerHTML = `
      <div>
        <div>${fileName}</div>
        <div style="color: #f59e0b;">
          ⚠️ Đang chỉnh sửa dữ liệu gốc: 
          ${this.sourceInfo.commune} - ${this.sourceInfo.profile}
        </div>
        <div style="color: #64748b; font-size: 0.75rem;">
          Thay đổi sẽ ảnh hưởng đến tất cả dữ liệu liên quan
        </div>
      </div>
    `;
  }
}
```

**3. Lưu dữ liệu (`handleSave`)**
```javascript
async handleSave() {
  const newData = this.collectFormData();
  
  // Xác định target để save
  let targetCommune, targetProfile, targetGroupKey;
  
  if (this.sourceInfo) {
    // Save vào data gốc
    targetCommune = this.sourceInfo.commune;
    targetProfile = this.sourceInfo.profile;
    targetGroupKey = this.sourceInfo.groupKey;
  } else {
    // Save vào data hiện tại
    const selectedProfileId = window.profileManager?.getSelectedProfileId?.();
    targetCommune = selectedProfileId.commune;
    targetProfile = selectedProfileId.profile;
    targetGroupKey = this.currentGroupKey;
  }
  
  // Lưu vào target
  const profileData = window.profileManager?.getProfileData?.(
    targetCommune, 
    targetProfile
  );
  profileData[targetGroupKey] = mergedData;
  
  await window.profileManager?.saveToProfile?.(
    targetCommune, 
    targetProfile, 
    profileData
  );
  
  if (this.sourceInfo) {
    showSuccess(`Đã cập nhật dữ liệu gốc thành công!
      Tất cả dữ liệu liên quan sẽ được cập nhật tự động.`);
  }
}
```

### Ví dụ sử dụng

#### Trường hợp 1: Chỉnh sửa derived data
```
Profile hiện tại: Xã Ea Kar / Hồ sơ 2
Derived data: MEN2_20260522_113000
  - fromProfile: { commune: "Xã Ea Kar", profile: "Hồ sơ 1" }
  - sourceGroup: "MEN11_20260522_073906"

Khi bấm nút "Chỉnh sửa":
1. ✅ Phát hiện đây là derived data
2. ✅ Load data gốc từ: Xã Ea Kar / Hồ sơ 1 / MEN11_20260522_073906
3. ✅ Hiển thị cảnh báo: "⚠️ Đang chỉnh sửa dữ liệu gốc"
4. ✅ User chỉnh sửa và lưu
5. ✅ Cập nhật vào MEN11_20260522_073906 (data gốc)
6. ✅ Tất cả derived data tự động phản ánh thay đổi

Kết quả:
- MEN11_20260522_073906 (gốc): ✅ Đã cập nhật
- MEN1_20260522_112320 (derived): ✅ Tự động cập nhật (vì reference)
- MEN2_20260522_113000 (derived): ✅ Tự động cập nhật (vì reference)
```

#### Trường hợp 2: Chỉnh sửa data gốc
```
Profile hiện tại: Xã Ea Kar / Hồ sơ 1
Data gốc: MEN11_20260522_073906

Khi bấm nút "Chỉnh sửa":
1. ✅ Phát hiện đây là data gốc
2. ✅ Load data bình thường
3. ✅ KHÔNG hiển thị cảnh báo
4. ✅ User chỉnh sửa và lưu
5. ✅ Cập nhật vào MEN11_20260522_073906

Kết quả:
- MEN11_20260522_073906 (gốc): ✅ Đã cập nhật
- Tất cả derived data: ✅ Tự động phản ánh thay đổi
```

### UI/UX

**Modal Header khi chỉnh sửa derived data:**
```
┌─────────────────────────────────────────────┐
│ ✏️ Chỉnh sửa dữ liệu                    ✕  │
├─────────────────────────────────────────────┤
│ Hồ sơ: Hồ sơ 2                              │
│ ⚠️ Đang chỉnh sửa dữ liệu gốc:              │
│    Xã Ea Kar - Hồ sơ 1                      │
│ Thay đổi sẽ ảnh hưởng đến tất cả dữ liệu    │
│ liên quan                                    │
└─────────────────────────────────────────────┘
```

**Thông báo khi lưu thành công:**
```
✅ Đã cập nhật dữ liệu gốc thành công!
   Tất cả dữ liệu liên quan sẽ được cập nhật tự động.
```

## Lợi ích

### 1. Cascade Delete
- ✅ Tự động dọn dẹp dữ liệu không còn dùng
- ✅ Tránh orphaned data (dữ liệu mồ côi)
- ✅ Đảm bảo tính toàn vẹn dữ liệu

### 2. Edit Source Data
- ✅ Cập nhật một lần, áp dụng cho tất cả
- ✅ Tránh tạo bản sao không đồng bộ
- ✅ User biết rõ đang chỉnh sửa data gốc
- ✅ Đảm bảo consistency across profiles

## Các file đã thay đổi

### Cascade Delete
1. **d:\TheWord\logic\database.js** - Backend cascade delete
2. **d:\TheWord\logic\storageAdapter.js** - Truyền cascade count
3. **d:\TheWord\renderer\core\profileManager.js** - Frontend cascade delete
4. **d:\TheWord\renderer\handlers\genericFormHandler.js** - UI thông báo

### Edit Source Data
5. **d:\TheWord\renderer\handlers\reuseDataEditor.js** - Load và save vào data gốc
