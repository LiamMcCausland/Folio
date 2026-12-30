/**
 * Right-hand editor pane: note metadata, formatting toolbar, Markdown source,
 * preview and status footer.
 *
 * App owns note data and mutations; this component receives the active note and
 * a small set of callbacks. The formatting toolbar uses the editor's imperative
 * handle so selection handling stays inside CodeMirror.
 */
import React, {useState} from 'react';
import {
  BookOpen,
  Bold,
  ChevronDown,
  ChevronRight,
  Code2,
  Columns2,
  Copy,
  Download,
  Eye,
  FileText,
  Folder,
  History,
  Italic,
  Link,
  Link2,
  List,
  ListChecks,
  MoreHorizontal,
  PanelLeft,
  PenLine,
  PanelRight,
  Pin,
  Plus,
  Quote,
  RotateCcw,
  Tag,
  Trash2,
} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';
import CodeMirrorEditor from './CodeMirrorEditor.jsx';
import MarkdownPreview from './MarkdownPreview.jsx';
import PropertiesPanel from './PropertiesPanel.jsx';
import {parseFrontmatter, updateFrontmatter} from '../../shared/frontmatter.js';
import {STATUSES, STATUS_COLORS} from '../../shared/ui.js';
import {STATUS_ICONS} from '../../shared/icons.js';

/** Markdown snippets inserted by the formatting toolbar. */
const FORMAT_ACTIONS = [
  [Bold, 'Bold', '**', '**'],
  [Italic, 'Italic', '*', '*'],
  [Code2, 'Inline code', String.fromCharCode(96), String.fromCharCode(96)],
  [Link, 'Link', '[', '](https://)'],
  [List, 'Bullet list', '\n- ', ''],
  [ListChecks, 'Task list', '\n- [ ] ', ''],
  [Quote, 'Quote', '\n> ', ''],
];

/**
 * @param {{
 *   note: any,
 *   notebooks: any[],
 *   mode: 'edit'|'split'|'live'|'preview',
 *   theme: string,
 *   saveStatus: string,
 *   isMenuOpen: boolean,
 *   hasWorkspace: boolean,
 *   vimEnabled: boolean,
 *   tagColor: (tag: string) => string,
 *   editorRef: React.RefObject<any>,
 *   onToggleSidebar: () => void,
 *   onToggleNoteList: () => void,
 *   onPatch: (fields: any) => void,
 *   onSetMode: (mode: string) => void,
 *   onToggleMenu: () => void,
 *   onDuplicate: () => void,
 *   onNewFromTemplate: () => void,
 *   onExportMarkdown: () => void,
 *   onToggleTrash: () => void,
 *   onOpenTagEditor: () => void,
 *   formatSelection: (before: string, after: string) => void,
 *   onNewNote: () => void,
 *   backlinks?: Array<{sourceId: string, sourceTitle: string, snippet: string}>,
 *   resolveWikiTarget?: (target: string) => any,
 *   onOpenWikiLink?: (target: string) => void,
 *   onOpenBacklink?: (noteId: string) => void,
 *   onPasteImage?: (file: File) => Promise<string>,
 *   onTogglePreviewTask?: (lineIndex: number, completed: boolean) => void,
 *   onChangeNotebook?: (note: any, notebookId: string) => void,
 *   onOpenHistory?: () => void
 * }} props
 */
export default function EditorPane({
  note,
  notebooks,
  mode,
  theme,
  saveStatus,
  isMenuOpen,
  hasWorkspace,
  vimEnabled,
  tagColor,
  editorRef,
  onToggleSidebar,
  onToggleNoteList,
  onPatch,
  onSetMode,
  onToggleMenu,
  onDuplicate,
  onNewFromTemplate,
  onExportMarkdown,
  onToggleTrash,
  onOpenTagEditor,
  formatSelection,
  onNewNote,
  backlinks = [],
  resolveWikiTarget,
  onOpenWikiLink,
  onOpenBacklink,
  onPasteImage,
  onTogglePreviewTask,
  onChangeNotebook,
  onOpenHistory,
}) {
  const [showBacklinks, setShowBacklinks] = useState(true);
  if (!note) {
    return (
      <main className="editor-panel">
        <div className="empty-editor">
          <div className="empty-logo">
            <BookOpen size={36} />
          </div>
          <h1>A little space to think.</h1>
          <p>Select a note, or start with a fresh page.</p>
          <button className="primary" onClick={onNewNote}>
            <Plus size={16} />
            New note
          </button>
          <small>⌘ / Ctrl + N</small>
        </div>
      </main>
    );
  }

  const notebookName = notebooks.find((notebook) => notebook.id === note.notebook)?.name;
  const noteFrontmatter = parseFrontmatter(note.body);
  const StatusIcon = STATUS_ICONS[STATUSES.indexOf(note.status)];
  const wordCount = note.body.trim() ? note.body.trim().split(/\s+/).length : 0;

  return (
    <main className="editor-panel">
      {/* --- Header: panel toggles, breadcrumb, note actions --- */}
      <header className="editor-top">
        <span className="editor-toggles">
          <IconButton icon={PanelLeft} label="Toggle sidebar" onClick={onToggleSidebar} />
          <IconButton icon={PanelRight} label="Toggle note list" onClick={onToggleNoteList} />
          <span className="breadcrumb">
            <Folder size={14} />
            {notebookName}
            <ChevronRight size={12} />
            <span>Note</span>
          </span>
        </span>

        <div className="editor-actions">
          <IconButton icon={History} label="Version history" onClick={onOpenHistory} />
          <IconButton icon={Pin} active={note.pinned} label="Pin note" onClick={() => onPatch({pinned: !note.pinned})} />

          <div className="mode-switch">
            <IconButton icon={Code2} active={mode === 'edit'} label="Editor" onClick={() => onSetMode('edit')} />
            <IconButton icon={Columns2} active={mode === 'split'} label="Split view" onClick={() => onSetMode('split')} />
            <IconButton icon={PenLine} active={mode === 'live'} label="Live preview" onClick={() => onSetMode('live')} />
            <IconButton icon={Eye} active={mode === 'preview'} label="Preview" onClick={() => onSetMode('preview')} />
          </div>

          <IconButton icon={MoreHorizontal} label="Note actions" onClick={onToggleMenu} />

          {isMenuOpen && (
            <div className="dropdown">
              <button onClick={onDuplicate}>
                <Copy size={15} />
                Duplicate note
              </button>
              <button onClick={onNewFromTemplate}>
                <FileText size={15} />
                Open daily note
              </button>
              <button onClick={onExportMarkdown}>
                <Download size={15} />
                Export Markdown
              </button>
              <button onClick={onToggleTrash}>
                {note.trashed ? <RotateCcw size={15} /> : <Trash2 size={15} />}
                {note.trashed ? 'Restore note' : 'Move to trash'}
              </button>
            </div>
          )}
        </div>
      </header>

      {note.trashed && (
        <div className="trash-banner">
          <Trash2 size={14} />
          This note is in the trash.
          <button onClick={() => onPatch({trashed: false})}>Restore note</button>
        </div>
      )}

      {/* --- Title and note properties --- */}
      <div className="note-heading">
        <input
          className="title-input"
          aria-label="Note title"
          value={note.title}
          placeholder="Untitled note"
          onChange={(event) => onPatch({title: event.target.value})}
        />

        <div className="note-properties">
          <Folder size={13} />
          <select
            aria-label="Notebook"
            value={note.notebook}
            onChange={(event) =>
              onChangeNotebook
                ? onChangeNotebook(note, event.target.value)
                : onPatch({notebook: event.target.value})
            }
          >
            {notebooks.map((notebook) => (
              <option key={notebook.id} value={notebook.id}>
                {notebook.parent ? '↳ ' : ''}
                {notebook.name}
              </option>
            ))}
          </select>

          <span className="divider" />
          <StatusIcon size={13} style={{color: STATUS_COLORS[STATUSES.indexOf(note.status)]}} />
          <select aria-label="Note status" value={note.status} onChange={(event) => onPatch({status: event.target.value})}>
            {STATUSES.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>

          <span className="divider" />
          <Tag size={13} />
          <button className="tag-editor" onClick={onOpenTagEditor}>
            {note.tags.length
              ? note.tags.map((tag) => (
                  <span className="colored-tag" style={{'--item-color': tagColor(tag)}} key={tag}>
                    {tag}
                  </span>
                ))
              : 'Add tags'}
            <Plus size={12} />
          </button>
        </div>
      </div>

      <PropertiesPanel
        properties={noteFrontmatter.properties}
        onChange={(nextProperties) => onPatch({body: updateFrontmatter(note.body, nextProperties)})}
      />

      {/* --- Formatting toolbar --- */}
      <div className="format-bar">
        <div>
          {FORMAT_ACTIONS.map(([Icon, label, before, after]) => (
            <IconButton
              key={label}
              icon={Icon}
              label={label}
              disabled={mode === 'preview'}
              onClick={() => formatSelection(before, after)}
            />
          ))}
        </div>
        <span className="format-language">Markdown</span>
      </div>

      {/* --- Markdown source and preview --- */}
      <div className={'writing-area ' + mode}>
        {mode !== 'preview' && (
          <div className="source-pane">
            <div className="pane-label">MARKDOWN</div>
            <CodeMirrorEditor
              key={note.id}
              ref={editorRef}
              value={note.body}
              vimEnabled={vimEnabled}
              livePreviewEnabled={mode === 'live'}
              noteId={note.id}
              hasWorkspace={hasWorkspace}
              onOpenWikiLink={onOpenWikiLink}
              onPasteImage={onPasteImage}
              onChange={(body) => onPatch({body})}
            />
          </div>
        )}
        {(mode === 'split' || mode === 'preview') && (
          <div className="preview-pane">
            <div className="pane-label">PREVIEW</div>
            <MarkdownPreview
              body={note.body}
              noteId={note.id}
              hasWorkspace={hasWorkspace}
              theme={theme}
              resolveWikiTarget={resolveWikiTarget}
              onOpenWikiLink={onOpenWikiLink}
              onToggleTask={onTogglePreviewTask}
            />
          </div>
        )}
      </div>

      {backlinks.length > 0 && (
        <section className="backlinks-panel">
          <button
            type="button"
            className="backlinks-header"
            aria-expanded={showBacklinks}
            onClick={() => setShowBacklinks((visible) => !visible)}
          >
            {showBacklinks ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <Link2 size={13} />
            Backlinks
            <small>{backlinks.length}</small>
          </button>
          {showBacklinks && (
            <div className="backlinks-list">
              {backlinks.map((entry, index) => (
                <button
                  type="button"
                  key={entry.sourceId + '-' + index}
                  className="backlink-item"
                  onClick={() => onOpenBacklink?.(entry.sourceId)}
                >
                  <strong>{entry.sourceTitle}</strong>
                  <span>{entry.snippet}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <footer className="editor-footer">
        <span className={saveStatus === 'Not saved' ? 'danger' : ''}>
          {saveStatus}
        </span>
        <span>
          {wordCount} words<span className="footer-separator">·</span>
          {note.body.length} characters <span className="footer-separator">·</span> Markdown
        </span>
      </footer>
    </main>
  );
}
