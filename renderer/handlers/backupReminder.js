(function() {
  const BACKUP_REMINDER_KEY = 'backup_reminder_timestamp';
  const THREE_MONTHS_MS = 90 * 24 * 60 * 60 * 1000; // 90 ngày

  class BackupReminder {
    constructor() {
      this.modal = null;
    }

    init() {
      this.checkAndShowReminder();
    }

    checkAndShowReminder() {
      const lastReminderStr = localStorage.getItem(BACKUP_REMINDER_KEY);
      const now = Date.now();
      
      if (!lastReminderStr) {
        // Lần đầu tiên sử dụng, đặt timestamp
        localStorage.setItem(BACKUP_REMINDER_KEY, now.toString());
        return;
      }

      const lastReminder = parseInt(lastReminderStr);
      const timeSinceLastReminder = now - lastReminder;

      // Nếu đã qua 3 tháng, hiển thị modal
      if (timeSinceLastReminder >= THREE_MONTHS_MS) {
        this.showReminderModal();
      }
    }

    showReminderModal() {
      // Tạo modal nếu chưa có
      if (!this.modal) {
        this.createModal();
      }

      this.modal.style.display = 'flex';
    }

    createModal() {
      const modalHTML = `
        <div id="backupReminderModal" class="modal backup-reminder-modal" style="display: none;">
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

      // Gắn sự kiện
      document.getElementById('backupReminderNo').addEventListener('click', () => {
        this.handleNo();
      });

      document.getElementById('backupReminderYes').addEventListener('click', () => {
        this.handleYes();
      });

      // Không cho đóng modal bằng cách click bên ngoài
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) {
          // Không làm gì cả - bắt buộc phải chọn Yes hoặc No
        }
      });
    }

    handleNo() {
      // Đặt lại timestamp
      const now = Date.now();
      localStorage.setItem(BACKUP_REMINDER_KEY, now.toString());
      
      // Đóng modal
      this.closeModal();
      
      // Hiển thị thông báo
      if (window.notificationManager) {
        window.notificationManager.show(
          'Sẽ nhắc lại sau 3 tháng nữa',
          'info'
        );
      }
    }

    async handleYes() {
      try {
        // Đóng modal trước
        this.closeModal();

        // Gọi chức năng xuất dữ liệu từ storageManager
        if (window.storageManagerUI && typeof window.storageManagerUI.export === 'function') {
          await window.storageManagerUI.export('session');
          
          // Đặt lại timestamp sau khi xuất thành công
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
        this.modal.style.display = 'none';
      }
    }

    // Phương thức để test (có thể xóa sau)
    resetTimer() {
      localStorage.removeItem(BACKUP_REMINDER_KEY);
      console.log('✅ Backup reminder timer has been reset');
    }

    // Phương thức để test - đặt thời gian về 3 tháng trước
    setTimerToThreeMonthsAgo() {
      const threeMonthsAgo = Date.now() - THREE_MONTHS_MS - 1000;
      localStorage.setItem(BACKUP_REMINDER_KEY, threeMonthsAgo.toString());
      console.log('✅ Backup reminder timer set to 3 months ago. Call window.backupReminder.init() to test.');
    }

    // Phương thức để xem thông tin hiện tại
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

  // Khởi tạo khi DOM ready
  if (typeof window !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        window.backupReminder = new BackupReminder();
        // Đợi một chút để các component khác load xong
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
