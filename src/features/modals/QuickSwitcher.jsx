/**
 * Command-palette style note jump box (Cmd/Ctrl+P).
 * Filters and ranks notes locally; all state stays inside the modal.
 */
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Search, FileText, Folder, X} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';
import {rankNotes} from '../../shared/quickSwitch.js';

export default function QuickSwitcher({notes, notebookById, notebookColorFor, onSelect, onClose}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const results = useMemo(
    () => rankNotes(notes.filter((note) => !note.trashed), query, notebookById).slice(0, 40),
    [notes, query, notebookById],
  );

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const chosen = results[activeIndex];
      if (chosen) onSelect(chosen);
    }
  }

  return (
    <div className="modal-overlay quick-switcher-overlay" onClick={onClose}>
      <div
        className="quick-switcher"
        role="dialog"
        aria-label="Quick switcher"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="quick-switcher-input">
          <Search size={15} />
          <input
            ref={inputRef}
            aria-label="Jump to note"
            placeholder="Jump to a note…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
          />
          <IconButton icon={X} label="Close quick switcher" onClick={onClose} />
        </div>
        <div className="quick-switcher-list" role="listbox" aria-label="Notes">
          {results.map((note, index) => {
            const notebook = notebookById(note.notebook);
            return (
              <button
                key={note.id}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                className={index === activeIndex ? 'quick-switcher-item active' : 'quick-switcher-item'}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => onSelect(note)}
              >
                <FileText size={14} />
                <span className="quick-switcher-title">{note.title || 'Untitled note'}</span>
                <small>
                  <Folder size={11} style={{color: notebookColorFor?.(notebook)}} />
                  {notebook?.name || 'Workspace'}
                </small>
              </button>
            );
          })}
          {!results.length && <p className="quick-switcher-empty">No matching notes.</p>}
        </div>
        <footer className="quick-switcher-footer">
          <span>↑↓ Navigate</span>
          <span>↵ Open</span>
          <span>Esc Close</span>
        </footer>
      </div>
    </div>
  );
}
