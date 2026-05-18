## Context

The repository already keeps consolidated product requirements in `prd/` and instructs agents to update those files when the user changes requirements, prompt behavior, workflow decisions, acceptance criteria, or scope. That is useful for product memory, but it is not enough for code review because it does not isolate the intent, design, task list, and verification of a single implementation.

OpenSpec adds a per-change layer: each meaningful change lives in `openspec/changes/<change-id>/` until implemented and archived. Official OpenSpec guidance treats these folders as the reviewable unit: proposal first, specs and design next, tasks during implementation, archive after verification.

## Goals / Non-Goals

**Goals:**

- Make each non-trivial change reviewable before and after code is written.
- Preserve the existing `prd/` process as product truth.
- Add repo-local OpenSpec commands so review does not depend on a global CLI.
- Keep the workflow lightweight enough for fast local iteration.

**Non-Goals:**

- Replace `prd/` with OpenSpec.
- Require full proposal ceremony for typos, tiny mechanical fixes, or user-approved direct edits.
- Introduce branch, PR, or remote Git hosting requirements in this change.

## Decisions

1. Use OpenSpec as the per-change contract, not the permanent product source.

   `prd/` remains the consolidated product memory. OpenSpec changes explain one implementation slice and can later be archived into `openspec/specs/` for technical workflow memory.

2. Require OpenSpec by default for meaningful changes, with an explicit escape hatch.

   Most product, workflow, UI, API, prompt, integration, and behavior changes should have a change folder. Tiny fixes can remain direct when the user asks for speed or the change has no review value.

3. Keep OpenSpec CLI local to the repo.

   The project adds `@fission-ai/openspec` as a dev dependency and npm wrapper scripts. This gives stable review commands to the user and future agents.

4. Use the final assistant response as the lightweight review package.

   The final response should point to the change folder, summarize code and PRD diffs, list verification commands, and call out residual risk. This avoids burying the review path inside tool output the user cannot see.

## Risks / Trade-offs

- Process overhead for tiny fixes -> Keep the direct-edit escape hatch and use OpenSpec only when it improves review clarity.
- Drift between PRD and OpenSpec -> AGENTS rules require both to be updated when user input changes product behavior or workflow.
- OpenSpec artifacts become stale during implementation -> `tasks.md` must be updated as tasks complete or scope changes.
- Repo-local CLI adds dependency weight -> Acceptable because it makes repeatable review easier and avoids global setup assumptions.

## Migration Plan

1. Initialize OpenSpec with Codex support.
2. Add repo-local OpenSpec dependency and npm review scripts.
3. Update `AGENTS.md` with OpenSpec-first development rules.
4. Record the workflow decision in PRD and change log.
5. Use this change as the first active OpenSpec example.

## Open Questions

- Whether future completed OpenSpec changes should always be archived immediately or only after the user has reviewed the final diff.
- Whether to add a dedicated PR/checklist template if this repository later moves to GitHub pull requests.
