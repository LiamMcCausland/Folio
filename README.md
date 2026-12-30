<p align="center">
  <img src="docs/assets/banner.svg" alt="Folio — a local-first Markdown workspace" width="100%">
</p>

<h1 align="center">Folio</h1>

<p align="center">
  <em>Your space to think. A local-first Markdown workspace that opens the folders you already have.</em>
</p>

<p align="center">
  <a href="https://github.com/LiamMcCausland/Folio/releases/latest"><img alt="Latest release" src="https://img.shields.io/badge/release-v1.0.0-8B5CF6?style=for-the-badge"></a>
  <img alt="macOS" src="https://img.shields.io/badge/macOS-arm64-000000?style=for-the-badge&logo=apple&logoColor=white">
  <img alt="Electron 45" src="https://img.shields.io/badge/Electron%2045-47848F?style=for-the-badge&logo=electron&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React%2019-61DAFB?style=for-the-badge&logo=react&logoColor=black">
  <img alt="Vite 6" src="https://img.shields.io/badge/Vite%206-646CFF?style=for-the-badge&logo=vite&logoColor=white">
  <img alt="CodeMirror 6" src="https://img.shields.io/badge/CodeMirror%206-1E88E5?style=for-the-badge">
</p>

---

## Overview

Folio is a desktop Markdown notes app for people who keep their notes as plain files. Open any folder and Folio treats it as a workspace: Markdown files become notes, subdirectories become nested notebooks, and every edit is written straight back to the original `.md` file. No account, no sync service, no proprietary format.

A self-contained local library is also available for notes that don't belong to a folder. Workspace metadata (tags, statuses, pins, trash) is stored separately in the app's data directory, so your Markdown stays clean and portable.

## Application preview

<p align="center">
  <img src="docs/assets/screenshots/main-interface.png" alt="Folio main window with sidebar, note list and split Markdown editor" width="100%">
  <br>
  <sub>Split Markdown source and live preview, with notebooks, tags and statuses in the sidebar.</sub>
</p>

<table>
  <tr>
    <td width="50%">
      <img src="docs/assets/screenshots/workspace-switcher.png" alt="Workspace switcher in the sidebar footer" width="100%">
      <br>
      <sub>Switch between opened folders or return to the local library.</sub>
    </td>
    <td width="50%">
      <img src="docs/assets/screenshots/focused-editor.png" alt="Editor with the note list collapsed" width="100%">
      <br>
      <sub>Collapse or resize either side panel to give the editor more room.</sub>
    </td>
  </tr>
</table>

## Key features

- **Folder workspaces** — open any directory with the native macOS picker. Markdown files and subdirectories are loaded automatically; recent folders and the last workspace reopen on launch.
- **Edits in place** — changes go directly to the source `.md` files. New notes become plain Markdown files; new notebooks become directories. Files are never moved or reorganised.
- **Local library mode** — keep notes inside the app when they don't belong to a folder, and switch modes from the same sidebar.
- **Four editor modes** — Markdown source, split preview, full preview, and a WYSIWYG-style **Live preview** that hides Markdown markers and styles headings, quotes, emphasis, links, code fences and math inline.
- **Code and diagrams** — fenced code blocks are highlighted with language grammars; ```mermaid blocks render as diagrams; images render through a sandboxed workspace endpoint.
- **Math** — KaTeX support for inline `$…$` and block `$$…$$` expressions, in both Live preview and rendered preview.
- **Vim keybindings** — optional normal/insert/visual motions, available in every editing mode and toggled from Settings.
- **Organisation** — nested notebooks, tags, statuses, pinning, search, sorting and trash, with collapse/expand-all notebook controls.
- **Flexible layout** — draggable sidebar and note list widths, either panel can be hidden, and the editor adapts to narrow windows.
- **Tabs & split panes** — open notes in tabs (close with × or middle-click, drag to reorder or move between panes), split the editor right/down, close a pane, and restore the whole tab/pane layout between launches.
- **Five themes** — warm charcoal, paper, graphite, Nord and forest.
- **Conflict-safe autosave** — revision-checked saves prevent a stale window from overwriting newer edits.
- **Tasks** — checkbox tasks with `📅 YYYY-MM-DD` / `due:: YYYY-MM-DD` due dates, sidebar Today/Overdue/Upcoming views, date pickers, and interactive preview checkboxes.
- **Daily notes & templates** — open or create today's journal note (or any date from the Calendar) from a template with `{{date}}`, `{{time}}`, `{{title}}`, `{{yesterday}}` and `{{tomorrow}}` variables.
- **Calendar** — month view of dated notes and tasks; click a day to open or create its daily note. Shortcut: `Cmd/Ctrl+Shift+C`.
- **Graph view** — interactive force-directed graph of notes and wiki links with drag, pan, zoom, search highlighting and isolated-note toggle. Shortcut: `Cmd/Ctrl+G`.
- **Version history** — automatic local snapshots per note with a timeline, line diff against current content, and one-click restore. Snapshots live in app data, never in your workspace.
- **Board** — kanban columns over note statuses with drag-and-drop and tag filtering.
- **Properties** — edit YAML frontmatter in a form; frontmatter is hidden from the preview.
- **Wiki links, backlinks & quick switcher** — `[[Note]]`, `[[Note|alias]]`, `![[image.png]]` embeds, a backlinks panel and `Cmd/Ctrl+P` jump box.
- **File management** — right-click notes/folders in the sidebar to rename, duplicate or delete; File → Import Markdown… / Export for moving notes in and out.
- **Backups** — import Markdown, export a note or the whole library, and restore JSON backups.
- **Persistent state** — vim toggle, editor mode, theme, open note and panel layout are restored between launches.
- **Private by design** — the local server binds to `127.0.0.1` with a per-launch token, the renderer is sandboxed, and there is no telemetry.

Keyboard shortcuts: `Cmd/Ctrl+N` new note · `Cmd/Ctrl+K` search · `Cmd/Ctrl+P` quick switcher · `Cmd/Ctrl+1` all notes · `Cmd/Ctrl+2` pinned · `Cmd/Ctrl+3` board · `Cmd/Ctrl+Shift+C` calendar · `Cmd/Ctrl+G` graph · `Cmd/Ctrl+Shift+D` daily note · `Cmd/Ctrl+E` cycle editor modes · `Cmd/Ctrl+S` save now.

## Technology stack

| Layer | Choice |
| --- | --- |
| Desktop shell | Electron 45 with a sandboxed renderer |
| Backend | Node HTTP server with a small JSON/filesystem API |
| UI | React 19 and Vite 6 |
| Editor | CodeMirror 6, `@replit/codemirror-vim` |
| Markdown | react-markdown, remark-gfm, remark-math, rehype-highlight, rehype-katex |
| Diagrams and math | Mermaid and KaTeX |
| Icons | lucide-react |
| Testing | node:test and Playwright |
| Packaging | electron-builder |

## Installation

Download the latest build from [Releases](https://github.com/LiamMcCausland/Folio/releases/latest):

- `Folio-1.0.0-arm64.dmg` — installer (Apple silicon)
- `Folio-1.0.0-arm64.app.zip` — zipped app bundle

The build is unsigned, so on first launch right-click the app and choose **Open** (or allow it in System Settings → Privacy & Security).

## Development

Requires Node.js 20 or newer.

```bash
git clone git@github.com:LiamMcCausland/Folio.git
cd Folio
npm install
```

Run the API server and Vite together:

```bash
npm start   # server on 127.0.0.1:4317
npm run dev # Vite dev server, proxies /api to the backend
```

To use the built renderer without Vite:

```bash
npm run build
npm start       # http://127.0.0.1:4317
npm run desktop # build, then launch the Electron shell
```

Run the tests with:

```bash
npm test          # server and storage tests
npm run test:e2e  # Playwright browser tests
```

## Building for macOS, Linux and Windows

```bash
# macOS
npm run build:mac                                  # unpacked app in release/mac-arm64
npx electron-builder --mac dmg zip --arm64         # DMG and ZIP installers

# Linux (AppImage and tar.gz; host architecture by default)
npm run build:linux
npm run build:linux:dir                            # unpacked folder for a quick check
npm run build:linux:x64                            # force x64 (also :arm64)

# Windows (NSIS installer and zip; host architecture by default)
npm run build:win
npm run build:win:dir                              # unpacked folder for a quick check
npm run build:win:x64                              # force x64 (also :arm64)
```

Builds are unsigned; distribute them only to people who are comfortable opening an unsigned app.

Electron targets are best built on their own OS (or in CI). Cross-building Windows from macOS/Linux requires Wine for installer metadata/signing; use a Windows machine or CI runner if Wine is not installed. Linux packages are emitted into `release/` alongside the desktop entry and icon; Windows builds use `build/icon.ico` and Linux/macOS use `build/icon.png`.

On Linux the window uses the native window-control overlay (same 30px drag strip as Windows); on macOS it keeps the traffic lights. The application menu adapts per platform.

## Project structure

```text
electron/
  main.cjs             Electron main process: lifecycle, window, menu, picker IPC
  preload.cjs          Minimal contextBridge API exposed to the renderer
  ipcChannels.cjs      Shared IPC channel names
server.mjs             HTTP API: library persistence, workspace scanning, static files
index.html             Vite entry point
src/
  main.jsx             Renderer entry point
  app/App.jsx          Application shell and shared state
  components/          Reusable UI primitives (icon button, panel resize handle)
  features/
    editor/            CodeMirror editor, live preview, Markdown preview, Mermaid
    notes/             Note list, cards, filtering
    sidebar/           Navigation sidebar and workspace switcher
    settings/          Settings modal
    modals/            Notebook/tag modal
  hooks/useLibrary.js  Library loading and autosave hook
  shared/              API client, constants, seed data, UI helpers
  styles/app.css       Application styles and themes
build/                 App icon source and rendered PNG
docs/assets/           Banner and screenshots used by this README
e2e/                   Playwright end-to-end tests
test/                  Server and storage tests
scripts/               Manual desktop smoke test
```

## Data and privacy

The desktop app stores its data in the OS user-data directory (`~/Library/Application Support/Folio` on macOS, `%APPDATA%\Folio` on Windows, `~/.config/Folio` on Linux; override with `FOLIO_USER_DATA`). Library mode persists notes to `library.json`; workspace mode reads and writes your Markdown files in place and keeps only metadata and UI state in the app data directory. Notes are stored unencrypted; anyone with access to those files can read them.

## License

No license has been added to this repository yet. Add one before distributing or accepting contributions.
