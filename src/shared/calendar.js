/**
 * Calendar helpers: build a month grid and group dated notes / tasks by day.
 */
import {localDateString} from './tasks.js';
import {parseFrontmatter} from './frontmatter.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** All 42 cells (6 weeks, Sunday-first) covering the given month. */
export function monthDays(year, monthIndex) {
  const first = new Date(year, monthIndex, 1, 12);
  const startOffset = first.getDay();
  const days = [];
  for (let i = 0; i < 42; i++) {
    const date = new Date(year, monthIndex, 1 - startOffset + i, 12);
    days.push({
      date: localDateString(date),
      day: date.getDate(),
      inMonth: date.getMonth() === monthIndex,
    });
  }
  return days;
}

/** Returns YYYY-MM-DD from frontmatter date or a date-shaped note title. */
export function dateFromNote(note) {
  if (!note) return '';
  const properties = parseFrontmatter(note.body || '').properties;
  const frontmatterDate = typeof properties.date === 'string' ? properties.date.trim() : '';
  if (DATE_RE.test(frontmatterDate)) return frontmatterDate;
  const title = String(note.title || '').trim();
  if (DATE_RE.test(title)) return title;
  return '';
}

export function calendarEvents(notes, tasks, year, monthIndex) {
  const days = monthDays(year, monthIndex);
  const eventsByDate = {};
  for (const day of days) eventsByDate[day.date] = {notes: [], tasks: []};
  for (const note of notes || []) {
    if (note.trashed) continue;
    const date = dateFromNote(note);
    if (date && eventsByDate[date]) eventsByDate[date].notes.push(note);
  }
  for (const task of tasks || []) {
    if (task.completed || !task.due || !eventsByDate[task.due]) continue;
    eventsByDate[task.due].tasks.push(task);
  }
  return {days, eventsByDate};
}

export function monthLabel(year, monthIndex) {
  return new Date(year, monthIndex, 1, 12).toLocaleDateString(undefined, {month: 'long', year: 'numeric'});
}
