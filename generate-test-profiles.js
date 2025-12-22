const fs = require('fs');
const path = require('path');

// Load địa chỉ từ file address.json
const addressData = JSON.parse(fs.readFileSync(path.join(__dirname, 'renderer', 'config', 'address.json'), 'utf8'));

// Danh sách tên để random
const firstNames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương'];
const middleNames = ['Văn', 'Thị', 'Hữu', 'Đức', 'Minh', 'Anh', 'Thanh', 'Quang', 'Hồng', 'Kim'];
const lastNames = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'X', 'Y', 'An', 'Bình', 'Cường', 'Dũng', 'Hùng', 'Long', 'Nam', 'Phong', 'Quân', 'Sơn', 'Tài', 'Tuấn', 'Vinh'];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomItem(array) {
  return array[randomInt(0, array.length - 1)];
}

function padZero(num) {
  return String(num).padStart(2, '0');
}

function generateDate(yearMin, yearMax) {
  const day = padZero(randomInt(1, 28));
  const month = padZero(randomInt(1, 12));
  const year = randomInt(yearMin, yearMax);
  return `${day}/${month}/${year}`;
}

function generateCCCD() {
  return `${randomInt(100, 999)}.${randomInt(100, 999)}.${randomInt(100, 999)}.${randomInt(100, 999)}`;
}

function generatePhone() {
  return `0${randomInt(90, 99)}.${randomInt(100, 999)}.${randomInt(1000, 9999)}`;
}

function generateName() {
  const firstName = randomItem(firstNames);
  const middleName = randomItem(middleNames);
  const lastName = randomItem(lastNames);
  return {
    nameT: `${firstName} ${middleName} ${lastName}`,
    name: `${firstName.toUpperCase()} ${middleName.toUpperCase()} ${lastName.toUpperCase()}`
  };
}

function generateAddress() {
  const province = randomItem(addressData);
  const ward = randomItem(province.wards);
  
  // Tạo thôn/buôn random
  const villageTypes = ['thôn', 'buôn', 'ấp', 'khu'];
  const villageType = randomItem(villageTypes);
  const villageNumber = randomInt(1, 20);
  
  return `${villageType} ${villageNumber}, ${ward.name}, ${province.name}`;
}

function generateQSH() {
  const letters = ['AA', 'BB', 'CC', 'DD', 'DN', 'DT', 'EE', 'FF', 'GG', 'HH'];
  return `${randomItem(letters)} ${randomInt(10000, 99999)}`;
}

function generateMenData() {
  const name = generateName();
  const gender = Math.random() > 0.5 ? 'Nam' : 'Nữ';
  return {
    Sex: gender,
    Gender: gender === 'Nam' ? 'Ông' : 'Bà',
    NameT: name.nameT,
    Name: name.name,
    Date: generateDate(1950, 2000),
    CCCD: generateCCCD(),
    Noi_Cap: 'Cục Cảnh sát QLHC về TTXH',
    Ngay_Cap: generateDate(2010, 2024),
    Address: generateAddress(),
    SDT: generatePhone()
  };
}

function generateInfoData() {
  const province = randomItem(addressData);
  const ward = randomItem(province.wards);
  
  return {
    QSH: generateQSH(),
    So_so: `CH ${randomInt(10000, 99999)}`,
    Ngay_CapD: generateDate(2015, 2024),
    Noi_CapD: `UBND ${ward.name}`,
    TDS: String(randomInt(1, 500)),
    TBD: String(randomInt(1, 100)),
    S: `${randomInt(100, 10000)}.${randomInt(0, 9)}`,
    Loai_Dat: randomItem(['NHK', 'CLN', 'ONT', 'NTS', 'LUA']),
    HTSD: {
      value: 'Sử dụng riêng',
      printMode: 'loai1'
    },
    Resp: 'B',
    Money: `${randomInt(10, 500)},000,000`,
    NG: 'Công nhận QSDĐ như giao đất không thu tiền sử dụng đất',
    THSD: `${randomInt(2040, 2070)}`,
    AddressD: generateAddress()
  };
}

function generateHomeData() {
  const province = randomItem(addressData);
  const ward = randomItem(province.wards);
  const name = generateName();
  
  return {
    Kinh_Gui: `UBND ${ward.name}, ${province.name}`,
    GenderPG: Math.random() > 0.5 ? 'ông' : 'bà',
    NamePG: name.nameT,
    Noi_XN: `UBND ${ward.name}, ${province.name}`,
    Chuc_Vu: `Chủ tịch ${ward.name}, ${province.name}`
  };
}

function generateProfile(profileId) {
  const profile = {
    MEN1: generateMenData(),
    INFO: generateInfoData(),
    HOME: generateHomeData()
  };
  
  // 30% chance có thêm MEN2
  if (Math.random() > 0.7) {
    profile.MEN2 = generateMenData();
  }
  
  // 20% chance có thêm INFO2
  if (Math.random() > 0.8) {
    profile.INFO2 = generateInfoData();
  }
  
  // 10% chance có references (chỉ nếu profileId > 100)
  if (profileId > 100 && Math.random() > 0.9) {
    const refProfileId = String(randomInt(1, profileId - 1));
    profile[`MEN11_${Date.now()}_${randomInt(100000, 999999)}`] = {
      fromProfile: refProfileId,
      sourceGroup: 'MEN1'
    };
  }
  
  return profile;
}

function generateTestData(numProfiles) {
  console.log(`Generating ${numProfiles} test profiles...`);
  
  const data = {
    theword_profiles: {},
    theword_profiles_metadata: {}
  };
  
  const startTime = Date.now();
  
  for (let i = 1; i <= numProfiles; i++) {
    data.theword_profiles[String(i)] = generateProfile(i);
    data.theword_profiles_metadata[String(i)] = {
      lastUsed: Date.now() - randomInt(0, 30 * 24 * 60 * 60 * 1000) // Random trong 30 ngày
    };
    
    if (i % 1000 === 0) {
      console.log(`Generated ${i}/${numProfiles} profiles...`);
    }
  }
  
  const endTime = Date.now();
  console.log(`\nGeneration completed in ${(endTime - startTime) / 1000}s`);
  
  return data;
}

// Main
const NUM_PROFILES = 10000;
const OUTPUT_FILE = path.join(process.env.APPDATA || process.env.HOME, 'TheWord', 'storage', 'session_storage_test.json');

console.log('=== Test Data Generator ===');
console.log(`Target: ${NUM_PROFILES} profiles`);
console.log(`Output: ${OUTPUT_FILE}\n`);

const testData = generateTestData(NUM_PROFILES);

console.log('\nWriting to file...');
const writeStartTime = Date.now();
fs.writeFileSync(OUTPUT_FILE, JSON.stringify(testData, null, 2));
const writeEndTime = Date.now();

const stats = fs.statSync(OUTPUT_FILE);
console.log(`\nFile written successfully!`);
console.log(`Write time: ${(writeEndTime - writeStartTime) / 1000}s`);
console.log(`File size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
console.log(`\nTo use this file, rename it to 'session_storage.json' or load it in the app.`);
