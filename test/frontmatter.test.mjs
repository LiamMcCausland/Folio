import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseFrontmatter, updateFrontmatter, serializeFrontmatter, parsePropertyInput} from '../src/shared/frontmatter.js';

const body = '---\ntitle: Test note\ntags: [alpha, beta]\nstatus: Active\ndraft: false\ncount: 3\n---\n\n# Heading\n\nBody text.';

test('parseFrontmatter reads scalars, booleans, numbers and arrays', () => {
  const parsed = parseFrontmatter(body);
  assert.equal(parsed.hasFrontmatter, true);
  assert.deepEqual(parsed.properties, {title: 'Test note', tags: ['alpha', 'beta'], status: 'Active', draft: false, count: 3});
  assert.equal(parsed.content.trim(), '# Heading\n\nBody text.');
});

test('parseFrontmatter supports dash lists and quoted values', () => {
  const parsed = parseFrontmatter('---\ntags:\n  - one\n  - two\nnote: "hello: world"\n---\nText');
  assert.deepEqual(parsed.properties, {tags: ['one', 'two'], note: 'hello: world'});
});

test('updateFrontmatter adds, replaces and removes blocks preserving content', () => {
  const added = updateFrontmatter('# Heading', {status: 'Active', tags: ['one', 'two']});
  assert.equal(added, '---\nstatus: Active\ntags: [one, two]\n---\n\n# Heading');
  const updated = updateFrontmatter(body, {title: 'Renamed', draft: true});
  assert.ok(updated.startsWith('---\ntitle: Renamed\ndraft: true\n---\n'));
  assert.ok(updated.endsWith('# Heading\n\nBody text.'));
  assert.equal(updateFrontmatter(body, {}), '# Heading\n\nBody text.');
});

test('serializeFrontmatter quotes awkward strings and round trips', () => {
  const properties = {title: 'a: b', flag: true, list: ['x', 'y'], url: 'https://example.com'};
  const block = serializeFrontmatter(properties);
  assert.deepEqual(parseFrontmatter(block + 'body').properties, properties);
});

test('parsePropertyInput infers basic types', () => {
  assert.equal(parsePropertyInput('true'), true);
  assert.equal(parsePropertyInput('42'), 42);
  assert.deepEqual(parsePropertyInput('[a, b]'), ['a', 'b']);
  assert.equal(parsePropertyInput('plain text'), 'plain text');
});
