# 2026-05-26 E2E User Story Walkthrough Report

## Run Summary

- Workspace: `/Users/qihang.feng/.codex/worktrees/c5b2/s-personal-assistance`
- Branch under test: `codex/topic-report-template-system`
- Command: `node test-plans/playwright/e2e-user-story-walkthrough.mjs`
- Run id: `2026-05-26T14-51-10-929Z`
- Services started by script: SPA core `38621`, SPA Vite `5873`, Merge Portal Vite `5874`.
- Result: 6 stories executed and passed. One story passed with limited depth because cold seed data had no published report.
- Temporary evidence: screenshots, logs, SQLite data, and raw JSON were written under ignored `test-plans/runs/assets-2026-05-26T14-51-10-929Z-e2e-user-story/`.

## DeepSeek Run Triage Finding

Severity: P0 for provider-backed acceptance.

Real DeepSeek `deepseek-v4-pro` dogfood exposed a serious Run Triage failure mode: Lead Distribution Compile could return no parseable JSON and SPA recorded it as `invalid_llm_json`. Debugging showed this is not always a prompt-format problem. DeepSeek reasoning tokens can consume the configured `max_tokens` budget; when the response finishes with `finish_reason=length`, JSON mode may return empty or truncated assistant content.

Fix direction now covered by regression tests: Lead Distribution Compile requests JSON object mode, raises this task's token budget to at least `2048`, and records `llm_output_truncated`, `empty_llm_response`, or true `invalid_llm_json` with `finish_reason`, output length, completion tokens, and reasoning tokens. A shorter live DeepSeek probe after the fix returned valid JSON for both `1200` and `2048`, while showing the same important risk signal: reasoning tokens consumed hundreds to over one thousand tokens, so the larger budget remains necessary for longer real Run Triage prompts.

Post-fix backend validation also ran the actual SPA HTTP `/leads/:id/process` path against a temporary SQLite database configured with the local DeepSeek provider. That real Run Triage call completed as `target_type=idea` using `provider=deepseek`, `model=deepseek-v4-pro`, and a non-empty raw JSON response, so the backend path no longer reproduced the previous generic `invalid_llm_json` failure for this probe.

## Automated Story Results

| Story | Result | Notes |
| --- | --- | --- |
| SPA-E2E-001 Brain runtime and agent assembly | Pass | Brain Workbench exposed Runtime Registry, SPA Agent, installed skills, context/run policy, and compile preview. |
| SPA-E2E-002 Capture lead to Topic with trace | Pass | Created a Topic, captured a Lead, ran triage, opened trace, and verified the artifact retained the assigned Topic value. |
| SPA-E2E-003 Topic report draft | Pass | Created a Topic, opened Reports, generated a draft, and verified the Weekly Report Trace/editor appeared. |
| MP-E2E-001 Reports to memory/Git evidence | Pass with limited depth | Reports route opened, but default cold seed showed no published report, so report-to-memory and Git task promotion could not be exercised. |
| MP-E2E-002 Metrics value/audit/access-key | Pass | Metric View value update saved, Audit Log recorded the update without leaking raw value, and Access Key creation produced a read/write key. |
| MP-E2E-004 Topic template family setup | Pass | Topic Setup supported PIC merge prompt editing, Member Role Template creation, contributor template-role binding, and saving Topic settings. |

## Product Critique

### P1: Brain setup is visible but still too technical

The runtime and agent setup is visible in one place, which is the right product direction. The user can see runtime health, capabilities, models, SPA Agent, Soul, installed skills, context scope, run policy, and compile preview.

The weak point is product explanation. The UI still leans on terms such as runtime ids, capability strings, fingerprints, and layer ids. That is useful for debugging, but an agent builder also needs a compact summary:

- What this agent can do.
- What data it can read.
- What data it can write.
- What needs approval.
- Why a selected skill may or may not work on the selected runtime.

Recommendation: add a product-facing Agent capability summary above technical details and keep the current rows as drill-down/debug evidence.

### P1: Topic assignment during capture is too implicit

The SPA capture story works: a new Topic can be created, a Lead can be captured, triage can run, and the resulting artifact keeps the Topic assignment.

The experience is still fragile because the user types a Topic name into an unstructured Topic suggestions field. The test had to verify the resulting Topic through the artifact's native select value because the assignment is not strongly surfaced after triage.

Recommendation: replace or augment free-text Topic suggestions with a resolvable Topic picker/chip. Before save, show whether the typed value resolves to an existing Topic. After triage, show a result strip with artifact type, assigned Topic chip, source Lead, and next action.

### P1: Topic report generation lacks readiness explanation

The Topic report flow is reachable and functional. A newly created Topic can open Reports, run Generate, and show the report editor plus Weekly Report Trace.

The UX issue is trust: when a Topic has thin context, the user is not told enough about what material is going into the generated report. This can make sparse or generic drafts feel like an AI quality problem rather than a source-readiness problem.

Recommendation: add a report-readiness panel before Generate: date window, template, Lead count, artifact count, memory count, selected Topic keys, and a warning when source material is thin.

### P1: Topic template family setup works but is dense

The new Topic template family path is functionally reachable. A PIC can edit the merge prompt, add a Member Role Template, bind a contributor to that role, and save Topic settings.

The setup form is now doing a lot: Topic definition, contributors, route keys, PIC output, merge prompt, role templates, and AI merge behavior all live in one long surface.

Recommendation: split Topic Setup into anchored sections or a stepper: Topic definition, Contributors, Route keys, Template family, and AI merge behavior. Keep the current single-page form as the underlying implementation until the model stabilizes.

### P1: Metrics Access Key flow needs stronger risk framing

The Metrics story was a strong functional pass. Metric View updates work, Audit Log avoids raw value leakage, and Access Key creation works.

The risky part is Access Key creation. A read/write key is powerful, but the dialog does not yet force the user to confront scope, permission, rotation, or revocation behavior.

Recommendation: add a permission summary before creation and a post-create panel that explains fingerprint, allowed operations, read/write scope, rotate/revoke steps, and audit implications.

### P2: Merge Portal Reports cannot complete cold-start E2E

The Reports route is reachable, but the default cold seed has no published reports. That means the report-to-memory-to-Git acceptance path cannot be validated in a fresh Playwright run without additional setup.

Recommendation: keep one deterministic demo published report fixture or provide a hidden/dev seed acceptance data action. The fixture should include a report, distillation candidate, Topic memory candidate, Domain memory candidate, and Git task evidence.

### P2: Metrics default tab may not fit all roles

Metrics opens into the definition/admin-oriented module. That is right for Metric Set admins, but value operators and readers may expect Metric View or a dashboard first.

Recommendation: make the default tab role-aware. Admins land on Metric Sets, value operators land on Metric View, readers land on a read-only dashboard/reporting surface.

## Follow-Up Test Work

- Add deterministic Merge Portal report/memory seed coverage so `MP-E2E-001` can exercise the full flow.
- Add Wails-packaged shell E2E for Finder/DMG startup, log paths, native runtime profile, and companion pet process behavior.
- Add OS-boundary stress tests: port conflict, killed core child process, stale SQLite lock, missing PATH for CLI runtimes, missing Playwright dependency, and app restart recovery.
- Add UX assertions for mobile/narrow viewport after the desktop flow stabilizes.
- Add visual review for Brain builder, Topic template family setup, and Metrics Access Key risk framing after copy/layout changes land.
