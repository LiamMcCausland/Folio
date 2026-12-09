/**
 * Settings modal: appearance, notebook/tag colours, backups and shortcuts.
 * Backup buttons delegate to hidden file inputs owned by App.
 */
import React from 'react';
import {
  BookOpen,
  Download,
  HardDrive,
  Keyboard,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';
import {THEMES} from '../../shared/ui.js';

/**
 * @param {{
 *   theme: string,
 *   notebooks: any[],
 *   tags: string[],
 *   tagColor: (tag: string) => string,
 *   notebookColor: (notebook: any) => string,
 *   onChangeTheme: (theme: string) => void,
 *   onChangeNotebookColor: (notebookId: string, color: string) => void,
 *   onChangeTagColor: (tag: string, color: string) => void,
 *   onImport: () => void,
 *   onExport: () => void,
 *   onRestore: () => void,
 *   onClose: () => void
 * }} props
 */
export default function SettingsModal({
  theme,
  notebooks,
  tags,
  tagColor,
  notebookColor,
  onChangeTheme,
  onChangeNotebookColor,
  onChangeTagColor,
  onImport,
  onExport,
  onRestore,
  onClose,
}) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <section className="modal settings" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2>Your workspace</h2>
          <IconButton icon={X} label="Close settings" onClick={onClose} />
        </header>

        <div className="settings-row">
          <div>
            <strong>Appearance</strong>
            <p>Set the mood for your next idea.</p>
          </div>
          <select aria-label="Color theme" value={theme} onChange={(event) => onChangeTheme(event.target.value)}>
            {THEMES.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <h3>Notebook colors</h3>
        <div className="color-settings">
          {notebooks.map((notebook) => (
            <label key={notebook.id}>
              <BookOpen size={15} style={{color: notebookColor(notebook)}} />
              <span>{notebook.name}</span>
              <input
                type="color"
                aria-label={'Color for notebook ' + notebook.name}
                value={notebookColor(notebook)}
                onChange={(event) => onChangeNotebookColor(notebook.id, event.target.value)}
              />
            </label>
          ))}
        </div>

        <h3>Tag colors</h3>
        <div className="color-settings">
          {tags.map((tag) => (
            <label key={tag}>
              <i className="tag-dot" style={{'--item-color': tagColor(tag)}} />
              <span>{tag}</span>
              <input
                type="color"
                aria-label={'Color for tag ' + tag}
                value={tagColor(tag)}
                onChange={(event) => onChangeTagColor(tag, event.target.value)}
              />
            </label>
          ))}
        </div>

        <h3>Files & backups</h3>
        <div className="settings-buttons">
          <button onClick={onImport}>
            <Upload size={16} />
            Import Markdown
          </button>
          <button onClick={onExport}>
            <Download size={16} />
            Export JSON backup
          </button>
          <button onClick={onRestore}>
            <RotateCcw size={16} />
            Restore JSON backup
          </button>
        </div>
        <p className="muted small">
          Restoring replaces your library. Export a backup first. Notes are stored unencrypted on this
          computer. Desktop data lives in your Application Support/Folio folder.
        </p>

        <h3>
          <Keyboard size={16} /> Keyboard shortcuts
        </h3>
        <div className="shortcuts">
          <span>New note<kbd>⌘ / Ctrl N</kbd></span>
          <span>Search notes<kbd>⌘ / Ctrl K</kbd></span>
          <span>Switch editor mode<kbd>⌘ / Ctrl E</kbd></span>
          <span>Save now<kbd>⌘ / Ctrl S</kbd></span>
        </div>

        <footer className="settings-footer">
          <HardDrive size={14} /> Local only. No account. No sync.
        </footer>
      </section>
    </div>
  );
}
