# 2026-05-26 E2E User Story Test Cases

## Purpose

This plan adds a user-story walkthrough layer on top of unit, integration, and prototype smoke tests. It is meant to answer: can a real operator understand and complete the core SPA + Merge Portal flows after the 2026-05-23 to 2026-05-26 changes?

The scope intentionally follows end-to-end product stories instead of isolated components. The Playwright walkthrough should produce both pass/fail evidence and product critique.

## Current Change Scope Under Test

- Brain AI runtime registry and agent assembly workbench: runtime detection, built-in agents, managed skills, model provider configuration, prompt skills, and action-run traceability.
- SPA topic workflow: create a Topic, capture a Lead, classify it to a Topic, run triage, and inspect trace/provenance.
- SPA report workflow: use Topic Reports to generate a draft from Topic context.
- Merge Portal Topic/Product-line workflow: Google mock auth, Topic directory, report reader, knowledge distillation, Domain memory promotion, Git task visibility.
- Merge Portal Metrics workflow: Metric Set hierarchy, Metric View value update, Audit Log privacy, and Access Key creation.
- Merge Portal Docs/skills workflow: documentation and skill blueprint surfaces for SPA capture, Topics work, and Metrics sync.

## Test Stories

### SPA-E2E-001: Brain runtime and agent assembly are visible

As a user configuring Brain AI, I can see detected runtimes before assigning an agent, inspect runtime health/capabilities/models, open built-in agents, see their skill sets, and inspect model/prompt configuration.

Acceptance checks:

- Brain opens from Settings > Brain.
- Runtimes tab shows Codex CLI, Claude Code CLI, and Model API Provider rows.
- Refresh completes without breaking the page.
- Agents tab shows SPA Default Agent, Inbox Compile Agent, and Topic Report Editor Agent.
- Skill set, managed skills, Model API configuration, lead pipeline defaults, and prompt skills are visible.
- Runs tab is available for action-run traceability.

Critique focus:

- Whether runtime health is actionable enough for non-engineers.
- Whether the agent builder makes skills, prompts, and runtime constraints feel assembled rather than hidden.
- Whether the product explains what each runtime can do before the user assigns it to an agent.

### SPA-E2E-002: Capture a raw idea, triage it, and find traceability

As a user, I can create a Topic, capture a raw lead classified to that Topic, run triage, and verify the resulting artifact/trace keeps the source Lead and classification visible.

Acceptance checks:

- Topic creation works from Topics > Create topic.
- Inbox capture accepts content, source, project/topic suggestion, and artifact tag fields.
- The created Lead is visible in Inbox and can be opened.
- Run Triage completes and routes to a usable artifact or reviewed Lead state.
- Detail view exposes source, Lead id, fields, knowledge tags, classification tags, and artifact outcome.

Critique focus:

- Whether the user can tell if classification to the Topic succeeded.
- Whether the transition from Lead to artifact is understandable.
- Whether trace details are discoverable without becoming noisy.

### SPA-E2E-003: Topic report drafting from local context

As a Topic owner, I can open a Topic Reports tab, understand what context will feed the report draft, generate a draft, then review/edit/save it.

Acceptance checks:

- Reports tab is reachable inside a Topic.
- Report template selection or default template state is visible.
- Date/window controls are visible.
- Generate produces "Topic report generated." and a selected report editor.
- Report editor exposes title, status, content, human notes, review/export/save actions, and trace where applicable.

Critique focus:

- Whether it is clear why a report draft has sparse content when Topic context is thin.
- Whether "weekly" legacy language still leaks into generalized Topic report UX.
- Whether source context selection is explicit enough for trust.

### MP-E2E-001: Published report to knowledge memory promotion

As a PIC or product-line reader, I can open Reports, inspect report publication state, start knowledge distillation, promote useful learning into Topic memory, nominate it to Domain memory, approve it, and see Git task evidence.

Acceptance checks:

- Reports route opens without Topic Desk chrome leakage.
- Published/queued report state is understandable.
- Start knowledge distillation opens Knowledge Audit.
- Topic memory approval changes status.
- Domain memory nomination and approval change status.
- Git task list shows queued/succeeded task evidence for report/memory writes.

Critique focus:

- Whether the journey from report to memory feels causally connected.
- Whether Domain memory approval is distinguishable from Topic memory approval.
- Whether Git task state is useful to a product operator, not just a developer.

### MP-E2E-002: Metrics admin updates are auditable and scoped

As a Metrics admin, I can edit a metric current value, confirm the update, inspect Audit Log without value leakage, and create an Access Key with explicit read/write mode.

Acceptance checks:

- Metrics route opens as first-level product module.
- Metric Set hierarchy is visible.
- Metric View allows saving a current value.
- Audit Log records the value update but does not expose the raw value.
- Access Keys tab lists existing keys and can create a new read/write key.

Critique focus:

- Whether Metric Set editing and Metric View are clearly separated.
- Whether audit privacy is visible and trust-building.
- Whether Access Key creation communicates risk, scope, rotation, and revocation clearly enough.

### MP-E2E-003: Docs and skill blueprints help agent installation

As a builder configuring SPA/Merge Portal capabilities as skills, I can open Docs, switch languages, and find operational docs plus skill blueprints for `/spa-capture`, `/topicswork`, and `/metricsync`.

Acceptance checks:

- Docs route opens as a first-level product-line module.
- The in-app preview loads the selected localized HTML doc.
- Skill blueprint docs are visible and do not expose maintenance metadata as primary UI.
- Language switch preserves "Topic" as a product term.

Critique focus:

- Whether skill blueprints are concrete enough to install into Brain agents.
- Whether docs read like product operation manuals rather than planning artifacts.

### MP-E2E-004: PIC configures Topic template family

As a Topic PIC, I can configure the final PIC output template, edit the AI merge prompt, create member role templates, and bind contributors to role/workstream templates.

Acceptance checks:

- Topic Setup exposes PIC Output Template, PIC Merge Prompt, Member Role Templates, and contributor Template Role controls.
- Importing a PIC output template parses it into editable Markdown.
- Adding a role template makes that role available in the contributor Template Role selector.
- Saving the Topic preserves the template family.
- Route-key preview metadata resolves the contributor's canonical member role template.
- No visible field-mapping table is required for V0.

Critique focus:

- Whether the PIC understands that member inputs and PIC output are intentionally different structures.
- Whether the merge prompt feels powerful without becoming a prompt-engineering IDE.
- Whether contributor template binding is legible enough for non-technical PICs.

### SPA-E2E-004: SPA member drafts from Portal canonical template

As a SPA member paired to a Merge Portal route key, I can generate a Topic report draft using the member role template resolved from Portal.

Acceptance checks:

- Pairing a route key stores Portal topic metadata locally.
- Topic Reports shows the Portal canonical template source when available.
- Generate uses the member role template sections instead of a local structural fork.
- SPA does not offer local structural editing for the Portal canonical template.

Critique focus:

- Whether "Portal canonical template" is understandable to members.
- Whether the user can tell who owns template changes.
- Whether fallback behavior is clear when the Portal template is missing or stale.

## Automation Mapping

`test-plans/playwright/e2e-user-story-walkthrough.mjs` automates the highest-signal subset:

- SPA Brain runtime/agent/skill/compile-preview walkthrough.
- SPA Topic creation + Inbox Lead capture + triage trace walkthrough.
- SPA Topic report generation walkthrough.
- Merge Portal Reports -> Knowledge Audit -> memory/Git task walkthrough when seeded data is present.
- Merge Portal Metrics -> value update -> Audit Log privacy -> Access Key creation walkthrough.
- Merge Portal Topic Setup -> PIC output template -> merge prompt -> member role template -> contributor binding walkthrough.

The script records screenshots and raw JSON under ignored `test-plans/runs/assets-*` directories. A curated Markdown report should be committed only after reviewing the raw evidence.

For real AI materialization checks, the script supports an explicit opt-in:

```bash
E2E_USE_LOCAL_BRAIN_CONFIG=1 node test-plans/playwright/e2e-user-story-walkthrough.mjs
```

This copies the local SPA Brain provider configuration into the isolated temporary E2E database without printing or committing the API key. The default command stays isolated and credential-free.

Latest execution:

- Command: `E2E_USE_LOCAL_BRAIN_CONFIG=1 node test-plans/playwright/e2e-user-story-walkthrough.mjs`
- Run id: `2026-05-26T15-25-39-683Z`
- Result: 6 stories passed. The run used local DeepSeek provider config in an isolated database; `SPA-E2E-002` verified the retryable AI compile failure path after DeepSeek returned invalid JSON, while the other SPA and Merge Portal stories completed functionally.
- Curated report: `test-plans/2026-05-26-e2e-user-story-walkthrough-report.md`

## Manual Or Deferred Coverage

- Real OAuth provider flow.
- Real external Git write side effects beyond local task evidence.
- Real Wails packaged app lifecycle, Finder/DMG launch, pet companion shell behavior, native logs, and crash recovery.
- Real third-party runtime control operations such as restart/stop/log streaming for Claude, Codex, or Cursor.
- Real IM integrations such as SeaTalk, Telegram, QQ Bot, Obsidian, and Admin Portal relays.
- Multi-user concurrent Merge Portal review, feedback pullback into SPA, and long-running task cancellation/retry.

## Pass Criteria

- Automated walkthrough completes without unhandled browser, core server, or Vite crashes.
- Every failed assertion produces a screenshot and critique item.
- Product critique is recorded even when functional checks pass.
- Temporary screenshots/logs remain ignored and are not committed.
