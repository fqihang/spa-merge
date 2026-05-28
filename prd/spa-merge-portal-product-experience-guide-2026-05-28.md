# SPA + Merge Portal Product Experience Guide

Date: 2026-05-28
Audience: product managers, engineers, QA, and AI/agent builders on the same team
Status: current V0 product explanation for experience testing

## 1. Product Thesis

SPA and Merge Portal should be understood as one distributed knowledge-production system.

SPA is the local-first personal work assistant. It catches rough signals, keeps provenance, uses AI Compile to turn signals into structured artifacts, and helps the member prepare Topic-level reports without losing local ownership.

Merge Portal is the centralized Topic and Product line workbench. It manages Domains, Topics, contributors, route keys, report templates, Metric definitions, published reports, PIC review, knowledge distillation, and auditable memory promotion.

The intended operating loop is:

```txt
Capture raw work signal in SPA
  -> AI Compile / human review into artifact
  -> attach to Topic
  -> prepare member report or push signal
  -> Merge Portal aggregates by Domain / Topic / contributor
  -> PIC reviews, merges, comments, publishes
  -> knowledge is distilled into Topic / Domain memory
  -> feedback and next work return to SPA
```

The product is not just a note app, report editor, or dashboard. Its core idea is to make daily fragmented work become durable team knowledge with lower communication cost.

## 2. Core Concepts

| Concept | Owned by | Meaning | Why it exists |
| --- | --- | --- | --- |
| Lead | SPA | Raw captured input from user, clipboard, IM, API, agent route, image, or document | Preserve low-friction intake before forcing structure |
| Artifact / Thread | SPA | Reviewed structured output such as Follow-up, Badcase, Goodcase, Idea, Insight | Make work reusable, searchable, and reportable |
| Topic | SPA + Merge Portal | Durable work direction, problem space, or report unit | Organize research-like work beyond simple projects |
| Domain | Merge Portal | Product-line management boundary that owns Topic roots | Keep Topic taxonomy and Metrics scoped by business domain |
| Report | SPA + Merge Portal | Member/PIC synthesis over a cadence or ad hoc period | Turn accumulated signals into communication output |
| Metric | SPA + Merge Portal | Governed definition/value with ACL and audit trail | Keep business truth independent from Topic notes |
| Runtime | SPA Brain | Execution environment such as local SPA, model API, Codex, Claude, Cursor | Make AI execution explicit and selectable |
| Agent | SPA Brain | Assembled profile using runtime/model, Soul, skills, instructions, context, and policy | Avoid hidden prompt paths and make AI behavior inspectable |
| Skill | SPA Brain | Installable capability contract such as AI Compile, Topic Report Draft, Vision Understanding, Metrics Sync | Let product capabilities become configurable and testable |
| Knowledge Memory | Merge Portal | Approved Topic/Domain learning generated from published reports or distillation | Convert reports into durable organizational knowledge |

## 3. Product Modules

### 3.1 SPA Inbox And Capture

Purpose:

- Receive raw input from the user, local clipboard, image/document import, IM connectors, HTTP/API, Codex/Claude skills, and future agent routes.
- Keep raw material retryable and reviewable before AI Compile.

Current surface:

- SPA URL: `http://127.0.0.1:5175/`
- Navigation: `Inbox`
- Supporting settings: `Agent -> Settings -> Capture`, `Integrations`, `Agent API`

Functional requirements:

- Users can create a Lead manually with source text, title, source metadata, target hint, and Topic-related tags.
- Connectors and APIs should create Leads through the shared capture path, not bespoke one-off storage.
- AI Compile is optional and should remain retryable if model, vision, JSON, or runtime dependencies fail.
- Trace information must explain what happened without turning normal review into a debug console.

Product rationale:

Low-friction capture is the top of the whole system. If users must decide final structure too early, they will not capture enough. SPA should accept rough signals first, then help structure them later.

### 3.2 SPA Artifacts

Purpose:

- Turn Leads into useful work objects: Notes, Follow-ups, Badcases, Goodcases, Ideas, and Insights.
- Keep full-width list/detail/create flows for review and correction.

Current surface:

- Navigation: `Artifacts` section in SPA sidebar.
- Artifact types: Notes, Follow-up, Badcases, Goodcases, Ideas, Insights, Archive.

Functional requirements:

- Users can open each artifact list, create a new item, review details, edit fields, archive, and trace back to source Lead where available.
- AI Compile should populate target-specific fields, not just assign labels.
- Correction actions such as direct edit, conversion, recompile, and wrong-classification feedback should become prompt-quality data.

Product rationale:

Artifacts are the bridge between private raw memory and shared Topic communication. They are shaped enough for reporting, but still owned by the member before being pushed outward.

### 3.3 SPA Topic Workspace

Purpose:

- Give members a local Topic home for related Leads, knowledge, artifacts, reports, agent runs, and access configuration.

Current surface:

- Navigation: `Topics`
- Topic tabs: Overview, Leads, Knowledge, Artifacts, Reports, Agent, Access.

Functional requirements:

- Users can create, rename, pause/archive, and delete Topics.
- Topic detail must show related Leads, knowledge, artifacts, and latest reports.
- Report preparation should emerge from accumulated Topic material, not require the user to rebuild everything manually at reporting time.
- Access and route settings should support the Merge Portal pairing flow.

Product rationale:

Topic is the product's working unit. It is broader than a task and more fluid than a project. It supports research-like workflows where ideas, cases, risks, and unresolved questions gradually become a report or team memory.

### 3.4 SPA Report / Weekly Drafting

Purpose:

- Help members prepare report drafts from selected Topic signals, focus notes, and report templates.

Current surface:

- SPA: `Topic -> Reports`
- Merge Portal templates can provide canonical member-role templates.

Functional requirements:

- Users can select Topic signals, optionally run AI highlight, add focus notes, generate a draft, review/edit/save, and export.
- Submit checks should block empty or untrustworthy report generation.
- Portal-resolved templates should be visible when used, and local fallback behavior should be understandable.

Product rationale:

Reports should be the output of daily knowledge work, not a separate weekly panic. The user remains the editor; AI helps select, rank, and draft.

### 3.5 SPA Metrics

Purpose:

- Provide a local-facing operational Metric workbench that can read and manage governed metric definitions where applicable.

Current surface:

- Navigation: `Metrics`

Functional requirements:

- Users can inspect Product line Metrics, Metric Sets, Access Keys, and current values.
- Metric hierarchy and values should be separated conceptually.
- ACL, audit, and access-key behavior must match Merge Portal Metrics semantics.

Product rationale:

Metrics are business truth, not just Topic annotations. Topic reports may reference Metrics, but Metric definitions, values, ACLs, and audit records need their own governance.

### 3.6 SPA Brain / Agent Settings

Purpose:

- Make AI behavior visible as configured runtimes, agents, skills, prompt packs, runs, and provider settings.

Current surface:

- Navigation: `Agent`
- Settings: `Brain`
- Brain tabs: Runtimes, Agents, Skills, Runs, Model API.

Functional requirements:

- Users can see available runtimes and health/capability information.
- Built-in agent profiles such as SPA Default Agent, Inbox Compile Agent, and Topic Report Editor Agent should be inspectable.
- Skills should explain capability, runtime requirements, permissions, examples, versions, and recent health.
- Model API and Vision API provider settings must be separate.
- AI action history should show what ran, which agent/runtime/skills were used, and how to recover from failure.

Product rationale:

Modern AI products should not hide all intelligence behind one prompt box. SPA needs a visible assembly model: runtime + agent + Soul + skills + context + permissions + prompt contract.

### 3.7 SPA Integrations, Agent API, And Capture Center

Purpose:

- Let outside tools and approved connectors send work into SPA without each connector becoming a separate product island.

Current surface:

- `Agent -> Settings -> Integrations`
- `Agent -> Settings -> Agent API`
- `Agent -> Settings -> Capture`

Functional requirements:

- Connector status, config, manual sync, and failure states should be visible.
- Route-key pairing with Merge Portal should be previewable and accepted through SPA core.
- API/agent capture must preserve source identity and route metadata.

Product rationale:

SPA becomes useful when it is close to where work happens: IMs, coding agents, docs, screenshots, and local tools. The product needs stable ingestion contracts so new sources do not fracture the user experience.

### 3.8 SPA Whiteboard, Archive, And Pet Companion

Purpose:

- Whiteboard supports visual thinking over knowledge references.
- Archive keeps completed or inactive objects discoverable.
- Pet companion is the future lightweight desktop reminder/confirmation surface.

Functional requirements:

- Whiteboard supports folder/tree navigation, cards, links, save, delete, and export.
- Archive should preserve provenance without polluting active work.
- Pet companion must be optional, quiet, and shell-native rather than a fake in-window overlay.

Product rationale:

These modules make SPA feel like a personal workspace rather than only a data intake system.

## 4. Merge Portal Modules

### 4.1 Product Line Shell And Auth

Purpose:

- Provide a Product line workspace with role-aware navigation and Google-login-ready access.

Current surface:

- Merge Portal URL: `http://127.0.0.1:5174/`
- Local mock auth: append `?mock=qihang.feng@shopee.com` if login blocks access.
- Product line example: `ShopeePay`.

Functional requirements:

- Product line header shows the active workspace and language.
- User page confirms identity and permission context.
- Local mock login must remain available for development trial.

Product rationale:

Merge Portal is a shared workspace. Users need to know which Product line, identity, and permission context they are operating in.

### 4.2 Topic Desk

Purpose:

- PICs and contributors review incoming Topic reports/signals, feedback, compiled drafts, and merge-up state.

Current surface:

- Navigation: `Desk`

Functional requirements:

- Topic scope is explicit.
- Reports and signals should be distinguishable lanes.
- Feedback actions should record author, visibility, propagation, and pull status.
- Merge-up actions should preserve provenance.

Product rationale:

The desk is the team communication compression surface. It should reduce meetings and status chasing by making Topic contributions reviewable in one place.

### 4.3 Topic Setup And Super Admin

Purpose:

- Manage Product line Domains, Topic hierarchy, contributors, route keys, cadence, metrics references, and report template family.

Current surfaces:

- `Topic Setup`
- `Super Admin`

Functional requirements:

- Super Admin can create Domain roots and Topics under Domains.
- Topic hierarchy supports up to three levels and prevents cycles/domain mismatch.
- Each Topic has exactly one PIC role.
- Contributors get route keys for SPA/API pushes.
- PIC Output Template, PIC Merge Prompt, and Member Role Templates are configured as a template family.
- Member templates can be bound by contributor role/workstream.

Product rationale:

Topic setup defines the operating contract before collaboration starts: where signals go, who reviews them, and what shape reports should take. Member inputs and PIC output are intentionally not the same template; AI merge handles mapping through the prompt/skill contract.

### 4.4 Reports

Purpose:

- Let readers browse published reports by recent output or by Domain/Topic tree.

Current surface:

- Navigation: `Reports`

Functional requirements:

- Recent reports and by-Topic views are both available.
- Report detail shows Topic, period, publisher, source system, status, HTML/Markdown output, and latest Topic path.
- Report publication should be separate from draft editing.

Product rationale:

The report reader is the shared output layer. It gives non-PIC readers a clean way to understand what has been published without entering setup or merge workflows.

### 4.5 Knowledge Audit And Domain Knowledge Repo

Purpose:

- Convert published reports into durable Topic and Domain memory through PIC-approved distillation.

Current surface:

- `Knowledge Audit` is reached from report/knowledge workflows.

Functional requirements:

- PIC can start manual knowledge distillation from reports.
- Experience cards can be approved as Topic memory or nominated to Domain memory.
- Domain candidates require approval before becoming Domain memory.
- Git submit tasks are queued/audited; UI actions must not depend on foreground Git success.
- Stale Topic knowledge warnings should identify Topics needing fresh distillation.
- Prompt config for distillation should be visible/editable enough for product iteration.

Product rationale:

Reports are not the end state. The long-term value is durable knowledge that survives report cadence and can be synced back into SPA or other agent workflows.

### 4.6 Metrics Management

Purpose:

- Manage Metric definitions, Metric Sets, hierarchy, values, ACL, access keys, and audit trail independently from Topic setup.

Current surface:

- Navigation: `Metrics`
- Tabs include Metric Set hierarchy, Metric registry/value surfaces, Access Keys, and Audit Log depending on current build state.

Functional requirements:

- Metric Set editing manages hierarchy and metadata.
- Metric current values are updated in the Metric view, not inside the hierarchy table.
- Domain is required and must come from configured Domains.
- Read/write ACLs are email-based.
- Access Keys use explicit scopes and revocation.
- Audit Log records value, definition, hierarchy, key, and delete actions without leaking sensitive raw values by default.

Product rationale:

Metrics are shared business infrastructure. They need access control and audit quality closer to a system of record than a note-taking feature.

### 4.7 Docs And Skill Blueprints

Purpose:

- Explain SPA, Merge Portal, Metrics, permission model, APIs, and recommended agent skill blueprints.

Current surface:

- Navigation: `Docs`

Functional requirements:

- Docs are available as first-level Product line content.
- Language switching should preserve stable product terms such as Topic.
- Skill blueprints such as `/spa-capture`, `/topicswork`, and `/metricsync` should be operational enough for agent builders.

Product rationale:

The product is becoming an agentic work platform. Docs are not decoration; they are onboarding and extension instructions for PMs, engineers, QA, and AI agents.

## 5. Cross-Product Golden Paths

### Golden Path A: Member Captures And Structures Work

1. Member captures rough signal into SPA Inbox.
2. AI Compile or manual review turns it into an artifact.
3. Artifact is attached to a Topic.
4. Member uses Topic Reports to draft a report from selected signals.
5. Report or signal can be pushed toward Merge Portal through route metadata.

### Golden Path B: PIC Configures Topic Collaboration

1. PIC/Super Admin creates Domain and Topic.
2. PIC adds contributors and route keys.
3. PIC configures member role templates and PIC output template.
4. Contributors use route keys/templates from SPA.
5. PIC reviews incoming reports/signals in Topic Desk.

### Golden Path C: Report Becomes Memory

1. PIC publishes or reviews a Topic report.
2. Knowledge distillation creates experience cards.
3. PIC approves Topic memory.
4. PIC nominates and approves Domain memory when generally reusable.
5. Git submit tasks record knowledge artifact output.

### Golden Path D: Metric Is Governed And Used

1. Metrics admin defines Metric and Metric Set hierarchy.
2. Admin configures Domain and ACL.
3. Metric value is updated with reason and actor.
4. Audit Log records the change.
5. Topic/report users can reference trusted Metric definitions.

### Golden Path E: AI Agent Behavior Is Inspectable

1. User opens Brain workbench.
2. Runtimes show local/provider/desktop capabilities.
3. Agent profile shows Soul, runtime, model, skills, context, and run policy.
4. Skill detail explains what will run.
5. Runs show success/failure/retry trace after AI actions.

## 6. Quality Principles For Experience Testing

- The product must make the work loop understandable: capture -> artifact -> Topic -> report -> Portal -> memory.
- The user should always know whether they are operating locally in SPA or centrally in Merge Portal.
- Empty states should teach the next action without feeling like marketing.
- AI actions should be retryable and explain failures in product language.
- Shared objects should be auditable: route keys, metrics, reports, knowledge memory, and AI runs.
- Local-first privacy must be preserved: raw personal material should not silently leave the local machine.
- Dev-server stability is part of the local product experience. SPA and Merge Portal should not require port guessing or tolerate frequent Vite crashes during testing.

## 7. Out Of Scope For This Experience Pass

- Real Google OAuth token exchange.
- Real external Git writes beyond local queued/audited task evidence.
- Real third-party IM production integrations.
- Wails packaged DMG lifecycle and native pet companion behavior.
- Multi-user concurrency and role enforcement under real backend auth.
- Production-grade cloud Admin Portal flows.

