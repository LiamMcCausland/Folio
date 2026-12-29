import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  parseTaskLine,
  extractTasks,
  taskCounts,
  selectTasks,
  setTaskCompletedInBody,
  setTaskDueInBody,
  localDateString,
} from '../src/shared/tasks.js';

const notes = [
  {id: 'a.md', title: 'alpha', notebook: '.', trashed: false, body: '- [ ] overdue thing 📅 2020-01-01\n- [x] done thing 📅 2020-01-02\n- [ ] no date'},
  {id: 'b.md', title: 'beta', notebook: '.', trashed: false, body: '* [ ] due today due:: 2026-12-29\n1. [ ] future 📅 2027-01-05'},
  {id: 'c.md', title: 'trashed', notebook: '.', trashed: true, body: '- [ ] hidden 📅 2026-12-29'},
];

test('parseTaskLine parses checkboxes and due dates', () => {
  assert.deepEqual(parseTaskLine('- [ ] Pay rent 📅 2026-12-29'), {completed: false, text: 'Pay rent', due: '2026-12-29'});
  assert.deepEqual(parseTaskLine('  * [X] Done due:: 2026-01-02'), {completed: true, text: 'Done', due: '2026-01-02'});
  assert.equal(parseTaskLine('plain text'), null);
});

test('extractTasks ignores trashed notes and keeps line indices', () => {
  const tasks = extractTasks(notes);
  assert.equal(tasks.length, 5);
  assert.ok(!tasks.some((task) => task.noteId === 'c.md'));
  const checked = tasks.find((task) => task.text === 'done thing');
  assert.equal(checked.completed, true);
  assert.equal(checked.lineIndex, 1);
});

test('counts and views separate today, overdue, upcoming and open', () => {
  const tasks = extractTasks(notes);
  const today = '2026-12-29';
  assert.deepEqual(taskCounts(tasks, today), {today: 1, overdue: 1, upcoming: 1, open: 4});
  assert.deepEqual(selectTasks(tasks, 'today', today).map((task) => task.text), ['due today']);
  assert.deepEqual(selectTasks(tasks, 'overdue', today).map((task) => task.text), ['overdue thing']);
  assert.deepEqual(selectTasks(tasks, 'upcoming', today).map((task) => task.text), ['future']);
  assert.equal(selectTasks(tasks, 'open', today).length, 4);
  assert.equal(selectTasks(tasks, 'open', today, 'rent').length, 0);
});

test('mutations only change the target line', () => {
  const body = '- [ ] Pay rent 📅 2026-12-29\n- [ ] Other';
  assert.equal(setTaskCompletedInBody(body, 0, true), '- [x] Pay rent 📅 2026-12-29\n- [ ] Other');
  assert.equal(setTaskDueInBody(body, 0, '2027-01-01'), '- [ ] Pay rent 📅 2027-01-01\n- [ ] Other');
  assert.equal(setTaskDueInBody(body, 1, '2027-02-02'), '- [ ] Pay rent 📅 2026-12-29\n- [ ] Other 📅 2027-02-02');
  assert.equal(setTaskDueInBody(body, 0, ''), '- [ ] Pay rent\n- [ ] Other');
});

test('localDateString uses local date parts', () => {
  assert.equal(localDateString(new Date(2026, 11, 29, 23, 59)), '2026-12-29');
});
