/**
 * Script để generate dữ liệu test cho profile system
 * Tạo 100/500/1000 bộ hồ sơ với dữ liệu đầy đủ
 */

const fs = require('fs');
const path = require('path');

// Dữ liệu mẫu
const sampleNames = [
  'NGUYỄN VĂN A', 'TRẦN THỊ B', 'LÊ VĂN C', 'PHẠM THỊ D', 'HOÀNG VĂN E',
  'HUỲNH THỊ F', 'PHAN VĂN G', 'VŨ THỊ H', 'ĐỖ VĂN I', 'BÙI THỊ K',
  'ĐẶNG VĂN L', 'DƯƠNG THỊ M', 'LÝ VĂN N', 'VÕvõ THỊ O', 'TRƯƠNG VĂN P'
];

const sampleProvinces = [
  'Đắk Lắk', 'Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Hải Phòng',
  'Cần Thơ', 'Bình Dương', 'Đồng Nai', 'Khánh Hòa', 'Lâm Đồng'
];

const sampleWards = [
  'Ea Knốp', 'Cư Huê', 'Ea Kar', 'Ea Súp', 'Cư Kuin',
  'Hoàng Mai', 'Cầu Giấy', 'Đống Đa', 'Ba Đình', 'Hai Bà Trưng'
];

const sampleVillages = [
  'Ea Sô 1', 'Ea Sô 2', 'An Cư', 'Bình An', 'Tân Tiến',
  'Hòa Bình', 'Thái Hòa', 'Phú Lợi', 'Tân Lợi', 'Hưng Thịnh'
];

const sampleLandTypes = [
  'ONT', 'LUA', 'BHK', 'CLN', 'TSC', 'SKC', 'NKH', 'RPH', 'RSX', 'RDD'
];

// Hàm random
function randomItem(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function randomNumber(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomCCCD() {
  const parts = [
    String(randomNumber(10, 99)).padStart(2, '0'),
    String(randomNumber(100, 999)).padStart(3, '0'),
    String(randomNumber(100, 999)).padStart(3, '0'),
    String(randomNumber(100, 999)).padStart(3, '0')
  ];
  return parts.join('.');
}

function randomDate() {
  const year = randomNumber(1960, 2005);
  const month = String(randomNumber(1, 12)).padStart(2, '0');
  const day = String(randomNumber(1, 28)).padStart(2, '0');
  return `${day}/${month}/${year}`;
}

function randomAddress() {
  const village = randomItem(sampleVillages);
  const ward = randomItem(sampleWards);
  const province = randomItem(sampleProvinces);
  return `thôn ${village}, xã ${ward}, tỉnh ${province}`;
}

function randomLandInfo() {
  const qsh = `${randomNumber(1, 999)}`;
  const thua = `${randomNumber(1, 999)}`;
  const tobando = `${randomNumber(1, 50)}`;
  const dientich = `${randomNumber(100, 5000)}`;
  
  return {
    QSH: qsh,
    Thua: thua,
    To_Ban_Do: tobando,
    Dien_Tich: dientich,
    Loai_Dat: randomItem(sampleLandTypes),
    Loai_Dat_F: `${randomItem(sampleLandTypes)} (${dientich}m²)`,
    Loai_Dat_D: `${randomItem(sampleLandTypes)}||${dientich}`
  };
}

// Tạo một MEN group
function generateMENGroup(index) {
  const gender = Math.random() > 0.5 ? 'Ông' : 'Bà';
  return {
    Name: randomItem(sampleNames),
    Gender: gender,
    Date: randomDate(),
    CCCD: randomCCCD(),
    Noi_Cap: 'Cục Cảnh sát QLHC về TTXH',
    Ngay_Cap: randomDate(),
    Address: randomAddress(),
    MST: String(randomNumber(1000000000, 9999999999)),
    SDT: `0${randomNumber(300000000, 999999999)}`
  };
}

// Tạo một INFO group
function generateINFOGroup(index) {
  return randomLandInfo();
}

// Tạo một profile với nhiều groups
function generateProfile(profileId) {
  const profile = {};
  
  // Tạo 2-5 MEN groups
  const menCount = randomNumber(2, 5);
  for (let i = 1; i <= menCount; i++) {
    const key = i === 1 ? 'MEN' : `MEN${i}`;
    profile[key] = generateMENGroup(i);
  }
  
  // Tạo 1-3 INFO groups
  const infoCount = randomNumber(1, 3);
  for (let i = 1; i <= infoCount; i++) {
    const key = i === 1 ? 'INFO' : `INFO${i}`;
    profile[key] = generateINFOGroup(i);
  }
  
  // Thêm HOME group (optional)
  if (Math.random() > 0.5) {
    profile.HOME = {
      Dia_Chi: randomAddress(),
      Ghi_Chu: `Ghi chú cho bộ hồ sơ ${profileId}`
    };
  }
  
  return profile;
}

// Tạo metadata cho profiles
function generateMetadata(count) {
  const metadata = {};
  const now = Date.now();
  
  for (let i = 1; i <= count; i++) {
    // Tạo thời gian ngẫu nhiên trong 30 ngày qua
    const daysAgo = randomNumber(0, 30);
    const hoursAgo = randomNumber(0, 23);
    const minutesAgo = randomNumber(0, 59);
    const lastUsed = now - (daysAgo * 24 * 60 * 60 * 1000) - (hoursAgo * 60 * 60 * 1000) - (minutesAgo * 60 * 1000);
    
    metadata[String(i)] = {
      lastUsed: lastUsed
    };
  }
  
  return metadata;
}

// Tạo dữ liệu test
function generateTestData(count) {
  console.log(`Generating ${count} profiles...`);
  
  const profiles = {};
  for (let i = 1; i <= count; i++) {
    profiles[String(i)] = generateProfile(i);
    
    if (i % 100 === 0) {
      console.log(`Generated ${i}/${count} profiles...`);
    }
  }
  
  const metadata = generateMetadata(count);
  
  return {
    theword_profiles: profiles,
    theword_profiles_metadata: metadata
  };
}

// Main
function main() {
  const counts = [100, 500, 1000];
  
  counts.forEach(count => {
    console.log(`\n=== Generating ${count} profiles ===`);
    const startTime = Date.now();
    
    const data = generateTestData(count);
    
    const generateTime = Date.now() - startTime;
    console.log(`Generation time: ${generateTime}ms`);
    
    // Lưu file
    const fileName = `test-data-${count}-profiles.json`;
    const filePath = path.join(__dirname, fileName);
    
    const writeStartTime = Date.now();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    const writeTime = Date.now() - writeStartTime;
    
    const fileSize = fs.statSync(filePath).size;
    const fileSizeMB = (fileSize / 1024 / 1024).toFixed(2);
    
    console.log(`File saved: ${fileName}`);
    console.log(`File size: ${fileSizeMB} MB`);
    console.log(`Write time: ${writeTime}ms`);
    console.log(`Total time: ${Date.now() - startTime}ms`);
  });
  
  console.log('\n=== Done! ===');
  console.log('Test files created:');
  console.log('- test-data-100-profiles.json');
  console.log('- test-data-500-profiles.json');
  console.log('- test-data-1000-profiles.json');
  console.log('\nCopy these files to:');
  console.log('C:\\Users\\thanh\\AppData\\Roaming\\TheWord\\storage\\session_storage.json');
  console.log('\nThen test the performance in the app!');
}

main();
