// Performance monitoring utility
const PerformanceMonitor = {
  metrics: {},
  
  /**
   * Start timing an operation
   * @param {string} name - Operation name
   */
  start(name) {
    this.metrics[name] = {
      startTime: performance.now(),
      endTime: null,
      duration: null
    };
  },
  
  /**
   * End timing an operation
   * @param {string} name - Operation name
   * @returns {number} - Duration in ms
   */
  end(name) {
    if (this.metrics[name]) {
      this.metrics[name].endTime = performance.now();
      this.metrics[name].duration = this.metrics[name].endTime - this.metrics[name].startTime;
      return this.metrics[name].duration;
    }
    return 0;
  },
  
  /**
   * Get duration of an operation
   * @param {string} name - Operation name
   * @returns {number} - Duration in ms
   */
  getDuration(name) {
    return this.metrics[name]?.duration || 0;
  },
  
  /**
   * Log performance metrics
   * @param {string} name - Operation name
   */
  log(name) {
    const duration = this.getDuration(name);
    if (duration > 0) {
      const color = duration < 100 ? 'green' : duration < 500 ? 'orange' : 'red';
      console.log(`%c[Performance] ${name}: ${duration.toFixed(2)}ms`, `color: ${color}`);
    }
  },
  
  /**
   * Get all metrics
   * @returns {Object} - All metrics
   */
  getAll() {
    return this.metrics;
  },
  
  /**
   * Clear all metrics
   */
  clear() {
    this.metrics = {};
  },
  
  /**
   * Measure memory usage
   * @returns {Object} - Memory info
   */
  getMemoryUsage() {
    if (performance.memory) {
      return {
        usedJSHeapSize: (performance.memory.usedJSHeapSize / 1024 / 1024).toFixed(2) + ' MB',
        totalJSHeapSize: (performance.memory.totalJSHeapSize / 1024 / 1024).toFixed(2) + ' MB',
        jsHeapSizeLimit: (performance.memory.jsHeapSizeLimit / 1024 / 1024).toFixed(2) + ' MB',
        percentage: ((performance.memory.usedJSHeapSize / performance.memory.jsHeapSizeLimit) * 100).toFixed(2) + '%'
      };
    }
    return null;
  },
  
  /**
   * Log memory usage
   */
  logMemory() {
    const memory = this.getMemoryUsage();
    if (memory) {
      console.log('%c[Memory] Used: ' + memory.usedJSHeapSize + ' / ' + memory.jsHeapSizeLimit + ' (' + memory.percentage + ')', 'color: blue');
    }
  },
  
  /**
   * Debounce function
   * @param {Function} func - Function to debounce
   * @param {number} wait - Wait time in ms
   * @returns {Function} - Debounced function
   */
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  },
  
  /**
   * Throttle function
   * @param {Function} func - Function to throttle
   * @param {number} limit - Limit time in ms
   * @returns {Function} - Throttled function
   */
  throttle(func, limit) {
    let inThrottle;
    return function(...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  },
  
  /**
   * Batch DOM updates
   * @param {Function[]} updates - Array of update functions
   */
  batchDOMUpdates(updates) {
    requestAnimationFrame(() => {
      updates.forEach(update => update());
    });
  }
};

if (typeof window !== 'undefined') {
  window.PerformanceMonitor = PerformanceMonitor;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = PerformanceMonitor;
}
