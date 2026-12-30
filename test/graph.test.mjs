import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildGraph, seedPositions, stepForces} from '../src/shared/graph.js';

const notes = [
  {id: 'a.md', title: 'alpha', notebook: '.', trashed: false, body: 'Link [[beta]] and ![[pic.png]] and [[alpha]]'},
  {id: 'b.md', title: 'beta', notebook: '.', trashed: false, body: 'Back to [[alpha]] and [[missing]]'},
  {id: 'c.md', title: 'gamma', notebook: '.', trashed: false, body: 'No links'},
  {id: 'd.md', title: 'trashed', notebook: '.', trashed: true, body: '[[alpha]]'},
];

test('buildGraph resolves links, dedupes and ignores embeds/self/trashed', () => {
  const graph = buildGraph(notes);
  assert.equal(graph.nodes.length, 3);
  assert.equal(graph.edges.length, 1);
  assert.deepEqual(graph.edges[0], {source: 'a.md', target: 'b.md'});
  assert.equal(graph.nodes.find((node) => node.id === 'a.md').degree, 1);
  assert.equal(graph.nodes.find((node) => node.id === 'c.md').degree, 0);
});

test('seedPositions and stepForces produce finite bounded coordinates', () => {
  const graph = buildGraph(notes);
  const width = 800;
  const height = 600;
  const positions = seedPositions(graph.nodes, width, height);
  assert.equal(positions.size, 3);
  for (let i = 0; i < 20; i++) stepForces(graph.nodes, graph.edges, positions, width, height, 1);
  for (const position of positions.values()) {
    assert.ok(Number.isFinite(position.x) && Number.isFinite(position.y));
    assert.ok(position.x >= 28 && position.x <= width - 28);
    assert.ok(position.y >= 28 && position.y <= height - 52);
  }
});
