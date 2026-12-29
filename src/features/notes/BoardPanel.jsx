/**
 * Full-width status board (kanban) over the active note library.
 * Cards can be dragged between status columns; the tag filter narrows the board.
 */
import React, {useState} from 'react';
import {Folder, PanelLeft, Pin, Tag} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';
import {STATUSES, STATUS_COLORS} from '../../shared/ui.js';
import {STATUS_ICONS} from '../../shared/icons.js';

export default function BoardPanel({
  notes,
  tagColor,
  notebookById,
  notebookColorFor,
  onOpenNote,
  onChangeStatus,
  onToggleSidebar,
}) {
  const [tagFilter, setTagFilter] = useState('');
  const [dragOver, setDragOver] = useState('');
  const allTags = [...new Set((notes || []).flatMap((note) => note.tags || []))].sort();
  const filtered = (notes || []).filter((note) => !tagFilter || (note.tags || []).includes(tagFilter));

  return (
    <main className="board-panel">
      <header className="board-header">
        <IconButton icon={PanelLeft} label="Toggle sidebar" onClick={onToggleSidebar} />
        <div>
          <h2>Board</h2>
          <p>{filtered.length} {filtered.length === 1 ? 'note' : 'notes'} · drag cards between columns</p>
        </div>
        <label className="board-filter">
          <Tag size={13} />
          <select
            aria-label="Filter board by tag"
            value={tagFilter}
            onChange={(event) => setTagFilter(event.target.value)}
          >
            <option value="">All tags</option>
            {allTags.map((tag) => (
              <option key={tag} value={tag}>{tag}</option>
            ))}
          </select>
        </label>
      </header>

      <div className="board-columns">
        {STATUSES.map((status, index) => {
          const StatusIcon = STATUS_ICONS[index];
          const color = STATUS_COLORS[index];
          const columnNotes = filtered
            .filter((note) => note.status === status)
            .sort((left, right) => right.updated - left.updated);
          return (
            <section
              key={status}
              className={dragOver === status ? 'board-column drag-over' : 'board-column'}
              aria-label={status + ' column'}
              onDragOver={(event) => {
                event.preventDefault();
                if (dragOver !== status) setDragOver(status);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setDragOver('');
              }}
              onDrop={(event) => {
                event.preventDefault();
                setDragOver('');
                const noteId = event.dataTransfer.getData('text/plain');
                if (noteId) onChangeStatus(noteId, status);
              }}
            >
              <header className="board-column-header">
                <StatusIcon size={15} style={{color}} />
                <strong>{status}</strong>
                <small>{columnNotes.length}</small>
              </header>
              <div className="board-column-cards">
                {columnNotes.map((note) => (
                  <article
                    key={note.id}
                    className="board-card"
                    role="button"
                    tabIndex={0}
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', note.id);
                      event.dataTransfer.effectAllowed = 'move';
                    }}
                    onClick={() => onOpenNote(note)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onOpenNote(note);
                      }
                    }}
                  >
                    <div className="board-card-top">
                      <strong>{note.title || 'Untitled note'}</strong>
                      {note.pinned && <Pin size={11} />}
                    </div>
                    <div className="board-card-meta">
                      <Folder size={11} style={{color: notebookColorFor?.(notebookById?.(note.notebook))}} />
                      {notebookById?.(note.notebook)?.name || 'Workspace'}
                    </div>
                    {note.tags?.length > 0 && (
                      <div className="board-card-tags">
                        {note.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="colored-tag" style={{'--item-color': tagColor?.(tag)}}>
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
                {!columnNotes.length && <p className="board-column-empty">No notes</p>}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
