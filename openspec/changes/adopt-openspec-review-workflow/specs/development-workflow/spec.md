## ADDED Requirements

### Requirement: OpenSpec drives meaningful changes
The repository SHALL use an OpenSpec change folder for every non-trivial feature, UI workflow, API, data model, prompt, integration, or behavior change unless the user explicitly requests a direct edit.

#### Scenario: New meaningful change starts
- **WHEN** the user asks for a feature, workflow change, acceptance criteria change, scope change, architectural change, or non-trivial bug fix
- **THEN** the assistant creates or updates an active `openspec/changes/<change-id>/` folder before implementation
- **THEN** the change folder contains reviewable proposal, spec, design when useful, and task artifacts

#### Scenario: Small direct fix is requested
- **WHEN** the user asks for a tiny mechanical correction or explicitly says to skip OpenSpec
- **THEN** the assistant may edit directly
- **THEN** the assistant still records PRD changes when the request changes product behavior, prompts, workflow decisions, acceptance criteria, or scope

### Requirement: PRD and OpenSpec remain aligned
The repository SHALL keep `prd/` as consolidated product truth and OpenSpec change folders as per-change implementation contracts.

#### Scenario: Requirement-bearing input arrives
- **WHEN** the user gives product requirements, prompt changes, workflow decisions, acceptance criteria, or scope changes
- **THEN** the assistant updates the relevant PRD files in the same turn when practical
- **THEN** the active OpenSpec change references the same decision in proposal, specs, design, or tasks as appropriate

### Requirement: Review package is produced for each implementation
Every implemented OpenSpec change SHALL end with a concise review package that lets the user inspect intent, code, and verification quickly.

#### Scenario: Implementation completes
- **WHEN** the assistant finishes implementing a change
- **THEN** the final response names the OpenSpec change folder
- **THEN** the final response summarizes code files changed, PRD files changed, verification commands run, and remaining risks or follow-ups

#### Scenario: Work pauses before completion
- **WHEN** the assistant cannot finish all tasks in the current turn
- **THEN** the assistant keeps `tasks.md` synchronized with completed and pending items
- **THEN** the assistant reports the remaining review and implementation state

### Requirement: Review commands are available locally
The repository SHALL provide local npm scripts for common OpenSpec review actions.

#### Scenario: Reviewer wants to inspect active changes
- **WHEN** the reviewer runs `npm run spec:list`
- **THEN** the command lists OpenSpec changes using the repo-local OpenSpec CLI

#### Scenario: Reviewer wants to inspect or validate a change
- **WHEN** the reviewer runs `npm run spec:status`, `npm run spec:show`, or `npm run spec:validate`
- **THEN** the command delegates to the repo-local OpenSpec CLI without requiring a global OpenSpec install
