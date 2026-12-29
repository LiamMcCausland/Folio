/**
 * One note in the middle list. Purely presentational: selection and filtering
 * live in the parent so the list stays a simple map over visible notes.
 */
import React from 'react';
import {Folder, Pin} from 'lucide-react';
import {splitFrontmatter} from '../../shared/frontmatter.js';

/** Strip Markdown punctuation and show a short preview of the body. */
function previewText(body) {
  const content = splitFrontmatter(body).content;
  const plainText = content.replace(/[#*\u0000>_]/g, '').replace(/\s+/g, ' ').trim();
  return plainText.slice(0, 120) || 'A blank page. A new possibility.';
}

/**
 * @param {{
 *   note: any,
 *   notebookName: string|undefined,
 *   notebookColor: string,
 *   tagColor: (tag: string) => string,
 *   isCurrent: boolean,
 *   onSelect: () => void
 * }} props
 */
export default function NoteCard({note, notebookName, notebookColor, tagColor, isCurrent, onSelect}) {
  const updatedLabel = new Date(note.updated).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });

  return (
    <button
      type="button"
      className={isCurrent ? 'note-card current' : 'note-card'}
      onClick={onSelect}
    >
      <div className="card-notebook">
        <Folder size={12} style={{color: notebookColor}} />
        {notebookName}
      </div>

      <div className="note-card-title">
        <strong>{note.title || 'Untitled note'}</strong>
        {note.pinned && <Pin size={12} />}
      </div>

      <p>{previewText(note.body)}</p>

      <div className="note-card-bottom">
        <time>{updatedLabel}</time>
        {note.tags.slice(0, 2).map((tag) => (
          <span className="tag-small colored-tag" style={{'--item-color': tagColor(tag)}} key={tag}>
            {tag}
          </span>
        ))}
      </div>
    </button>
  );
}
