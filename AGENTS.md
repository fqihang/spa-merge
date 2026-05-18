# Repository Instructions

## OpenSpec Development Workflow

This repository uses OpenSpec to make each meaningful implementation easy to review.

Before implementing non-trivial feature work, UI/workflow changes, API/data-model changes, prompt behavior changes, integrations, or behavior-affecting bug fixes:

- Create or update an active OpenSpec change under `openspec/changes/<kebab-case-change-id>/`.
- Keep the change folder reviewable: `proposal.md` explains why/what, `specs/` captures acceptance-level requirements, `design.md` records technical approach when useful, and `tasks.md` tracks implementation.
- Implement against the active OpenSpec change, and keep `tasks.md` synchronized as tasks are completed or scope changes.
- In the final response, include a review package: OpenSpec change path, code files changed, PRD files changed, verification commands run, and remaining risks/follow-ups.

Tiny mechanical edits, typo fixes, and user-explicit "direct edit" requests may skip OpenSpec, but still update PRD files when product behavior, prompts, workflow decisions, acceptance criteria, or scope changes.

Useful commands:

- `npm run spec:list` lists active OpenSpec changes.
- `npm run spec:status -- --change <change-id>` shows artifact/task status.
- `npm run spec:show -- <change-id>` shows a change.
- `npm run spec:validate -- <change-id>` validates a change or spec.

## PRD Maintenance

This repository keeps product requirements in `prd/`.

When the user gives new product requirements, prompt changes, workflow decisions, acceptance criteria, or scope changes, update the PRD files in the same turn when practical:

- Add or revise consolidated requirements in `prd/requirements.md`.
- Add or revise Brain/prompt requirements in `prd/brain-prompts.md`.
- Record product decisions and meaningful changes in `prd/change-log.md`.
- Use `prd/inbox.md` only for raw or ambiguous inputs that need later clarification.

Preserve prior requirements unless the user explicitly supersedes them. When changing an existing requirement, mark the new date and keep enough context to understand why it changed.
