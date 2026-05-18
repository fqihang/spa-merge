## Why

SPA has typecheck/build verification and several manual/runtime checks, but it
does not yet have a root project unit-test loop. As the product grows across
capture, Brain, weekly reports, API normalization, i18n, and renderer behavior,
regressions can hide behind successful builds.

The user wants a Goal/RALPH testing loop for SPA with coverage close to 100%.
The first useful move is to establish the root test harness and cover the
deterministic project logic that can be tested without Electron, external LLMs,
or a production database.

## What Changes

- Add root SPA unit-test and coverage commands.
- Add Vitest configuration with coverage thresholds for the first covered
  project modules.
- Add unit tests for classifier, date helpers, weekly template parsing, weekly
  draft generation, Brain OpenAI-compatible adapter behavior, CLI args, and SPA
  renderer i18n behavior.
- Record the Goal/RALPH testing decision in PRD and change log.

## Capabilities

### New Capabilities

- `spa-project-unit-coverage`: SPA has a repeatable unit-test and coverage loop
  for core deterministic modules.

### Modified Capabilities

- `development-workflow`: Goal/RALPH closure now includes unit coverage in
  addition to typecheck/build/OpenSpec validation.

## Impact

- Adds `vitest.config.ts`.
- Adds root npm scripts for unit tests and coverage.
- Adds focused unit tests under `src/**`.
- Updates OpenSpec/PRD documentation.
