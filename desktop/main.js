// Desktop shell: a borderless fullscreen window around the same game files. No network, no installer.
const { app, BrowserWindow, Menu, ipcMain } = require('electron'), path = require('path');
app.commandLine.appendSwitch('force_high_performance_gpu'); // laptops: the dedicated card, not the integrated one
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
Menu.setApplicationMenu(null); // also frees Ctrl+W, which would close the window mid-fight
if (!app.requestSingleInstanceLock()) app.quit();
let win;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  win = new BrowserWindow({ width: 1280, height: 720, fullscreen: !process.argv.includes('--windowed'), backgroundColor: '#0b0b0d', title: 'DYE KNIGHT', show: false, webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  const w = win.webContents; win.once('ready-to-show', () => win.show());
  w.setWindowOpenHandler(() => ({ action: 'deny' })); w.on('will-navigate', e => e.preventDefault()); w.session.webRequest.onBeforeRequest((d, cb) => cb({ cancel: /^(https?|wss?):/.test(d.url) }));
  w.session.setPermissionRequestHandler((_, p, cb) => cb(p === 'pointerLock' || p === 'fullscreen'));
  w.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || i.alt && i.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadFile(path.join(__dirname, 'index.html'));
});
ipcMain.on('quit', () => app.quit());
app.on('window-all-closed', () => app.quit());
