(function () {
  const PROFILES_KEY = "theword_profiles";
  const SELECTED_PROFILE_KEY = "theword_selected_profile"; // Lưu trong memory, không persist
  const PROFILE_METADATA_KEY = "theword_profiles_metadata"; // Lưu metadata (lastUsed)

  // Biến lưu profile đang được chọn (chỉ trong session hiện tại)
  let currentSelectedProfile = null;

  function getNextProfileNumber() {
    const profiles = getAllProfiles();
    const numbers = Object.keys(profiles).map(id => parseInt(id)).filter(n => !isNaN(n));
    return numbers.length === 0 ? 1 : Math.max(...numbers) + 1;
  }

  function getAllProfiles() {
    try {
      const data = window.fileStorage?.session?.getItemSync(PROFILES_KEY);
      return data || {};
    } catch {
      return {};
    }
  }

  function getProfileMetadata() {
    try {
      const data = window.fileStorage?.session?.getItemSync(PROFILE_METADATA_KEY);
      return data || {};
    } catch {
      return {};
    }
  }

  function updateProfileMetadata(profileId) {
    try {
      const metadata = getProfileMetadata();
      metadata[profileId] = {
        lastUsed: Date.now()
      };
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
    } catch (error) {
      console.error('Error updating profile metadata:', error);
    }
  }

  function getSelectedProfileId() {
    return currentSelectedProfile;
  }

  function selectProfile(profileId) {
    const profiles = getAllProfiles();
    if (profiles[profileId]) {
      currentSelectedProfile = profileId;
      updateProfileMetadata(profileId);
      return true;
    }
    return false;
  }

  function getSelectedProfile() {
    if (!currentSelectedProfile) return null;
    
    const profiles = getAllProfiles();
    return profiles[currentSelectedProfile] || null;
  }

  function profileExists(profileId) {
    const profiles = getAllProfiles();
    return profiles.hasOwnProperty(profileId);
  }

  function createProfile(customId = null) {
    const profileId = customId ? String(customId) : String(getNextProfileNumber());
    
    // Kiểm tra trùng
    if (profileExists(profileId)) {
      throw new Error(`Bộ hồ sơ số ${profileId} đã tồn tại`);
    }
    
    const profiles = getAllProfiles();
    profiles[profileId] = {};
    
    window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
    
    // Tự động chọn profile mới tạo
    selectProfile(profileId);
    
    return profileId;
  }

  function deleteProfile(profileId) {
    const profiles = getAllProfiles();
    if (!profiles[profileId]) return false;
    
    delete profiles[profileId];
    window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
    
    // Xóa metadata
    const metadata = getProfileMetadata();
    delete metadata[profileId];
    window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
    
    // Nếu đang xóa profile đang chọn, bỏ chọn
    if (currentSelectedProfile === profileId) {
      currentSelectedProfile = null;
    }
    
    return true;
  }

  function getProfileData(profileId) {
    const profiles = getAllProfiles();
    return profiles[profileId] || {};
  }

  function saveToProfile(profileId, data) {
    const profiles = getAllProfiles();
    if (!profiles.hasOwnProperty(profileId)) return false;
    
    profiles[profileId] = data;
    
    window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
    return true;
  }

  if (typeof window !== "undefined") {
    window.profileManager = {
      getAllProfiles,
      getProfileMetadata,
      getSelectedProfileId,
      selectProfile,
      getSelectedProfile,
      createProfile,
      deleteProfile,
      getProfileData,
      saveToProfile,
      profileExists
    };
  }
})();
