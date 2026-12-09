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
};

/** Header carrying the library revision used for optimistic concurrency. */
export const REVISION_HEADER = 'X-Revision';

/**
 * Delay before an edit is written to disk. Short enough to feel instant, long
 * enough to coalesce typing bursts into a single request.
 */
export const AUTOSAVE_DELAY_MS = 350;
