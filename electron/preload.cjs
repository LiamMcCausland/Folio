/**
 * Electron preload script.
 *
 * Runs in the isolated preload context with only a minimal bridge exposed to the
 * renderer. The renderer never receives `ipcRenderer` itself; it can only call
 * the small, typed-by-contract functions defined here.
 */
const {contextBridge, ipcRenderer} = require('electron');

// Sandboxed preload scripts cannot require local modules, so the channel names
// are duplicated here; keep them in sync with electron/ipcChannels.cjs.
const DIALOG_PICK_FOLDER = 'dialog:pickFolder';
const DIALOG_IMPORT_MARKDOWN = 'dialog:importMarkdown';
const MENU_ACTION = 'menu:action';

contextBridge.exposeInMainWorld('folio', {
  /**
   * Opens the native folder picker in the main process.
   * @returns {Promise<string|null>} Absolute folder path, or null if cancelled
   */
  pickFolder: () => ipcRenderer.invoke(DIALOG_PICK_FOLDER),

  /**
   * Opens a native multi-file Markdown picker and returns file text.
   * @returns {Promise<Array<{name: string, text: string}>>}
   */
  importMarkdown: () => ipcRenderer.invoke(DIALOG_IMPORT_MARKDOWN),

  /** Subscribes to application menu commands from the main process. */
  onMenuAction: (callback) => {
    ipcRenderer.on(MENU_ACTION, (_event, action) => callback(action));
  },
});
