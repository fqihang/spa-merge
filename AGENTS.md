# Repository Instructions

## PRD Maintenance

This repository keeps product requirements in `prd/`.

When the user gives new product requirements, prompt changes, workflow decisions, acceptance criteria, or scope changes, update the PRD files in the same turn when practical:

- Add or revise consolidated requirements in `prd/requirements.md`.
- Add or revise Brain/prompt requirements in `prd/brain-prompts.md`.
- Record product decisions and meaningful changes in `prd/change-log.md`.
- Use `prd/inbox.md` only for raw or ambiguous inputs that need later clarification.

Preserve prior requirements unless the user explicitly supersedes them. When changing an existing requirement, mark the new date and keep enough context to understand why it changed.

## Shell Architecture Direction

Wails + Go is the active desktop-shell architecture for future iterations.

- Put new shell/lifecycle/native integration work under `wails/`, `scripts/run-wails.cjs`, Wails verification scripts, or shared renderer/core contracts.
- Treat `src/electron/` and `scripts/run-spa-electron.cjs` as legacy/frozen compatibility code. Do not modify them unless the user explicitly asks for an Electron-specific hotfix, rollback, or removal.
- Do not maintain parallel Electron and Wails implementations of the same feature. Shared product behavior belongs in renderer/core services and stable JSON-compatible API contracts; shell-specific code should stay thin.
- Do not change Wails shell files and legacy Electron shell files in the same iteration unless the user explicitly approves a migration/removal change.
- Run `npm run shell:guard` or `npm run wails:verify` before closing shell-architecture work.
