## ADDED Requirements

### Requirement: RALPH loop logic is unit-testable

Merge Portal SHALL keep RALPH loop product logic in pure functions that can be
tested without rendering React.

#### Scenario: Developer changes source rail or decision logic

- **WHEN** a developer changes Needs Action, source group, recommendation, feedback, or Topic Group logic
- **THEN** the logic is covered by unit tests
- **THEN** the tests can run without a browser or dev server

### Requirement: Unit coverage is close to 100%

Merge Portal SHALL provide a coverage command for the extracted RALPH loop logic.

#### Scenario: Developer runs coverage

- **WHEN** the developer runs `npm run test:coverage` inside `Merge-Portal`
- **THEN** unit tests run with coverage enabled
- **THEN** coverage is reported for `src/ralphLoop.ts`
- **THEN** the configured thresholds enforce near-100% coverage

### Requirement: Existing prototype smoke checks remain available

Merge Portal SHALL preserve its existing smoke test for product-document and UI
invariants.

#### Scenario: Developer runs the full local test suite

- **WHEN** the developer runs `npm run test`
- **THEN** unit tests run
- **THEN** the prototype smoke checks still run

### Requirement: Goal / RALPH loop docs describe the test gate

The Goal / RALPH loop documentation SHALL describe the new unit coverage gate.

#### Scenario: Reviewer inspects the loop docs

- **WHEN** the reviewer opens `Merge-Portal/docs/ralph-loop.md`
- **THEN** the docs list the unit test and coverage command
- **THEN** the latest loop records verification results
