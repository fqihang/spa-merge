## ADDED Requirements

### Requirement: SPA has a root unit-test command

The SPA root project SHALL provide a deterministic unit-test command.

#### Scenario: Developer runs unit tests

- **WHEN** the developer runs `npm run test:unit`
- **THEN** Vitest executes unit tests for SPA project modules
- **THEN** the command does not require Electron, a live SPA server, cloud APIs, or production SQLite state

### Requirement: SPA has a root coverage command

The SPA root project SHALL provide a coverage command with near-100% thresholds
for the first deterministic module set.

#### Scenario: Developer runs coverage

- **WHEN** the developer runs `npm run test:coverage`
- **THEN** Vitest reports coverage for the configured SPA module set
- **THEN** coverage thresholds fail the command if the covered module set falls below the configured near-100% target

### Requirement: Goal/RALPH loop testing covers product logic

The first SPA unit coverage loop SHALL test product-relevant logic rather than
only snapshotting implementation details.

#### Scenario: Core behavior changes

- **WHEN** classifier, weekly-template, weekly-draft, Brain adapter, CLI parsing, date, or i18n behavior changes
- **THEN** unit tests assert expected product behavior
- **THEN** regressions are visible before build completion

### Requirement: Coverage scope is explicit

The testing loop SHALL state which project modules are covered in this pass and
which modules remain for later loops.

#### Scenario: Reviewer inspects the change

- **WHEN** the reviewer opens OpenSpec, PRD, or final review notes
- **THEN** they can see that this loop covers deterministic core/renderer modules first
- **THEN** they can see remaining follow-up areas such as Electron shell, full renderer page, server/MCP process flows, and deeper SQLite integration
