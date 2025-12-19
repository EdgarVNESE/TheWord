(async function initStorage() {
  try {
    if (!window.ipcRenderer) {
      console.error('[Storage Init] ipcRenderer not available');
      return;
    }
    await window.sessionFileStorage.init();
    const needMigration = (typeof sessionStorage !== 'undefined' && sessionStorage.length > 0);

    if (needMigration) {
      if (typeof sessionStorage !== 'undefined') {
        const sessionKeys = Object.keys(sessionStorage);
        if (sessionKeys.length > 0) {
          for (const key of sessionKeys) {
            const value = sessionStorage.getItem(key);
            if (value) {
              await window.sessionFileStorage.setItem(key, value);
            }
          }
        }
      }
      try {
        sessionStorage.clear();
      } catch (error) {
        console.warn('[Storage Init] Could not clear browser storage:', error);
      }
    }

    window.addEventListener('beforeunload', async () => {
      try {
        await window.sessionFileStorage.save();
      } catch (error) {
        console.error('[Storage Init] Save error:', error);
      }
    });

    window.saveStorage = async () => {
      try {
        await window.sessionFileStorage.save();
      } catch (error) {
        console.error('[Storage Init] Manual save error:', error);
      }
    };

    if (window.ipcRenderer) {
      window.ipcRenderer.on('app-before-quit', async () => {
        try {
          await window.sessionFileStorage.save();
        } catch (error) {
          console.error('[Storage Init] Final save error:', error);
        }
      });
    }

    window.fileStorage = {
      session: window.sessionFileStorage
    };
    
    window.dispatchEvent(new CustomEvent('storage-ready'));

  } catch (error) {
    console.error('[Storage Init] Error:', error);
  }
})();
