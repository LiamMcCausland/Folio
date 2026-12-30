/**
 * Small modal for creating/renaming a notebook or editing a note's tags.
 * The parent controls the mode and form values so the modal stays stateless.
 */
import React from 'react';
import {X} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';

const MODAL_TITLES = {
  tags: 'Edit tags',
  rename: 'Rename notebook',
  'rename-note': 'Rename note',
  'rename-folder': 'Rename folder',
  notebook: 'Create a notebook',
};

/**
 * @param {{
 *   mode: 'tags'|'rename'|'notebook',
 *   value: string,
 *   parentNotebook: string,
 *   notebooks: any[],
 *   onChangeValue: (value: string) => void,
 *   onChangeParent: (value: string) => void,
 *   onSubmit: (event: React.FormEvent) => void,
 *   onClose: () => void,
 *   onClearTags: () => void
 * }} props
 */
export default function EditModal({
  mode,
  value,
  parentNotebook,
  notebooks,
  onChangeValue,
  onChangeParent,
  onSubmit,
  onClose,
  onClearTags,
}) {
  const isTags = mode === 'tags';
  const nameLabel =
    mode === 'rename-note' ? 'Note name' : mode === 'rename-folder' ? 'Folder name' : 'Notebook name';
  const namePlaceholder =
    mode === 'rename-note' ? 'A clear title' : mode === 'rename-folder' ? 'Folder name' : 'A home for your thoughts';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal" onSubmit={onSubmit} onClick={(event) => event.stopPropagation()}>
        <header>
          <h2>{MODAL_TITLES[mode]}</h2>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </header>

        <label>
          {isTags ? 'Tags, separated by commas' : nameLabel}
          <input
            autoFocus
            value={value}
            onChange={(event) => onChangeValue(event.target.value)}
            placeholder={isTags ? 'ideas, personal, inspiration' : namePlaceholder}
          />
        </label>

        {mode === 'notebook' && (
          <label>
            Parent notebook
            <select value={parentNotebook} onChange={(event) => onChangeParent(event.target.value)}>
              <option value="">None — top level</option>
              {notebooks.map((notebook) => (
                <option key={notebook.id} value={notebook.id}>
                  {notebook.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <footer>
          {isTags && (
            <button type="button" onClick={onClearTags}>
              Clear tags
            </button>
          )}
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" type="submit">
            Save
          </button>
        </footer>
      </form>
    </div>
  );
}
