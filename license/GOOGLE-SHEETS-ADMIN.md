# 🌐 Google Sheets Admin Page (FREE & FOREVER)

## Tại Sao Dùng Google Sheets?

✅ **Free vĩnh viễn** - Không tốn tiền hosting
✅ **Sống lâu** - Google host, không bao giờ down
✅ **Share dễ dàng** - Chia sẻ quyền cho Gmail khác
✅ **Có API** - Google Apps Script tạo web endpoint
✅ **Không cần code** - Setup trong 5 phút
✅ **Auto backup** - Google tự động backup

## Bước 1: Tạo Google Sheet

1. Truy cập: https://sheets.google.com
2. Tạo sheet mới, đặt tên: **TheWord Activations**
3. Đổi tên sheet thành: **Activations**

### Sheet "Activations" - Cột như sau:

| A | B | C | D | E |
|---|---|---|---|---|
| **Machine ID** | **Activation Key** | **Created Date** | **Status** | **Notes** |
| ABC123DEF456 | | 2026-01-14 | pending | |
| XYZ789GHI012 | BBBB-CCCC-DDDD-EEEE | 2026-01-14 | active | Đã active |

**Lưu ý:**
- Row 1 là header (in đậm)
- Machine ID ở cột A (tự động từ installer)
- Activation Key ở cột B (admin tạo khi active)
- Status có 3 giá trị:
  - `pending` - Chờ admin active
  - `active` - Đã active, cho phép cài
  - `revoked` - Đã thu hồi

## Bước 2: Tạo Google Apps Script

1. Trong Google Sheet, click **Extensions** → **Apps Script**
2. Xóa code mẫu
3. Copy paste code dưới đây:

```javascript
// ============================================
// THEWORD ACTIVATION API - GOOGLE APPS SCRIPT
// ============================================

// API Endpoint - Xử lý cả check và register
function doGet(e) {
  try {
    const action = e.parameter.action || 'check';
    const machineId = e.parameter.machine_id || '';
    const key = e.parameter.key || '';
    
    if (!machineId) {
      return ContentService.createTextOutput('0');
    }
    
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Activations');
    
    // Action: register - User gửi Machine ID lên
    if (action === 'register') {
      return registerMachine(sheet, machineId);
    }
    
    // Action: check - Kiểm tra activation
    if (action === 'check') {
      return checkActivation(sheet, machineId, key);
    }
    
    return ContentService.createTextOutput('0');
    
  } catch (error) {
    Logger.log('Error: ' + error);
    return ContentService.createTextOutput('0');
  }
}

// Function: Register machine ID
function registerMachine(sheet, machineId) {
  const data = sheet.getDataRange().getValues();
  
  // Check xem machine ID đã tồn tại chưa
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === machineId) {
      // Đã tồn tại - trả về status
      const status = data[i][3];
      if (status === 'active') {
        return ContentService.createTextOutput('active'); // Đã active
      } else if (status === 'pending') {
        return ContentService.createTextOutput('pending'); // Đang chờ
      } else {
        return ContentService.createTextOutput('revoked'); // Bị thu hồi
      }
    }
  }
  
  // Chưa tồn tại - tìm row trống đầu tiên hoặc thêm vào cuối
  const date = new Date().toISOString().split('T')[0];
  let emptyRow = -1;
  
  // Tìm row trống đầu tiên (bỏ qua header row 1)
  for (let i = 1; i < data.length; i++) {
    if (!data[i][0] || data[i][0] === '') {
      emptyRow = i + 1; // +1 vì array index bắt đầu từ 0, row bắt đầu từ 1
      break;
    }
  }
  
  if (emptyRow > 0) {
    // Có row trống - ghi vào row đó
    sheet.getRange(emptyRow, 1, 1, 5).setValues([[machineId, '', date, 'pending', '']]);
  } else {
    // Không có row trống - thêm vào cuối
    sheet.appendRow([machineId, '', date, 'pending', '']);
  }
  
  return ContentService.createTextOutput('pending'); // Đã gửi, chờ admin
}

// Function: Check activation
function checkActivation(sheet, machineId, key) {
  if (!key) {
    return ContentService.createTextOutput('0');
  }
  
  const data = sheet.getDataRange().getValues();
  
  // Check activation (bỏ qua header row 1)
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const rowMachineId = row[0];  // Column A - Machine ID
    const rowKey = row[1];         // Column B - Activation Key
    const rowStatus = row[3];      // Column D - Status
    
    if (rowMachineId === machineId && rowKey === key && rowStatus === 'active') {
      return ContentService.createTextOutput('1'); // OK - Cho phép cài
    }
  }
  
  // Not found or not active
  return ContentService.createTextOutput('0'); // Fail - Không cho cài
}

// Function để tạo menu custom (tự động chạy khi mở sheet)
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('🔐 TheWord')
    .addItem('✅ Active Machine', 'showActiveDialog')
    .addItem('📊 Thống Kê', 'showStats')
    .addItem('🔗 Lấy API URL', 'showApiUrl')
    .addToUi();
}

// Nếu menu không hiện, chạy function này 1 lần trong Apps Script
function setupMenu() {
  onOpen();
}

// Dialog active machine
function showActiveDialog() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Activations');
  const data = sheet.getDataRange().getValues();
  
  // Đếm số pending
  let pendingList = [];
  for (let i = 1; i < data.length; i++) {
    if (data[i][3] === 'pending') {
      pendingList.push((i + 1) + '. ' + data[i][0]); // Row number + Machine ID
    }
  }
  
  if (pendingList.length === 0) {
    ui.alert('Không có machine nào đang chờ active!');
    return;
  }
  
  const result = ui.prompt(
    'Active Machine',
    'Danh sách pending:\n' + pendingList.join('\n') + '\n\nNhập số thứ tự để active:',
    ui.ButtonSet.OK_CANCEL
  );
  
  if (result.getSelectedButton() !== ui.Button.OK) return;
  
  const rowNum = parseInt(result.getResponseText());
  if (isNaN(rowNum) || rowNum < 2 || rowNum > data.length) {
    ui.alert('Số thứ tự không hợp lệ!');
    return;
  }
  
  // Tạo key và active
  const key = generateKey();
  sheet.getRange(rowNum, 2).setValue(key); // Column B - Key
  sheet.getRange(rowNum, 4).setValue('active'); // Column D - Status
  
  ui.alert(
    '✅ Thành công!',
    'Machine ID: ' + data[rowNum - 1][0] + '\n' +
    'Activation Key: ' + key + '\n\n' +
    'Gửi key này cho user.',
    ui.ButtonSet.OK
  );
}

// Tạo activation key ngẫu nhiên
function generateKey() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let key = '';
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      key += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    if (i < 3) key += '-';
  }
  return key;
}

// Hiển thị thống kê
function showStats() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Activations');
  const data = sheet.getDataRange().getValues();
  
  let totalPending = 0;
  let totalActive = 0;
  let totalRevoked = 0;
  
  for (let i = 1; i < data.length; i++) {
    if (data[i][3] === 'pending') totalPending++;
    if (data[i][3] === 'active') totalActive++;
    if (data[i][3] === 'revoked') totalRevoked++;
  }
  
  const ui = SpreadsheetApp.getUi();
  ui.alert(
    '📊 Thống Kê',
    'Tổng số: ' + (data.length - 1) + '\n' +
    'Pending: ' + totalPending + '\n' +
    'Active: ' + totalActive + '\n' +
    'Revoked: ' + totalRevoked,
    ui.ButtonSet.OK
  );
}

// Hiển thị API URL
function showApiUrl() {
  const url = ScriptApp.getService().getUrl();
  const ui = SpreadsheetApp.getUi();
  ui.alert(
    '🔗 API URL',
    'Copy URL này vào installer:\n\n' + url + '\n\n' +
    'Test register:\n' + url + '?action=register&machine_id=TEST\n\n' +
    'Test check:\n' + url + '?action=check&machine_id=TEST&key=TEST',
    ui.ButtonSet.OK
  );
}
```

4. Click **Save** (💾 icon góc trên)
5. Đặt tên project: **TheWord Activation API**
6. **Đóng tab Apps Script** và quay lại Google Sheet
7. **Refresh lại trang** (F5 hoặc Ctrl+R)
8. Sau vài giây, bạn sẽ thấy menu **🔐 TheWord** xuất hiện bên cạnh menu Help

**Nếu không thấy menu:**
- Quay lại Apps Script
- Click **Run** (▶️) → Chọn function **setupMenu**
- Click **Run** → Authorize nếu được hỏi
- Quay lại Sheet → Refresh → Menu sẽ xuất hiện

## Bước 3: Deploy Web App

1. Trong Apps Script editor, click **Deploy** (góc trên bên phải) → **New deployment**
2. Click biểu tượng ⚙️ (Settings/Select type) → Chọn **Web app**
3. Cấu hình:
   - **Description:** TheWord Activation API
   - **Execute as:** Me (your-email@gmail.com)
   - **Who has access:** Anyone (QUAN TRỌNG - phải chọn Anyone!)
4. Click **Deploy**
5. **QUAN TRỌNG:** Copy **Web app URL** 
   - URL dạng: `https://script.google.com/macros/s/AKfycbxxx.../exec`
   - Lưu URL này lại - cần dùng cho installer
6. Click **Done**

**Lưu ý:** Nếu lần đầu deploy, Google sẽ yêu cầu authorize:
- Click **Authorize access**
- Chọn Gmail account của bạn
- Click **Advanced** → **Go to TheWord Activation API (unsafe)**
- Click **Allow**

## Bước 4: Test API

### Test Register (User gửi Machine ID):
```
https://script.google.com/macros/s/AKfycbyquvaQTsEQO0wgcjOsrGtEfbs0qJZJipAZ3JQTXRKOwwjA3UMAIWwrElP9DAR3RokOPw/exec?action=register&machine_id=TEST123
```

Lần đầu trả về: `pending` (đã thêm vào sheet)
Lần sau trả về: `pending` (đã tồn tại)

### Kiểm tra Sheet:
1. Vào sheet **Activations**
2. Phải thấy row mới:

| A | B | C | D | E |
|---|---|---|---|---|
| TEST123 | | 2026-01-14 | pending | |

### Test Active:
1. Click menu **🔐 TheWord** → **✅ Active Machine**
2. Chọn số thứ tự (VD: 2)
3. Copy key được tạo (VD: `AAAA-BBBB-CCCC-DDDD`)

### Test Check (User nhập key):
```
https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec?action=check&machine_id=TEST123&key=AAAA-BBBB-CCCC-DDDD
```

Phải trả về: `1` ✅ (cho phép cài)

## Bước 5: Quy Trình Sử Dụng

### Quy Trình Tự Động:

1. **User chạy installer** 
   - Installer tự động gửi Machine ID lên Google Sheet
   - Machine ID được thêm vào sheet với status `pending`
   - User thấy thông báo: "Đã gửi yêu cầu kích hoạt. Vui lòng chờ admin."

2. **Admin nhận thông báo**
   - Vào Google Sheet → Thấy row mới với status `pending`
   - Click menu **🔐 TheWord** (ở thanh menu, bên cạnh Help)
   - Chọn **✅ Active Machine**
   - Popup hiện danh sách machines đang pending
   - Nhập số thứ tự (VD: 2) → Bấm OK
   - System tự động tạo key và đổi status thành `active`
   - Copy key từ popup

3. **Admin gửi key cho user**
   - Gửi key cho user (qua email/chat/Zalo)

4. **User nhập key**
   - User nhập key vào installer
   - Installer gọi API check
   - Nếu đúng → Cài đặt thành công ✅

### Vị Trí Menu "🔐 TheWord":

```
Google Sheet Menu Bar:
[File] [Edit] [View] [Insert] [Format] [Data] [Tools] [Extensions] [Help] [🔐 TheWord]
                                                                              ↑
                                                                         Menu này!
```

Khi click vào **🔐 TheWord**, sẽ thấy:
- ✅ Active Machine (active machine đang pending)
- 📊 Thống Kê (xem số liệu)
- 🔗 Lấy API URL (copy URL để dùng trong installer)

### Thu Hồi Activation:
1. Vào sheet **Activations**
2. Tìm row cần thu hồi
3. Đổi cột **D (Status)** từ `active` → `revoked`
4. Xong! User không thể cài lại nữa

## Bước 6: Share Quyền

### Share cho Gmail khác:
1. Click **Share** (góc trên bên phải)
2. Nhập email người cần share
3. Chọn quyền:
   - **Editor** - Có thể thêm/sửa/xóa activations
   - **Viewer** - Chỉ xem, không sửa
4. Click **Send**

### Lưu ý:
- Người được share có thể xem **toàn bộ** activations
- Nếu muốn hạn chế, dùng **Protected ranges**

## Bước 7: Cập Nhật TheWord Installer

Sửa file `installer/license-check.nsh`:

```nsh
; Thay URL này bằng Web app URL của bạn
inetc::get /SILENT /CAPTION "Kiểm tra kích hoạt..." \
  "https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec?machine_id=$MachineID&key=$ActivationKey" \
  "$TEMP\license_check.txt"
```

## Tính Năng Nâng Cao

### 1. Auto Email Notification
Thêm vào Apps Script:
```javascript
function sendEmailNotification(customerName, machineId, key) {
  MailApp.sendEmail({
    to: 'your-email@gmail.com',
    subject: 'New TheWord Activation',
    body: `Customer: ${customerName}\nMachine ID: ${machineId}\nKey: ${key}`
  });
}
```

### 2. Expiry Date
Thêm cột **Expiry Date** vào sheet, check trong `doGet()`:
```javascript
const expiryDate = new Date(row[5]); // Column F
if (expiryDate < new Date()) {
  return ContentService.createTextOutput('0'); // Expired
}
```

### 3. Rate Limiting
Thêm check số lần gọi API:
```javascript
function checkRateLimit(machineId) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Logs');
  const data = sheet.getDataRange().getValues();
  const now = new Date();
  const oneHourAgo = new Date(now - 60 * 60 * 1000);
  
  let count = 0;
  for (let i = 1; i < data.length; i++) {
    const logTime = new Date(data[i][0]);
    if (data[i][1] === machineId && logTime > oneHourAgo) {
      count++;
    }
  }
  
  return count < 10; // Max 10 requests/hour
}
```

### 4. Dashboard
Tạo sheet **Dashboard** với formulas:
```
Total Activations: =COUNTA(Activations!A:A)-1
Active: =COUNTIF(Activations!E:E,"active")
Revoked: =COUNTIF(Activations!E:E,"revoked")
Today's Checks: =COUNTIF(Logs!A:A,TODAY())
```

## Backup & Security

### Auto Backup
1. **File** → **Version history** → **See version history**
2. Google tự động backup mỗi khi có thay đổi
3. Có thể restore bất cứ lúc nào

### Security
- ✅ HTTPS mặc định (Google SSL)
- ✅ Không ai xem được sheet trừ khi bạn share
- ✅ API public nhưng chỉ trả về `1` hoặc `0`
- ✅ Không lộ thông tin khách hàng qua API
- ⚠️ Nên enable 2FA cho Gmail của bạn

## Troubleshooting

### API trả về lỗi HTML thay vì `1` hoặc `0`
- Check deployment: **Execute as** = Me
- Check deployment: **Who has access** = Anyone
- Redeploy: **Deploy** → **Manage deployments** → **Edit** → **Deploy**

### API không hoạt động
- Test trực tiếp URL trong browser
- Check sheet name: phải là **Activations** (đúng chính tả)
- Check column order: Machine ID ở cột B, Key ở cột C, Status ở cột E

### Không thấy menu "🔐 TheWord Admin"
- Refresh lại sheet
- Chạy function `onOpen()` trong Apps Script
- Check quyền: **Extensions** → **Apps Script** → **Run** → Authorize

## Ưu Điểm

✅ **Free vĩnh viễn** - Google không tính phí
✅ **Không giới hạn** - Unlimited activations
✅ **Sống lâu** - Google host, 99.9% uptime
✅ **Share dễ** - Chia sẻ quyền cho team
✅ **Backup tự động** - Version history
✅ **Không cần server** - Không cần biết DevOps
✅ **HTTPS mặc định** - Bảo mật
✅ **Mobile friendly** - Quản lý trên điện thoại

## Nhược Điểm

⚠️ **Giới hạn API calls** - 20,000 calls/day (đủ dùng)
⚠️ **Chậm hơn VPS** - ~1-2 giây response time
⚠️ **Phụ thuộc Google** - Nếu Google down thì down
⚠️ **Không custom domain** - URL dài và xấu

## Kết Luận

Đây là giải pháp **tốt nhất** cho bạn vì:
- Free vĩnh viễn
- Setup nhanh (5 phút)
- Không cần kiến thức server
- Share quyền dễ dàng
- Đủ tính năng cho admin page

Nếu sau này cần scale lớn, có thể migrate sang VPS/Cloud.
