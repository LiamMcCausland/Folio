/**
 * Wiki-link parsing, resolution and indexing.
 *
 * Folio keeps links inside the Markdown text itself (`[[Note]]`), so this
 * module is shared by the preview renderer, the editor decorations and the
 * backlinks index. Nothing here touches React or the filesystem.
 */

const WIKI_RE = /\[\[([^\[\]\n]+)\]\]/g;

/** Replaces fenced and inline code with spaces so links in examples are ignored. */
export function maskCode(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, (match) => ' '.repeat(match.length))
    .replace(/`[^`\n]*`/g, (match) => ' '.repeat(match.length));
}

/**
 * Parses the inside of [[...]] into its target, optional alias and heading.
 * @param {string} inner
 */
export function parseWikiLinkInner(inner) {
  const [rawTarget, ...aliasParts] = String(inner).split('|');
  const alias = aliasParts.join('|').trim();
  const [pathPart, ...headingParts] = rawTarget.split('#');
  const target = pathPart.trim();
  const heading = headingParts.join('#').trim();
  return {target, heading, alias};
}

/**
 * Extracts all wiki links from Markdown, skipping code spans/blocks.
 * @param {string} body
 * @returns {Array<{raw: string, target: string, heading: string, alias: string, index: number, length: number}>}
 */
export function extractWikiLinks(body) {
  const source = String(body || '');
  const masked = maskCode(source);
  const links = [];
  for (const match of masked.matchAll(WIKI_RE)) {
    const start = match.index || 0;
    if (start > 0 && masked[start - 1] === '!') continue;
    const parsed = parseWikiLinkInner(match[1]);
    if (!parsed.target) continue;
    links.push({
      raw: match[0],
      ...parsed,
      index: match.index || 0,
      length: match[0].length,
    });
  }
  return links;
}

/** Converts a wiki target to a comparable path form. */
export function normalizeWikiTarget(value) {
  return String(value || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/^\//, '')
    .replace(/\.(md|markdown)$/i, '')
    .toLowerCase();
}

function notePaths(note) {
  const id = normalizeWikiTarget(note.id);
  const title = normalizeWikiTarget(note.title || '');
  return {id, title};
}

/**
 * Finds the best matching note for a wiki-link target.
 * Resolution order: exact id/path, path suffix, title, then case-insensitive suffix.
 * @param {any[]} notes
 * @param {string} rawTarget
 * @returns {any|undefined}
 */
export function resolveWikiTarget(notes, rawTarget) {
  const target = normalizeWikiTarget(rawTarget);
  if (!target) return undefined;
  const list = [...(notes || [])];
  // Prefer active notes over trashed ones, then shorter paths for determinism.
  list.sort((left, right) => {
    const trashDiff = Number(left.trashed) - Number(right.trashed);
    if (trashDiff) return trashDiff;
    return String(left.id).localeCompare(String(right.id));
  });

  const exact = list.find((note) => notePaths(note).id === target);
  if (exact) return exact;
  const titleExact = list.find((note) => notePaths(note).title === target);
  if (titleExact) return titleExact;
  const suffix = list.find((note) => notePaths(note).id.endsWith('/' + target));
  if (suffix) return suffix;
  return list.find(
    (note) => notePaths(note).title.endsWith('/' + target) || notePaths(note).id.endsWith(target),
  );
}

/** Returns the wiki link covering a position in a line, if any. */
export function findWikiLinkAt(lineText, position) {
  const text = String(lineText || '');
  WIKI_RE.lastIndex = 0;
  for (const match of text.matchAll(WIKI_RE)) {
    const start = match.index || 0;
    if (start > 0 && text[start - 1] === '!') continue;
    const end = start + match[0].length;
    if (position >= start && position <= end) {
      const parsed = parseWikiLinkInner(match[1]);
      if (!parsed.target) return null;
      return {raw: match[0], ...parsed, index: start, length: match[0].length};
    }
  }
  return null;
}

function snippetFor(body, occurrence) {
  const lineStart = body.lastIndexOf('\n', occurrence.index) + 1;
  const lineEndRaw = body.indexOf('\n', occurrence.index + occurrence.length);
  const lineEnd = lineEndRaw === -1 ? body.length : lineEndRaw;
  const line = body.slice(lineStart, lineEnd).trim();
  if (line.length <= 160) return line;
  const relative = occurrence.index - lineStart;
  const start = Math.max(0, relative - 50);
  const end = Math.min(line.length, start + 160);
  return (start > 0 ? '…' : '') + line.slice(start, end) + (end < line.length ? '…' : '');
}

/**
 * Builds backlink records for every note.
 * @param {any[]} notes
 * @returns {Map<string, Array<{sourceId: string, sourceTitle: string, snippet: string, raw: string}>>}
 */
export function buildWikiIndex(notes) {
  const backlinksByNote = new Map();
  const active = (notes || []).filter((note) => !note.trashed);
  for (const source of active) {
    const body = String(source.body || '');
    for (const occurrence of extractWikiLinks(body)) {
      const target = resolveWikiTarget(active, occurrence.target) || resolveWikiTarget(notes || [], occurrence.target);
      if (!target || target.id === source.id) continue;
      const entries = backlinksByNote.get(target.id) || [];
      entries.push({
        sourceId: source.id,
        sourceTitle: source.title || 'Untitled note',
        snippet: snippetFor(body, occurrence),
        raw: occurrence.raw,
      });
      backlinksByNote.set(target.id, entries);
    }
  }
  return backlinksByNote;
}
