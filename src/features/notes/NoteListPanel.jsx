/**
 * Middle pane: the filtered note list, its search field and sort controls.
 *
 * The caller owns the query and selection. This component only renders the
 * current results and forwards user intent through callbacks.
 */
import React from 'react';
import {PanelLeft, Plus, Search, X, MoreHorizontal} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';
import PanelResizeHandle from '../../components/PanelResizeHandle.jsx';
import NoteCard from './NoteCard.jsx';

/**
 * @param {{
 *   title: string,
 *   notes: any[],
 *   selectedId: string|null,
 *   query: string,
 *   sort: string,
 *   canRenameNotebook: boolean,
 *   searchRef: React.RefObject<HTMLInputElement>,
 *   notebookById: (id: string) => any,
 *   notebookColorFor: (notebook: any) => string,
 *   tagColor: (tag: string) => string,
 *   onToggleSidebar: () => void,
 *   onNewNote: () => void,
 *   onQueryChange: (value: string) => void,
 *   onSortChange: (value: string) => void,
 *   onRenameNotebook: () => void,
 *   onSelectNote: (id: string) => void,
 *   width: number,
 *   minWidth: number,
 *   maxWidth: number,
 *   onResize: (width: number) => void
 * }} props
 */
export default function NoteListPanel({
  title,
  notes,
  selectedId,
  query,
  sort,
  canRenameNotebook,
  searchRef,
  notebookById,
  notebookColorFor,
  tagColor,
  onToggleSidebar,
  onNewNote,
  onQueryChange,
  onSortChange,
  onRenameNotebook,
  onSelectNote,
  width,
  minWidth,
  maxWidth,
  onResize,
}) {
  const noteCountLabel = notes.length === 1 ? '1 note' : notes.length + ' notes';

  return (
    <section className="note-list">
      <header className="list-heading">
        <IconButton icon={PanelLeft} label="Toggle sidebar" onClick={onToggleSidebar} />
        <h2>{title}</h2>
        <IconButton icon={Plus} label="New note (⌘/Ctrl N)" onClick={onNewNote} />
      </header>

      <div className="search-field">
        <Search size={15} />
        <input
          ref={searchRef}
          aria-label="Search notes"
          placeholder="Search notes…"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
        {query && <IconButton icon={X} label="Clear search" onClick={() => onQueryChange('')} />}
      </div>

      <div className="list-meta">
        <span>{noteCountLabel}</span>
        <select aria-label="Sort notes" value={sort} onChange={(event) => onSortChange(event.target.value)}>
          <option value="updated">Last updated</option>
          <option value="created">Date created</option>
          <option value="title">Title A–Z</option>
        </select>
        {canRenameNotebook && (
          <IconButton icon={MoreHorizontal} label="Rename notebook" onClick={onRenameNotebook} />
        )}
      </div>

      <div className="notes-scroll">
        {notes.map((note) => (
          <NoteCard
            key={note.id}
            note={note}
            notebookName={notebookById(note.notebook)?.name}
            notebookColor={notebookColorFor(notebookById(note.notebook))}
            tagColor={tagColor}
            isCurrent={selectedId === note.id}
            onSelect={() => onSelectNote(note.id)}
          />
        ))}

        {!notes.length && (
          <div className="empty-list">
            <Search size={26} />
            <h3>No notes here</h3>
            <p>{query ? 'Try another search.' : 'A little room for a new thought.'}</p>
            <button className="primary" onClick={onNewNote}>
              Create a note
            </button>
          </div>
        )}
      </div>

      <footer className="list-footer">
        <span className="local-dot" /> Local workspace <span>Private by design</span>
      </footer>

      <PanelResizeHandle label="Resize note list" width={width} minWidth={minWidth} maxWidth={maxWidth} onResize={onResize} />
    </section>
  );
}
