## Context

The SPA dev stack has three moving parts:

- Vite renderer on `127.0.0.1:5173`.
- SPA core API on `127.0.0.1:37621`.
- A wrapped macOS Electron app at `.tmp/SPA.app` launched by `scripts/run-spa-electron.cjs`.

The Electron main process currently loads `http://127.0.0.1:5173` directly. If an old Vite process owns `5173`, a new `npm run dev` can silently start Vite on another port and Electron still loads the old server. The core process has a similar issue: an open `37621` port is treated as sufficient even when it belongs to an old SPA core process.

## Goals / Non-Goals

**Goals:**

- Give the developer one safe diagnostic command.
- Give the developer one targeted cleanup command.
- Give the developer one clean-start command.
- Prevent silent Vite port drift during normal `npm run dev`.

**Non-Goals:**

- Build a production updater or crash recovery system.
- Kill unrelated Electron or Node applications.
- Change packaged SPA behavior.
- Redesign the core health protocol in this change.

## Decisions

1. Implement a Node script instead of shell snippets.

   Node can inspect `ps`, `pgrep`, and `lsof` output while keeping the matching logic in versioned code. This is easier to review than ad hoc terminal commands.

2. Match only workspace-specific processes.

   Cleanup targets command lines containing this repository path and one of the known SPA dev process markers: `.tmp/SPA.app`, `scripts/run-spa-electron.cjs`, Vite on the repo, or `src/core/server.ts`.

3. Use dry-run as the default diagnostic safety valve.

   `dev:doctor` never kills. `dev:clean -- --dry-run` shows what would be killed. `dev:clean` kills only matched targets.

4. Make Vite strict on port `5173`.

   This avoids the most confusing failure mode: a fresh Vite server on `5174` while Electron loads stale `5173`.

5. Keep `dev:fresh` simple.

   `dev:fresh` runs cleanup then delegates to `npm run dev`. It should be understandable and easy to interrupt.

## Risks / Trade-offs

- macOS-oriented process inspection -> acceptable because SPA is currently a Mac desktop app and this script targets local development.
- A stale non-SPA process on `5173` may not be killed -> safer than over-killing; strict Vite will fail and `dev:doctor` will show the listener.
- Cleanup may terminate an active SPA dev session -> expected behavior for `dev:clean`; `dev:doctor` is available first.

## Migration Plan

1. Add the control script.
2. Add npm scripts.
3. Make `npm run dev` use strict Vite port.
4. Document the workflow in PRD.
5. Verify with dry-run diagnostics, OpenSpec validation, typecheck, and build.
