<p align="center">
  <img src="docs/assets/banner.svg" alt="Folio — a local-first Markdown workspace" width="100%">
</p>

<h1 align="center">Folio</h1>

<p align="center">
  <em>Your space to think. A local-first Markdown workspace that opens the folders you already have.</em>
</p>

<p align="center">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black">
  <img alt="Electron 45" src="https://img.shields.io/badge/Electron%2045-47848F?style=for-the-badge&logo=electron&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React%2019-61DAFB?style=for-the-badge&logo=react&logoColor=black">
  <img alt="Vite 6" src="https://img.shields.io/badge/Vite%206-646CFF?style=for-the-badge&logo=vite&logoColor=white">
  <img alt="CodeMirror 6" src="https://img.shields.io/badge/CodeMirror%206-1E88E5?style=for-the-badge">
  <img alt="macOS" src="https://img.shields.io/badge/macOS-000000?style=for-the-badge&logo=apple&logoColor=white">
  <img alt="Version 1.0.0" src="https://img.shields.io/badge/version-1.0.0-8B5CF6?style=for-the-badge">
  <img alt="Status: active" src="https://img.shields.io/badge/status-active-2EA043?style=for-the-badge">
</p>

---

## Overview

Folio is a desktop Markdown notes app built for people who keep their notes as plain files. Open any folder and Folio treats it as a workspace: Markdown files become notes, subdirectories become nested notebooks, and everything you edit is written straight back to the original `.md` files. No account, no sync service, no proprietary format.

It also ships with a self-contained local library for notes that don't belong to a folder yet. Workspace metadata (tags, statuses, pins, trash) lives alongside the app's data, so your Markdown stays clean and readable in any other editor.

## Application preview

<p align="center">
  <img src="docs/assets/screenshots/main-interface.png" alt="Folio main window with sidebar, note list and split Markdown editor" width="100%">
  <br>
  <sub>Split editor and live preview, with notebooks, tags and statuses in the sidebar.</sub>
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
      <sub>Collapse either side panel to give the editor more room.</sub>
    </td>
  </tr>
</table>

## Key features

- **Folder workspaces** — open any directory with the native macOS picker. Markdown files and subfolders are loaded automatically, and the last workspace reopens on launch.
- **Edits in place** — changes are written directly to the source `.md` files. New notes become plain Markdown files; new notebooks become directories.
- **Markdown editor** — CodeMirror 6 with syntax highlighting, GFM preview, split view and a formatting toolbar.
- **Live preview** — a WYSIWYG-ish editing mode that hides Markdown markers and styles headings, quotes, emphasis, syntax-highlighted code fences and KaTeX math (`$inline<p align="center">
  <img src="docs/assets/banner.svg" alt="Folio — a local-first Markdown workspace" width="100%">
</p>

<h1 align="center">Folio</h1>

<p align="center">
  <em>Your space to think. A local-first Markdown workspace that opens the folders you already have.</em>
</p>

<p align="center">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black">
  <img alt="Electron 45" src="https://img.shields.io/badge/Electron%2045-47848F?style=for-the-badge&logo=electron&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React%2019-61DAFB?style=for-the-badge&logo=react&logoColor=black">
  <img alt="Vite 6" src="https://img.shields.io/badge/Vite%206-646CFF?style=for-the-badge&logo=vite&logoColor=white">
  <img alt="CodeMirror 6" src="https://img.shields.io/badge/CodeMirror%206-1E88E5?style=for-the-badge">
  <img alt="macOS" src="https://img.shields.io/badge/macOS-000000?style=for-the-badge&logo=apple&logoColor=white">
  <img alt="Version 1.0.0" src="https://img.shields.io/badge/version-1.0.0-8B5CF6?style=for-the-badge">
  <img alt="Status: active" src="https://img.shields.io/badge/status-active-2EA043?style=for-the-badge">
</p>

---

## Overview

Folio is a desktop Markdown notes app built for people who keep their notes as plain files. Open any folder and Folio treats it as a workspace: Markdown files become notes, subdirectories become nested notebooks, and everything you edit is written straight back to the original `.md` files. No account, no sync service, no proprietary format.

It also ships with a self-contained local library for notes that don't belong to a folder yet. Workspace metadata (tags, statuses, pins, trash) lives alongside the app's data, so your Markdown stays clean and readable in any other editor.

## Application preview

<p align="center">
  <img src="docs/assets/screenshots/main-interface.png" alt="Folio main window with sidebar, note list and split Markdown editor" width="100%">
  <br>
  <sub>Split editor and live preview, with notebooks, tags and statuses in the sidebar.</sub>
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
      <sub>Collapse either side panel to give the editor more room.</sub>
    </td>
  </tr>
</table>

## Key features

- **Folder workspaces** — open any directory with the native macOS picker. Markdown files and subfolders are loaded automatically, and the last workspace reopens on launch.
- **Edits in place** — changes are written directly to the source `.md` files. New notes become plain Markdown files; new notebooks become directories.
- **Markdown editor** — CodeMirror 6 with syntax highlighting, GFM preview, split view and a formatting toolbar.
 / `$block$`) in place.
- **Vim keybindings** — optional normal/insert/visual motions in the editor, toggled from Settings, active in every editing mode.
- **Organisation** — nested notebooks, tags, statuses, pinning, search, sorting and trash.
- **Local library** — keep notes inside the app when they don't belong to a folder; switch between modes from the same sidebar.
- **Backups** — import Markdown, export a note or the whole library, and restore JSON backups.
- **Themes** — warm charcoal, paper, graphite, Nord and forest palettes.
- **Conflict protection** — revision-checked saves stop a stale window from overwriting newer edits.
- **Private by design** — the server binds to `127.0.0.1`, the renderer is sandboxed, and there is no telemetry.

Keyboard shortcuts: `Cmd/Ctrl+N` new note · `Cmd/Ctrl+K` search · `Cmd/Ctrl+E` cycle editor modes · `Cmd/Ctrl+S` save now.

## Technology stack

| Layer | Choice |
| --- | --- |
| Desktop shell | Electron 45 with a sandboxed renderer |
| Backend | Node HTTP server with a small JSON/filesystem API |
| UI | React 19 and Vite 6 |
| Editor | CodeMirror 6 |
| Markdown | react-markdown, remark-gfm, rehype-highlight |
| Icons | lucide-react |
| Testing | node:test and Playwright |
| Packaging | electron-builder |

## Installation

Requires Node.js 20 or newer.

```bash
git clone <repository-url>
cd folio
npm install
```

## Development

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

Run the test suites with:

```bash
npm test          # server and storage tests
npm run test:e2e  # Playwright browser tests
```

## Building for macOS

```bash
npm run build:mac
```

The packaged app is written to `release/mac-arm64/Folio.app`. The build is unsigned; distribute it only to people who are comfortable opening an unsigned app.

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
  components/          Reusable UI primitives
  features/
    editor/            CodeMirror editor, Markdown preview, Mermaid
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

Data notes: the desktop app stores its data in `~/Library/Application Support/Folio` (override with `FOLIO_USER_DATA`). Library mode persists to `library.json`; workspace mode reads and writes your Markdown files in place and keeps only metadata in the app data directory.

## License

No license has been added to this repository yet. It is a private project; add a license before distributing or accepting contributions.
