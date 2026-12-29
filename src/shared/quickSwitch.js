/**
 * Ranking for the quick switcher.
 * Plain substring matches beat scattered subsequence matches, and title matches
 * are weighted above path matches so `[[`-style shortcuts stay predictable.
 */

/** @returns {number} higher is better; 0 means no match */
export function fuzzyScore(query, text) {
  const q = String(query || '').trim().toLowerCase();
  const value = String(text || '').toLowerCase();
  if (!q) return 1;
  if (!value) return 0;
  if (value === q) return 1000;
  if (value.startsWith(q)) return 800 - value.length;
  const index = value.indexOf(q);
  if (index >= 0) return 600 - index - value.length;

  let queryIndex = 0;
  let score = 0;
  let lastMatch = -2;
  for (let i = 0; i < value.length && queryIndex < q.length; i++) {
    if (value[i] === q[queryIndex]) {
      score += i === lastMatch + 1 ? 8 : 1;
      lastMatch = i;
      queryIndex += 1;
    }
  }
  if (queryIndex < q.length) return 0;
  return score;
}

/**
 * @param {any[]} notes
 * @param {string} query
 * @param {(notebookId: string) => any} notebookById
 */
export function rankNotes(notes, query, notebookById) {
  const rows = (notes || []).map((note) => {
    const notebookName = notebookById?.(note.notebook)?.name || '';
    const titleScore = fuzzyScore(query, note.title || '');
    const pathScore = fuzzyScore(query, notebookName + '/' + (note.title || ''));
    return {note, score: Math.max(titleScore * 2, pathScore)};
  });
  return rows
    .filter((row) => row.score > 0)
    .sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score;
      return (left.note.title || '').localeCompare(right.note.title || '');
    })
    .map((row) => row.note);
}
