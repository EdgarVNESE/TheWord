/**
 * Update Notification Handler
 * Hiển thị thông báo khi có phiên bản mới
 */

class UpdateNotificationUI {
  constructor() {
    this.currentNotification = null;
    this.setupIPC();
    this.injectStyles();
  }

  /**
   * Inject CSS styles
   */
  injectStyles() {
    const styleId = 'update-notification-styles';
    if (document.getElementById(styleId)) return;

    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      .update-notification {
        position: fixed;
        top: 20px;
        right: 20px;
        width: 400px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        border-radius: 12px;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
        padding: 20px;
        z-index: 10000;
        animation: slideIn 0.4s ease-out;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }

      @keyframes slideIn {
        from {
          transform: translateX(450px);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }

      .update-notification-header {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 12px;
      }

      .update-notification-icon {
        font-size: 32px;
        animation: bounce 1s infinite;
      }

      @keyframes bounce {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-5px); }
      }

      .update-notification-title {
        font-size: 18px;
        font-weight: 600;
        margin: 0;
      }

      .update-notification-version {
        font-size: 14px;
        opacity: 0.9;
        margin: 8px 0;
      }

      .update-notification-body {
        font-size: 14px;
        line-height: 1.6;
        margin: 12px 0;
        max-height: 150px;
        overflow-y: auto;
        padding-right: 8px;
      }

      .update-notification-body::-webkit-scrollbar {
        width: 6px;
      }

      .update-notification-body::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.3);
        border-radius: 3px;
      }

      .update-notification-body::-webkit-scrollbar-thumb:hover {
        background: rgba(255, 255, 255, 0.5);
      }

      .update-notification-actions {
        display: flex;
        gap: 10px;
        margin-top: 16px;
      }

      .update-notification-btn {
        flex: 1;
        padding: 10px 16px;
        border: none;
        border-radius: 6px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.2s;
      }

      .update-notification-btn-primary {
        background: white;
        color: #667eea;
      }

      .update-notification-btn-primary:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(255, 255, 255, 0.3);
      }

      .update-notification-btn-secondary {
        background: rgba(255, 255, 255, 0.2);
        color: white;
      }

      .update-notification-btn-secondary:hover {
        background: rgba(255, 255, 255, 0.3);
      }

      .update-notification-close {
        position: absolute;
        top: 12px;
        right: 12px;
        background: rgba(255, 255, 255, 0.2);
        border: none;
        color: white;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        cursor: pointer;
        font-size: 16px;
        line-height: 1;
        transition: all 0.2s;
      }

      .update-notification-close:hover {
        background: rgba(255, 255, 255, 0.3);
        transform: rotate(90deg);
      }

      @media (max-width: 600px) {
        .update-notification {
          width: calc(100% - 40px);
          right: 20px;
        }
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Setup IPC listeners
   */
  setupIPC() {
    if (window.ipcRenderer) {
      window.ipcRenderer.on('update-available', (event, updateInfo) => {
        this.show(updateInfo);
      });
    }
  }

  /**
   * Hiển thị thông báo update
   */
  show(updateInfo) {
    // Đóng notification cũ nếu có
    if (this.currentNotification) {
      this.currentNotification.remove();
    }

    const notification = document.createElement('div');
    notification.className = 'update-notification';
    
    // Tạo changelog ngắn gọn
    let changelog = '';
    if (updateInfo.body) {
      const lines = updateInfo.body.split('\n').slice(0, 5);
      changelog = lines.map(line => line.trim()).filter(line => line).join('<br>');
      if (updateInfo.body.split('\n').length > 5) {
        changelog += '<br>...';
      }
    }

    notification.innerHTML = `
      <button class="update-notification-close" onclick="window.updateNotificationUI.close()">×</button>
      <div class="update-notification-header">
        <div class="update-notification-icon">🎉</div>
        <div>
          <h3 class="update-notification-title">Có phiên bản mới!</h3>
          <div class="update-notification-version">
            ${updateInfo.currentVersion} → ${updateInfo.version}
          </div>
        </div>
      </div>
      ${changelog ? `<div class="update-notification-body">${changelog}</div>` : ''}
      <div class="update-notification-actions">
        <button class="update-notification-btn update-notification-btn-primary" 
          onclick="window.updateNotificationUI.openDownloadPage('${updateInfo.htmlUrl}')">
          Tải về
        </button>
        <button class="update-notification-btn update-notification-btn-secondary" 
          onclick="window.updateNotificationUI.skipVersion('${updateInfo.version}')">
          Bỏ qua
        </button>
      </div>
    `;

    document.body.appendChild(notification);
    this.currentNotification = notification;

    // Tự động đóng sau 30 giây
    setTimeout(() => {
      if (this.currentNotification === notification) {
        this.close();
      }
    }, 30000);
  }

  /**
   * Đóng notification
   */
  close() {
    if (this.currentNotification) {
      this.currentNotification.style.animation = 'slideIn 0.3s ease-in reverse';
      setTimeout(() => {
        if (this.currentNotification) {
          this.currentNotification.remove();
          this.currentNotification = null;
        }
      }, 300);
    }
  }

  /**
   * Mở trang download
   */
  async openDownloadPage(url) {
    if (window.ipcRenderer) {
      await window.ipcRenderer.invoke('open-external-url', url);
    } else if (window.shell) {
      await window.shell.openExternal(url);
    } else {
      window.open(url, '_blank');
    }
    this.close();
  }

  /**
   * Bỏ qua phiên bản này
   */
  async skipVersion(version) {
    if (window.ipcRenderer) {
      await window.ipcRenderer.invoke('skip-update-version', version);
    }
    this.close();
  }

  /**
   * Kiểm tra update thủ công
   */
  async checkForUpdates() {
    if (!window.ipcRenderer) {
      console.error('IPC Renderer not available');
      return;
    }

    try {
      const updateInfo = await window.ipcRenderer.invoke('check-for-updates');
      if (updateInfo) {
        this.show(updateInfo);
      } else {
        // Hiển thị thông báo đã cập nhật mới nhất
        if (window.showSuccess) {
          window.showSuccess('Bạn đang sử dụng phiên bản mới nhất! ✅');
        } else {
          alert('Bạn đang sử dụng phiên bản mới nhất!');
        }
      }
    } catch (error) {
      console.error('Error checking for updates:', error);
      if (window.showError) {
        window.showError('Không thể kiểm tra cập nhật. Vui lòng thử lại sau.');
      }
    }
  }
}

// Khởi tạo global instance
if (typeof window !== 'undefined') {
  window.updateNotificationUI = new UpdateNotificationUI();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = UpdateNotificationUI;
}
