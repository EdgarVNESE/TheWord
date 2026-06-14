class LandPriceManager {
  constructor() {
    this.landPrices = {};
    this._flatCache = null;
    this.initialized = false;
    this._initPromise = null;
  }

  async init() {
    if (this.initialized) return true;
    if (this._initPromise) return this._initPromise;
    this._initPromise = (async () => {
      try {
        await this.loadFromStorage();
        this.initialized = true;
        return true;
      } catch (error) {
        console.error('Failed to initialize land price manager:', error);
        return false;
      } finally {
        this._initPromise = null;
      }
    })();
    return this._initPromise;
  }

  async ensureReady() {
    return this.init();
  }

  async loadFromStorage() {
    try {
      if (window.ipcRenderer) {
        const result = await window.ipcRenderer.invoke('land-price-read');
        if (result.success && result.data) {
          this.landPrices = result.data || {};
          this._invalidateCache();
        }
      }
    } catch (error) {
      console.error('Failed to load land prices:', error);
      this.landPrices = {};
    }
  }

  _getCommuneItems(communeData) {
    if (Array.isArray(communeData)) return communeData;
    if (communeData && Array.isArray(communeData.items)) return communeData.items;
    return [];
  }

  _getCommuneEntry(landType, commune) {
    const raw = this.landPrices[landType]?.[commune];
    if (!raw) return { items: [], note: '' };
    if (Array.isArray(raw)) return { items: raw, note: '' };
    return {
      items: Array.isArray(raw.items) ? raw.items : [],
      note: raw.note || ''
    };
  }

  _ensureCommuneItemsArray(landType, commune) {
    if (!this.landPrices[landType]) this.landPrices[landType] = {};
    const raw = this.landPrices[landType][commune];
    if (!raw) {
      this.landPrices[landType][commune] = [];
      return this.landPrices[landType][commune];
    }
    if (Array.isArray(raw)) return raw;
    if (!raw.items) raw.items = [];
    return raw.items;
  }

  async setCommuneNote(landType, commune, note) {
    if (!landType || !commune) {
      throw new Error('landType và commune là bắt buộc');
    }

    if (!this.landPrices[landType]) {
      this.landPrices[landType] = {};
    }

    const raw = this.landPrices[landType][commune];
    const trimmedNote = (note || '').trim();

    if (Array.isArray(raw)) {
      if (!trimmedNote) return true;
      this.landPrices[landType][commune] = { note: trimmedNote, items: raw };
    } else if (raw && typeof raw === 'object') {
      const items = Array.isArray(raw.items) ? raw.items : [];
      if (trimmedNote) {
        raw.note = trimmedNote;
        if (!raw.items) raw.items = items;
      } else if (items.length > 0) {
        this.landPrices[landType][commune] = items;
      } else {
        delete this.landPrices[landType][commune];
        if (Object.keys(this.landPrices[landType]).length === 0) {
          delete this.landPrices[landType];
        }
      }
    } else if (trimmedNote) {
      this.landPrices[landType][commune] = { note: trimmedNote, items: [] };
    }

    await this.saveToStorage();
    return true;
  }

  getCommuneNote(landType, commune) {
    return this._getCommuneEntry(landType, commune).note;
  }

  _convertHierarchicalToFlat() {
    if (this._flatCache) return this._flatCache;
    
    const flat = [];
    Object.entries(this.landPrices).forEach(([landType, communes]) => {
      Object.entries(communes).forEach(([commune, communeData]) => {
        this._getCommuneItems(communeData).forEach(item => {
          flat.push({ landType, commune, ...item });
        });
      });
    });
    
    this._flatCache = flat;
    return flat;
  }

  _invalidateCache() {
    this._flatCache = null;
  }

  async saveToStorage() {
    try {
      if (window.ipcRenderer) {
        const result = await window.ipcRenderer.invoke('land-price-write', this.landPrices);
        this._invalidateCache();
        return result.success;
      }
      return false;
    } catch (error) {
      console.error('Failed to save land prices:', error);
      return false;
    }
  }

  async addLandPrice(landPriceData) {
    try {
      const landType = landPriceData.landType || '';
      const commune = landPriceData.commune || '';
      if (!landType || !commune) {
        throw new Error('landType và commune là bắt buộc');
      }

      const newLandPrice = {
        id: landPriceData.id || this.generateId(),
        stt: landPriceData.stt || '',
        subUnit: landPriceData.subUnit || '', 
        vt1: landPriceData.vt1 || '',
        vt2: landPriceData.vt2 || '', 
        vt3: landPriceData.vt3 || '', 
        vt4: landPriceData.vt4 || '', 
        roadFrom: landPriceData.roadFrom || '', 
        roadTo: landPriceData.roadTo || ''
      };

      if (!this.landPrices[landType]) {
        this.landPrices[landType] = {};
      }
      const items = this._ensureCommuneItemsArray(landType, commune);
      items.push(newLandPrice);
      await this.saveToStorage();
      return { ...newLandPrice, landType, commune };
    } catch (error) {
      console.error('Failed to add land price:', error);
      throw error;
    }
  }

  _normalizeForCompare(value) {
    if (!value || value === '') return '';
    return String(value).trim();
  }

  findByAttributes(landType, commune, stt, subUnit, roadFrom, roadTo) {
    const items = this._getCommuneEntry(landType, commune).items;
    const normalizedStt = this._normalizeForCompare(stt);
    const normalizedSubUnit = this._normalizeForCompare(subUnit);
    const normalizedRoadFrom = this._normalizeForCompare(roadFrom);
    const normalizedRoadTo = this._normalizeForCompare(roadTo);
    
    return items.find(item => {
      return this._normalizeForCompare(item.stt) === normalizedStt &&
             this._normalizeForCompare(item.subUnit) === normalizedSubUnit &&
             this._normalizeForCompare(item.roadFrom) === normalizedRoadFrom &&
             this._normalizeForCompare(item.roadTo) === normalizedRoadTo;
    });
  }

  _cleanupEmptyCommune(landType, commune) {
    if (!this.landPrices[landType]?.[commune]) return;
    const entry = this._getCommuneEntry(landType, commune);
    if (entry.items.length === 0 && !entry.note) {
      delete this.landPrices[landType][commune];
      if (Object.keys(this.landPrices[landType]).length === 0) {
        delete this.landPrices[landType];
      }
    }
  }

  async updateLandPrice(id, updates) {
    try {
      const flatList = this._convertHierarchicalToFlat();
      const item = flatList.find(lp => lp.id === id);
      
      if (!item) {
        throw new Error('Land price not found');
      }

      const oldLandType = item.landType;
      const oldCommune = item.commune;
      const newLandType = updates.landType || oldLandType;
      const newCommune = updates.commune || oldCommune;

      const updatedItem = {
        id,
        stt: updates.stt !== undefined ? updates.stt : item.stt,
        subUnit: updates.subUnit !== undefined ? updates.subUnit : item.subUnit,
        vt1: updates.vt1 !== undefined ? updates.vt1 : item.vt1,
        vt2: updates.vt2 !== undefined ? updates.vt2 : item.vt2,
        vt3: updates.vt3 !== undefined ? updates.vt3 : item.vt3,
        vt4: updates.vt4 !== undefined ? updates.vt4 : item.vt4,
        roadFrom: updates.roadFrom !== undefined ? updates.roadFrom : item.roadFrom,
        roadTo: updates.roadTo !== undefined ? updates.roadTo : item.roadTo
      };

      const oldEntry = this._getCommuneEntry(oldLandType, oldCommune);
      const oldItems = oldEntry.items;
      const index = oldItems.findIndex(i => i.id === id);

      if (oldLandType === newLandType && oldCommune === newCommune) {
        if (index !== -1) {
          oldItems[index] = updatedItem;
        }
      } else {
        if (index !== -1) {
          oldItems.splice(index, 1);
          this._cleanupEmptyCommune(oldLandType, oldCommune);
        }
        if (!this.landPrices[newLandType]) {
          this.landPrices[newLandType] = {};
        }
        this._ensureCommuneItemsArray(newLandType, newCommune).push(updatedItem);
      }

      await this.saveToStorage();
      
      return { ...updatedItem, landType: newLandType, commune: newCommune };
    } catch (error) {
      console.error('Failed to update land price:', error);
      throw error;
    }
  }

  async deleteLandPrice(id) {
    try {
      let found = false;
      for (const [landType, communes] of Object.entries(this.landPrices)) {
        for (const [commune, communeData] of Object.entries(communes)) {
          const entry = this._getCommuneEntry(landType, commune);
          const index = entry.items.findIndex(item => item.id === id);
          if (index !== -1) {
            entry.items.splice(index, 1);
            found = true;
            if (entry.items.length === 0 && !entry.note) {
              delete this.landPrices[landType][commune];
            }
            if (Object.keys(this.landPrices[landType]).length === 0) {
              delete this.landPrices[landType];
            }
            break;
          }
        }
        if (found) break;
      }

      if (!found) {
        throw new Error('Land price not found');
      }

      await this.saveToStorage();
      return true;
    } catch (error) {
      console.error('Failed to delete land price:', error);
      throw error;
    }
  }

  async deleteBulk(ids) {
    try {
      const idsSet = new Set(ids);
      
      for (const [landType, communes] of Object.entries(this.landPrices)) {
        for (const [commune, communeData] of Object.entries(communes)) {
          const items = this._getCommuneItems(communeData);
          const filtered = items.filter(item => !idsSet.has(item.id));
          if (Array.isArray(communeData)) {
            this.landPrices[landType][commune] = filtered;
          } else {
            communeData.items = filtered;
          }
          const note = Array.isArray(communeData) ? '' : (communeData.note || '');
          if (filtered.length === 0 && !note) {
            delete this.landPrices[landType][commune];
          }
        }
        if (Object.keys(this.landPrices[landType]).length === 0) {
          delete this.landPrices[landType];
        }
      }

      await this.saveToStorage();
      return true;
    } catch (error) {
      console.error('Failed to delete land prices in bulk:', error);
      throw error;
    }
  }

  getAllLandPrices() {
    return this._convertHierarchicalToFlat();
  }

  getLandPriceById(id) {
    const flatList = this._convertHierarchicalToFlat();
    return flatList.find(lp => lp.id === id);
  }

  search(keyword) {
    const lowerKeyword = keyword.toLowerCase();
    const flatList = this._convertHierarchicalToFlat();
    return flatList.filter(lp => {
      return lp.commune.toLowerCase().includes(lowerKeyword) || 
             (lp.subUnit && lp.subUnit.toLowerCase().includes(lowerKeyword)) || 
             lp.stt.toLowerCase().includes(lowerKeyword);
    });
  }

  getPriceByCommune(commune, landType, position = 'vt1') {
    const items = this._getCommuneEntry(landType, commune).items;
    const result = items.find(item => !item.subUnit);
    return result ? result[position] || '' : '';
  }

  getPriceBySubUnit(commune, subUnit, landType, position = 'vt1') {
    const items = this._getCommuneEntry(landType, commune).items;
    const result = items.find(item => 
      item.subUnit.toLowerCase() === subUnit.toLowerCase()
    );
    return result ? result[position] || '' : '';
  }

  getUnitsByLandType(landType) {
    const items = [];
    const communes = this.landPrices[landType] || {};
    Object.entries(communes).forEach(([commune, communeData]) => {
      this._getCommuneItems(communeData).forEach(item => {
        items.push({ ...item, landType, commune });
      });
    });
    return items;
  }

  getSubUnitsByCommune(commune, landType) {
    const items = this._getCommuneEntry(landType, commune).items;
    return items.filter(item => item.subUnit).map(item => ({
      ...item,
      landType,
      commune
    }));
  }

  getCommunesByLandType(landType) {
    const communes = this.landPrices[landType] || {};
    return Object.keys(communes).filter(c => c);
  }

  generateId() {
    return `lp_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  async importFromCSV(csvData) {
    try {
      const lines = csvData.split('\n');
      const headers = lines[0].split(',').map(h => h.trim());
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const values = lines[i].split(',').map(v => v.trim());
        const landPriceData = {};
        headers.forEach((header, index) => {
          landPriceData[header] = values[index] || '';
        });
        await this.addLandPrice(landPriceData);
      }
      return true;
    } catch (error) {
      console.error('Failed to import CSV:', error);
      throw error;
    }
  }

  exportToCSV() {
    const headers = ['STT', 'Loại đất', 'Tên đơn vị hành chính', 'Đoạn đường Từ', 'Đoạn đường Đến', 'VT1', 'VT2', 'VT3', 'VT4'];
    const flatList = this._convertHierarchicalToFlat();
    const rows = flatList.map(lp => [
      lp.stt, 
      lp.landType, 
      lp.commune, 
      lp.roadFrom, 
      lp.roadTo, 
      lp.vt1, 
      lp.vt2, 
      lp.vt3, 
      lp.vt4
    ]);
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    return csv;
  }
}

if (typeof window !== 'undefined') {
  window.landPriceManager = new LandPriceManager();
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = LandPriceManager;
}

