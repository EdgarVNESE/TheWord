function closeSuccessModal() { document.getElementById('successModal').style.display = 'none'; }
function closeErrorModal() { document.getElementById('errorModal').style.display = 'none'; }
function openHelpModal() {
  const modal = document.getElementById('helpModal');
  const content = document.getElementById('helpContent');
  modal.classList.add('show');
  if (!content.innerHTML.trim()) {
    fetch('renderer/handlers/helpContent.html').then(res => res.text())
      .then(html => { content.innerHTML = html; })
      .catch(() => { content.innerHTML = '<p>Không thể tải nội dung hướng dẫn.</p>'; });
  }
}
function closeHelpModal() { document.getElementById('helpModal').classList.remove('show');}
async function openOutputFolder() {
  if (window.electronAPI && window.mainAppInstance && window.mainAppInstance.lastExportedPath) {
    await window.electronAPI.invoke('open-output-folder', window.mainAppInstance.lastExportedPath);
  } else if (window.electronAPI) {
    await window.electronAPI.invoke('open-output-folder');
  }
  closeSuccessModal();
}

document.addEventListener('DOMContentLoaded', async function() {
  await new Promise((resolve) => {
    if (window.fileStorage?.session?.initialized) {
      resolve();
    } else {
      window.addEventListener('storage-ready', resolve, { once: true });
      setTimeout(resolve, 5000);
    }
  });

  if (window.loadBaseConfig) { await window.loadBaseConfig();}
  if (window.updateProfileIndicator) { window.updateProfileIndicator();}
  if (window.MainApp) {
    const app = new window.MainApp();
    window.mainAppInstance = app;
    app.init();
  }

  if (window.setupAddressCopyPaste) { window.setupAddressCopyPaste();}

  const viewFieldListBtn = document.getElementById('viewFieldListBtn');
  if (viewFieldListBtn) {
    viewFieldListBtn.addEventListener('click', () => {
      if (window.fileManager) {
        window.fileManager.showBaseConfigFields();
      } else {
        console.error('window.fileManager not found');
      }
    });
  }

  const managePeopleBtn = document.getElementById('managePeopleBtn');
  if (managePeopleBtn) {
    managePeopleBtn.addEventListener('click', async () => {
      if (window.managementPage) { await window.managementPage.init();}
    });
  }

  if (window.landPriceManager) { await window.landPriceManager.init();}
  const landPriceBtn = document.getElementById('landPriceBtn');
  if (landPriceBtn) {
    landPriceBtn.addEventListener('click', () => {
      if (window.landPriceUI) { window.landPriceUI.open();}
    });
  }

  if (window.measurementPriceManager) { await window.measurementPriceManager.loadPriceData(); }
  const measurementPriceBtn = document.getElementById('measurementPriceBtn');
  if (measurementPriceBtn) {
    measurementPriceBtn.addEventListener('click', async () => {
      if (window.measurementPriceManager) {
        await window.measurementPriceManager.init();
      } else {
        console.error('measurementPriceManager not found');
      }
    });
  } else {
    console.error('measurementPriceBtn not found');
  }

  if (window.setupKeyboardShortcuts) { window.setupKeyboardShortcuts(); }
  const scanCCCDBtn = document.getElementById('scanCCCDBtn');
  if (scanCCCDBtn) { scanCCCDBtn.addEventListener('click', () => { if (window.openOCRScanner) { window.openOCRScanner(); } });}
  const helpBtn = document.getElementById('helpBtn');
  if (helpBtn) { helpBtn.addEventListener('click', openHelpModal); }
  const helpModal = document.getElementById('helpModal');
  if (helpModal) { helpModal.addEventListener('click', (e) => { if (e.target === helpModal) { closeHelpModal(); } });}
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && helpModal.classList.contains('show')) { closeHelpModal(); } });
});