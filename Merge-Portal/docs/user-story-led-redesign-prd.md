---
artifact: prd
version: "0.1"
created: 2026-05-17
status: draft for implementation
method: deliver-prd
---

# PRD: User-Story-Led Merge Portal Redesign

## Overview

### Problem Statement

The current Merge Portal prototype contains the right ingredients, but the UI still risks looking like a collection of equal feature pages: Weekly Synthesis, Signals, Feedback, Actions, and Admin. That structure does not fully reflect the role analysis.

The primary portal user is the Group PIC. The PIC does not open the product to browse features; they open it to produce a Topic Group weekly synthesis, resolve weak/missing inputs, comment on signals, and decide what becomes group output. Members mostly work in local SPA, not in the portal. Admin setup is low frequency.

### Solution Summary

Redesign Merge Portal V0 around a single default workspace: `PIC Synthesis Desk`.

The desk puts the weekly synthesis output in the center, source material in a left rail, and contextual review/feedback/action controls in a right rail. Signals are not a peer homepage tab; they are source inputs. The former Activity/Feedback page is removed from current V0 while feedback gets a new design. Admin remains a settings utility.

### Target Users

| User | Priority | Primary job |
| --- | --- | --- |
| Group PIC | P0 | Produce weekly synthesis, review weak inputs, give signal-native feedback, and create group outputs. |
| Group Member | P0 through SPA contract, P1 portal UI | Push selected reports/signals from SPA and pull feedback back into SPA. |
| Peer Reviewer | P1 | Comment on a specific signal where they have useful context. |
| Group Admin / PIC-as-admin | P0 settings, low frequency | Configure Topic Group tree, member keys, push routes, and merge-up targets. |
| Upper-level PIC | P1 | Roll accepted child Topic Group syntheses upward. |

## Goals & Success Metrics

### Goals

1. Make the default UI unmistakably serve the PIC's weekly synthesis job.
2. Reduce page-level clutter by moving source review, signal comments, feedback, and actions into the right context.
3. Preserve the local SPA collaboration model: push signal, comment in portal, pull feedback, compile/archive locally.
4. Keep low-frequency admin setup out of the main work surface.

### Success Metrics

| Metric | Current Baseline | Target | Timeline |
| --- | --- | --- | --- |
| PIC synthesis orientation | Prototype has multiple peer tabs | PIC can identify target weekly output and weak sections within 10 seconds | Next prototype loop |
| Feedback context correctness | Feedback can appear as a page/lens | 90%+ feedback creation starts from selected signal/report section, with no current top-level Activity/Feedback page | V0 usability test |
| Source-to-output traceability | Partial | Every accepted synthesis section shows source member/report/signal provenance | V0 pilot |
| Member portal dependency | Undefined | Member can complete push/pull/compile loop mostly in SPA without opening portal | V0 pilot |

### Non-Goals

- Building a member collaboration homepage.
- Building realtime chat.
- Building a group social feed.
- Building broad artifact/wiki browsing as the default portal experience.
- Building full permission or invite management in this redesign slice.

## User Stories

| ID | User Story | Priority |
| --- | --- | --- |
| US-RD-001 | As a Group PIC, I want to land on the weekly synthesis desk so that I can see what output I need to produce this week. | P0 |
| US-RD-002 | As a Group PIC, I want to see source inputs grouped as weekly pushes, default-shared signals, missing members, and child syntheses so that I can choose what blocks synthesis. | P0 |
| US-RD-003 | As a Group PIC, I want each weak/missing/conflicting section to open contextual evidence, comments, and decision controls so that I can act without switching pages. | P0 |
| US-RD-004 | As a Group PIC or peer reviewer, I want to comment directly on a signal/report section so that feedback stays attached to its source. | P0 |
| US-RD-005 | As a Group Member, I want SPA to pull feedback and attach it under my original local signal so that I can compile or archive without hunting in the portal. | P0 |
| US-RD-006 | As an Admin/PIC, I want Topic Group setup hidden behind settings so that routing identity does not compete with daily synthesis work. | P0 |
| US-RD-007 | As an upper-level PIC, I want to review accepted child syntheses as source inputs so that L3 can roll up to L2 and L2 to L1. | P1 |

See `Merge-Portal/docs/user-stories.md` for detailed acceptance criteria.

## Scope

### In Scope

- Rename/reframe the default workspace as `PIC Synthesis Desk`.
- Make the center of the default page the weekly synthesis output and template-section coverage.
- Move `Signals` from a top-level peer page into a source lane/filter inside the PIC desk.
- Remove `Activity` / `Feedback` as a current top-level lens; feedback creation and display stay in selected signal/report-section context until the new feedback design is defined.
- Keep `Actions` as an output lens for accepted action proposals/contracts, not a main creation page.
- Keep Admin/Settings behind a utility entry.
- Show the SPA push/pull contract where relevant: push route, `POST /merge-requests`, `GET /feedbacks`, target local signal id, cursor, and compile/archive next step.

### Out of Scope

- Member-facing portal homepage.
- Full group artifact library.
- Realtime chat or comment streaming.
- Bulk member assignment and advanced permissions.
- Production cloud sync/auth implementation.

### Future Considerations

- Upper-level PIC roll-up workspace after single Topic Group synthesis feels right.
- Group-visible artifact browsing after accepted artifacts exist.
- Member portal read-only view if members need group synthesis visibility outside SPA.
- Admin permission model once real deployment requires role enforcement.

## Solution Design

### Functional Requirements

#### FR-1: Role-led Information Architecture

- The default route opens `PIC Synthesis Desk`.
- Primary daily work surface must not show full Topic Group tree, generic dashboard cards, or member portal content.
- Source inputs are lanes/filters inside the desk, not equal homepage destinations.
- Actions are a secondary lens; feedback remains attached to selected source context until the new feedback design is defined.

#### FR-2: PIC Synthesis Desk

- The center workspace shows `TopicGroupWeeklySynthesis` draft/output preview and weekly template section coverage.
- Each section shows state: ready, weak, missing, conflict, or accepted.
- Section rows show direction, source members/reports/signals, evidence quality, and merge output.
- The PIC can select a section to inspect its sources and decide feedback/accept/action/archive.

#### FR-3: Source Rail

- The left rail groups source inputs by selected Topic Group and week.
- Required source groups: weekly pushes, default-shared signals, missing/late members, and child Topic Group syntheses when applicable.
- Each source item shows contributor, type, state, evidence quality, and Topic Group route.
- Selecting a source changes the center/context content without leaving the desk.

#### FR-4: Context Rail

- The right rail changes based on selected section/source/signal.
- It supports decision chips: accept, request evidence, request clarification, suggest rewrite, suggest redaction, convert to action, assign contract, reject, archive.
- It shows outcome preview before confirmation.
- It contains the signal-native comment composer when feedback is needed.

#### FR-5: Signal-Native Feedback

- Comments are attached to the selected signal or weekly section.
- Comments that should return to the contributor emit `FeedbackEvent` records.
- Feedback creation must not require visiting a separate Activity/Feedback page.
- Current V0 should not expose an Activity/Feedback tracking lens; future feedback design must preserve the original source context.

#### FR-6: SPA Push/Pull Contract

- Every pushed source carries `push_route_key`, `portal_merge_request_id`, and `target_local_signal_id`.
- The UI can expose these fields for review/debugging in prototype mode.
- Pulled feedback must include author identity, role, target local signal, cursor, requested next step, and visibility.
- Feedback-bearing signals move toward SPA compile or close/archive.

#### FR-7: Admin Settings

- Admin/Settings provides Topic Group tree, Topic ID key, parent, merge-up target, PIC owner, description, member key, and computed push route.
- Admin must not show operational stats such as pushed/missing/late/feedback/routed counts.

### User Experience

Recommended layout:

```txt
Top Scope Bar
  Topic Group selector / Week / Template / Push summary / Settings

PIC Synthesis Desk
  Left: Source Rail
    Weekly pushes
    Signals
    Missing / late
    Child syntheses

  Center: Synthesis Canvas
    TopicGroupWeeklySynthesis preview
    Template section coverage
    Selected section/source evidence

  Right: Context Rail
    Decision chips
    Signal comment feedback
    Outcome preview
    SPA push/pull contract

Secondary Lenses
  Outcomes / Actions

Admin Utility
  Topic Group settings
```

### Edge Cases

| Scenario | Expected Behavior |
| --- | --- |
| No weekly pushes exist | Desk shows missing contributors and a follow-up/comment path, not an empty dashboard. |
| A signal has no target local signal id | Portal can accept it only as simulated/imported data; SPA pull must show orphaned-feedback recovery. |
| Feedback is a PIC note only | It stays in portal history and does not emit a feedback event. |
| Selected Topic Group has child groups | Source rail can switch from member pushes to child syntheses for roll-up. |
| Admin opens settings | Admin sees routing identity and member keys, not live synthesis metrics. |

## Technical Considerations

### Constraints

- Prototype can use fixture data, but names should mirror future data contracts.
- Current V0 must not imply production cloud sync or authentication is complete.
- Member-facing push/pull behavior mostly belongs in SPA, not portal UI.

### Integration Points

- SPA push: `POST /merge-requests`.
- SPA pull: `GET /feedbacks`.
- Local compile: SPA `signal_feedback_compile` Brain prompt.
- Admin routing: Topic Group key plus member key forms a `merge-t-<domain>-<topic>-<member-id>` route key.

### Data Requirements

- `TopicGroup`
- `TopicMember`
- `MemberReportPush`
- `DefaultSharedSignal`
- `TopicGroupWeeklySynthesis`
- `SignalComment`
- `FeedbackEvent`
- `ActionProposal`
- `GroupContract`

## Dependencies & Risks

### Dependencies

| Dependency | Owner | Status | Impact if Delayed |
| --- | --- | --- | --- |
| SPA push route config | SPA local app | Product-defined, partial prototype | Members cannot push real signals. |
| Feedback pull + compile | SPA local app | Product-defined | Member feedback loop remains theoretical. |
| Topic Group routing identity | Merge Portal | Prototype exists | Pushes cannot resolve contributor/group correctly. |
| Weekly template mapping | Merge Portal | Prototype exists | PIC cannot synthesize by section. |

### Risks

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| UI still feels like generic dashboard | Medium | High | Make synthesis output the center of the page; demote source and tracking pages. |
| PIC wants chat instead of structured feedback | Medium | High | Keep feedback as fast signal comment with templates and minimal friction. |
| Member portal grows too early | Medium | Medium | Keep member workflows in SPA until push/pull/compile loop works. |
| Admin tree distracts from daily work | Low | Medium | Keep Admin behind settings and remove operational metrics. |

## Timeline & Milestones

| Milestone | Description | Target |
| --- | --- | --- |
| M1: PRD alignment | Approve this user-story-led redesign | Now |
| M2: UI cleanup prototype | Rework navigation and layout into PIC Synthesis Desk | Next development loop |
| M3: Stateful feedback loop | Create comment -> FeedbackEvent -> future feedback design state transition | After M2 |
| M4: SPA contract simulation | Simulate push/pull/compile with fixture state | After M3 |
| M5: Roll-up mode | Add child synthesis source mode for L3 -> L2 -> L1 | Later V0 |

## Open Questions

- Should the product name remain `Merge Portal`, or should the PIC-facing workspace be named `Synthesis Desk` while the system remains Merge Portal?
- Should `Actions` remain a top-level lens, or be hidden until actual action proposals/contracts exist?
- Should peer reviewers need a dedicated entry path, or only source-signal links?
- For V0, should upper-level roll-up be visible as a mode toggle or deferred entirely?

## Appendix

### Related Documents

- `Merge-Portal/docs/user-stories.md`
- `Merge-Portal/docs/product-brief.md`
- `Merge-Portal/docs/ui-design.md`
- `Merge-Portal/docs/signal-feedback-collaboration-flow.md`
- `prd/group-portal-user-stories.md`

### Revision History

| Version | Date | Author | Changes |
| --- | --- | --- | --- |
| 0.1 | 2026-05-17 | Codex | Initial user-story-led redesign PRD. |
