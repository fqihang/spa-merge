# Cloud Group Portal V0 User Stories

Created: 2026-05-16
Status: draft for discussion

## Context

These draft user stories break Cloud Group Portal V0 into user-value slices. They are intentionally discussion-oriented and should be revised as the portal scope, personas, and privacy boundary become clearer.

Source requirements:

- Cloud V0 consumes approved local merge outputs or simulated fixtures until local `MergeProposal`, `ProvenanceLink`, redaction, and approval flows exist.
- V0 is PIC-first because the PIC owns the merge responsibility and turns member signals into group-visible artifacts, feedback, contracts, and action proposals.
- V0 focuses on PIC merge decisions, convenient structured feedback, group-visible merged artifacts, member report summaries, group contracts, unresolved questions, and PIC action proposals.
- V0 now includes Topic Group management: every pushed report or signal routes through a stable Topic Group key, and the Topic Group tree supports L1/L2/L3 layered upward merge.
- V0 feedback should be signal-native: comments on pushed ideas, badcases, weekly reports, or weekly template sections become pullable feedback events for the source member's SPA.
- V0 excludes realtime chat replacement, social feed, raw personal notebook browsing, raw lead browsing, and generic file storage.

Related strategy artifact:

- See `prd/group-portal-lean-canvas.md` for the 2026-05-16 lean canvas strategy check.
- See `prd/group-portal-ui-design.md` for the 2026-05-16 UI design direction.

## Personas

| Persona | Description | Primary goal |
| --- | --- | --- |
| Group PIC | Person accountable for reviewing, merging, giving feedback on, and acting on group signals | Merge approved personal outputs, give fast structured feedback, and turn useful signals into action |
| Group Member | Person contributing approved personal outputs and receiving feedback or commitments | Share useful work without exposing raw private notes, receive actionable feedback, and track assigned commitments |
| Group Admin | Person configuring group setup and boundaries | Control roles, privacy defaults, source types, and sync behavior |

## 2026-05-17 Role And Use Case Reflection

V0 should not treat every persona as an equal portal user.

| Role | Usage frequency | Main use cases | V0 priority |
| --- | --- | --- | --- |
| Group PIC | Daily / weekly | Weekly synthesis, report coverage review, signal review, feedback comments, merge outputs, action/contract decisions | P0 |
| Group Member | Mostly via local SPA | Push selected reports/ideas/badcases, pull feedback, compile or archive locally, occasionally inspect group-visible artifacts | P0 through SPA contract; P1 in portal UI |
| Peer Reviewer | Occasional | Comment on a signal where they have domain context; help improve ideas/badcases without owning synthesis | P1 |
| Group Admin / PIC-as-admin | Low frequency | Configure Topic Group tree, member keys, push routes, PIC owner, merge-up targets | P0 settings, but not homepage |
| Upper-level PIC | Weekly / roll-up cadence | Review child Topic Group syntheses and merge L3 -> L2 -> L1 | P1 after single-topic synthesis works |

Primary V0 use cases:

1. PIC checks who pushed weekly reports and which template sections are weak or missing.
2. PIC comments on a report section or signal, creating feedback that can be pulled into contributor SPA.
3. PIC accepts source material into a weekly synthesis, group artifact, action proposal, or group contract.
4. Member pushes selected weekly reports, ideas, or badcases from local SPA using a configured push route.
5. Member pulls feedback into local SPA, sees author/context under the original signal, then compiles or archives.
6. Peer reviewer comments on a default-shared signal in context.
7. Admin configures routing identity only when group structure or membership changes.
8. Upper-level PIC rolls accepted child syntheses upward after L3/L2 flows prove useful.

Reflection:

- The portal's center of gravity should stay with PIC synthesis and signal review.
- The member-facing product is mostly local SPA, not a heavy cloud portal.
- Feedback tracking is useful, but feedback creation must stay inside signal context.
- Topic Group Admin is necessary infrastructure, not a daily work surface.

## 2026-05-16 PIC-First Decision

V0 should optimize around the PIC's merge responsibility.

Primary loop:

```txt
Approved personal output
  -> Merge Inbox
      -> PIC merge decision
          -> MergeFeedback / GroupArtifact / ActionProposal / GroupContract
              -> Member response or follow-through
```

Design implications:

- `MergeProposal` is the first work item the PIC handles.
- `MergeFeedback` is a first-class output, not a generic comment.
- Group Member surfaces stay intentionally thin in MVP: members mainly contribute approved material, receive feedback, and receive commitments.
- Reports, Contracts, Members, and Settings should support the PIC merge/feedback loop instead of becoming equally weighted workspaces.

## 2026-05-16 Signal-Native Feedback Decision

Feedback creation should happen directly on the source signal. When a member pushes an idea, badcase, weekly report, or weekly template section, PICs and peer members can comment on that signal. Comments that should return to the contributor become feedback events that the member's SPA can pull by route and cursor.

Primary sync loop:

```txt
SPA pushes idea / badcase / weekly report
  -> Merge Portal creates a Topic Group signal
      -> PIC or peer comments on that signal
          -> SPA pulls feedback events with author identity
              -> SPA attaches feedback under the original local signal
                  -> LLM compile creates a new idea/thread or closes/archive the thread
```

Design implications:

- Feedback is not primarily a separate message surface; it is a comment attached to a source signal.
- A Feedback page can exist as a tracking lens, but feedback should be created and consumed in signal context first.
- Pulled feedback must include who gave the feedback, target local signal id, source portal id, requested next step, visibility, timestamp, and cursor.
- Feedback-bearing signals should move toward LLM compile or archive. V0 should avoid unbounded back-and-forth comment loops.

## What Gets Merged

Merge should mean: PIC promotes an approved personal output into a group-level object or sends it back with structured feedback.

Merge should not mean: syncing raw Leads, raw personal notes, full chat transcripts, private whiteboard thinking, or unreviewed local project material into the cloud.

2026-05-16 merge input decision:

- V0 has two primary merge lanes.
- Lane 1: member weekly reports pushed into the group portal.
- Lane 2: default-shared group signals such as badcases, ideas, and similar PIC-managed items.
- The workbench should make these lanes visible instead of treating every candidate as a generic artifact.
- This simplifies the MVP by making `Merge Workbench` a two-lane PIC review tool instead of a generic artifact intake, knowledge base, or collaboration portal.

2026-05-16 topic group decision:

- Every weekly report push, badcase, or idea should target a `TopicGroup` key.
- Topic Group keys help employees find the correct group before pushing material.
- Topic Groups form a tree with maximum depth L3: L1 top-level group, L2 domain/project area, and L3 focused workstream.
- Layered merge works upward: accepted L3 material can merge into the L2 parent, and accepted L2 synthesis can merge into the L1 parent.

Candidate merge inputs:

| Input type | What it means | Example | Merge readiness signal |
| --- | --- | --- | --- |
| Member weekly report push | A weekly report or report summary that a group member actively pushes for PIC review | "Member B pushed Project A weekly report for week 2026-W20" | Has member, week, project/scope, source summary, and push status |
| Badcase | A negative case, failure, incident, customer pain, product issue, or process breakdown that should be group-visible by default after submission | "A weekly report missed this issue because it only lived in chat" | Has source, context, why it matters, and redaction state |
| Idea / proposal | A member's useful product, workflow, technical, or strategy suggestion that should be PIC-managed by default after submission | "Group portal should be PIC-first because PIC owns merge responsibility" | Has clear problem, expected value, and target group/project |
| Open question / gap | A missing fact or unresolved issue that affects group work | "What feedback actions are mandatory in MVP?" | Has owner or target reviewer and why it blocks progress |
| Action candidate | A signal that suggests someone should do something | "PIC should request evidence before merging this badcase" | Has proposed action, owner candidate, and evidence |
| Contract candidate | A commitment or follow-up that should be tracked | "Member B should add metric evidence by Friday" | Has owner, due date or expected artifact |

Weekly report push tracking:

| Status | Meaning | PIC use |
| --- | --- | --- |
| `not_pushed` | Member has not pushed this week's report | Identify missing member input and follow up |
| `pushed` | Member has pushed a report or summary | Review report content and evidence quality |
| `needs_feedback` | PIC needs clarification, evidence, or rewrite | Send structured feedback to the member |
| `accepted` | Report is accepted into group reporting context | Use in group digest, artifact review, action proposal, or contract |
| `late` | Report was pushed after expected time | Preserve timing signal for PIC visibility |

Default-shared signal rule:

- Badcases, ideas, and similar group-bound signals are considered shared by default once submitted to the group lane.
- Share-default does not mean auto-accepted. It means the item enters PIC management without requiring a separate "should this be visible to PIC?" approval step.
- These items still need provenance, source summary, redaction state, and PIC decision before becoming accepted group artifacts, actions, or contracts.

V0 merge exclusions:

- Raw personal Leads that have not been reviewed.
- Private notes or raw chat transcripts.
- Full local project workspaces.
- Personal artifacts without redaction state or provenance summary.
- Ambiguous content where the PIC cannot tell why it matters to the group.

## Merge Outputs

Each `MergeProposal` should end in one explicit PIC outcome:

| PIC outcome | Product output | When to use |
| --- | --- | --- |
| Accept as group knowledge | `GroupArtifact` | The proposal is useful, safe, sourced, and group-visible |
| Accept into group reporting | Group report context / digest item | A member weekly report or report highlight should contribute to group-level weekly synthesis |
| Request clarification | `MergeFeedback` | The value may be real but the meaning/context is unclear |
| Request evidence | `MergeFeedback` | The claim needs proof, example, screenshot, metric, or source |
| Suggest redaction/rewrite | `MergeFeedback` | The content is useful but unsafe, too raw, or unclear for group visibility |
| Reject/archive | Merge decision record | The content is duplicate, not useful, out of scope, or unsafe |
| Convert to action | `ActionProposal` | The signal suggests a coordinated next step |
| Assign/follow up | `GroupContract` | The signal creates a commitment, owner, due date, or expected artifact |

This means the Workbench is not asking "upload or not upload?" It is asking:

```txt
Does this personal output deserve group-level handling?
If yes, should it become knowledge, feedback, action, or a contract?
If no, what reason should be preserved?
```

For weekly reports, the Workbench asks:

```txt
Who has pushed this week?
Which reports need PIC feedback?
Which report signals should become group digest content, action, or contract?
```

## Story Map

| Page | P0 story | P1 story | Discussion tension |
| --- | --- | --- | --- |
| Group Home | See weekly push status and PIC attention summary | Tune summary sections | Should Home prioritize missing weekly pushes, merge queue, or action/progress first? |
| Merge Inbox / Workbench | Review weekly report pushes and default-shared badcase/idea items | Bulk triage proposals | Should weekly reports and badcase/idea items share one queue or use separate lanes? |
| Feedback | Send structured PIC feedback | Track acknowledgement/resolution | Which feedback should be private to contributor vs group-visible? |
| Artifacts | Browse accepted group artifacts | Add discussion state | Is a group artifact a standalone object or a view over MergeProposal? |
| Reports | Track member weekly push status and compare summaries | Generate group digest | Should V0 import full reports or only approved summaries? |
| Contracts | Track commitments created from feedback/action | Mirror reminders to local SPA | What is the first contract type: task, weekly commitment, decision follow-up, or deliverable? |
| Actions | Draft action proposals from merged material | Accept/reject/edit action proposals | Should action proposals be AI-generated, PIC-authored, or both? |
| Members | View contributor and response context | Inspect contract load | What contribution metrics are motivating rather than performative? |
| Topic Group | Navigate L1/L2/L3 tree and edit selected group settings | Later bulk member assignment and permissions | Which fields are enough for V0 without becoming an admin console? |
| Settings | Configure privacy/sync/feedback boundary | Manage source type policies | Which settings must exist before any real sync is allowed? |

## P0 Stories

### US-GP-001: Group Home Attention Summary

**As a** Group PIC,

**I want** to see the merge and feedback work that needs attention in one place,

**so that** I can quickly decide what to merge, respond to, unblock, or turn into action.

Acceptance criteria:

- **Given** the group has pending merge proposals, unresolved feedback, merged artifacts, contracts, unresolved questions, and action proposals, **when** I open Group Home, **then** I see separate sections for merge queue, feedback waiting, recent artifacts, blocked contracts, unresolved questions, and pending action proposals.
- **Given** a weekly report cycle is active, **when** I open Group Home, **then** I can see which members have pushed, not pushed, or pushed late.
- **Given** an item appears on Group Home, **when** I select it, **then** I can navigate to its source page without losing the group context.
- **Given** an item has source evidence, **when** it appears on Group Home, **then** the UI shows that evidence exists rather than presenting the item as unsupported text.

### US-GP-002: Merge Workbench Review

**As a** Group PIC,

**I want** to review member weekly report pushes and default-shared badcase/idea items in the merge workbench,

**so that** group-visible knowledge stays relevant, sourced, privacy-safe, and actionable.

Acceptance criteria:

- **Given** a member pushes a weekly report, **when** it enters the Workbench, **then** I can see member, week, project/scope, push time, source summary, evidence quality, and review state.
- **Given** a member submits a badcase or idea to the group lane, **when** it enters the Workbench, **then** I can see contributor, project, source type, summary, redaction status, confidence, and provenance summary.
- **Given** a merge proposal is pending review, **when** I accept it, **then** it becomes a group-visible artifact with a link back to its source provenance.
- **Given** a merge proposal needs more work, **when** I choose request clarification, request evidence, suggest redaction, or suggest rewrite, **then** a structured feedback item is created and routed to the contributor.
- **Given** a merge proposal is not useful or unsafe, **when** I reject or archive it, **then** it does not appear in group artifacts and the decision reason is recorded.

### US-GP-003: PIC Structured Merge Feedback

**As a** Group PIC,

**I want** to send fast structured feedback on merge proposals,

**so that** contributors know what to clarify, improve, or do next without creating long chat threads.

Acceptance criteria:

- **Given** I am reviewing a merge proposal, **when** I open feedback actions, **then** I can choose accept with rationale, reject with reason, request clarification, request evidence, suggest redaction, suggest rewrite, convert to action, or assign contract.
- **Given** I choose a feedback action, **when** the feedback composer opens, **then** it includes a lightweight template, linked source evidence, visibility choice, and routing destination.
- **Given** I send feedback, **when** the contributor or their local SPA can receive feedback, **then** the item preserves proposal id, source summary, PIC rationale, requested next step, and due date when present.
- **Given** feedback is intended to stay private, **when** it is sent, **then** it does not appear as a group-visible artifact note.

### US-GP-004: Group Artifact Browsing

**As a** Group Member,

**I want** to browse accepted group artifacts with provenance,

**so that** I can reuse group knowledge without reading everyone's raw personal notes.

Acceptance criteria:

- **Given** accepted artifacts exist, **when** I open Artifacts, **then** I can filter by type, project, contributor, and week/date range.
- **Given** I open an artifact, **when** source provenance exists, **then** I can see source type, contributor, project, confidence, merge/review state, and any group-visible PIC feedback.
- **Given** an artifact came from a redacted personal source, **when** I view it, **then** raw private content is not exposed.

### US-GP-005: Weekly Report Push Tracking

**As a** Group PIC,

**I want** to see which members have pushed weekly reports and review their summaries,

**so that** I can identify missing inputs, give feedback, and synthesize group progress.

Acceptance criteria:

- **Given** a reporting week is active, **when** I open Reports or Group Home, **then** I can see each member's push status as not pushed, pushed, needs feedback, accepted, or late.
- **Given** member report summaries exist, **when** I open Reports, **then** I can filter by group, project, member, and week.
- **Given** reports contain risks, decisions, evidence, todos, and gaps, **when** I compare them, **then** the page separates these signal types instead of flattening them into one summary.
- **Given** a report item has weak or missing evidence, **when** it is displayed, **then** it is marked as a gap or needs-review signal.

### US-GP-006: Template-Aligned Topic Group Weekly Merge

**As a** Group PIC,

**I want** weekly report pushes to be merged by template section and sub-topic/direction,

**so that** I can produce a Topic Group weekly synthesis without manually stitching together member report documents.

Acceptance criteria:

- **Given** member weekly pushes exist for a Topic Group and week, **when** I open the weekly lane, **then** I can see section coverage for progress/metrics, this-week progress, next-week plan, reusable conclusions, key insights/thinking, findings/problem-solving, PIC thinking, and references.
- **Given** a required template section is missing or weak, **when** I inspect the report, **then** the section is marked with missing/weak/conflict state and can generate section-specific feedback.
- **Given** multiple members report on the same sub-topic/direction, **when** I review the section, **then** I can compare their contributions without opening full raw reports.
- **Given** I accept a section into Topic Group weekly synthesis, **when** the synthesis is created, **then** source member, source report id, Topic Group key, confidence, and evidence quality remain attached.
- **Given** L3 synthesis is accepted, **when** it rolls up to L2, **then** it keeps the same template-section structure; the same applies from L2 to L1.

### US-GP-007: Section-Specific Weekly Feedback

**As a** Group PIC,

**I want** feedback to target the exact weekly template section that is missing or weak,

**so that** contributors know whether to add metrics, next-week target, analysis, solution, reference, or thinking update.

Acceptance criteria:

- **Given** a report lacks a next-week target, **when** I request feedback, **then** the feedback composer references the next-week plan section.
- **Given** a finding lacks analysis or solution, **when** I request feedback, **then** the feedback asks for the missing analysis or solution field.
- **Given** a reference lacks link or key point, **when** I request feedback, **then** the feedback asks for the missing reference detail.
- **Given** section-specific feedback is sent, **then** the feedback item stores topic key, week, template section, source report, requested next step, and visibility.

### US-GP-008: Group Contract Tracking

**As a** Group Member,

**I want** to see my group commitments and blockers,

**so that** I can follow through locally and escalate when progress is blocked.

Acceptance criteria:

- **Given** I have assigned group contracts, **when** I open Contracts, **then** I can see owner, due date, expected artifact, source, current state, and blocker state.
- **Given** a contract is blocked, **when** I mark it blocked, **then** I can provide a blocker note and the contract becomes visible to the PIC as needing attention.
- **Given** a contract is assigned to me, **when** local SPA reminder sync is available, **then** the contract can be mirrored into my personal assistant only through an explicit sync rule or approval.

### US-GP-009: PIC Action Proposal Drafting

**As a** Group PIC,

**I want** to draft action proposals from artifacts, reports, gaps, and contracts,

**so that** the group can move from shared signals to coordinated next steps.

Acceptance criteria:

- **Given** I select one or more artifacts, report items, gaps, or contracts, **when** I create an action proposal, **then** the proposal includes owner, recommended action, rationale, linked evidence, unresolved questions, and status.
- **Given** an action proposal is generated or drafted, **when** I review it, **then** I can edit, accept, reject, or mark it done.
- **Given** an action proposal lacks evidence or owner, **when** I try to accept it, **then** the UI highlights the missing fields before acceptance.

### US-GP-010: Member And Role Visibility

**As a** Group Admin,

**I want** to see members, roles, and permission boundaries,

**so that** the group knows who can review, approve, configure, and act.

Acceptance criteria:

- **Given** a group has members, **when** I open Members, **then** I can see member role, active/disabled state, contribution summary, and contract load.
- **Given** a member has a role, **when** I inspect permissions, **then** I can tell whether they can review merge proposals, accept artifacts, manage contracts, or configure settings.
- **Given** a member is disabled, **when** they appear in historical artifacts, **then** prior contribution provenance remains visible without granting current access.

### US-GP-011: Topic Group

**As a** Group Admin or PIC,

**I want** to open Admin/Settings to navigate Topic Groups with a classic collapsible L1/L2/L3 tree, edit the selected group's routing key, and configure member push keys,

**so that** employees can push reports and signals to the correct group without making the PIC workbench feel like a broad admin console.

Acceptance criteria:

- **Given** Topic Groups exist, **when** I open Topic Group settings from Admin/Settings, **then** I can navigate a collapsible L1/L2/L3 tree on the left and edit the selected group's Topic ID key, name, PIC owner, description, and merge-up target on the right.
- **Given** a Topic Group has members, **when** I edit member push keys, **then** each member has a stable member key and role.
- **Given** a member row exists, **when** I view its computed push route, **then** I can copy a route in the form `<topic_group_key>/<member_key>` and give it to the member offline or through existing IM.
- **Given** a member receives a push route, **when** they configure their local SPA Project/Topic, **then** SPA requires the exact route key before enabling Merge Portal push for that Project/Topic.
- **Given** a member pushes a weekly report, badcase, or idea, **when** the push route contains the Topic ID key and member key, **then** the portal can resolve both the Topic Group and contributor.
- **Given** the incoming push route cannot be resolved, **when** the portal receives the push, **then** it rejects the push into an actionable route error such as unknown topic group, unknown member key, disabled member, or revoked route.
- **Given** a Topic Group has children, **when** I click its disclosure arrow, **then** its child Topic Groups expand or collapse without changing the selected Topic Group.
- **Given** I add a top-level group or insert a child under L1/L2, **when** the action succeeds, **then** the new Topic Group appears in the tree and becomes selected.
- **Given** a Topic Group has children, **when** I try to delete it, **then** deletion is blocked until child Topic Groups are removed.
- **Given** I edit a Topic Group key, **when** the key duplicates an existing key, **then** save is blocked and the UI explains that keys must be unique.
- **Given** an employee knows a Topic Group key, **when** they push a weekly report, badcase, or idea, **then** the item routes into that Topic Group's weekly synthesis workspace.
- **Given** a Topic Group is L3, **when** material is accepted, **then** it can merge upward to the L2 parent.
- **Given** a Topic Group is L2, **when** material is accepted, **then** it can merge upward to the L1 parent.
- **Given** I am using the first prototype, **when** I open the default PIC workspace, **then** I see only a compact Topic Group selector or breadcrumb rather than the full management tree.
- **Given** I am using the first prototype, **when** I open Topic Group settings, **then** I do not see bulk member assignment or permission-management workflow.
- **Given** I am using Topic Group settings, **then** I do not see real-time pushed, missing, late, feedback, child-count, or routed-item statistics.

### US-GP-012: Privacy And Sync Settings

**As a** Group Admin,

**I want** to configure source types, privacy defaults, and sync boundaries,

**so that** no personal artifact enters the cloud portal without an inspectable rule or explicit approval.

Acceptance criteria:

- **Given** I open Settings, **when** I view sync configuration, **then** I can see allowed source types, approval requirements, redaction defaults, and integration status.
- **Given** a source type is disabled, **when** a matching merge proposal is available, **then** it cannot be synced into the group portal.
- **Given** a privacy rule allows automatic sync, **when** it is enabled, **then** the rule shows scope, source type, redaction behavior, and who configured it.

## Suggested First Vertical Slice

For V0 validation, the smallest credible slice is:

1. `Topic Group` exposes at least one L1/L2/L3 route map and employee-facing keys.
2. `Merge Inbox` accepts simulated approved merge proposals routed by Topic Group key.
3. Weekly report pushes are parsed into template sections and sub-topic/direction updates.
4. PIC sees section coverage, missing/weak sections, and source provenance before merge.
5. PIC reviews each proposal or section and chooses `accept`, `reject`, `request evidence`, `request clarification`, or `suggest redaction/rewrite`.
6. Accepted proposals become `Artifacts` or Topic Group weekly synthesis sections; non-accepted proposals produce `MergeFeedback`.
7. `Feedback` tracks sent feedback, contributor response status, and unresolved requests.
8. `Group Home` reflects pending merge work, feedback waiting, newly accepted artifacts, and action candidates.
9. PIC creates an `Action Proposal` or `GroupContract` from an accepted artifact, finding, or unresolved feedback item.

This slice tests the core thesis: approved personal output can become group-visible synthesis, structured PIC feedback, and coordinated action without exposing raw personal material.

## Open Discussion Questions

- Which PIC feedback actions must be available in the first usable MVP: accept, reject, request evidence, request clarification, suggest redaction, suggest rewrite, convert to action, assign contract?
- Should feedback responses happen inside the portal, through the contributor's local SPA, or both?
- Should `Reports` be a full page in V0, or a section inside Group Home until report summaries become reliable?
- Is `Contracts` needed before action proposals, or can contracts be created as an outcome of accepted actions?
- What is the minimum provenance view users need to trust a group artifact?
- Which object should be the central spine for V0 work management: `MergeProposal`, `MergeFeedback`, `GroupArtifact`, or `ActionProposal`?
- Does a weekly report push target one Topic Group, or can it target multiple Topic Groups?
- Should employees find Topic Groups only by key, or also by name/project/member ownership?
- Which weekly template sections are mandatory in V0 versus optional: metrics, next-week plan, reusable conclusion, insights, findings/problem-solving, PIC thinking, or references?
- Should section-level merge happen before PIC review as an AI draft, or only after the PIC selects accepted sections?

## Opportunity Tree Review Notes

See `prd/group-portal-opportunity-review.md` for the 2026-05-16 opportunity-tree review.

2026-05-16 decision:

- Accepted the review recommendation to use `Merge Workbench` as the first prototype surface.

Key recommendation:

- Start with a `Merge Workbench` prototype rather than implementing the full page inventory first.
- The workbench should include merge queue, proposal detail, provenance/redaction preview, decision chips, and embedded feedback composer.
- Treat `MergeProposal` as the central queue object for V0; `MergeFeedback`, `GroupArtifact`, `ActionProposal`, and `GroupContract` are review outcomes.
- The highest-risk assumption is whether PICs will use structured feedback because it is faster and clearer than ad hoc chat.

## Merge Workbench Component Mapping

`Merge Workbench` means one PIC review workspace for processing `MergeProposal` items. It is not five independent product pages. Each component maps to one step in the PIC's user case.

Core user case:

```txt
PIC opens the merge queue
  -> selects one proposal
    -> understands what it is and where it came from
      -> checks privacy/redaction and source trust
        -> chooses a merge decision
          -> sends feedback or creates artifact/action/contract
```

| Workbench component | What it means | User case it supports | Related story |
| --- | --- | --- | --- |
| Queue | A prioritized list of `MergeProposal` items waiting for PIC review | "What should I review next?" | US-GP-001, US-GP-002 |
| Proposal detail | The selected proposal's summary, contributor, project, type, value claim, recommended audience, and current state | "What is this candidate trying to contribute?" | US-GP-002 |
| Provenance preview | Source summary, source object type, source ids, confidence, contributor, project, creation/review path | "Can I trust this without opening raw personal notes?" | US-GP-002, US-GP-004 |
| Redaction preview | What group members will actually see, plus hidden/private fields and redaction notes | "Is this safe to make group-visible?" | US-GP-002, US-GP-009 |
| Decision chips | Fast PIC outcomes such as accept, reject, request evidence, request clarification, suggest rewrite, suggest redaction, convert to action, assign contract | "What should happen to this proposal now?" | US-GP-002, US-GP-003, US-GP-007 |
| Embedded feedback composer | A structured feedback panel shown at the moment a decision needs explanation or contributor follow-up | "How do I tell the contributor exactly what to fix or provide?" | US-GP-003 |

Example mapped flow:

1. PIC sees 12 pending proposals in the queue and opens the top priority item.
2. Proposal detail says it is a badcase from Project A, contributed by Member B, recommended for group learning.
3. Provenance preview shows it came from an approved local SPA artifact with source ids and medium confidence.
4. Redaction preview shows the raw customer name is hidden and only the sanitized case summary will be group-visible.
5. PIC clicks `request evidence` because the case lacks supporting screenshots or metrics.
6. Embedded feedback composer generates a structured request: "Please add source evidence or metric impact before this can be merged."
7. The proposal remains unresolved, and the feedback item tracks contributor response status.
