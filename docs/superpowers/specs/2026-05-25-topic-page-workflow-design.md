# Topic Page Workflow Design

Date: 2026-05-25
Status: approved design, awaiting user review
Primary users: Topic member, Topic PIC, subtopic PIC/contributor

## Problem

After Topic setup creates contributors and route keys, the Topic page becomes the daily collaboration surface. The current direction was PIC-first, but the user clarified that a PIC also works like a normal contributor: they push their own reports and signals, revise their own work, and receive or give feedback. Members also need more than a passive reading role; they can review and give feedback to peers in the same Topic.

The design should keep the page lightweight. It should not become a rigid workflow tracker with many content states. The page should support proposal review, revision, feedback, merge, and publish decisions while preserving the source contribution history.

## Design Decisions

- The Topic page has two main work areas: `My Work` and `Topic Review`.
- Member users default to `My Work`.
- PIC users default to `Topic Review`.
- Both roles can switch between the two areas because PICs are contributors and members can peer-review.
- Portal-visible submitted content is a `proposal`, not a draft awaiting another confirmation step.
- `draft_local` is reserved for SPA or external agent tools before the content is pushed to Merge Portal.
- Contributions do not use heavyweight states such as `in_review`, `accepted`, `published`, or `archived`.
- `accept` is an acknowledgement feedback type, not a source-content state.
- Merge creates usage/provenance links instead of mutating the source proposal status.
- Members can give feedback to peers in the same Topic. Feedback is topic-visible by default and pullable by the source contributor's SPA.

## Information Architecture

```text
Topic Page
  My Work
    My Reports
    My Signals
    Received feedback in each contribution detail
    Revision history
  Topic Review
    Reports
    Signals
    Shared contribution detail
    Comments / feedback
    PIC-only merge and publish controls
```

### My Work

`My Work` is the contributor's personal operating space inside the selected Topic.

It shows:

- The current Topic and contributor identity.
- The contributor route key.
- `My Reports`.
- `My Signals`.
- Recent push or revision time.
- Feedback attached to each contribution.
- Whether the contribution has been used in a merge draft or upward merge.

Main actions:

- View the current HTML artifact.
- Revise the user's own report through an agent-assisted editing flow.
- Directly edit the user's own text signal.
- Add clarification comments to image, screenshot, HTML, or other hard-to-edit signal artifacts.
- See revision history.
- Save a new revision.

### Topic Review

`Topic Review` is the shared Topic-level review space.

It shows:

- Reports from all contributors.
- Signals from all contributors.
- Filters by contributor, signal kind, feedback type, usage link, and unresolved feedback.
- A shared detail viewer with HTML artifact, structured source, revision history, usage links, and comments/feedback.

PIC-only actions:

- Merge selected contributions into a Topic report draft.
- Generate a Topic report draft.
- Publish a Topic report artifact.
- Merge a report draft or selected contributions upward to the parent Topic.

Member actions:

- View same-Topic proposals.
- Add comments and feedback.
- Use quick feedback actions such as acknowledgement, interesting, offline discussion, and request change.

## Contribution Model

The product model should evolve from the current `Push` into `TopicContribution`.

```ts
type TopicContribution = {
  id: string;
  topicKey: string;
  sourceKind: "member" | "pic" | "subtopic";
  sourceContributorKey: string;
  routeKey: string;
  lane: "report" | "signal";
  signalKindKey?: string;
  title: string;
  currentArtifact: ContributionArtifact;
  revisions: ContributionRevision[];
  usageLinks: UsageLink[];
  createdAt: string;
  updatedAt: string;
};
```

### Draft And Proposal Semantics

`draft_local`:

- Lives in SPA, Codex/Claude-style agent tools, or another external work surface.
- Has not entered the Topic Review surface.
- Can be previewed or paired through route-key setup but is not a Portal contribution.

`proposal`:

- Exists after a SPA, agent, API, or Portal submission.
- Is visible in Topic Review immediately.
- Can be merged, commented on, acknowledged, marked interesting, or flagged for offline discussion.
- Does not require the member to visit Portal for another confirmation.

The contribution table does not need a persistent `status` field for `proposal` in V0 if every Portal-visible contribution is already a proposal. If a field is needed for API clarity, `status` should stay narrow: `proposal`.

## Signal Kind Extensibility

Signal kinds will change during product iteration, so they must not be hard-coded into the merge architecture.

Use a signal kind registry:

```ts
type SignalKindDefinition = {
  key: string;
  label: string;
  description?: string;
  schemaVersion?: string;
  active: boolean;
};
```

V0 can seed kinds such as:

- `idea`
- `badcase`
- `goodcase`
- `key_finding`
- `solution`
- `gap`

Adding, removing, or renaming signal kinds should update registry data, filters, copy, and optional schema renderers. It should not require changing the merge, feedback, revision, or usage-link model.

## Revision Rules

### Reports

Reports are usually richer artifacts. Portal report revision should use an agent-assisted editing flow as the primary interaction.

Examples:

- "Rewrite this section with stronger metric evidence."
- "Make the wording closer to a weekly report."
- "Add the risk and next-step paragraph."

The agent creates a proposed revision. The source owner confirms before saving it as the current artifact.

Direct text editing can remain as a fallback, but it should not be the main report-editing experience.

### Signals

Text signals can be directly edited by their source owner.

Image, screenshot, complex HTML, or other hard-to-edit signal artifacts should not expose source-content editing in V0. Contributors should add comments or clarification notes instead, so PICs can understand the intended correction without the system pretending to mutate the artifact safely.

### Ownership

- A contributor can revise only their own contribution.
- PICs follow the same rule for their own contributions.
- PICs do not directly edit other contributors' source content.
- PICs use feedback and merge actions to work with other contributors' content.

Every saved change creates a `ContributionRevision`.

```ts
type ContributionRevision = {
  id: string;
  contributionId: string;
  sourceSystem: "spa" | "merge_portal" | "codex" | "claude" | "api";
  editorContributorKey: string;
  changeMode: "direct_edit" | "agent_rewrite" | "repush";
  artifact: ContributionArtifact;
  createdAt: string;
  summary: string;
};
```

## Feedback Model

Feedback is attached to the contribution detail. It should not reintroduce a top-level Activity or Dynamic page.

Default visibility is `topic_visible`. Member-created feedback is also pullable by the source contributor's SPA.

Feedback types:

- `comment`: Normal comment.
- `ack`: Recognition that the point is accepted or useful.
- `interesting`: The reviewer noticed it but is not sure yet.
- `need_more_offline_discussion`: The topic needs more offline discussion.
- `request_change`: Ask for more evidence, rewrite, clarification, or correction.
- `merged_into_draft`: System feedback when a contribution is used in a Topic report draft.
- `merged_up_notice`: System feedback when material is moved upward to a parent Topic.

```ts
type TopicFeedback = {
  id: string;
  targetContributionId: string;
  targetRevisionId?: string;
  authorContributorKey: string;
  type:
    | "comment"
    | "ack"
    | "interesting"
    | "need_more_offline_discussion"
    | "request_change"
    | "merged_into_draft"
    | "merged_up_notice";
  body: string;
  visibility: "topic_visible";
  pullStatus: "pending" | "pulled";
  resolvedStatus: "open" | "resolved";
  createdAt: string;
};
```

Feedback overload is managed by UI affordances, not by reducing member permission:

- Filter by feedback type.
- Show unresolved feedback separately.
- Attach feedback to a specific revision when possible.
- Allow feedback to be resolved.

## Merge And Usage Links

Merge is usage, not source-state mutation.

Flow:

1. A contributor pushes a report or signal to the Topic.
2. The contribution becomes a Portal proposal.
3. PIC selects one or more proposals in `Topic Review`.
4. PIC merges them into a Topic report draft.
5. Merge creates a `UsageLink`.
6. Merge creates `merged_into_draft` feedback for the source contributor.
7. If the Topic has a parent Topic, PIC can merge material upward.
8. Upward merge creates another usage/provenance link and `merged_up_notice` feedback.

```ts
type UsageLink = {
  id: string;
  sourceContributionId: string;
  sourceRevisionId: string;
  targetArtifactId: string;
  usageType: "topic_report_draft" | "published_report" | "parent_topic_push";
  createdByContributorKey: string;
  createdAt: string;
};
```

Published report artifacts can have their own lifecycle. That lifecycle must not be pushed back onto source contributions as `accepted` or `published` state.

## Permissions

| Action | Source owner | Topic member | Topic PIC |
| --- | --- | --- | --- |
| View same-Topic proposal | yes | yes | yes |
| Add comment or feedback | yes | yes | yes |
| Ack / interesting / offline discussion | yes | yes | yes |
| Revise own report | yes | no | only if source owner |
| Direct-edit own text signal | yes | no | only if source owner |
| Edit image or HTML signal source | no | no | no |
| Merge into Topic draft | no | no | yes |
| Generate Topic report draft | no | no | yes |
| Publish Topic report | no | no | yes |
| Merge upward | no | no | yes |

## API Boundaries

Required API behavior:

- SPA and agent pushes create or update proposals, not Portal drafts.
- `POST /api/merge-requests` should use idempotency keys. Duplicate pushes either create no new revision or safely resolve to the existing revision.
- Re-pushes and Portal owner edits create revisions.
- `POST /api/contributions/:id/revisions` allows only the source owner to save a revision.
- `POST /api/contributions/:id/feedbacks` allows same-Topic contributors to create feedback.
- `GET /api/feedbacks` returns feedback relevant to the requesting contributor, including peer feedback and system merge notices.
- `POST /api/topic-reports/:id/merge-links` creates usage links and system feedback. It is PIC-only.

## Testing Requirements

Core test coverage:

- Member defaults to `My Work`; PIC defaults to `Topic Review`.
- Both member and PIC can switch between `My Work` and `Topic Review`.
- SPA push creates a Portal-visible proposal without requiring a second confirmation in Portal.
- Member can give feedback on another same-Topic proposal.
- Peer feedback is topic-visible and appears in the source contributor's feedback pull result.
- Member cannot revise another contributor's proposal.
- PIC cannot directly edit another contributor's proposal source.
- Report owner revision creates a revision through the agent-assisted path.
- Text signal owner revision creates a direct-edit revision.
- Image or HTML signal does not expose direct source editing.
- PIC merge creates a usage link and `merged_into_draft` feedback without changing source contribution state.
- Adding a new signal kind to the registry does not require changes to merge or feedback tests.

## Out Of Scope

- Full realtime collaborative editing.
- A separate top-level feedback/activity page.
- Workflow states such as `in_review`, `accepted`, `published`, or `archived` on source contributions.
- Direct mutation of another contributor's source content.
- Strong schema finalization for all future signal kinds.
