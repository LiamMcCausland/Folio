/**
 * Graph data and a tiny force-directed layout for the graph view.
 */
import {extractWikiLinks, resolveWikiTarget} from './wikiLinks.js';

/** Builds nodes + deduplicated undirected edges from wiki links. */
export function buildGraph(notes) {
  const active = (notes || []).filter((note) => !note.trashed);
  const byId = new Map(active.map((note) => [note.id, note]));
  const nodes = active.map((note) => ({
    id: note.id,
    title: note.title || 'Untitled note',
    notebook: note.notebook,
    degree: 0,
  }));
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const edgeMap = new Map();
  for (const source of active) {
    for (const occurrence of extractWikiLinks(source.body || '')) {
      const target = resolveWikiTarget(active, occurrence.target);
      if (!target || target.id === source.id) continue;
      const key = [source.id, target.id].sort().join('\u0000');
      if (!edgeMap.has(key)) edgeMap.set(key, {source: source.id, target: target.id});
    }
  }
  const edges = [...edgeMap.values()];
  for (const edge of edges) {
    const sourceNode = nodeById.get(edge.source);
    const targetNode = nodeById.get(edge.target);
    if (sourceNode) sourceNode.degree += 1;
    if (targetNode) targetNode.degree += 1;
  }
  return {nodes, edges, byId};
}

/** Deterministic phyllotaxis seed positions centred in the viewport. */
export function seedPositions(nodes, width, height) {
  const positions = new Map();
  const count = Math.max(nodes.length, 1);
  const radius = Math.min(width, height) * 0.42;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  nodes.forEach((node, index) => {
    const distance = Math.sqrt((index + 0.5) / count) * radius;
    const angle = index * goldenAngle;
    positions.set(node.id, {
      x: width / 2 + Math.cos(angle) * distance,
      y: height / 2 + Math.sin(angle) * distance,
      vx: 0,
      vy: 0,
    });
  });
  return positions;
}

/** One force-directed step: repulsion, link springs, gravity and damping. */
export function stepForces(nodes, edges, positions, width, height, alpha = 1) {
  const repulsion = 16000 * alpha;
  const spring = 0.012;
  const springLength = Math.min(220, Math.max(90, Math.min(width, height) / 5));
  const gravity = 0.0008;

  for (let i = 0; i < nodes.length; i++) {
    const a = positions.get(nodes[i].id);
    if (!a) continue;
    for (let j = i + 1; j < nodes.length; j++) {
      const b = positions.get(nodes[j].id);
      if (!b) continue;
      let dx = a.x - b.x;
      let dy = a.y - b.y;
      let distanceSq = dx * dx + dy * dy;
      if (distanceSq < 1) {
        dx = (i - j) * 0.5 || 0.5;
        dy = 0.5;
        distanceSq = dx * dx + dy * dy;
      }
      const distance = Math.sqrt(distanceSq);
      const force = repulsion / Math.max(distanceSq, 100);
      const fx = (dx / distance) * force;
      const fy = (dy / distance) * force;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }
  }

  for (const edge of edges) {
    const source = positions.get(edge.source);
    const target = positions.get(edge.target);
    if (!source || !target) continue;
    const dx = target.x - source.x;
    const dy = target.y - source.y;
    const distance = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
    const force = (distance - springLength) * spring;
    const fx = (dx / distance) * force;
    const fy = (dy / distance) * force;
    source.vx += fx;
    source.vy += fy;
    target.vx -= fx;
    target.vy -= fy;
  }

  const padding = 28;
  for (const node of nodes) {
    const position = positions.get(node.id);
    if (!position) continue;
    position.vx += (width / 2 - position.x) * gravity;
    position.vy += (height / 2 - position.y) * gravity;
    position.vx *= 0.72;
    position.vy *= 0.72;
    const speed = Math.hypot(position.vx, position.vy);
    const maxStep = 2.2;
    if (speed > maxStep) {
      position.vx *= maxStep / speed;
      position.vy *= maxStep / speed;
    }
    position.x = Math.max(padding, Math.min(width - padding, position.x + position.vx));
    position.y = Math.max(padding, Math.min(height - padding - 24, position.y + position.vy));
  }
  return positions;
}
