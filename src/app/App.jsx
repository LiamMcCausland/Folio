/**
 * Application shell.
 *
 * Runs in the renderer and owns the cross-cutting state: which note is selected,
 * the active filter, editor mode/theme, modals, workspace switching and the
 * keyboard shortcuts. Presentational panels live in features/* and receive data
 * plus callbacks, so layout code stays easy to scan.
 */
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {BookOpen, X} from 'lucide-react';
import Sidebar from './../features/sidebar/Sidebar.jsx';
import NoteListPanel from './../features/notes/NoteListPanel.jsx';
import TaskListPanel from './../features/notes/TaskListPanel.jsx';
import BoardPanel from './../features/notes/BoardPanel.jsx';
import CalendarPanel from './../features/notes/CalendarPanel.jsx';
import GraphPanel from './../features/notes/GraphPanel.jsx';
import HistoryPanel from './../features/editor/HistoryPanel.jsx';
import TabBar from './../features/editor/TabBar.jsx';
import EditorPane from './../features/editor/EditorPane.jsx';
import EditModal from './../features/modals/EditModal.jsx';
import QuickSwitcher from './../features/modals/QuickSwitcher.jsx';
import SettingsModal from './../features/settings/SettingsModal.jsx';
import IconButton from './../components/IconButton.jsx';
import {useLibrary} from './../hooks/useLibrary.js';
import {createSeedData} from './../shared/seed.js';
import {uid, stamp, downloadFile, tagColorFor, notebookColorFor} from './../shared/ui.js';
import {selectVisibleNotes} from './../features/notes/selectVisibleNotes.js';
import {buildWikiIndex, resolveWikiTarget} from './../shared/wikiLinks.js';
import {renderTemplate, DEFAULT_DAILY_TEMPLATE} from './../shared/templates.js';
import {createLayout, activeNoteId, setActiveNote, activatePane, activateTab, closeTab, splitPane, closePane, moveTab, pruneLayout} from './../shared/layout.js';
import {
  extractTasks,
  taskCounts,
  selectTasks,
  localDateString,
  setTaskCompletedInBody,
  setTaskDueInBody,
} from './../shared/tasks.js';
import {openWorkspace, pickFolderViaApi, fetchWorkspaces, closeWorkspace, fetchLibrary, fetchUiState, saveUiState, uploadWorkspaceImage, renameWorkspacePath, deleteWorkspacePath, moveWorkspaceNote, restoreHistoryVersion} from './../shared/api.js';

const NARROW_WINDOW_MAX_WIDTH = 850;
const MIN_EDITOR_WIDTH = 360;
const MIN_PANEL_WIDTH_WHEN_TIGHT = 140;
const DEFAULT_SIDEBAR_WIDTH = 220;
const DEFAULT_NOTE_LIST_WIDTH = 310;
const MIN_SIDEBAR_WIDTH = 170;
const MAX_SIDEBAR_WIDTH = 420;
const MIN_NOTE_LIST_WIDTH = 200;
const MAX_NOTE_LIST_WIDTH = 480;
const DUPLICATE_TITLE_SUFFIX = ' (copy)';

const isUnderPath = (value, base) => value === base || value.startsWith(base + '/');

/** Tracks the edit → split → preview → edit cycle used by the toolbar and ⌘E. */
function nextEditorMode(mode) {
  if (mode === 'edit') return 'split';
  if (mode === 'split') return 'live';
  if (mode === 'live') return 'preview';
  return 'edit';
}

export default function App() {
  // --- Selection, tabs/panes, filtering and UI state ---
  const [paneLayout, setPaneLayout] = useState(() =>
    createLayout(localStorage.getItem('selectedNoteId') || 'welcome'),
  );
  const panes = paneLayout.panes;
  const activePaneId = paneLayout.activePaneId;
  const splitDirection = paneLayout.splitDirection;
  const selectedId = activeNoteId(paneLayout);

  function setSelectedId(value) {
    setPaneLayout((current) => {
      const nextId = typeof value === 'function' ? value(activeNoteId(current)) : value;
      return setActiveNote(current, nextId || null);
    });
  }

  function splitPaneFrom(paneId, direction) {
    setPaneLayout((current) => splitPane(activatePane(current, paneId), direction));
  }

  function closePaneById(paneId) {
    setPaneLayout((current) => closePane(current, paneId));
  }

  const [filter, setFilter] = useState({kind: 'all'});
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState(localStorage.getItem('mode') || 'split');
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'warm');
  const [vimEnabled, setVimEnabled] = useState(localStorage.getItem('vim') === 'true');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [noteMenuOpen, setNoteMenuOpen] = useState(false);
  const [collapsedNotebooks, setCollapsedNotebooks] = useState({});
  const [sort, setSort] = useState('updated');
  const [modal, setModal] = useState(null);
  const [modalValue, setModalValue] = useState('');
  const [modalParent, setModalParent] = useState('');
  const [modalTarget, setModalTarget] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () => localStorage.getItem('sidebarOpen') !== 'false',
  );
  const [isNoteListOpen, setIsNoteListOpen] = useState(
    () => localStorage.getItem('noteListOpen') !== 'false',
  );
  const [workspace, setWorkspace] = useState(null);
  const [recentWorkspaces, setRecentWorkspaces] = useState([]);
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyNoteId, setHistoryNoteId] = useState(null);
  const [dailyFolder, setDailyFolder] = useState('Journal');
  const [dailyTemplate, setDailyTemplate] = useState(DEFAULT_DAILY_TEMPLATE);
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const stored = Number(localStorage.getItem('sidebarWidth'));
    return Number.isFinite(stored) && stored >= MIN_SIDEBAR_WIDTH ? stored : DEFAULT_SIDEBAR_WIDTH;
  });
  const [noteListWidth, setNoteListWidth] = useState(() => {
    const stored = Number(localStorage.getItem('noteListWidth'));
    return Number.isFinite(stored) && stored >= MIN_NOTE_LIST_WIDTH
      ? stored
      : DEFAULT_NOTE_LIST_WIDTH;
  });

  // --- Refs shared with the editors and file inputs ---
  const editorRefs = useRef(new Map());
  function getEditorRef(paneId) {
    if (!editorRefs.current.has(paneId)) editorRefs.current.set(paneId, React.createRef());
    return editorRefs.current.get(paneId);
  }
  const searchInputRef = useRef(null);
  const importInputRef = useRef(null);
  const restoreInputRef = useRef(null);
  const isExclusiveOperation = useRef(false);
  // Prevents the persistence effect from overwriting saved state before it loads.
  const uiStateLoaded = useRef(false);
  const menuActionRef = useRef(null);

  // --- Library persistence (loading, autosave, revisions) ---
  function applyStoredPreferences(preferences) {
    if (preferences?.theme) setTheme(preferences.theme);
    if (preferences?.mode) setMode(preferences.mode);
  }

  const {
    library: db,
    saveStatus,
    error,
    setError,
    change,
    flush,
    setPreference,
    replaceLibrary,
    overwriteLibrary,
  } = useLibrary({
    createSeedData,
    applyPreferences: applyStoredPreferences,
    exclusiveRef: isExclusiveOperation,
  });

  // --- Theme and editor mode are remembered between launches ---
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
    setPreference('theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('mode', mode);
    setPreference('mode', mode);
  }, [mode]);

  // UI preferences live on the server: localStorage is scoped to the random
  // localhost port used by each launch, so it cannot restore state reliably.
  useEffect(() => {
    fetchUiState()
      .then(({data}) => {
        if (!data) return;
        uiStateLoaded.current = true;
        if (typeof data.vim === 'boolean') setVimEnabled(data.vim);
        if (data.mode) setMode(data.mode);
        if (data.theme) setTheme(data.theme);
        if (typeof data.sidebarOpen === 'boolean') setIsSidebarOpen(data.sidebarOpen);
        if (typeof data.noteListOpen === 'boolean') setIsNoteListOpen(data.noteListOpen);
        if (Number.isFinite(data.sidebarWidth)) setSidebarWidth(data.sidebarWidth);
        if (Number.isFinite(data.noteListWidth)) setNoteListWidth(data.noteListWidth);
        if (Array.isArray(data.panes) && data.panes.length) {
          const restored = data.panes
            .filter((pane) => pane && typeof pane.id === 'string' && Array.isArray(pane.tabs))
            .slice(0, 2)
            .map((pane) => {
              const tabs = [...new Set(pane.tabs.filter((id) => typeof id === 'string'))];
              const activeId =
                typeof pane.activeId === 'string' && tabs.includes(pane.activeId)
                  ? pane.activeId
                  : tabs[0] || null;
              return {id: pane.id, tabs, activeId};
            });
          if (restored.length) {
            setPaneLayout({
              panes: restored,
              activePaneId: restored.some((pane) => pane.id === data.activePaneId)
                ? data.activePaneId
                : restored[0].id,
              splitDirection:
                restored.length > 1 && (data.splitDirection === 'columns' || data.splitDirection === 'rows')
                  ? data.splitDirection
                  : null,
            });
          }
        } else if (typeof data.selectedNoteId === 'string') {
          setPaneLayout((current) => setActiveNote(current, data.selectedNoteId));
        }
        if (typeof data.dailyFolder === 'string') setDailyFolder(data.dailyFolder);
        if (typeof data.dailyTemplate === 'string') setDailyTemplate(data.dailyTemplate);
      })
      .catch(() => {})
      .finally(() => {
        uiStateLoaded.current = true;
      });
  }, []);

  // Track viewport width so panels can yield space to the editor on narrow
  // windows instead of squeezing it off-screen.
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);

  useEffect(() => {
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Persist the open note, editor mode, vim toggle, panel visibility and panel
  // widths after the initial state has loaded.
  useEffect(() => {
    if (!uiStateLoaded.current) return;
    const timer = setTimeout(() => {
      saveUiState({
        vim: vimEnabled,
        mode,
        theme,
        sidebarOpen: isSidebarOpen,
        noteListOpen: isNoteListOpen,
        sidebarWidth,
        noteListWidth,
        selectedNoteId: selectedId || '',
        panes: paneLayout.panes,
        activePaneId: paneLayout.activePaneId,
        splitDirection: paneLayout.splitDirection,
        dailyFolder,
        dailyTemplate,
      }).catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [vimEnabled, mode, theme, isSidebarOpen, isNoteListOpen, sidebarWidth, noteListWidth, selectedId, paneLayout, dailyFolder, dailyTemplate]);

  // --- Recently opened workspaces + active workspace summary ---
  useEffect(() => {
    fetchWorkspaces()
      .then(({data}) => {
        setWorkspace(data.current || null);
        setRecentWorkspaces(data.recents || []);
      })
      .catch(() => {});
  }, []);

  // --- Keyboard shortcuts (registered fresh so handlers see current state) ---
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      switch (event.key.toLowerCase()) {
        case 'n':
          event.preventDefault();
          newNote();
          break;
        case 'k':
          event.preventDefault();
          searchInputRef.current?.focus();
          break;
        case 'p':
          event.preventDefault();
          setQuickSwitcherOpen(true);
          break;
        case 'd':
          if (event.shiftKey) {
            event.preventDefault();
            openDailyNote();
          }
          break;
        case '1':
          if (!event.shiftKey && !event.altKey) {
            event.preventDefault();
            setFilter({kind: 'all'});
            setQuery('');
            setNoteMenuOpen(false);
            setQuickSwitcherOpen(false);
          }
          break;
        case '2':
          if (!event.shiftKey && !event.altKey) {
            event.preventDefault();
            setFilter({kind: 'pinned'});
            setQuery('');
            setNoteMenuOpen(false);
            setQuickSwitcherOpen(false);
          }
          break;
        case '3':
          if (!event.shiftKey && !event.altKey) {
            event.preventDefault();
            setFilter({kind: 'board'});
            setQuery('');
            setNoteMenuOpen(false);
            setQuickSwitcherOpen(false);
          }
          break;
        case 'g':
          event.preventDefault();
          setFilter({kind: 'graph'});
          setQuery('');
          setNoteMenuOpen(false);
          setQuickSwitcherOpen(false);
          break;
        case 'c':
          if (event.shiftKey) {
            event.preventDefault();
            setFilter({kind: 'calendar'});
            setQuery('');
            setNoteMenuOpen(false);
            setQuickSwitcherOpen(false);
          }
          break;
        case 'e':
          event.preventDefault();
          setMode((currentMode) => nextEditorMode(currentMode));
          break;
        case 's':
          event.preventDefault();
          flush();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // --- Derived values ---
  const note = db?.notes.find((candidate) => candidate.id === selectedId);
  const activeNotes = db?.notes.filter((candidate) => !candidate.trashed) || [];
  const visibleNotes = db ? selectVisibleNotes(db.notes, filter, query, sort, db.notebooks) : [];
  const listTitle =
    filter.kind === 'all'
      ? 'All notes'
      : filter.kind === 'notebook'
        ? db?.notebooks.find((book) => book.id === filter.id)?.name
        : filter.kind === 'pinned'
          ? 'Pinned notes'
          : filter.kind === 'trash'
            ? 'Trash'
            : filter.kind === 'tasks'
              ? {today: 'Today', overdue: 'Overdue', upcoming: 'Upcoming', open: 'All open tasks'}[filter.id] || 'Tasks'
              : filter.id;
  const today = localDateString();
  const allTasks = useMemo(() => (db ? extractTasks(db.notes) : []), [db?.notes]);
  const countingTasks = taskCounts(allTasks, today);
  const visibleTasks = filter.kind === 'tasks' ? selectTasks(allTasks, filter.id, today) : [];
  const tagColor = (tag) => tagColorFor(tag, db?.tagColors);
  const notebookColor = (notebook) => notebookColorFor(notebook);
  const wikiIndex = useMemo(() => (db ? buildWikiIndex(db.notes) : new Map()), [db?.notes]);
  const backlinks = note ? wikiIndex.get(note.id) || [] : [];
  const notesById = useMemo(
    () => new Map((db?.notes || []).map((candidate) => [candidate.id, candidate])),
    [db?.notes],
  );

  // Keep the selection valid when filtering or after deleting the active note.
  useEffect(() => {
    if (db && !visibleNotes.some((candidate) => candidate.id === selectedId)) {
      setSelectedId(visibleNotes[0]?.id || null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, query, db]);

  // Remove tabs for notes that no longer exist (deleted/workspace switched).
  useEffect(() => {
    if (!db) return;
    const validIds = new Set(db.notes.map((candidate) => candidate.id));
    setPaneLayout((current) => pruneLayout(current, validIds));
  }, [db?.notes]);

  // --- Note mutations ---
  function newNote(useTemplate = false) {
    if (isExclusiveOperation.current) return;
    if (!db?.notebooks.length) return;

    const createdNote = {
      id: uid(),
      title: useTemplate ? 'Daily reflection' : 'Untitled note',
      body: useTemplate
        ? '# Daily reflection\n\n## What went well?\n\n\n## What did I learn?\n\n\n## Tomorrow’s intention\n\n'
        : '',
      notebook: filter.kind === 'notebook' ? filter.id : db.notebooks[0].id,
      tags: filter.kind === 'tag' ? [filter.id] : [],
      status: filter.kind === 'status' ? filter.id : 'Active',
      pinned: false,
      trashed: false,
      created: stamp(),
      updated: stamp(),
    };

    change((current) => ({...current, notes: [createdNote, ...current.notes]}));
    setSelectedId(createdNote.id);
    setFilter({kind: 'all'});
    setQuery('');
    setMode('edit');
    setNoteMenuOpen(false);
  }

  function newNoteInNotebook(notebook) {
    if (isExclusiveOperation.current || !notebook) return;
    const createdNote = {
      id: uid(),
      title: 'Untitled note',
      body: '',
      notebook: notebook.id,
      tags: [],
      status: 'Active',
      pinned: false,
      trashed: false,
      created: stamp(),
      updated: stamp(),
    };
    change((current) => ({...current, notes: [createdNote, ...current.notes]}));
    setFilter({kind: 'notebook', id: notebook.id});
    setQuery('');
    setSelectedId(createdNote.id);
    setMode('edit');
    setNoteMenuOpen(false);
  }

  function duplicateSpecificNote(noteToCopy) {
    if (!noteToCopy) return;
    const copy = {
      ...noteToCopy,
      id: uid(),
      title: noteToCopy.title + DUPLICATE_TITLE_SUFFIX,
      created: stamp(),
      updated: stamp(),
      trashed: false,
    };
    change((current) => ({...current, notes: [copy, ...current.notes]}));
    setFilter({kind: 'notebook', id: noteToCopy.notebook});
    setQuery('');
    setSelectedId(copy.id);
    setNoteMenuOpen(false);
  }

  function patchNoteById(noteId, fields) {
    if (!noteId) return;
    change((current) => ({
      ...current,
      notes: current.notes.map((candidate) =>
        candidate.id === noteId ? {...candidate, ...fields, updated: stamp()} : candidate,
      ),
    }));
  }

  function patchNote(fields) {
    patchNoteById(selectedId, fields);
  }

  function openNote(targetNote) {
    if (!targetNote) return;
    setFilter(targetNote.trashed ? {kind: 'trash'} : {kind: 'notebook', id: targetNote.notebook});
    setQuery('');
    setSelectedId(targetNote.id);
    setNoteMenuOpen(false);
    setQuickSwitcherOpen(false);
  }

  async function pasteImageFile(file) {
    if (!workspace) {
      setError('Open a folder workspace to store pasted images.');
      return '';
    }
    try {
      const uploaded = await uploadWorkspaceImage(file);
      return uploaded.markdown || '![[' + uploaded.name + ']]';
    } catch (uploadError) {
      setError(uploadError.message || 'Could not save pasted image');
      return '';
    }
  }

  function openDailyNote(dateValue = localDateString()) {
    if (!db?.notebooks.length) return;
    const folderName = (dailyFolder || 'Journal').trim() || 'Journal';
    const topLevel = (book) => !book.parent || book.parent === '.';
    let notebook = db.notebooks.find(
      (book) => topLevel(book) && book.name.toLowerCase() === folderName.toLowerCase(),
    );
    const existing =
      db.notes.find(
        (candidate) =>
          !candidate.trashed &&
          candidate.title === dateValue &&
          (!notebook || candidate.notebook === notebook.id),
      ) || db.notes.find((candidate) => !candidate.trashed && candidate.title === dateValue);
    if (existing) {
      openNote(existing);
      return;
    }

    let notebookId;
    if (notebook) {
      notebookId = notebook.id;
    } else {
      const createdBook = {id: uid(), name: folderName, parent: workspace ? '.' : null};
      notebookId = createdBook.id;
      change((current) => ({...current, notebooks: [...current.notebooks, createdBook]}));
    }

    const createdNote = {
      id: uid(),
      title: dateValue,
      body: renderTemplate(dailyTemplate || DEFAULT_DAILY_TEMPLATE, {date: dateValue, title: dateValue}),
      notebook: notebookId,
      tags: [],
      status: 'Active',
      pinned: false,
      trashed: false,
      created: stamp(),
      updated: stamp(),
    };
    change((current) => ({...current, notes: [createdNote, ...current.notes]}));
    setFilter({kind: 'notebook', id: notebookId});
    setQuery('');
    setSelectedId(createdNote.id);
    setNoteMenuOpen(false);
  }

  function openWikiTarget(rawTarget) {
    const target = String(rawTarget || '').trim();
    if (!target || !db) return;
    const existing = resolveWikiTarget(activeNotes, target) || resolveWikiTarget(db.notes, target);
    if (existing) {
      openNote(existing);
      return;
    }
    const currentNote = db.notes.find((candidate) => candidate.id === selectedId);
    const notebookId = currentNote && !currentNote.trashed
      ? currentNote.notebook
      : filter.kind === 'notebook'
        ? filter.id
        : db.notebooks[0].id;
    const title = target.split('/').filter(Boolean).pop() || target;
    const createdNote = {
      id: uid(),
      title,
      body: '',
      notebook: notebookId,
      tags: [],
      status: 'Active',
      pinned: false,
      trashed: false,
      created: stamp(),
      updated: stamp(),
    };
    change((current) => ({...current, notes: [createdNote, ...current.notes]}));
    setFilter({kind: 'notebook', id: notebookId});
    setQuery('');
    setSelectedId(createdNote.id);
    setMode('edit');
    setNoteMenuOpen(false);
  }

  function updateTaskBody(noteId, lineIndex, updater) {
    change((current) => ({
      ...current,
      notes: current.notes.map((candidate) =>
        candidate.id === noteId
          ? {...candidate, body: updater(candidate.body), updated: stamp()}
          : candidate,
      ),
    }));
  }

  function toggleTask(task, completed) {
    updateTaskBody(task.noteId, task.lineIndex, (body) =>
      setTaskCompletedInBody(body, task.lineIndex, completed),
    );
  }

  function togglePreviewTask(lineIndex, completed) {
    if (!note) return;
    updateTaskBody(note.id, lineIndex, (body) =>
      setTaskCompletedInBody(body, lineIndex, completed),
    );
  }

  function setTaskDue(task, dueDate) {
    updateTaskBody(task.noteId, task.lineIndex, (body) =>
      setTaskDueInBody(body, task.lineIndex, dueDate),
    );
  }

  function openTask(task) {
    setSelectedId(task.noteId);
    setNoteMenuOpen(false);
  }

  function setNoteStatus(noteId, status) {
    change((current) => ({
      ...current,
      notes: current.notes.map((candidate) =>
        candidate.id === noteId ? {...candidate, status, updated: stamp()} : candidate,
      ),
    }));
  }

  function chooseFilter(nextFilter) {
    // On narrow windows the sidebar behaves like a drawer; picking a filter
    // closes it again so the note list is visible.
    if (window.innerWidth <= NARROW_WINDOW_MAX_WIDTH) setIsSidebarOpen(true);
    setFilter(nextFilter);
    setQuery('');
    setNoteMenuOpen(false);
  }

  // --- Workspace switching ---
  async function enterWorkspace(result, revision) {
    await flush();
    replaceLibrary(result.library, revision);
    setWorkspace(result.workspace || null);
    setRecentWorkspaces(result.recents || []);
    setIsWorkspaceMenuOpen(false);
    setFilter({kind: 'all'});
    setQuery('');
    setPaneLayout(createLayout(result.library.notes[0]?.id || null));
  }

  async function openFolder() {
    const nativePicker = window.folio?.pickFolder;

    if (nativePicker) {
      try {
        const path = await nativePicker();
        if (path) await switchWorkspace(path);
        else setIsWorkspaceMenuOpen(false);
      } catch (pickerError) {
        setError(pickerError.message || 'Could not open folder');
        setIsWorkspaceMenuOpen(false);
      }
      return;
    }

    // Browser fallback: the desktop app normally uses the preload bridge.
    try {
      const {data, revision} = await pickFolderViaApi();
      if (data.canceled) {
        setIsWorkspaceMenuOpen(false);
        return;
      }
      await enterWorkspace(data, revision);
    } catch (pickerError) {
      setError(pickerError.message || 'Could not open folder');
      setIsWorkspaceMenuOpen(false);
    }
  }

  async function switchWorkspace(path) {
    await flush();
    try {
      const {data, revision} = await openWorkspace(path);
      await enterWorkspace(data, revision);
    } catch (workspaceError) {
      setError(workspaceError.message || 'Could not open folder');
      setIsWorkspaceMenuOpen(false);
    }
  }

  async function switchToLocalLibrary() {
    await flush();
    try {
      const {data: closeResult} = await closeWorkspace();
      setWorkspace(null);
      setRecentWorkspaces(closeResult.recents || []);

      const {data, revision} = await fetchLibrary();
      replaceLibrary(data || createSeedData(), revision);
      setFilter({kind: 'all'});
      setQuery('');
      setPaneLayout(createLayout((data?.notes[0] || createSeedData().notes[0])?.id || null));
      setIsWorkspaceMenuOpen(false);
    } catch (workspaceError) {
      setError(workspaceError.message || 'Could not switch workspace');
    }
  }

  // --- File and folder operations (sidebar context menu) ---
  async function restoreHistoryFromVersion(noteId, versionId) {
    try {
      await flush();
      const {data, revision} = await restoreHistoryVersion(noteId, versionId);
      const previousNote = db.notes.find((candidate) => candidate.id === noteId);
      replaceLibrary(data.library, revision);
      const restored =
        data.library.notes.find((candidate) => candidate.id === noteId) ||
        (previousNote ? data.library.notes.find((candidate) => candidate.title === previousNote.title) : null);
      if (restored) setSelectedId(restored.id);
      return true;
    } catch (restoreError) {
      setError(restoreError.message || 'Could not restore version');
      return false;
    }
  }

  async function changeNoteNotebook(noteToMove, notebookId) {
    if (!noteToMove || noteToMove.notebook === notebookId) return;
    if (workspace && /\.(md|markdown)$/i.test(noteToMove.id)) {
      try {
        await flush();
        const {data, revision} = await moveWorkspaceNote(noteToMove.id, notebookId);
        replaceLibrary(data.library, revision);
        if (selectedId === noteToMove.id) {
          setFilter({kind: 'notebook', id: notebookId});
          setSelectedId(data.path);
        }
      } catch (moveError) {
        setError(moveError.message || 'Could not move note');
      }
      return;
    }
    change((current) => ({
      ...current,
      notes: current.notes.map((candidate) =>
        candidate.id === noteToMove.id ? {...candidate, notebook: notebookId, updated: stamp()} : candidate,
      ),
    }));
    if (selectedId === noteToMove.id && filter.kind === 'notebook' && filter.id === noteToMove.notebook) {
      setFilter({kind: 'notebook', id: notebookId});
    }
  }

  async function renameNoteTarget(noteToRename, newName) {
    const name = String(newName || '').trim();
    if (!noteToRename || !name) return;
    if (workspace && /\.(md|markdown)$/i.test(noteToRename.id)) {
      try {
        await flush();
        const {data, revision} = await renameWorkspacePath(noteToRename.id, name);
        replaceLibrary(data.library, revision);
        if (selectedId === noteToRename.id) setSelectedId(data.path);
      } catch (renameError) {
        setError(renameError.message || 'Could not rename note');
        throw renameError;
      }
      return;
    }
    const cleanTitle = name.replace(/\.(md|markdown)$/i, '');
    change((current) => ({
      ...current,
      notes: current.notes.map((candidate) =>
        candidate.id === noteToRename.id ? {...candidate, title: cleanTitle, updated: stamp()} : candidate,
      ),
    }));
  }

  async function renameNotebookTarget(notebook, newName) {
    const name = String(newName || '').trim();
    if (!notebook || !name) return;
    const oldId = notebook.id;
    if (workspace && oldId !== '.') {
      try {
        await flush();
        const {data, revision} = await renameWorkspacePath(oldId, name);
        const newId = data.path;
        replaceLibrary(data.library, revision);
        if (filter.kind === 'notebook' && isUnderPath(filter.id, oldId)) {
          setFilter({kind: 'notebook', id: newId + filter.id.slice(oldId.length)});
        }
        setSelectedId((previous) =>
          previous && isUnderPath(previous, oldId) ? newId + previous.slice(oldId.length) : previous,
        );
      } catch (renameError) {
        setError(renameError.message || 'Could not rename folder');
        throw renameError;
      }
      return;
    }
    change((current) => ({
      ...current,
      notebooks: current.notebooks.map((book) =>
        book.id === oldId ? {...book, name} : book,
      ),
    }));
  }

  async function deleteNoteTarget(noteToDelete) {
    if (!noteToDelete) return;
    const label = noteToDelete.title || 'this note';
    if (!confirm('Delete “' + label + '”? This permanently removes it and cannot be undone.')) return;
    if (workspace && /\.(md|markdown)$/i.test(noteToDelete.id)) {
      try {
        await flush();
        const {data, revision} = await deleteWorkspacePath(noteToDelete.id);
        replaceLibrary(data.library, revision);
        if (selectedId === noteToDelete.id) {
          setSelectedId(data.library.notes.find((candidate) => !candidate.trashed)?.id || null);
        }
      } catch (deleteError) {
        setError(deleteError.message || 'Could not delete note');
      }
      return;
    }
    change((current) => ({
      ...current,
      notes: current.notes.filter((candidate) => candidate.id !== noteToDelete.id),
    }));
    setModal(null);
  }

  async function deleteNotebookTarget(notebook) {
    if (!notebook || notebook.id === '.') return;
    const oldId = notebook.id;
    const affectedNotes = db.notes.filter(
      (candidate) =>
        candidate.notebook === oldId ||
        isUnderPath(candidate.notebook, oldId) ||
        isUnderPath(candidate.id, oldId),
    );
    const label = notebook.name;
    const countLabel = affectedNotes.length
      ? ' and its ' + affectedNotes.length + (affectedNotes.length === 1 ? ' note' : ' notes')
      : '';
    if (!confirm('Delete folder “' + label + '”' + countLabel + '? This permanently removes it and cannot be undone.')) return;

    if (workspace) {
      try {
        await flush();
        const {data, revision} = await deleteWorkspacePath(oldId);
        replaceLibrary(data.library, revision);
        const filterAffected =
          filter.kind === 'notebook' && (filter.id === oldId || isUnderPath(filter.id, oldId));
        if (filterAffected) setFilter({kind: 'all'});
        if (selectedId && (affectedNotes.some((item) => item.id === selectedId) || isUnderPath(selectedId, oldId))) {
          setSelectedId(data.library.notes.find((candidate) => !candidate.trashed)?.id || null);
        }
      } catch (deleteError) {
        setError(deleteError.message || 'Could not delete folder');
      }
      return;
    }

    const removedBookIds = new Set([oldId]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const book of db.notebooks) {
        if (book.parent && removedBookIds.has(book.parent) && !removedBookIds.has(book.id)) {
          removedBookIds.add(book.id);
          grew = true;
        }
      }
    }
    const removedNoteIds = new Set(
      db.notes.filter((candidate) => removedBookIds.has(candidate.notebook)).map((candidate) => candidate.id),
    );
    change((current) => ({
      ...current,
      notebooks: current.notebooks.filter((book) => !removedBookIds.has(book.id)),
      notes: current.notes.filter((candidate) => !removedNoteIds.has(candidate.id)),
    }));
    if (filter.kind === 'notebook' && removedBookIds.has(filter.id)) setFilter({kind: 'all'});
    if (selectedId && removedNoteIds.has(selectedId)) setSelectedId(null);
  }

  // --- Modal and formatting helpers ---
  function openEditModal(type, initialValue = '', parentId = '', target = null) {
    setModalValue(initialValue);
    setModalParent(parentId);
    setModalTarget(target);
    setModal(type);
    setNoteMenuOpen(false);
  }

  async function submitEditModal(event) {
    event.preventDefault();
    if (!modalValue.trim()) return;
    const value = modalValue.trim();

    if (modal === 'notebook') {
      change((current) => ({
        ...current,
        notebooks: [
          ...current.notebooks,
          {id: uid(), name: value, parent: modalParent || null},
        ],
      }));
      setModal(null);
      return;
    }

    if (modal === 'tags') {
      patchNoteById(modalTarget?.id || selectedId, {
        tags: [...new Set(modalValue.split(',').map((tag) => tag.trim()).filter(Boolean))],
      });
      setModal(null);
      return;
    }

    try {
      if (modal === 'rename-note') {
        if (modalTarget) await renameNoteTarget(modalTarget, value);
        setModal(null);
      } else if (modal === 'rename-folder') {
        if (modalTarget) await renameNotebookTarget(modalTarget, value);
        setModal(null);
      } else if (modal === 'rename') {
        const target = db.notebooks.find((book) => book.id === filter.id);
        if (target) await renameNotebookTarget(target, value);
        setModal(null);
      }
    } catch {
      // Error message is already surfaced by the operation; keep the modal open.
    }
  }

  function formatSelectionFor(noteId, editorHandle, before, after = '') {
    const targetNote = db?.notes.find((candidate) => candidate.id === noteId);
    if (!editorHandle || !targetNote) return;

    const selectionStart = editorHandle.selectionStart;
    const selectionEnd = editorHandle.selectionEnd;
    const updatedBody =
      targetNote.body.slice(0, selectionStart) +
      before +
      targetNote.body.slice(selectionStart, selectionEnd) +
      after +
      targetNote.body.slice(selectionEnd);

    patchNoteById(noteId, {body: updatedBody});

    // Restore the selection around the inserted formatting after React re-renders.
    requestAnimationFrame(() => {
      editorHandle.focus();
      editorHandle.setSelectionRange(selectionStart + before.length, selectionEnd + before.length);
    });
  }

  // --- Import, export and restore ---
  function importMarkdownSources(sources) {
    if (!sources?.length || !db?.notebooks.length) return;
    const importedNotes = sources.map(({name, text}) => ({
      id: uid(),
      title: String(name || 'Untitled.md').replace(/\.(md|markdown|txt)$/i, ''),
      body: String(text ?? ''),
      notebook: filter.kind === 'notebook' ? filter.id : db.notebooks[0].id,
      tags: [],
      status: 'Active',
      pinned: false,
      trashed: false,
      created: stamp(),
      updated: stamp(),
    }));
    change((current) => ({...current, notes: [...importedNotes, ...current.notes]}));
    setFilter({kind: 'all'});
    setQuery('');
    setSelectedId(importedNotes[0]?.id);
  }

  async function importMarkdownFiles(event) {
    try {
      const files = [...event.target.files];
      const sources = await Promise.all(
        files.map(async (file) => ({name: file.name, text: await file.text()})),
      );
      importMarkdownSources(sources);
    } catch (importError) {
      setError(importError.message || 'Could not import Markdown');
    }
    event.target.value = '';
  }

  async function importMarkdownFromDialog() {
    if (window.folio?.importMarkdown) {
      try {
        const sources = await window.folio.importMarkdown();
        importMarkdownSources(sources || []);
      } catch (importError) {
        setError(importError.message || 'Could not import Markdown');
      }
      return;
    }
    importInputRef.current?.click();
  }

  function exportNoteMarkdownFor(targetNote) {
    if (!targetNote) return;
    const safeTitle = (targetNote.title || 'note').replace(/[/\\]/g, '-');
    downloadFile(safeTitle + '.md', targetNote.body, 'text/markdown');
    setNoteMenuOpen(false);
  }

  function exportNoteMarkdown() {
    exportNoteMarkdownFor(note);
  }

  function exportBackup() {
    if (!db) return;
    downloadFile(
      'folio-backup-' + new Date().toISOString().slice(0, 10) + '.json',
      JSON.stringify(db, null, 2),
      'application/json',
    );
  }

  async function restoreBackup(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file || isExclusiveOperation.current) return;

    isExclusiveOperation.current = true;
    try {
      const backup = JSON.parse(await file.text());
      const isInvalidBackup =
        backup.version !== 1 ||
        !Array.isArray(backup.notes) ||
        !Array.isArray(backup.notebooks) ||
        !backup.notebooks.length;
      if (isInvalidBackup) throw Error('Invalid backup');

      const shouldReplace = confirm(
        'Replace your entire library with this backup? Export a backup first if you want to keep your current notes.',
      );
      if (!shouldReplace) return;

      await overwriteLibrary(backup);
      setFilter({kind: 'all'});
      setQuery('');
      setSelectedId(backup.notes[0]?.id);
      setSettingsOpen(false);
    } catch (restoreError) {
      setError(restoreError.message);
    } finally {
      isExclusiveOperation.current = false;
    }
  }

  function duplicateNote() {
    if (!note) return;
    const copy = {
      ...note,
      id: uid(),
      title: note.title + DUPLICATE_TITLE_SUFFIX,
      created: stamp(),
      updated: stamp(),
      trashed: false,
    };
    change((current) => ({...current, notes: [copy, ...current.notes]}));
    chooseFilter({kind: 'all'});
    setSelectedId(copy.id);
  }

  useEffect(() => {
    if (!window.folio?.onMenuAction) return;
    window.folio.onMenuAction((action) => menuActionRef.current?.(action));
  }, []);

  menuActionRef.current = (action) => {
    switch (action) {
      case 'new-note':
        newNote();
        break;
      case 'daily-note':
        openDailyNote();
        break;
      case 'quick-switcher':
        setQuickSwitcherOpen(true);
        break;
      case 'import-markdown':
        importMarkdownFromDialog();
        break;
      case 'export-note':
        exportNoteMarkdown();
        break;
      case 'export-backup':
        exportBackup();
        break;
      case 'open-folder':
        openFolder();
        break;
      default:
        break;
    }
  };

  // --- Loading and error states ---
  if (!db) {
    return (
      <div className="loading">
        <div className="titlebar" />
        <div className="brand-mark">
          <BookOpen size={19} />
        </div>
        <h2>Your space to think.</h2>
        <p>{error || 'Opening your local library…'}</p>
        {error && <button onClick={() => location.reload()}>Try again</button>}
      </div>
    );
  }

  const settingsTags = [...new Set(activeNotes.flatMap((candidate) => candidate.tags))].sort();

  // Shrink the side panels proportionally (never the editor below its minimum)
  // when the stored widths no longer fit the window.
  const availableForPanels = Math.max(
    MIN_SIDEBAR_WIDTH + MIN_NOTE_LIST_WIDTH,
    viewportWidth - MIN_EDITOR_WIDTH,
  );
  let effectiveSidebarWidth = sidebarWidth;
  let effectiveNoteListWidth = noteListWidth;
  if (effectiveSidebarWidth + effectiveNoteListWidth > availableForPanels) {
    const scale = availableForPanels / (effectiveSidebarWidth + effectiveNoteListWidth);
    effectiveSidebarWidth = Math.max(
      MIN_PANEL_WIDTH_WHEN_TIGHT,
      Math.round(sidebarWidth * scale),
    );
    effectiveNoteListWidth = Math.max(
      MIN_PANEL_WIDTH_WHEN_TIGHT,
      Math.round(noteListWidth * scale),
    );
    const overflow = effectiveSidebarWidth + effectiveNoteListWidth - availableForPanels;
    if (overflow > 0) {
      effectiveNoteListWidth = Math.max(
        MIN_PANEL_WIDTH_WHEN_TIGHT,
        effectiveNoteListWidth - overflow,
      );
    }
  }

  return (
    <div
      className={'app ' + (isSidebarOpen ? '' : 'hide-sidebar ') + (isNoteListOpen ? '' : 'hide-list') + (filter.kind === 'board' || filter.kind === 'calendar' || filter.kind === 'graph' ? ' show-board' : '')}
      style={{
        // Cap the stored widths against the viewport so a narrow window still
        // leaves room for the editor.
        '--sidebar-w': `${effectiveSidebarWidth}px`,
        '--list-w': `${effectiveNoteListWidth}px`,
      }}
    >
      <div className="titlebar" />

      <Sidebar
        activeNotes={activeNotes}
        trashedCount={db.notes.filter((candidate) => candidate.trashed).length}
        notebooks={db.notebooks}
        filter={filter}
        collapsed={collapsedNotebooks}
        selectedId={selectedId}
        tagColor={tagColor}
        notebookColor={notebookColor}
        workspace={workspace}
        recents={recentWorkspaces}
        isWorkspaceMenuOpen={isWorkspaceMenuOpen}
        onShowSidebar={() => setIsSidebarOpen(false)}
        onChooseFilter={chooseFilter}
        onToggleNotebookCollapse={(notebookId) =>
          setCollapsedNotebooks((current) => ({...current, [notebookId]: !current[notebookId]}))
        }
        onOpenNote={openNote}
        onNewNotebook={() => openEditModal('notebook', '', filter.kind === 'notebook' ? filter.id : '')}
        onCollapseAllNotebooks={() => {
          const collapsed = {};
          db.notebooks.forEach((book) => {
            collapsed[book.id] = true;
          });
          setCollapsedNotebooks(collapsed);
        }}
        onExpandAllNotebooks={() => setCollapsedNotebooks({})}
        onQuickSearch={() => searchInputRef.current?.focus()}
        onToggleWorkspaceMenu={() => setIsWorkspaceMenuOpen((open) => !open)}
        onOpenFolder={openFolder}
        onOpenDailyNote={() => openDailyNote()}
        onSwitchWorkspace={switchWorkspace}
        onSwitchLocal={switchToLocalLibrary}
        onOpenSettings={() => setSettingsOpen(true)}
        onRenameNote={(target) => openEditModal('rename-note', target.title, '', target)}
        onDeleteNote={deleteNoteTarget}
        onDuplicateNote={duplicateSpecificNote}
        onRenameNotebook={(target) => openEditModal('rename-folder', target.name, '', target)}
        onDeleteNotebook={deleteNotebookTarget}
        onNewNoteIn={newNoteInNotebook}
        onNewNotebookIn={(target) => openEditModal('notebook', '', target.id)}
        taskCounts={countingTasks}
        width={effectiveSidebarWidth}
        minWidth={MIN_SIDEBAR_WIDTH}
        maxWidth={MAX_SIDEBAR_WIDTH}
        onResize={setSidebarWidth}
      />

      {filter.kind === 'graph' ? (
        <GraphPanel
          notes={activeNotes}
          selectedId={selectedId}
          notebookById={(notebookId) => db.notebooks.find((book) => book.id === notebookId)}
          notebookColorFor={notebookColor}
          onOpenNote={openNote}
          onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
        />
      ) : filter.kind === 'calendar' ? (
        <CalendarPanel
          notes={activeNotes}
          tasks={allTasks}
          today={today}
          onOpenDay={(dateValue) => openDailyNote(dateValue)}
          onOpenNote={openNote}
          onToggleTask={toggleTask}
          onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
        />
      ) : filter.kind === 'board' ? (
        <BoardPanel
          notes={activeNotes}
          tagColor={tagColor}
          notebookById={(notebookId) => db.notebooks.find((book) => book.id === notebookId)}
          notebookColorFor={notebookColor}
          onOpenNote={openNote}
          onChangeStatus={setNoteStatus}
          onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
        />
      ) : filter.kind === 'tasks' ? (
        <TaskListPanel
          title={listTitle}
          tasks={visibleTasks}
          today={today}
          onToggleTask={toggleTask}
          onSetDue={setTaskDue}
          onOpenTask={openTask}
          onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
          width={effectiveNoteListWidth}
          minWidth={MIN_NOTE_LIST_WIDTH}
          maxWidth={MAX_NOTE_LIST_WIDTH}
          onResize={setNoteListWidth}
        />
      ) : (
        <NoteListPanel
          title={listTitle}
          notes={visibleNotes}
          selectedId={selectedId}
          query={query}
          sort={sort}
          canRenameNotebook={filter.kind === 'notebook' && filter.id !== '.'}
          searchRef={searchInputRef}
          notebookById={(notebookId) => db.notebooks.find((book) => book.id === notebookId)}
          notebookColorFor={notebookColor}
          tagColor={tagColor}
          onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
          onNewNote={() => newNote()}
          onQueryChange={setQuery}
          onSortChange={setSort}
          onRenameNotebook={() => openEditModal('rename', listTitle)}
          onSelectNote={(noteId) => {
            setSelectedId(noteId);
            setNoteMenuOpen(false);
          }}
          width={effectiveNoteListWidth}
          minWidth={MIN_NOTE_LIST_WIDTH}
          maxWidth={MAX_NOTE_LIST_WIDTH}
          onResize={setNoteListWidth}
        />
      )}

      {filter.kind !== 'board' && filter.kind !== 'calendar' && filter.kind !== 'graph' && (
        <div className="editor-workspace">
          <div className={'editor-panes' + (splitDirection ? ' split-' + splitDirection : '')}>
            {panes.map((pane) => {
              const paneNote = pane.activeId ? notesById.get(pane.activeId) : null;
              const paneEditorRef = getEditorRef(pane.id);
              const paneBacklinks = paneNote ? wikiIndex.get(paneNote.id) || [] : [];
              return (
                <section
                  key={pane.id}
                  className={pane.id === activePaneId ? 'editor-pane-shell active' : 'editor-pane-shell'}
                  onMouseDown={() => setPaneLayout((current) => activatePane(current, pane.id))}
                  onFocusCapture={() => setPaneLayout((current) => activatePane(current, pane.id))}
                >
                  <TabBar
                    pane={pane}
                    notesById={notesById}
                    canSplit={panes.length < 2}
                    canClosePane={panes.length > 1}
                    onActivateTab={(paneId, noteId) =>
                      setPaneLayout((current) => activateTab(current, paneId, noteId))
                    }
                    onCloseTab={(paneId, noteId) =>
                      setPaneLayout((current) => closeTab(current, paneId, noteId))
                    }
                    onNewTab={() => {
                      setPaneLayout((current) => activatePane(current, pane.id));
                      newNote();
                    }}
                    onSplit={(direction) => splitPaneFrom(pane.id, direction)}
                    onClosePane={closePaneById}
                    onMoveTab={(fromPaneId, noteId, toPaneId, beforeId) =>
                      setPaneLayout((current) => moveTab(current, fromPaneId, noteId, toPaneId, beforeId))
                    }
                  />
                  <EditorPane
                    note={paneNote}
                    notebooks={db.notebooks}
                    mode={mode}
                    theme={theme}
                    saveStatus={saveStatus}
                    isMenuOpen={noteMenuOpen}
                    hasWorkspace={Boolean(workspace)}
                    vimEnabled={vimEnabled}
                    editorRef={paneEditorRef}
                    tagColor={tagColor}
                    onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
                    onToggleNoteList={() => setIsNoteListOpen((open) => !open)}
                    onPatch={(fields) => patchNoteById(paneNote?.id, fields)}
                    onSetMode={setMode}
                    onToggleMenu={() => setNoteMenuOpen((open) => !open)}
                    onDuplicate={() => duplicateSpecificNote(paneNote)}
                    onNewFromTemplate={() => {
                      setPaneLayout((current) => activatePane(current, pane.id));
                      openDailyNote();
                    }}
                    onExportMarkdown={() => exportNoteMarkdownFor(paneNote)}
                    onToggleTrash={() => {
                      if (!paneNote) return;
                      patchNoteById(paneNote.id, {trashed: !paneNote.trashed});
                      setNoteMenuOpen(false);
                    }}
                    onOpenTagEditor={() =>
                      openEditModal('tags', paneNote?.tags.join(', '), '', paneNote)
                    }
                    formatSelection={(before, after) =>
                      formatSelectionFor(paneNote?.id, paneEditorRef.current, before, after)
                    }
                    onNewNote={() => newNote()}
                    backlinks={paneBacklinks}
                    resolveWikiTarget={(target) => resolveWikiTarget(activeNotes, target)}
                    onOpenWikiLink={openWikiTarget}
                    onOpenBacklink={(noteId) => openNote(db.notes.find((candidate) => candidate.id === noteId))}
                    onPasteImage={pasteImageFile}
                    onTogglePreviewTask={(lineIndex, completed) => {
                      if (!paneNote) return;
                      updateTaskBody(paneNote.id, lineIndex, (body) =>
                        setTaskCompletedInBody(body, lineIndex, completed),
                      );
                    }}
                    onChangeNotebook={changeNoteNotebook}
                    onOpenHistory={() => {
                      setHistoryNoteId(paneNote?.id || null);
                      setHistoryOpen(true);
                    }}
                  />
                </section>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <div className="error-toast" role="alert">
          <span>{error}</span>
          <button
            onClick={() => {
              setError('');
              flush();
            }}
          >
            Retry save
          </button>
          <IconButton icon={X} label="Dismiss error" onClick={() => setError('')} />
        </div>
      )}

      {modal && (
        <EditModal
          mode={modal}
          value={modalValue}
          parentNotebook={modalParent}
          notebooks={db.notebooks}
          onChangeValue={setModalValue}
          onChangeParent={setModalParent}
          onSubmit={submitEditModal}
          onClose={() => setModal(null)}
          onClearTags={() => {
            patchNoteById(modalTarget?.id || selectedId, {tags: []});
            setModal(null);
          }}
        />
      )}

      {historyOpen && (notesById.get(historyNoteId) || note) && (
        <HistoryPanel
          note={notesById.get(historyNoteId) || note}
          onClose={() => {
            setHistoryOpen(false);
            setHistoryNoteId(null);
          }}
          onRestore={restoreHistoryFromVersion}
        />
      )}

      {quickSwitcherOpen && (
        <QuickSwitcher
          notes={db.notes}
          notebookById={(notebookId) => db.notebooks.find((book) => book.id === notebookId)}
          notebookColorFor={notebookColor}
          onSelect={openNote}
          onClose={() => setQuickSwitcherOpen(false)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          theme={theme}
          vimEnabled={vimEnabled}
          notebooks={db.notebooks}
          tags={settingsTags}
          tagColor={tagColor}
          notebookColor={notebookColor}
          onChangeTheme={setTheme}
          onToggleVim={setVimEnabled}
          onChangeNotebookColor={(notebookId, color) =>
            change((current) => ({
              ...current,
              notebooks: current.notebooks.map((book) =>
                book.id === notebookId ? {...book, color} : book,
              ),
            }))
          }
          onChangeTagColor={(tag, color) =>
            change((current) => ({...current, tagColors: {...current.tagColors, [tag]: color}}))
          }
          onImport={importMarkdownFromDialog}
          onExport={exportBackup}
          onRestore={() => restoreInputRef.current.click()}
          onClose={() => setSettingsOpen(false)}
          dailyFolder={dailyFolder}
          dailyTemplate={dailyTemplate}
          onChangeDailyFolder={setDailyFolder}
          onChangeDailyTemplate={setDailyTemplate}
        />
      )}

      <input
        hidden
        type="file"
        ref={importInputRef}
        multiple
        accept=".md,.markdown,.txt"
        onChange={importMarkdownFiles}
      />
      <input hidden type="file" ref={restoreInputRef} accept=".json" onChange={restoreBackup} />
    </div>
  );
}
