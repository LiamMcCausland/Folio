import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  createLayout,
  activeNoteId,
  setActiveNote,
  activatePane,
  activateTab,
  closeTab,
  splitPane,
  closePane,
  moveTab,
  pruneLayout,
} from '../src/shared/layout.js';

test('tabs open, activate and close with neighbor activation', () => {
  let layout = createLayout('a');
  layout = setActiveNote(layout, 'b');
  assert.deepEqual(layout.panes[0].tabs, ['a', 'b']);
  assert.equal(activeNoteId(layout), 'b');
  layout = closeTab(layout, 'pane-main', 'b');
  assert.equal(activeNoteId(layout), 'a');
  assert.deepEqual(layout.panes[0].tabs, ['a']);
});

test('split creates second pane and closes cleanly', () => {
  let layout = createLayout('a');
  layout = splitPane(layout, 'columns');
  assert.equal(layout.panes.length, 2);
  assert.equal(layout.activePaneId, 'pane-2');
  assert.deepEqual(layout.panes[1].tabs, ['a']);
  layout = activatePane(layout, 'pane-main');
  assert.equal(layout.activePaneId, 'pane-main');
  layout = closePane(layout, 'pane-2');
  assert.equal(layout.panes.length, 1);
  assert.equal(layout.splitDirection, null);
});

test('moveTab reorders and moves tabs between panes', () => {
  let layout = createLayout('a');
  layout = setActiveNote(layout, 'b');
  layout = setActiveNote(layout, 'c');
  layout = moveTab(layout, 'pane-main', 'c', 'pane-main', 'a');
  assert.deepEqual(layout.panes[0].tabs, ['c', 'a', 'b']);
  layout = splitPane(layout, 'rows');
  layout = moveTab(layout, 'pane-main', 'b', 'pane-2', null);
  assert.deepEqual(layout.panes[0].tabs, ['c', 'a']);
  assert.deepEqual(layout.panes[1].tabs, ['c', 'b']);
  assert.equal(layout.activePaneId, 'pane-2');
});

test('pruneLayout removes missing notes and empty panes', () => {
  let layout = splitPane(createLayout('a'), 'columns');
  const pruned = pruneLayout(layout, ['a', 'b']);
  assert.equal(pruned.panes.length, 2);
  const missingPane = pruneLayout(splitPane(createLayout('a'), 'columns'), ['b']);
  assert.equal(missingPane.panes.length, 1);
  const empty = pruneLayout(createLayout('gone'), ['a']);
  assert.equal(activeNoteId(empty), null);
});
