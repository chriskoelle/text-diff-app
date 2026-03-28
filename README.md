# TextDiff

A lightweight macOS text diff app built with [Tauri v2](https://v2.tauri.app/) and [Monaco Editor](https://microsoft.github.io/monaco-editor/). Compare two blocks of text or code with git-style diff visualization, launchable from Spotlight search.

![TextDiff dark mode](assets/screenshot-dark.png)

![TextDiff light mode](assets/screenshot-light.png)

## Features

- **Side-by-side diff** with synchronized scrolling and character-level change highlighting
- **Read-only inline diff** view for compact review
- **Auto language detection** from pasted content (JSON, HTML, Python, Ruby, TypeScript, etc.)
- **Syntax highlighting** for 20+ languages via Monaco Editor
- **Dark/light mode** with system, dark, and light options
- **Settings popover** with ignore whitespace and word wrap toggles
- **File drag-and-drop** — drop files onto either pane, or drop two files at once
- **Keyboard shortcuts**: Cmd+D (toggle view), Cmd+Shift+S (swap), Cmd+1/2 (focus panes), Escape (exit editor)
- **Diff stats** showing additions and deletions

## Development

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://www.rust-lang.org/tools/install) (1.86+)
- macOS with Xcode Command Line Tools

### Run in dev mode

```sh
npm install
npm run tauri dev
```

### Build the app

```sh
npm run tauri build
```

The built `.app` bundle will be at `src-tauri/target/release/bundle/macos/TextDiff.app`. Copy it to `/Applications` to make it searchable via Spotlight.

## Project Structure

```
src/                  # Frontend (TypeScript)
├── main.ts           # App entry point, toolbar wiring, shortcuts
├── diff-editor.ts    # Monaco diff editor wrapper
├── detect-language.ts # Auto language detection from content/filenames
└── styles.css        # Layout and theming
src-tauri/            # Backend (Rust/Tauri)
├── tauri.conf.json   # App config (name, window, bundle)
└── src/              # Minimal Tauri boilerplate
```
