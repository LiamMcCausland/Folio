import {test} from 'node:test';
import assert from 'node:assert/strict';
import {diffLines} from '../src/shared/diff.js';

test('diffLines marks added, removed and unchanged lines', () => {
  const ops = diffLines('a\nb\nc', 'a\nB\nc\nd');
  assert.deepEqual(ops, [
    {type: 'same', text: 'a'},
    {type: 'remove', text: 'b'},
    {type: 'add', text: 'B'},
    {type: 'same', text: 'c'},
    {type: 'add', text: 'd'},
  ]);
});

test('diffLines handles identical and empty inputs', () => {
  assert.deepEqual(diffLines('x', 'x'), [{type: 'same', text: 'x'}]);
  assert.deepEqual(diffLines('', 'new'), [{type: 'remove', text: ''}, {type: 'add', text: 'new'}]);
});
