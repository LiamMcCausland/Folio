/**
 * Electron main process.
 *
 * Owns the application lifecycle (single instance, windows, menus, quit) and
 * starts the local HTTP server that serves both the built renderer and the
 * filesystem/workspace API. The renderer is sandboxed, so anything that needs
 * native access (dialogs) is exposed through the preload bridge in
 * electron/preload.cjs.
 */
const {app, BrowserWindow, session, Menu, dialog, ipcMain} = require('electron');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {randomUUID} = require('node:crypto');
const {DIALOG_PICK_FOLDER} = require('./ipcChannels.cjs');

// --- Window constants -------------------------------------------------------
// Values chosen to match the in-app layout: the dark background avoids a white
// flash, and the title bar height reserves room for the custom drag strip.
const WINDOW_DEFAULT_WIDTH = 1440;
const WINDOW_DEFAULT_HEIGHT = 960;
const WINDOW_MIN_WIDTH = 680;
const WINDOW_MIN_HEIGHT = 540;
const WINDOW_BACKGROUND_COLOR = '#252420';
const TITLE_BAR_HEIGHT = 30;
const TRAFFIC_LIGHT_POSITION = {x: 16, y: 13};

const NAVIGATION_EVENTS = ['will-navigate', 'will-redirect', 'will-frame-navigate'];

app.setName('Folio');
if (process.env.FOLIO_USER_DATA) {
  app.setPath('userData', process.env.FOLIO_USER_DATA);
}

// --- Application state ------------------------------------------------------
let server;
let drainServerWrites;
let serverOrigin;
let mainWindow;
let isQuitting = false;

// --- Helpers ----------------------------------------------------------------

/** Navigation is only allowed within the local server origin. */
function isAllowedUrl(url) {
  // Non-string URLs never occurred in practice; treat them as blocked.
  return typeof url === 'string' && url.startsWith(serverOrigin + '/');
}

/**
 * Opens the native folder picker. Used both by the IPC bridge and by the HTTP
 * API (which keeps working for older clients and browser-based development).
 * @returns {Promise<string|null>} absolute path, or null when cancelled
 */
async function showFolderPicker() {
  const options = {properties: ['openDirectory', 'createDirectory']};
  const result = mainWindow
    ? await dialog.showOpenDialog(mainWindow, options)
    : await dialog.showOpenDialog(options);

  return result.canceled || !result.filePaths.length ? null : result.filePaths[0];
}

// --- Window creation --------------------------------------------------------

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: WINDOW_DEFAULT_WIDTH,
    height: WINDOW_DEFAULT_HEIGHT,
    minWidth: WINDOW_MIN_WIDTH,
    minHeight: WINDOW_MIN_HEIGHT,
    title: 'Folio',
    backgroundColor: WINDOW_BACKGROUND_COLOR,
    autoHideMenuBar: process.platform !== 'darwin',
    // macOS keeps the traffic lights but lets the renderer draw the title bar.
    // Windows/Linux use a hidden title bar with native window-control overlay.
    ...(process.platform === 'darwin'
      ? {
          titleBarStyle: 'hiddenInset',
          trafficLightPosition: TRAFFIC_LIGHT_POSITION,
        }
      : {
          titleBarStyle: 'hidden',
          icon: path.join(__dirname, '../build/icon.png'),
          titleBarOverlay: {
            color: '#1c1c23',
            symbolColor: '#e6e5ed',
            height: TITLE_BAR_HEIGHT,
          },
        }),
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      webviewTag: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  // Block pop-ups and any navigation that leaves the local server.
  mainWindow.webContents.setWindowOpenHandler(() => ({action: 'deny'}));
  for (const eventName of NAVIGATION_EVENTS) {
    mainWindow.webContents.on(eventName, (event, url) => {
      if (!isAllowedUrl(url)) event.preventDefault();
    });
  }

  // The renderer guards unsaved writes with beforeunload; turning that into a
  // native dialog prevents silent data loss when the window is closed.
  mainWindow.webContents.on('will-prevent-unload', () => {
    dialog.showMessageBox(mainWindow, {
      type: 'warning',
      message: 'Your changes are still saving.',
      detail:
        'Keep Folio open until “Saved locally” appears. If saving fails, export a JSON backup.',
      buttons: ['Keep open'],
    });
  });

  await mainWindow.loadURL(serverOrigin + '/');
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// --- Startup ----------------------------------------------------------------

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Re-focus the existing window when a second copy is launched.
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app
    .whenReady()
    .then(async () => {
      // The server needs a private data directory and a request token so other
      // local processes cannot read the library.
      process.env.DATA_DIR = path.join(app.getPath('userData'), 'data');
      process.env.FOLIO_TOKEN = randomUUID();

      const serverModule = await import(pathToFileURL(path.join(__dirname, '../server.mjs')).href);
      server = serverModule.server;
      drainServerWrites = serverModule.drain;

      // The server has no dialog access of its own, so inject the picker.
      serverModule.setFolderPicker(showFolderPicker);
      ipcMain.handle(DIALOG_PICK_FOLDER, showFolderPicker);

      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
      });
      serverOrigin = 'http://127.0.0.1:' + server.address().port;

      // Deny every optional permission and tag API requests with the token.
      const defaultSession = session.defaultSession;
      defaultSession.setPermissionRequestHandler((webContents, permission, callback) => callback(false));
      defaultSession.setPermissionCheckHandler(() => false);
      defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
        if (details.url.startsWith(serverOrigin + '/')) {
          details.requestHeaders['X-Folio-Token'] = process.env.FOLIO_TOKEN;
        }
        callback({requestHeaders: details.requestHeaders});
      });

      const template = [];
      if (process.platform === 'darwin') {
        template.push({
          label: 'Folio',
          submenu: [
            {role: 'about'},
            {type: 'separator'},
            {role: 'hide'},
            {role: 'hideOthers'},
            {role: 'unhide'},
            {type: 'separator'},
            {role: 'quit'},
          ],
        });
      } else {
        template.push({
          label: 'File',
          submenu: [{role: 'quit'}],
        });
      }
      template.push({role: 'editMenu'}, {role: 'viewMenu'}, {role: 'windowMenu'});
      Menu.setApplicationMenu(Menu.buildFromTemplate(template));

      await createWindow();
      app.on('activate', () => {
        if (!BrowserWindow.getAllWindows().length) createWindow();
      });
    })
    .catch((startupError) => {
      dialog.showErrorBox('Folio could not start', startupError.message);
      app.quit();
    });
}

// --- Shutdown ---------------------------------------------------------------

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', (event) => {
  if (isQuitting) return;
  isQuitting = true;
  event.preventDefault();

  // Close every window first so pending saves can finish, then stop the server.
  const stop = () => {
    if (!server) {
      app.quit();
      return;
    }
    server.close(async () => {
      await drainServerWrites();
      app.quit();
    });
  };

  const windows = BrowserWindow.getAllWindows();
  if (!windows.length) {
    stop();
    return;
  }

  let remainingWindows = windows.length;
  for (const window of windows) {
    window.once('closed', () => {
      if (--remainingWindows === 0) stop();
    });
    window.close();
  }
});
