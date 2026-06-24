(function () {
  const PROFILES_KEY = "theword_profiles";
  const PROFILE_METADATA_KEY = "theword_profiles_metadata";
  let currentSelectedCommune = null;
  let currentSelectedProfile = null;
  let profilesCache = null;
  let metadataCache = null;
  let cacheTimestamp = 0;
  const CACHE_TTL = 5000;
  let saveQueue = [];
  let saveInProgress = false;
  function invalidateCache() {
    profilesCache = null;
    metadataCache = null;
    cacheTimestamp = 0;
  }

  function isCacheValid() {
    if (!profilesCache || !metadataCache) return false;
    const now = Date.now();
    return (now - cacheTimestamp) < CACHE_TTL;
  }

  async function loadCacheFromSQLite() {
    try {
      const profilesResult = await window.ipcRenderer.invoke('get-all-profiles');
      if (profilesResult.success) {
        profilesCache = profilesResult.data || {};
      } else {
        profilesCache = {};
      }
      const metadataResult = await window.ipcRenderer.invoke('get-profile-metadata-all');
      if (metadataResult.success) {
        metadataCache = metadataResult.data || {};
      } else {
        metadataCache = {};
      }
      cacheTimestamp = Date.now();
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profilesCache);
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadataCache);
    } catch (error) {
      console.error('❌ Error loading cache:', error);
      profilesCache = {};
      metadataCache = {};
    }
  }

  async function ensureCache() {
    if (!isCacheValid()) {await loadCacheFromSQLite();}
  }

  function getNextProfileNumber(commune) {
    const communeProfiles = profilesCache[commune] || {};
    const numbers = Object.keys(communeProfiles).map(name => {
      const match = name.match(/^Hồ sơ (\d+)$/);
      return match ? parseInt(match[1]) : 0;
    }).filter(n => n > 0);
    return numbers.length === 0 ? 1 : Math.max(...numbers) + 1;
  }

  function getAllProfiles() {
    if (!profilesCache) {profilesCache = window.fileStorage?.session?.getItemSync(PROFILES_KEY) || {};}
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
    const t0 = Date.now();
    if (!metadataCache) {metadataCache = window.fileStorage?.session?.getItemSync(PROFILE_METADATA_KEY) || {};}
    const profiles = getAllProfiles();
    let needsUpdate = false;
    Object.keys(profiles).forEach(commune => {
      Object.keys(profiles[commune]).forEach(profileName => {
        if (!metadataCache[commune]) {metadataCache[commune] = {};}
        if (metadataCache[commune][profileName]) {
          if (!metadataCache[commune][profileName].wordFiles) {
            metadataCache[commune][profileName].wordFiles = {};
            needsUpdate = true;
          }
        }
      });
    });
    if (needsUpdate) {window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadataCache);}
    const elapsed = Date.now() - t0;
    if (elapsed > 10) { console.log(`[PERF getProfileMetadata] time=${elapsed}ms profiles=${Object.keys(profiles).length}`); }
    return metadataCache;
  }

  async function autoSelectLastUsedProfile() {
    try {
      await ensureCache();
      const profiles = getAllProfiles();
      const communes = Object.keys(profiles);
      if (communes.length === 0) {return { commune: null, profile: null };}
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
      if (!metadata[commune]) {metadata[commune] = {};}
      if (isNewProfile || !metadata[commune][profileName]) {
        metadata[commune][profileName] = {createdAt: Date.now(), lastUsed: Date.now(), wordFiles: {}};
      }

      if (wordFileName) {
        if (!metadata[commune][profileName].wordFiles) {metadata[commune][profileName].wordFiles = {};}
        if (groupMappings) {
          metadata[commune][profileName].wordFiles[wordFileName] = groupMappings;
        } else if (!metadata[commune][profileName].wordFiles[wordFileName]) {
          metadata[commune][profileName].wordFiles[wordFileName] = {};
        }
      }

      metadataCache = metadata;
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
    } catch (error) {
      console.error('❌ Error updating metadata:', error);
    }
  }

  function updateLastUsed(commune, profileName) {
    try {
      const metadata = getProfileMetadata();
      if (!metadata[commune]) {metadata[commune] = {};}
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
      metadataCache = metadata;
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
      if (window.ipcRenderer) {
        window.ipcRenderer.invoke('update-profile-last-used', commune, profileName).catch(err => console.error('❌ Error syncing lastUsed to SQLite:', err));
      }
    } catch (error) {
      console.error('❌ Error updating lastUsed:', error);
    }
  }

  function getSelectedProfileId() {
    if (!currentSelectedCommune || !currentSelectedProfile) return null;
    const profileInfo = profilesCache?.[currentSelectedCommune]?.[currentSelectedProfile];
    return {
      commune: currentSelectedCommune, profile: currentSelectedProfile,
      id: profileInfo?.id || null
    };
  }

  function selectProfile(commune, profileName, wordFileName = null) {
    const profiles = getAllProfiles();
    if (profiles[commune] && profiles[commune].hasOwnProperty(profileName)) {
      currentSelectedCommune = commune;
      currentSelectedProfile = profileName;
      if (wordFileName) {
        updateProfileMetadata(commune, profileName, false, wordFileName);
      }
      updateLastUsed(commune, profileName);
      return true;
    }
    return false;
  }

  function getSelectedProfile() {
    if (!currentSelectedCommune || !currentSelectedProfile) return null;
    const profiles = getAllProfiles();
    if (!profiles[currentSelectedCommune]?.hasOwnProperty(currentSelectedProfile)) return null;
    const data = profiles[currentSelectedCommune][currentSelectedProfile];
    return data ?? {};
  }

  function profileExists(commune, profileName) {
    const profiles = getAllProfiles();
    return profiles[commune] && profiles[commune].hasOwnProperty(profileName);
  }

  async function createProfile(commune, profileName = null) {
    try {
      if (!commune) { throw new Error('Tên xã không được để trống');}
      const profiles = getAllProfiles();
      if (!profiles[commune]) {profiles[commune] = {};}
      const finalProfileName = profileName || `Hồ sơ ${getNextProfileNumber(commune)}`;
      if (profileExists(commune, finalProfileName)) {
        throw new Error(`Hồ sơ "${finalProfileName}" đã tồn tại trong xã "${commune}"`);
      }
      const result = await window.ipcRenderer.invoke('create-profile', commune, finalProfileName);
      if (!result.success) { throw new Error(result.error || 'Failed to create profile in SQLite');}
      profiles[commune][finalProfileName] = {};
      profilesCache = profiles;
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
      updateProfileMetadata(commune, finalProfileName, true);
      selectProfile(commune, finalProfileName);
      return { commune, profile: finalProfileName };
    } catch (error) {
      console.error('❌ Error creating profile:', error);
      throw error;
    }
  }

  async function deleteProfile(commune, profileName) {
    try {
      const profiles = getAllProfiles();
      if (!profiles[commune] || !profiles[commune].hasOwnProperty(profileName)) {return { success: false, error: "Profile not found" };}
      const result = await window.ipcRenderer.invoke('delete-profile', commune, profileName);
      if (!result.success) {return { success: false, error: result.error };}
      delete profiles[commune][profileName];
      if (Object.keys(profiles[commune]).length === 0) {delete profiles[commune];}
      profilesCache = profiles;
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
      const metadata = getProfileMetadata();
      if (metadata[commune] && metadata[commune][profileName]) {
        delete metadata[commune][profileName];
        if (Object.keys(metadata[commune]).length === 0) {delete metadata[commune];}
        metadataCache = metadata;
        window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
      }
      if (currentSelectedCommune === commune && currentSelectedProfile === profileName) {
        currentSelectedCommune = null;
        currentSelectedProfile = null;
      }
      return { success: true };
    } catch (error) {
      console.error('❌ Error deleting profile:', error);
      return { success: false, error: error.message };
    }
  }

  async function renameProfile(commune, oldProfileName, newProfileName) {
    try {
      const profiles = getAllProfiles();
      if (!profiles[commune] || !profiles[commune].hasOwnProperty(oldProfileName)) {return { success: false, error: "Profile not found" };}
      if (profiles[commune][newProfileName]) {
        return { success: false, error: `Profile "${newProfileName}" already exists` };
      }
      const result = await window.ipcRenderer.invoke('rename-profile', commune, oldProfileName, newProfileName);
      if (!result.success) {return { success: false, error: result.error };}
      profiles[commune][newProfileName] = profiles[commune][oldProfileName];
      delete profiles[commune][oldProfileName];
      profilesCache = profiles;
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
      const metadata = getProfileMetadata();
      if (metadata[commune] && metadata[commune][oldProfileName]) {
        metadata[commune][newProfileName] = metadata[commune][oldProfileName];
        delete metadata[commune][oldProfileName];
        metadataCache = metadata;
        window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
      }
      if (currentSelectedCommune === commune && currentSelectedProfile === oldProfileName) {
        currentSelectedCommune = commune;
        currentSelectedProfile = newProfileName;
      }
      if (window.clearBCNBNCNCache) {window.clearBCNBNCNCache();}
      return { success: true };
    } catch (error) {
      console.error('❌ Error renaming profile:', error);
      return { success: false, error: error.message };
    }
  }

  async function moveProfile(fromCommune, profileName, toCommune, newProfileName = null) {
    try {
      const profiles = getAllProfiles();
      if (!profiles[fromCommune] || !profiles[fromCommune].hasOwnProperty(profileName)) {return { success: false, error: "Profile not found" };}
      const finalProfileName = newProfileName || profileName;
      if (profiles[toCommune] && profiles[toCommune].hasOwnProperty(finalProfileName)) {
        return { success: false, error: `Profile "${finalProfileName}" already exists in "${toCommune}"` };
      }
      const result = await window.ipcRenderer.invoke('move-profile', fromCommune, profileName, toCommune, newProfileName);
      if (!result.success) {return { success: false, error: result.error };}
      if (!profiles[toCommune]) {profiles[toCommune] = {};}
      profiles[toCommune][finalProfileName] = profiles[fromCommune][profileName];
      delete profiles[fromCommune][profileName];
      if (Object.keys(profiles[fromCommune]).length === 0) {delete profiles[fromCommune];}
      profilesCache = profiles;
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
      const metadata = getProfileMetadata();
      if (!metadata[toCommune]) {metadata[toCommune] = {};}
      if (metadata[fromCommune] && metadata[fromCommune][profileName]) {
        metadata[toCommune][finalProfileName] = metadata[fromCommune][profileName];
        delete metadata[fromCommune][profileName];
        if (Object.keys(metadata[fromCommune]).length === 0) {
          delete metadata[fromCommune];
        }
      }
      metadataCache = metadata;
      window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
      if (currentSelectedCommune === fromCommune && currentSelectedProfile === profileName) {
        currentSelectedCommune = toCommune;
        currentSelectedProfile = finalProfileName;
      }
      if (window.clearBCNBNCNCache) {window.clearBCNBNCNCache();}
      return { success: true };
    } catch (error) {
      console.error('❌ Error moving profile:', error);
      return { success: false, error: error.message };
    }
  }

  function getProfileData(commune, profileName) {
    const profiles = getAllProfiles();
    const profileData = profiles[commune]?.[profileName];
    // null = not yet loaded from SQLite, {} = loaded but empty
    return profileData ?? null;
  }


  // Load wordFiles (history) from SQLite into metadata cache
  async function loadWordFileMappingsIntoMetadata(commune, profileName) {
    try {
      const result = await window.ipcRenderer.invoke("get-word-file-mappings", commune, profileName);
      if (result.success && result.data) {
        const metadata = getProfileMetadata();
        if (!metadata[commune]) {metadata[commune] = {};}
        if (!metadata[commune][profileName]) {
          metadata[commune][profileName] = {createdAt: Date.now(), lastUsed: Date.now(), wordFiles: {}};
        }
        if (!metadata[commune][profileName].wordFiles) {
          metadata[commune][profileName].wordFiles = {};
        }
        // Transform raw rows {word_file, placeholder, group_key} to {wordFile: {placeholder: groupKey}}
        for (const row of result.data) {
          if (!metadata[commune][profileName].wordFiles[row.word_file]) {
            metadata[commune][profileName].wordFiles[row.word_file] = {};
          }
          metadata[commune][profileName].wordFiles[row.word_file][row.placeholder] = row.group_key;
        }
        metadataCache = metadata;
        window.fileStorage?.session?.setItemSync(PROFILE_METADATA_KEY, metadata);
      }
    } catch (error) {
      console.error(" Error loading word file mappings:", error);
    }
    return false;
  }

  // Load profile data from SQLite only when actually needed (lazy loading)
  async function ensureProfileDataLoaded(commune, profileName) {
    const profiles = getAllProfiles();
    if (!profiles[commune] || !profiles[commune].hasOwnProperty(profileName)) {
      return false;
    }
    if (profiles[commune][profileName] !== null) {
      // Data already loaded, but still load wordFiles (history) into metadata
      await loadWordFileMappingsIntoMetadata(commune, profileName);
      return true;
    }
    try {
      const result = await window.ipcRenderer.invoke("get-profile-data", commune, profileName);
      if (result.success) {
        profiles[commune][profileName] = result.data || {};
        profilesCache = profiles;
        window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
      }
    } catch (error) {
      console.error(" Error loading profile data:", error);
      profiles[commune][profileName] = {};
    }
    // Load wordFiles (history) into metadata
    await loadWordFileMappingsIntoMetadata(commune, profileName);
    return true;
  }
  async function processSaveQueue() {
    if (saveInProgress || saveQueue.length === 0) return;
    saveInProgress = true;
    while (saveQueue.length > 0) {
      const job = saveQueue.shift();
      try {
        await job.fn();
      } catch (error) {
        console.error(`❌ Save queue error:`, error);
      }
    }
    saveInProgress = false;
  }

  async function saveToProfile(commune, profileName, data) {
    const profiles = getAllProfiles();
    if (!profiles[commune] || !profiles[commune].hasOwnProperty(profileName)) {return false;}

    // Update session cache immediately (no DB, always fast)
    profiles[commune][profileName] = data;
    profilesCache = profiles;
    window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);

    if (!window.ipcRenderer) return true;

    // Queue DB writes to prevent "database is locked"
    saveQueue.push({
      fn: async () => {
        const t0 = Date.now();
        try {
          const existingProfileData = profilesCache[commune]?.[profileName] ?? {};
          const nextGroupKeys = new Set(Object.keys(data || {}));
          const existingGroupKeys = Object.keys(existingProfileData);

          // Delete removed groups
          const toDelete = existingGroupKeys.filter(k => !nextGroupKeys.has(k) && !k.startsWith('fromProfile') && !k.startsWith('sourceGroup'));
          for (const groupKey of toDelete) {
            try {
              await window.ipcRenderer.invoke('delete-data-group', commune, profileName, groupKey);
            } catch (e) {}
          }

          // Build groups map (skip fromProfile/sourceGroup placeholders)
          const groupsToSave = {};
          for (const [groupKey, groupData] of Object.entries(data)) {
            if (groupData && typeof groupData === 'object' && (groupData.fromProfile || groupData.sourceGroup)) {
              continue;
            }
            groupsToSave[groupKey] = groupData;
          }

          if (Object.keys(groupsToSave).length > 0) {
            await window.ipcRenderer.invoke('save-data-groups-batch', commune, profileName, groupsToSave);
          }
        } catch (error) {
          console.error('❌ Error syncing data to SQLite:', error);
        }
        if (Date.now() - t0 > 50) { console.log(`[PERF saveToProfile] DB write=${Date.now()-t0}ms groups=${Object.keys(data).length}`); }
      }
    });

    processSaveQueue();
    return true;
  }

  async function trackWordFileUsage(commune, profileName, wordFileName, groupMappings = null) {
    try {
      updateProfileMetadata(commune, profileName, false, wordFileName, groupMappings);
      const payload = groupMappings || {};
      if (window.ipcRenderer) {
        await window.ipcRenderer.invoke('sync-word-file-mappings', commune, profileName, {
          [wordFileName]: payload
        });
      }
      if (window.clearBCNBNCNCache) {window.clearBCNBNCNCache();}
    } catch (error) {
      console.error('❌ Error tracking file Word:', error);
    }
  }

  async function deleteDataGroup(commune, profileName, groupKey) {
    try {
      const profiles = getAllProfiles();
      if (!profiles[commune] || !profiles[commune].hasOwnProperty(profileName)) {return { success: false, error: "Profile not found" };}
      const profileData = profiles[commune][profileName];
      if (!profileData[groupKey]) {return { success: false, error: 'Data group not found' };}
      const result = await window.ipcRenderer.invoke('delete-data-group', commune, profileName, groupKey);
      if (!result.success) {return { success: false, error: result.error };}
      delete profileData[groupKey];
      
      const derivedGroups = [];
      Object.keys(profiles).forEach(c => {
        const communeData = profiles[c];
        if (!communeData || typeof communeData !== 'object') return;
        Object.keys(communeData).forEach(p => {
          const pData = communeData[p];
          if (!pData || typeof pData !== 'object') return;
          Object.keys(pData).forEach(gKey => {
            const gData = pData[gKey];
            if (gData && typeof gData === 'object' && gData.fromProfile && gData.sourceGroup) {
              if (gData.fromProfile.commune === commune && 
                  gData.fromProfile.profile === profileName && 
                  gData.sourceGroup === groupKey) {
                derivedGroups.push({ commune: c, profile: p, groupKey: gKey });
                delete profiles[c][p][gKey];
              }
            }
          });
        });
      });
      
      profilesCache = profiles;
      window.fileStorage?.session?.setItemSync(PROFILES_KEY, profiles);
      if (window.clearBCNBNCNCache) {window.clearBCNBNCNCache();}
      const cascadeDeleted = result.cascadeDeleted || derivedGroups.length;
      return { success: true, cascadeDeleted };
    } catch (error) {
      console.error('❌ Error deleting data group:', error);
      return { success: false, error: error.message };
    }
  }

  async function initialize() {await ensureCache();}
  if (typeof window !== "undefined") {
    window.addEventListener('storage-ready', () => {
      initialize().catch(err => {
        console.error('❌ Failed to initialize profile manager:', err);
      });
    });
  }

  if (typeof window !== "undefined") {
    window.profileManager = {getAllProfiles, getAllCommunes, getCommuneProfiles, getProfileMetadata, getSelectedProfileId,
      selectProfile, getSelectedProfile, createProfile, deleteProfile, renameProfile, moveProfile, getProfileData, ensureProfileDataLoaded,
      saveToProfile, profileExists, autoSelectLastUsedProfile, trackWordFileUsage, deleteDataGroup, updateLastUsed,
      invalidateCache, ensureCache,
      _cache: {
        get profiles() { return profilesCache; },
        get metadata() { return metadataCache; },
        get timestamp() { return cacheTimestamp; },
        get isValid() { return isCacheValid(); }
      }
    };
  }
})();
