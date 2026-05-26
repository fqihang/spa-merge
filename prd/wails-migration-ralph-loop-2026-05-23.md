# Wails Migration Ralph Loop - 2026-05-23

## Goal

Move SPA toward Wails + Go without changing product behavior. Wails + Go is now the active desktop-shell architecture; the first formal loop is still shell parity only around the existing React renderer and TypeScript local core.

## Rules

- Do not create a separate Wails product demo UI.
- Do not reintroduce left/right split layouts for tab pages.
- Do not change product naming, navigation order, artifact taxonomy, Topic behavior, AI Compile behavior, or persisted data semantics.
- Electron is legacy/frozen compatibility code. Do not dual-maintain shell behavior across Electron and Wails; future shell changes should target Wails + Go unless the user explicitly asks for an Electron-specific hotfix, rollback, or removal.
- Run `npm run shell:guard` before closing shell work; `npm run wails:verify` includes this guard.

## Loop 1 Scope

- Add `wails/` as the formal Go/Wails shell.
- Package the existing `dist/renderer` output into Wails.
- Add a renderer shell bridge compatible with `window.poa`.
- Start or reuse the existing local TS core from Wails.
- Verify first-screen data loading and representative UI parity.

## Verified In This Loop

- `npm run typecheck`
- `npm run test:unit`
- `go test ./...` inside `wails/`
- `npm run wails:build`
- `npm run wails:doctor`
- `npm run wails:smoke`
- `npm run wails:verify`
- Manual Wails app smoke:
  - Inbox first-screen loads existing Leads without manual refresh.
  - Topics list uses the existing list-first page.
  - Ideas list opens the existing Idea detail surface.
  - Follow-up, Badcase, Goodcase, and Verification tabs open as full list pages, with create opening a dedicated page.
  - Whiteboard and Agent Chat/Settings load inside the same product shell.
  - Explicit Clipboard action can read text through the Wails bridge without saving unless the user confirms.
  - Focus/quick-capture shortcut opens the existing New Lead surface and shows the clipboard confirmation prompt.
  - Closing the Wails window hides it; launching a second instance restores and focuses the existing window.
  - `Command+Q` quits the Wails app and terminates the spawned TypeScript core process group.

## Completion Assessment

Loop 1 is complete as a formal Wails shell parity refactor. The migration now has a production-shaped Wails app skeleton on `main`, a stable build command, a renderer bridge that preserves current UI/API assumptions, lifecycle cleanup for the spawned local core, and automated Go tests for shell helper behavior.

This does not mean the full Wails + Go migration is complete. The product can now be evaluated in Wails without maintaining a separate demo UI, and future shell iterations should continue in Wails + Go rather than keeping Electron behavior in parallel.

Product-change audit:

- Renderer product modules were not changed; only `src/renderer/main.tsx` imports the Wails bridge.
- Artifact modules, Topic behavior, AI Compile behavior, data schemas, and list/detail/create UX were not modified.
- The Wails shell packages the same React renderer output that Electron uses.

## Loop 2 Progress

- Added an automated macOS Wails parity smoke command. It builds Wails, launches the packaged app on an isolated API port, waits for `/health`, probes representative API endpoints, lets a smoke-only Wails env trigger `runtime.Quit`, and verifies the Wails app plus spawned TypeScript core process are gone.
- Added Go-side shell contract tests for the Wails SPA menu, including Quick Capture, Open SPA, Quit SPA, and the `Cmd/Ctrl+Shift+Space` Quick Capture accelerator.

## Loop 3 Progress

- Added `npm run wails:verify` as the single local gate for Wails shell refactor work. It runs the shell boundary guard, TypeScript typecheck, Vitest unit tests, Wails Go tests, Wails Go race tests, the packaged Wails parity smoke, and `git diff --check`.
- Hardened Wails local-core lifecycle management so the spawned TypeScript core process handle is protected across startup, shutdown, and process-exit callbacks, and the core is cleaned up if Wails initialization exits early.
- Expanded the packaged Wails parity smoke to probe the current `/topics` product API in addition to the legacy-compatible `/projects` endpoint.
- The gate intentionally verifies technical shell parity, architecture boundary, and patch hygiene. Remaining tray, global shortcut, and image clipboard gaps should be solved in Wails + Go rather than mirrored back into Electron.

## Remaining Parity Gaps

- Wails tray/menu-bar presence is not yet equivalent to Electron tray.
- Wails global shortcut parity for `CommandOrControl+Shift+Space` is not yet proven.
- Wails clipboard support currently covers text/link/document-style text references; screenshot/image clipboard capture still requires native work.
- Wails still launches the TypeScript core process. Moving the local core itself to Go should be a later loop after the API/domain seams are stable.
