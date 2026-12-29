import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extractWikiLinks, resolveWikiTarget, buildWikiIndex, findWikiLinkAt} from '../src/shared/wikiLinks.js';
import {fuzzyScore, rankNotes} from '../src/shared/quickSwitch.js';

const notes = [
  {id: 'school/comp2006/comparisons.md', title: 'comparisons', body: 'See [[final-review]] and [[comp2002-index|Index]].', notebook: 'school/comp2006', trashed: false},
  {id: 'school/comp2006/final-review.md', title: 'final-review', body: 'Back to [[comparisons#Rust]] and [[Missing Note]].', notebook: 'school/comp2006', trashed: false},
  {id: 'school/comp2002/comp2002-index.md', title: 'comp2002-index', body: 'No links. Also [[comparisons]].', notebook: 'school/comp2002', trashed: false},
  {id: 'root/trashed.md', title: 'trashed', body: '', notebook: '.', trashed: true},
];

test('extractWikiLinks parses aliases, headings and skips code', () => {
  const body = 'A [[Target|Alias]] and [[Folder/Note#Heading]].\n\n`[[InlineCode]]`\n\n\`\`\`\n[[Fenced]]\n\`\`\`';
  const links = extractWikiLinks(body);
  assert.equal(links.length, 2);
  assert.equal(links[0].target, 'Target');
  assert.equal(links[0].alias, 'Alias');
  assert.equal(links[1].target, 'Folder/Note');
  assert.equal(links[1].heading, 'Heading');
});

test('resolveWikiTarget matches path, title and suffix; prefers active notes', () => {
  assert.equal(resolveWikiTarget(notes, 'comparisons').id, 'school/comp2006/comparisons.md');
  assert.equal(resolveWikiTarget(notes, 'comp2006/final-review').id, 'school/comp2006/final-review.md');
  assert.equal(resolveWikiTarget(notes, 'school/comp2002/comp2002-index.md').id, 'school/comp2002/comp2002-index.md');
  assert.equal(resolveWikiTarget(notes, 'Trashed').id, 'root/trashed.md');
  assert.equal(resolveWikiTarget(notes, 'Nope'), undefined);
});

test('buildWikiIndex includes backlinks with snippets and skips self links', () => {
  const index = buildWikiIndex(notes);
  const comparisonBacklinks = index.get('school/comp2006/comparisons.md') || [];
  assert.equal(comparisonBacklinks.length, 2);
  assert.ok(comparisonBacklinks.some((entry) => entry.sourceTitle === 'final-review'));
  assert.ok(comparisonBacklinks.some((entry) => entry.sourceTitle === 'comp2002-index'));
  const finalBacklinks = index.get('school/comp2006/final-review.md') || [];
  assert.equal(finalBacklinks.length, 1);
  assert.equal(finalBacklinks[0].snippet, 'See [[final-review]] and [[comp2002-index|Index]].');
  assert.equal(index.get('school/comp2006/comparisons.md').some((entry) => entry.sourceId === 'school/comp2006/comparisons.md'), false);
});

test('image embeds are not treated as note links', () => {
  const body = '![[Pasted image 123.png]] and [[Beta]]';
  const links = extractWikiLinks(body);
  assert.equal(links.length, 1);
  assert.equal(links[0].target, 'Beta');
});

test('findWikiLinkAt locates a link at a cursor position', () => {
  const line = 'alpha [[Target|Alias]] omega';
  assert.equal(findWikiLinkAt(line, 10).target, 'Target');
  assert.equal(findWikiLinkAt(line, 1), null);
});

test('fuzzyScore and rankNotes favour title matches', () => {
  assert.ok(fuzzyScore('comp', 'comparisons') > 0);
  assert.ok(fuzzyScore('cmp', 'comparisons') > 0);
  assert.equal(fuzzyScore('zzz', 'comparisons'), 0);
  assert.equal(fuzzyScore('', 'anything'), 1);
  const ranked = rankNotes(notes.filter((note) => !note.trashed), 'final', (id) => ({name: id}));
  assert.equal(ranked[0].title, 'final-review');
  const ranked2 = rankNotes(notes.filter((note) => !note.trashed), 'comp2002', (id) => ({name: id}));
  assert.equal(ranked2[0].title, 'comp2002-index');
});
