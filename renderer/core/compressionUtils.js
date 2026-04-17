// Lightweight compression utility for session storage
// Uses simple run-length encoding for repeated values

const CompressionUtils = {
  /**
   * Compress form data before saving to session storage
   * @param {Object} data - Form data object
   * @returns {string} - Compressed JSON string
   */
  compress(data) {
    try {
      // Remove empty values to reduce size
      const cleaned = {};
      Object.keys(data).forEach(key => {
        const value = data[key];
        if (value !== null && value !== undefined && value !== '') {
          // Skip TXT fields (they're auto-generated)
          if (!key.endsWith('TXT') && !key.endsWith('Text')) {
            cleaned[key] = value;
          }
        }
      });
      
      // Convert to JSON
      const json = JSON.stringify(cleaned);
      
      // Simple compression: replace common patterns
      let compressed = json
        .replace(/"Name(\d+)":/g, 'N$1:')
        .replace(/"Address(\d+)":/g, 'A$1:')
        .replace(/"Date(\d+)":/g, 'D$1:')
        .replace(/"CCCD(\d+)":/g, 'C$1:')
        .replace(/"GT(\d+)":/g, 'G$1:')
        .replace(/,""/g, ',_')
        .replace(/"":"/g, '_:"')
        .replace(/null/g, '~')
        .replace(/false/g, '!f')
        .replace(/true/g, '!t');
      
      return compressed;
    } catch (e) {
      console.error('[CompressionUtils] Compress error:', e);
      return JSON.stringify(data);
    }
  },

  /**
   * Decompress data from session storage
   * @param {string} compressed - Compressed JSON string
   * @returns {Object} - Original form data object
   */
  decompress(compressed) {
    try {
      // Reverse compression
      let json = compressed
        .replace(/!t/g, 'true')
        .replace(/!f/g, 'false')
        .replace(/~/g, 'null')
        .replace(/_:"/g, '"":')
        .replace(/,_/g, ',"')
        .replace(/G(\d+):/g, '"GT$1":')
        .replace(/C(\d+):/g, '"CCCD$1":')
        .replace(/D(\d+):/g, '"Date$1":')
        .replace(/A(\d+):/g, '"Address$1":')
        .replace(/N(\d+):/g, '"Name$1":');
      
      return JSON.parse(json);
    } catch (e) {
      console.error('[CompressionUtils] Decompress error:', e);
      // Try parsing as regular JSON
      try {
        return JSON.parse(compressed);
      } catch (e2) {
        return {};
      }
    }
  },

  /**
   * Get compression ratio
   * @param {Object} data - Original data
   * @returns {number} - Compression ratio (0-1, lower is better)
   */
  getCompressionRatio(data) {
    const original = JSON.stringify(data);
    const compressed = this.compress(data);
    return compressed.length / original.length;
  },

  /**
   * Check if session storage is getting full
   * @returns {Object} - Storage info
   */
  getStorageInfo() {
    try {
      let total = 0;
      for (let key in sessionStorage) {
        if (sessionStorage.hasOwnProperty(key)) {
          total += sessionStorage[key].length + key.length;
        }
      }
      
      // Most browsers limit to ~5-10MB
      const limit = 5 * 1024 * 1024; // 5MB
      const used = total;
      const percentage = (used / limit) * 100;
      
      return {
        used: used,
        limit: limit,
        percentage: percentage.toFixed(2),
        available: limit - used,
        isNearLimit: percentage > 80
      };
    } catch (e) {
      return {
        used: 0,
        limit: 0,
        percentage: 0,
        available: 0,
        isNearLimit: false
      };
    }
  },

  /**
   * Clean old session data if storage is getting full
   */
  cleanOldData() {
    const info = this.getStorageInfo();
    if (info.isNearLimit) {
      console.warn('[CompressionUtils] Session storage near limit, cleaning old data...');
      
      // Get all keys with timestamps
      const keys = [];
      for (let key in sessionStorage) {
        if (sessionStorage.hasOwnProperty(key) && key.startsWith('formData_')) {
          try {
            const data = JSON.parse(sessionStorage[key]);
            keys.push({
              key: key,
              timestamp: data.timestamp || 0
            });
          } catch (e) {
            // Invalid data, mark for deletion
            keys.push({ key: key, timestamp: 0 });
          }
        }
      }
      
      // Sort by timestamp (oldest first)
      keys.sort((a, b) => a.timestamp - b.timestamp);
      
      // Remove oldest 30%
      const toRemove = Math.ceil(keys.length * 0.3);
      for (let i = 0; i < toRemove; i++) {
        sessionStorage.removeItem(keys[i].key);
      }
      
      console.log(`[CompressionUtils] Removed ${toRemove} old entries`);
    }
  }
};

if (typeof window !== 'undefined') {
  window.CompressionUtils = CompressionUtils;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CompressionUtils;
}
