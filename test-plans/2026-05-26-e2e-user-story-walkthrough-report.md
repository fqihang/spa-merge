# 2026-05-26 E2E User Story Walkthrough Report

## Run Summary

- Workspace: `/Users/qihang.feng/Documents/AI/s-personal-assistance`
- Branch under test: `main`
- Command: `E2E_USE_LOCAL_BRAIN_CONFIG=1 node test-plans/playwright/e2e-user-story-walkthrough.mjs`
- Run id: `2026-05-26T15-25-39-683Z`
- Services started by script: SPA core `38621`, SPA Vite `5873`, Merge Portal Vite `5874`.
- Result: 6 stories executed and passed. SPA Brain passed with local runtime/provider visibility. SPA Capture passed by validating the retryable AI compile failure path after DeepSeek returned invalid JSON. Merge Portal template-family, metrics, and report routes passed.
- Temporary evidence: screenshots, logs, SQLite data, and raw JSON were written under ignored `test-plans/runs/assets-2026-05-26T15-25-39-683Z-e2e-user-story/`.

## Automated Story Results

| Story | Result | Notes |
| --- | --- | --- |
| SPA-E2E-001 Brain runtime and agent assembly | Pass | Brain exposed Codex CLI, Claude Code CLI, Model API Provider, built-in agents, skill set, model configuration, lead pipeline defaults, and prompt skills. |
| SPA-E2E-002 Capture lead to Topic with trace | Pass | Created a Topic, captured a Lead, invoked DeepSeek-backed triage, and verified the visible retryable failure/Trace path when the provider returned invalid JSON. |
| SPA-E2E-003 Topic report draft | Pass | Created a Topic, added report focus notes, generated a draft, and verified the Topic report generated state. |
| MP-E2E-001 Reports to memory/Git evidence | Pass | Reports route opened and report/memory/Git evidence UI remained stable under seeded portal data. |
| MP-E2E-002 Metrics value/audit/access-key | Pass | Metric View value update saved, Audit Log recorded the update without leaking raw value, and Access Key creation produced a read/write key. |
| MP-E2E-004 Topic template family setup | Pass | Topic Setup supported PIC merge prompt editing, Member Role Template creation, contributor template-role binding, and saving Topic settings. |

## Product Critique

### P1: Brain setup is visible but still too technical

The runtime and agent setup is visible in one place, which is the right product direction. The user can see Codex CLI, Claude Code CLI, Model API Provider, built-in agents, installed skills, model provider configuration, lead pipeline defaults, and prompt skills.

The weak point is product explanation. The UI still leans on runtime ids, capability strings, provider setup, and prompt-skill labels. That is useful for debugging, but an agent builder also needs a compact summary:

- What this agent can do.
- What data it can read.
- What data it can write.
- What needs approval.
- Which selected runtime will execute which agent action.
- Why a selected skill may or may not work on the selected runtime.

Recommendation: add a product-facing Agent capability summary above technical details and keep the current rows as drill-down/debug evidence.

### P1: Topic assignment during capture is too implicit

The SPA capture story works at the shell level: a new Topic can be created, a Lead can be captured, triage can be invoked, and the Trace stays visible when AI compile fails.

The run used the local DeepSeek provider config in an isolated database. DeepSeek returned invalid JSON for `lead_distribution_compile`, so the product kept the Lead in Inbox with a retryable failure banner instead of fabricating an artifact. That is safe behavior, but the visible Trace does not yet explain the provider/model reason clearly enough.

Recommendation: expose provider/model/stage/reason in the visible Trace summary, not only the internal metadata. For deterministic acceptance of Lead -> Topic artifact materialization, add a mock runtime or seeded compile result. Also replace or augment free-text Topic suggestions with a resolvable Topic picker/chip.

### P1: Topic report generation lacks readiness explanation

The Topic report flow is reachable and functional. A newly created Topic can open Reports, add report focus notes, run Generate draft, and show the generated report state.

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

### P2: AI materialization needs deterministic test mode

The latest run used a real local DeepSeek provider. That is valuable for dogfood testing, but model/network behavior is not stable enough for mandatory acceptance. In this run, the Brain Capture story passed by validating the safe retryable failure path rather than artifact materialization.

Recommendation: keep real-provider E2E as an opt-in dogfood run, and add a deterministic mock runtime or seeded compile result for CI-like acceptance of Lead -> Topic artifact creation.

### P2: Metrics default tab may not fit all roles

Metrics opens into the definition/admin-oriented module. That is right for Metric Set admins, but value operators and readers may expect Metric View or a dashboard first.

Recommendation: make the default tab role-aware. Admins land on Metric Sets, value operators land on Metric View, readers land on a read-only dashboard/reporting surface.

## Follow-Up Test Work

- Add deterministic mock runtime or seeded compile-result coverage so `SPA-E2E-002` can assert Lead -> Topic artifact creation without depending on live model output.
- Add deeper Merge Portal report/memory seed assertions for report distillation, Topic memory approval, Domain memory approval, and Git task transitions.
- Add Wails-packaged shell E2E for Finder/DMG startup, log paths, native runtime profile, and companion pet process behavior.
- Add OS-boundary stress tests: port conflict, killed core child process, stale SQLite lock, missing PATH for CLI runtimes, missing Playwright dependency, and app restart recovery.
- Add UX assertions for mobile/narrow viewport after the desktop flow stabilizes.
- Add visual review for Brain builder, Topic template family setup, and Metrics Access Key risk framing after copy/layout changes land.
