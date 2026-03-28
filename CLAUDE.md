# CLAUDE.md

## Project Overview

TextDiff is a macOS desktop app for comparing two blocks of text/code. Built with Tauri v2 (Rust backend, native WebView) and Monaco Editor (VS Code's editor component).

## Tech Stack

- **Frontend**: TypeScript, Vite, Monaco Editor
- **Backend**: Rust, Tauri v2
- **No frontend framework** — vanilla TypeScript with direct DOM manipulation

## Build & Run

```sh
npm install              # Install frontend dependencies
npm run tauri dev        # Dev mode with hot reload
npm run tauri build      # Production .app bundle
npx tsc --noEmit         # Type check without emitting
```

## Architecture Notes

- The app uses Monaco's `createDiffEditor` — a single component that handles both editor panes and diff computation
- Side-by-side mode: both panes are editable
- Inline mode: read-only (toggled via `originalEditable` and `readOnly` options)
- Language auto-detection runs on content change (debounced 300ms) when in "Auto Detect" mode; manually selecting a language disables it; clearing resets to auto-detect
- App always starts in split view with auto-detect enabled; no view mode persistence
- Settings menu uses the HTML Popover API with CSS anchor positioning
- Theme toggle (System/Dark/Light) sets `data-theme` attribute on body and Monaco theme; light CSS uses `body[data-theme="light"]` selectors
- All Monaco language services are disabled (hover, suggestions, diagnostics, code lens, lightbulb)
- File drag-and-drop uses Tauri's native drag-drop events + `tauri-plugin-fs` to read files; drops are disabled in inline mode
- Placeholder text is positioned dynamically via `getBoundingClientRect` on Monaco's editor DOM nodes, with a MutationObserver tracking split handle resizes
- Toast notifications for non-modal feedback (e.g., drop rejected in inline mode)
- Rust backend is minimal boilerplate — all logic lives in the frontend

## Dependencies

- **npm**: `monaco-editor`, `@tauri-apps/api`, `@tauri-apps/plugin-fs`
- **Rust**: `tauri`, `tauri-plugin-fs`, `serde`, `serde_json`

## Dependency Compatibility

Rust 1.86 is installed. The following crates are pinned to compatible versions in Cargo.lock:
- `serde_with` pinned to 3.12.0 (latest requires Rust 1.88)
- `time` pinned to 0.3.36 (latest requires Rust 1.88)

If Rust is updated to 1.88+, these pins can be removed by deleting `Cargo.lock` and running `cargo update` in `src-tauri/`.
