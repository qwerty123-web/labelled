// Labelled for Windows: starts the Labelled server inside the app and opens it in its own window.
// No Node, npm or terminal needed. Data and settings live in the user's AppData folder.
const { app, BrowserWindow, shell, dialog, Menu, session } = require('electron');
const path = require('path');
const fs = require('fs');
const net = require('net');
const os = require('os');

const ROOT = path.join(__dirname, '..');
let win = null;
let PORT = 3000;
let SITE = '';   // online Labelled address from settings (LABELLED_SITE); empty = run the server in the app

function readSetting(name) {
  try {
    const m = fs.readFileSync(settingsFile(), 'utf8').match(new RegExp('^[ \\t]*' + name + '[ \\t]*=[ \\t]*(\\S+)[ \\t\\r]*$', 'm'));
    return m ? m[1].replace(/^["']|["']$/g, '').replace(/\/+$/, '') : '';
  } catch { return ''; }
}
const home = () => SITE || `http://localhost:${PORT}`;

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.once('listening', () => s.close(() => resolve(true)));
    s.listen(port);
  });
}

async function pickPort() {
  for (let p = 3000; p <= 3010; p++) if (await portFree(p)) return p;
  return 0;
}

function settingsFile() {
  const f = path.join(app.getPath('userData'), 'settings.env');
  if (!fs.existsSync(f)) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, [
      '# Labelled settings',
      '# For live checks, paste ONE key after its = sign, save, then use Labelled > Restart.',
      '# Gemini key (free): https://aistudio.google.com/apikey   Claude key: https://console.anthropic.com',
      '# Leave both empty to use demo mode (sample results).',
      'GEMINI_API_KEY=',
      'ANTHROPIC_API_KEY=',
      '# To use your online Labelled account instead (same data as the website and phone app),',
      '# put the website address here, e.g. LABELLED_SITE=https://labelled-app.netlify.app',
      'LABELLED_SITE=',
      ''
    ].join('\r\n'));
  }
  return f;
}

function startServer() {
  process.env.LABELLED_APP = '1';
  process.env.PORT = String(PORT);
  process.env.LABELLED_DATA_DIR = path.join(app.getPath('userData'), 'data');
  process.env.LABELLED_ENV_FILE = settingsFile();
  require(path.join(ROOT, 'server', 'server.js'));
}

function waitForServer(tries = 60) {
  return new Promise((resolve, reject) => {
    const tick = (n) => {
      const sock = net.connect(PORT, '127.0.0.1');
      sock.once('connect', () => { sock.destroy(); resolve(); });
      sock.once('error', () => { sock.destroy(); n > 0 ? setTimeout(() => tick(n - 1), 100) : reject(new Error('Server did not start')); });
    };
    tick(tries);
  });
}

// Addresses a phone on the same Wi-Fi or hotspot can use to reach this laptop.
function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal && !/^169\.254\./.test(a.address) && !/vEthernet|VirtualBox|VMware|WSL|Hyper-V/i.test(name)) out.push(`${a.address}:${PORT}`);
    }
  }
  return out;
}
function showPhoneInfo() {
  const list = lanAddresses();
  dialog.showMessageBox(win, {
    type: 'info',
    title: 'Labelled phone app',
    message: list.length ? 'In the Labelled phone app, type this laptop address:\n\n' + list.join('\n') : 'This laptop is not on a network yet.',
    detail: (list.length ? 'No phone app yet? Open http://' + list[0] + '/downloads/Labelled.apk in the phone\'s browser to install it.\n\n' : '') + '1. Put the phone and this laptop on the same Wi-Fi, or connect the laptop to the phone\'s hotspot.\n2. Keep this Labelled window open.\n3. If Windows asks about the firewall, click Allow access.\n\nIf the phone cannot connect, try the phone\'s hotspot: college Wi-Fi often blocks devices from talking to each other.'
  });
}

function isLocal(url) {
  try {
    const u = new URL(url);
    if (SITE) return u.origin === new URL(SITE).origin;
    return (u.hostname === 'localhost' || u.hostname === '127.0.0.1') && Number(u.port) === PORT;
  } catch { return false; }
}

function buildMenu() {
  const tpl = [
    {
      label: 'Labelled',
      submenu: [
        { label: 'Home', click: () => win && win.loadURL(home() + '/#/') },
        { label: 'Open in browser', click: () => shell.openExternal(home() + '/') },
        { label: 'Phone app: laptop address…', click: showPhoneInfo },
        { type: 'separator' },
        { label: 'API key for live mode…', click: () => shell.openPath(settingsFile()) },
        { label: 'Open data folder', click: () => shell.openPath(app.getPath('userData')) },
        { label: 'Restart', click: () => { app.relaunch(); app.exit(0); } },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [{ role: 'reload' }, { role: 'forceReload' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }, { role: 'toggleDevTools' }]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 380,
    minHeight: 560,
    title: 'Labelled',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#ffffff',
    autoHideMenuBar: false,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true }
  });
  win.once('ready-to-show', () => win.show());

  // Links to other sites (evidence, WhatsApp, Gmail) open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isLocal(url)) return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png') } };
    if (/^(https?|mailto):/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!isLocal(url)) { e.preventDefault(); if (/^(https?|mailto):/i.test(url)) shell.openExternal(url); }
  });
  win.loadURL(home() + '/');
}

app.whenReady().then(async () => {
  // Camera (Scan page), clipboard and read-aloud are allowed; everything else is refused.
  const allowed = new Set(['media', 'clipboard-sanitized-write', 'clipboard-read', 'fullscreen', 'speaker-selection']);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(allowed.has(perm)));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => allowed.has(perm));

  SITE = /^https?:\/\//.test(readSetting('LABELLED_SITE')) ? readSetting('LABELLED_SITE') : '';
  if (SITE) { buildMenu(); createWindow(); return; }   // online account: nothing to start locally

  PORT = await pickPort();
  if (!PORT) {
    dialog.showErrorBox('Labelled', 'Ports 3000 to 3010 are all in use. Close other Labelled or Node windows and open Labelled again.');
    app.quit();
    return;
  }
  try {
    startServer();
    await waitForServer();
  } catch (e) {
    dialog.showErrorBox('Labelled could not start', String(e && e.message || e));
    app.quit();
    return;
  }
  buildMenu();
  createWindow();
  if (PORT !== 3000) {
    dialog.showMessageBox(win, {
      type: 'info',
      title: 'Labelled',
      message: 'Another program is using port 3000, so Labelled is running on port ' + PORT + '.',
      detail: 'The Chrome extension connects to port 3000. To use the extension with this app, close the other Labelled server (for example run: taskkill /F /IM node.exe) and restart Labelled, or set the extension\'s Server address to http://localhost:' + PORT + '.'
    });
  }
});

app.on('window-all-closed', () => app.quit());
