class LandPriceManager {
  constructor() {
    this.landPrices = [];
  }

  async init() {
    try {
      await this.loadFromStorage();
      return true;
    } catch (error) {
      console.error('Failed to initialize land price manager:', error);
      return false;
    }
  }

  async loadFromStorage() {
    try {
      if (window.ipcRenderer) {
        const result = await window.ipcRenderer.invoke('land-price-read');
        if (result.success && result.data) {
          this.landPrices = result.data;
        }
      }
    } catch (error) {
      console.error('Failed to load land prices:', error);
      this.landPrices = [];
    }
  }

  async saveToStorage() {
    try {
      if (window.ipcRenderer) {
        const result = await window.ipcRenderer.invoke('land-price-write', this.landPrices);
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
      const newLandPrice = {
        id: this.generateId(),
        stt: landPriceData.stt || '',
        landType: landPriceData.landType || '', 
        commune: landPriceData.commune || '', 
        subUnit: landPriceData.subUnit || '', 
        vt1: landPriceData.vt1 || '',
        vt2: landPriceData.vt2 || '', 
        vt3: landPriceData.vt3 || '', 
        vt4: landPriceData.vt4 || '', 
        roadFrom: landPriceData.roadFrom || '', 
        roadTo: landPriceData.roadTo || ''
      };

      this.landPrices.push(newLandPrice);
      await this.saveToStorage();
      return newLandPrice;
    } catch (error) {
      console.error('Failed to add land price:', error);
      throw error;
    }
  }

  async updateLandPrice(id, updates) {
    try {
      const index = this.landPrices.findIndex(lp => lp.id === id);
      if (index === -1) {
        throw new Error('Land price not found');
      }

      this.landPrices[index] = {
        ...this.landPrices[index],
        ...updates
      };

      await this.saveToStorage();
      return this.landPrices[index];
    } catch (error) {
      console.error('Failed to update land price:', error);
      throw error;
    }
  }

  async deleteLandPrice(id) {
    try {
      const index = this.landPrices.findIndex(lp => lp.id === id);
      if (index === -1) {throw new Error('Land price not found');}
      this.landPrices.splice(index, 1);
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
      this.landPrices = this.landPrices.filter(lp => !idsSet.has(lp.id));
      await this.saveToStorage();
      return true;
    } catch (error) {
      console.error('Failed to delete land prices in bulk:', error);
      throw error;
    }
  }

  getAllLandPrices() {return [...this.landPrices];}
  getLandPriceById(id) {return this.landPrices.find(lp => lp.id === id);}
  search(keyword) {
    const lowerKeyword = keyword.toLowerCase();
    return this.landPrices.filter(lp => {
      return lp.commune.toLowerCase().includes(lowerKeyword) || (lp.subUnit && lp.subUnit.toLowerCase().includes(lowerKeyword)) || lp.stt.toLowerCase().includes(lowerKeyword);
    });
  }

  getPriceByCommune(commune, landType, position = 'vt1') {
    const result = this.landPrices.find(lp => 
      lp.commune.toLowerCase() === commune.toLowerCase() && lp.landType.toLowerCase() === landType.toLowerCase() && !lp.subUnit
    );
    return result ? result[position] || '' : '';
  }

  getPriceBySubUnit(commune, subUnit, landType, position = 'vt1') {
    const result = this.landPrices.find(lp => 
      lp.commune.toLowerCase() === commune.toLowerCase() &&
      lp.subUnit.toLowerCase() === subUnit.toLowerCase() &&
      lp.landType.toLowerCase() === landType.toLowerCase()
    );
    return result ? result[position] || '' : '';
  }

  getUnitsByLandType(landType) {
    return this.landPrices.filter(lp => lp.landType.toLowerCase() === landType.toLowerCase());
  }

  getSubUnitsByCommune(commune, landType) {
    return this.landPrices.filter(lp => 
      lp.commune.toLowerCase() === commune.toLowerCase() &&
      lp.landType.toLowerCase() === landType.toLowerCase() && lp.subUnit
    );
  }

  getCommunesByLandType(landType) {
    const communes = this.landPrices
      .filter(lp => lp.landType === landType)
      .map(lp => lp.commune)
      .filter(commune => commune);
    return [...new Set(communes)];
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
        headers.forEach((header, index) => {landPriceData[header] = values[index] || '';});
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
    const rows = this.landPrices.map(lp => [lp.stt, lp.landType, lp.location, lp.roadFrom, lp.roadTo, lp.vt1, lp.vt2, lp.vt3, lp.vt4]);
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    return csv;
  }
}

if (typeof window !== 'undefined') {window.landPriceManager = new LandPriceManager();}
if (typeof module !== 'undefined' && module.exports) {module.exports = LandPriceManager;}
