---
artifact: prd
version: "1.0"
created: 2026-05-22
status: draft
---

# PRD: Thread Artifact Workflow And AI Compile Routing

## Overview

### Problem Statement

SPA captures many kinds of raw work fragments: office IM messages, clipboard text/images, coding-agent discussions, browser captures, API/skill messages, and future scheduled data listeners. These fragments are valuable, but they should not stay as raw leads forever. Weekly/report work and Topic knowledge work need clearer artifact types, especially case studies, problem analysis, solution analysis, ideas, experiments, and follow-ups.

The current product direction needs a stronger domain model:

- `Lead` is the raw intake object and appears in Inbox.
- `Thread` is the canonical base work object for ongoing knowledge artifacts.
- AI Compile should not only classify a lead. It should transform raw input into the target artifact's structure.
- Humans must be able to correct AI mistakes and recompile into another artifact type from the original raw input.

### Solution Summary

Introduce a thread-derived artifact system:

```txt
External API / IM / Agent / Clipboard / Listener
  -> Lead in Inbox
      -> AI Compile routing
          -> Follow-up Note | Badcase | Goodcase | Idea | Verification Test
              -> Human review / correction
                  -> Topic knowledge browsing
                      -> Report material / Merge Portal push
```

Supported thread-derived types:

- `lead`: raw captured input in Inbox.
- `follow_up`: generic follow-up note, lightweight knowledge point, todo-like message, or fallback when AI cannot confidently classify into a more specific type.
- `badcase`: negative case study with problem, impact, analysis, root cause/hypothesis, attempted solution, and lesson.
- `goodcase`: positive case study with useful pattern, why it worked, reusable practice, constraints, and evidence.
- `idea`: proposal, opportunity, or product/technical thinking that needs refinement.
- `verification`: test/experiment design with idea, hypothesis, validation conditions, and success/failure criteria.

### Target Users

- Individual SPA users capturing fragmented work signals.
- Topic owners reviewing knowledge, cases, ideas, and verification tests.
- Members preparing report material without starting from a blank weekly report.
- Future PICs consuming pushed signals and reports in Merge Portal.

## Goals & Success Metrics

### Goals

1. Make case studies first-class artifacts through `badcase` and `goodcase`.
2. Make AI Compile route raw leads into structured artifacts, not just labels.
3. Let users manually correct AI classification by converting an item to another type using the original raw lead plus user instruction.
4. Make `verification` a first-class advanced artifact attached to a Topic.
5. Keep every type usable as a list/detail tab with direct create and AI-assisted create flows.

### Success Metrics

| Metric | Current Baseline | Target | Timeline |
|--------|------------------|--------|----------|
| Lead-to-artifact review success | Raw leads mostly become ideas/gaps/notes | 80% of manually compiled leads produce a usable draft artifact | V0.2 |
| Manual correction support | Ad hoc editing only | User can convert any supported artifact to another supported type with source provenance | V0.2 |
| Topic artifact coverage | Topic mostly shows leads/ideas/gaps/notes | Topic shows badcases, goodcases, ideas, verification tests, and follow-ups | V0.3 |
| Verification creation | Not first-class | Verification can be created directly or AI-suggested from idea/goodcase/badcase | V0.3 |

### Non-Goals

- Do not auto-create Topics from AI classification.
- Do not auto-push compiled artifacts to Merge Portal.
- Do not require every lead to be immediately classified.
- Do not build full reminder scheduling for follow-up notes in this slice; reserve fields and UI space.
- Do not implement production scheduled data listeners in this slice; only keep the interface direction.

## User Stories

| ID | User Story | Priority |
|----|------------|----------|
| US-1 | As a user, I want external tools and IM channels to write raw inputs into Inbox as Leads so that SPA becomes my work intake layer. | P0 |
| US-2 | As a user, I want to manually trigger AI Compile on a Lead so that it becomes a structured artifact draft. | P0 |
| US-3 | As a user, I want to choose a desired target type during clipboard capture while still saving to Inbox first so that AI can use my intent when compiling. | P0 |
| US-4 | As a user, I want Leads to become follow-up notes, badcases, goodcases, ideas, or verification tests so that my fragments become useful Topic knowledge. | P0 |
| US-5 | As a user, I want to directly create badcases, goodcases, ideas, follow-ups, and verification tests when I already know the type. | P0 |
| US-6 | As a user, I want to correct a wrong type by converting it to another type with AI help and original raw source context. | P0 |
| US-7 | As a user, I want to create a verification test from an idea, badcase, or goodcase with AI-suggested experiment content so that I can validate thinking. | P1 |
| US-8 | As a Topic owner, I want Topic pages to show badcases, goodcases, ideas, verification tests, and follow-ups so that I can browse Topic knowledge before reporting. | P1 |

## Scope

### In Scope

- Thread-derived artifact taxonomy.
- Lead AI Compile routing with default manual trigger.
- Product configuration toggle: auto AI Compile incoming leads, default `off`.
- Clipboard target-type hint dropdown that stores user intent on the Lead.
- Direct create flows for follow-up, badcase, goodcase, idea, and verification.
- List/detail pages for each type, sorted newest-first.
- Manual type correction and AI-assisted conversion to another type.
- Verification test model and Topic-required validation.
- Topic pages showing each supported artifact type.
- Prompt requirements for lead distribution compile and target-structure transformation.

### Out of Scope

- Production reminder scheduling and due-date notifications for follow-up notes.
- Automatic scheduled scraping/listening jobs beyond API/interface preparation.
- Cloud sync of every artifact type.
- Automatic Merge Portal push after compile.
- Arbitrary user-defined artifact schemas.

### Future Considerations

- Due date, reminder, and recurring follow-up behavior.
- Scheduled listeners for selected data sources.
- Batch AI Compile over selected Inbox leads.
- Custom organization schemas for badcase/goodcase/verification.
- Verification result tracking and experiment analytics.

## Solution Design

### Functional Requirements

#### FR-1: External Intake Into Leads

- SPA must expose API/intake surfaces for office IM, Codex agent, Claude agent, skills, browser capture, clipboard, and future listeners.
- External inputs land as `lead` objects in Inbox first.
- Each Lead preserves raw content, source channel, sender/tool metadata, attachments, capture time, idempotency key when available, and optional requested target type.
- Future scheduled listeners should also write normalized Leads, not direct artifacts, unless explicitly configured otherwise.

#### FR-2: AI Compile Routing

- AI Compile routing is configurable through Brain/prompt settings.
- Incoming Leads are not automatically AI-compiled by default.
- A product config toggle controls whether new Leads auto-run AI Compile routing. Default is `off`.
- Manual `AI Compile` from Inbox always remains available.
- Routing is not simple classification. If AI chooses a target type, it must produce that target type's structured draft fields.
- AI Compile input must include:
  - Raw Lead content.
  - Source metadata and attachments.
  - User requested target type, if present.
  - Existing configured Topics only.
  - Target artifact schemas.
  - Relevant prompt/rules/persona context.
- AI Compile output must include:
  - Proposed target type.
  - Structured artifact draft.
  - Matched existing Topic when confident.
  - Confidence and rationale.
  - Open questions or warnings.
  - Source provenance.
- V0 may map the structured artifact draft onto the current Thread fields (`title`, `description`, `problem`, `question`, `answer`, tags, metadata), but the product contract remains schema-aware conversion rather than simple type classification.

#### FR-3: Clipboard Target Hint

- Confirmed clipboard capture still saves to Inbox as a Lead by default.
- Clipboard confirmation UI includes an optional target dropdown: Lead/default, Follow-up, Badcase, Goodcase, Idea, Verification.
- The dropdown does not directly create the chosen artifact.
- The selected target is stored as `requested_target_type` or equivalent Lead metadata.
- When AI Compile runs, the requested target is passed as user intent. AI should respect it when reasonable, but may warn if the content does not fit the requested schema.

#### FR-4: Thread-Derived Artifact Types

All derived artifact types share:

- `id`
- `type`
- `title`
- `topic_id` when applicable
- `status`
- `source_lead_id` or `source_thread_id`
- `source_refs`
- `raw_source_snapshot`
- `structured_payload`
- `ai_compile_run_id`
- `created_at`
- `updated_at`
- `archived_at`

Type-specific schemas:

| Type | Purpose | Required / Important Fields |
|------|---------|-----------------------------|
| `follow_up` | General follow-up note, fallback note, knowledge point, or lightweight todo | title, summary/body, suggested next action, optional owner, optional due date placeholder, source refs |
| `badcase` | Negative case study for report and learning | situation/context, observed problem, impact, analysis, root cause or hypothesis, attempted/possible solution, lesson, evidence/source |
| `goodcase` | Positive case study and reusable pattern | situation/context, what worked, why it worked, impact, reusable practice, constraints, evidence/source |
| `idea` | Proposal/opportunity/thinking artifact | problem/opportunity, idea/proposal, rationale, Topic relationship, critique, suggestions, affirmations, next action |
| `verification` | Experiment/test design | Topic, idea, hypothesis, validation method, validation conditions, success criteria, failure criteria, evidence/metric, status |

#### FR-5: Direct Create And AI-Assisted Create

- Badcase, goodcase, idea, follow-up, and verification can be created directly from their own tab.
- Direct create from a tab opens a full create page with save/cancel and return-to-list behavior.
- Creating from another type's detail page may open a modal create form using the same internal form component and save logic.
- Modal and full-page create flows must share validation, field mapping, save API, and AI-assist behavior.
- Users can create badcase/goodcase/idea directly when they already know they want to report a case or idea.
- Users can ask AI to initialize or improve the create form using selected source context.

#### FR-6: Manual Correction And Type Conversion

- Every detail page exposes a correction action such as `Convert to...` or `Recompile as...`.
- When the user chooses target type B from type A, SPA loads a type B create form.
- The conversion prompt receives:
  - Original raw Lead/source data.
  - Current artifact content.
  - User instruction: "convert to type B".
  - Target type B schema.
  - Existing configured Topics.
- The original artifact is not silently overwritten. The user reviews the type B draft and chooses save/cancel.
- Saved conversions preserve provenance linking source Lead, original artifact, AI Compile run, and new artifact.

#### FR-7: Verification Test

- Verification is an advanced artifact for validating ideas, assumptions, case lessons, or solution hypotheses.
- Every verification must attach to an existing Topic. Without Topic, verification is invalid because the experiment has no work context.
- If a Lead or user hint requests verification but no existing Topic is available, the system should not create an unscoped verification. It should either fall back to idea/follow-up or ask the user to select a Topic.
- Verification can be created directly from the Verification tab.
- Verification can be AI-suggested from badcase, goodcase, or idea detail pages.
- AI-assisted verification should propose:
  - idea/assumption to test
  - hypothesis
  - validation method
  - validation conditions
  - success/failure criteria
  - evidence or metric to observe
  - likely risk or bias
- Human review is required before save.

#### FR-8: Topic Views

- A Topic page must let users view relevant badcases, goodcases, ideas, verification tests, and follow-ups.
- Each Topic artifact section can initially be a simple tab/filter/list; it should not become a heavy dashboard.
- Topic report readiness should be able to draw from all supported artifact types.

### User Experience

General pattern:

- Each artifact tab opens a list page.
- Lists are sorted by `updated_at` or `created_at`, newest first.
- Clicking a row opens a dedicated detail page.
- Detail pages have a clear back-to-list action.
- Each tab has a create action.
- Create can be launched as a full page from the type's own tab or as a modal from another type's detail page.
- Artifact tabs must not render as a narrow left pane with an unused right-side area. SPA should use an engineering artifact harness that guarantees one shared interaction contract: full-width list, dedicated detail page, dedicated create page, and shared modal create for cross-type flows.
- Default list/detail surfaces hide internal metadata unless it supports an active user decision.

Inbox behavior:

- Inbox shows Leads.
- The user can manually run AI Compile on a selected Lead.
- If auto-compile is enabled, SPA may compile after Lead creation, but the result should still be reviewable and reversible.

Detail behavior:

- Details show source material, structured fields, Topic assignment, AI Compile output, and correction actions.
- Manual correction should feel like creating a better artifact from the original source, not editing hidden classification fields.

### Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| AI cannot confidently classify | Keep as Lead or produce follow-up draft with low confidence and question |
| User requested Badcase but content looks like Idea | Respect user intent if possible; otherwise produce warning and ask for review |
| Verification requested without Topic | Block save and require selecting an existing Topic |
| User converts Idea to Badcase | Open Badcase create form initialized from raw Lead + current Idea + user instruction |
| Source Lead missing | Allow manual creation but show provenance missing |
| Auto-compile fails | Keep Lead in Inbox with failed compile status and retry action |
| AI suggests new Topic | Reject the new Topic suggestion; ask user to choose from existing Topics or create Topic manually first |

## Technical Considerations

### Constraints

- Existing code may currently model `Lead` separately from `Thread`. The product model can converge conceptually on Thread as base while preserving compatibility tables/APIs temporarily.
- Topic creation remains human-managed.
- Auto AI Compile default is off to avoid surprising users and wasting tokens.
- Prompt output should be JSON with schemas per target artifact type.

### Integration Points

- Office IM API: writes normalized Leads.
- Codex/Claude agent adapters: write Leads with source session metadata.
- Clipboard capture: writes Leads with optional requested target type.
- Brain prompts: lead distribution compile and target-specific artifact compile.
- Merge Portal: later consumes approved signal/report material from supported artifact types.

### Data Requirements

- Add or normalize `thread.type` values: `lead`, `follow_up`, `badcase`, `goodcase`, `idea`, `verification`.
- Store target-type hints on Leads.
- Store compile outputs and prompt versions for audit.
- Store source links between Lead, derived artifact, conversion source, and verification target.
- Add nullable due-date/reminder fields for follow-up future use.
- Enforce `topic_id` required for verification.

## Dependencies & Risks

### Dependencies

| Dependency | Owner | Status | Impact if Delayed |
|------------|-------|--------|-------------------|
| AI Compile service contract | SPA engineering | Needed | UI/API/MCP compile paths continue drifting |
| Target schemas and prompts | Product + engineering | Needed | AI only classifies instead of transforming |
| Topic configured-only boundary | SPA engineering | Existing direction | Verification and routing may attach to invalid Topics |
| List/detail/create component reuse | SPA frontend | Needed | Modal/page create flows diverge |

### Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Too many tabs make SPA complex | Medium | High | Keep list/detail consistent and hide internal metadata |
| AI transformation feels wrong | High | Medium | Make manual correction and recompile-as flows first-class |
| Follow-up becomes too vague | Medium | Medium | Treat follow-up as fallback and future reminder surface, not a dumping ground |
| Verification feels too advanced | Medium | Medium | Keep it Topic-scoped and AI-assisted from existing artifacts |
| Auto-compile surprises users | Medium | High | Default off; show config clearly and keep manual review |

## Timeline & Milestones

| Milestone | Description | Target |
|-----------|-------------|--------|
| M1 | Define thread-derived schemas and prompt contracts | Next planning slice |
| M2 | Add AI Compile routing toggle and Lead requested target hint | V0.2 |
| M3 | Implement list/detail/create flows for follow-up, badcase, goodcase, idea, verification | V0.2 |
| M4 | Add manual correction/recompile-as flow | V0.2 |
| M5 | Add verification Topic-required flow and AI-assisted verification from idea/badcase/goodcase | V0.3 |
| M6 | Add Topic views for all artifact types and report-material selection | V0.3 |

## Open Questions

- Should `lead` become a true `Thread` subtype in storage, or remain a separate table with a unified domain adapter?
- Should a single Lead be allowed to compile into multiple artifacts, or exactly one primary artifact plus optional suggestions?
- What status model should be shared across follow-up, badcase, goodcase, idea, and verification?
- Should follow-up due dates be stored now even if reminders are deferred?
- Should verification results later become a separate artifact type or remain fields on verification?

## Appendix

### Related Documents

- [requirements.md](/Users/qihang.feng/Documents/AI/s-personal-assistance/prd/requirements.md)
- [brain-prompts.md](/Users/qihang.feng/Documents/AI/s-personal-assistance/prd/brain-prompts.md)
- [development-plan.md](/Users/qihang.feng/Documents/AI/s-personal-assistance/prd/development-plan.md)

### Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-05-22 | Codex | Initial draft from user requirements |
