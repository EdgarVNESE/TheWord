(function() {
  const BACKUP_REMINDER_KEY = 'backup_reminder_timestamp';
  const THREE_MONTHS_MS = 90 * 24 * 60 * 60 * 1000;

  class BackupReminder {
    constructor() {
      this.modal = null;
      this.noClickHandler = null;
      this.yesClickHandler = null;
      this.modalClickHandler = null;
    }

    init() {
      this.checkAndShowReminder();
    }

    checkAndShowReminder() {
      const lastReminderStr = localStorage.getItem(BACKUP_REMINDER_KEY);
      const now = Date.now();
      
      if (!lastReminderStr) {
        localStorage.setItem(BACKUP_REMINDER_KEY, now.toString());
        return;
      }

      const lastReminder = parseInt(lastReminderStr);
      const timeSinceLastReminder = now - lastReminder;
      if (timeSinceLastReminder >= THREE_MONTHS_MS) {
        this.showReminderModal();
      }
    }

    showReminderModal() {
      // Create modal only when showing
      this.createModal();
    }

    createModal() {
      // Remove existing modal if any
      const existingModal = document.getElementById('backupReminderModal');
      if (existingModal) {
        existingModal.remove();
      }

      const modalHTML = `
        <div id="backupReminderModal" class="modal backup-reminder-modal" style="display: flex;">
          <div class="modal-content backup-reminder-content">
            <div class="modal-header backup-reminder-header">
              <div class="backup-reminder-icon">💾</div>
              <h3 class="modal-title">Nhắc nhở sao lưu dữ liệu</h3>
            </div>
            <div class="modal-body">
              <p class="backup-reminder-message">
                Đã 3 tháng kể từ lần nhắc nhở cuối cùng!
              </p>
              <p class="backup-reminder-description">
                Để đảm bảo an toàn dữ liệu, bạn nên xuất toàn bộ dữ liệu ra file backup định kỳ.
              </p>
              <p class="backup-reminder-question">
                <strong>Bạn có muốn xuất toàn bộ dữ liệu ngay bây giờ không?</strong>
              </p>
            </div>
            <div class="modal-footer backup-reminder-footer">
              <button class="btn btn-secondary backup-reminder-no" id="backupReminderNo">
                Không, nhắc lại sau
              </button>
              <button class="btn btn-primary backup-reminder-yes" id="backupReminderYes">
                Có, xuất dữ liệu ngay
              </button>
            </div>
          </div>
        </div>
      `;

      document.body.insertAdjacentHTML('beforeend', modalHTML);
      this.modal = document.getElementById('backupReminderModal');
      
      // Create and attach event handlers
      this.noClickHandler = () => this.handleNo();
      this.yesClickHandler = () => this.handleYes();
      this.modalClickHandler = (e) => {
        if (e.target === this.modal) {
          // Optional: close on backdrop click
        }
      };
      
      document.getElementById('backupReminderNo').addEventListener('click', this.noClickHandler);
      document.getElementById('backupReminderYes').addEventListener('click', this.yesClickHandler);
      this.modal.addEventListener('click', this.modalClickHandler);
    }

    handleNo() {
      const now = Date.now();
      localStorage.setItem(BACKUP_REMINDER_KEY, now.toString());
      this.closeModal();
      if (window.notificationManager) {
        window.notificationManager.show(
          'Sẽ nhắc lại sau 3 tháng nữa',
          'info'
        );
      }
    }

    async handleYes() {
      try {
        this.closeModal();
        if (window.storageManagerUI && typeof window.storageManagerUI.export === 'function') {
          await window.storageManagerUI.export('session');
          const now = Date.now();
          localStorage.setItem(BACKUP_REMINDER_KEY, now.toString());
        } else {
          throw new Error('Không tìm thấy chức năng xuất dữ liệu');
        }
      } catch (error) {
        console.error('Error exporting data:', error);
        if (window.notificationManager) {
          window.notificationManager.show(
            'Lỗi khi xuất dữ liệu: ' + error.message,
            'error'
          );
        }
      }
    }

    closeModal() {
      if (this.modal) {
        // Remove event listeners
        const noBtn = document.getElementById('backupReminderNo');
        const yesBtn = document.getElementById('backupReminderYes');
        
        if (noBtn && this.noClickHandler) {
          noBtn.removeEventListener('click', this.noClickHandler);
        }
        if (yesBtn && this.yesClickHandler) {
          yesBtn.removeEventListener('click', this.yesClickHandler);
        }
        if (this.modalClickHandler) {
          this.modal.removeEventListener('click', this.modalClickHandler);
        }
        
        // Clear handlers
        this.noClickHandler = null;
        this.yesClickHandler = null;
        this.modalClickHandler = null;
        
        // Remove modal from DOM
        this.modal.remove();
        this.modal = null;
      }
    }

    resetTimer() {
      localStorage.removeItem(BACKUP_REMINDER_KEY);
      console.log('✅ Backup reminder timer has been reset');
    }

    setTimerToThreeMonthsAgo() {
      const threeMonthsAgo = Date.now() - THREE_MONTHS_MS - 1000;
      localStorage.setItem(BACKUP_REMINDER_KEY, threeMonthsAgo.toString());
      console.log('✅ Backup reminder timer set to 3 months ago. Call window.backupReminder.init() to test.');
    }

    getInfo() {
      const lastReminderStr = localStorage.getItem(BACKUP_REMINDER_KEY);
      if (!lastReminderStr) {
        console.log('ℹ️ No backup reminder timestamp found');
        return;
      }

      const lastReminder = parseInt(lastReminderStr);
      const now = Date.now();
      const timeSinceLastReminder = now - lastReminder;
      const daysRemaining = Math.ceil((THREE_MONTHS_MS - timeSinceLastReminder) / (24 * 60 * 60 * 1000));
      
      console.log('📊 Backup Reminder Info:');
      console.log('  Last reminder:', new Date(lastReminder).toLocaleString('vi-VN'));
      console.log('  Current time:', new Date(now).toLocaleString('vi-VN'));
      console.log('  Days since last reminder:', Math.floor(timeSinceLastReminder / (24 * 60 * 60 * 1000)));
      console.log('  Days until next reminder:', daysRemaining > 0 ? daysRemaining : 0);
      console.log('  Should show reminder:', timeSinceLastReminder >= THREE_MONTHS_MS ? '✅ YES' : '❌ NO');
    }
  }

  if (typeof window !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        window.backupReminder = new BackupReminder();
        setTimeout(() => {
          window.backupReminder.init();
        }, 2000);
      });
    } else {
      window.backupReminder = new BackupReminder();
      setTimeout(() => {
        window.backupReminder.init();
      }, 2000);
    }
  }
})();
