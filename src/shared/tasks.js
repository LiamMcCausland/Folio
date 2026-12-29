/**
 * Plain-Markdown task parsing and small mutations.
 *
 * Tasks are ordinary GitHub-style checkboxes. An optional due date is written
 * in the line as `📅 YYYY-MM-DD` (compatible with Obsidian Tasks) or
 * `due:: YYYY-MM-DD`. Everything is derived from note bodies on the fly, so
 * tasks stay portable and never leave the Markdown file.
 */

const TASK_LINE_RE = /^(\s*(?:[-*+]|\d+\.)\s+\[)([ xX])(\])\s*(.*)$/;
export const DUE_DATE_RE = /(?:📅\s*|due::\s*)(\d{4}-\d{2}-\d{2})/i;

/** Local-calendar YYYY-MM-DD without UTC day-shift surprises. */
export function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** Parses one task body line; returns null when it is not a task. */
export function parseTaskLine(line) {
  const match = TASK_LINE_RE.exec(line);
  if (!match) return null;
  const rest = match[4];
  const dueMatch = DUE_DATE_RE.exec(rest);
  const due = dueMatch && isValidDateString(dueMatch[1]) ? dueMatch[1] : '';
  const text = rest.replace(DUE_DATE_RE, '').replace(/\s+/g, ' ').trim();
  return {completed: match[2].toLowerCase() === 'x', text, due};
}

/**
 * Extracts all tasks from non-trashed notes.
 * @param {any[]} notes
 * @returns {Array<{noteId: string, noteTitle: string, notebook: string, lineIndex: number, completed: boolean, text: string, due: string}>}
 */
export function extractTasks(notes) {
  const tasks = [];
  for (const note of notes || []) {
    if (note.trashed) continue;
    const lines = String(note.body || '').split('\n');
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      const parsed = parseTaskLine(lines[lineIndex]);
      if (!parsed) continue;
      tasks.push({
        noteId: note.id,
        noteTitle: note.title || 'Untitled note',
        notebook: note.notebook,
        lineIndex,
        ...parsed,
      });
    }
  }
  return tasks;
}

/** Counts of open tasks for the sidebar badges. */
export function taskCounts(tasks, today) {
  const counts = {today: 0, overdue: 0, upcoming: 0, open: 0};
  for (const task of tasks || []) {
    if (task.completed) continue;
    counts.open += 1;
    if (!task.due) continue;
    if (task.due < today) counts.overdue += 1;
    else if (task.due === today) counts.today += 1;
    else counts.upcoming += 1;
  }
  return counts;
}

/** Filters and sorts tasks for a sidebar view. */
export function selectTasks(tasks, view, today, query = '') {
  const needle = String(query || '').trim().toLowerCase();
  const open = (tasks || []).filter((task) => !task.completed);
  const byView = open.filter((task) => {
    if (view === 'open') return true;
    if (view === 'today') return task.due === today;
    if (view === 'overdue') return Boolean(task.due) && task.due < today;
    if (view === 'upcoming') return Boolean(task.due) && task.due > today;
    return true;
  });
  const searched = needle
    ? byView.filter((task) =>
        (task.text + ' ' + task.noteTitle + ' ' + task.due).toLowerCase().includes(needle),
      )
    : byView;
  return searched.sort((left, right) => {
    if (left.due && right.due && left.due !== right.due) return left.due.localeCompare(right.due);
    if (left.due && !right.due) return -1;
    if (!left.due && right.due) return 1;
    const titleDiff = left.noteTitle.localeCompare(right.noteTitle);
    if (titleDiff) return titleDiff;
    return left.lineIndex - right.lineIndex;
  });
}

/** Marks a task done or open in a note body without touching other lines. */
export function setTaskCompletedInBody(body, lineIndex, completed) {
  const lines = String(body || '').split('\n');
  const line = lines[lineIndex];
  if (line === undefined) return body;
  const updated = line.replace(/^(\s*(?:[-*+]|\d+\.)\s+\[)([ xX])(\])/, (_, before, _state, after) => before + (completed ? 'x' : ' ') + after);
  if (updated === line) return body;
  lines[lineIndex] = updated;
  return lines.join('\n');
}

/** Sets, replaces or clears the due date marker on a task line. */
export function setTaskDueInBody(body, lineIndex, dueDate) {
  const lines = String(body || '').split('\n');
  const line = lines[lineIndex];
  if (line === undefined) return body;
  let updated;
  if (dueDate) {
    updated = DUE_DATE_RE.test(line)
      ? line.replace(DUE_DATE_RE, '📅 ' + dueDate)
      : line.replace(/\s+$/, '') + ' 📅 ' + dueDate;
  } else {
    updated = line.replace(/\s*(?:📅\s*|due::\s*)\d{4}-\d{2}-\d{2}/i, '').replace(/\s+$/, '');
  }
  if (updated === line) return body;
  lines[lineIndex] = updated;
  return lines.join('\n');
}
