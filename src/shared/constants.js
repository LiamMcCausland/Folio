/**
 * Constants shared by the renderer's API client and UI modules.
 *
 * These names replace scattered string literals so a change to an endpoint or
 * timing value only has to happen in one place.
 */

/** HTTP API endpoints exposed by server.mjs. */
export const API = {
  library: '/api/library',
  workspaces: '/api/workspaces',
  workspaceOpen: '/api/workspace/open',
  workspaceClose: '/api/workspace/close',
  workspacePick: '/api/workspace/pick',
  workspaceFile: '/api/workspace/file',
  workspaceAttachment: '/api/workspace/attachment',
  workspaceRename: '/api/workspace/rename',
  workspaceMove: '/api/workspace/move',
  workspaceDelete: '/api/workspace/delete',
  uiState: '/api/ui-state',
  history: '/api/history',
  historyRestore: '/api/history/restore',
};

/** Response header carrying the revision produced by the last save. */
export const REVISION_HEADER = 'X-Revision';

/** Request header echoing that revision so stale saves are rejected. */
export const IF_MATCH_HEADER = 'If-Match';

/**
 * Delay before an edit is written to disk. Short enough to feel instant, long
 * enough to coalesce typing bursts into a single request.
 */
export const AUTOSAVE_DELAY_MS = 350;
