/**
 * IPC channel names shared by the Electron main process and the preload script.
 * Keeping them in one module prevents the two sides from drifting apart.
 */
const DIALOG_PICK_FOLDER = 'dialog:pickFolder';
const DIALOG_IMPORT_MARKDOWN = 'dialog:importMarkdown';
const MENU_ACTION = 'menu:action';

module.exports = {DIALOG_PICK_FOLDER, DIALOG_IMPORT_MARKDOWN, MENU_ACTION};
