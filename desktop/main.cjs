// ORBITAL PURGE — Electron desktop shell.
// Serves the standalone game from an in-process, loopback-only static server
// so ES modules, fetch()ed VFX metadata and audio behave exactly as in browsers.
const { app, BrowserWindow, Menu, dialog } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const APP_ROOT = path.join(__dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
};

let mainWindow = null;
let staticServer = null;
let serverUrl = null;

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const requestUrl = new URL(req.url, 'http://127.0.0.1');
        let pathname = decodeURIComponent(requestUrl.pathname);
        if (pathname === '/') pathname = '/index.html';
        const file = path.resolve(APP_ROOT, '.' + pathname);
        if (file !== APP_ROOT && !file.startsWith(APP_ROOT + path.sep)) {
          res.writeHead(403, { 'Content-Type': 'text/plain' });
          res.end('Forbidden');
          return;
        }
        fs.stat(file, (error, stat) => {
          if (error || !stat.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('Not found');
            return;
          }
          const ext = path.extname(file).toLowerCase();
          res.writeHead(200, {
            'Content-Type': MIME[ext] || 'application/octet-stream',
            'Content-Length': stat.size, 'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
          });
          if (req.method === 'HEAD') { res.end(); return; }
          const stream = fs.createReadStream(file);
          stream.on('error', () => { try { res.destroy(); } catch {} });
          stream.pipe(res);
        });
      } catch (error) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Server error');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, url: `http://127.0.0.1:${address.port}/` });
    });
  });
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'Game',
      submenu: [
        { label: 'Reload Mission UI', accelerator: 'CmdOrCtrl+Shift+R', click: () => mainWindow?.webContents.reload() },
        { label: 'Toggle Fullscreen', accelerator: 'F11', click: () => mainWindow?.setFullScreen(!mainWindow.isFullScreen()) },
        { type: 'separator' },
        { role: isMac ? 'close' : 'quit' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
        { type: 'separator' },
        ...(process.env.NODE_ENV === 'development' || process.argv.includes('--devtools')
          ? [{ role: 'toggleDevTools' }] : []),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 720,
    backgroundColor: '#070910', title: 'ORBITAL PURGE — Hive Protocol',
    autoHideMenuBar: process.platform !== 'darwin', show: false,
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      spellcheck: false, backgroundThrottling: true,
    },
  });
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; });
  // The game is fully local: no popups, no off-site navigation.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (serverUrl && !targetUrl.startsWith(serverUrl)) event.preventDefault();
  });
  mainWindow.loadURL(serverUrl);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
  });
  app.whenReady().then(async () => {
    if (process.platform === 'win32') app.setAppUserModelId('com.vanguardorbital.orbitalpurge');
    try {
      const started = await startStaticServer();
      staticServer = started.server;
      serverUrl = started.url;
    } catch (error) {
      dialog.showErrorBox('ORBITAL PURGE could not start', String(error?.message || error));
      app.quit();
      return;
    }
    buildMenu();
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('before-quit', () => { try { staticServer?.close(); } catch {} });
}
