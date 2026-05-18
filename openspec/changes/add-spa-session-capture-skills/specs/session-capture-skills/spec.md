## ADDED Requirements

### Requirement: Repository stores portable SPA skills

The repository SHALL provide a top-level skills catalog for installable SPA
agent skills.

#### Scenario: Developer reviews available skills

- **WHEN** the developer opens `skills/`
- **THEN** the directory lists the available SPA skill packages
- **THEN** each package includes an installable `SKILL.md`
- **THEN** the catalog explains how to install the package for Codex and Claude Code

### Requirement: Session capture skill supports Codex and Claude Code

The repository SHALL provide a session-capture skill that can be installed into
Codex and Claude Code.

#### Scenario: User asks to send the current point to SPA

- **WHEN** the user says "把这个点传给 SPA", "记到 SPA", or an equivalent explicit capture request inside Codex or Claude Code
- **THEN** the skill identifies the current conversation point
- **THEN** the skill asks at most one clarification if the point is ambiguous
- **THEN** the skill captures the point through SPA's local API as an Inbox Lead

### Requirement: Skill capture preserves provenance and reviewability

The session-capture skill SHALL save raw agent-session points as Leads with
source metadata instead of silently creating confirmed memory.

#### Scenario: Skill posts to SPA

- **WHEN** the helper sends a payload to SPA
- **THEN** the payload targets `POST /leads`
- **THEN** the payload includes source, summary, content, knowledge tags, and skill metadata
- **THEN** secrets and unrelated personal content are excluded from the captured content

### Requirement: Codex verification is available locally

The repository SHALL provide a local command that validates the skill payload
and can perform a real SPA Lead capture from Codex.

#### Scenario: Developer verifies without side effects

- **WHEN** the developer runs the skill helper with `--dry-run`
- **THEN** the command prints the target endpoint and JSON payload
- **THEN** the command does not write to SPA

#### Scenario: Developer verifies a real capture

- **WHEN** SPA core is running and the developer runs the helper without `--dry-run`
- **THEN** the command posts the payload to the local SPA API
- **THEN** the command prints the created Lead JSON returned by SPA
