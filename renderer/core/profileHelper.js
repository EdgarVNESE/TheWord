(function () {
  const PREDEFINED_COMMUNES = [
    "Xã Ea Kar",
    "Xã Ea Ô", 
    "Xã Ea Knốp",
    "Xã Cư Yang",
    "Xã Ea Păl"
  ];
  
  function getPredefinedCommunes() {
    return [...PREDEFINED_COMMUNES];
  }
  
  function getCurrentProfileInfo() {
    const selectedId = window.profileManager?.getSelectedProfileId?.();
    if (!selectedId || !selectedId.commune || !selectedId.profile) {
      return null;
    }
    
    return {
      commune: selectedId.commune,
      profile: selectedId.profile,
      displayName: `${selectedId.commune} - ${selectedId.profile}`,
      data: window.profileManager?.getSelectedProfile?.() || {}
    };
  }
  
  function getAllProfilesList() {
    const profiles = window.profileManager?.getAllProfiles?.() || {};
    const list = [];
    
    Object.keys(profiles).forEach(commune => {
      const communeProfiles = profiles[commune];
      Object.keys(communeProfiles).forEach(profileName => {
        list.push({
          commune,
          profile: profileName,
          displayName: `${commune} - ${profileName}`,
          data: communeProfiles[profileName]
        });
      });
    });
    
    return list;
  }
  
  function switchToProfile(commune, profileName) {
    try {
      const success = window.profileManager?.selectProfile?.(commune, profileName);
      if (success) {
        console.log(`Đã chuyển sang profile: ${commune}/${profileName}`);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Lỗi chuyển profile:', error);
      return false;
    }
  }
  
  function createNewProfile(commune, profileName) {
    if (!PREDEFINED_COMMUNES.includes(commune)) {
      console.error(`Xã "${commune}" không có trong danh sách cho phép`);
      return null;
    }
    
    try {
      const result = window.profileManager?.createProfile?.(commune, profileName);
      if (result) {
        console.log(`Đã tạo profile mới: ${result.commune}/${result.profile}`);
        return result;
      }
      return null;
    } catch (error) {
      console.error('Lỗi tạo profile:', error);
      return null;
    }
  }
  
  function validateCommune(commune) {
    return PREDEFINED_COMMUNES.includes(commune);
  }
  
  function getNextProfileNameForCommune(commune) {
    if (!validateCommune(commune)) {
      return null;
    }
    
    const communeProfiles = window.profileManager?.getCommuneProfiles?.(commune) || {};
    const existingNames = Object.keys(communeProfiles);
    const numbers = existingNames
      .map(name => {
        const match = name.match(/^Hồ sơ (\d+)$/);
        return match ? parseInt(match[1]) : 0;
      })
      .filter(n => n > 0);
    
    const nextNumber = numbers.length === 0 ? 1 : Math.max(...numbers) + 1;
    return `Hồ sơ ${nextNumber}`;
  }
  
  function deleteProfile(commune, profileName) {
    try {
      const success = window.profileManager?.deleteProfile?.(commune, profileName);
      if (success) {
        console.log(`Đã xóa profile: ${commune}/${profileName}`);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Lỗi xóa profile:', error);
      return false;
    }
  }
  
  if (typeof window !== "undefined") {
    window.profileHelper = {
      getPredefinedCommunes,
      getCurrentProfileInfo,
      getAllProfilesList,
      switchToProfile,
      createNewProfile,
      deleteProfile,
      validateCommune,
      getNextProfileNameForCommune
    };
  }
})();