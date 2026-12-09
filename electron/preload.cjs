/**
 * Electron preload script.
 *
 * Runs in the isolated preload context with only a minimal bridge exposed to the
 * renderer. The renderer never receives `ipcRenderer` itself; it can only call
 * the small, typed-by-contract functions defined here.
 */
const {contextBridge, ipcRenderer} = require('electron');

// Sandboxed preload scripts cannot require local modules, so the channel name is
// duplicated here; keep it in sync with electron/ipcChannels.cjs.
const DIALOG_PICK_FOLDER = 'dialog:pickFolder';

contextBridge.exposeInMainWorld('folio', {
  /**
   * Opens the native folder picker in the main process.
   * @returns {Promise<string|null>} Absolute folder path, or null if cancelled.
   */
  pickFolder: () => ipcRenderer.invoke(DIALOG_PICK_FOLDER),
});
