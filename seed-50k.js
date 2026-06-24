// Seed 50,000 fake profiles for performance testing
// Run: node seed-50k.js

const Database = require('./logic/database');
const path = require('path');

const TOTAL_PROFILES = 100000;
const dbPath = path.join(__dirname, 'theword.db');

console.log(`🔧 Seeding ${TOTAL_PROFILES.toLocaleString()} profiles into ${dbPath}`);
console.time('⏱️ Total seed time');

const db = new Database(dbPath);
db.createTables();

const communes = [
  'Ấp 1', 'Ấp 2', 'Ấp 3', 'Ấp 4', 'Ấp 5',
  'Bình Minh', 'Bình Thạnh', 'Bình Trung', 'Bình Hòa', 'Bình Đông',
  'Long Hòa', 'Long Phú', 'Long Thạnh', 'Long Bình', 'Long Điền',
  'Tân Hiệp', 'Tân Hưng', 'Tân Thành', 'Tân Phong', 'Tân Lợi',
  'An Hòa', 'An Phú', 'An Nhơn', 'An Lộc', 'An Thạnh',
  'Phú Hòa', 'Phú Thọ', 'Phú Mỹ', 'Phú Xuân', 'Phú Đông',
  'Hòa Bình', 'Hòa Hưng', 'Hòa Lạc', 'Hòa Thắng', 'Hòa Minh',
  'Vĩnh Hòa', 'Vĩnh Phú', 'Vĩnh Thạnh', 'Vĩnh Lộc', 'Vĩnh Trinh',
  'Trung Hòa', 'Trung Thành', 'Trung Phước', 'Trung An', 'Trung Hưng',
  'Nam Hòa', 'Nam Thắng', 'Nam Hưng', 'Nam Sơn', 'Nam Bình'
];

const firstNames = [
  'Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Võ', 'Đặng', 'Bùi',
  'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Trương', 'Văn', 'Phan', 'Trịnh',
  'Cao', 'Đinh', 'Bảo', 'Lưu', 'Tạ', 'Tô', 'Thái', 'Châu', 'Quách',
  'Phùng', 'Nghiêm', 'Đoàn', 'Vũ', 'Hà', 'Trang', 'Lâm', 'Mai', 'Phương'
];
const lastNames = [
  'Nam', 'Nữ', 'Hùng', 'Sơn', 'Trang', 'Huyền', 'Lâm', 'Liên', 'Oanh', 'Thảo',
  'Trung', 'Thắng', 'Hòa', 'Phúc', 'An', 'Bình', 'Tài', 'Đạt', 'Khoa', 'Phát',
  'Dũng', 'Tuấn', 'Hùng', 'Dương', 'Minh', 'Quân', 'Vinh', 'Phong', 'Tú', 'Lộc',
  'Nghĩa', 'Cường', 'Thịnh', 'Kiên', 'Long', 'Triều', 'Sỹ', 'Thành', 'Trí', 'Huy',
  'Hương', 'Lệ', 'Hạnh', 'Ngọc', 'Yến', 'Lan', 'Chi', 'Vân', 'Hồng', 'Thúy',
  'Thanh', 'Hiền', 'Diễm', 'Nga', 'Hà', 'Loan', 'Phượng', 'Dung', 'Giang', 'Ly'
];
const genders = ['Nam', 'Nữ'];
const gtMap = { Nam: ['Ông', 'Anh', 'Chú', 'Bác', 'Cậu'], Nữ: ['Bà', 'Cô', 'Dì', 'Chị', 'Cô'] };
const provinces = [
  'tỉnh Đắk Lắk', 'tỉnh Đắk Nông', 'tỉnh Lâm Đồng', 'tỉnh Gia Lai', 'tỉnh Kon Tum',
  'tỉnh Bình Phước', 'tỉnh Tây Ninh', 'tỉnh Bình Dương', 'tỉnh Đồng Nai', 'tỉnh Bà Rịa - Vũng Tàu',
  'tỉnh Tiền Giang', 'tỉnh Bến Tre', 'tỉnh Trà Vinh', 'tỉnh Vĩnh Long', 'tỉnh Đồng Tháp',
  'tỉnh An Giang', 'tỉnh Kiên Giang', 'tỉnh Hậu Giang', 'tỉnh Sóc Trăng', 'tỉnh Bạc Liêu',
  'tỉnh Cà Mau', 'TP. Hồ Chí Minh', 'TP. Cần Thơ', 'TP. Đà Nẵng', 'TP. Hải Phòng'
];
const districts = [
  'huyện Ea Kar', 'huyện Krông Pắk', 'huyện Buôn Hồ', 'huyện Cư M\'gar', 'huyện Krông Ana',
  'huyện Ea Súp', 'huyện M\'Đrắk', 'huyện Krông Bông', 'huyện Lắk', 'huyện Nam Trung Bộ',
  'thị xã Buôn Ma Thuột', 'thị xã Gia Nghĩa', 'thị xã Bảo Lộc', 'thị xã Pleiku', 'thị xã Kon Tum',
  'huyện Đắk Mil', 'huyện Đắk Rlấp', 'huyện Đắk Glong', 'huyện Cư Jút', 'huyện Tuy Đức'
];
const thonNames = [
  'Thôn 1', 'Thôn 2', 'Thôn 3', 'Thôn 4', 'Thôn 5',
  'Thôn Ea Sô 1', 'Thôn Ea Sô 2', 'Thôn Quyết Thắng 1', 'Thôn Quyết Thắng 2',
  'Thôn Tân Thắng', 'Thôn Tân Tiến', 'Thôn Tân Lập', 'Thôn Tân Hòa',
  'Thôn Hòa Bình', 'Thôn Hòa Lạc', 'Thôn Hòa Thắng', 'Thôn Hòa Phú',
  'Thôn An Hòa', 'Thôn An Phú', 'Thôn An Nhơn', 'Thôn An Thạnh',
  'Thôn Thắng Lợi', 'Thôn Thắng Tiến', 'Thôn Thắng Phú', 'Thôn Thắng Hòa',
  'Ấp Bình Thạnh', 'Ấp Bình Trung', 'Ấp Bình Hòa', 'Ấp Bình Đông', 'Ấp Bình Phước'
];
const noiCapOptions = [
  'Cục Cảnh sát QLHC về TTXH',
  'Công an tỉnh Đắk Lắk',
  'Công an tỉnh Đắk Nông',
  'Công an tỉnh Lâm Đồng',
  'Công an TP. Hồ Chí Minh'
];

function rnd(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function rndInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function rndDate(daysBack) {
  const now = Date.now();
  const ts = now - rndInt(0, daysBack) * 86400000;
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
}
function rndDateTs(daysBack) {
  return Date.now() - rndInt(0, daysBack) * 86400000;
}
function genName() {
  return `${rnd(firstNames)} ${rnd(lastNames)}`.toUpperCase();
}
function genCCCD() {
  return `${String(rndInt(1,999)).padStart(3,'0')}.${String(rndInt(0,999)).padStart(3,'0')}.${String(rndInt(0,999)).padStart(3,'0')}.${String(rndInt(0,9999)).padStart(4,'0')}`;
}
function genSDT() {
  const prefixes = ['086', '096', '097', '098', '090', '093', '091', '094', '088', '083', '084', '085', '092', '056', '058'];
  return `${rnd(prefixes)}.${rndInt(100,999)}.${rndInt(100,999)}`;
}
function genSoGCN() {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return `${rnd(letters)}${rnd(letters)}${rnd(letters)} ${rndInt(1000,9999)}`;
}
function genNoiTT() {
  return `${rnd(thonNames)}, xã ${rnd(districts).replace('huyện ', '').replace('thị xã ', '')}, ${rnd(provinces)}`;
}
function genDiaChi() {
  return `Thôn ${rndInt(1,15)}, xã ${rnd(districts).replace('huyện ', '').replace('thị xã ', '')}, ${rnd(provinces)}`;
}

const BATCH = 500;
let created = 0;

db.transaction(() => {
  for (let i = 0; i < TOTAL_PROFILES; i++) {
    const commune = rnd(communes);
    const profileNum = String(created + 1).padStart(6, '0');
    const profileName = `Hồ sơ ${profileNum}`;
    const createdAt = rndDateTs(365 * 3);
    const lastUsed = rndDateTs(30);

    db.createProfile(commune, profileName, createdAt, lastUsed);

    const gender = rnd(genders);
    const gt = rnd(gtMap[gender]);
    const sex = gender;
    const name = genName();
    const birthYear = rndInt(1940, 2010);
    const birthDate = `${String(rndInt(1,28)).padStart(2,'0')}/${String(rndInt(1,12)).padStart(2,'0')}/${birthYear}`;
    const cccd = genCCCD();
    const noiCap = rnd(noiCapOptions);
    const ngayCap = rndDate(365 * 5);
    const sdt = genSDT();
    const noiTT = genNoiTT();

    // MEN group with correct format
    const menKey = `MEN1`;
    db.saveDataGroup(commune, profileName, menKey, 'MEN', {
      Sex: sex,
      GT: gt,
      Name: name,
      Date: birthDate,
      CCCD: cccd,
      Noi_cap: noiCap,
      Ngay_cap: ngayCap,
      SDT: sdt,
      Noi_tt_m: noiTT
    }, false);

    // Second person in household
    const gender2 = rnd(genders);
    const gt2 = rnd(gtMap[gender2]);
    const name2 = genName();
    const birthYear2 = rndInt(1945, 2012);
    const birthDate2 = `${String(rndInt(1,28)).padStart(2,'0')}/${String(rndInt(1,12)).padStart(2,'0')}/${birthYear2}`;
    const men2Key = `MEN11`;
    db.saveDataGroup(commune, profileName, men2Key, 'MEN', {
      Sex: gender2,
      GT: gt2,
      Name: name2,
      Date: birthDate2,
      CCCD: genCCCD(),
      Noi_cap: noiCap,
      Ngay_cap: rndDate(365 * 5),
      SDT: genSDT(),
      Noi_tt_m: noiTT
    }, false);

    const gender3 = rnd(genders);
    const gt3 = rnd(gtMap[gender]);
    const sex3 = gender;
    const name3 = genName();
    const birthDate3 = `${String(rndInt(1,28)).padStart(2,'0')}/${String(rndInt(1,12)).padStart(2,'0')}/${birthYear}`;
    const cccd3 = genCCCD();
    const noiCap3 = rnd(noiCapOptions);
    const ngayCap3 = rndDate(365 * 5);


    // MEN group with correct format
    const menKey3 = `MEN2`;
    db.saveDataGroup(commune, profileName, menKey, 'MEN', {
      Sex: gender3,
      GT: gt3,
      Name: name3,
      Date: birthDate3,
      CCCD: cccd3,
      Noi_cap: noiCap3,
      Ngay_cap: ngayCap3,
      SDT: sdt,
      Noi_tt_m: noiTT
    }, false);

    // INFO group with correct format
    const gcnSo = genSoGCN();
    const tds = String(rndInt(5, 30));
    const tbd = String(rndInt(1000, 9999));
    const dienTichODT = rndInt(50, 10000);
    const dienTichCLN = rndInt(100, 15000);
    const dienTichCXL = rndInt(0, 5000);
    const dienTichCAC = rndInt(0, 3000);
    const tongDT = dienTichODT + dienTichCLN + dienTichCXL + dienTichCAC;
    const tienSuDung = rndInt(500000, 500000000);

    const loaiHdsd = ['Đất ở tại đô thị: lâu dài', 'Đất ở tại nông thôn: lâu dài',
      'Đất sản xuất nông nghiệp: lâu dài', 'Đất phi nông nghiệp: lâu dài'];
    const nguonGocSD = ['Nhận chuyển nhượng đất nhà nước công nhận QSDĐ như nhà nước giao đất có thu tiền sử dụng đất',
      'Công nhận QSDĐ theo hồ sơ thủ tục giao đất theo Nghị định 64-CP',
      'Nhận thừa kế quyền sử dụng đất', 'Nhận tặng cho quyền sử dụng đất'];
    const noiCapG = `Chi nhánh Văn phòng Đăng ký đất đai ${rnd(districts)}`;

    const mdsdParts = [];
    if (dienTichODT > 0) mdsdParts.push(`ODT|1|${dienTichODT}`);
    if (dienTichCLN > 0) mdsdParts.push(`CLN|1|${dienTichCLN}`);
    if (dienTichCXL > 0) mdsdParts.push(`CXL|1|${dienTichCXL}`);
    if (dienTichCAC > 0) mdsdParts.push(`CAC|1|${dienTichCAC}`);
    const mdsdDatD = mdsdParts.join(';');
    const mdsdDatS = mdsdParts.map(p => p.split('|').slice(0,2).join('|')).join(';');

    db.saveDataGroup(commune, profileName, 'INFO', 'INFO', {
      GCN_so: gcnSo,
      TDS: tds,
      TBD: tbd,
      MDSD_dat_D: mdsdDatD,
      S: String(tongDT),
      THSD_dat: rnd(loaiHdsd),
      HTSD_dat: { value: 'Sử dụng chung', printMode: 'loai1' },
      MDSD_dat_S: mdsdDatS,
      MDSD_dat: mdsdParts.map(p => p.split('|')[0]).join('+') || 'ODT',
      Noi_capG: noiCapG,
      Cnhat_CG_Gthong: `theo Quyết định số ${rndInt(100,2000)}/QĐ-UBND ngày ${rndDate(365)} của UBND ${rnd(provinces)}.`,
      Tdoi_DV_Hchinh: `theo Nghị quyết số ${rndInt(1000,2000)}/NQ-UBTVQH15 của Uỷ ban Thường vụ Quốc hội.`,
      NDBD: 'Cấp lại, cấp đổi giấy chứng nhận quyền sử dụng đất',
      NGSD_dat: rnd(nguonGocSD),
      Resp: rnd(['A', 'B', 'C']),
      Money: tienSuDung.toLocaleString('vi-VN'),
      Dchi_dat_m: genDiaChi(),
      Dchi_dat_c: ''
    }, false);

    created++;
    if (created % BATCH === 0) {
      const pct = ((created / TOTAL_PROFILES) * 100).toFixed(1);
      process.stdout.write(`\r   📊 ${created.toLocaleString()} / ${TOTAL_PROFILES.toLocaleString()} (${pct}%)`);
    }
  }
})();

console.log(`\n\n✅ Done! Created ${created.toLocaleString()} profiles`);
console.timeEnd('⏱️ Total seed time');
db.close();
