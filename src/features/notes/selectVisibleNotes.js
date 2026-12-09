/**
 * Pure filtering/sorting for the note list.
 *
 * Kept separate from App so the rules are easy to read and can be reasoned
 * about without React. "Trash" is the only filter that shows trashed notes.
 */

/**
 * @param {any[]} notebooks
 * @param {string} notebookId
 * @returns {string[]} the notebook and all of its descendants
 */
export function collectNotebookAndDescendants(notebooks, notebookId) {
  const collect = (id) => [
    id,
    ...notebooks.filter((notebook) => notebook.parent === id).flatMap((child) => collect(child.id)),
  ];
  return collect(notebookId);
}

function matchesFilter(note, filter, notebooks) {
  switch (filter.kind) {
    case 'notebook':
      return collectNotebookAndDescendants(notebooks, filter.id).includes(note.notebook);
    case 'pinned':
      return note.pinned;
    case 'tag':
      return note.tags.includes(filter.id);
    case 'status':
      return note.status === filter.id;
    case 'all':
    default:
      return true;
  }
}

function matchesQuery(note, query) {
  const haystack = (note.title + ' ' + note.body + ' ' + note.tags.join(' ')).toLowerCase();
  return haystack.includes(query.toLowerCase());
}

/**
 * @param {any[]} notes
 * @param {{kind: string, id?: string}} filter
 * @param {string} query
 * @param {'updated'|'created'|'title'} sort
 * @param {any[]} notebooks
 * @returns {any[]}
 */
export function selectVisibleNotes(notes, filter, query, sort, notebooks) {
  const isTrashView = filter.kind === 'trash';
  const filtered = notes
    .filter((note) => (isTrashView ? note.trashed : !note.trashed))
    .filter((note) => matchesFilter(note, filter, notebooks))
    .filter((note) => matchesQuery(note, query));

  return filtered.sort((left, right) => {
    const pinDifference = Number(right.pinned) - Number(left.pinned);
    if (pinDifference) return pinDifference;
    if (sort === 'title') return left.title.localeCompare(right.title);
    return right[sort] - left[sort];
  });
}
