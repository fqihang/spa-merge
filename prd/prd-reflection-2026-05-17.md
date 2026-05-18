# SPA PRD Reflection Report

Date: 2026-05-17

Status: Product reflection and recommendation report. This document does not automatically supersede existing requirements. Treat recommendations as candidates for user review and future OpenSpec changes.

## Executive Summary

The current SPA PRD has a strong product spine:

```txt
Fragment capture -> Lead -> Pipeline/Agent work -> Human review -> Durable artifact
```

The main product risk is not lack of ideas. The risk is that the PRD now contains three large ambitions at once:

1. A local personal assistant that captures scattered work fragments.
2. An agentic workspace with rules, proactive suggestions, integrations, and tool delegation.
3. A future cloud/group Merge Portal for PIC weekly synthesis and feedback.

The strongest near-term recommendation is to make one personal workflow unmistakably valuable before broadening scope:

```txt
One Project / One Week:
Capture fragments during the week
  -> review source candidates
  -> generate a template-aligned Project Report
  -> preserve trace/provenance
  -> identify next actions or merge candidates
```

This should become the next product validation spine. It proves individual value, creates trusted artifacts, and supplies the future group portal with reviewed material.

## Source Material Reviewed

- `prd/requirements.md`
- `prd/development-plan.md`
- `prd/product-redesign.md`
- `prd/weekly-reports.md`
- `prd/whiteboard.md`
- `prd/group-communication-ost.md`
- `prd/group-portal-opportunity-review.md`
- `prd/group-portal-user-stories.md`
- `Merge-Portal/docs/*`
- Current renderer and API surfaces in `src/renderer/App.tsx`, `src/core/server.ts`, `src/core/db.ts`, and `src/shared/types.ts`

## Current Product Reality

### Implemented Or Partially Implemented

- Desktop Electron shell with Dock/tray behavior.
- Lead capture through manual entry, clipboard prompt, image lead path, Chrome extension direction, CLI/API/MCP surfaces.
- Inbox as a list-first Lead queue with focused detail page.
- Lead processing into idea/gap threads or default Note artifacts.
- Notes, Ideas, Gaps, Archive lenses.
- Project workspace with Overview, Leads, Knowledge, Threads, Reports, Agent Runs placeholder, and Access.
- Project Reports with week selection, template import, draft generation, editing, AI review, export, and project Markdown bundle.
- Whiteboard MVP with boards, folder paths, tabs, canvas cards, source cards, groups, connections, pan/zoom, auto-save, and `.canvas` export.
- Agent section with Chat, Settings, Suggestions, Agent, Brain, Integrations, Rules placeholder, and Agent API placeholder.
- Telegram/inbound routing foundation and Project/Topic routing keys.
- OpenSpec workflow for future reviewable development.

### Important Gaps

- Project Reports do not yet have a true source review step across Leads, Threads, Notes, Gaps, and inbound signals.
- `ProvenanceLink` is documented but not implemented as a generic substrate.
- PipelineRun and AgentStep are not first-class user-visible records.
- Agent Rules, Agent API, and Agent Workbench are placeholders.
- Proactive suggestions exist as candidate cards, but not as durable objects with decision history.
- Project workspace still leaks internal concepts: `Threads`, `Agent Runs`, normal `active` status, and internal metrics appear despite PRD guidance to productize or hide them.
- Group Portal is well explored but not yet connected to a proven local MergeProposal loop.

## User Scenarios That Should Drive The PRD

### Scenario 1: Capture A Work Fragment Before Context Is Lost

User has a meeting thought, webpage, screenshot, code-agent badcase, IM message, or local document reference.

Desired outcome:

- Save it in seconds without deciding final structure.
- Know it landed in Inbox as a Lead.
- Later see why SPA classified it and what artifact it became.

Implication:

- Capture should remain lightweight.
- Inbox needs a fast review path, not a heavyweight form.
- Source provenance must be visible from the beginning.

### Scenario 2: End-Of-Week Project Report Without Memory Burden

User opens a Project on Thursday or Friday and asks what can become the weekly report.

Desired outcome:

- SPA shows candidate material by report section.
- Confirmed facts, unconfirmed fragments, unresolved gaps, and weak evidence are separated.
- User selects sources, generates the draft, reviews warnings, edits, and marks ready.

Implication:

- Project Reports should be the next proof-of-value surface.
- The source review step is more important than adding new modules.

### Scenario 3: Turn Messy Thinking Into A Usable Artifact

User has multiple notes, ideas, gaps, and source snippets around one project topic.

Desired outcome:

- Use Chat or Whiteboard to reason over them.
- Convert selected cards or discussion output into a Lead, Note, Gap, Idea, or report source.
- Preserve what source material supported the outcome.

Implication:

- Whiteboard should remain optional thinking space, but needs a deliberate handoff into the artifact pipeline.
- Chat should not become a hidden mutation engine.

### Scenario 4: Ask The Right Tool Or Person At The Right Time

SPA notices a weak report, stale Lead, unresolved gap, code task, or possible merge candidate.

Desired outcome:

- User sees a sparse suggestion with evidence, why now, confidence, privacy note, and one recommended action.
- Accepting creates a local action, opens a source, or copies a prompt.
- External action still requires approval.

Implication:

- Suggestions should become durable review objects only after source/provenance is strong.
- Rules/persona must define when SPA is silent.

### Scenario 5: Promote Local Work Into Group Context

User has a reviewed idea, badcase, weekly section, or report output that may help a group.

Desired outcome:

- SPA prepares a local MergeProposal with redaction, source evidence, route key, and explicit approval.
- Group Portal receives only approved material.
- Feedback later returns under the original local signal.

Implication:

- Local MergeProposal should precede cloud implementation.
- Group Portal should remain simulated/prototype until local provenance and approval are real.

### Scenario 6: PIC Weekly Synthesis

PIC opens a Topic Group for a week.

Desired outcome:

- See who pushed, who is missing/late, and which sections are weak.
- Review source sections without reading every raw report.
- Accept, request evidence, request clarification, suggest rewrite/redaction, or convert to action/contract.
- Produce a TopicGroupWeeklySynthesis.

Implication:

- Group Portal V0 should be a synthesis desk, not a broad portal home.
- Feedback should stay signal-native.

## Five Reflection Rounds

### Round 1: Who Is The First Product Really For?

Current PRD direction:

- Primary user is a Mac-based knowledge worker.
- Future group PIC and group member workflows are also heavily specified.

Reflection:

- The personal user is still the sharper starting point.
- Group Portal makes strategic sense, but it depends on trusted local artifacts.
- If SPA cannot reduce one person's weekly recall burden, the group merge layer will lack reliable input.

Recommendation:

- Treat `Personal Project Report Readiness` as the near-term north star.
- Keep Group Portal as a design/prototype track, not the next implementation center.
- Add a PRD distinction between:
  - `Current personal MVP`
  - `Local merge readiness`
  - `Future cloud/group collaboration`

Suggested success metric:

- For one active Project, user can produce a credible weekly report from captured fragments in under 15 minutes with source warnings visible.

### Round 2: Is The Capture Flow Clear Enough?

Current PRD direction:

- Lead-first capture is correct.
- Inbox is list-first and should not be a generic CRUD page.
- Capture supports text, image, webpage, selected text, documents, IM, CLI, MCP, and future skills.

Current product reality:

- Manual capture and clipboard capture exist.
- Lead detail shows classification/proposals/default Note outcomes.
- Inbound routing exists, but chat routing is still explicitly not implemented in the local inbound router.

Reflection:

- Capture sources are numerous, but user review ritual is under-specified.
- The key user question is not "can I capture this?" but "what should I do with captured fragments later?"
- Inbox needs review modes tied to user jobs: process, confirm source, create report material, ask clarification, archive.

Recommendation:

- Add an `Inbox Review Ritual` requirement:
  - daily quick review for new Leads
  - weekly report-prep review for Project-specific sources
  - explicit no-artifact/archive resolution
- Make source type and route health visible but not dominant.
- Avoid adding more capture channels until the review loop is smooth.

### Round 3: Are Artifacts Trustworthy Enough?

Current PRD direction:

- Provenance-first artifacts are central.
- Trace panels exist in places.
- Generic `ProvenanceLink` is planned but not implemented.

Current product reality:

- Lead, Thread, Entry, Weekly Report, and Whiteboard all carry partial source context.
- Reports still primarily store confirmed knowledge ids; next model should add Leads, Threads, Notes, Gaps.
- Suggestions and future MergeProposal depend on provenance but do not yet have a shared substrate.

Reflection:

- SPA's trust promise depends on being able to answer: "Why does this artifact exist?"
- Trace cannot remain a set of per-screen custom panels.
- Without generic provenance, Project Reports, Suggestions, MergeProposal, and Group Portal will each invent their own source model.

Recommendation:

- Promote `ProvenanceLink` before major Agent or Group work.
- Define a small relation vocabulary:
  - `created_from`
  - `summarized_from`
  - `supports`
  - `contradicts`
  - `selected_for_report`
  - `reviewed_by_human`
  - `proposed_for_merge`
- Add a reusable trace adapter for Lead, Note, Thread, WeeklyReport, Suggestion, and later MergeProposal.

### Round 4: What Should The Agent Actually Do Next?

Current PRD direction:

- Agent should include Chat, Settings, Suggestions, and future Agent Workbench.
- Rules/persona govern behavior across surfaces.
- Suggestions should be sparse, evidence-backed, and approval-aware.

Current product reality:

- Chat and Brain are usable.
- Rules, Agent API, and Agent Workbench are placeholders.
- Suggestions exist as local candidates and scan selection, but not as durable objects with statuses.

Reflection:

- The agent product promise is credible, but it risks becoming a broad placeholder zone.
- The first valuable agent behavior should be "help me complete this week's project memory" rather than "do arbitrary agent tasks."
- The Rules surface matters because it creates trust boundaries before proactivity.

Recommendation:

- Narrow the first Agent slice to:
  - editable persona/rules
  - sparse Project Report readiness suggestions
  - tool prompt suggestions for Codex/browser/model
  - no external action without explicit approval
- Defer Agent Workbench until there are real PipelineRun/AgentStep records.
- Make Suggestions durable only after ProvenanceLink exists or as part of the same slice.

### Round 5: Is Group Portal Too Early?

Current PRD direction:

- Group Portal V0 is PIC-first.
- The latest direction is a PIC Synthesis Desk with signal-native feedback.
- Topic Group management belongs in Admin/Settings, not the homepage.

Current product reality:

- Merge Portal prototype and docs exist.
- Local SPA does not yet have real MergeProposal, redaction, approval, push, pull, or feedback reattachment.

Reflection:

- Group Portal has a strong product shape, but the dependency chain is long.
- The riskiest assumption is not UI layout. It is whether local reviewed material can become clean group input and whether PIC feedback is better than chat.
- Building cloud collaboration before local merge approval will blur privacy and trust.

Recommendation:

- Define local `MergeProposal` as the bridge object before building production portal sync.
- Keep Merge Portal prototype fixture-driven until:
  - Project Reports source review works
  - ProvenanceLink exists
  - local merge approval/redaction exists
  - feedback can reattach under local source signals
- Use simulated PIC tests to validate the Synthesis Desk while local SPA builds the input supply.

## Requirement Comparison And Suggestions

| Area | Current PRD Direction | Current Product Reality | Recommendation |
| --- | --- | --- | --- |
| Product spine | Lead -> Pipeline -> Review -> Artifact | Mostly visible through Inbox, lead process, Notes/Threads, Reports | Keep this as the main story; do not add peer top-level concepts until this loop is smooth |
| Capture | Many sources, lead-first | Manual, clipboard, image, Chrome/CLI/API direction, Telegram routing foundation | Pause new capture channels; improve review and source resolution |
| Inbox | Gmail-like list-first queue | Implemented direction appears mostly aligned | Add explicit daily/weekly review rituals and bulk resolution |
| Lead processing | Should produce proposals or default Note | Implemented default Note/threads behavior exists | Add clearer "why no artifact" and "include in report" actions |
| Project workspace | User-facing jobs only; hide internal concepts | Current tabs still include `Threads` and `Agent Runs`; normal status visible | Rename/hide internal tabs; make Overview a report-readiness hub |
| Project Reports | Proof of value; source review; template readiness | Generation/edit/review/export exists; source model still limited | Make Project Reports Source Review the next P0 slice |
| Provenance | Generic trace substrate needed | Custom trace panels and metadata fragments | Implement `ProvenanceLink` before Suggestions/Merge work |
| Whiteboard | Visual thinking workspace, optional pipeline input later | MVP exists; not auto-ingested | Add deliberate "send selected cards to Inbox/Report source" later; do not make it central now |
| Chat | Pure conversation, local knowledge context | Implemented with local transcript | Add PM Discussion Partner mode only after running brief behavior is defined |
| Rules/persona | First-class assistant conduct layer | Placeholder | Build minimal Rules before stronger proactivity |
| Suggestions | Sparse, evidence-backed, reviewable | Candidate cards exist; durable object/status incomplete | Tie first suggestions to report readiness and stale Leads |
| Inbound routing | Normalize external messages | Data/API foundation exists; chat route still ignored locally | Finish routing outcomes before adding more connectors |
| MergeProposal | Local bridge to group | Documented, not implemented | Build local-only MergeProposal after provenance/source review |
| Merge Portal | PIC Synthesis Desk | Prototype/docs exist | Keep fixture-driven; production gated by local merge |
| PRD structure | Requirements are canonical | Requirements file is becoming a dense history of decisions | Split current scope, scenarios, and release slice to reduce cognitive load |

## Recommended PRD Improvements

### 1. Add A Current Scope Section

The PRD should explicitly separate:

- `Now`: personal local SPA MVP
- `Next`: local merge readiness
- `Later`: cloud group portal

This will prevent future implementation from jumping between local assistant, agent workbench, and cloud portal without a clear release slice.

### 2. Add A Scenario-Based PRD File

Create `prd/user-scenarios.md` with the six scenarios in this report. Use it as the product lens before adding features.

The current PRD is strong on objects and surfaces, but weaker on end-to-end user jobs.

### 3. Convert Project Reports Into The Next Validation Slice

Recommended slice:

```txt
Project Report Readiness
  -> source candidates by section
  -> source quality labels
  -> user include/exclude review
  -> generate draft
  -> AI review warnings
  -> ready/export
```

This is the most coherent near-term user value.

### 4. Clean Up Project Workspace IA

Recommended user-facing tabs:

- `Overview`
- `Leads`
- `Knowledge`
- `Reports`
- `Settings`

Hide or rename:

- `Threads` -> integrate as `Ideas & Questions` or show under Knowledge/Leads.
- `Agent Runs` -> hide until PipelineRun/AgentStep exists.
- normal `active` status -> show only exceptional state.

### 5. Make Provenance A Product Requirement, Not A Later Engineering Detail

The PRD already says provenance matters, but many next features depend on it. It should move from "later trace consistency" into P0 if Project Reports and MergeProposal are the next steps.

### 6. Narrow Agent Near-Term Scope

Do not build a broad Agent Workbench yet.

Build:

- Rules/persona MVP
- report-readiness suggestions
- stale Lead/gap suggestions
- copyable tool prompts

Defer:

- autonomous task execution
- external sends
- run history UI
- broad agent action orchestration

### 7. Keep Merge Portal Prototype, But Gate Production Work

Continue product design and fixture-based PIC testing, but production cloud work should wait until local SPA has:

- source review
- provenance
- local MergeProposal
- redaction/approval
- feedback reattachment model

## Recommended OpenSpec Change Candidates

These are suggested next reviewable changes, not yet approved requirements.

1. `define-one-project-weekly-report-happy-path`
   - Clarify the end-to-end personal MVP and acceptance criteria.

2. `upgrade-project-report-source-review`
   - Add source candidates, quality labels, include/exclude review, and section readiness.

3. `add-provenance-link-substrate`
   - Add generic provenance links and reusable trace adapters.

4. `clean-project-workspace-ia`
   - Remove internal tabs/status leakage and make Project Overview a daily/report hub.

5. `materialize-agent-rules-and-suggestions`
   - Implement minimal Rules and durable, report-focused Suggestions.

6. `add-local-merge-proposal-mvp`
   - Create local-only MergeProposal with redaction, source evidence, route key, and approval.

7. `prototype-pic-synthesis-desk-fixture-test`
   - Keep Merge Portal fixture-driven and test PIC synthesis/feedback behavior before cloud sync.

## Priority Recommendation

### P0: Next Product Cycle

1. Project Report Source Review
2. ProvenanceLink substrate
3. Project workspace IA cleanup
4. Inbox weekly review ritual

### P1: After P0 Is Usable

1. Agent Rules/persona MVP
2. Durable Suggestions with status/history
3. Whiteboard-to-artifact handoff
4. PM Discussion Partner running brief

### P2: After Personal Loop Is Proven

1. Local MergeProposal MVP
2. Feedback reattachment model
3. Fixture-based PIC Synthesis Desk validation
4. Production cloud sync contract

## Things I Would Not Recommend Building Next

- A full cloud Group Portal with production sync.
- A broad Agent Workbench before PipelineRun/AgentStep exists.
- More top-level pages.
- More capture channels before Inbox/Project Report review is smoother.
- Full Obsidian bridge before source/provenance/export contracts are stable.
- A generic knowledge graph before users can trust the artifact source chain.

## Open Questions For The User

1. Is the next product validation target definitely "weekly report readiness", or is there another more urgent daily job?
2. Which weekly template sections are mandatory for your real reporting context?
3. Should Inbox weekly review be a separate mode, or embedded inside each Project's Reports page?
4. Should Project `Threads` be renamed to `Ideas & Questions`, hidden under Knowledge, or removed from Project tabs for now?
5. What should count as "ready" for a weekly report: human mark, AI review pass, required sections filled, or source review complete?
6. Do you want Group Portal work to continue as fixture prototype only until local MergeProposal exists?
7. Should PM Discussion Partner be a Chat mode first, or a separate artifact workflow?
8. Which external tool suggestion matters first: Codex, browser reading, another model, or coworker/group follow-up?

## Bottom Line

SPA should resist becoming a wide personal knowledge app plus wide group portal at the same time.

The clearest path is:

```txt
Capture many fragments
  -> review them inside Project context
  -> generate a trustworthy weekly report
  -> preserve provenance
  -> suggest next action
  -> later promote selected artifacts into group synthesis
```

If the next cycle makes that loop feel obvious and reliable, the rest of the roadmap becomes much easier to review, build, and trust.
