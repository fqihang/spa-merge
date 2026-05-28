# 2026-05-28 SPA + Merge Portal Experience Test Plan

> 中文 HTML 主版本：`test-plans/2026-05-28-spa-merge-portal-experience-test-plan.html`
>
> The HTML version is now the canonical team-facing experience plan. It expands this initial Markdown draft into 82 Chinese step-by-step test cases with module coverage, visual navigation, priorities, and pass criteria.

## 1. Purpose

This plan is for systematic product experience testing after several fast SPA and Merge Portal iterations. It should let product managers, engineers, and QA walk through the product like a new team member and understand both:

- what the product is trying to do;
- whether the current build can support the core user cases without confusion, crashes, or hidden assumptions.

The plan is intentionally step-by-step. A tester should be able to follow it without reading the code first.

## 2. Environment

Expected local services:

| Product | URL | Expected result |
| --- | --- | --- |
| SPA | `http://127.0.0.1:5175/` | SPA shell opens |
| SPA Core | `http://127.0.0.1:37622/health` | JSON contains `"ok": true` |
| Merge Portal | `http://127.0.0.1:5174/` | Merge Portal shell opens |

If Merge Portal shows login, use a local mock URL such as:

```txt
http://127.0.0.1:5174/shopeepay?mock=qihang.feng@shopee.com
```

Before testing, verify:

- SPA and Merge Portal are both opened from `/Users/qihang.feng/Documents/AI/s-personal-assistance`.
- The browser is not showing an old "connection refused" page.
- SPA `Settings -> Brain` has either a configured provider or the tester is prepared to record AI actions as dependency-blocked.
- No screenshots, raw logs, SQLite files, or temporary run outputs are committed.

## 3. Evidence Template

For each case, record:

```txt
Case ID:
Tester:
Date/time:
Browser URL:
Build/branch:
Result: Pass / Partial / Fail / Blocked
What happened:
Expected vs actual:
Product critique:
Bug or follow-up:
Screenshot/log path if temporary evidence exists:
```

Use `Pass` only when the user-visible product outcome and the product idea both work. A case can be functionally successful but still `Partial` if the tester cannot understand why the flow exists.

## 4. Test Direction Map

| Direction | Product idea being tested | Main cases |
| --- | --- | --- |
| Topic management | Topic is the shared work unit across local SPA and central Merge Portal | SPA-TOPIC-001, MP-TOPIC-001, MP-TOPIC-002 |
| Metric management | Metrics are governed business truth, not Topic notes | SPA-METRIC-001, MP-METRIC-001 |
| Weekly/report management | Reports are generated from accumulated Topic signals and later become shared memory | SPA-REPORT-001, MP-REPORT-001, MP-KNOW-001 |
| SPA Inbox | Raw work signals can enter with low friction and stay retryable | SPA-INBOX-001 |
| Artifacts | AI/manual review turns rough signals into reusable work objects | SPA-ARTIFACT-001 |
| AI Agent settings | Runtime, Agent, Skill, prompt, provider, and runs are visible product objects | SPA-BRAIN-001, SPA-BRAIN-002 |
| Cross-product loop | SPA and Merge Portal together reduce communication cost | LOOP-001 |
| Reliability | Local testing should not collapse because of port drift, CORS, or dev-server OOM | REL-001 |

## 5. Smoke Checks

### SMOKE-001: Local services are reachable

Why this matters:

The product is currently a multi-process local experience. If the tester sees random `Failed to fetch` or connection refused errors, product feedback becomes noisy.

Steps:

1. Open `http://127.0.0.1:5175/`.
2. Open `http://127.0.0.1:37622/health`.
3. Open `http://127.0.0.1:5174/`.
4. Refresh SPA once.
5. Refresh Merge Portal once.

Expected:

- SPA loads without `Failed to fetch`.
- Core health returns `"ok": true`.
- Merge Portal loads on `5174`, not a random fallback port.
- Refresh does not kill either server.

Given/When/Then:

- Given the local dev servers are started, when the tester opens SPA and Merge Portal, then both products should load from stable fixed ports.

## 6. SPA Experience Cases

### SPA-INBOX-001: Capture a raw work signal into Inbox

Why this matters:

Inbox is the top of the whole knowledge loop. The product only works if rough daily signals can enter without premature structure.

Steps:

1. Open SPA at `http://127.0.0.1:5175/`.
2. Click `Inbox`.
3. Click the new Lead / capture action.
4. Paste this sample content:

```txt
Payment retry success rate dropped after the new fallback path. Need compare old retry reason tags and check whether merchant timeout cases are being retried too aggressively.
```

5. Set a clear title such as `Payment retry fallback investigation`.
6. Add Topic or classification text if the form exposes it, for example `Payment Processing`.
7. Save to Inbox.
8. Open the created Lead.

Expected:

- The Lead appears in Inbox newest-first.
- The detail view shows source content, title, status, timestamps, and source/provenance fields where available.
- No AI provider is required just to save the Lead.
- If route/Topic hints are present, they are visible but not treated as newly created Topics.

Product critique prompts:

- Is it obvious that Inbox is a staging area rather than final knowledge?
- Does the create form ask for too much before accepting the signal?
- Can a non-engineer tell what will happen next?

### SPA-ARTIFACT-001: Turn a Lead into a structured artifact

Why this matters:

Artifacts are the bridge between private raw memory and reportable Topic knowledge.

Steps:

1. Open the Lead from `SPA-INBOX-001`.
2. Click `Run Triage`, `AI Compile`, or the equivalent processing action.
3. If AI provider is configured, wait for completion.
4. If AI provider is not configured or returns an error, record the exact error and whether retry is possible.
5. Open the resulting artifact if one is created.
6. Check the artifact list matching the output type: Follow-up, Badcase, Goodcase, Idea, or Insight.
7. Edit one field and save.
8. Look for source/trace information linking back to the Lead.

Expected:

- Successful compile creates a structured artifact with target-specific fields.
- Failed compile does not destroy the Lead.
- Failure copy names the likely dependency, such as model provider, invalid JSON, missing vision provider, timeout, or runtime issue.
- Artifact detail supports human correction.

Given/When/Then:

- Given a raw Lead exists, when the user compiles or manually converts it, then SPA should produce or preserve a reviewable structured object with source trace.

### SPA-TOPIC-001: Create and inspect a Topic workspace

Why this matters:

Topic is the product's work unit. It organizes Leads, artifacts, knowledge, reports, and access.

Steps:

1. Click `Topics` in SPA.
2. Create a Topic named `Payment Retry Quality`.
3. Add description: `Investigate retry behavior, timeout badcases, and merchant impact.`
4. Save.
5. Open the Topic.
6. Review tabs: Overview, Leads, Knowledge, Artifacts, Reports, Agent, Access.
7. Confirm the Topic appears in sidebar/list after refresh.
8. Check whether the Lead/artifact created earlier can be associated or discovered by this Topic.

Expected:

- Topic creation is human-controlled.
- Topic detail is a workspace, not only a metadata form.
- Related work is visible by category.
- Delete/archive behavior is explicit and does not feel accidental.

Product critique prompts:

- Is Topic meaning clear to a new PM?
- Does the UI make Topic feel like a living work direction?
- Are legacy words such as Project confusing?

### SPA-REPORT-001: Draft a Topic report from local signals

Why this matters:

Reports should emerge from accumulated Topic work. This is the member-side counterpart to Merge Portal report aggregation.

Steps:

1. Open the Topic from `SPA-TOPIC-001`.
2. Click `Reports`.
3. Review the signal list.
4. Select at least one signal/artifact if available.
5. Add focus notes:

```txt
Focus on whether retry fallback is improving recovery or creating noisy merchant timeout retries.
```

6. If `AI highlight` is available, click it and record whether ranking/explanation improves selection.
7. Click `Generate Draft`.
8. If generation is blocked, read submit checks and record whether they are understandable.
9. If a draft is created, edit title/body and save.
10. Export if the action is available.

Expected:

- The user can tell which signals feed the report.
- Empty or thin context is explained before generation.
- Template source is visible when a template exists.
- Human editing remains in control after AI generation.

Given/When/Then:

- Given a Topic has selected signals and focus notes, when the user generates a report draft, then SPA should create an editable draft or block with actionable checks.

### SPA-METRIC-001: Inspect local Metrics workbench

Why this matters:

Metrics are operational truth and should not be hidden in Topic setup.

Steps:

1. Click `Metrics` in SPA.
2. Confirm Product line selection is visible.
3. Open Metric Set / hierarchy view.
4. Select a Metric.
5. Review definition, SQL, Domain, ACL, value type, current value, and save requirements.
6. Try a value update if the UI allows it.
7. Open Access Keys if visible.

Expected:

- Metric Set hierarchy and current value operations are distinguishable.
- Domain and ACL requirements are visible.
- Save requirements explain missing fields.
- Access-key risk and scope are not hidden.

Product critique prompts:

- Does Metrics feel like a governed module?
- Is the difference between definition and current value clear?

### SPA-BRAIN-001: Inspect Brain runtime and agent assembly

Why this matters:

The product direction is to expose AI as assembled Agent/Skill/Runtime configuration, not hidden prompt magic.

Steps:

1. Click `Agent`.
2. Open `Settings`.
3. Click `Brain`.
4. In Brain workbench, open `Runtimes`.
5. Check whether SPA Local Runtime, Model API Provider, Vision API Provider, or local desktop runtimes are listed.
6. Open `Agents`.
7. Inspect built-in agents such as SPA Default Agent, Inbox Compile Agent, and Topic Report Editor Agent.
8. Open `Skills`.
9. Confirm skills include source normalization, AI Compile, Topic report draft, Metrics-related or capture-related capabilities.
10. Open `Runs`.

Expected:

- Runtimes are visible before use.
- Agents show selected skills and operating role.
- Skills are readable capability units.
- Runs expose status and failure recovery rather than raw model mystery.

Given/When/Then:

- Given the user opens Brain settings, when they inspect runtimes, agents, skills, and runs, then they should understand how SPA assembles AI behavior.

### SPA-BRAIN-002: Verify Model API and Vision Provider separation

Why this matters:

Text model settings and image understanding settings should not overwrite each other.

Steps:

1. Open `Agent -> Settings -> Brain -> Model API`.
2. Review text model provider settings.
3. Review Vision API provider settings.
4. Save or test each only if safe test credentials exist.
5. Confirm changing Vision fields does not replace text provider fields.

Expected:

- Model provider and Vision provider are clearly separate.
- Missing credentials produce actionable messages.
- Image Lead compile would require Vision provider, while text-only Lead compile should not.

## 7. Merge Portal Experience Cases

### MP-TOPIC-001: Open Product line and Topic Desk

Why this matters:

Merge Portal should feel like the central Topic collaboration workspace, not a disconnected prototype.

Steps:

1. Open `http://127.0.0.1:5174/shopeepay?mock=qihang.feng@shopee.com`.
2. Confirm Product line is ShopeePay.
3. Click `Desk`.
4. Select or inspect the default Topic scope.
5. Review Reports and Signals lanes.
6. If empty, record whether the empty state explains how to get data in.

Expected:

- The page shows Product line, identity, and Topic scope.
- Reports and Signals are separate enough.
- Empty states teach route/push/report setup rather than dead-ending.

### MP-TOPIC-002: Configure Domain, Topic, contributors, route keys, and template family

Why this matters:

This is the central setup flow that tells SPA where member work should go and what template should be used.

Steps:

1. In Merge Portal, click `Super Admin`.
2. Select an existing Domain such as `Payment Processing`, or create a new Domain if needed.
3. Click `New Topic in Domain`.
4. Set Topic key: `payment-retry-quality`.
5. Set Topic name: `Payment Retry Quality`.
6. Set cadence to Weekly or another visible cadence.
7. Add contributors:
   - PIC: `Jenson`
   - Member: `Qihang`
8. Confirm only one PIC can be selected.
9. Copy or inspect contributor route keys.
10. In the template family section, add/edit:
   - PIC Output Template
   - PIC Merge Prompt
   - Member Role Template, for example `backend`
11. Bind a contributor to the member role template.
12. Click save.
13. Refresh the page and reopen the Topic.

Expected:

- Unsaved draft Topic is not added to the tree until save.
- Route keys are generated from Topic and contributor.
- Template family survives reload.
- Member role template becomes available in contributor template-role selector.
- Domain/parent mismatch is prevented.

Given/When/Then:

- Given a Super Admin configures a Topic under a Domain, when they save contributors and templates, then Merge Portal should persist route and template contracts for SPA members.

Product critique prompts:

- Does the user understand why PIC output template and member templates are different?
- Is the merge prompt powerful enough without becoming a prompt IDE?

### MP-REPORT-001: Browse published reports

Why this matters:

Reports are the shared output of Topic work.

Steps:

1. Click `Reports`.
2. Switch between Recent Reports and By Topic if both modes are visible.
3. Open the latest report for a Topic.
4. Review metadata: Topic, Domain, period, publisher, status, source system.
5. Read HTML or Markdown preview.

Expected:

- Reports are readable without entering Topic Setup.
- Topic path and status are clear.
- Report detail distinguishes published output from draft/input material.

### MP-KNOW-001: Distill report knowledge into Topic and Domain memory

Why this matters:

This proves reports can become durable knowledge, not just weekly documents.

Steps:

1. From Reports, find a published report.
2. Use the action that starts knowledge distillation or opens Knowledge Audit.
3. Review generated experience cards.
4. Approve one card as Topic memory.
5. Nominate one card to Domain memory.
6. Approve the Domain memory candidate.
7. Check Git task/audit evidence.
8. Check stale knowledge warnings.
9. Inspect knowledge distillation prompt config if visible.

Expected:

- The transition from report to memory is understandable.
- Topic memory and Domain memory are distinguishable.
- Git task state is visible as asynchronous evidence.
- A failed/queued Git task does not block UI actions.

Given/When/Then:

- Given a report has reusable learning, when PIC approves distilled cards, then Merge Portal should record Topic/Domain memory and enqueue auditable Git tasks.

### MP-METRIC-001: Manage Metric Set, value, Access Key, and Audit Log

Why this matters:

Metrics must be governed independently from Topic content.

Steps:

1. Click `Metrics`.
2. Open Metric Set hierarchy.
3. Select a Metric Set.
4. Select a Metric in the tree.
5. Review name, key, definition text, SQL definition, value type, Domain, read ACL, write ACL.
6. Edit a safe metadata field and save.
7. Update current value with a reason.
8. Open Access Keys.
9. Create a test read-only key if the form supports it; otherwise inspect existing keys.
10. Revoke the test key if created.
11. Open Audit Log.

Expected:

- Metric hierarchy editing and current value updates are separate actions.
- Domain is required from configured Domains.
- Value update requires actor/reason.
- Access Keys show scope and revocation.
- Audit Log records actions without exposing sensitive raw values by default.

Given/When/Then:

- Given a Metrics admin updates a Metric, when they save metadata, value, or key changes, then each change should be scoped, authorized, and auditable.

### MP-DOCS-001: Use Docs as product and skill onboarding

Why this matters:

The team needs docs to understand and extend the product through skills.

Steps:

1. Click `Docs`.
2. Open SPA product doc.
3. Open Merge Portal product doc.
4. Open Metrics Management doc.
5. Open skill blueprint docs such as `/spa-capture`, `/topicswork`, and `/metricsync` if visible.
6. Switch language.

Expected:

- Docs read like operational product documentation, not raw planning notes.
- Skill blueprints include enough context to install or implement agent behavior.
- Stable product terms such as Topic remain understandable across languages.

## 8. Cross-Product Loop Case

### LOOP-001: Simulate member-to-PIC collaboration

Why this matters:

The real product promise is not any single page. It is the loop from personal capture to central review and memory.

Steps:

1. In Merge Portal Super Admin, configure a Topic and contributor route key.
2. Copy the member route key.
3. In SPA, open Inbox or `Agent -> Settings -> Integrations`.
4. Paste/preview the Merge Portal route key.
5. Confirm SPA resolves Product line, Topic, contributor, role, and template metadata.
6. In SPA Topic Reports, draft a report using the resolved template if available.
7. In Merge Portal Reports/Desk, verify where that report/signal would appear.
8. Use Knowledge Audit to promote report learning if seeded/published data exists.

Expected:

- Route key is the contract between local SPA and central Merge Portal.
- SPA member sees the canonical template source.
- PIC owns template changes in Merge Portal.
- The product story is understandable even if some V0 push/pull pieces are seeded or simulated.

Product critique prompts:

- Where does the loop feel magical or under-explained?
- Can a PM explain the member/PIC boundary after one walkthrough?
- What needs a seed-data button or demo mode?

## 9. Reliability And Non-Functional Cases

### REL-001: Dev-server stability during a long experience session

Why this matters:

Recent testing found port drift, wrong API base, and Vite OOM can destroy the experience before product feedback starts.

Steps:

1. Keep SPA and Merge Portal open for at least 30 minutes.
2. Navigate between Inbox, Artifacts, Topics, Metrics, Agent/Brain, and Merge Portal Docs/Reports/Metrics.
3. Refresh SPA every 5-10 minutes.
4. Refresh Merge Portal every 5-10 minutes.
5. Confirm `5175`, `37622`, and `5174` remain reachable.

Expected:

- No `Failed to fetch` after refresh.
- No `connection refused` on fixed ports.
- No Vite heap out-of-memory crash.
- Error states are product-level errors, not local infrastructure collapse.

### REL-002: Privacy and audit sanity

Steps:

1. Create a Lead with sensitive-looking sample text.
2. Verify saving a Lead does not call external provider unless AI Compile is explicitly triggered or auto-compile is enabled.
3. Trigger one auditable action in Metrics or Knowledge Audit.
4. Confirm audit records action metadata without unnecessary private payload.

Expected:

- Local-first behavior is preserved.
- Audit is useful without leaking raw personal content.

### REL-003: Accessibility and basic usability scan

Steps:

1. Navigate major surfaces using keyboard tab order.
2. Check visible focus state on primary actions.
3. Check buttons with icons have readable labels or titles.
4. Resize browser to a narrower width.
5. Ensure text does not overlap or truncate critical actions.

Expected:

- Main workflows remain usable without pixel-perfect desktop width.
- Icon-only actions are understandable.

## 10. Pass Criteria For The Whole Experience Pass

The build is considered experience-ready for team review when:

- SPA and Merge Portal stay reachable on fixed local ports for the session.
- A PM can explain the product loop after walking through the cases.
- Inbox capture, artifact review, Topic workspace, report drafting, Metrics, and Brain workbench are all reachable and understandable.
- Merge Portal Topic Setup, Reports, Metrics, Docs, and Knowledge Audit are reachable and have clear empty/non-empty states.
- AI dependency failures are retryable and understandable.
- At least one end-to-end story is completed from raw signal to Topic/report/memory or a clearly documented V0 blocker.
- All bugs and critiques are recorded with case IDs.

## 11. Known Deferred Areas

- Real OAuth login.
- Real production Git repo writes.
- Real third-party IM connector dogfood.
- Wails packaged app lifecycle and Pet companion.
- Multi-user permission enforcement with backend auth.
- Automated Playwright coverage for every case in this document.

## 12. Recommended Test Order

1. `SMOKE-001`
2. `SPA-INBOX-001`
3. `SPA-ARTIFACT-001`
4. `SPA-TOPIC-001`
5. `SPA-REPORT-001`
6. `SPA-BRAIN-001`
7. `MP-TOPIC-001`
8. `MP-TOPIC-002`
9. `MP-REPORT-001`
10. `MP-KNOW-001`
11. `MP-METRIC-001`
12. `LOOP-001`
13. `REL-001`
