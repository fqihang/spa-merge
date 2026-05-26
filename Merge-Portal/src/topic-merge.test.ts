import { describe, expect, it } from "vitest";
import { buildTopicMergeContext } from "./topic-merge";
import { createDefaultTopicReportTemplateFamily } from "./topic-model";
import type { Push, TopicContributor } from "./types";

const contributors: TopicContributor[] = [
  {
    id: "mem-data",
    key: "data",
    name: "Data",
    role: "member",
    templateRoleKey: "data",
    active: true
  },
  {
    id: "mem-backend",
    key: "backend",
    name: "Backend",
    role: "member",
    templateRoleKey: "backend",
    active: true
  }
];

const pushes: Push[] = [
  {
    id: "push-data",
    topicKey: "payment",
    sourceKind: "member",
    sourceContributorKey: "data",
    sourceMemberKey: "data",
    sourceDisplayName: "Data",
    routeKey: "merge-t-payment-payment-data",
    lane: "report",
    title: "Data report",
    body: "Payment success rate recovered.",
    currentArtifact: { markdown: "Payment success rate recovered." },
    revisions: [],
    usageLinks: [],
    provenanceChain: [],
    createdAt: "2026-05-26T00:00:00.000Z",
    updatedAt: "2026-05-26T00:00:00.000Z",
    status: "open"
  }
];

describe("Topic merge context", () => {
  it("assembles PIC output, merge prompt, member role templates, pushes, and warnings", () => {
    const family = createDefaultTopicReportTemplateFamily({ topicName: "Payment" });
    const context = buildTopicMergeContext({
      topicKey: "payment",
      family,
      contributors,
      pushes
    });

    expect(context.systemPrompt).toContain("skill.topic_report_merge");
    expect(context.systemPrompt).toContain("PIC Output Template");
    expect(context.systemPrompt).toContain("Member Role Templates");
    expect(context.sourceBlocks).toContain("Data report");
    expect(context.warnings).toContain("No report push found for contributor Backend.");
    expect(context.visibleMappingTable).toBe(false);
  });
});
