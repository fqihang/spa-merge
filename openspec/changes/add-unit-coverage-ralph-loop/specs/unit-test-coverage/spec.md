## ADDED Requirements

### Requirement: Merge Portal unit coverage loop exists
The repository SHALL provide a repeatable Merge Portal unit-test command and coverage command for Goal/RALPH development.

#### Scenario: Developer runs unit tests
- **WHEN** the developer runs the unit test command
- **THEN** deterministic TypeScript and React component tests run without requiring Electron, cloud services, or production APIs

#### Scenario: Developer runs coverage
- **WHEN** the developer runs the coverage command
- **THEN** coverage is reported for Merge Portal runtime files under `Merge-Portal/src`
- **THEN** type-only and environment declaration files are excluded from coverage

### Requirement: Merge Portal runtime coverage is close to 100%
Merge Portal runtime files SHALL have close-to-100% unit/component coverage for public behavior.

#### Scenario: Translation behavior is tested
- **WHEN** unit tests execute
- **THEN** they verify supported language options, translation lookup, fallback behavior, and parameter interpolation

#### Scenario: Persistence behavior is tested
- **WHEN** unit tests execute
- **THEN** they verify Topic Group hierarchy, review item routing, comments, and feedback fixtures remain internally consistent

#### Scenario: App behavior is tested
- **WHEN** component tests execute
- **THEN** they cover the PIC desk, source filters, feedback log, admin tree, decision rail, disclosures, language switching, and main render entry

### Requirement: Coverage does not replace existing verification
Unit coverage SHALL complement, not replace, typecheck, build, smoke, and browser verification.

#### Scenario: RALPH loop closes
- **WHEN** the testing loop is complete
- **THEN** the final verification package includes Merge Portal unit coverage, existing smoke checks, typecheck/build, and OpenSpec validation
