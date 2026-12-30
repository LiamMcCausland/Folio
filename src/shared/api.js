/**
 * Renderer-side client for the local Folio HTTP API.
 *
 * Every request returns the response body plus the `X-Revision` header, because
 * saves must echo that revision back to avoid overwriting a newer write from
 * another window. Errors are normalised into ApiError with the server message.
 */
import {API, IF_MATCH_HEADER, REVISION_HEADER} from './constants.js';

/**
 * @typedef {{path: string, name: string}} WorkspaceSummary
 * @typedef {{id: string, name: string, parent: string|null, color?: string}} Notebook
 * @typedef {{
 *   id: string, title: string, body: string, notebook: string, tags: string[],
 *   status: 'Active'|'On Hold'|'Completed'|'Dropped',
 *   pinned: boolean, trashed: boolean, created: number, updated: number
 * }} Note
 * @typedef {{version: number, notebooks: Notebook[], notes: Note[]}} Library
 * @typedef {{workspace: WorkspaceSummary|null, recents: WorkspaceSummary[], library?: Library}} WorkspaceResponse
 * @typedef {{data: any, revision: string}} ApiResult
 */

export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   */
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Performs one JSON request and normalises its result.
 * @param {string} endpoint
 * @param {{method?: string, body?: unknown, ifMatch?: string}} [options]
 * @returns {Promise<ApiResult>}
 */
async function requestJson(endpoint, {method = 'GET', body, ifMatch} = {}) {
  /** @type {Record<string,string>} */
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (ifMatch !== undefined) headers[IF_MATCH_HEADER] = ifMatch;

  const response = await fetch(endpoint, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const revision = response.headers.get(REVISION_HEADER) || '';
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(payload?.error || 'Request failed', response.status);
  }
  return {data: payload, revision};
}

/** @returns {Promise<ApiResult>} the active library, or null when it is empty. */
export const fetchLibrary = () => requestJson(API.library);

/**
 * @param {Library} library
 * @param {string} revision revision received with the last read/write
 */
export const saveLibrary = (library, revision) =>
  requestJson(API.library, {method: 'PUT', body: library, ifMatch: revision});

/** @returns {Promise<ApiResult>} active workspace plus recently opened folders. */
export const fetchWorkspaces = () => requestJson(API.workspaces);

/**
 * Opens a folder as the active workspace.
 * @param {string} path absolute folder path
 * @returns {Promise<ApiResult>}
 */
export const openWorkspace = (path) =>
  requestJson(API.workspaceOpen, {method: 'POST', body: {path}});

/** Leaves workspace mode and returns to the app's local library. */
export const closeWorkspace = () => requestJson(API.workspaceClose, {method: 'POST'});

/** Renames a file or folder inside the open workspace. */
export const renameWorkspacePath = (relPath, name) =>
  requestJson(API.workspaceRename, {method: 'POST', body: {path: relPath, name}});

/** Permanently deletes a file or folder inside the open workspace. */
export const deleteWorkspacePath = (relPath) =>
  requestJson(API.workspaceDelete, {method: 'POST', body: {path: relPath}});

/** Moves a note into another workspace folder. */
export const moveWorkspaceNote = (relPath, notebook) =>
  requestJson(API.workspaceMove, {method: 'POST', body: {path: relPath, notebook}});

/**
 * Browser/dev fallback for the native picker. The desktop app normally uses the
 * preload bridge instead; this endpoint exists for parity when running in a tab.
 * @returns {Promise<ApiResult>}
 */
export const pickFolderViaApi = () => requestJson(API.workspacePick, {method: 'POST'});

const IMAGE_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
};

function pastedImageName(file) {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  const stamp =
    now.getFullYear() +
    pad(now.getMonth() + 1) +
    pad(now.getDate()) +
    pad(now.getHours()) +
    pad(now.getMinutes()) +
    pad(now.getSeconds());
  const extension = IMAGE_EXTENSIONS[file.type] || 'png';
  return 'Pasted image ' + stamp + '.' + extension;
}

/**
 * Saves a pasted image into <workspace>/pictures and returns its embed markdown.
 * @param {File|Blob} file
 */
export async function uploadWorkspaceImage(file) {
  const type = file.type && IMAGE_EXTENSIONS[file.type] ? file.type : 'image/png';
  const name = pastedImageName({type});
  const response = await fetch(API.workspaceAttachment + '?name=' + encodeURIComponent(name), {
    method: 'POST',
    headers: {'Content-Type': type},
    body: file,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(payload?.error || 'Could not save image', response.status);
  return payload;
}

/**
 * Reads app-level UI state (vim toggle, editor mode, open note, panel sizes).
 * Stored server-side because localStorage is scoped to the random localhost port
 * and therefore does not survive relaunches.
 * @returns {Promise<ApiResult>}
 */
export const fetchUiState = () => requestJson(API.uiState);

/** Returns the snapshot history for a note (newest first). */
export const fetchHistory = (noteId) =>
  requestJson(API.history + '?note=' + encodeURIComponent(noteId));

/** Restores a note to a saved snapshot version. */
export const restoreHistoryVersion = (noteId, versionId) =>
  requestJson(API.historyRestore, {method: 'POST', body: {note: noteId, versionId}});

/** @param {object} uiState */
export const saveUiState = (uiState) =>
  requestJson(API.uiState, {method: 'PUT', body: uiState});
