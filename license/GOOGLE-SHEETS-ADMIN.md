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
2. Tạo sheet mới, đặt tên: Ví dụ: **TheWord Activations**
3. Đổi tên sheet thành: **Activations**

### Sheet "Activations" - Cột như sau:

|         A          |           B           |          C         |       D      |      E      |
|   **Machine ID**   |  **Activation Key**   |  **Created Date**  |  **Status**  |  **Notes**  |
|    ABC123DEF456    |                       |     2026-01-14     |    pending   |             |
|    XYZ789GHI012    |  BBBB-CCCC-DDDD-EEEE  |     2026-01-14     |    active    |  Đã active  |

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

function doGet(e) {
  try {
    const action = e.parameter.action || 'check';
    const machineId = e.parameter.machine_id || '';
    const key = e.parameter.key || '';
    
    if (!machineId) {return ContentService.createTextOutput('0');}
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Activations');
    if (action === 'register') {return registerMachine(sheet, machineId);}
    if (action === 'check') {return checkActivation(sheet, machineId, key);}
    
    return ContentService.createTextOutput('0');
    
  } catch (error) {
    Logger.log('Error: ' + error);
    return ContentService.createTextOutput('0');
  }
}

function registerMachine(sheet, machineId) {
  const data = sheet.getDataRange().getValues();
  
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === machineId) {
      const status = data[i][3];
      if (status === 'active') {
        return ContentService.createTextOutput('active');
      } else if (status === 'pending') {
        return ContentService.createTextOutput('pending');
      } else {
        return ContentService.createTextOutput('revoked');
      }
    }
  }
  
  const date = new Date().toISOString().split('T')[0];
  let emptyRow = -1;
  
  for (let i = 1; i < data.length; i++) {
    if (!data[i][0] || data[i][0] === '') {
      emptyRow = i + 1;
      break;
    }
  }
  
  if (emptyRow > 0) {
    sheet.getRange(emptyRow, 1, 1, 5).setValues([[machineId, '', date, 'pending', '']]);
  } else {
    sheet.appendRow([machineId, '', date, 'pending', '']);
  }
  return ContentService.createTextOutput('pending');
}

function checkActivation(sheet, machineId, key) {
  if (!key) {return ContentService.createTextOutput('0');}
  
  const data = sheet.getDataRange().getValues();
  
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const rowMachineId = row[0];
    const rowKey = row[1];
    const rowStatus = row[3];
    
    if (rowMachineId === machineId && rowKey === key && rowStatus === 'active') {
      return ContentService.createTextOutput('1');
    }
  }
  return ContentService.createTextOutput('0');
}

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('🔐 TheWord')
    .addItem('✅ Active Machine', 'showActiveDialog')
    .addItem('📊 Thống Kê', 'showStats')
    .addItem('🔗 Lấy API URL', 'showApiUrl')
    .addToUi();
}

function setupMenu() {onOpen();}

function showActiveDialog() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Activations');
  const data = sheet.getDataRange().getValues();
  
  let pendingList = [];
  for (let i = 1; i < data.length; i++) {
    if (data[i][3] === 'pending') {
      pendingList.push((i + 1) + '. ' + data[i][0]);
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
  
  const key = generateKey();
  sheet.getRange(rowNum, 2).setValue(key);
  sheet.getRange(rowNum, 4).setValue('active');
  
  ui.alert(
    '✅ Thành công!',
    'Machine ID: ' + data[rowNum - 1][0] + '\n' +
    'Activation Key: ' + key + '\n\n' +
    'Gửi key này cho user.',
    ui.ButtonSet.OK
  );
}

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

```

4. Bấm "CTRL + S"

## Bước 3: Deploy Web App

1. Trong Apps Script editor, click **Deploy** hoặc **Triền khai** (góc trên bên phải) → **New deployment** or **Tùy chọn triển khai mới**
2. Click biểu tượng ⚙️ (Settings/Select type) → Chọn **Web app** hoặc **Ứng dụng web**
3. Cấu hình:
   - **Description:**/ **Mô tả**: TheWord Activation API
   - **Execute as:** Me (your-email@gmail.com)
   - **Who has access:** Anyone hoặc Bất kỳ ai (QUAN TRỌNG - phải chọn Anyone hoặc Bất kỳ ai!)
4. Click **Deploy** or **Triền Khai**
5. Bấm **Authorrize access** or **Ủy quyền truy cập** 
6. một trang gg sẽ mở lên bấm chọn advanced -> Go to dự án không có tiêu đề -> Continue 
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

https://script.google.com/macros/s/.../exec?action=register&machine_id=TEST123

Lần đầu trả về: `pending` (đã thêm vào sheet)
Lần sau trả về: `pending` (đã tồn tại)

### Kiểm tra Sheet:
1. Vào sheet **Activations**
2. Phải thấy row mới:

|      A      |         B         |         C         |        D        |        E        |
|   TEST123   |                   |     2026-01-14    |     pending     |                 |

### Test Active:
1. Click menu **🔐 TheWord** → **✅ Active Machine**
2. Chọn số thứ tự (VD: 2)
3. Copy key được tạo (VD: `AAAA-BBBB-CCCC-DDDD`)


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
dòng 19 trong license-check.nsh
```