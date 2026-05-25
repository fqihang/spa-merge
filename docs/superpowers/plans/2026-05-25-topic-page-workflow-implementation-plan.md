# Topic Page Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved Topic page workflow with `My Work`, `Topic Review`, proposal contributions, revision history, peer feedback, and usage-link-based merge behavior.

**Architecture:** Keep the existing Merge Portal prototype shape, but introduce a focused Topic workflow domain module so `App.tsx` does not own every rule. Migrate the existing `Push` shape toward `TopicContribution` incrementally by keeping compatibility fields during the UI transition, then update API and Desk behavior around proposals, revisions, feedback, and usage links.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Testing Library, existing Merge Portal local fixture arrays and smoke harness.

---

## File Structure

- Modify: `Merge-Portal/src/types.ts`
  - Add `TopicContribution`, `ContributionArtifact`, `ContributionRevision`, `TopicFeedbackKind`, `UsageLink`, and signal kind registry types.
  - Keep `Push` as a compatibility alias or compatible extension while `App.tsx` still uses push terminology.
- Create: `Merge-Portal/src/topic-workflow.ts`
  - Pure business rules for actor resolution, revision permissions, feedback creation, usage links, and signal kind definitions.
- Create: `Merge-Portal/src/topic-workflow.test.ts`
  - Unit coverage for Topic workflow rules independent of React.
- Modify: `Merge-Portal/src/api.ts`
  - Make SPA/API pushes create proposal contributions with initial revision and artifact fields.
  - Add feedback creation and usage link helpers for Portal workflows.
- Modify: `Merge-Portal/src/api.test.ts`
  - Contract tests for proposal creation, idempotency, peer feedback, feedback pull, and usage-link creation.
- Modify: `Merge-Portal/src/App.tsx`
  - Add `My Work` / `Topic Review` desk mode.
  - Add current contributor resolution.
  - Use proposal contributions, feedback quick actions, revision display, and usage links.
- Modify: `Merge-Portal/src/App.test.tsx`
  - User-facing tests for default desk mode, peer feedback, source-owner revision controls, and PIC merge behavior.
- Modify: `Merge-Portal/src/i18n.ts`
  - Add labels for `My Work`, `Topic Review`, proposal status, feedback types, revision controls, and usage links in `en`, `zh`, and `id`.
- Modify: `Merge-Portal/src/styles.css`
  - Add compact desk mode tabs, contribution/revision/feedback controls, and usage-link chips.
- Modify: `Merge-Portal/scripts/prototype-smoke.mjs`
  - Replace old status invariants with proposal/revision/usage-link invariants.
- Modify if UI tests need seeded proposals: `Merge-Portal/src/data.ts`
  - If fixture pushes are added for UI tests, create them as proposal contributions with revisions and artifacts.

Before execution, run `git status --short` and only stage files touched by the active task. The current worktree contains unrelated dirty files.

---

### Task 1: Topic Workflow Domain Types And Pure Rules

**Files:**
- Modify: `Merge-Portal/src/types.ts`
- Create: `Merge-Portal/src/topic-workflow.ts`
- Create: `Merge-Portal/src/topic-workflow.test.ts`

- [ ] **Step 1: Write failing unit tests for contribution permissions, feedback, and usage links**

Create `Merge-Portal/src/topic-workflow.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { AuthUser } from "./auth";
import {
  canMergeContribution,
  canReviseContribution,
  canUseDirectSignalEdit,
  createContributionRevision,
  createTopicFeedback,
  createUsageLink,
  defaultSignalKindDefinitions,
  resolveTopicActor
} from "./topic-workflow";
import type { TopicContribution, TopicGroup } from "./types";

const topic: TopicGroup = {
  id: "topic-payment-routing",
  productLineKey: "shopeepay",
  key: "payment-processing.routing",
  name: "Routing",
  level: "L2",
  parentKey: "payment-processing",
  theme: "Payment routing reliability",
  metrics: [],
  pic: "Jenson",
  memberCount: 2,
  contributors: [
    { id: "c-jenson", key: "jenson", name: "Jenson", email: "Jenson@shopee.com", role: "pic", active: true },
    { id: "c-mina", key: "mina", name: "Mina", email: "mina@shopee.com", role: "member", active: true }
  ],
  description: "Payment routing work.",
  cadence: "weekly",
  lifecycleStatus: "ongoing",
  inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
};

const minaUser: AuthUser = {
  email: "mina@shopee.com",
  name: "Mina",
  provider: "google",
  mode: "mock",
  authenticatedAt: "2026-05-25T00:00:00.000Z"
};

const contribution: TopicContribution = {
  id: "push-routing-1",
  topicKey: topic.key,
  sourceKind: "member",
  sourceContributorKey: "mina",
  sourceMemberKey: "mina",
  sourceDisplayName: "Mina",
  routeKey: "merge-t-payment-processing-routing-mina",
  lane: "signal",
  signalKindKey: "idea",
  signalKind: "idea",
  title: "Retry route should keep processor context",
  body: "Retry loses the processor context when fallback is triggered.",
  currentArtifact: {
    html: "<article><h1>Retry route</h1></article>",
    markdown: "# Retry route",
    structuredSource: { risk: "processor_context_loss" }
  },
  revisions: [],
  usageLinks: [],
  createdAt: "2026-05-25T00:00:00.000Z",
  updatedAt: "2026-05-25T00:00:00.000Z",
  status: "proposal",
  provenanceChain: []
};

describe("Topic workflow domain rules", () => {
  it("resolves the logged-in contributor and defaults members to My Work", () => {
    const actor = resolveTopicActor(topic, minaUser, false);

    expect(actor).toMatchObject({
      contributorKey: "mina",
      role: "member",
      defaultDeskMode: "myWork"
    });
  });

  it("allows only the source owner to revise a contribution", () => {
    const actor = resolveTopicActor(topic, minaUser, false);
    const pic = resolveTopicActor(topic, { ...minaUser, email: "Jenson@shopee.com", name: "Jenson" }, false);

    expect(canReviseContribution(contribution, actor)).toBe(true);
    expect(canReviseContribution(contribution, pic)).toBe(false);
  });

  it("lets text signals use direct edit and report revisions use agent rewrite", () => {
    const actor = resolveTopicActor(topic, minaUser, false);
    const report = { ...contribution, lane: "report" as const, signalKindKey: undefined, signalKind: undefined };

    expect(canUseDirectSignalEdit(contribution, actor)).toBe(true);
    expect(canUseDirectSignalEdit(report, actor)).toBe(false);

    const revision = createContributionRevision({
      contribution: report,
      editorContributorKey: "mina",
      sourceSystem: "merge_portal",
      changeMode: "agent_rewrite",
      artifact: { html: "<article><h1>Rewritten</h1></article>", markdown: "# Rewritten" },
      summary: "Added metric evidence.",
      now: "2026-05-25T01:00:00.000Z"
    });

    expect(revision.changeMode).toBe("agent_rewrite");
    expect(revision.artifact.markdown).toBe("# Rewritten");
  });

  it("creates topic-visible peer feedback and PIC usage links without changing source state", () => {
    const feedback = createTopicFeedback({
      targetContributionId: contribution.id,
      targetRevisionId: undefined,
      authorContributorKey: "jenson",
      type: "ack",
      body: "This signal is useful for this week's synthesis.",
      now: "2026-05-25T02:00:00.000Z"
    });

    const usageLink = createUsageLink({
      sourceContributionId: contribution.id,
      sourceRevisionId: "rev-1",
      targetArtifactId: "topic-draft-1",
      usageType: "topic_report_draft",
      createdByContributorKey: "jenson",
      now: "2026-05-25T02:05:00.000Z"
    });

    expect(feedback).toMatchObject({
      type: "ack",
      visibility: "topic_visible",
      pullStatus: "pending",
      resolvedStatus: "open"
    });
    expect(usageLink).toMatchObject({
      sourceContributionId: contribution.id,
      usageType: "topic_report_draft"
    });
    expect(contribution.status).toBe("proposal");
  });

  it("keeps signal kind changes registry-driven", () => {
    expect(defaultSignalKindDefinitions.map((kind) => kind.key)).toEqual(
      expect.arrayContaining(["idea", "badcase", "goodcase", "key_finding", "solution", "gap"])
    );
  });

  it("allows only PIC and super admin actors to merge", () => {
    const member = resolveTopicActor(topic, minaUser, false);
    const pic = resolveTopicActor(topic, { ...minaUser, email: "Jenson@shopee.com", name: "Jenson" }, false);
    const superAdmin = resolveTopicActor(topic, { ...minaUser, email: "owner@shopee.com", name: "Owner" }, true);

    expect(canMergeContribution(member)).toBe(false);
    expect(canMergeContribution(pic)).toBe(true);
    expect(canMergeContribution(superAdmin)).toBe(true);
  });
});
```

- [ ] **Step 2: Run the domain test and verify it fails**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-workflow.test.ts
```

Expected: FAIL because `topic-workflow.ts`, `TopicContribution`, and related types do not exist.

- [ ] **Step 3: Add Topic workflow types**

Modify `Merge-Portal/src/types.ts` by replacing the old `PushStatus`, extending feedback kinds, and adding new types while preserving legacy field names used by `App.tsx`:

```ts
export type TopicContributionStatus = "proposal";

export type ContributionArtifact = {
  html?: string;
  markdown?: string;
  structuredSource?: Record<string, unknown>;
};

export type ContributionSourceSystem = "spa" | "merge_portal" | "codex" | "claude" | "api";

export type ContributionChangeMode = "direct_edit" | "agent_rewrite" | "repush";

export type ContributionRevision = {
  id: string;
  contributionId: string;
  sourceSystem: ContributionSourceSystem;
  editorContributorKey: string;
  changeMode: ContributionChangeMode;
  artifact: ContributionArtifact;
  createdAt: string;
  summary: string;
};

export type UsageLink = {
  id: string;
  sourceContributionId: string;
  sourceRevisionId: string;
  targetArtifactId: string;
  usageType: "topic_report_draft" | "published_report" | "parent_topic_push";
  createdByContributorKey: string;
  createdAt: string;
};

export type SignalKindDefinition = {
  key: string;
  label: string;
  description?: string;
  schemaVersion?: string;
  active: boolean;
};

export type PushSourceKind = "member" | "pic" | "subtopic";

export type Lane = "report" | "signal";

export type SignalKind = "idea" | "badcase" | "goodcase" | "key_finding" | "solution" | "note" | "gap";

export type TopicContribution = {
  id: string;
  topicKey: string;
  sourceKind: PushSourceKind;
  sourceContributorKey: string;
  routeKey: string;
  lane: Lane;
  signalKindKey?: string;
  title: string;
  currentArtifact: ContributionArtifact;
  revisions: ContributionRevision[];
  usageLinks: UsageLink[];
  createdAt: string;
  updatedAt: string;
  status: TopicContributionStatus;
  sourceMemberKey: string;
  sourceDisplayName: string;
  signalKind?: SignalKind;
  body: string;
  cadenceWindow?: string;
  provenanceChain: ProvenanceLink[];
  detailHtml?: string;
  detailMarkdown?: string;
};

export type Push = TopicContribution;

export type TopicFeedbackKind =
  | "comment"
  | "ack"
  | "interesting"
  | "need_more_offline_discussion"
  | "request_change"
  | "merged_into_draft"
  | "merged_up_notice";

export type FeedbackKind = TopicFeedbackKind;
```

Keep existing `ProvenanceLink`, `Feedback`, `CompiledReport`, and `PublishedReport` definitions, but update `Feedback["kind"]` to use the expanded `FeedbackKind`.

- [ ] **Step 4: Add pure workflow implementation**

Create `Merge-Portal/src/topic-workflow.ts`:

```ts
import type { AuthUser } from "./auth";
import type {
  ContributionArtifact,
  ContributionChangeMode,
  ContributionRevision,
  ContributionSourceSystem,
  Feedback,
  SignalKindDefinition,
  TopicContribution,
  TopicContributorRole,
  TopicGroup,
  UsageLink
} from "./types";

export type TopicDeskMode = "myWork" | "topicReview";

export type TopicActor = {
  email: string;
  displayName: string;
  contributorKey: string;
  role: TopicContributorRole | "super_admin";
  isTopicContributor: boolean;
  isTopicPic: boolean;
  isSuperAdmin: boolean;
  defaultDeskMode: TopicDeskMode;
};

export const defaultSignalKindDefinitions: SignalKindDefinition[] = [
  { key: "idea", label: "Idea", active: true },
  { key: "badcase", label: "Badcase", active: true },
  { key: "goodcase", label: "Goodcase", active: true },
  { key: "key_finding", label: "Key finding", active: true },
  { key: "solution", label: "Solution", active: true },
  { key: "gap", label: "Gap", active: true }
];

export function resolveTopicActor(topic: TopicGroup | null | undefined, user: AuthUser | null, isSuperAdmin: boolean): TopicActor {
  const email = user?.email ?? "";
  const contributor = topic?.contributors.find(
    (item) => item.email?.toLowerCase() === email.toLowerCase() && item.active
  );
  const isTopicPic = contributor?.role === "pic";
  const role = contributor?.role ?? (isSuperAdmin ? "super_admin" : "member");
  return {
    email,
    displayName: contributor?.name ?? user?.name ?? email,
    contributorKey: contributor?.key ?? (isSuperAdmin ? "super-admin" : "unknown"),
    role,
    isTopicContributor: Boolean(contributor),
    isTopicPic,
    isSuperAdmin,
    defaultDeskMode: isTopicPic || isSuperAdmin ? "topicReview" : "myWork"
  };
}

export function canReviseContribution(contribution: TopicContribution, actor: TopicActor): boolean {
  return contribution.sourceContributorKey === actor.contributorKey;
}

export function canUseDirectSignalEdit(contribution: TopicContribution, actor: TopicActor): boolean {
  return contribution.lane === "signal" && canReviseContribution(contribution, actor);
}

export function canMergeContribution(actor: TopicActor): boolean {
  return actor.isTopicPic || actor.isSuperAdmin;
}

export function createContributionRevision(input: {
  contribution: TopicContribution;
  editorContributorKey: string;
  sourceSystem: ContributionSourceSystem;
  changeMode: ContributionChangeMode;
  artifact: ContributionArtifact;
  summary: string;
  now?: string;
}): ContributionRevision {
  const createdAt = input.now ?? new Date().toISOString();
  return {
    id: `rev-${input.contribution.id}-${createdAt.replace(/[^0-9]/g, "")}`,
    contributionId: input.contribution.id,
    sourceSystem: input.sourceSystem,
    editorContributorKey: input.editorContributorKey,
    changeMode: input.changeMode,
    artifact: input.artifact,
    createdAt,
    summary: input.summary
  };
}

export function createTopicFeedback(input: {
  targetContributionId: string;
  targetRevisionId?: string;
  authorContributorKey: string;
  type: Feedback["kind"];
  body: string;
  now?: string;
}): Feedback {
  const createdAt = input.now ?? new Date().toISOString();
  return {
    id: `fb-${input.type}-${input.targetContributionId}-${createdAt.replace(/[^0-9]/g, "")}`,
    targetPushId: input.targetContributionId,
    targetTopicKey: "",
    targetRevisionId: input.targetRevisionId,
    authorMemberKey: input.authorContributorKey,
    authorDisplayName: input.authorContributorKey,
    body: input.body,
    kind: input.type,
    visibility: "topic_visible",
    propagatesToUpstream: false,
    createdAt,
    pullStatus: "pending",
    resolvedStatus: "open"
  };
}

export function createUsageLink(input: {
  sourceContributionId: string;
  sourceRevisionId: string;
  targetArtifactId: string;
  usageType: UsageLink["usageType"];
  createdByContributorKey: string;
  now?: string;
}): UsageLink {
  const createdAt = input.now ?? new Date().toISOString();
  return {
    id: `usage-${input.sourceContributionId}-${input.usageType}-${createdAt.replace(/[^0-9]/g, "")}`,
    sourceContributionId: input.sourceContributionId,
    sourceRevisionId: input.sourceRevisionId,
    targetArtifactId: input.targetArtifactId,
    usageType: input.usageType,
    createdByContributorKey: input.createdByContributorKey,
    createdAt
  };
}
```

If TypeScript complains that `Feedback` lacks `targetRevisionId` or `resolvedStatus`, add optional fields to `Feedback` in `types.ts`:

```ts
targetRevisionId?: string;
resolvedStatus?: "open" | "resolved";
```

- [ ] **Step 5: Run tests and typecheck**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-workflow.test.ts
npm --prefix Merge-Portal run typecheck
```

Expected: PASS for the new unit test and PASS typecheck.

- [ ] **Step 6: Commit**

```bash
git add Merge-Portal/src/types.ts Merge-Portal/src/topic-workflow.ts Merge-Portal/src/topic-workflow.test.ts
git commit -m "feat: add Topic workflow domain model"
```

---

### Task 2: API Proposal, Revision, Feedback, And Usage-Link Contract

**Files:**
- Modify: `Merge-Portal/src/api.ts`
- Modify: `Merge-Portal/src/api.test.ts`
- Modify if typecheck requires: `Merge-Portal/src/types.ts`

- [ ] **Step 1: Write failing API contract tests**

Append these tests to `Merge-Portal/src/api.test.ts`:

```ts
import { createContributionFeedback, createContributionRevisionFromPortal, createTopicUsageLink } from "./api";

it("creates merge requests as proposal contributions with an initial revision", () => {
  const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
  const created = createMergeRequest({
    idempotency_key: "proposal-model",
    push_route_key: routeKey,
    source_type: "weekly_report",
    target_local_signal_id: "local-report-1",
    title: "Payment processing weekly report",
    body: "Report body",
    redaction_state: "reviewed"
  });

  expect(created.push.status).toBe("proposal");
  expect(created.push.currentArtifact.markdown).toBe("Report body");
  expect(created.push.revisions).toHaveLength(1);
  expect(created.push.revisions[0]).toMatchObject({
    changeMode: "repush",
    sourceSystem: "spa",
    editorContributorKey: "jenson"
  });
  expect(created.push.usageLinks).toEqual([]);
});

it("keeps idempotent pushes from creating duplicate proposal revisions", () => {
  const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
  const first = createMergeRequest({
    idempotency_key: "same-idempotency-key",
    push_route_key: routeKey,
    source_type: "idea",
    target_local_signal_id: "local-signal-2",
    title: "First title",
    summary: "First summary"
  });
  const second = createMergeRequest({
    idempotency_key: "same-idempotency-key",
    push_route_key: routeKey,
    source_type: "idea",
    target_local_signal_id: "local-signal-2",
    title: "Second title",
    summary: "Second summary"
  });

  expect(second.merge_request_id).toBe(first.merge_request_id);
  expect(second.push.revisions).toHaveLength(1);
  expect(second.push.title).toBe("First title");
});

it("creates owner revisions without overwriting revision history", () => {
  const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
  const created = createMergeRequest({
    idempotency_key: "revision-api",
    push_route_key: routeKey,
    source_type: "idea",
    target_local_signal_id: "local-signal-3",
    title: "Original signal",
    summary: "Original body"
  });

  const revised = createContributionRevisionFromPortal({
    contributionId: created.push.id,
    editorContributorKey: "jenson",
    changeMode: "direct_edit",
    artifact: { markdown: "Edited signal", html: "<article>Edited signal</article>" },
    summary: "Edited text signal"
  });

  expect(revised.revisions).toHaveLength(2);
  expect(revised.currentArtifact.markdown).toBe("Edited signal");
  expect(revised.body).toBe("Edited signal");
});

it("creates peer feedback that can be pulled by the source contributor route", () => {
  const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
  const created = createMergeRequest({
    idempotency_key: "peer-feedback-api",
    push_route_key: routeKey,
    source_type: "idea",
    target_local_signal_id: "local-signal-4",
    title: "Peer-visible signal",
    summary: "Signal body"
  });

  createContributionFeedback({
    contributionId: created.push.id,
    authorContributorKey: "jenson",
    authorDisplayName: "Jenson",
    kind: "interesting",
    body: "Interesting, but we need more evidence."
  });

  const pulled = pullFeedbacks(routeKey);

  expect(pulled.feedbacks).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        target_push_id: created.push.id,
        kind: "interesting",
        body: "Interesting, but we need more evidence."
      })
    ])
  );
});

it("creates usage links for PIC merge without changing source contribution status", () => {
  const routeKey = createMergePortalRouteKey("payment-processing", "jenson");
  const created = createMergeRequest({
    idempotency_key: "usage-link-api",
    push_route_key: routeKey,
    source_type: "weekly_report",
    target_local_signal_id: "local-report-usage",
    title: "Usage source",
    body: "Usage body"
  });

  const updated = createTopicUsageLink({
    contributionId: created.push.id,
    targetArtifactId: "topic-draft-payment-processing",
    usageType: "topic_report_draft",
    createdByContributorKey: "jenson"
  });

  expect(updated.status).toBe("proposal");
  expect(updated.usageLinks).toHaveLength(1);
  expect(updated.usageLinks[0]).toMatchObject({
    targetArtifactId: "topic-draft-payment-processing",
    usageType: "topic_report_draft"
  });
});
```

- [ ] **Step 2: Run API tests and verify they fail**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/api.test.ts
```

Expected: FAIL because new API functions and proposal fields are missing.

- [ ] **Step 3: Update API imports and merge request creation**

Modify the import block in `Merge-Portal/src/api.ts`:

```ts
import {
  createContributionRevision,
  createTopicFeedback,
  createUsageLink
} from "./topic-workflow";
import type { ContributionArtifact, Feedback, Push, SignalKind, TopicGroup, TopicContributor, UsageLink } from "./types";
```

Update the push creation block inside `createMergeRequest`:

```ts
const artifact: ContributionArtifact = {
  markdown: input.body || input.summary || "",
  html: input.body ? `<article>${escapeHtml(input.body).replace(/\n/g, "<br />")}</article>` : undefined,
  structuredSource: {
    provenance: input.provenance ?? {},
    redactionState: input.redaction_state ?? null,
    targetLocalSignalId: input.target_local_signal_id
  }
};
const push: Push = {
  id: `push-${input.idempotency_key}`,
  topicKey: binding.topic.key,
  sourceKind: binding.contributor.role === "subtopic" ? "subtopic" : binding.contributor.role === "pic" ? "pic" : "member",
  sourceContributorKey: binding.contributor.key,
  sourceMemberKey: binding.contributor.key,
  sourceDisplayName: binding.contributor.name,
  routeKey: binding.routeKey,
  lane,
  signalKindKey: lane === "signal" ? sourceTypeToSignalKindKey(input.source_type) : undefined,
  signalKind: lane === "signal" ? sourceTypeToSignalKind(input.source_type) : undefined,
  title: input.title,
  body: artifact.markdown ?? "",
  currentArtifact: artifact,
  revisions: [],
  usageLinks: [],
  provenanceChain: [],
  createdAt: now,
  updatedAt: now,
  status: "proposal",
  detailHtml: artifact.html,
  detailMarkdown: artifact.markdown
};
push.revisions = [
  createContributionRevision({
    contribution: push,
    editorContributorKey: binding.contributor.key,
    sourceSystem: "spa",
    changeMode: "repush",
    artifact,
    summary: `Pushed ${input.source_type} from SPA`,
    now
  })
];
```

Add this helper near the bottom of `api.ts`:

```ts
function sourceTypeToSignalKindKey(sourceType: MergeRequestInput["source_type"]): string | undefined {
  if (sourceType === "weekly_report") return undefined;
  if (sourceType === "verification") return "goodcase";
  return sourceType;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
```

- [ ] **Step 4: Add revision, feedback, and usage-link API helpers**

Append to `Merge-Portal/src/api.ts`:

```ts
export function createContributionRevisionFromPortal(input: {
  contributionId: string;
  editorContributorKey: string;
  changeMode: "direct_edit" | "agent_rewrite";
  artifact: ContributionArtifact;
  summary: string;
}): Push {
  const index = pushes.findIndex((push) => push.id === input.contributionId);
  if (index < 0) throw new PortalApiError("Contribution not found.", "not_found" as PortalErrorCode);
  const existing = pushes[index];
  if (existing.sourceContributorKey !== input.editorContributorKey) {
    throw new PortalApiError("Only the source contributor can revise this contribution.", "forbidden" as PortalErrorCode);
  }
  const now = new Date().toISOString();
  const revision = createContributionRevision({
    contribution: existing,
    editorContributorKey: input.editorContributorKey,
    sourceSystem: "merge_portal",
    changeMode: input.changeMode,
    artifact: input.artifact,
    summary: input.summary,
    now
  });
  const updated: Push = {
    ...existing,
    currentArtifact: input.artifact,
    revisions: [...existing.revisions, revision],
    updatedAt: now,
    body: input.artifact.markdown ?? existing.body,
    detailHtml: input.artifact.html ?? existing.detailHtml,
    detailMarkdown: input.artifact.markdown ?? existing.detailMarkdown
  };
  pushes[index] = updated;
  recordPortalEvent({
    action: "contribution.revision.create",
    category: "api",
    level: "info",
    objectId: updated.id,
    objectType: "topic_contribution",
    result: "success",
    sourceSystem: "merge_portal",
    topicKey: updated.topicKey,
    metadata: { changeMode: input.changeMode, revisionId: revision.id }
  });
  return updated;
}

export function createContributionFeedback(input: {
  contributionId: string;
  authorContributorKey: string;
  authorDisplayName: string;
  kind: Feedback["kind"];
  body: string;
  targetRevisionId?: string;
}): Feedback {
  const contribution = pushes.find((push) => push.id === input.contributionId);
  if (!contribution) throw new PortalApiError("Contribution not found.", "not_found" as PortalErrorCode);
  const feedback = {
    ...createTopicFeedback({
      targetContributionId: contribution.id,
      targetRevisionId: input.targetRevisionId,
      authorContributorKey: input.authorContributorKey,
      type: input.kind,
      body: input.body
    }),
    targetTopicKey: contribution.topicKey,
    authorDisplayName: input.authorDisplayName,
    propagatesToUpstream: contribution.sourceKind === "subtopic"
  };
  feedbacks.unshift(feedback);
  recordPortalEvent({
    action: "feedback.create",
    category: "feedback",
    level: "info",
    objectId: feedback.id,
    objectType: "feedback",
    result: "success",
    sourceSystem: "merge_portal",
    topicKey: contribution.topicKey,
    metadata: { kind: input.kind, targetContributionId: contribution.id }
  });
  return feedback;
}

export function createTopicUsageLink(input: {
  contributionId: string;
  targetArtifactId: string;
  usageType: UsageLink["usageType"];
  createdByContributorKey: string;
}): Push {
  const index = pushes.findIndex((push) => push.id === input.contributionId);
  if (index < 0) throw new PortalApiError("Contribution not found.", "not_found" as PortalErrorCode);
  const existing = pushes[index];
  const sourceRevisionId = existing.revisions.at(-1)?.id ?? `${existing.id}-initial`;
  const usageLink = createUsageLink({
    sourceContributionId: existing.id,
    sourceRevisionId,
    targetArtifactId: input.targetArtifactId,
    usageType: input.usageType,
    createdByContributorKey: input.createdByContributorKey
  });
  const updated = { ...existing, usageLinks: [...existing.usageLinks, usageLink], updatedAt: usageLink.createdAt };
  pushes[index] = updated;
  createContributionFeedback({
    contributionId: existing.id,
    authorContributorKey: input.createdByContributorKey,
    authorDisplayName: input.createdByContributorKey,
    kind: input.usageType === "parent_topic_push" ? "merged_up_notice" : "merged_into_draft",
    body: input.usageType === "parent_topic_push" ? "Merged upward to parent Topic." : "Merged into Topic report draft.",
    targetRevisionId: sourceRevisionId
  });
  return updated;
}
```

If `PortalErrorCode` does not allow `not_found` or `forbidden`, extend its union in `portal-events.ts` with those stable codes.

- [ ] **Step 5: Run API tests, diagnostics, and typecheck**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/api.test.ts
npm --prefix Merge-Portal run typecheck
npm --prefix Merge-Portal run harness:diagnostics
```

Expected: PASS for API tests, PASS typecheck, PASS diagnostics.

- [ ] **Step 6: Commit**

```bash
git add Merge-Portal/src/api.ts Merge-Portal/src/api.test.ts Merge-Portal/src/types.ts Merge-Portal/src/portal-events.ts
git commit -m "feat: model Portal pushes as Topic proposals"
```

---

### Task 3: Topic Desk Mode And Current Contributor Resolution

**Files:**
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/i18n.ts`
- Modify: `Merge-Portal/src/styles.css`

- [ ] **Step 1: Write failing UI tests for My Work and Topic Review modes**

Append tests to `Merge-Portal/src/App.test.tsx`:

```ts
it("shows My Work and Topic Review modes in the Topic Desk", () => {
  renderPortal("/shopeepay?mock=email");

  expect(screen.getByRole("tab", { name: /My Work/ })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /Topic Review/ })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /Topic Review/ })).toHaveAttribute("aria-selected", "true");
});

it("defaults a Topic PIC to Topic Review and shows the active contributor identity", () => {
  renderPortal("/shopeepay?mock=Jenson@shopee.com");

  expect(screen.getByRole("tab", { name: /Topic Review/ })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByText("Jenson")).toBeInTheDocument();
  expect(screen.getByText("PIC")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run UI tests and verify they fail**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "My Work|Topic PIC"
```

Expected: FAIL because the mode tabs and contributor identity do not exist.

- [ ] **Step 3: Import Topic workflow helpers and add desk mode state**

Modify imports in `Merge-Portal/src/App.tsx`:

```ts
import { resolveTopicActor, type TopicDeskMode } from "./topic-workflow";
```

Add state and derived actor near existing desk state:

```ts
const [deskMode, setDeskMode] = useState<TopicDeskMode>("topicReview");
const topicActor = useMemo(
  () => resolveTopicActor(selectedTopicGroup, authUser, isCurrentProductLineSuperAdmin),
  [authUser, isCurrentProductLineSuperAdmin, selectedTopicGroup]
);

useEffect(() => {
  setDeskMode(topicActor.defaultDeskMode);
}, [selectedTopicKey, topicActor.defaultDeskMode]);

const myWorkPushes = useMemo(
  () => inboxPushes.filter((push) => push.sourceContributorKey === topicActor.contributorKey),
  [inboxPushes, topicActor.contributorKey]
);
const reviewPushes = inboxPushes;
const modePushes = deskMode === "myWork" ? myWorkPushes : reviewPushes;
const modeReportPushes = modePushes.filter((push) => push.lane === "report");
const modeSignalPushes = modePushes.filter((push) => push.lane === "signal");
const tabPushes = inboxTab === "reports" ? modeReportPushes : modeSignalPushes;
```

Remove or rename the old `tabPushes` calculation so only this one remains.

- [ ] **Step 4: Add mode tabs and identity UI**

In the Topic Desk branch of `App.tsx`, inside `.topic-workbench-context`, insert before the topic scope control:

```tsx
<div className="desk-mode-tabs" role="tablist" aria-label={t("desk.mode.aria")}>
  <button
    aria-selected={deskMode === "myWork"}
    className={deskMode === "myWork" ? "active" : ""}
    onClick={() => setDeskMode("myWork")}
    role="tab"
    type="button"
  >
    {t("desk.mode.myWork")}
  </button>
  <button
    aria-selected={deskMode === "topicReview"}
    className={deskMode === "topicReview" ? "active" : ""}
    onClick={() => setDeskMode("topicReview")}
    role="tab"
    type="button"
  >
    {t("desk.mode.topicReview")}
  </button>
</div>
<div className="topic-actor-chip" aria-label={t("desk.actor.aria")}>
  <strong>{topicActor.displayName}</strong>
  <span>{topicActor.role === "pic" ? "PIC" : topicActor.role === "super_admin" ? "Super Admin" : t("admin.role.member")}</span>
</div>
```

Update source rail counts to use `modeReportPushes` and `modeSignalPushes`:

```tsx
<span className="tab-count">{modeReportPushes.length}</span>
<span className="tab-count">{modeSignalPushes.length}</span>
```

Update empty copy:

```tsx
{deskMode === "myWork" && tabPushes.length === 0 ? t("desk.myWork.empty") : inboxTab === "reports" ? t("inbox.empty.reports") : t("inbox.empty.signals")}
```

- [ ] **Step 5: Add translations**

Add to each language pack in `Merge-Portal/src/i18n.ts`:

```ts
"desk.mode.aria": "Topic workspace mode",
"desk.mode.myWork": "My Work",
"desk.mode.topicReview": "Topic Review",
"desk.actor.aria": "Current Topic contributor",
"desk.myWork.empty": "No personal proposals in this Topic yet",
"push.status.proposal": "Proposal",
```

Chinese:

```ts
"desk.mode.aria": "Topic 工作模式",
"desk.mode.myWork": "我的工作",
"desk.mode.topicReview": "Topic Review",
"desk.actor.aria": "当前 Topic contributor",
"desk.myWork.empty": "这个 Topic 暂无我的 proposal",
"push.status.proposal": "Proposal",
```

Bahasa Indonesia:

```ts
"desk.mode.aria": "Mode kerja Topic",
"desk.mode.myWork": "My Work",
"desk.mode.topicReview": "Topic Review",
"desk.actor.aria": "Contributor Topic saat ini",
"desk.myWork.empty": "Belum ada proposal pribadi di Topic ini",
"push.status.proposal": "Proposal",
```

- [ ] **Step 6: Add compact styles**

Add to `Merge-Portal/src/styles.css` near `.topic-workbench-context` styles:

```css
.desk-mode-tabs {
  align-items: center;
  background: #eef2f7;
  border: 1px solid #d8e0ec;
  border-radius: 10px;
  display: inline-flex;
  gap: 4px;
  padding: 4px;
}

.desk-mode-tabs button {
  background: transparent;
  border: 0;
  border-radius: 8px;
  color: #475467;
  cursor: pointer;
  font-size: 13px;
  font-weight: 800;
  min-height: 30px;
  padding: 0 12px;
}

.desk-mode-tabs button.active {
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(16, 24, 40, 0.12);
  color: #1d2939;
}

.topic-actor-chip {
  align-items: center;
  background: #f8fafc;
  border: 1px solid #d8e0ec;
  border-radius: 999px;
  color: #344054;
  display: inline-flex;
  gap: 8px;
  min-height: 34px;
  padding: 0 12px;
}

.topic-actor-chip span {
  color: #667085;
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
}

.push-status-chip.proposal {
  background: #eef4ff;
  color: #175cd3;
}
```

- [ ] **Step 7: Run UI tests and typecheck**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "My Work|Topic PIC|opens on ShopeePay"
npm --prefix Merge-Portal run typecheck
```

Expected: PASS selected UI tests and PASS typecheck.

- [ ] **Step 8: Commit**

```bash
git add Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/styles.css
git commit -m "feat: add Topic Desk work modes"
```

---

### Task 4: Peer Feedback Quick Actions And Usage-Link Merge Behavior

**Files:**
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/i18n.ts`
- Modify: `Merge-Portal/src/styles.css`

- [ ] **Step 1: Write failing tests for peer feedback and merge usage links**

Add tests to `Merge-Portal/src/App.test.tsx`:

```ts
it("lets a same-Topic contributor add quick feedback to a proposal", async () => {
  const { user } = renderPortal("/shopeepay?mock=Jenson@shopee.com");

  const routeKey = "merge-t-payment-processing-payment-processing-jenson";
  // Create a proposal through the API module used by the app fixture arrays.
  const { createMergeRequest } = await import("./api");
  createMergeRequest({
    idempotency_key: "ui-feedback-proposal",
    push_route_key: routeKey,
    source_type: "idea",
    target_local_signal_id: "local-ui-feedback",
    title: "Processor retry idea",
    summary: "Retry should keep processor context."
  });

  await user.click(screen.getByRole("button", { name: "Signals" }));
  await user.click(screen.getByRole("button", { name: /Processor retry idea/ }));
  await user.click(screen.getByRole("button", { name: "Interesting" }));

  expect(screen.getByText("Interesting")).toBeInTheDocument();
  expect(screen.getByText(/worth attention/)).toBeInTheDocument();
});

it("PIC merge creates usage feedback and keeps the source proposal visible", async () => {
  const { user } = renderPortal("/shopeepay?mock=Jenson@shopee.com");
  const { createMergeRequest } = await import("./api");
  createMergeRequest({
    idempotency_key: "ui-usage-link-proposal",
    push_route_key: "merge-t-payment-processing-payment-processing-jenson",
    source_type: "weekly_report",
    target_local_signal_id: "local-ui-report",
    title: "Weekly report proposal",
    body: "Weekly report body."
  });

  await user.click(screen.getByRole("button", { name: /Weekly report proposal/ }));
  await user.click(screen.getByRole("button", { name: "Merge into draft" }));

  expect(screen.getByText("Proposal")).toBeInTheDocument();
  expect(screen.getByText(/Merged into Topic report draft/)).toBeInTheDocument();
  expect(screen.getByText(/Used in topic_report_draft/)).toBeInTheDocument();
});
```

If the direct dynamic import does not re-render because state copied `pushes` during initial render, move the `createMergeRequest` calls before `renderPortal()` in the test.

- [ ] **Step 2: Run UI tests and verify they fail**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "quick feedback|usage feedback"
```

Expected: FAIL because quick feedback buttons and usage-link merge are missing.

- [ ] **Step 3: Add feedback kind state and handlers**

Modify feedback-related state in `App.tsx`:

```ts
const [newComment, setNewComment] = useState("");
const [commentVisibility, setCommentVisibility] = useState<"topic_visible">("topic_visible");
```

Replace `handleSendComment` with a typed helper:

```ts
function handleSendFeedback(kind: Feedback["kind"], body?: string) {
  if (!selectedPush) return;
  const text = (body ?? newComment).trim();
  if (!text) return;
  const feedback: Feedback = {
    id: `fb-local-${kind}-${Date.now()}`,
    targetPushId: selectedPush.id,
    targetTopicKey: selectedPush.topicKey,
    targetRevisionId: selectedPush.revisions.at(-1)?.id,
    authorMemberKey: topicActor.contributorKey,
    authorDisplayName: topicActor.displayName,
    body: text,
    kind,
    visibility: "topic_visible",
    propagatesToUpstream: selectedPush.sourceKind === "subtopic",
    createdAt: formatPortalTimestamp(),
    pullStatus: "pending",
    resolvedStatus: "open"
  };
  setPortalFeedbacks((current) => [feedback, ...current]);
  setNewComment("");
}
```

- [ ] **Step 4: Replace merge-up mutation with usage-link behavior**

Add import:

```ts
import { createUsageLink } from "./topic-workflow";
```

Replace `handleMergeUp` with:

```ts
function handleMergeIntoDraft(push: Push) {
  const sourceRevisionId = push.revisions.at(-1)?.id ?? `${push.id}-initial`;
  const usageLink = createUsageLink({
    sourceContributionId: push.id,
    sourceRevisionId,
    targetArtifactId: `topic-draft-${selectedTopicKey}`,
    usageType: "topic_report_draft",
    createdByContributorKey: topicActor.contributorKey
  });
  setPortalPushes((current) =>
    current.map((item) =>
      item.id === push.id ? { ...item, usageLinks: [...item.usageLinks, usageLink], updatedAt: usageLink.createdAt } : item
    )
  );
  setPortalFeedbacks((current) => [
    {
      id: `fb-usage-${push.id}-${Date.now()}`,
      targetPushId: push.id,
      targetTopicKey: push.topicKey,
      targetRevisionId: sourceRevisionId,
      authorMemberKey: topicActor.contributorKey,
      authorDisplayName: topicActor.displayName,
      body: t("feedback.kind.merged_into_draft.body"),
      kind: "merged_into_draft",
      visibility: "topic_visible",
      propagatesToUpstream: push.sourceKind === "subtopic",
      createdAt: formatPortalTimestamp(),
      pullStatus: "pending",
      resolvedStatus: "open"
    },
    ...current
  ]);
}
```

Keep a separate `handleMergeUp` for parent Topic behavior if needed, but it must add a `parent_topic_push` usage link and `merged_up_notice` feedback instead of changing `push.status`.

- [ ] **Step 5: Update PushCard props and UI**

Add props:

```ts
onSendFeedback: (kind: Feedback["kind"], body?: string) => void;
onMergeIntoDraft: (push: Push) => void;
canMerge: boolean;
canRevise: boolean;
```

Inside `PushCard`, add quick actions above the comment composer:

```tsx
<div className="quick-feedback-row" aria-label={t("feedback.quick.aria")}>
  <button type="button" onClick={() => onSendFeedback("ack", t("feedback.quick.ack.body"))}>
    {t("feedback.kind.ack")}
  </button>
  <button type="button" onClick={() => onSendFeedback("interesting", t("feedback.quick.interesting.body"))}>
    {t("feedback.kind.interesting")}
  </button>
  <button type="button" onClick={() => onSendFeedback("need_more_offline_discussion", t("feedback.quick.offline.body"))}>
    {t("feedback.kind.need_more_offline_discussion")}
  </button>
  <button type="button" onClick={() => onSendFeedback("request_change", t("feedback.quick.requestChange.body"))}>
    {t("feedback.kind.request_change")}
  </button>
</div>
```

Show usage links:

```tsx
{push.usageLinks.length > 0 && (
  <div className="usage-link-list" aria-label={t("usage.links")}>
    {push.usageLinks.map((link) => (
      <span key={link.id} className="usage-link-chip">
        {t("usage.link", { type: link.usageType })}
      </span>
    ))}
  </div>
)}
```

Replace old merge-up button condition:

```tsx
{canMerge && (
  <div className="merge-up-bar">
    <button className="merge-up-button" onClick={() => onMergeIntoDraft(push)} type="button">
      <GitMerge size={14} />
      {t("feedback.mergeIntoDraft.button")}
    </button>
  </div>
)}
```

- [ ] **Step 6: Add translations and styles**

Add translations in all three packs:

```ts
"feedback.quick.aria": "Quick feedback",
"feedback.kind.ack": "Ack",
"feedback.kind.interesting": "Interesting",
"feedback.kind.need_more_offline_discussion": "Need offline discussion",
"feedback.kind.request_change": "Request change",
"feedback.kind.merged_into_draft": "Merged into draft",
"feedback.kind.merged_into_draft.body": "Merged into Topic report draft.",
"feedback.quick.ack.body": "Acknowledged. This is useful for the Topic.",
"feedback.quick.interesting.body": "Interesting and worth attention.",
"feedback.quick.offline.body": "This needs more offline discussion.",
"feedback.quick.requestChange.body": "Please revise or add more evidence.",
"feedback.mergeIntoDraft.button": "Merge into draft",
"usage.links": "Usage links",
"usage.link": "Used in {type}",
```

Add styles:

```css
.quick-feedback-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0;
}

.quick-feedback-row button,
.usage-link-chip {
  background: #eef4ff;
  border: 1px solid #b2ccff;
  border-radius: 999px;
  color: #175cd3;
  font-size: 12px;
  font-weight: 800;
  min-height: 30px;
  padding: 0 10px;
}

.usage-link-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
```

- [ ] **Step 7: Run tests and typecheck**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "quick feedback|usage feedback"
npm --prefix Merge-Portal run typecheck
```

Expected: PASS selected tests and PASS typecheck.

- [ ] **Step 8: Commit**

```bash
git add Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/styles.css
git commit -m "feat: add Topic peer feedback and usage links"
```

---

### Task 5: Source-Owner Revision UI For Reports And Signals

**Files:**
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/i18n.ts`
- Modify: `Merge-Portal/src/styles.css`

- [ ] **Step 1: Write failing tests for owner-only revision controls**

Add tests to `Merge-Portal/src/App.test.tsx`:

```ts
it("shows report agent revision controls only to the source owner", async () => {
  const { createMergeRequest } = await import("./api");
  createMergeRequest({
    idempotency_key: "ui-report-revision",
    push_route_key: "merge-t-payment-processing-payment-processing-jenson",
    source_type: "weekly_report",
    target_local_signal_id: "local-report-revision",
    title: "Report revision source",
    body: "Original report"
  });

  const { user } = renderPortal("/shopeepay?mock=Jenson@shopee.com");
  await user.click(screen.getByRole("button", { name: /Report revision source/ }));

  expect(screen.getByRole("button", { name: "Talk to agent to revise" })).toBeInTheDocument();
  expect(screen.getByText("Revision history")).toBeInTheDocument();
});

it("saves a direct text signal revision for the source owner", async () => {
  const { createMergeRequest } = await import("./api");
  createMergeRequest({
    idempotency_key: "ui-signal-revision",
    push_route_key: "merge-t-payment-processing-payment-processing-jenson",
    source_type: "idea",
    target_local_signal_id: "local-signal-revision",
    title: "Signal revision source",
    summary: "Original signal"
  });

  const { user } = renderPortal("/shopeepay?mock=Jenson@shopee.com");
  await user.click(screen.getByRole("button", { name: "Signals" }));
  await user.click(screen.getByRole("button", { name: /Signal revision source/ }));
  await user.click(screen.getByRole("button", { name: "Edit text signal" }));
  await user.clear(screen.getByLabelText("Signal revision text"));
  await user.type(screen.getByLabelText("Signal revision text"), "Revised signal");
  await user.click(screen.getByRole("button", { name: "Save revision" }));

  expect(screen.getByText("Revised signal")).toBeInTheDocument();
  expect(screen.getByText(/direct_edit/)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run tests and verify they fail**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "revision controls|direct text signal"
```

Expected: FAIL because revision controls are missing.

- [ ] **Step 3: Add revision UI state and save handler**

In `App.tsx`, add state:

```ts
const [revisionText, setRevisionText] = useState("");
const [revisionMode, setRevisionMode] = useState<"closed" | "agent_report" | "direct_signal">("closed");
```

Reset when selected push changes:

```ts
useEffect(() => {
  setRevisionMode("closed");
  setRevisionText(selectedPush?.currentArtifact.markdown ?? selectedPush?.body ?? "");
}, [selectedPush?.id]);
```

Add handler:

```ts
function handleSaveRevision(changeMode: "agent_rewrite" | "direct_edit") {
  if (!selectedPush || selectedPush.sourceContributorKey !== topicActor.contributorKey) return;
  const now = formatPortalTimestamp();
  const artifact = {
    markdown: revisionText,
    html: `<article>${revisionText.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br />")}</article>`,
    structuredSource: selectedPush.currentArtifact.structuredSource
  };
  const revision = {
    id: `rev-${selectedPush.id}-${Date.now()}`,
    contributionId: selectedPush.id,
    sourceSystem: "merge_portal" as const,
    editorContributorKey: topicActor.contributorKey,
    changeMode,
    artifact,
    createdAt: now,
    summary: changeMode === "agent_rewrite" ? t("revision.summary.agent") : t("revision.summary.direct")
  };
  setPortalPushes((current) =>
    current.map((push) =>
      push.id === selectedPush.id
        ? {
            ...push,
            currentArtifact: artifact,
            revisions: [...push.revisions, revision],
            body: artifact.markdown,
            detailHtml: artifact.html,
            detailMarkdown: artifact.markdown,
            updatedAt: now
          }
        : push
    )
  );
  setRevisionMode("closed");
}
```

- [ ] **Step 4: Add owner revision controls to PushCard**

Pass `canRevise` and revision props into `PushCard`:

```tsx
canRevise={push.sourceContributorKey === topicActor.contributorKey}
revisionMode={selectedPushId === push.id ? revisionMode : "closed"}
revisionText={revisionText}
onRevisionModeChange={setRevisionMode}
onRevisionTextChange={setRevisionText}
onSaveRevision={handleSaveRevision}
```

Inside `PushCard`, render controls after the rich preview:

```tsx
{canRevise && (
  <div className="revision-controls">
    {push.lane === "report" ? (
      <button type="button" onClick={() => onRevisionModeChange("agent_report")}>
        {t("revision.agent.button")}
      </button>
    ) : (
      <button type="button" onClick={() => onRevisionModeChange("direct_signal")}>
        {t("revision.signal.edit")}
      </button>
    )}
  </div>
)}

{revisionMode !== "closed" && (
  <div className="revision-editor">
    <label>
      <span>{revisionMode === "agent_report" ? t("revision.agent.instruction") : t("revision.signal.label")}</span>
      <textarea
        aria-label={revisionMode === "agent_report" ? t("revision.agent.instruction") : t("revision.signal.label")}
        onChange={(event) => onRevisionTextChange(event.target.value)}
        value={revisionText}
      />
    </label>
    <button
      className="compile-generate-button"
      onClick={() => onSaveRevision(revisionMode === "agent_report" ? "agent_rewrite" : "direct_edit")}
      type="button"
    >
      {t("revision.save")}
    </button>
  </div>
)}

{push.revisions.length > 0 && (
  <div className="revision-history" aria-label={t("revision.history")}>
    <strong>{t("revision.history")}</strong>
    {push.revisions.map((revision) => (
      <div className="revision-row" key={revision.id}>
        <span>{revision.changeMode}</span>
        <span>{revision.summary}</span>
        <time>{revision.createdAt}</time>
      </div>
    ))}
  </div>
)}
```

- [ ] **Step 5: Add translations and styles**

Add translations in all languages:

```ts
"revision.agent.button": "Talk to agent to revise",
"revision.agent.instruction": "Report revision instruction",
"revision.signal.edit": "Edit text signal",
"revision.signal.label": "Signal revision text",
"revision.save": "Save revision",
"revision.history": "Revision history",
"revision.summary.agent": "Agent-assisted report revision",
"revision.summary.direct": "Direct text signal edit",
```

Add styles:

```css
.revision-controls {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.revision-controls button,
.revision-editor button {
  align-items: center;
  background: #101828;
  border: 1px solid #101828;
  border-radius: 8px;
  color: #ffffff;
  cursor: pointer;
  display: inline-flex;
  font-size: 13px;
  font-weight: 800;
  min-height: 36px;
  padding: 0 12px;
}

.revision-editor {
  background: #f8fafc;
  border: 1px solid #d8e0ec;
  border-radius: 10px;
  display: grid;
  gap: 10px;
  margin-top: 12px;
  padding: 12px;
}

.revision-editor label {
  display: grid;
  gap: 6px;
}

.revision-editor textarea {
  border: 1px solid #cfd8e6;
  border-radius: 8px;
  min-height: 110px;
  padding: 10px;
}

.revision-history {
  border-top: 1px solid #eaecf0;
  display: grid;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
}

.revision-row {
  align-items: center;
  color: #475467;
  display: grid;
  font-size: 12px;
  gap: 8px;
  grid-template-columns: 140px 1fr auto;
}
```

- [ ] **Step 6: Run tests and typecheck**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "revision controls|direct text signal"
npm --prefix Merge-Portal run typecheck
```

Expected: PASS selected tests and PASS typecheck.

- [ ] **Step 7: Commit**

```bash
git add Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/styles.css
git commit -m "feat: add Topic contribution revisions"
```

---

### Task 6: Harness, Localization, And Full Verification

**Files:**
- Modify: `Merge-Portal/scripts/prototype-smoke.mjs`
- Modify if missing keys are found: `Merge-Portal/src/i18n.ts`
- Modify if stale status styles remain: `Merge-Portal/src/styles.css`
- Test only: no new source file required

- [ ] **Step 1: Update smoke harness invariants**

In `Merge-Portal/scripts/prototype-smoke.mjs`, update `requiredUiTranslations` to include the new user-facing concepts:

```js
"My Work",
"Topic Review",
"Proposal",
"Ack",
"Interesting",
"Need offline discussion",
"Request change",
"Merged into draft",
"Talk to agent to revise",
"Revision history",
"Usage links"
```

Update `requiredAppTerms`:

```js
"deskMode",
"topicActor",
"myWorkPushes",
"reviewPushes",
"usageLinks",
"revisionMode",
"handleSaveRevision",
"handleSendFeedback",
"handleMergeIntoDraft"
```

Update `requiredI18nTerms`:

```js
'"desk.mode.myWork"',
'"desk.mode.topicReview"',
'"push.status.proposal"',
'"feedback.kind.ack"',
'"feedback.kind.interesting"',
'"feedback.kind.need_more_offline_discussion"',
'"feedback.kind.request_change"',
'"feedback.kind.merged_into_draft"',
'"revision.agent.button"',
'"revision.history"',
'"usage.link"'
```

Remove old required terms that demand `push.status.open` or `push.status.merged_up` if those keys are no longer used by the Topic page.

- [ ] **Step 2: Run smoke harness and verify failures identify only stale invariants**

Run:

```bash
npm --prefix Merge-Portal run test
```

Expected before fixes: FAIL only if a translation, App wiring term, or smoke invariant is stale.

- [ ] **Step 3: Fix stale i18n/style references**

Search:

```bash
rg -n "push.status.open|push.status.merged_up|push.status.archived|\\.push-status-chip\\.open|\\.push-status-chip\\.merged_up|\\.push-status-chip\\.archived" Merge-Portal/src Merge-Portal/scripts
```

If no source code uses old contribution statuses, remove the stale i18n keys and old status-chip CSS. Keep report sharing statuses such as `reports.status.published`, `reports.status.superseded`, and `reports.status.archived`.

- [ ] **Step 4: Run complete Merge Portal verification**

Run:

```bash
npm run test:merge-portal
npm --prefix Merge-Portal run test
npm --prefix Merge-Portal run harness:diagnostics
npm --prefix Merge-Portal run typecheck
```

Expected:

- `npm run test:merge-portal`: PASS
- `npm --prefix Merge-Portal run test`: PASS and writes `.tmp/merge-portal-smoke-report.json`
- `npm --prefix Merge-Portal run harness:diagnostics`: PASS
- `npm --prefix Merge-Portal run typecheck`: PASS

- [ ] **Step 5: Commit final verification updates**

```bash
git add Merge-Portal/scripts/prototype-smoke.mjs Merge-Portal/src/i18n.ts Merge-Portal/src/styles.css
git commit -m "test: update Topic workflow smoke coverage"
```

---

## Manual Browser Verification

After Task 6 passes, start the app:

```bash
npm --prefix Merge-Portal run dev -- --host 127.0.0.1 --port 5181
```

Open:

```text
http://127.0.0.1:5181/shopeepay?mock=Jenson@shopee.com
```

Check:

- Topic Desk shows `My Work` and `Topic Review`.
- Jenson defaults to `Topic Review`.
- Current actor chip shows `Jenson` and `PIC`.
- Proposal cards show `Proposal`, not `Open` or `Merged up`.
- Quick feedback buttons are visible in a selected proposal detail.
- `Merge into draft` creates a visible usage-link chip and a feedback item.
- Report owner sees `Talk to agent to revise`.
- Text signal owner sees `Edit text signal`.
- Feedback remains attached to the selected contribution detail; no Activity/Dynamic entry appears.

Stop the dev server before ending the implementation session.

---

## Self-Review

Spec coverage:

- `My Work` / `Topic Review`: Task 3.
- Member and PIC default entry behavior: Task 3.
- Proposal instead of Portal draft: Task 2.
- No heavy source states: Tasks 1, 2, 4, and 6 remove old status assumptions.
- Signal kind extensibility: Task 1.
- Report agent-assisted revision: Task 5.
- Text signal direct edit: Task 5.
- Image/HTML signal no direct source editing: Task 5 tests direct edit only for text path; manual browser verification checks no generic image/HTML edit affordance.
- Peer feedback default topic-visible and pullable: Tasks 1, 2, and 4.
- Ack/interesting/offline/request-change feedback: Tasks 1 and 4.
- Merge as usage link, not source mutation: Tasks 1, 2, 4, and 6.
- API boundaries: Task 2.
- Testing boundary: all tasks include tests, Task 6 runs complete verification.

Placeholder scan:

- No placeholder markers remain.
- Each code-changing task includes exact files, code snippets, commands, and expected results.

Type consistency:

- `TopicContribution`, `Push`, `Feedback`, `UsageLink`, and revision field names match across tasks.
- `deskMode` values are consistently `myWork` and `topicReview`.
- Feedback kind values are consistently `ack`, `interesting`, `need_more_offline_discussion`, `request_change`, `merged_into_draft`, and `merged_up_notice`.
