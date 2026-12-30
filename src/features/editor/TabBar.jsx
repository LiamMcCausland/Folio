/**
 * Per-pane tab strip: open notes as tabs, close/middle-click, new note tab,
 * drag tabs to reorder or move between panes, and split/close pane controls.
 */
import React from 'react';
import {Columns2, FileText, Plus, Rows2, X} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';

export default function TabBar({
  pane,
  notesById,
  canSplit,
  canClosePane,
  onActivateTab,
  onCloseTab,
  onNewTab,
  onSplit,
  onClosePane,
  onMoveTab,
}) {
  function handleDragStart(event, tabId) {
    event.dataTransfer.setData('application/x-folio-tab', JSON.stringify({paneId: pane.id, noteId: tabId}));
    event.dataTransfer.effectAllowed = 'move';
  }

  function handleDragOver(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }

  function handleDrop(event, beforeTabId) {
    event.preventDefault();
    try {
      const payload = JSON.parse(event.dataTransfer.getData('application/x-folio-tab'));
      if (payload?.paneId && payload?.noteId) {
        onMoveTab?.(payload.paneId, payload.noteId, pane.id, beforeTabId);
      }
    } catch {
      // Ignore unrelated drag data.
    }
  }

  return (
    <div className="tab-bar" role="tablist" aria-label="Open notes">
      <div
        className="tab-list"
        onDragOver={handleDragOver}
        onDrop={(event) => handleDrop(event, null)}
      >
        {pane.tabs.map((tabId) => {
          const tabNote = notesById.get(tabId);
          const isActive = pane.activeId === tabId;
          return (
            <div
              key={tabId}
              role="tab"
              aria-selected={isActive}
              tabIndex={0}
              className={isActive ? 'tab active' : 'tab'}
              title={tabNote?.title || 'Untitled note'}
              draggable
              onDragStart={(event) => handleDragStart(event, tabId)}
              onDragOver={handleDragOver}
              onDrop={(event) => {
                event.stopPropagation();
                handleDrop(event, tabId);
              }}
              onClick={() => onActivateTab(pane.id, tabId)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onActivateTab(pane.id, tabId);
                }
              }}
              onAuxClick={(event) => {
                if (event.button === 1) {
                  event.preventDefault();
                  onCloseTab(pane.id, tabId);
                }
              }}
            >
              <FileText size={12} />
              <span className="tab-title">{tabNote?.title || 'Untitled note'}</span>
              <button
                type="button"
                className="tab-close"
                aria-label={'Close tab ' + (tabNote?.title || 'Untitled note')}
                onClick={(event) => {
                  event.stopPropagation();
                  onCloseTab(pane.id, tabId);
                }}
              >
                <X size={11} />
              </button>
            </div>
          );
        })}
      </div>
      <div className="tab-actions">
        <IconButton icon={Plus} label="New note tab" onClick={onNewTab} />
        {canSplit && (
          <>
            <IconButton icon={Columns2} label="Split right" onClick={() => onSplit('columns')} />
            <IconButton icon={Rows2} label="Split down" onClick={() => onSplit('rows')} />
          </>
        )}
        {canClosePane && <IconButton icon={X} label="Close pane" onClick={() => onClosePane(pane.id)} />}
      </div>
    </div>
  );
}
