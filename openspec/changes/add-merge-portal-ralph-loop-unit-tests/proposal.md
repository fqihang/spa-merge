## Why

Merge Portal's Goal / RALPH loop currently relies on a string-based smoke test.
That protects visible copy and broad prototype invariants, but it does not prove
the decision logic behind the PIC Synthesis Desk: Needs Action filtering,
recommended actions, section selection, feedback routing, Topic Group hierarchy,
and synthesis readiness.

The user wants unit tests with coverage close to 100% so the loop can evolve
without quietly breaking product-critical rules.

## What Changes

- Extract RALPH loop product logic from `App.tsx` into a pure `ralphLoop.ts`
  module.
- Add Vitest unit tests for the extracted module.
- Add coverage tooling and npm scripts.
- Keep the existing smoke test for UI/documentation invariants.
- Update RALPH loop documentation and PRD/change log.

## Capabilities

### New Capabilities

- `merge-portal-ralph-loop-tests`: RALPH loop decision and hierarchy logic has
  near-100% unit coverage.

### Modified Capabilities

- `merge-portal-goal-loop`: The development loop now includes unit coverage in
  addition to typecheck, smoke test, and build.

## Impact

- Adds Merge Portal test dependencies.
- Adds focused unit tests and coverage config.
- Refactors `Merge-Portal/src/App.tsx` to import pure logic.
- Updates OpenSpec/PRD/RALPH docs.
