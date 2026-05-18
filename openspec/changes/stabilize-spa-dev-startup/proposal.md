## Why

SPA development has repeatedly hit close/start drift: old Vite, core, Electron wrapper, or `.tmp/SPA.app` processes survive, occupy the expected ports, and make a fresh app launch load stale UI or stale backend state.

Manual `pkill` commands are easy to get wrong and do not explain what is broken. The repo needs a repeatable development command that diagnoses and cleans only SPA-related drift before starting.

## What Changes

- Add a repo-local development utility script for SPA process diagnostics and cleanup.
- Add npm commands for:
  - `dev:doctor`: inspect SPA dev process/port drift without killing anything.
  - `dev:clean`: terminate stale repo-specific SPA wrapper/Electron/Vite/core processes and free expected dev ports.
  - `dev:fresh`: run cleanup, then start the normal dev app.
- Make the normal Vite dev server use a fixed strict port so Electron cannot silently load an old server when Vite drifts to another port.
- Document the expected troubleshooting flow in PRD/change log.

## Capabilities

### New Capabilities

- `dev-startup-stability`: Development commands for detecting and recovering from SPA startup/close drift.

### Modified Capabilities

- None.

## Impact

- Adds `scripts/spa-dev-control.cjs`.
- Updates `package.json` npm scripts.
- Updates PRD development workflow requirements and change log.
- Does not change SPA runtime product behavior.
