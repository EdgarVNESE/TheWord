(function () {
  async function loadCommunesFromDB() {
    if (window.ipcRenderer) {
      try {
        const result = await window.ipcRenderer.invoke('get-all-communes');
        if (result && result.success && Array.isArray(result.data)) {
          return result.data.map(c => c.name || c);
        }
        return [];
      } catch (error) {
        console.error('Failed to load communes:', error);
        return [];
      }
    }
    return [];
  }

  let cachedCommunes = null;
  
  async function getPredefinedCommunes() {
    if (cachedCommunes === null) {
      cachedCommunes = await loadCommunesFromDB();
    }
    return [...cachedCommunes];
  }

  async function validateCommune(commune) {
    const communes = await getPredefinedCommunes();
    return communes.includes(commune);
  }

  function getCurrentProfileInfo() {
    const selectedId = window.profileManager?.getSelectedProfileId?.();
    if (!selectedId || !selectedId.commune || !selectedId.profile) {return null;}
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
        list.push({commune, profile: profileName, displayName: `${commune} - ${profileName}`, data: communeProfiles[profileName]});
      });
    });
    return list;
  }
  
  function switchToProfile(commune, profileName) {
    try {
      const success = window.profileManager?.selectProfile?.(commune, profileName);
      if (success) {return true;}
      return false;
    } catch (error) {
      return false;
    }
  }
  
  async function createNewProfile(commune, profileName) {
    const isValid = await validateCommune(commune);
    if (!isValid) {return null;}
    try {
      const result = window.profileManager?.createProfile?.(commune, profileName);
      if (result) {return result;}
      return null;
    } catch (error) {
      return null;
    }
  }

  async function getNextProfileNameForCommune(commune) {
    const isValid = await validateCommune(commune);
    if (!isValid) {return null;}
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
  
  function clearCache() {
    cachedCommunes = null;
  }
  
  function deleteProfile(commune, profileName) {
    try {
      const success = window.profileManager?.deleteProfile?.(commune, profileName);
      if (success) {return true;}
      return false;
    } catch (error) {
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
      getNextProfileNameForCommune,
      clearCache
    };
  }
})();