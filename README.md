# Folio

Folio is a local-first Markdown notes app for macOS. It can either manage its own note library or open an existing folder as a workspace, so your Markdown files stay where they are and remain editable in any other editor.

This is a personal project, not an official Inkdrop product.

## Features

- **Folder workspaces** — open any folder with the native picker; Markdown files and subfolders are loaded as notes and nested notebooks. Recently opened folders are remembered and the last workspace reopens on launch.
- **Direct file editing** — edits autosave straight back to the original `.md` files. New notes become plain Markdown files; new notebooks become directories.
- **Private library mode** — notes can also live in the app's own library, stored locally in the application data directory.
- **Markdown editor** — CodeMirror editor with syntax highlighting, GFM preview, split view, and a formatting toolbar.
- **Organisation** — nested notebooks, tags, statuses, pinning, search, sorting, and trash. Metadata for folder workspaces is stored separately from your Markdown files.
- **Backups** — import Markdown files, export a note or the whole library as Markdown/JSON, and restore a JSON backup.
- **Themes** — warm, paper, graphite, Nord, and forest palettes.
- **Collapsible panels** — the navigation sidebar and note list can be hidden independently.
- **Conflict protection** — saves carry a revision header, so a stale tab cannot overwrite newer edits.

Keyboard shortcuts: `Cmd/Ctrl+N` new note, `Cmd/Ctrl+K` search, `Cmd/Ctrl+E` cycle editor modes, `Cmd/Ctrl+S` save now.

## Technology

- Electron 45 (sandboxed renderer, no Node integration)
- Node HTTP server with a small JSON/filesystem API
- React 19 + Vite 6
- CodeMirror 6, react-markdown, remark-gfm, rehype-highlight
- lucide-react icons
- Playwright for end-to-end tests, electron-builder for packaging

## Requirements

Node.js 20 or newer and npm.

## Installation

```sh
npm install
```

## Development

```sh
npm run dev     # Vite dev server on 127.0.0.1:5173
npm start       # API/server on 127.0.0.1:4317
```

Run both while developing; Vite proxies `/api` requests to the backend. To use the built renderer with the local server:

```sh
npm run build
npm start       # http://127.0.0.1:4317
```

To run the packaged Electron shell against a local build:

```sh
npm run desktop
```

## Build

```sh
npm run build      # build the renderer into dist/
npm run build:mac  # build and package release/mac-arm64/Folio.app
```

## Tests

```sh
npm test           # server and storage tests (node:test)
npm run test:e2e   # Playwright browser tests
```

The end-to-end tests need a Chromium install (`npx playwright install chromium`) and an isolated temporary library. `scripts/desktop-smoke.mjs` exercises the packaged app with a temporary user data directory.

## Project structure

```text
electron/main.cjs      Electron main process: window, menu, folder picker, lifecycle
server.mjs             HTTP API: library persistence, workspace scanning, static files
index.html             Vite entry point
src/main.jsx           React app: notes, workspaces, sidebar, editor shell
src/Editor.jsx         CodeMirror editor wrapper
src/style.css          Application styles and themes
build/                 App icon source and rendered PNG
e2e/                   Playwright browser tests
test/server.test.mjs   Server tests
scripts/               Manual smoke tests
```

## Data and configuration

- Desktop app data lives in `~/Library/Application Support/Folio` (override with `FOLIO_USER_DATA`).
- In library mode notes are saved to `library.json`; in workspace mode only per-folder metadata is stored there. Markdown files are read and written in place.
- Optional environment variables: `DATA_DIR` (data directory), `PORT` (server port, default 4317), `FOLIO_USER_DATA` (Electron user data directory).
- There is no account, sync, or encryption. Anyone with access to the files can read the notes.
