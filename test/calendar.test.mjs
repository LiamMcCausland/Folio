import {test} from 'node:test';
import assert from 'node:assert/strict';
import {monthDays, dateFromNote, calendarEvents, monthLabel} from '../src/shared/calendar.js';

test('monthDays builds a 6-week Sunday-first grid', () => {
  const days = monthDays(2026, 11); // December 2026
  assert.equal(days.length, 42);
  assert.equal(days[0].date, '2026-11-29');
  assert.equal(days[0].inMonth, false);
  assert.equal(days[2].date, '2026-12-01');
  assert.equal(days[2].inMonth, true);
  assert.equal(days.filter((day) => day.inMonth).length, 31);
});

test('dateFromNote reads frontmatter date or a date title', () => {
  assert.equal(dateFromNote({title: '2026-12-29', body: ''}), '2026-12-29');
  assert.equal(dateFromNote({title: 'Meeting', body: '---\ndate: 2026-12-30\n---\nbody'}), '2026-12-30');
  assert.equal(dateFromNote({title: 'No date', body: 'plain'}), '');
});

test('calendarEvents groups notes and open tasks by date', () => {
  const notes = [
    {id: 'a', title: '2026-12-29', body: '', trashed: false},
    {id: 'b', title: 'Dated', body: '---\ndate: 2026-12-30\n---', trashed: false},
    {id: 'c', title: '2026-12-31', body: '', trashed: true},
  ];
  const tasks = [
    {noteId: 'a', due: '2026-12-29', completed: false, text: 'One'},
    {noteId: 'a', due: '2026-12-29', completed: true, text: 'Done'},
    {noteId: 'b', due: '2027-01-02', completed: false, text: 'Outside'},
  ];
  const {eventsByDate} = calendarEvents(notes, tasks, 2026, 11);
  assert.deepEqual(eventsByDate['2026-12-29'].notes.map((note) => note.id), ['a']);
  assert.deepEqual(eventsByDate['2026-12-29'].tasks.map((task) => task.text), ['One']);
  assert.deepEqual(eventsByDate['2026-12-30'].notes.map((note) => note.id), ['b']);
  assert.equal(eventsByDate['2026-12-31'].notes.length, 0);
  assert.equal(monthLabel(2026, 11), new Date(2026, 11, 1, 12).toLocaleDateString(undefined, {month: 'long', year: 'numeric'}));
});
