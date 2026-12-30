/**
 * Interactive force-directed graph of notes and wiki links.
 * Click a node to open the note; drag nodes, pan the canvas, zoom with wheel
 * or the toolbar controls.
 */
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Minus, Network, PanelLeft, Plus, RotateCcw, Search} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';
import {buildGraph, seedPositions, stepForces} from '../../shared/graph.js';

export default function GraphPanel({
  notes,
  selectedId,
  notebookById,
  notebookColorFor,
  onOpenNote,
  onToggleSidebar,
}) {
  const wrapRef = useRef(null);
  const svgRef = useRef(null);
  const positionsRef = useRef(null);
  const dragRef = useRef(null);
  const [size, setSize] = useState({width: 1000, height: 680});
  const [showIsolated, setShowIsolated] = useState(true);
  const [query, setQuery] = useState('');
  const [hoverId, setHoverId] = useState(null);
  const [view, setView] = useState({x: 0, y: 0, k: 1});
  const [frame, setFrame] = useState(0);

  const graph = useMemo(() => buildGraph(notes), [notes]);
  const visibleNodes = useMemo(
    () => graph.nodes.filter((node) => showIsolated || node.degree > 0),
    [graph, showIsolated],
  );
  const visibleIds = useMemo(() => new Set(visibleNodes.map((node) => node.id)), [visibleNodes]);
  const visibleEdges = useMemo(
    () => graph.edges.filter((edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target)),
    [graph, visibleIds],
  );

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const updateSize = () => {
      const rect = element.getBoundingClientRect();
      setSize({width: Math.max(320, Math.round(rect.width)), height: Math.max(280, Math.round(rect.height))});
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    positionsRef.current = seedPositions(visibleNodes, size.width, size.height);
    let cancelled = false;
    let animationFrame = 0;
    let alpha = 1;
    let ticks = 0;
    const tick = () => {
      if (cancelled || !positionsRef.current) return;
      for (let i = 0; i < 2; i += 1) {
        stepForces(visibleNodes, visibleEdges, positionsRef.current, size.width, size.height, alpha);
      }
      alpha *= 0.975;
      ticks += 1;
      setFrame((value) => value + 1);
      if (alpha > 0.02 && ticks < 260) animationFrame = requestAnimationFrame(tick);
    };
    animationFrame = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(animationFrame);
    };
  }, [visibleNodes, visibleEdges, size.width, size.height]);

  useEffect(() => {
    const element = svgRef.current;
    if (!element) return;
    const onWheel = (event) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;
      const factor = event.deltaY < 0 ? 1.12 : 0.89;
      setView((current) => {
        const k = Math.min(3, Math.max(0.35, current.k * factor));
        const scale = k / current.k;
        return {
          k,
          x: mouseX - (mouseX - current.x) * scale,
          y: mouseY - (mouseY - current.y) * scale,
        };
      });
    };
    element.addEventListener('wheel', onWheel, {passive: false});
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const matchesQuery = (node) => !normalizedQuery || String(node.title || '').toLowerCase().includes(normalizedQuery);

  const neighborIds = useMemo(() => {
    const set = new Set();
    if (!hoverId) return set;
    for (const edge of visibleEdges) {
      if (edge.source === hoverId) set.add(edge.target);
      if (edge.target === hoverId) set.add(edge.source);
    }
    return set;
  }, [hoverId, visibleEdges]);

  const positions = positionsRef.current;

  function handlePointerDown(event) {
    if (event.button !== 0) return;
    const nodeElement = event.target.closest?.('[data-node-id]');
    const nodeId = nodeElement?.getAttribute('data-node-id');
    dragRef.current = nodeId
      ? {type: 'node', id: nodeId, startX: event.clientX, startY: event.clientY, moved: false}
      : {type: 'pan', startX: event.clientX, startY: event.clientY, originX: view.x, originY: view.y, moved: false};
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable.
    }
  }

  function handlePointerMove(event) {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 3) drag.moved = true;
    if (drag.type === 'pan') {
      setView((current) => ({...current, x: drag.originX + dx, y: drag.originY + dy}));
      return;
    }
    const svg = svgRef.current;
    const position = positionsRef.current?.get(drag.id);
    if (!svg || !position) return;
    const rect = svg.getBoundingClientRect();
    position.x = (event.clientX - rect.left - view.x) / view.k;
    position.y = (event.clientY - rect.top - view.y) / view.k;
    position.vx = 0;
    position.vy = 0;
    setFrame((value) => value + 1);
  }

  function handlePointerUp(event) {
    const drag = dragRef.current;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore release failures.
    }
    if (!drag || drag.type !== 'node') return;
    if (!drag.moved) {
      const targetNote = notes.find((note) => note.id === drag.id);
      if (targetNote) onOpenNote(targetNote);
      return;
    }
    if (positionsRef.current) {
      for (let i = 0; i < 25; i += 1) {
        stepForces(visibleNodes, visibleEdges, positionsRef.current, size.width, size.height, 0.5);
      }
      setFrame((value) => value + 1);
    }
  }

  function zoomBy(factor) {
    setView((current) => ({...current, k: Math.min(3, Math.max(0.35, current.k * factor))}));
  }

  const totalDegree = visibleNodes.reduce((sum, node) => sum + node.degree, 0);

  return (
    <main className="board-panel graph-panel">
      <header className="graph-header">
        <IconButton icon={PanelLeft} label="Toggle sidebar" onClick={onToggleSidebar} />
        <div>
          <h2><Network size={16} /> Graph</h2>
          <p>
            {visibleNodes.length} {visibleNodes.length === 1 ? 'note' : 'notes'} · {visibleEdges.length}{' '}
            {visibleEdges.length === 1 ? 'link' : 'links'} · {totalDegree} connections
          </p>
        </div>
        <label className="graph-search">
          <Search size={13} />
          <input
            aria-label="Search graph"
            placeholder="Highlight notes…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="graph-isolated">
          <input
            type="checkbox"
            checked={showIsolated}
            onChange={(event) => setShowIsolated(event.target.checked)}
          />
          Show isolated
        </label>
        <div className="graph-zoom">
          <IconButton icon={Minus} label="Zoom out" onClick={() => zoomBy(0.85)} />
          <IconButton icon={Plus} label="Zoom in" onClick={() => zoomBy(1.18)} />
          <IconButton icon={RotateCcw} label="Reset graph view" onClick={() => setView({x: 0, y: 0, k: 1})} />
        </div>
      </header>

      <div className="graph-canvas" ref={wrapRef}>
        {positions && (
          <svg
            ref={svgRef}
            width={size.width}
            height={size.height}
            viewBox={'0 0 ' + size.width + ' ' + size.height}
            role="img"
            aria-label="Note link graph"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <g transform={'translate(' + view.x + ' ' + view.y + ') scale(' + view.k + ')'}>
              {visibleEdges.map((edge, index) => {
                const source = positions.get(edge.source);
                const target = positions.get(edge.target);
                if (!source || !target) return null;
                const active = hoverId && (edge.source === hoverId || edge.target === hoverId);
                const dim =
                  (hoverId && !active) ||
                  (normalizedQuery &&
                    !matchesQuery(graph.nodes.find((node) => node.id === edge.source) || {}) &&
                    !matchesQuery(graph.nodes.find((node) => node.id === edge.target) || {}));
                return (
                  <line
                    key={edge.source + '->' + edge.target + '-' + index}
                    x1={source.x}
                    y1={source.y}
                    x2={target.x}
                    y2={target.y}
                    className={'graph-edge' + (active ? ' active' : '') + (dim ? ' dim' : '')}
                  />
                );
              })}
              {visibleNodes.map((node) => {
                const position = positions.get(node.id);
                if (!position) return null;
                const notebook = notebookById?.(node.notebook);
                const color = notebookColorFor?.(notebook) || '#a497ee';
                const radius = 4.5 + Math.min(8, Math.sqrt(node.degree) * 2.4);
                const isSelected = node.id === selectedId;
                const isHover = node.id === hoverId;
                const isNeighbor = neighborIds.has(node.id);
                const matches = matchesQuery(node);
                const dim =
                  (hoverId && !isHover && !isNeighbor) ||
                  (normalizedQuery && !matches);
                const showLabel =
                  visibleNodes.length <= 160 ||
                  node.degree > 0 ||
                  isHover ||
                  isSelected ||
                  Boolean(normalizedQuery && matches);
                const className =
                  'graph-node' +
                  (isSelected ? ' selected' : '') +
                  (isHover ? ' hovered' : '') +
                  (dim ? ' dim' : '');
                return (
                  <g
                    key={node.id}
                    data-node-id={node.id}
                    className={className}
                    transform={'translate(' + position.x + ' ' + position.y + ')'}
                    onMouseEnter={() => setHoverId(node.id)}
                    onMouseLeave={() => setHoverId((current) => (current === node.id ? null : current))}
                  >
                    <title>{node.title}</title>
                    <circle r={radius} fill={color} />
                    {showLabel && (
                      <text y={radius + 12} textAnchor="middle">
                        {node.title.length > 28 ? node.title.slice(0, 27) + '…' : node.title}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        )}
        {!visibleNodes.length && <div className="graph-empty">No notes to show.</div>}
      </div>
    </main>
  );
}
