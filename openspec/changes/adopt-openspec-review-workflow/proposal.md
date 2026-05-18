## Why

SPA development is moving quickly across product requirements, Electron behavior, local APIs, and future Merge Portal work. Chat-only instructions and PRD updates are not enough to make each change easy to review before code lands.

Adopting OpenSpec gives every meaningful change a small, reviewable folder that explains intent, scope, design, requirements, tasks, verification, and the resulting code diff.

## What Changes

- Initialize OpenSpec in the repository for Codex-driven development.
- Add repository rules that require OpenSpec for non-trivial feature, workflow, UI, API, data model, or behavior changes.
- Keep the existing `prd/` files as the product truth, while using OpenSpec change folders as the per-change review and implementation contract.
- Add repo-local OpenSpec CLI support and npm scripts so review commands work without relying on a global install.
- Define a small review checklist for every implemented change: OpenSpec change, PRD updates, code diff, tests/verification, and remaining risks.

## Capabilities

### New Capabilities

- `development-workflow`: Rules for using OpenSpec and PRD together to drive implementation and review.

### Modified Capabilities

- None.

## Impact

- Adds `openspec/` and `.codex/` OpenSpec support files.
- Updates `AGENTS.md` with OpenSpec-first development rules.
- Adds OpenSpec CLI as a dev dependency and npm scripts for listing, validating, showing, and checking change status.
- Updates `prd/requirements.md` and `prd/change-log.md` to record this development workflow decision.
