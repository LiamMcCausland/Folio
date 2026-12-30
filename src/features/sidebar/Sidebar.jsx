/**
 * Left navigation pane: brand, quick search, notebook tree, status/tag filters,
 * and the workspace switcher in the footer.
 *
 * It is intentionally presentational. App owns the selected filter and the
 * workspace state; this component derives counts from the active note list.
 */
import React, {useState} from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  ListChecks,
  Network,
  PanelLeft,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  Tag,
  Trash2,
} from 'lucide-react';
import IconButton from '../../components/IconButton.jsx';
import PanelResizeHandle from '../../components/PanelResizeHandle.jsx';
import ContextMenu from '../../components/ContextMenu.jsx';
import {STATUSES, STATUS_COLORS} from '../../shared/ui.js';
import {STATUS_ICONS} from '../../shared/icons.js';

/** Sidebar filter row used for "All notes", statuses and tags. */
function NavItem({icon: Icon, label, filter, currentFilter, count, statusColor, dotColor, shortcut, onChoose}) {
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
      {shortcut && <kbd className="nav-shortcut">{shortcut}</kbd>}
    </button>
  );
}

/** Recursive notebook row with expand/collapse control. */
function NotebookBranch({notebook, depth, notebooks, activeNotes, collapsed, currentFilter, selectedId, notebookColor, onToggleCollapse, onChoose, onOpenNote, onOpenContextMenu}) {
  const children = notebooks.filter((candidate) => candidate.parent === notebook.id);
  const directNotes = activeNotes
    .filter((note) => note.notebook === notebook.id)
    .sort((left, right) => (left.title || '').localeCompare(right.title || ''));
  const directNoteCount = directNotes.length;
  const isActive = currentFilter.kind === 'notebook' && currentFilter.id === notebook.id;
  const hasChildren = children.length > 0 || directNotes.length > 0;
  // Directories share a folder icon; files keep their page/book icon elsewhere.
  const FolderIcon = hasChildren && !collapsed[notebook.id] ? FolderOpen : Folder;

  return (
    <React.Fragment key={notebook.id}>
      <div
        className={isActive ? 'book-row active' : 'book-row'}
        style={{paddingLeft: 12 + depth * 14}}
        onContextMenu={(event) => onOpenContextMenu(event, 'notebook', notebook)}
      >
        <button
          className="chevron"
          aria-label={'Toggle ' + notebook.name}
          onClick={() => onToggleCollapse(notebook.id)}
        >
          {hasChildren ? (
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
      {!collapsed[notebook.id] && (
        <>
          {children.map((child) => (
            <NotebookBranch
              key={child.id}
              notebook={child}
              depth={depth + 1}
              notebooks={notebooks}
              activeNotes={activeNotes}
              collapsed={collapsed}
              currentFilter={currentFilter}
              selectedId={selectedId}
              notebookColor={notebookColor}
              onToggleCollapse={onToggleCollapse}
              onChoose={onChoose}
              onOpenNote={onOpenNote}
              onOpenContextMenu={onOpenContextMenu}
            />
          ))}
          {directNotes.map((note) => (
            <div
              key={note.id}
              className={selectedId === note.id ? 'book-row note-row active' : 'book-row note-row'}
              style={{paddingLeft: 12 + (depth + 1) * 14}}
              onContextMenu={(event) => onOpenContextMenu(event, 'note', note)}
            >
              <span className="chevron" />
              <button
                className="book-select"
                title={note.title}
                onClick={() => onOpenNote(note)}
              >
                <FileText size={15} />
                <span>{note.title || 'Untitled note'}</span>
              </button>
            </div>
          ))}
        </>
      )}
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
 *   onOpenDailyNote: () => void,
 *   onOpenFolder: () => void,
 *   onSwitchWorkspace: (path: string) => void,
 *   onSwitchLocal: () => void,
 *   onOpenSettings: () => void,
 *   width: number,
 *   minWidth: number,
 *   maxWidth: number,
 *   onResize: (width: number) => void,
 *   taskCounts?: {today: number, overdue: number, upcoming: number, open: number},
 *   onRenameNote?: (note: any) => void,
 *   onDeleteNote?: (note: any) => void,
 *   onDuplicateNote?: (note: any) => void,
 *   onRenameNotebook?: (notebook: any) => void,
 *   onDeleteNotebook?: (notebook: any) => void,
 *   onNewNoteIn?: (notebook: any) => void,
 *   onNewNotebookIn?: (notebook: any) => void
 * }} props
 */
export default function Sidebar({
  activeNotes,
  trashedCount,
  notebooks,
  filter,
  collapsed,
  selectedId,
  tagColor,
  notebookColor,
  workspace,
  recents,
  isWorkspaceMenuOpen,
  onShowSidebar,
  onChooseFilter,
  onToggleNotebookCollapse,
  onOpenNote,
  onNewNotebook,
  onCollapseAllNotebooks,
  onExpandAllNotebooks,
  onQuickSearch,
  onToggleWorkspaceMenu,
  onOpenDailyNote,
  onOpenFolder,
  onSwitchWorkspace,
  onSwitchLocal,
  onOpenSettings,
  width,
  minWidth,
  maxWidth,
  onResize,
  taskCounts = {},
  onRenameNote,
  onDeleteNote,
  onDuplicateNote,
  onRenameNotebook,
  onDeleteNotebook,
  onNewNoteIn,
  onNewNotebookIn,
}) {
  const [contextMenu, setContextMenu] = useState(null);
  const openContextMenu = (event, kind, item) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({x: event.clientX, y: event.clientY, kind, item});
  };
  const contextItems = !contextMenu
    ? []
    : contextMenu.kind === 'note'
      ? [
          {label: 'Open', icon: FileText, onClick: () => onOpenNote(contextMenu.item)},
          {label: 'Rename…', icon: Pencil, onClick: () => onRenameNote?.(contextMenu.item)},
          {label: 'Duplicate', icon: Copy, onClick: () => onDuplicateNote?.(contextMenu.item)},
          {type: 'divider'},
          {label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteNote?.(contextMenu.item)},
        ]
      : (() => {
          const notebook = contextMenu.item;
          const isRoot = notebook.id === '.';
          const items = [
            {label: 'New note here', icon: FilePlus, onClick: () => onNewNoteIn?.(notebook)},
            {label: 'New notebook here', icon: FolderPlus, onClick: () => onNewNotebookIn?.(notebook)},
          ];
          if (!isRoot) {
            items.push(
              {type: 'divider'},
              {label: 'Rename…', icon: Pencil, onClick: () => onRenameNotebook?.(notebook)},
              {label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteNotebook?.(notebook)},
            );
          }
          return items;
        })();
  const tags = [...new Set(activeNotes.flatMap((note) => note.tags))].sort();
  const pinnedCount = activeNotes.filter((note) => note.pinned).length;
  const topLevelNotebooks = notebooks.filter((notebook) => !notebook.parent);
  const workspaceInitial = ((workspace?.name || 'Local').trim().charAt(0) || 'L').toUpperCase();
  const isMac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || '');
  const mod = isMac ? '⌘' : 'Ctrl+';
  const shift = isMac ? '⇧' : 'Shift+';
  const viewShortcuts = {
    all: mod + '1',
    pinned: mod + '2',
    board: mod + '3',
    calendar: mod + shift + 'C',
    graph: mod + 'G',
    daily: mod + shift + 'D',
  };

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
          <NavItem icon={FileText} label="All notes" filter={{kind: 'all'}} currentFilter={filter} count={activeNotes.length} shortcut={viewShortcuts.all} onChoose={onChooseFilter} />
          <NavItem icon={Pin} label="Pinned notes" filter={{kind: 'pinned'}} currentFilter={filter} count={pinnedCount} shortcut={viewShortcuts.pinned} onChoose={onChooseFilter} />
          <NavItem icon={LayoutGrid} label="Board" filter={{kind: 'board'}} currentFilter={filter} shortcut={viewShortcuts.board} onChoose={onChooseFilter} />
          <NavItem icon={Calendar} label="Calendar" filter={{kind: 'calendar'}} currentFilter={filter} shortcut={viewShortcuts.calendar} onChoose={onChooseFilter} />
          <NavItem icon={Network} label="Graph" filter={{kind: 'graph'}} currentFilter={filter} shortcut={viewShortcuts.graph} onChoose={onChooseFilter} />
          <button className="nav-item" onClick={onOpenDailyNote}>
            <CalendarDays size={17} />
            <span>Daily note</span>
            <kbd className="nav-shortcut">{viewShortcuts.daily}</kbd>
          </button>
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
            selectedId={selectedId}
            notebookColor={notebookColor}
            onToggleCollapse={onToggleNotebookCollapse}
            onChoose={onChooseFilter}
            onOpenNote={onOpenNote}
            onOpenContextMenu={openContextMenu}
          />
        ))}

        <div className="section-title">TASKS</div>
        <NavItem icon={CalendarDays} label="Today" filter={{kind: 'tasks', id: 'today'}} currentFilter={filter} count={taskCounts.today || ''} onChoose={onChooseFilter} />
        <NavItem icon={AlertTriangle} label="Overdue" filter={{kind: 'tasks', id: 'overdue'}} currentFilter={filter} count={taskCounts.overdue || ''} statusColor={STATUS_COLORS[3]} onChoose={onChooseFilter} />
        <NavItem icon={CalendarClock} label="Upcoming" filter={{kind: 'tasks', id: 'upcoming'}} currentFilter={filter} count={taskCounts.upcoming || ''} onChoose={onChooseFilter} />
        <NavItem icon={ListChecks} label="All open tasks" filter={{kind: 'tasks', id: 'open'}} currentFilter={filter} count={taskCounts.open || ''} onChoose={onChooseFilter} />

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
        <div className="avatar">{workspaceInitial}</div>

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

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextItems}
          onClose={() => setContextMenu(null)}
        />
      )}

      <PanelResizeHandle label="Resize sidebar" width={width} minWidth={minWidth} maxWidth={maxWidth} onResize={onResize} />
    </aside>
  );
}
