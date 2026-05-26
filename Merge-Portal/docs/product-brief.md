# Merge Portal Product Brief

Created: 2026-05-16
Status: draft

## Product Thesis

Merge Portal V0 is a Topic collaboration cockpit for reports, signals, feedback, and upward merge.

2026-05-17 redesign decision:

- The user-facing default workspace should be `Topic Desk`.
- The product is not a collection of equal pages. It is a PIC synthesis tool with source lanes and secondary lenses.
- `Signals` is an input lane/filter inside the synthesis desk, not a peer homepage destination.
- `Activity` / `Feedback` is not a current top-level page or tracking lens; feedback will get a separate new design later.
- `Actions` is an outcome lens for accepted action proposals/contracts, not the main place work begins.
- 2026-05-25 workflow update: the Topic Desk has `My Work` and `Topic Review`. Members default to My Work; PICs and Product line super admins default to Topic Review; both can switch.

It has two primary input lanes:

1. Member weekly report pushes.
2. Default-shared badcase and idea signals.

The portal helps members and PICs work from the same Topic contribution set. Submitted reports and signals are Portal-visible `proposal` contributions. PIC merge, peer feedback, and upward movement create feedback events, usage links, and provenance links instead of mutating the source contribution into accepted/published/archive states.

The product should not default to a generic item queue. Topic Group should stay visible as a compact scope selector or breadcrumb, and Weekly Synthesis should be the default workspace for the selected group and week. Full Topic Group tree management belongs under Admin/Settings, not the homepage.

The product should also not default to a generic multi-tab portal. The center of the page should be the synthesis output the PIC is producing; weekly pushes and signals are source inputs around that output.

## Not In V0

- Generic group knowledge base.
- Chat replacement.
- Social feed.
- File storage.
- Raw personal notebook browsing.
- All-purpose artifact intake.
- Member daily workspace. Members primarily work in local SPA.
- Peer reviewer dashboard.

## Core Objects

| Object | Purpose |
| --- | --- |
| `TopicGroup` | L1/L2/L3 routing and management unit with unique key |
| `TopicContribution` | Submitted report or signal visible in Portal with `proposal` status, revisions, usage links, and source contributor identity |
| `MemberReportPush` | Member-submitted report material represented as a TopicContribution |
| `TopicGroupWeeklySynthesis` | Template-aligned weekly synthesis for one Topic Group/week |
| `MergeProposal` | Legacy name for a TopicContribution; new workflow uses `proposal` status on the source contribution |
| `SignalComment` | Comment attached directly to a pushed idea, badcase, report, or report section |
| `FeedbackEvent` | Pullable feedback delivery event for contributor SPA |
| `MergeFeedback` | Structured PIC feedback to contributor, implemented as a typed signal comment/feedback event when possible |
| `GroupArtifact` | Accepted group-visible knowledge or evidence |
| `ActionProposal` | PIC-proposed coordinated action |
| `GroupContract` | Owner/due-date commitment or follow-up |

## First Prototype Goal

Validate whether a PIC can produce a weekly Topic Group synthesis and send structured feedback faster and more clearly than using IM, docs, and meetings.

## Topic Group Routing

Employees use Topic Group keys to find the correct group before pushing weekly reports, badcases, or ideas.

Each configured member also has a stable member key. A push route such as `merge-t-growth-checkout-mina` lets the portal resolve both the Topic Group and the contributor without showing live operational stats in settings.

In V0, the push route is passed through people, not through an invite system. A PIC or admin copies the route from Topic Group settings, gives it to the member offline or through an existing IM, and the member saves it in their local SPA Project/Topic settings. The route is a routing identifier, not an auth token; push still depends on the member's local approval and any configured connector/auth boundary.

V0 supports a tree with maximum depth L3:

```txt
L1: growth
  L2: growth.checkout
    L3: growth.checkout.refunds
```

Material can merge upward from L3 to L2 to L1 through usage/provenance links. The source contribution stays a `proposal`; acknowledgement is represented as feedback such as `ack`, `interesting`, `need_more_offline_discussion`, `merged_into_draft`, or `merged_up_notice`.

## Signal-Native Feedback

Feedback should be created where the signal or report is reviewed. When a member pushes an idea, badcase, weekly report, or report section, PICs and peer members can comment directly on that contribution. Comments and quick feedback that should return to the source member become pullable feedback events.

This means the V0 user experience should not make Feedback feel like a separate message product. Feedback is a signal-level comment that can be delivered back to local SPA and attached under the original local idea, badcase, report section, or thread.

SPA integration has two core moves:

1. Push selected signals to the Merge Portal merge request API.
2. Pull feedback events from the Merge Portal feedback API by route and cursor.

Pulled feedback must include author identity and role, the portal source id, the target local signal id, comment body, requested next step, visibility, timestamp, and cursor. After feedback is attached locally, SPA should offer a local LLM compile pipeline that creates a new/revised idea or thread, or recommends close/archive. Re-pushing a compiled output requires explicit member approval.

## Weekly Template Merge

The source weekly template implies that the weekly lane should merge by template section, not by whole report document.

Required synthesis sections:

- Progress and metrics.
- Sub-topic or direction progress for this week.
- Sub-topic or direction plan/target for next week.
- Reusable positive or negative conclusions.
- Key insights/thinking from badcases, direction changes, decisions, or todo planning.
- Findings/problem-solving rows: base case/challenge/finding, analysis, solution.
- PIC thinking by owner and direction.
- Industry references with link and key points.

Design implication:

- Topic Group weekly merge should expose coverage, weak evidence, missing sections, conflicts, and source provenance per section.
- L3, L2, and L1 syntheses should keep the same section contract so linked proposal material can roll upward without manual rewriting.
