---
artifact: prd
version: "0.1"
created: 2026-05-16
status: draft for discussion
methods:
  - define-problem-statement
  - define-opportunity-tree
  - deliver-prd
  - deliver-user-stories
---

# Signal-Native Feedback Collaboration Flow

## Executive Position

Feedback in Merge Portal should not start as a separate inbox, form, or workflow object in the user's mind. It should happen naturally as comments on a source signal: an idea, badcase, or weekly-report section.

The product model can still store feedback as events for sync and delivery, but the user experience should preserve the signal context:

```txt
Member signal
  -> peer/PIC comments in Merge Portal
      -> member SPA pulls feedback
          -> feedback appears under the original local signal/thread
              -> local LLM compile pipeline creates a new idea or closes/archive the thread
```

This keeps collaboration bounded. Feedback is not an infinite chat loop. It is a review input that should either improve the signal into a new compiled output or help close/archive the thread.

## Problem Statement

### Problem Summary

Small-group work loses context when ideas, badcases, and weekly-report details are discussed separately from the source signal. If feedback is managed as a generic message or standalone queue, contributors have to remember what the feedback referred to, and PICs risk creating more chat instead of clearer group knowledge.

Merge Portal needs a collaboration model where feedback stays attached to the signal that caused it, can be pulled back into the contributor's local SPA, and then advances the work through an LLM compile or close/archive step.

### User Impact

| User | Impact |
| --- | --- |
| Group Member | Needs to push useful ideas, badcases, and weekly reports without exposing raw local context; later needs feedback to appear under the exact local signal it refers to. |
| Peer Member | Needs to comment directly on a useful group signal without opening a separate feedback workflow. |
| Group PIC | Needs signal-level review, comment, feedback, merge, and archive decisions without turning the portal into realtime chat. |

### Business Context

- The portal's V0 thesis is PIC-first merge and weekly synthesis.
- Group collaboration value comes from turning distributed signals into higher-quality ideas, group artifacts, actions, or closed learning loops.
- The SPA and Merge Portal boundary needs a simple sync contract: local SPA pushes selected signals and pulls feedback events.

### Success Criteria

| Metric | Current Baseline | Target | Timeline |
| --- | --- | --- | --- |
| Feedback context attachment | Unknown | 90%+ pulled feedback resolves to a local source signal/thread | V0 pilot |
| Thread boundedness | Unknown | 80%+ feedback-bearing threads are compiled into a new output or archived within one review cycle | V0 pilot |
| PIC/peer comment usefulness | Unknown | 70%+ comments include a next-step hint, evidence ask, disagreement, or improvement suggestion | V0 pilot |
| Duplicate feedback delivery | Unknown | <1% duplicate feedback items after cursor sync | V0 pilot |

### Constraints And Considerations

- Raw local Leads, private notes, and full local project workspaces stay local by default.
- `push_route_key` must resolve both Topic Group and member identity before a push is accepted.
- Feedback sync must preserve author identity and provenance.
- Feedback should be rendered under source signals in SPA, not as a generic notification stream.
- The system needs cursor/dedupe semantics from the first API contract to prevent repeated pulls and stale loops.

### Open Questions

- Should peer member comments and PIC comments share one `SignalComment` model with role metadata, or should PIC feedback be a typed subset?
- Should a pulled feedback item become unread until the member views the source signal, or until the compile pipeline consumes it?
- What is the first loop-depth rule: one feedback round before compile/close prompt, or configurable per Topic Group?
- Should the new compiled idea be pushed automatically, or always require member approval? Current recommendation: require approval.

## Opportunity Solution Tree

### Desired Outcome

**Outcome Statement:** Increase the percentage of shared signals that receive useful feedback and advance into a compiled idea, group artifact, action, or closed/archive decision without creating unbounded chat loops.

**Current State:** Feedback concept exists, but it risks becoming a separate portal surface detached from signal context.

**Target State:** Feedback is comment-native on signals, pullable into local SPA, and bounded by compile/close lifecycle.

**Owner:** Merge Portal product lead / PIC workflow owner.

### Visual Tree

```mermaid
flowchart TD
  Outcome["Useful signal feedback advances to compile or archive"]

  O1["O1: Feedback must stay attached to the source signal"]
  O2["O2: SPA needs simple push and pull contracts"]
  O3["O3: Contributors need author and context when feedback returns"]
  O4["O4: Collaboration must be bounded"]
  O5["O5: PIC still needs merge and weekly synthesis control"]

  Outcome --> O1
  Outcome --> O2
  Outcome --> O3
  Outcome --> O4
  Outcome --> O5

  O1 --> S11["Comments directly on idea/badcase/report section"]
  O1 --> S12["Feedback events reference source signal id"]

  O2 --> S21["POST merge request API for idea, badcase, weekly report"]
  O2 --> S22["GET feedbacks API with cursor and member/topic route"]

  O3 --> S31["Return feedback author identity and role"]
  O3 --> S32["Render feedback under local signal thread"]

  O4 --> S41["LLM compile pipeline consumes feedback"]
  O4 --> S42["Create new idea/thread or close/archive"]
  O4 --> S43["Prevent automatic infinite re-push"]

  O5 --> S51["PIC can accept, comment, request evidence, compile, archive"]
  O5 --> S52["Weekly synthesis consumes accepted report sections"]
```

### Opportunity Branches

#### O1: Feedback needs to live on the source signal

Description: Members should not receive orphaned feedback. A comment on an idea should return to the member as feedback attached under that same idea.

Potential solutions:

- Model portal discussion as `SignalComment` records attached to a `MergeRequest` or report section.
- Treat `MergeFeedback` as a sync/delivery view over signal comments and PIC decisions.
- Show comments inline on signal detail, not only in a Feedback page.

Riskiest assumption: Members understand feedback faster when it is attached to source signals rather than presented as a notification list.

Assumption test: Simulate 10 feedback items and ask members to find the source context and next action in SPA.

#### O2: SPA needs minimal push/pull contracts

Description: SPA needs two clear integration moves: push selected signals up, pull relevant feedback down.

Potential solutions:

- `POST /merge-requests` accepts `idea`, `badcase`, and `weekly_report` payloads with route, source id, provenance, and redaction summary.
- `GET /feedbacks` returns feedback events by `topic_group_key`, `member_key`, and cursor.
- Use stable ids and cursors for dedupe and retry.

Riskiest assumption: Route-based sync is enough for V0 before a full invite/account system exists.

Assumption test: Use `merge-t-growth-checkout-mina` routes and verify pushes/pulls resolve to the correct Topic Group and member through the Portal route registry.

#### O3: Contributors need feedback identity and provenance

Description: A member must know who gave feedback, why, and which group signal it came from.

Potential solutions:

- Return author name, member key, role, timestamp, source portal item, and visibility.
- Render feedback with provenance under the local signal.
- Preserve source portal id for later audit or re-open.

Riskiest assumption: Author identity and signal context are enough for the member to act without a side-channel explanation.

Assumption test: Ask a member to respond to feedback with only pulled SPA context.

#### O4: Feedback loops need a terminal next step

Description: Comments are useful only if they push the signal forward. Infinite comment exchange should not be the default product behavior.

Potential solutions:

- After feedback is pulled, SPA prompts a local LLM compile pipeline.
- The compile pipeline can produce a new improved idea/thread with provenance, or recommend close/archive.
- Re-push of compiled output requires explicit member approval.

Riskiest assumption: LLM compile feels like progress rather than extra work.

Assumption test: Compare a manual response loop with LLM compile for 5 feedback-bearing ideas.

## PRD: Signal-Native Feedback Sync

### Overview

Merge Portal should support signal-native collaboration between local SPA and cloud Topic Groups. SPA pushes selected ideas, badcases, and weekly reports into Merge Portal. PICs and peers comment on those signals. SPA pulls feedback events back and attaches them under the local source signal. The member then uses a local LLM compile pipeline to create a new idea/thread or close/archive the current thread.

### Goals

1. Preserve source context for every feedback item.
2. Support SPA push and pull with simple route-based APIs.
3. Make feedback author identity visible to the contributor.
4. Prevent unbounded comment loops by moving feedback-bearing threads into compile or archive.

### Non-Goals

- Realtime chat replacement.
- Infinite bidirectional comment sync.
- Auto-upload of raw local Leads or private notes.
- Automatic re-push of compiled ideas without member approval.
- Full account/invite system in V0.

### Core Data Objects

| Object | Purpose |
| --- | --- |
| `LocalSignal` | SPA-side idea, badcase, weekly report section, or thread-like work signal. |
| `MergeRequest` | Portal-side pushed object created from a local signal and route. |
| `SignalComment` | Comment attached to a portal signal. Can come from PIC or peer member. |
| `FeedbackEvent` | Pullable delivery representation of relevant comments, decisions, or requests for a member's SPA. |
| `FeedbackCursor` | Per-route cursor for dedupe and incremental pull. |
| `CompiledSignalOutcome` | Local LLM result: new idea/thread, revised proposal draft, or close/archive recommendation. |

### Functional Requirements

#### Push To Merge Portal

- FR-1: SPA can push `idea`, `badcase`, and `weekly_report` signals to Merge Portal.
- FR-2: Every push must include `push_route_key`, `topic_group_key`, `member_key`, local source id, source type, title, body/summary, provenance, redaction state, and client-generated idempotency key.
- FR-3: Merge Portal must reject pushes with unknown Topic Group, unknown member key, disabled member, revoked route, or missing source id.
- FR-4: Weekly report pushes may contain section-level payloads aligned to the weekly template.

#### Comment As Feedback

- FR-5: PICs and peer members can comment directly on a pushed idea, badcase, or weekly-report section.
- FR-6: Comments intended for the source member become feedback events.
- FR-7: Feedback events must preserve author identity, author role, timestamp, target source signal id, portal merge request id, comment body, visibility, and requested next step if present.
- FR-8: PIC structured decisions such as request evidence, request clarification, suggest rewrite, suggest redaction, accept, reject/archive, convert to action, or assign contract can also emit feedback events.

#### Pull Feedback To SPA

- FR-9: SPA can pull feedback with `GET /feedbacks` by route and cursor.
- FR-10: SPA deduplicates feedback by feedback id and cursor.
- FR-11: Pulled feedback is attached under the corresponding local signal/thread when `target_local_signal_id` resolves.
- FR-12: If the source signal no longer exists locally, SPA should show an orphaned-feedback recovery state with portal provenance and no automatic re-push.

#### Compile Or Archive

- FR-13: Once a signal has feedback, SPA should offer a local LLM compile step.
- FR-14: Compile can produce a new idea/thread with feedback provenance and optional AI supplements.
- FR-15: Compile can recommend close/archive when feedback resolves the thread, duplicates existing knowledge, or no longer needs action.
- FR-16: Re-pushing a compiled output requires explicit member approval.
- FR-17: The original thread should keep an audit trail linking original signal, feedback events, compile run, and final outcome.

### Candidate API Sketch

```http
POST /merge-requests
Content-Type: application/json
```

```json
{
  "idempotency_key": "spa-local-uuid",
  "push_route_key": "merge-t-growth-checkout-mina",
  "topic_group_key": "growth.checkout",
  "member_key": "mina",
  "source_type": "idea",
  "target_local_signal_id": "sig_123",
  "title": "Improve refund weekly visibility",
  "summary": "Refund issues are not visible until weekly merge.",
  "body": "...",
  "provenance": {
    "local_project_id": "proj_checkout",
    "source_artifact_ids": ["lead_1", "thread_2"]
  },
  "redaction_state": "reviewed"
}
```

```http
GET /feedbacks?push_route_key=merge-t-growth-checkout-mina&since_cursor=cursor_123
```

```json
{
  "next_cursor": "cursor_124",
  "feedbacks": [
    {
      "feedback_id": "fb_456",
      "portal_merge_request_id": "mr_789",
      "target_local_signal_id": "sig_123",
      "target_source_type": "idea",
      "author_member_key": "alex",
      "author_name": "Alex Chen",
      "author_role": "Peer",
      "comment_body": "Can you add one example where refund SLA was missed?",
      "requested_next_step": "add_evidence",
      "visibility": "private_to_contributor",
      "created_at": "2026-05-16T10:30:00+08:00"
    }
  ]
}
```

### User Experience Flow

```mermaid
sequenceDiagram
  participant SPA as Member SPA
  participant Portal as Merge Portal
  participant Peer as PIC or peer member
  participant LLM as SPA LLM compile

  SPA->>Portal: Push idea, badcase, or weekly report with route and provenance
  Peer->>Portal: Comment on the portal signal
  Portal->>Portal: Create feedback event for source member
  SPA->>Portal: Pull feedbacks by route and cursor
  Portal-->>SPA: Return feedback with author and target local signal id
  SPA->>SPA: Attach feedback under original signal/thread
  SPA->>LLM: Compile original signal plus feedback
  alt Improved signal
    LLM-->>SPA: New idea/thread with provenance and AI supplement
  else Resolved or duplicate
    LLM-->>SPA: Close/archive recommendation
  end
```

### Risks And Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Feedback becomes another notification inbox | Members lose context | Render feedback under source signal first; Feedback page can be only a secondary lens. |
| Infinite feedback loops | Portal becomes chat | Require compile/close prompt after feedback pull; require approval for re-push. |
| Identity mismatch from route keys | Feedback goes to wrong member | Resolve every push and pull through Topic Group key plus member key; reject invalid routes. |
| Duplicate pull events | User sees repeated comments | Cursor plus feedback id dedupe. |
| Local signal missing | Feedback cannot attach | Orphaned-feedback recovery state with source provenance and no automatic re-push. |

## User Stories

### US-SF-001: Push A Signal To Merge Portal

**As a** Group Member,

**I want** SPA to push a selected idea, badcase, or weekly report to the correct Topic Group,

**so that** the group can review it without seeing my raw local workspace.

Acceptance criteria:

- **Given** I have a saved `push_route_key`, **when** I push an idea, badcase, or weekly report, **then** SPA sends source type, local source id, route, provenance, and redaction state to Merge Portal.
- **Given** the route cannot resolve, **when** I push, **then** the portal rejects the request with an actionable route error.
- **Given** the push succeeds, **then** the portal creates a `MergeRequest` linked to my member identity and Topic Group.

### US-SF-002: Comment On A Signal

**As a** PIC or peer member,

**I want** to comment directly on a shared signal,

**so that** feedback stays attached to the idea, badcase, or report section that caused it.

Acceptance criteria:

- **Given** a pushed signal is visible in Merge Portal, **when** I add a comment, **then** the comment is stored against that signal.
- **Given** my comment should return to the source member, **when** it is saved, **then** the portal emits a feedback event with my identity and role.
- **Given** the comment is only a local PIC note, **when** I mark it as such, **then** it does not sync back to the contributor.

### US-SF-003: Pull Feedback Into SPA

**As a** Group Member,

**I want** SPA to pull new feedback from Merge Portal,

**so that** comments from PICs or peers appear under the original local signal.

Acceptance criteria:

- **Given** feedback exists for my pushed signal, **when** SPA calls `GET /feedbacks`, **then** it receives feedback id, author identity, target local signal id, comment body, requested next step, and cursor.
- **Given** the target local signal exists, **when** feedback is pulled, **then** SPA attaches it under that signal/thread.
- **Given** the same feedback is pulled twice, **then** SPA shows it once.
- **Given** the target local signal is missing, **then** SPA shows an orphaned feedback recovery state.

### US-SF-004: Compile Feedback Into A New Idea

**As a** Group Member,

**I want** SPA to use LLM compile after feedback arrives,

**so that** I can turn comments into a better idea or report follow-up instead of manually managing a comment loop.

Acceptance criteria:

- **Given** a signal has new feedback, **when** I run compile, **then** SPA sends the original signal, feedback comments, author metadata, and source provenance to the local LLM pipeline.
- **Given** the feedback improves the signal, **then** SPA creates a new idea/thread draft with provenance and AI-supplemented reasoning clearly marked.
- **Given** the feedback resolves or invalidates the signal, **then** SPA recommends close/archive with a reason.
- **Given** a new idea/thread is created, **then** SPA does not push it back to Merge Portal until I explicitly approve.

### US-SF-005: Archive A Resolved Thread

**As a** Group Member,

**I want** to close/archive a feedback-bearing thread,

**so that** finished discussion does not keep reappearing as work.

Acceptance criteria:

- **Given** compile recommends archive, **when** I accept, **then** the original signal is archived locally with feedback and compile provenance.
- **Given** the portal needs to know the source thread is closed, **when** allowed by sync rules, **then** SPA can send a resolved/closed status without exposing new private content.
- **Given** a thread is archived, **then** it can be found later through provenance search.

## Product Critique And Recommendations

### What Is Strong

- The feedback model is now natural: comments happen where the signal lives.
- Pulling feedback back into SPA respects the local-first boundary while still enabling group collaboration.
- The compile/close step gives the loop a terminal product behavior instead of turning Merge Portal into chat.

### What Needs Caution

- UX feedback and API feedback should not be confused. UX feedback is "comments under a signal"; API feedback is the delivery event that gets those comments back to SPA.
- A separate Feedback page can exist later as a review lens, but it should not be the primary place feedback is created or consumed in V0.
- Cursor, idempotency, and target-local-id mapping are not backend details to postpone. They are core to trust in pull/push collaboration.

### Recommended V0 Slice

1. SPA pushes one idea, badcase, and weekly-report fixture through `POST /merge-requests`.
2. Merge Portal shows the pushed signals under selected Topic Group.
3. PIC/peer comments on the signal detail.
4. SPA pulls feedback by route and cursor.
5. SPA attaches feedback under the source signal.
6. SPA runs a simulated LLM compile that creates a new idea draft or archive recommendation.
