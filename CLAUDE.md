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
- Language auto-detection runs on every content change when in "Auto Detect" mode; manually selecting a language disables it
- User preferences (language, view mode) persist in localStorage
- Rust backend is minimal boilerplate — all logic lives in the frontend

## Dependency Compatibility

Rust 1.86 is installed. The following crates are pinned to compatible versions in Cargo.lock:
- `serde_with` pinned to 3.12.0 (latest requires Rust 1.88)
- `time` pinned to 0.3.36 (latest requires Rust 1.88)

If Rust is updated to 1.88+, these pins can be removed by deleting `Cargo.lock` and running `cargo update` in `src-tauri/`.
