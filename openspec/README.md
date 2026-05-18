# OpenSpec Workflow

OpenSpec is the review layer for this repository. The existing `prd/` folder remains the consolidated product source of truth; `openspec/changes/` holds one reviewable implementation contract per meaningful change.

## When to Create a Change

Create or update an OpenSpec change for:

- New features or meaningful UI/workflow changes
- API, data model, integration, prompt, or behavior changes
- Non-trivial bug fixes where review should connect the root cause to the diff
- Scope, acceptance criteria, or implementation-plan changes during a task

Direct edits are acceptable for tiny mechanical fixes or when the user explicitly asks to skip OpenSpec.

## Review Order

1. Read `openspec/changes/<change-id>/proposal.md` for intent and scope.
2. Read `openspec/changes/<change-id>/specs/` for acceptance-level behavior.
3. Read `openspec/changes/<change-id>/design.md` when the change has design trade-offs.
4. Read `openspec/changes/<change-id>/tasks.md` for implementation progress.
5. Review the code diff and PRD diff.
6. Check verification commands and remaining risks in the assistant final response.

## Local Commands

```bash
npm run spec:list
npm run spec:status -- --change <change-id>
npm run spec:show -- <change-id>
npm run spec:validate -- <change-id>
```

## Final Response Review Package

Each implemented change should end with:

- OpenSpec change path
- Code files changed
- PRD files changed
- Verification commands run
- Remaining risks, if any
