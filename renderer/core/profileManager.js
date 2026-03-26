(function () {
  const PROFILES_KEY = "theword_profiles";
  const PROFILE_METADATA_KEY = "theword_profiles_metadata"; 
  let currentSelectedCommune = null;
  let currentSelectedProfile = null;

  function getNextProfileNumber(commune) {
    const profiles = getAllProfiles();
    const communeProfiles = profiles[commune] || {};
    const numbers = Object.keys(communeProfiles).map(name => {
      const match = name.match(/^Hồ sơ (\d+)$/);
      return match ? parseInt(match[1]) : 0;
    }).filter(n => n > 0);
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

  function getAllCommunes() {
    const profiles = getAllProfiles();
    return Object.keys(profiles);
  }

  function getCommuneProfiles(commune) {
    const profiles = getAllProfiles();
    return profiles[commune] || {};
  }

  function getProfileMetadata() {
    try {
      const data = window.fileStorage?.session?.getItemSync(PROFILE_METADATA_KEY);
      const metadata = data || {};
      
      // Migration: Add createdAt for existing profiles that don't have it
      const profiles = getAllProfiles();
      let needsUpdate = false;
      
      Object.keys(profiles).forEach(commune => {
        Object.keys(profiles[commune]).forEach(profileName => {
          if (!metadata[commune]) {
            metadata[commune] = {};
          }
          
          if (!metadata[commune][profileName]) {
            // New profile without any metadata
            metadata[commune][profileName] = {
              createdAt: Date.now(),
              lastUsed: Date.now()
            };
            needsUpdate = true;
          } else if (!metadata[commune][profileName].createdAt) {
            // Existing profile without createdAt
            metadata[commune][profileName].createdAt = metadata[commune][profileName].lastUsed || Date.now();
            needsUpdate = true;
          }
        });
      });
      
      if (needsUpdate) {
        window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
      }
      
      return metadata;
    } catch {
      return {};
    }
  }

  function autoSelectLastUsedProfile() {
    try {
      const profiles = getAllProfiles();
      const communes = Object.keys(profiles);
      
      if (communes.length === 0) {
        return { commune: null, profile: null };
      }
      
      const metadata = getProfileMetadata();
      let lastUsedCommune = null;
      let lastUsedProfile = null;
      let lastUsedTime = 0;
      
      communes.forEach(commune => {
        const communeProfiles = Object.keys(profiles[commune]);
        communeProfiles.forEach(profileName => {
          const profileMeta = metadata[commune]?.[profileName];
          const lastUsed = profileMeta?.lastUsed || 0;
          if (lastUsed > lastUsedTime) {
            lastUsedTime = lastUsed;
            lastUsedCommune = commune;
            lastUsedProfile = profileName;
          }
        });
      });
      
      if (lastUsedCommune && lastUsedProfile) {
        currentSelectedCommune = lastUsedCommune;
        currentSelectedProfile = lastUsedProfile;
        updateProfileMetadata(lastUsedCommune, lastUsedProfile);
        return { commune: lastUsedCommune, profile: lastUsedProfile };
      }
      
      return { commune: null, profile: null };
    } catch (error) {
      return { commune: null, profile: null };
    }
  }

  function updateProfileMetadata(commune, profileName, isNewProfile = false, wordFileName = null, groupMappings = null) {
    try {
      const metadata = getProfileMetadata();
      if (!metadata[commune]) {
        metadata[commune] = {};
      }
      
      if (isNewProfile || !metadata[commune][profileName]) {
        metadata[commune][profileName] = {
          createdAt: Date.now(),
          lastUsed: Date.now(),
          wordFiles: {}
        };
      } else {
        metadata[commune][profileName] = {
          ...metadata[commune][profileName],
          lastUsed: Date.now()
        };
      }
      
      if (wordFileName && metadata[commune][profileName]) {
        if (!metadata[commune][profileName].wordFiles) {
          metadata[commune][profileName].wordFiles = {};
        }
        
        if (!metadata[commune][profileName].wordFiles[wordFileName]) {
          metadata[commune][profileName].wordFiles[wordFileName] = {};
        }
        
        if (groupMappings) {
          metadata[commune][profileName].wordFiles[wordFileName] = groupMappings;
        }
      }
      
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
    } catch (error) {
      console.error('Lỗi cập nhật metadata:', error);
    }
  }

  function getSelectedProfileId() {
    return { commune: currentSelectedCommune, profile: currentSelectedProfile };
  }

  function selectProfile(commune, profileName, wordFileName = null) {
    const profiles = getAllProfiles();
    if (profiles[commune] && profiles[commune][profileName]) {
      currentSelectedCommune = commune;
      currentSelectedProfile = profileName;
      updateProfileMetadata(commune, profileName, false, wordFileName);
      return true;
    }
    return false;
  }

  function getSelectedProfile() {
    if (!currentSelectedCommune || !currentSelectedProfile) return null;
    const profiles = getAllProfiles();
    return profiles[currentSelectedCommune]?.[currentSelectedProfile] || null;
  }

  function profileExists(commune, profileName) {
    const profiles = getAllProfiles();
    return profiles[commune] && profiles[commune].hasOwnProperty(profileName);
  }

  function createProfile(commune, profileName = null) {
    if (!commune) {
      throw new Error('Tên xã không được để trống');
    }
    
    const profiles = getAllProfiles();
    
    if (!profiles[commune]) {
      profiles[commune] = {};
    }
    
    const finalProfileName = profileName || `Hồ sơ ${getNextProfileNumber(commune)}`;
    
    if (profileExists(commune, finalProfileName)) {
      throw new Error(`Hồ sơ "${finalProfileName}" đã tồn tại trong xã "${commune}"`);
    }
    
    profiles[commune][finalProfileName] = {};
    window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
    
    // Cập nhật metadata với createdAt cho hồ sơ mới
    updateProfileMetadata(commune, finalProfileName, true);
    selectProfile(commune, finalProfileName);
    return { commune, profile: finalProfileName };
  }

  function deleteProfile(commune, profileName) {
    const profiles = getAllProfiles();
    if (!profiles[commune] || !profiles[commune][profileName]) return false;
    
    delete profiles[commune][profileName];
    
    if (Object.keys(profiles[commune]).length === 0) {
      delete profiles[commune];
    }
    
    window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
    
    const metadata = getProfileMetadata();
    if (metadata[commune] && metadata[commune][profileName]) {
      delete metadata[commune][profileName];
      if (Object.keys(metadata[commune]).length === 0) {
        delete metadata[commune];
      }
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
    }
    
    if (currentSelectedCommune === commune && currentSelectedProfile === profileName) {
      currentSelectedCommune = null;
      currentSelectedProfile = null;
    }
    
    return true;
  }

  function getProfileData(commune, profileName) {
    const profiles = getAllProfiles();
    return profiles[commune]?.[profileName] || {};
  }

  function saveToProfile(commune, profileName, data) {
    const profiles = getAllProfiles();
    if (!profiles[commune] || !profiles[commune].hasOwnProperty(profileName)) return false;
    profiles[commune][profileName] = data;
    window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
    return true;
  }

  function trackWordFileUsage(commune, profileName, wordFileName, groupMappings = null) {
    try {
      updateProfileMetadata(commune, profileName, false, wordFileName, groupMappings);
    } catch (error) {
      console.error('Lỗi tracking file Word:', error);
    }
  }

  if (typeof window !== "undefined") {
    window.profileManager = {
      getAllProfiles, 
      getAllCommunes,
      getCommuneProfiles,
      getProfileMetadata, 
      getSelectedProfileId, 
      selectProfile, 
      getSelectedProfile, 
      createProfile, 
      deleteProfile, 
      getProfileData,
      saveToProfile,
      profileExists,
      autoSelectLastUsedProfile,
      trackWordFileUsage
    };
  }
})();