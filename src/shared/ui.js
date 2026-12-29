/**
 * Shared UI constants and small helpers used across the renderer.
 *
 * Icons that are React components live in ./icons.js, because this module is
 * imported by plain .js files as well as .jsx components.
 */
import {API} from './constants.js';

/** Fallback colours used to give tags and notebooks a stable identity. */
export const PALETTE = [
  '#438cff',
  '#20bf87',
  '#f05b69',
  '#aa7cf0',
  '#e7a240',
  '#42b8c4',
  '#df87b5',
];

/** Human-readable theme names shown in Settings → Appearance. */
export const THEMES = [
  ['warm', 'Warm charcoal'],
  ['light', 'Paper'],
  ['dark', 'Graphite'],
  ['nord', 'Nord'],
  ['forest', 'Forest'],
];

/** Status names must match the values stored in the library JSON. */
export const STATUSES = ['Active', 'On Hold', 'Completed', 'Dropped'];

/** One colour per status, in the same order as STATUSES. */
export const STATUS_COLORS = ['#94a6bc', '#eba32c', '#12b98b', '#f46886'];

/** Preferred tag colours; anything else falls back to autoColor(). */
const KNOWN_TAG_COLORS = {
  work: PALETTE[0],
  personal: PALETTE[1],
  bug: PALETTE[2],
  research: PALETTE[3],
};

/**
 * Picks a stable palette colour from a string, so the same tag or notebook
 * always receives the same accent without storing extra data.
 * @param {string} value
 * @returns {string}
 */
export function autoColor(value) {
  const characterCodes = [...String(value || '')];
  const total = characterCodes.reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return PALETTE[total % PALETTE.length];
}

/**
 * @param {string} tag
 * @param {Record<string, string>|undefined} customColors
 * @returns {string}
 */
export function tagColorFor(tag, customColors) {
  return customColors?.[tag] || KNOWN_TAG_COLORS[tag] || autoColor(tag);
}

/**
 * @param {{color?: string, name?: string}|undefined} notebook
 * @returns {string}
 */
export function notebookColorFor(notebook) {
  return notebook?.color || autoColor(notebook?.name || '');
}

/** @returns {string} a UUID suitable for note and notebook ids. */
export const uid = () => crypto.randomUUID();

/** @returns {number} current time in milliseconds. */
export const stamp = () => Date.now();

/**
 * Triggers a browser download for generated text, then revokes the blob URL so
 * the temporary memory is released.
 * @param {string} name
 * @param {string} text
 * @param {string} type
 */
export function downloadFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], {type}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Resolves an image URL from Markdown. Remote and inline images are returned
 * unchanged; relative paths are resolved against the note's folder and routed
 * through the workspace file endpoint. Library-mode notes have no folder, so
 * relative images fall back to the placeholder in MarkdownPreview.
 * @param {string|undefined} source
 * @param {string} noteId
 * @param {boolean} hasWorkspace
 * @returns {string} URL or an empty string when it cannot be resolved
 */
export function resolveWikiEmbedSource(filename) {
  if (!filename) return '';
  return API.workspaceFile + '?name=' + encodeURIComponent(filename);
}

export function resolveImageSource(source, noteId, hasWorkspace) {
  if (!source) return '';
  if (/^(https?:)?\/\//i.test(source) || /^(data|blob):/i.test(source)) return source;
  if (!hasWorkspace) return '';

  const baseFolder = noteId.includes('/') ? noteId.slice(0, noteId.lastIndexOf('/') + 1) : '';
  const segments = (baseFolder + source.replace(/^\.?\//, '')).split('/');
  const cleanPath = segments.reduce((accumulator, segment) => {
    if (segment === '..') accumulator.pop();
    else if (segment && segment !== '.') accumulator.push(segment);
    return accumulator;
  }, []);

  return cleanPath.length
    ? API.workspaceFile + '?path=' + encodeURIComponent(cleanPath.join('/'))
    : '';
}
