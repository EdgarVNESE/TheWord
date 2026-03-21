const fs = require('fs');
const path = require('path');
const addressData = JSON.parse(fs.readFileSync(path.join(__dirname, 'renderer', 'config', 'address.json'), 'utf8'));
const firstNames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương'];
const middleNames = ['Văn', 'Thị', 'Hữu', 'Đức', 'Minh', 'Anh', 'Thanh', 'Quang', 'Hồng', 'Kim'];
const lastNames = ['Nga', 'Hiền', 'Chung', 'Diệp', 'Giang', 'Hòa', 'Kiên', 'Liên', 'Phong', 'Quốc', 'Siêu', 'Tùng', 'Vũ', 'Yến', 'An', 'Bình', 'Cường', 'Dũng', 'Hùng', 'Long', 'Nam', 'Phong', 'Quân', 'Sơn', 'Tài', 'Tuấn', 'Vinh'];
const shortNames = ['Tùng', 'Long', 'Hùng', 'Dũng', 'Nam', 'Bình', 'Cường', 'Tuấn', 'Vinh', 'Sơn', 'Quân', 'Tài', 'Phong', 'An', 'Kiên', 'Nga', 'Hiền', 'Giang', 'Hòa', 'Liên'];

function randomInt(min, max) {return Math.floor(Math.random() * (max - min + 1)) + min;}
function randomItem(array) {return array[randomInt(0, array.length - 1)];}
function padZero(num) {return String(num).padStart(2, '0');}
function generateDate(yearMin, yearMax) {
  const day = padZero(randomInt(1, 28));
  const month = padZero(randomInt(1, 12));
  const year = randomInt(yearMin, yearMax);
  return `${day}/${month}/${year}`;
}

function generateCCCD() {return `${randomInt(100, 999)}.${randomInt(100, 999)}.${randomInt(100, 999)}.${randomInt(100, 999)}`;}

function generatePhone() {return `0${randomInt(90, 99)}.${randomInt(100, 999)}.${randomInt(1000, 9999)}`;}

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
  const villageTypes = ['thôn', 'buôn', 'ấp', 'khu'];
  const villageType = randomItem(villageTypes);
  const villageNumber = randomInt(1, 20);
  return `${villageType} ${villageNumber}, ${ward.name}, ${province.name}`;
}

function generateQSH() {
  const letters = ['AA', 'BB', 'CC', 'DD', 'DN', 'DT', 'EE', 'FF', 'GG', 'HH'];
  return `${randomItem(letters)} ${randomInt(10000, 99999)}`;
}

function generateTimestamp(baseTime, offsetMs = 0) {
  const date = new Date(baseTime + offsetMs);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}${month}${day}_${hours}${minutes}${seconds}`;
}

function generateMenData() {
  const name = generateName();
  const gender = Math.random() > 0.5 ? 'Nam' : 'Nữ';
  return {
    Sex: gender,
    GT: gender === 'Nam' ? 'Ông' : 'Bà',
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
  const landTypes = ['NHK', 'CLN', 'ONT', 'NTS', 'LUA', 'BHK', 'TSC', 'LUK', 'SKN', 'BCS'];
  const viTriNumber = randomInt(1, 7);
  const loaiDatType = randomItem(landTypes);
  
  return {
    QSH: generateQSH(),
    So_so: `CH ${randomInt(10000, 99999)}`,
    Ngay_CapD: generateDate(2015, 2024),
    Noi_CapD: `UBND ${ward.name}`,
    TDS: String(randomInt(1, 500)),
    TBD: String(randomInt(1, 100)),
    S: `${randomInt(100, 10000)}.${randomInt(0, 9)}`,
    Loai_Dat: loaiDatType,
    Loai_Dat_F: `${loaiDatType}|${randomInt(100, 1000)}`,
    Loai_Dat_D: `${loaiDatType}|Vị trí ${viTriNumber}|${randomInt(100, 1000)}`,
    HTSD: {
      value: randomItem(['Sử dụng riêng', 'Sử dụng chung']),
      printMode: randomItem(['loai1', 'loai2'])
    },
    Resp: randomItem(['A', 'B']),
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

function generateProfile(profileId, allProfiles) {
  const profile = {};
  const baseTime = Date.now() - randomInt(0, 30 * 24 * 60 * 60 * 1000);
  let numMen;
  const menRandom = Math.random();
  if (menRandom < 0.95) {
    numMen = 3; 
  } else if (menRandom < 0.98) {
    numMen = 4; 
  } else {
    numMen = 5; 
  }
  const menSuffixes = []; 
  while (menSuffixes.length < numMen) {
    const suffix = randomInt(1, 20);
    if (!menSuffixes.includes(suffix)) {
      menSuffixes.push(suffix);
    }
  }
  menSuffixes.sort((a, b) => a - b);
  menSuffixes.forEach((suffix, index) => {
    const timestamp = generateTimestamp(baseTime, -randomInt(index * 5000, (index + 1) * 5000));
    profile[`MEN${suffix}_${timestamp}`] = generateMenData();
  });

  const numInfo = Math.random() < 0.90 ? 1 : 2; 
  const infoSuffixes = ['', '2', '3', '4', '5'];
  const selectedInfoSuffixes = [];
  selectedInfoSuffixes.push('');
  if (numInfo === 2) {
    const suffix = infoSuffixes[randomInt(1, infoSuffixes.length - 1)];
    selectedInfoSuffixes.push(suffix);
  }
  
  selectedInfoSuffixes.forEach((suffix, index) => {
    const timestamp = generateTimestamp(baseTime, -randomInt(index * 5000, (index + 1) * 5000));
    const key = suffix ? `INFO${suffix}_${timestamp}` : `INFO_${timestamp}`;
    profile[key] = generateInfoData();
  });
  
  const homeTimestamp = generateTimestamp(baseTime, -randomInt(1000, 5000));
  profile[`HOME_${homeTimestamp}`] = generateHomeData();  
  if (profileId >= 10 && Math.random() > 0.8) {
    const refProfileId = String(randomInt(1, profileId - 1));
    const refProfile = allProfiles[refProfileId];
    if (refProfile) {
      const menGroups = Object.keys(refProfile).filter(k => k.startsWith('MEN'));
      if (menGroups.length > 0) {
        const sourceGroup = menGroups[0];
        const timestamp = generateTimestamp(baseTime, -randomInt(30000, 35000));
        const refSuffix = randomInt(1, 20);
        profile[`MEN${refSuffix}_${timestamp}`] = {
          fromProfile: refProfileId,
          sourceGroup: sourceGroup
        };
      }
    }
  }
  
  if (profileId >= 10 && Math.random() > 0.9) {
    const refProfileId = String(randomInt(1, profileId - 1));
    const refProfile = allProfiles[refProfileId];
    if (refProfile) {
      const infoGroups = Object.keys(refProfile).filter(k => k.startsWith('INFO'));
      if (infoGroups.length > 0) {
        const sourceGroup = infoGroups[0];
        const timestamp = generateTimestamp(baseTime, -randomInt(15000, 20000));
        const refSuffixes = ['', '2', '3', '4', '5'];
        const refSuffix = randomItem(refSuffixes);
        const key = refSuffix ? `INFO${refSuffix}_${timestamp}` : `INFO_${timestamp}`;
        profile[key] = {
          fromProfile: refProfileId,
          sourceGroup: sourceGroup
        };
      }
    }
  }
  
  if (Math.random() > 0.85) {
    const infoGroups = Object.keys(profile).filter(k => k.startsWith('INFO') && !profile[k].fromProfile);
    if (infoGroups.length > 0) {
      const baseInfo = profile[infoGroups[0]];
      const timestamp = generateTimestamp(baseTime, -randomInt(20000, 25000));
      const varSuffixes = ['2', '3', '4', '5'];
      const varSuffix = randomItem(varSuffixes);
      const landTypes = ['NHK', 'CLN', 'BHK', 'NTS', 'LUA', 'TSC', 'SKC', 'RPH'];
      const variantLandType = randomItem(landTypes);
      profile[`INFO${varSuffix}_${timestamp}`] = {
        ...baseInfo,
        HTSD: {
          value: randomItem(['Sử dụng riêng', 'Sử dụng chung']),
          printMode: randomItem(['loai1', 'loai2'])
        },
        Loai_Dat: variantLandType,
        Loai_Dat_F: `${variantLandType}|${randomInt(100, 1000)}`,
        Loai_Dat_D: `${variantLandType}|Vị trí ${randomInt(1, 7)}|${randomInt(100, 1000)}`,
        SV: randomItem(['Có', 'Không', ''])
      };
    }
  }
  return profile;
}

function generateTestData(numProfiles) {
  console.log(`Generating ${numProfiles} test profiles...`);
  
  // Cấu trúc 3 tầng: commune -> profile -> data
  const communes = ['Xã Ea Kar', 'Xã Ea Knốp', 'Xã C', 'Xã D', 'Xã E'];
  
  const data = {
    theword_profiles: {},
    theword_profiles_metadata: {}
  };
  
  // Khởi tạo communes
  communes.forEach(commune => {
    data.theword_profiles[commune] = {};
    data.theword_profiles_metadata[commune] = {};
  });
  
  const startTime = Date.now();
  const allProfiles = {}; // Để track references
  
  for (let i = 1; i <= numProfiles; i++) {
    const commune = communes[i % communes.length]; // Phân bổ đều profiles vào các xã
    
    // Tạo tên profile theo format: "Tên-Tháng/Năm"
    const shortName = randomItem(shortNames);
    const month = randomInt(1, 12);
    const year = randomInt(2024, 2027);
    const profileName = `${shortName}-${month}/${year}`;
    
    const profileData = generateProfile(i, allProfiles);
    data.theword_profiles[commune][profileName] = profileData;
    data.theword_profiles_metadata[commune][profileName] = {
      lastUsed: Date.now() - randomInt(0, 30 * 24 * 60 * 60 * 1000)
    };
    
    // Track profile cho references
    allProfiles[`${commune}/${profileName}`] = profileData;
    
    if (i % 1000 === 0) {
      console.log(`Generated ${i}/${numProfiles} profiles...`);
    }
  }
  
  const endTime = Date.now();
  console.log(`\nGeneration completed in ${(endTime - startTime) / 1000}s`);
  
  let totalSessions = 0;
  let totalReferences = 0;
  let menSessions = 0;
  let infoSessions = 0;
  let homeSessions = 0;
  
  // Đếm statistics
  communes.forEach(commune => {
    Object.values(data.theword_profiles[commune]).forEach(profile => {
      const sessions = Object.keys(profile);
      totalSessions += sessions.length;
      sessions.forEach(key => {
        const session = profile[key];
        if (key.startsWith('MEN')) menSessions++;
        else if (key.startsWith('INFO')) infoSessions++;
        else if (key.startsWith('HOME')) homeSessions++;
        if (session && session.fromProfile && session.sourceGroup) {
          totalReferences++;
        }
      });
    });
  });
  
  console.log(`\nStatistics:`);
  console.log(`- Total communes: ${communes.length}`);
  console.log(`- Total profiles: ${numProfiles}`);
  console.log(`- Profiles per commune:`);
  communes.forEach(commune => {
    const count = Object.keys(data.theword_profiles[commune]).length;
    console.log(`  + ${commune}: ${count} profiles`);
  });
  console.log(`- Total sessions: ${totalSessions}`);
  console.log(`  + MEN sessions: ${menSessions}`);
  console.log(`  + INFO sessions: ${infoSessions}`);
  console.log(`  + HOME sessions: ${homeSessions}`);
  console.log(`- References: ${totalReferences} (${((totalReferences / totalSessions) * 100).toFixed(1)}%)`);
  console.log(`- Avg sessions/profile: ${(totalSessions / numProfiles).toFixed(2)}`);
  
  return data;
}

const NUM_PROFILES = process.argv[2] ? parseInt(process.argv[2]) : 10000;
const OUTPUT_FILE = path.join(
  process.env.APPDATA || process.env.HOME, 
  'TheWord', 
  'storage', 
  'session_storage.json'
);

console.log('=== Test Data Generator ===');
console.log(`Target: ${NUM_PROFILES} profiles`);
console.log(`Output: ${OUTPUT_FILE}\n`);
const testData = generateTestData(NUM_PROFILES);
console.log('\nWriting to file...');
const writeStartTime = Date.now();
const dir = path.dirname(OUTPUT_FILE);
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

fs.writeFileSync(OUTPUT_FILE, JSON.stringify(testData, null, 2));
const writeEndTime = Date.now();
const stats = fs.statSync(OUTPUT_FILE);
console.log(`\nFile written successfully!`);
console.log(`Write time: ${(writeEndTime - writeStartTime) / 1000}s`);
console.log(`File size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
console.log(`\nTo use this file, rename it to 'session_storage.json' or load it in the app.`);
console.log(`\nUsage: node generate-test-profiles.js [number_of_profiles]`);
console.log(`Example: node generate-test-profiles.js 1000`);