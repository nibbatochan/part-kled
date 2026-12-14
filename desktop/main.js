// Particle Depth Studio, desktop. Opens the studio, captures system sound, and can sit behind the desktop icons
// as the wallpaper (the WorkerW trick: ask Progman for a WorkerW, then make our window its child).
const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, session, desktopCapturer, screen, powerMonitor } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const koffi = require('koffi');
const { execFile } = require('node:child_process');

const WEB_DIR = path.join(__dirname, 'web');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.onnx': 'application/octet-stream',
};

let win = null;
let tray = null;
let wallpaperOn = false;
let savedBounds = null;
let savedStyle = 0;

// The studio is served over HTTP: Chromium blocks module workers on file://.
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let urlPath;
      try { urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
      catch { res.writeHead(400).end(); return; } // a bad address must not stop the app
      const file = path.normalize(path.join(WEB_DIR, urlPath === '/' ? 'index.html' : urlPath));
      if (!file.startsWith(WEB_DIR + path.sep)) { res.writeHead(403).end(); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404).end(); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}/`));
  });
}

// ---- WorkerW wallpaper (Windows only) ----
const user32 = koffi.load('user32.dll');
const EnumWindowsProc = koffi.proto('bool __stdcall EnumWindowsProc(intptr_t hwnd, intptr_t lparam)');
const FindWindowW = user32.func('intptr_t __stdcall FindWindowW(str16 cls, str16 title)');
const FindWindowExW = user32.func('intptr_t __stdcall FindWindowExW(intptr_t parent, intptr_t after, str16 cls, str16 title)');
const SendMessageTimeoutW = user32.func('intptr_t __stdcall SendMessageTimeoutW(intptr_t hwnd, uint32_t msg, uintptr_t wp, intptr_t lp, uint32_t flags, uint32_t timeout, uintptr_t *result)');
const EnumWindows = user32.func('bool __stdcall EnumWindows(EnumWindowsProc *cb, intptr_t lparam)');
const SetParent = user32.func('intptr_t __stdcall SetParent(intptr_t child, intptr_t parent)');
const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(intptr_t hwnd, int index)');
const SetWindowLongPtrW = user32.func('intptr_t __stdcall SetWindowLongPtrW(intptr_t hwnd, int index, intptr_t value)');
const SetWindowPos = user32.func('bool __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int x, int y, int cx, int cy, uint32_t flags)');

// Pause reasons: the picture and the sound capture stop while any reason holds (saves CPU and GPU)
const pauseReasons = new Set();
let paused = false;
function setPauseReason(name, on) {
  if (on) pauseReasons.add(name);
  else pauseReasons.delete(name);
  const next = pauseReasons.size > 0;
  if (next !== paused) {
    paused = next;
    win?.webContents.send('app:pause', paused);
  }
}

// Shell's state: 3 = a full-screen app runs, 4 = presentation mode. (2 also shows with nothing full screen, so it is not used.)
const shell32 = koffi.load('shell32.dll');
const SHQueryUserNotificationState = shell32.func('int32_t __stdcall SHQueryUserNotificationState(_Out_ int32_t *state)');
function fullScreenBusy() {
  const out = [0];
  SHQueryUserNotificationState(out);
  return out[0] === 3 || out[0] === 4;
}

const GWL_STYLE = -16;
const WS_CHILD = 0x40000000;
const WS_VISIBLE = 0x10000000;
const SWP_NOMOVE = 0x0002;
const SWP_NOSIZE = 0x0001;
const SWP_NOACTIVATE = 0x0010;
const SWP_FRAMECHANGED = 0x0020;
const SWP_SHOWWINDOW = 0x0040;

// The shell window that holds the desktop icons (SHELLDLL_DefView), and the window to parent into.
// Layouts differ: on some Windows builds the icons sit in Progman, on others in a WorkerW. The studio goes into
// the same window as the icons, directly below them: above the wallpaper, below the icons.
function findShell() {
  const progman = FindWindowW('Progman', null);
  if (!progman) throw new Error('Progman not found');
  // Undocumented message: makes the shell create a WorkerW behind the desktop icons
  SendMessageTimeoutW(progman, 0x052c, 0, 0, 0, 1000, null);
  let defview = FindWindowExW(progman, 0, 'SHELLDLL_DefView', null);
  let parent = progman;
  if (!defview) {
    const proc = koffi.register((hwnd) => {
      const dv = FindWindowExW(hwnd, 0, 'SHELLDLL_DefView', null);
      if (dv) { defview = dv; parent = hwnd; }
      return true;
    }, koffi.pointer(EnumWindowsProc));
    EnumWindows(proc, 0);
    koffi.unregister(proc);
  }
  if (!defview) throw new Error('Desktop icon layer not found');
  return { parent, defview };
}

function handleOf(w) {
  return Number(w.getNativeWindowHandle().readBigUInt64LE(0));
}

function setWallpaper(on) {
  if (!win || on === wallpaperOn) return wallpaperOn;
  const hwnd = handleOf(win);
  if (on) {
    if (win.isMinimized()) win.restore(); // else the wallpaper stays paused
    savedBounds = win.getBounds();
    const { parent, defview } = findShell();
    // A child window with no caption or borders: the wallpaper shows the picture only
    savedStyle = GetWindowLongPtrW(hwnd, GWL_STYLE);
    SetWindowLongPtrW(hwnd, GWL_STYLE, WS_CHILD | WS_VISIBLE);
    const { bounds } = screen.getPrimaryDisplay();
    SetParent(hwnd, parent);
    win.setSkipTaskbar(true);
    // Electron sizes its page from the window bounds (device-independent pixels), so set them there
    win.setBounds({ x: 0, y: 0, width: bounds.width, height: bounds.height });
    // Only the stacking: directly behind the icon layer, above the wallpaper
    SetWindowPos(hwnd, defview, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED);
  } else {
    SetParent(hwnd, 0);
    // Back to the normal window: title bar and borders return
    if (savedStyle) SetWindowLongPtrW(hwnd, GWL_STYLE, savedStyle);
    win.setSkipTaskbar(false);
    if (savedBounds) win.setBounds(savedBounds);
    win.show();
    win.focus();
  }
  wallpaperOn = on;
  win?.webContents.send('wallpaper:state', wallpaperOn);
  tray?.setContextMenu(trayMenu());
  return wallpaperOn;
}

// ---- window, tray, audio ----
function createWindow(url) {
  Menu.setApplicationMenu(null); // no File / Edit / View / Window bar, in the window or the wallpaper
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: true, // the normal window: title bar with minimise, maximise and close
    backgroundColor: '#000000',
    title: 'Particle Depth Studio',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.on('closed', () => { win = null; app.quit(); });
  // The page stays on the local studio: it has the system sound and the wallpaper switch
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, to) => { if (!to.startsWith(url)) e.preventDefault(); });
  win.loadURL(url);
}

function trayMenu() {
  return Menu.buildFromTemplate([
    { label: 'Open settings', click: () => { setWallpaper(false); win?.show(); } },
    { label: wallpaperOn ? 'Stop wallpaper' : 'Use as wallpaper', click: () => setWallpaper(!wallpaperOn) },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]);
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icon.png')));
  tray.setToolTip('Particle Depth Studio');
  tray.setContextMenu(trayMenu());
  tray.on('click', () => { setWallpaper(false); win?.show(); });
}

// System sound without a picker: the whole output mix, as a loopback track (Windows only)
function allowSystemSound() {
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    const [screenSource] = await desktopCapturer.getSources({ types: ['screen'] });
    callback({ video: screenSource, audio: 'loopback' });
  });
}

ipcMain.handle('wallpaper:set', (_e, on) => setWallpaper(Boolean(on)));

// Lock screen: capture the picture (the page is in picture-only mode while this runs), then let Windows set it
ipcMain.handle('lock:set', async (_e, rect) => {
  if (!win) return false;
  const shot = await win.webContents.capturePage(rect);
  const file = path.join(app.getPath('userData'), 'lock-screen.png');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, shot.toPNG());
  const script = path.join(__dirname, 'set-lock.ps1').replace('app.asar', 'app.asar.unpacked');
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, file], (err, stdout) => {
      const line = String(stdout).trim();
      if (line !== 'OK') console.error('lock screen:', line || err?.message);
      resolve(line === 'OK');
    });
  });
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { setWallpaper(false); win?.show(); });
  app.whenReady().then(async () => {
    allowSystemSound();
    const url = await startServer();
    createWindow(url);
    createTray();
    win.on('minimize', () => setPauseReason('minimised', true));
    win.on('restore', () => setPauseReason('minimised', false));
    powerMonitor.on('lock-screen', () => setPauseReason('locked', true));
    powerMonitor.on('unlock-screen', () => setPauseReason('locked', false));
    powerMonitor.on('suspend', () => setPauseReason('suspended', true));
    powerMonitor.on('resume', () => setPauseReason('suspended', false));
    setInterval(() => setPauseReason('fullscreen', fullScreenBusy()), 2000);
  });
}

app.on('window-all-closed', () => app.quit());
