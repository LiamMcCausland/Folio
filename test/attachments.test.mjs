import http from 'node:http';
import {test, after, before} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

const dataDir = await mkdtemp(path.join(tmpdir(), 'folio-attach-'));
const workspaceDir = await mkdtemp(path.join(tmpdir(), 'folio-attach-ws-'));
process.env.DATA_DIR = dataDir;
const {server} = await import('../server.mjs');
let url;

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z6QAAAABJRU5ErkJggg==', 'base64');

before(async () => {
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

test('pasted images create pictures directory and resolve by name', async () => {
  const res = await fetch(url + '/api/workspace/attachment?name=' + encodeURIComponent('Pasted image test.png'), {
    method: 'POST',
    headers: {'Content-Type': 'image/png'},
    body: PNG,
  });
  assert.equal(res.status, 200);
  const payload = await res.json();
  assert.equal(payload.name, 'Pasted image test.png');
  assert.equal(payload.path, 'pictures/Pasted image test.png');
  assert.equal(payload.markdown, '![[Pasted image test.png]]');
  const saved = await readFile(path.join(workspaceDir, 'pictures', 'Pasted image test.png'));
  assert.deepEqual(saved, PNG);

  const fileRes = await fetch(url + '/api/workspace/file?name=' + encodeURIComponent('Pasted image test.png'));
  assert.equal(fileRes.status, 200);
  assert.equal(fileRes.headers.get('content-type'), 'image/png');

  const duplicate = await fetch(url + '/api/workspace/attachment?name=' + encodeURIComponent('Pasted image test.png'), {
    method: 'POST',
    headers: {'Content-Type': 'image/png'},
    body: PNG,
  });
  const second = await duplicate.json();
  assert.equal(second.name, 'Pasted image test 2.png');
});

test('attachment upload rejects non-images and empty bodies', async () => {
  const badType = await fetch(url + '/api/workspace/attachment', {method: 'POST', headers: {'Content-Type': 'text/plain'}, body: 'x'});
  assert.equal(badType.status, 415);
  const empty = await fetch(url + '/api/workspace/attachment', {method: 'POST', headers: {'Content-Type': 'image/png'}, body: ''});
  assert.equal(empty.status, 400);
});
