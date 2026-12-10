/**
 * Left navigation pane: brand, quick search, notebook tree, status/tag filters,
 * and the workspace switcher in the footer.
 *
 * It is intentionally presentational. App owns the selected filter and the
 * workspace state; this component derives counts from the active note list.
 */
import React from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  PanelLeft,
  Pin,
  Plus,
  Search,
  Settings,
  Tag,
  Trash2,
} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';
import PanelResizeHandle from '../../components/PanelResizeHandle.jsx';
import {STATUSES, STATUS_COLORS} from '../../shared/ui.js';
import {STATUS_ICONS} from '../../shared/icons.js';

/** Sidebar filter row used for "All notes", statuses and tags. */
function NavItem({icon: Icon, label, filter, currentFilter, count, statusColor, dotColor, onChoose}) {
  const isActive = currentFilter.kind === filter.kind && currentFilter.id === filter.id;

  return (
    <button className={isActive ? 'nav-item active' : 'nav-item'} onClick={() => onChoose(filter)}>
      {dotColor ? (
        <i className="tag-dot" style={{'--item-color': dotColor}} />
      ) : (
        <Icon size={17} style={statusColor ? {color: statusColor} : undefined} />
      )}
      <span>{label}</span>
      {count !== undefined && <small>{count}</small>}
    </button>
  );
}

/** Recursive notebook row with expand/collapse control. */
function NotebookBranch({notebook, depth, notebooks, activeNotes, collapsed, currentFilter, notebookColor, onToggleCollapse, onChoose}) {
  const children = notebooks.filter((candidate) => candidate.parent === notebook.id);
  const directNoteCount = activeNotes.filter((note) => note.notebook === notebook.id).length;
  const isActive = currentFilter.kind === 'notebook' && currentFilter.id === notebook.id;
  // Directories share a folder icon; files keep their page/book icon elsewhere.
  const FolderIcon = children.length && !collapsed[notebook.id] ? FolderOpen : Folder;

  return (
    <React.Fragment key={notebook.id}>
      <div className={isActive ? 'book-row active' : 'book-row'} style={{paddingLeft: 12 + depth * 14}}>
        <button
          className="chevron"
          aria-label={'Toggle ' + notebook.name}
          onClick={() => onToggleCollapse(notebook.id)}
        >
          {children.length ? (
            collapsed[notebook.id] ? <ChevronRight size={12} /> : <ChevronDown size={12} />
          ) : (
            <span />
          )}
        </button>
        <button className="book-select" onClick={() => onChoose({kind: 'notebook', id: notebook.id})}>
          <FolderIcon size={16} style={{color: notebookColor(notebook)}} />
          <span>{notebook.name}</span>
          <small>{directNoteCount || ''}</small>
        </button>
      </div>
      {!collapsed[notebook.id] &&
        children.map((child) => (
          <NotebookBranch
            key={child.id}
            notebook={child}
            depth={depth + 1}
            notebooks={notebooks}
            activeNotes={activeNotes}
            collapsed={collapsed}
            currentFilter={currentFilter}
            notebookColor={notebookColor}
            onToggleCollapse={onToggleCollapse}
            onChoose={onChoose}
          />
        ))}
    </React.Fragment>
  );
}

/**
 * @param {{
 *   activeNotes: any[],
 *   trashedCount: number,
 *   notebooks: any[],
 *   filter: {kind: string, id?: string},
 *   collapsed: Record<string, boolean>,
 *   tagColor: (tag: string) => string,
 *   notebookColor: (notebook: any) => string,
 *   workspace: {name: string, path: string}|null,
 *   recents: Array<{name: string, path: string}>,
 *   isWorkspaceMenuOpen: boolean,
 *   onShowSidebar: () => void,
 *   onChooseFilter: (filter: any) => void,
 *   onToggleNotebookCollapse: (id: string) => void,
 *   onNewNotebook: () => void,
 *   onCollapseAllNotebooks: () => void,
 *   onExpandAllNotebooks: () => void,
 *   onQuickSearch: () => void,
 *   onToggleWorkspaceMenu: () => void,
 *   onOpenFolder: () => void,
 *   onSwitchWorkspace: (path: string) => void,
 *   onSwitchLocal: () => void,
 *   onOpenSettings: () => void,
 *   width: number,
 *   minWidth: number,
 *   maxWidth: number,
 *   onResize: (width: number) => void
 * }} props
 */
export default function Sidebar({
  activeNotes,
  trashedCount,
  notebooks,
  filter,
  collapsed,
  tagColor,
  notebookColor,
  workspace,
  recents,
  isWorkspaceMenuOpen,
  onShowSidebar,
  onChooseFilter,
  onToggleNotebookCollapse,
  onNewNotebook,
  onCollapseAllNotebooks,
  onExpandAllNotebooks,
  onQuickSearch,
  onToggleWorkspaceMenu,
  onOpenFolder,
  onSwitchWorkspace,
  onSwitchLocal,
  onOpenSettings,
  width,
  minWidth,
  maxWidth,
  onResize,
}) {
  const tags = [...new Set(activeNotes.flatMap((note) => note.tags))].sort();
  const pinnedCount = activeNotes.filter((note) => note.pinned).length;
  const topLevelNotebooks = notebooks.filter((notebook) => !notebook.parent);

  return (
    <aside className="sidebar">
      <header className="brand">
        <button className="sidebar-back" aria-label="Back to notes" onClick={onShowSidebar}>
          <PanelLeft size={16} />
        </button>
        <div className="brand-mark">
          <BookOpen size={19} />
        </div>
        <strong>
          Folio<span>local</span>
        </strong>
        <span className="local-dot" title="Local only" />
      </header>

      <button className="quick-search" onClick={onQuickSearch}>
        <Search size={15} />
        <span>Find anything</span>
        <kbd>⌘ K</kbd>
      </button>

      <div className="sidebar-scroll">
        <nav>
          <NavItem icon={FileText} label="All notes" filter={{kind: 'all'}} currentFilter={filter} count={activeNotes.length} onChoose={onChooseFilter} />
          <NavItem icon={Pin} label="Pinned notes" filter={{kind: 'pinned'}} currentFilter={filter} count={pinnedCount} onChoose={onChooseFilter} />
        </nav>

        <div className="section-title">
          NOTEBOOKS
          <span className="section-title-actions">
            <IconButton icon={ChevronsDownUp} label="Collapse all notebooks" onClick={onCollapseAllNotebooks} />
            <IconButton icon={ChevronsUpDown} label="Expand all notebooks" onClick={onExpandAllNotebooks} />
            <IconButton icon={Plus} label="New notebook" onClick={onNewNotebook} />
          </span>
        </div>

        {topLevelNotebooks.map((notebook) => (
          <NotebookBranch
            key={notebook.id}
            notebook={notebook}
            depth={0}
            notebooks={notebooks}
            activeNotes={activeNotes}
            collapsed={collapsed}
            currentFilter={filter}
            notebookColor={notebookColor}
            onToggleCollapse={onToggleNotebookCollapse}
            onChoose={onChooseFilter}
          />
        ))}

        <div className="section-title">STATUS</div>
        {STATUSES.map((status, index) => (
          <NavItem
            key={status}
            icon={STATUS_ICONS[index]}
            label={status}
            filter={{kind: 'status', id: status}}
            currentFilter={filter}
            count={activeNotes.filter((note) => note.status === status).length || ''}
            statusColor={STATUS_COLORS[index]}
            onChoose={onChooseFilter}
          />
        ))}

        <div className="section-title">
          TAGS<span>{tags.length}</span>
        </div>
        {tags.map((tag) => (
          <NavItem
            key={tag}
            icon={Tag}
            label={tag}
            filter={{kind: 'tag', id: tag}}
            currentFilter={filter}
            count={activeNotes.filter((note) => note.tags.includes(tag)).length}
            dotColor={tagColor(tag)}
            onChoose={onChooseFilter}
          />
        ))}
        {!tags.length && <p className="muted small">Add tags to organize your thoughts.</p>}

        <div className="trash-nav">
          <NavItem icon={Trash2} label="Trash" filter={{kind: 'trash'}} currentFilter={filter} count={trashedCount || ''} onChoose={onChooseFilter} />
        </div>
      </div>

      <footer className="sidebar-footer">
        <div className="avatar">Y</div>

        <button className="workspace-button" aria-label="Switch workspace" onClick={onToggleWorkspaceMenu}>
          <strong>{workspace ? workspace.name : 'Local workspace'}</strong>
          <small>
            <HardDrive size={10} /> {workspace ? 'Folder workspace' : 'Only on this device'}
          </small>
        </button>

        <IconButton icon={Settings} label="Settings and backups" onClick={onOpenSettings} />

        {isWorkspaceMenuOpen && (
          <div className="workspace-menu">
            {recents.map((recent) => (
              <button
                key={recent.path}
                className={workspace && workspace.path === recent.path ? 'active' : ''}
                title={recent.path}
                onClick={() => onSwitchWorkspace(recent.path)}
              >
                <Folder size={14} />
                <span>{recent.name}</span>
              </button>
            ))}
            <button onClick={onOpenFolder}>
              <FolderPlus size={14} />
              Open folder…
            </button>
            <button className={!workspace ? 'active' : ''} onClick={onSwitchLocal}>
              <HardDrive size={14} />
              Local notes
            </button>
          </div>
        )}
      </footer>

      <PanelResizeHandle label="Resize sidebar" width={width} minWidth={minWidth} maxWidth={maxWidth} onResize={onResize} />
    </aside>
  );
}
