## Why

The repository has useful typecheck/build verification, and Merge Portal has a prototype smoke check, but Merge Portal does not yet have a repeatable unit-test coverage loop. As the portal grows into the PIC synthesis surface, regressions can slip through if behavior is only checked manually.

This change starts a Goal/RALPH testing loop with a measurable coverage target for the whole Merge Portal runtime project.

## What Changes

- Add repo-level commands for Merge Portal unit tests and coverage.
- Add Vitest + jsdom component tests for the Merge Portal React app.
- Add unit coverage for Merge Portal i18n, fixture data integrity, and render entry behavior.
- Keep Merge Portal's existing prototype smoke test.
- Record a RALPH loop entry and PRD testing decision for Merge Portal coverage.

## Capabilities

### Modified Capabilities

- `development-workflow`: Goal/RALPH loop includes Merge Portal unit tests and coverage reporting.
- `merge-portal`: PIC desk, feedback log, admin tree, i18n, and runtime fixtures are covered by unit tests.

## Impact

- Adds test dependencies and scripts.
- Adds Merge Portal unit/component tests with coverage close to 100% for the runtime project.
- Updates PRD and RALPH documentation with the testing loop.
