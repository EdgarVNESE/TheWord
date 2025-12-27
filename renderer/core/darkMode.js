/**
 * Dark Mode Manager
 * Quản lý chế độ sáng/tối cho ứng dụng
 */

class DarkModeManager {
  constructor() {
    this.darkModeKey = 'theword-dark-mode';
    this.isDarkMode = false;
    this.toggleButton = null;
  }

  /**
   * Khởi tạo dark mode
   */
  init() {
    // Đọc preference từ localStorage
    this.loadPreference();
    
    // Áp dụng theme
    this.applyTheme();
    
    // Setup event listeners
    this.setupEventListeners();
  }

  /**
   * Đọc preference từ localStorage
   */
  loadPreference() {
    const savedMode = localStorage.getItem(this.darkModeKey);
    this.isDarkMode = savedMode === 'true';
  }

  /**
   * Lưu preference vào localStorage
   */
  savePreference() {
    localStorage.setItem(this.darkModeKey, this.isDarkMode.toString());
  }

  /**
   * Áp dụng theme
   */
  applyTheme() {
    if (this.isDarkMode) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
    this.updateToggleButton();
  }

  /**
   * Chuyển đổi theme
   */
  toggle() {
    this.isDarkMode = !this.isDarkMode;
    this.savePreference();
    this.applyTheme();
    
    // Thêm animation khi chuyển đổi
    document.body.style.transition = 'background-color 0.3s ease, color 0.3s ease';
  }

  /**
   * Cập nhật icon của nút toggle
   */
  updateToggleButton() {
    if (!this.toggleButton) {
      this.toggleButton = document.getElementById('darkModeToggle');
    }
    
    if (this.toggleButton) {
      const icon = this.toggleButton.querySelector('.dark-mode-icon');
      if (icon) {
        icon.textContent = this.isDarkMode ? '☀️' : '🌙';
      }
      this.toggleButton.title = this.isDarkMode ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối';
    }
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Đợi DOM load xong
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        this.attachToggleListener();
      });
    } else {
      this.attachToggleListener();
    }
  }

  /**
   * Gắn event listener cho nút toggle
   */
  attachToggleListener() {
    this.toggleButton = document.getElementById('darkModeToggle');
    if (this.toggleButton) {
      this.toggleButton.addEventListener('click', () => {
        this.toggle();
      });
    }
  }

  /**
   * Lấy trạng thái hiện tại
   */
  isDark() {
    return this.isDarkMode;
  }

  /**
   * Set dark mode
   */
  setDarkMode(enabled) {
    this.isDarkMode = enabled;
    this.savePreference();
    this.applyTheme();
  }
}

// Tạo instance global
const darkModeManager = new DarkModeManager();

// Export cho window
if (typeof window !== 'undefined') {
  window.darkModeManager = darkModeManager;
}

// Khởi tạo ngay khi script load để tránh flash
darkModeManager.init();

// Export cho module
if (typeof module !== 'undefined' && module.exports) {
  module.exports = darkModeManager;
}
