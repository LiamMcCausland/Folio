# Folio 1.1.0

Folio is a local-first Markdown workspace for macOS, Windows and Linux. Open any folder and edit its Markdown files in place — no import, no account, no sync service, no proprietary format.

This release brings Folio to three desktop platforms and adds a large set of native, no-plugin features.

## Downloads

### macOS (unsigned)
- **[`Folio-1.1.0-mac-arm64.dmg`](https://github.com/LiamMcCausland/Folio/releases/download/v1.1.0/Folio-1.1.0-mac-arm64.dmg)** — installer for Apple silicon
- **[`Folio-1.1.0-mac-x64.dmg`](https://github.com/LiamMcCausland/Folio/releases/download/v1.1.0/Folio-1.1.0-mac-x64.dmg)** — installer for Intel Macs
- **[`Folio-1.1.0-mac-arm64.zip`](https://github.com/LiamMcCausland/Folio/releases/download/v1.1.0/Folio-1.1.0-mac-arm64.zip)** — zipped app bundle (Apple silicon)
- **[`Folio-1.1.0-mac-x64.zip`](https://github.com/LiamMcCausland/Folio/releases/download/v1.1.0/Folio-1.1.0-mac-x64.zip)** — zipped app bundle (Intel)

Open the DMG and drag **Folio** to Applications. Builds are unsigned: on first launch right-click the app → **Open** (or allow it in System Settings → Privacy & Security).

### Windows (unsigned)
- **[`Folio-Setup-1.1.0-x64.exe`](https://github.com/LiamMcCausland/Folio/releases/download/v1.1.0/Folio-Setup-1.1.0-x64.exe)** — assisted NSIS installer
- **[`Folio-1.1.0-win-x64.zip`](https://github.com/LiamMcCausland/Folio/releases/download/v1.1.0/Folio-1.1.0-win-x64.zip)** — portable zip

Run the installer, or unzip the portable build and launch `Folio.exe`. If SmartScreen warns, choose **More info → Run anyway**.

### Linux (x64, unsigned)
- **[`Folio-1.1.0-linux-x64.AppImage`](https://github.com/LiamMcCausland/Folio/releases/download/v1.1.0/Folio-1.1.0-linux-x64.AppImage)** — portable AppImage
- **[`Folio-1.1.0-linux-x64.tar.gz`](https://github.com/LiamMcCausland/Folio/releases/download/v1.1.0/Folio-1.1.0-linux-x64.tar.gz)** — unpacked archive

```bash
chmod +x Folio-1.1.0-linux-x64.AppImage
./Folio-1.1.0-linux-x64.AppImage
```

If FUSE is unavailable, run the AppImage with `--appimage-extract-and-run`.

## What's new since 1.0.0

### Native no-plugin essentials
- **Wiki links, backlinks & quick switcher** — `[[Note]]`, `[[Note|alias]]`, `[[Note#heading]]`, a Backlinks panel, and `Cmd/Ctrl+P` fuzzy note jump box.
- **Tasks** — checkbox tasks with `📅 YYYY-MM-DD` or `due:: YYYY-MM-DD`; sidebar Today, Overdue, Upcoming and All open tasks views; date pickers; interactive checkboxes in preview.
- **Daily notes & templates** — open/create today's journal note or any date from the Calendar, using templates with `{{date}}`, `{{date:dddd, MMMM D, YYYY}}`, `{{time}}`, `{{title}}`, `{{yesterday}}` and `{{tomorrow}}`.
- **Frontmatter properties form** — edit YAML frontmatter in a form (scalars, booleans, arrays); raw frontmatter is hidden from previews and note cards.
- **Board** — kanban columns over note statuses with drag-and-drop and tag filtering.
- **Calendar** — month view of dated notes and tasks; click a day to open or create its daily note.
- **Graph view** — interactive force-directed graph of notes and wiki links with drag, pan, zoom, search highlighting, isolated-note toggle and gentle initial layout.

### Editor workflow
- **Tabs & split panes** — open notes in tabs, close with × or middle-click, drag to reorder or move between panes; split right/down; close a pane; restore the tab/pane layout between launches.
- **Version history** — automatic per-note snapshots stored in app data (never your workspace), with a timeline view, line diff against current content and one-click restore. Snapshots follow rename/move/delete operations.
- **Obsidian image compatibility** — `![[Pasted image.png]]` embeds render in preview and Live preview, resolved by filename across the workspace.
- **Clipboard image paste** — paste copied images directly into the editor; they are saved under `<workspace>/pictures/` (created automatically) and embedded as `![[Pasted image YYYYMMDDHHmmss.png]]`.

### File management & menus
- **Sidebar file tree** — shows all Markdown files with filename-based titles, expand/collapse folders, and collapse/expand all.
- **Right-click menus** — rename, duplicate, delete, open, and new note/notebook in folder for notes and folders in the sidebar; workspace operations affect real files and metadata.
- **File menu** — New Note, New Daily Note, Quick Switcher, Open Folder, Import Markdown… (native multi-file picker, `Cmd/Ctrl+Shift+I`), Export Current Note as Markdown, Export Backup (JSON).
- **Real notebook moves** — changing a note's notebook moves the underlying `.md` file; renaming notebooks renames the directory.

### Shortcuts & looks
- Sidebar shortcuts: `Cmd/Ctrl+1` All notes, `Cmd/Ctrl+2` Pinned notes, `Cmd/Ctrl+3` Board, `Cmd/Ctrl+Shift+C` Calendar, `Cmd/Ctrl+G` Graph, `Cmd/Ctrl+Shift+D` Daily note.
- Cleaner titlebar/header spacing, workspace-initial avatar, single status dot, and shortcut hints in the sidebar.
- Settings shortcut list and README updated; README screenshots refreshed from the latest UI.

### Cross-platform release
- **macOS** — DMG and ZIP installers for Apple silicon and Intel.
- **Windows** — NSIS installer and portable zip for x64, with platform-appropriate application menu and window controls.
- **Linux** — AppImage and tar.gz for x64, with desktop entry/icon and WM class synced via `desktopName`.
- Version bumped to **1.1.0**; workspace Markdown remains fully compatible with Obsidian and other plain-file tools, and existing libraries/workspaces continue to work.

## Notes
- Builds are **unsigned**; OS warnings are expected.
- Workspace metadata, UI state and version-history snapshots are stored in the app data directory, not in your Markdown folder.
- No license has been added to the repository yet.
