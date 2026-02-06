// Land Price Manager - Quản lý bảng giá đất
// Lưu trữ tại AppData\Roaming\TheWord\storage\land_prices.json

class LandPriceManager {
  constructor() {
    this.landPrices = [];
  }

  // Khởi tạo và load dữ liệu
  async init() {
    try {
      await this.loadFromStorage();
      return true;
    } catch (error) {
      console.error('Failed to initialize land price manager:', error);
      return false;
    }
  }

  // Load dữ liệu từ storage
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

  // Lưu dữ liệu vào storage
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

  // Thêm bảng giá đất mới
  async addLandPrice(landPriceData) {
    try {
      const newLandPrice = {
        id: this.generateId(),
        stt: landPriceData.stt || '',
        landType: landPriceData.landType || '', // Loại đất
        commune: landPriceData.commune || '', // Xã/Phường (đơn vị hành chính chính)
        subUnit: landPriceData.subUnit || '', // Đơn vị nhỏ hơn (đoạn đường, khu vực...) - optional
        vt1: landPriceData.vt1 || '', // Giá VT1
        vt2: landPriceData.vt2 || '', // Giá VT2
        vt3: landPriceData.vt3 || '', // Giá VT3
        vt4: landPriceData.vt4 || '', // Giá VT4
        roadFrom: landPriceData.roadFrom || '', // Đoạn đường từ
        roadTo: landPriceData.roadTo || '' // Đoạn đường đến
      };

      this.landPrices.push(newLandPrice);
      await this.saveToStorage();
      return newLandPrice;
    } catch (error) {
      console.error('Failed to add land price:', error);
      throw error;
    }
  }

  // Cập nhật bảng giá đất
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

  // Xóa bảng giá đất
  async deleteLandPrice(id) {
    try {
      const index = this.landPrices.findIndex(lp => lp.id === id);
      if (index === -1) {
        throw new Error('Land price not found');
      }

      this.landPrices.splice(index, 1);
      await this.saveToStorage();
      return true;
    } catch (error) {
      console.error('Failed to delete land price:', error);
      throw error;
    }
  }

  // Lấy tất cả bảng giá đất
  getAllLandPrices() {
    return [...this.landPrices];
  }

  // Lấy bảng giá đất theo ID
  getLandPriceById(id) {
    return this.landPrices.find(lp => lp.id === id);
  }

  // Tìm kiếm theo từ khóa
  search(keyword) {
    const lowerKeyword = keyword.toLowerCase();
    return this.landPrices.filter(lp => {
      return lp.commune.toLowerCase().includes(lowerKeyword) ||
             (lp.subUnit && lp.subUnit.toLowerCase().includes(lowerKeyword)) ||
             lp.stt.toLowerCase().includes(lowerKeyword);
    });
  }

  // Lấy giá đất theo xã và loại đất
  getPriceByCommune(commune, landType, position = 'vt1') {
    const result = this.landPrices.find(lp => 
      lp.commune.toLowerCase() === commune.toLowerCase() &&
      lp.landType.toLowerCase() === landType.toLowerCase() &&
      !lp.subUnit // Chỉ lấy giá của Xã, không có đơn vị nhỏ hơn
    );
    return result ? result[position] || '' : '';
  }

  // Lấy giá đất theo xã, đơn vị nhỏ hơn và loại đất
  getPriceBySubUnit(commune, subUnit, landType, position = 'vt1') {
    const result = this.landPrices.find(lp => 
      lp.commune.toLowerCase() === commune.toLowerCase() &&
      lp.subUnit.toLowerCase() === subUnit.toLowerCase() &&
      lp.landType.toLowerCase() === landType.toLowerCase()
    );
    return result ? result[position] || '' : '';
  }

  // Lấy tất cả đơn vị (Xã + đơn vị nhỏ hơn) của 1 loại đất
  getUnitsByLandType(landType) {
    return this.landPrices.filter(lp => 
      lp.landType.toLowerCase() === landType.toLowerCase()
    );
  }

  // Lấy tất cả đơn vị nhỏ hơn của 1 Xã và loại đất
  getSubUnitsByCommune(commune, landType) {
    return this.landPrices.filter(lp => 
      lp.commune.toLowerCase() === commune.toLowerCase() &&
      lp.landType.toLowerCase() === landType.toLowerCase() &&
      lp.subUnit // Chỉ lấy các đơn vị nhỏ hơn
    );
  }

  // Lấy danh sách các xã theo loại đất (unique)
  getCommunesByLandType(landType) {
    const communes = this.landPrices
      .filter(lp => lp.landType === landType)
      .map(lp => lp.commune)
      .filter(commune => commune); // Remove empty values
    
    // Return unique communes
    return [...new Set(communes)];
  }

  // Generate unique ID
  generateId() {
    return `lp_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  // Import từ CSV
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

  // Export ra CSV
  exportToCSV() {
    const headers = ['STT', 'Loại đất', 'Tên đơn vị hành chính', 'Đoạn đường Từ', 'Đoạn đường Đến', 'VT1', 'VT2', 'VT3', 'VT4'];
    const rows = this.landPrices.map(lp => [
      lp.stt,
      lp.landType,
      lp.location,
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

// Khởi tạo global instance
if (typeof window !== 'undefined') {
  window.landPriceManager = new LandPriceManager();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = LandPriceManager;
}
