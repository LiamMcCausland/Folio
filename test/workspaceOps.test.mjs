import {test, after, before} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

const dataDir = await mkdtemp(path.join(tmpdir(), 'folio-ops-'));
const workspaceDir = await mkdtemp(path.join(tmpdir(), 'folio-ops-ws-'));
process.env.DATA_DIR = dataDir;
const {server} = await import('../server.mjs');
let url;

before(async () => {
  await mkdir(path.join(workspaceDir, 'Folder A'), {recursive: true});
  await writeFile(path.join(workspaceDir, 'Folder A', 'One.md'), '# One');
  await writeFile(path.join(workspaceDir, 'Two.md'), '# Two');
  await writeFile(path.join(workspaceDir, 'Keep.md'), '# Keep');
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

const post = (endpoint, body) =>
  fetch(url + endpoint, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
  });

test('rename note renames file on disk and updates library', async () => {
  const res = await post('/api/workspace/rename', {path: 'Two.md', name: 'Renamed'});
  assert.equal(res.status, 200);
  const payload = await res.json();
  assert.equal(payload.path, 'Renamed.md');
  assert.ok((await readdir(workspaceDir)).includes('Renamed.md'));
  assert.ok(!(await readdir(workspaceDir)).includes('Two.md'));
  assert.ok(payload.library.notes.some((note) => note.id === 'Renamed.md' && note.title === 'Renamed'));
});

test('rename folder renames directory and child note ids', async () => {
  const res = await post('/api/workspace/rename', {path: 'Folder A', name: 'Folder B'});
  assert.equal(res.status, 200);
  const payload = await res.json();
  assert.equal(payload.path, 'Folder B');
  assert.ok((await readdir(workspaceDir)).includes('Folder B'));
  assert.ok(payload.library.notes.some((note) => note.id === 'Folder B/One.md'));
});

test('rename rejects path separators and existing targets', async () => {
  assert.equal((await post('/api/workspace/rename', {path: 'Keep.md', name: '../x'})).status, 400);
  assert.equal((await post('/api/workspace/rename', {path: 'Keep.md', name: 'Renamed'})).status, 409);
});

test('move note moves the file into another folder', async () => {
  await mkdir(path.join(workspaceDir, 'Target'), {recursive: true});
  await fetch(url + '/api/library');
  const res = await post('/api/workspace/move', {path: 'Keep.md', notebook: 'Target'});
  assert.equal(res.status, 200);
  const payload = await res.json();
  assert.equal(payload.path, 'Target/Keep.md');
  assert.ok((await readdir(workspaceDir)).includes('Target'));
  assert.ok((await readdir(path.join(workspaceDir, 'Target'))).includes('Keep.md'));
  assert.ok(payload.library.notes.some((note) => note.id === 'Target/Keep.md'));
});

test('delete removes a file and folder contents from disk', async () => {
  const deleteFile = await post('/api/workspace/delete', {path: 'Renamed.md'});
  assert.equal(deleteFile.status, 200);
  assert.ok(!(await readdir(workspaceDir)).includes('Renamed.md'));
  const deleteFolder = await post('/api/workspace/delete', {path: 'Folder B'});
  assert.equal(deleteFolder.status, 200);
  assert.ok(!(await readdir(workspaceDir)).includes('Folder B'));
  const payload = await deleteFolder.json();
  assert.ok(!payload.library.notes.some((note) => note.id.startsWith('Folder B/')));
});
