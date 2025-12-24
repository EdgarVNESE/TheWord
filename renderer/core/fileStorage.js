class FileStorage {
  constructor(storageType = 'session') {
    this.storageType = storageType; 
    this.cache = {};
    this.initialized = false;
  }
  async init() {
    if (this.initialized) return;
    try {
      const data = await window.ipcRenderer.invoke('storage-read', this.storageType);
      if (data && data.success) {
        this.cache = data.data || {};
      } else {
        this.cache = {};
      }
      this.initialized = true;
    } catch (error) {
      console.error(`[FileStorage] Init error:`, error);
      this.cache = {};
      this.initialized = true;
    }
  }
  async save() {
    try {
      const result = await window.ipcRenderer.invoke('storage-write', this.storageType, this.cache);
      if (!result.success) {
        console.error(`[FileStorage] Save failed:`, result.error);
        throw new Error(result.error);
      }
    } catch (error) {
      console.error(`[FileStorage] Save error:`, error);
      throw error;
    }
  }
  async setItem(key, value) {
    await this.init();
    this.cache[key] = value;
    await this.save();
  }
  async getItem(key) {
    await this.init();
    return this.cache[key] || null;
  }
  async removeItem(key) {
    await this.init();
    delete this.cache[key];
    await this.save();
  }
  async clear() {
    this.cache = {};
    await this.save();
  }
  async keys() {
    await this.init();
    return Object.keys(this.cache);
  }
  async length() {
    await this.init();
    return Object.keys(this.cache).length;
  }
  setItemSync(key, value) {
    this.cache[key] = value;
    this.save().catch(err => console.error('[FileStorage] Background save error:', err));
  }
  getItemSync(key) {
    return this.cache[key] || null;
  }
  removeItemSync(key) {
    delete this.cache[key];
    this.save().catch(err => console.error('[FileStorage] Background save error:', err));
  }
  clearSync() {
    this.cache = {};
    this.save().catch(err => console.error('[FileStorage] Background save error:', err));
  }
}
const sessionFileStorage = new FileStorage('session');
if (typeof window !== 'undefined') {
  window.FileStorage = FileStorage;
  window.sessionFileStorage = sessionFileStorage;
}
module.exports = {
  FileStorage,
  sessionFileStorage
};
