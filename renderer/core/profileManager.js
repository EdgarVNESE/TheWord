(function () {
  // ========== SMART HYBRID PROFILE MANAGER ==========
  // SQLite = Source of Truth (persistent storage)
  // Memory Cache = Fast read access
  // All writes go to SQLite first, then update cache
  
  const PROFILES_KEY = "theword_profiles";
  const PROFILE_METADATA_KEY = "theword_profiles_metadata";
  
  let currentSelectedCommune = null;
  let currentSelectedProfile = null;
  
  // Memory cache
  let profilesCache = null;
  let metadataCache = null;
  let cacheTimestamp = 0;
  const CACHE_TTL = 5000; // 5 seconds

  // ========== CACHE MANAGEMENT ==========

  function invalidateCache() {
    profilesCache = null;
    metadataCache = null;
    cacheTimestamp = 0;
    console.log('🗑️ Cache invalidated');
  }

  function isCacheValid() {
    if (!profilesCache || !metadataCache) return false;
    const now = Date.now();
    return (now - cacheTimestamp) < CACHE_TTL;
  }

  async function loadCacheFromSQLite() {
    try {
      console.log('📥 Loading cache from SQLite...');
      
      // Load profiles
      const profilesResult = await window.ipcRenderer.invoke('get-all-profiles');
      if (profilesResult.success) {
        profilesCache = profilesResult.data || {};
      } else {
        profilesCache = {};
      }

      // Load metadata
      const metadataResult = await window.ipcRenderer.invoke('get-profile-metadata-all');
      if (metadataResult.success) {
        metadataCache = metadataResult.data || {};
      } else {
        metadataCache = {};
      }

      cacheTimestamp = Date.now();
      
      // Sync to memory storage for compatibility
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profilesCache);
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadataCache);
      
      console.log('✅ Cache loaded from SQLite');
    } catch (error) {
      console.error('❌ Error loading cache:', error);
      profilesCache = {};
      metadataCache = {};
    }
  }

  async function ensureCache() {
    if (!isCacheValid()) {
      await loadCacheFromSQLite();
    }
  }

  // ========== HELPER FUNCTIONS ==========

  function getNextProfileNumber(commune) {
    const communeProfiles = profilesCache[commune] || {};
    const numbers = Object.keys(communeProfiles).map(name => {
      const match = name.match(/^Hồ sơ (\d+)$/);
      return match ? parseInt(match[1]) : 0;
    }).filter(n => n > 0);
    return numbers.length === 0 ? 1 : Math.max(...numbers) + 1;
  }

  // ========== CORE FUNCTIONS (HYBRID) ==========

  function getAllProfiles() {
    // Return from cache (sync for compatibility)
    if (!profilesCache) {
      // Fallback to memory storage
      profilesCache = window.fileStorage?.session?.getItemSync(PROFILES_KEY) || {};
    }
    return profilesCache;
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
    // Return from cache (sync for compatibility)
    if (!metadataCache) {
      // Fallback to memory storage
      metadataCache = window.fileStorage?.session?.getItemSync(PROFILE_METADATA_KEY) || {};
    }
    
    // ✅ CHỈ return metadata, KHÔNG tự động tạo mới
    // Metadata chỉ được tạo khi:
    // 1. createProfile() - tạo profile mới với createdAt và lastUsed
    // 2. updateProfileMetadata() với isNewProfile=true
    
    // Chỉ ensure wordFiles structure nếu thiếu
    const profiles = getAllProfiles();
    let needsUpdate = false;
    
    Object.keys(profiles).forEach(commune => {
      Object.keys(profiles[commune]).forEach(profileName => {
        if (!metadataCache[commune]) {
          metadataCache[commune] = {};
        }
        
        // Chỉ ensure wordFiles structure, KHÔNG tạo metadata mới
        if (metadataCache[commune][profileName]) {
          if (!metadataCache[commune][profileName].wordFiles) {
            metadataCache[commune][profileName].wordFiles = {};
            needsUpdate = true;
          }
        }
        // ✅ KHÔNG tạo metadata mới nếu chưa có
        // Để createProfile() hoặc updateProfileMetadata() tạo
      });
    });
    
    if (needsUpdate) {
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadataCache);
    }
    
    return metadataCache;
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
        // KHÔNG update lastUsed khi auto-select
        return { commune: lastUsedCommune, profile: lastUsedProfile };
      }
      
      return { commune: null, profile: null };
    } catch (error) {
      console.error('❌ Error auto-selecting profile:', error);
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
        // KHÔNG update lastUsed ở đây
        // Chỉ update wordFiles nếu có
        if (wordFileName) {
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
      }
      
      // Update cache
      metadataCache = metadata;
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
    } catch (error) {
      console.error('❌ Error updating metadata:', error);
    }
  }

  function updateLastUsed(commune, profileName) {
    try {
      const metadata = getProfileMetadata();
      if (!metadata[commune]) {
        metadata[commune] = {};
      }
      
      if (!metadata[commune][profileName]) {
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
      
      // Update cache
      metadataCache = metadata;
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
      
      console.log(`📝 [updateLastUsed] Updated: ${commune}/${profileName} at ${Date.now()}`);
      
      // ✅ Sync to SQLite via IPC
      if (window.ipcRenderer) {
        window.ipcRenderer.invoke('update-profile-last-used', commune, profileName)
          .catch(err => console.error('❌ Error syncing lastUsed to SQLite:', err));
      }
    } catch (error) {
      console.error('❌ Error updating lastUsed:', error);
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
      
      // Update wordFiles metadata nếu có
      if (wordFileName) {
        updateProfileMetadata(commune, profileName, false, wordFileName);
      }
      
      // Update lastUsed khi select
      updateLastUsed(commune, profileName);
      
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

  async function createProfile(commune, profileName = null) {
    try {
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
      
      // 1. Create in SQLite first
      const result = await window.ipcRenderer.invoke('create-profile', commune, finalProfileName);
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to create profile in SQLite');
      }
      
      // 2. Update cache
      profiles[commune][finalProfileName] = {};
      profilesCache = profiles;
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
      
      // 3. Update metadata
      updateProfileMetadata(commune, finalProfileName, true);
      
      // 4. Select profile
      selectProfile(commune, finalProfileName);
      
      console.log(`✅ Created profile: ${commune}/${finalProfileName}`);
      return { commune, profile: finalProfileName };
    } catch (error) {
      console.error('❌ Error creating profile:', error);
      throw error;
    }
  }

  async function deleteProfile(commune, profileName) {
    try {
      const profiles = getAllProfiles();
      if (!profiles[commune] || !profiles[commune][profileName]) {
        return { success: false, error: 'Profile not found' };
      }
      
      // 1. Delete from SQLite first
      const result = await window.ipcRenderer.invoke('delete-profile', commune, profileName);
      
      if (!result.success) {
        return { success: false, error: result.error };
      }
      
      // 2. Update cache
      delete profiles[commune][profileName];
      if (Object.keys(profiles[commune]).length === 0) {
        delete profiles[commune];
      }
      profilesCache = profiles;
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
      
      // 3. Update metadata
      const metadata = getProfileMetadata();
      if (metadata[commune] && metadata[commune][profileName]) {
        delete metadata[commune][profileName];
        if (Object.keys(metadata[commune]).length === 0) {
          delete metadata[commune];
        }
        metadataCache = metadata;
        window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
      }
      
      // 4. Clear current selection if needed
      if (currentSelectedCommune === commune && currentSelectedProfile === profileName) {
        currentSelectedCommune = null;
        currentSelectedProfile = null;
      }
      
      console.log(`✅ Deleted profile: ${commune}/${profileName}`);
      return { success: true };
    } catch (error) {
      console.error('❌ Error deleting profile:', error);
      return { success: false, error: error.message };
    }
  }

  async function renameProfile(commune, oldProfileName, newProfileName) {
    try {
      const profiles = getAllProfiles();
      if (!profiles[commune] || !profiles[commune][oldProfileName]) {
        return { success: false, error: 'Profile not found' };
      }

      if (profiles[commune][newProfileName]) {
        return { success: false, error: `Profile "${newProfileName}" already exists` };
      }

      // 1. Rename in SQLite first
      const result = await window.ipcRenderer.invoke('rename-profile', commune, oldProfileName, newProfileName);
      
      if (!result.success) {
        return { success: false, error: result.error };
      }

      // 2. Update cache
      profiles[commune][newProfileName] = profiles[commune][oldProfileName];
      delete profiles[commune][oldProfileName];
      profilesCache = profiles;
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);

      // 3. Update metadata
      const metadata = getProfileMetadata();
      if (metadata[commune] && metadata[commune][oldProfileName]) {
        metadata[commune][newProfileName] = metadata[commune][oldProfileName];
        delete metadata[commune][oldProfileName];
        metadataCache = metadata;
        window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
      }

      // 4. Update current selection if needed
      if (currentSelectedCommune === commune && currentSelectedProfile === oldProfileName) {
        currentSelectedCommune = commune;
        currentSelectedProfile = newProfileName;
      }

      // 5. Clear BCN/BNCN cache
      if (window.clearBCNBNCNCache) {
        window.clearBCNBNCNCache();
      }

      console.log(`✅ Renamed profile: ${commune}/${oldProfileName} → ${newProfileName}`);
      return { success: true };
    } catch (error) {
      console.error('❌ Error renaming profile:', error);
      return { success: false, error: error.message };
    }
  }

  async function moveProfile(fromCommune, profileName, toCommune, newProfileName = null) {
    try {
      const profiles = getAllProfiles();
      if (!profiles[fromCommune] || !profiles[fromCommune][profileName]) {
        return { success: false, error: 'Profile not found' };
      }

      const finalProfileName = newProfileName || profileName;
      
      // Check if profile exists in target commune
      if (profiles[toCommune] && profiles[toCommune][finalProfileName]) {
        return { success: false, error: `Profile "${finalProfileName}" already exists in "${toCommune}"` };
      }

      // 1. Move in SQLite first
      const result = await window.ipcRenderer.invoke('move-profile', fromCommune, profileName, toCommune, newProfileName);
      
      if (!result.success) {
        return { success: false, error: result.error };
      }

      // 2. Update cache
      if (!profiles[toCommune]) {
        profiles[toCommune] = {};
      }
      profiles[toCommune][finalProfileName] = profiles[fromCommune][profileName];
      delete profiles[fromCommune][profileName];
      
      // Remove empty commune
      if (Object.keys(profiles[fromCommune]).length === 0) {
        delete profiles[fromCommune];
      }
      
      profilesCache = profiles;
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);

      // 3. Update metadata
      const metadata = getProfileMetadata();
      if (!metadata[toCommune]) {
        metadata[toCommune] = {};
      }
      
      if (metadata[fromCommune] && metadata[fromCommune][profileName]) {
        metadata[toCommune][finalProfileName] = metadata[fromCommune][profileName];
        delete metadata[fromCommune][profileName];
        
        // Remove empty commune metadata
        if (Object.keys(metadata[fromCommune]).length === 0) {
          delete metadata[fromCommune];
        }
      }
      
      metadataCache = metadata;
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);

      // 4. Update current selection if needed
      if (currentSelectedCommune === fromCommune && currentSelectedProfile === profileName) {
        currentSelectedCommune = toCommune;
        currentSelectedProfile = finalProfileName;
      }

      // 5. Clear BCN/BNCN cache
      if (window.clearBCNBNCNCache) {
        window.clearBCNBNCNCache();
      }

      console.log(`✅ Moved profile: ${fromCommune}/${profileName} → ${toCommune}/${finalProfileName}`);
      return { success: true };
    } catch (error) {
      console.error('❌ Error moving profile:', error);
      return { success: false, error: error.message };
    }
  }

  function getProfileData(commune, profileName) {
    const profiles = getAllProfiles();
    return profiles[commune]?.[profileName] || {};
  }

  function saveToProfile(commune, profileName, data) {
    const profiles = getAllProfiles();
    if (!profiles[commune] || !profiles[commune].hasOwnProperty(profileName)) {
      return false;
    }
    profiles[commune][profileName] = data;
    profilesCache = profiles;
    window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
    return true;
  }

  function trackWordFileUsage(commune, profileName, wordFileName, groupMappings = null) {
    try {
      updateProfileMetadata(commune, profileName, false, wordFileName, groupMappings);
      if (window.clearBCNBNCNCache) {
        window.clearBCNBNCNCache();
      }
    } catch (error) {
      console.error('❌ Error tracking file Word:', error);
    }
  }

  async function deleteDataGroup(commune, profileName, groupKey) {
    try {
      const profiles = getAllProfiles();
      if (!profiles[commune] || !profiles[commune][profileName]) {
        return { success: false, error: 'Profile not found' };
      }
      
      const profileData = profiles[commune][profileName];
      if (!profileData[groupKey]) {
        return { success: false, error: 'Data group not found' };
      }
      
      // 1. Delete from SQLite first
      const result = await window.ipcRenderer.invoke('delete-data-group', commune, profileName, groupKey);
      
      if (!result.success) {
        return { success: false, error: result.error };
      }
      
      // 2. Update cache
      delete profileData[groupKey];
      profilesCache = profiles;
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
      
      // 3. Clear BCN/BNCN cache
      if (window.clearBCNBNCNCache) {
        window.clearBCNBNCNCache();
      }
      
      console.log(`✅ Deleted data group: ${groupKey}`);
      return { success: true };
    } catch (error) {
      console.error('❌ Error deleting data group:', error);
      return { success: false, error: error.message };
    }
  }

  // ========== INITIALIZATION ==========

  async function initialize() {
    console.log('🔄 Initializing Smart Hybrid Profile Manager...');
    await ensureCache();
    console.log('✅ Smart Hybrid Profile Manager initialized');
  }

  // Auto-initialize when storage is ready
  if (typeof window !== "undefined") {
    window.addEventListener('storage-ready', () => {
      initialize().catch(err => {
        console.error('❌ Failed to initialize profile manager:', err);
      });
    });
  }

  // ========== EXPORT ==========

  if (typeof window !== "undefined") {
    window.profileManager = {
      // Core functions (sync for compatibility)
      getAllProfiles,
      getAllCommunes,
      getCommuneProfiles,
      getProfileMetadata,
      getSelectedProfileId,
      selectProfile,
      getSelectedProfile,
      createProfile, // async
      deleteProfile, // async
      renameProfile, // async
      moveProfile, // async
      getProfileData,
      saveToProfile,
      profileExists,
      autoSelectLastUsedProfile,
      trackWordFileUsage,
      deleteDataGroup, // async
      updateLastUsed, // Update lastUsed manually
      
      // Cache management
      invalidateCache,
      ensureCache,
      
      // Internal (for debugging)
      _cache: {
        get profiles() { return profilesCache; },
        get metadata() { return metadataCache; },
        get timestamp() { return cacheTimestamp; },
        get isValid() { return isCacheValid(); }
      }
    };

    console.log('✅ Smart Hybrid Profile Manager loaded');
  }
})();
