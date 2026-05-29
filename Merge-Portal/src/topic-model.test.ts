import { describe, expect, it } from "vitest";
import type { TopicGroup } from "./types";
import {
  createDefaultTopicReportTemplateFamily,
  createMemberRoleReportTemplate,
  contributorRouteKey,
  detachSubtopicFromParent,
  getTopicReportTemplateFamily,
  parseTopicReportTemplate,
  peopleContributors,
  resolveContributorReportTemplateBinding,
  subtopicContributors,
  syncSubtopicContributors,
  topicRouteKeyPreview,
  validateParentChange
} from "./topic-model";

const hierarchyFixture: TopicGroup[] = [
  {
    id: "domain-payment",
    productLineKey: "shopeepay",
    key: "payment-processing",
    name: "Payment Processing",
    level: "L1",
    theme: "Payment Processing",
    metrics: [],
    pic: "Jenson",
    memberCount: 1,
    contributors: [{ id: "mem-jenson", key: "jenson", name: "Jenson", role: "pic", active: true }],
    description: "",
    cadence: "weekly",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  },
  {
    id: "topic-risk",
    productLineKey: "shopeepay",
    key: "payment-processing.risk",
    name: "Risk",
    level: "L2",
    parentKey: "payment-processing",
    theme: "Risk",
    metrics: [],
    pic: "Jenson",
    memberCount: 1,
    contributors: [{ id: "mem-risk-jenson", key: "jenson", name: "Jenson", role: "pic", active: true }],
    description: "",
    mergeTargetKey: "payment-processing",
    cadence: "weekly",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  },
  {
    id: "subtopic-refunds",
    productLineKey: "shopeepay",
    key: "payment-processing.risk.refunds",
    name: "Refunds",
    level: "L3",
    parentKey: "payment-processing.risk",
    theme: "Refunds",
    metrics: [],
    pic: "Jenson",
    memberCount: 1,
    contributors: [{ id: "mem-refunds-jenson", key: "jenson", name: "Jenson", role: "pic", active: true }],
    description: "",
    mergeTargetKey: "payment-processing.risk",
    cadence: "weekly",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  },
  {
    id: "topic-settlement",
    productLineKey: "shopeepay",
    key: "payment-processing.settlement",
    name: "Settlement",
    level: "L2",
    parentKey: "payment-processing",
    theme: "Settlement",
    metrics: [],
    pic: "Jenson",
    memberCount: 1,
    contributors: [{ id: "mem-settlement-jenson", key: "jenson", name: "Jenson", role: "pic", active: true }],
    description: "",
    mergeTargetKey: "payment-processing",
    cadence: "weekly",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  }
];

describe("Topic model helpers", () => {
  it("rejects parent changes that exceed the default 3-level depth", () => {
    const settlement = hierarchyFixture.find((group) => group.key === "payment-processing.settlement");
    const refunds = hierarchyFixture.find((group) => group.key === "payment-processing.risk.refunds");

    expect(settlement).toBeTruthy();
    expect(refunds).toBeTruthy();
    expect(validateParentChange(hierarchyFixture, settlement!.id, refunds!.key)).toEqual({
      ok: false,
      reason: "max_depth"
    });
  });

  it("syncs child topics as subtopic contributors", () => {
    const synced = syncSubtopicContributors(hierarchyFixture);
    const paymentProcessing = synced.find((group) => group.key === "payment-processing");
    const risk = paymentProcessing?.contributors.find((contributor) => contributor.key === "payment-processing.risk");

    expect(risk).toMatchObject({
      role: "subtopic",
      name: "Risk",
      topicKey: "payment-processing.risk"
    });
    expect(contributorRouteKey("payment-processing", risk!)).toBe(
      "merge-t-payment-processing-payment-processing-payment-processing-risk"
    );
  });

  it("builds a live Topic route-key namespace preview from the readable Topic id", () => {
    expect(topicRouteKeyPreview("payment-processing.retry-quality")).toBe(
      "merge-t-payment-processing-retry-quality-<contributor-key>"
    );
    expect(topicRouteKeyPreview("retry quality")).toBe("merge-t-retry-quality-<contributor-key>");
    expect(topicRouteKeyPreview("")).toBe("");
  });

  it("splits people contributors from read-only subtopic contributors", () => {
    const synced = syncSubtopicContributors(hierarchyFixture);
    const parent = synced.find((group) => group.key === "payment-processing");

    expect(parent).toBeTruthy();
    expect(peopleContributors(parent!.contributors).map((contributor) => contributor.role)).toEqual(["pic"]);
    expect(subtopicContributors(parent!.contributors).map((contributor) => contributor.topicKey)).toEqual([
      "payment-processing.risk",
      "payment-processing.settlement"
    ]);
  });

  it("detaches a subtopic by clearing child parentKey and resyncing parent contributors", () => {
    const detached = detachSubtopicFromParent(hierarchyFixture, "payment-processing.risk");
    const risk = detached.find((group) => group.key === "payment-processing.risk");
    const payment = detached.find((group) => group.key === "payment-processing");

    expect(risk?.parentKey).toBeUndefined();
    expect(risk?.mergeTargetKey).toBeUndefined();
    expect(risk?.level).toBe("L1");
    expect(payment?.contributors.some((contributor) => contributor.topicKey === "payment-processing.risk")).toBe(false);
  });

  it("parses a topic report template into markdown and prompt artifacts", () => {
    const parsed = parseTopicReportTemplate({
      rawText: "Payment Processing Weekly Update\nProgress:\nRisk evidence",
      topicName: "Payment Processing",
      metrics: ["payment success rate"]
    });

    expect(parsed.markdown).toContain("# Payment Processing Weekly Update");
    expect(parsed.markdown).toContain("## Progress");
    expect(parsed.prompt).toContain("Payment Processing");
    expect(parsed.prompt).toContain("payment success rate");
  });

  it("creates a Topic template family with PIC output, merge prompt, and role templates", () => {
    const family = createDefaultTopicReportTemplateFamily({
      topicName: "Payment Processing",
      metrics: ["payment success rate"]
    });

    expect(family.picOutput.markdown).toContain("# Payment Processing Report");
    expect(family.picMergePrompt).toContain("merge member reports into the PIC output template");
    expect(family.memberRoleTemplates.map((template) => template.roleKey)).toEqual(["member", "subtopic"]);
    expect(family.aiMergeSkillId).toBe("skill.topic_report_merge");
  });

  it("resolves contributor template binding by explicit role key then contributor role", () => {
    const family = createDefaultTopicReportTemplateFamily({ topicName: "Risk" });
    const contributor = {
      id: "mem-data",
      key: "data-owner",
      name: "Data Owner",
      role: "member" as const,
      templateRoleKey: "data",
      active: true
    };
    const enrichedFamily = {
      ...family,
      memberRoleTemplates: [
        ...family.memberRoleTemplates,
        createMemberRoleReportTemplate({
          roleKey: "data",
          label: "Data",
          rawText: "Data update\nMetric anomalies\nEvidence links"
        })
      ]
    };

    const binding = resolveContributorReportTemplateBinding(enrichedFamily, contributor);

    expect(binding.source).toBe("topic_template_family");
    expect(binding.memberRoleTemplateKey).toBe("data");
    expect(binding.memberRoleTemplateMarkdown).toContain("## Metric anomalies");
    expect(binding.warnings).toEqual([]);
  });

  it("falls back to legacy reportTemplate as PIC output and warns on missing member role template", () => {
    const group: TopicGroup = {
      ...hierarchyFixture[1],
      reportTemplate: parseTopicReportTemplate({
        rawText: "Legacy Weekly\nProgress\nRisks",
        topicName: "Risk"
      }),
      contributors: [
        {
          id: "mem-risk",
          key: "risk-owner",
          name: "Risk Owner",
          role: "member",
          templateRoleKey: "risk",
          active: true
        }
      ]
    };

    const family = getTopicReportTemplateFamily(group);
    const binding = resolveContributorReportTemplateBinding(family, group.contributors[0]);

    expect(family.picOutput.markdown).toContain("# Legacy Weekly");
    expect(binding.source).toBe("missing_role_template");
    expect(binding.warnings).toContain("No member role template exists for risk.");
  });
});
