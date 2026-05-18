## ADDED Requirements

### Requirement: Diagnose SPA dev drift
The repository SHALL provide a command that inspects SPA development process and port drift without terminating processes.

#### Scenario: Developer checks current dev state
- **WHEN** the developer runs `npm run dev:doctor`
- **THEN** the command reports SPA-related Vite, core, wrapper, and Electron app processes
- **THEN** the command reports listeners on the expected Vite and core ports
- **THEN** the command exits successfully without killing any process

### Requirement: Clean SPA-specific dev processes
The repository SHALL provide a cleanup command that terminates only processes associated with this SPA workspace and its expected dev ports.

#### Scenario: Developer cleans stale SPA dev state
- **WHEN** the developer runs `npm run dev:clean`
- **THEN** the command terminates repo-specific `.tmp/SPA.app`, `scripts/run-spa-electron.cjs`, Vite, and SPA core processes when they are detected
- **THEN** the command avoids broad Electron or Node process matches unrelated to this workspace
- **THEN** the command prints what it terminated or what it would terminate in dry-run mode

### Requirement: Start from a clean dev state
The repository SHALL provide a command that cleans SPA dev drift and then starts the app with the normal development workflow.

#### Scenario: Developer starts fresh
- **WHEN** the developer runs `npm run dev:fresh`
- **THEN** the command runs cleanup first
- **THEN** the command starts the normal Vite, core, and Electron SPA development app

### Requirement: Prevent silent Vite port drift
The SPA development script SHALL require Vite to use the Electron renderer port expected by the Electron main process.

#### Scenario: Expected Vite port is occupied
- **WHEN** port `5173` is already occupied by another process
- **THEN** `npm run dev` fails instead of silently starting Vite on a different port
- **THEN** the developer can run `npm run dev:doctor` or `npm run dev:clean` to resolve the drift
