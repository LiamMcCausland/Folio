import {test, after, before} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

const dataDir = await mkdtemp(path.join(tmpdir(), 'folio-history-'));
const workspaceDir = await mkdtemp(path.join(tmpdir(), 'folio-history-ws-'));
process.env.DATA_DIR = dataDir;
const {server} = await import('../server.mjs');
let url;

const putNoteBody = async (noteId, body) => {
  const res = await fetch(url + '/api/library');
  const revision = res.headers.get('X-Revision');
  const lib = await res.json();
  lib.notes.find((note) => note.id === noteId).body = body;
  return fetch(url + '/api/library', {
    method: 'PUT',
    headers: {'Content-Type': 'application/json', 'If-Match': revision},
    body: JSON.stringify(lib),
  });
};

before(async () => {
  await mkdir(workspaceDir, {recursive: true});
  await writeFile(path.join(workspaceDir, 'note.md'), 'one');
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = 'http://127.0.0.1:' + server.address().port;
  const opened = await fetch(url + '/api/workspace/open', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({path: workspaceDir}),
  });
  assert.equal(opened.status, 200);
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(dataDir, {recursive: true, force: true});
  await rm(workspaceDir, {recursive: true, force: true});
});

test('history records baseline, edits, and restore', async () => {
  const baseline = await (await fetch(url + '/api/history?note=note.md')).json();
  assert.equal(baseline.versions.length, 1);
  assert.equal(baseline.versions[0].body, 'one');

  const saved = await putNoteBody('note.md', 'two');
  assert.equal(saved.status, 200);

  const history = await (await fetch(url + '/api/history?note=note.md')).json();
  assert.ok(history.versions.length >= 2);
  assert.equal(history.versions[0].body, 'two');
  const oldVersion = history.versions.find((version) => version.body === 'one');
  assert.ok(oldVersion);

  const restored = await fetch(url + '/api/history/restore', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({note: 'note.md', versionId: oldVersion.id}),
  });
  assert.equal(restored.status, 200);
  const restoredPayload = await restored.json();
  assert.equal(restoredPayload.library.notes.find((note) => note.id === 'note.md').body, 'one');
  assert.equal(await readFile(path.join(workspaceDir, 'note.md'), 'utf8'), 'one');
});

test('rename keeps version history attached to the note', async () => {
  const renamed = await fetch(url + '/api/workspace/rename', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({path: 'note.md', name: 'renamed'}),
  });
  assert.equal(renamed.status, 200);
  const history = await (await fetch(url + '/api/history?note=renamed.md')).json();
  assert.ok(history.versions.length >= 2);
  assert.ok(history.versions.some((version) => version.body === 'two'));
});
