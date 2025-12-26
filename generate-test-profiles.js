const fs = require('fs');
const path = require('path');

// Load address data
const addressData = JSON.parse(fs.readFileSync(path.join(__dirname, 'renderer', 'config', 'address.json'), 'utf8'));

// Name components
const firstNames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương'];
const middleNames = ['Văn', 'Thị', 'Hữu', 'Đức', 'Minh', 'Anh', 'Thanh', 'Quang', 'Hồng', 'Kim'];
const lastNames = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'X', 'Y', 'An', 'Bình', 'Cường', 'Dũng', 'Hùng', 'Long', 'Nam', 'Phong', 'Quân', 'Sơn', 'Tài', 'Tuấn', 'Vinh'];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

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

// ============================================================================
// DATA GENERATORS
// ============================================================================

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
  const landTypes = ['NHK', 'CLN', 'ONT', 'NTS', 'LUA', 'BHK', 'TSC'];
  
  return {
    QSH: generateQSH(),
    So_so: `CH ${randomInt(10000, 99999)}`,
    Ngay_CapD: generateDate(2015, 2024),
    Noi_CapD: `UBND ${ward.name}`,
    TDS: String(randomInt(1, 500)),
    TBD: String(randomInt(1, 100)),
    S: `${randomInt(100, 10000)}.${randomInt(0, 9)}`,
    Loai_Dat: randomItem(landTypes),
    Loai_Dat_F: `${randomItem(landTypes)} (${randomInt(100, 1000)}m²)`,
    Loai_Dat_D: `${randomItem(landTypes)}|${generateAddress()}|${randomInt(100, 1000)}`,
    HTSD: {
      value: randomItem(['Sử dụng riêng', 'Sử dụng chung']),
      printMode: randomItem(['loai1', 'loai2'])
    },
    Resp: randomItem(['A', 'B', 'C']),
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

// ============================================================================
// PROFILE GENERATOR
// ============================================================================

/**
 * Tạo profile với các test cases:
 * 1. Sessions với versioned keys (MEN_timestamp, INFO_timestamp, HOME_timestamp)
 * 2. Multiple sessions cùng loại (luôn có ít nhất 4 MEN)
 * 3. References đến profile khác (fromProfile + sourceGroup)
 * 4. Variations với HTSD/loại đất khác nhau
 */
function generateProfile(profileId, allProfiles) {
  const profile = {};
  const baseTime = Date.now() - randomInt(0, 30 * 24 * 60 * 60 * 1000);
  
  // ========================================================================
  // 1. Base sessions với versioned keys
  // ========================================================================
  
  // MEN sessions (luôn có ít nhất 4)
  for (let i = 0; i < 4; i++) {
    const menTimestamp = generateTimestamp(baseTime, -randomInt(i * 5000, (i + 1) * 5000));
    profile[`MEN_${menTimestamp}`] = generateMenData();
  }
  
  // INFO session (luôn có ít nhất 1)
  const infoTimestamp1 = generateTimestamp(baseTime, -randomInt(1000, 5000));
  profile[`INFO_${infoTimestamp1}`] = generateInfoData();
  
  // HOME session (luôn có ít nhất 1)
  const homeTimestamp1 = generateTimestamp(baseTime, -randomInt(1000, 5000));
  profile[`HOME_${homeTimestamp1}`] = generateHomeData();
  
  // ========================================================================
  // 2. Thêm sessions (optional)
  // ========================================================================
  
  // Thêm MEN thứ 5 (50% chance)
  if (Math.random() > 0.5) {
    const menTimestamp = generateTimestamp(baseTime, -randomInt(20000, 25000));
    profile[`MEN_${menTimestamp}`] = generateMenData();
  }
  
  // Thêm MEN thứ 6 (30% chance)
  if (Math.random() > 0.7) {
    const menTimestamp = generateTimestamp(baseTime, -randomInt(25000, 30000));
    profile[`MEN_${menTimestamp}`] = generateMenData();
  }
  
  // Thêm INFO thứ 2 (40% chance)
  if (Math.random() > 0.6) {
    const infoTimestamp2 = generateTimestamp(baseTime, -randomInt(5000, 10000));
    profile[`INFO_${infoTimestamp2}`] = generateInfoData();
  }
  
  // Thêm INFO thứ 3 (20% chance)
  if (Math.random() > 0.8) {
    const infoTimestamp3 = generateTimestamp(baseTime, -randomInt(10000, 15000));
    profile[`INFO_${infoTimestamp3}`] = generateInfoData();
  }
  
  // ========================================================================
  // 3. References đến profile khác (chỉ từ profile 10 trở đi, 25% chance)
  // ========================================================================
  if (profileId >= 10 && Math.random() > 0.75) {
    const refProfileId = String(randomInt(1, profileId - 1));
    const refProfile = allProfiles[refProfileId];
    
    if (refProfile) {
      // Tìm MEN group đầu tiên trong profile được reference
      const menGroups = Object.keys(refProfile).filter(k => k.startsWith('MEN'));
      if (menGroups.length > 0) {
        const sourceGroup = menGroups[0];
        const timestamp = generateTimestamp(baseTime, -randomInt(30000, 35000));
        
        // Tạo reference
        profile[`MEN_${timestamp}`] = {
          fromProfile: refProfileId,
          sourceGroup: sourceGroup
        };
      }
    }
  }
  
  // Thêm INFO reference (15% chance)
  if (profileId >= 10 && Math.random() > 0.85) {
    const refProfileId = String(randomInt(1, profileId - 1));
    const refProfile = allProfiles[refProfileId];
    
    if (refProfile) {
      const infoGroups = Object.keys(refProfile).filter(k => k.startsWith('INFO'));
      if (infoGroups.length > 0) {
        const sourceGroup = infoGroups[0];
        const timestamp = generateTimestamp(baseTime, -randomInt(15000, 20000));
        
        profile[`INFO_${timestamp}`] = {
          fromProfile: refProfileId,
          sourceGroup: sourceGroup
        };
      }
    }
  }
  
  // ========================================================================
  // 4. Variations với HTSD/loại đất khác nhau (20% chance)
  // ========================================================================
  if (Math.random() > 0.8) {
    // Lấy INFO đầu tiên làm base
    const infoGroups = Object.keys(profile).filter(k => k.startsWith('INFO') && !profile[k].fromProfile);
    if (infoGroups.length > 0) {
      const baseInfo = profile[infoGroups[0]];
      const timestamp = generateTimestamp(baseTime, -randomInt(20000, 25000));
      
      // Tạo variation với cùng thông tin nhưng HTSD/loại đất/SV khác
      profile[`INFO_${timestamp}`] = {
        ...baseInfo,
        HTSD: {
          value: randomItem(['Sử dụng riêng', 'Sử dụng chung']),
          printMode: randomItem(['loai1', 'loai2'])
        },
        Loai_Dat: randomItem(['NHK', 'CLN', 'ONT', 'NTS', 'LUA']),
        Loai_Dat_F: `${randomItem(['NHK', 'CLN', 'ONT'])} (${randomInt(100, 1000)}m²)`,
        Loai_Dat_D: `${randomItem(['NHK', 'CLN', 'ONT'])}|${generateAddress()}|${randomInt(100, 1000)}`,
      };
    }
  }
  
  return profile;
}

// ============================================================================
// MAIN GENERATOR
// ============================================================================

function generateTestData(numProfiles) {
  console.log(`Generating ${numProfiles} test profiles...`);
  
  const data = {
    theword_profiles: {},
    theword_profiles_metadata: {}
  };
  
  const startTime = Date.now();
  
  for (let i = 1; i <= numProfiles; i++) {
    data.theword_profiles[String(i)] = generateProfile(i, data.theword_profiles);
    data.theword_profiles_metadata[String(i)] = {
      lastUsed: Date.now() - randomInt(0, 30 * 24 * 60 * 60 * 1000) // Random trong 30 ngày
    };
    
    if (i % 1000 === 0) {
      console.log(`Generated ${i}/${numProfiles} profiles...`);
    }
  }
  
  const endTime = Date.now();
  console.log(`\nGeneration completed in ${(endTime - startTime) / 1000}s`);
  
  // Statistics
  let totalSessions = 0;
  let totalReferences = 0;
  let menSessions = 0;
  let infoSessions = 0;
  let homeSessions = 0;
  
  Object.values(data.theword_profiles).forEach(profile => {
    const sessions = Object.keys(profile);
    totalSessions += sessions.length;
    
    sessions.forEach(key => {
      const session = profile[key];
      
      // Count by type
      if (key.startsWith('MEN')) menSessions++;
      else if (key.startsWith('INFO')) infoSessions++;
      else if (key.startsWith('HOME')) homeSessions++;
      
      // Count references
      if (session && session.fromProfile && session.sourceGroup) {
        totalReferences++;
      }
    });
  });
  
  console.log(`\nStatistics:`);
  console.log(`- Total profiles: ${numProfiles}`);
  console.log(`- Total sessions: ${totalSessions}`);
  console.log(`  + MEN sessions: ${menSessions}`);
  console.log(`  + INFO sessions: ${infoSessions}`);
  console.log(`  + HOME sessions: ${homeSessions}`);
  console.log(`- References: ${totalReferences} (${((totalReferences / totalSessions) * 100).toFixed(1)}%)`);
  console.log(`- Avg sessions/profile: ${(totalSessions / numProfiles).toFixed(2)}`);
  
  return data;
}

// ============================================================================
// RUN
// ============================================================================

const NUM_PROFILES = process.argv[2] ? parseInt(process.argv[2]) : 10000;
const OUTPUT_FILE = path.join(
  process.env.APPDATA || process.env.HOME, 
  'TheWord', 
  'storage', 
  'session_storage_test.json'
);

console.log('=== Test Data Generator ===');
console.log(`Target: ${NUM_PROFILES} profiles`);
console.log(`Output: ${OUTPUT_FILE}\n`);

const testData = generateTestData(NUM_PROFILES);

console.log('\nWriting to file...');
const writeStartTime = Date.now();

// Ensure directory exists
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
