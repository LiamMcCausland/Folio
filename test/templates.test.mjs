import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderTemplate, formatDate, addDays, localDateString, DEFAULT_DAILY_TEMPLATE} from '../src/shared/templates.js';

test('renderTemplate replaces date, time, title and relative day variables', () => {
  const now = new Date(2026, 11, 29, 9, 5);
  const out = renderTemplate('# {{title}}\n{{date}} {{date:dddd, MMMM D, YYYY}} {{time}}\n{{yesterday}} {{tomorrow}}', {now, date: '2026-12-29', title: '2026-12-29'});
  assert.equal(out, '# 2026-12-29\n2026-12-29 Tuesday, December 29, 2026 09:05\n2026-12-28 2026-12-30');
});

test('renderTemplate leaves unknown variables untouched', () => {
  assert.equal(renderTemplate('Hi {{unknown}} {{date:YYYY}}', {date: '2026-01-02'}), 'Hi {{unknown}} 2026');
});

test('date helpers', () => {
  const date = new Date(2026, 0, 2);
  assert.equal(localDateString(date), '2026-01-02');
  assert.equal(formatDate(date, 'YYYY/MM/DD HH:mm'), '2026/01/02 00:00');
  assert.equal(localDateString(addDays(date, -1)), '2026-01-01');
  assert.ok(DEFAULT_DAILY_TEMPLATE.includes('{{title}}'));
});
