const { app, BrowserWindow, shell, nativeTheme } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

function resolveEntryHtml() {
  const bundled = path.join(__dirname, 'app', 'index.html');
  if (fs.existsSync(bundled)) return bundled;
  return path.join(__dirname, '..', 'dist', 'index.html');
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function createMainWindow() {
  const isMac = process.platform === 'darwin';
  const win = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 900,
    minHeight: 600,
    title: '个人数据工作台',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0C101A' : '#EAF1F8',
    autoHideMenuBar: !isMac,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  // Reveal cleanly once first frame is ready (avoids white flash)
  win.once('ready-to-show', () => {
    win.show();
  });

  // Open external links in the OS default browser instead of inside the app window
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Block unexpected top-level navigation away from the bundled app
  win.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://')) return;
    event.preventDefault();
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
  });

  win.loadFile(resolveEntryHtml());
}

app.whenReady().then(() => {
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
