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
      targetTopicKey: contribution.topicKey,
      targetRevisionId: undefined,
      authorContributorKey: "jenson",
      authorDisplayName: "Jenson",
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
      kind: "ack",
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
