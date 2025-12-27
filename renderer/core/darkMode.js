class DarkModeManager {
  constructor() {
    this.darkModeKey = 'theword-dark-mode';
    this.isDarkMode = false;
    this.toggleButton = null;
  }

  init() {
    this.loadPreference();
    this.applyTheme();
    this.setupEventListeners();
  }

  loadPreference() {
    const savedMode = localStorage.getItem(this.darkModeKey);
    this.isDarkMode = savedMode === 'true';
  }

  savePreference() {
    localStorage.setItem(this.darkModeKey, this.isDarkMode.toString());
  }

  applyTheme() {
    if (this.isDarkMode) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
    this.updateToggleButton();
  }

  toggle() {
    this.isDarkMode = !this.isDarkMode;
    this.savePreference();
    this.applyTheme();
    document.body.style.transition = 'background-color 0.3s ease, color 0.3s ease';
  }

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

  setupEventListeners() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        this.attachToggleListener();
      });
    } else {
      this.attachToggleListener();
    }
  }

  attachToggleListener() {
    this.toggleButton = document.getElementById('darkModeToggle');
    if (this.toggleButton) {
      this.toggleButton.addEventListener('click', () => {
        this.toggle();
      });
    }
  }

  isDark() {
    return this.isDarkMode;
  }

  setDarkMode(enabled) {
    this.isDarkMode = enabled;
    this.savePreference();
    this.applyTheme();
  }
}

const darkModeManager = new DarkModeManager();

if (typeof window !== 'undefined') {
  window.darkModeManager = darkModeManager;
}

darkModeManager.init();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = darkModeManager;
}
