/**
 * Pure tab/pane layout operations for the editor workspace.
 * Shape: {panes: [{id, tabs: string[], activeId: string|null}], activePaneId, splitDirection}
 */
export const PANE_MAIN = 'pane-main';

export function createLayout(noteId = null) {
  return {
    panes: [{id: PANE_MAIN, tabs: noteId ? [noteId] : [], activeId: noteId || null}],
    activePaneId: PANE_MAIN,
    splitDirection: null,
  };
}

export function activeNoteId(layout) {
  const pane = layout.panes.find((item) => item.id === layout.activePaneId) || layout.panes[0];
  return pane?.activeId || null;
}

export function setActiveNote(layout, noteId) {
  const pane = layout.panes.find((item) => item.id === layout.activePaneId) || layout.panes[0];
  if (!pane) return layout;
  if (!noteId) {
    if (pane.activeId === null) return layout;
    return {...layout, panes: layout.panes.map((item) => (item.id === pane.id ? {...item, activeId: null} : item))};
  }
  if (pane.activeId === noteId && pane.tabs.includes(noteId)) return layout;
  return {
    ...layout,
    panes: layout.panes.map((item) =>
      item.id === pane.id
        ? {...item, activeId: noteId, tabs: item.tabs.includes(noteId) ? item.tabs : [...item.tabs, noteId]}
        : item,
    ),
  };
}

export function activatePane(layout, paneId) {
  if (!layout.panes.some((pane) => pane.id === paneId) || layout.activePaneId === paneId) return layout;
  return {...layout, activePaneId: paneId};
}

export function activateTab(layout, paneId, noteId) {
  const pane = layout.panes.find((item) => item.id === paneId);
  if (!pane || !pane.tabs.includes(noteId)) return layout;
  if (layout.activePaneId === paneId && pane.activeId === noteId) return layout;
  return {
    ...layout,
    activePaneId: paneId,
    panes: layout.panes.map((item) => (item.id === paneId ? {...item, activeId: noteId} : item)),
  };
}

export function closeTab(layout, paneId, noteId) {
  const pane = layout.panes.find((item) => item.id === paneId);
  if (!pane || !pane.tabs.includes(noteId)) return layout;
  const index = pane.tabs.indexOf(noteId);
  const tabs = pane.tabs.filter((id) => id !== noteId);
  let activeId = pane.activeId;
  if (activeId === noteId) activeId = tabs[Math.min(index, tabs.length - 1)] || null;
  let panes = layout.panes.map((item) => (item.id === paneId ? {...item, tabs, activeId} : item));
  let activePaneId = layout.activePaneId;
  let splitDirection = layout.splitDirection;
  if (!tabs.length && panes.length > 1) {
    panes = panes.filter((item) => item.id !== paneId);
    activePaneId = panes.some((item) => item.id === layout.activePaneId)
      ? layout.activePaneId
      : panes[0].id;
    if (panes.length === 1) splitDirection = null;
  }
  return {...layout, panes, activePaneId, splitDirection};
}

export function splitPane(layout, direction) {
  if (layout.panes.length >= 2) {
    if (layout.splitDirection === direction) return layout;
    return {...layout, splitDirection: direction};
  }
  const source = layout.panes.find((item) => item.id === layout.activePaneId) || layout.panes[0];
  let index = 2;
  let id = 'pane-2';
  while (layout.panes.some((pane) => pane.id === id)) {
    index += 1;
    id = 'pane-' + index;
  }
  const newPane = {id, tabs: source.activeId ? [source.activeId] : [], activeId: source.activeId};
  return {...layout, panes: [...layout.panes, newPane], activePaneId: id, splitDirection: direction};
}

export function closePane(layout, paneId) {
  if (layout.panes.length <= 1) return layout;
  const panes = layout.panes.filter((pane) => pane.id !== paneId);
  const activePaneId = layout.activePaneId === paneId ? panes[0].id : layout.activePaneId;
  return {
    ...layout,
    panes,
    activePaneId,
    splitDirection: panes.length > 1 ? layout.splitDirection : null,
  };
}

export function moveTab(layout, fromPaneId, noteId, toPaneId, beforeNoteId = null) {
  const from = layout.panes.find((pane) => pane.id === fromPaneId);
  const to = layout.panes.find((pane) => pane.id === toPaneId);
  if (!from || !to || !from.tabs.includes(noteId)) return layout;
  if (fromPaneId === toPaneId && noteId === beforeNoteId) return layout;
  const fromTabs = from.tabs.filter((id) => id !== noteId);
  const targetTabs = (fromPaneId === toPaneId ? fromTabs : to.tabs).filter((id) => id !== noteId);
  const insertAt = beforeNoteId
    ? targetTabs.indexOf(beforeNoteId) >= 0
      ? targetTabs.indexOf(beforeNoteId)
      : targetTabs.length
    : targetTabs.length;
  targetTabs.splice(insertAt, 0, noteId);
  let fromActive = from.activeId;
  if (fromPaneId === toPaneId) fromActive = noteId;
  else if (from.activeId === noteId) {
    fromActive = fromTabs[Math.min(from.tabs.indexOf(noteId), fromTabs.length - 1)] || null;
  }
  let panes = layout.panes.map((pane) => {
    if (fromPaneId === toPaneId && pane.id === fromPaneId) {
      return {...pane, tabs: targetTabs, activeId: fromActive};
    }
    if (pane.id === fromPaneId) return {...pane, tabs: fromTabs, activeId: fromActive};
    if (pane.id === toPaneId) return {...pane, tabs: targetTabs, activeId: noteId};
    return pane;
  });
  let splitDirection = layout.splitDirection;
  if (fromPaneId !== toPaneId && !fromTabs.length) {
    panes = panes.filter((pane) => pane.id !== fromPaneId);
    if (panes.length === 1) splitDirection = null;
  }
  return {...layout, panes, activePaneId: toPaneId, splitDirection};
}

export function pruneLayout(layout, validIds) {
  const valid = validIds instanceof Set ? validIds : new Set(validIds);
  let changed = false;
  const panes = layout.panes
    .map((pane) => {
      const tabs = pane.tabs.filter((id) => valid.has(id));
      let activeId = pane.activeId;
      if (activeId && !valid.has(activeId)) activeId = tabs[tabs.length - 1] || null;
      if (tabs.length !== pane.tabs.length || activeId !== pane.activeId) changed = true;
      return {...pane, tabs, activeId};
    })
    .filter((pane, index) => pane.tabs.length > 0 || layout.panes.length === 1 || index === 0);
  if (panes.length !== layout.panes.length) changed = true;
  if (!changed) return layout;
  let activePaneId = panes.some((pane) => pane.id === layout.activePaneId)
    ? layout.activePaneId
    : panes[0]?.id || PANE_MAIN;
  const splitDirection = panes.length > 1 ? layout.splitDirection : null;
  if (!panes.length) return createLayout();
  return {...layout, panes, activePaneId, splitDirection};
}
