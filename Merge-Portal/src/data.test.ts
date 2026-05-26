import { describe, expect, it } from "vitest";
import {
  compiledReports,
  domainKnowledgeRepos,
  feedbacks,
  gitSubmitTasks,
  knowledgeDistillationSessions,
  knowledgeDistillationPromptConfigs,
  productLines,
  publishedReports,
  pushes,
  topicGroups
} from "./data";
import { createMergePortalRouteKey, isMergePortalRouteKey } from "./route-key";

describe("Merge Portal fixture data", () => {
  it("seeds the requested product lines", () => {
    expect(productLines).toEqual([
      {
        key: "shopeepay",
        name: "ShopeePay",
        superAdminEmail: "qihang.feng@shopee.com",
        defaultTopicKey: "payment-processing"
      },
      {
        key: "dp",
        name: "DP",
        superAdminEmail: "qihang.feng@shopee.com"
      }
    ]);
  });

  it("seeds ShopeePay Domains with PIC contributors and email accounts", () => {
    const domains = topicGroups.filter((group) => group.productLineKey === "shopeepay");

    expect(domains).toHaveLength(4);
    expect(domains.map((group) => group.name)).toEqual([
      "Payment Processing",
      "Acquire Services",
      "Merchant Services",
      "Promotion"
    ]);

    for (const domain of domains) {
      expect(domain.level).toBe("L1");
      expect(domain.parentKey).toBeUndefined();
      expect(domain.metrics).toEqual([]);
      expect(domain.inboxStatus).toEqual({ newReports: 0, newSignals: 0, pendingFeedback: 0 });
      const pic = domain.contributors.find((contributor) => contributor.role === "pic");
      expect(pic).toBeTruthy();
      expect(pic?.email).toMatch(/@shopee\.com$/);
      expect(isMergePortalRouteKey(createMergePortalRouteKey(domain.key, pic!.key))).toBe(true);
    }

    expect(topicGroups.find((group) => group.key === "payment-processing")?.contributors[0]).toMatchObject({
      name: "Jenson",
      email: "Jenson@shopee.com",
      role: "pic"
    });
    expect(topicGroups.find((group) => group.key === "acquire-services")?.contributors[0]).toMatchObject({
      name: "Jack",
      email: "Jack@shopee.com",
      role: "pic"
    });
    expect(topicGroups.find((group) => group.key === "merchant-services")?.contributors[0]).toMatchObject({
      name: "Jack",
      email: "Jack@shopee.com",
      role: "pic"
    });
    expect(topicGroups.find((group) => group.key === "promotion")?.contributors[0]).toMatchObject({
      name: "zhaoyu",
      email: "zhaoyu@shopee.com",
      role: "pic"
    });
  });

  it("starts DP without Domains so the user can add them from the UI", () => {
    expect(topicGroups.filter((group) => group.productLineKey === "dp")).toEqual([]);
  });

  it("starts push, feedback, and compiled-report fixtures empty", () => {
    expect(pushes).toEqual([]);
    expect(feedbacks).toEqual([]);
    expect(compiledReports).toEqual([]);
  });

  it("seeds a Git knowledge repo config for each ShopeePay Domain", () => {
    expect(domainKnowledgeRepos.map((repo) => repo.domainKey).sort()).toEqual([
      "acquire-services",
      "merchant-services",
      "payment-processing",
      "promotion"
    ]);
    expect(domainKnowledgeRepos.find((repo) => repo.domainKey === "payment-processing")).toMatchObject({
      productLineKey: "shopeepay",
      repoName: "topic-knowledge-shopeepay-payment-processing",
      defaultBranch: "main",
      ownerEmail: "Jenson@shopee.com"
    });
  });

  it("keeps DP without Domain knowledge repo fixtures until a Domain exists", () => {
    expect(domainKnowledgeRepos.some((repo) => repo.productLineKey === "dp")).toBe(false);
  });

  it("seeds one editable knowledge distillation prompt config per Domain repo", () => {
    expect(knowledgeDistillationPromptConfigs.map((config) => config.domainKey).sort()).toEqual(
      domainKnowledgeRepos.map((repo) => repo.domainKey).sort()
    );
    expect(knowledgeDistillationPromptConfigs.find((config) => config.domainKey === "payment-processing")).toMatchObject({
      id: "knowledge-distillation-shopeepay-payment-processing",
      version: 1,
      status: "active",
      updatedBy: "Jenson@shopee.com"
    });
  });

  it("starts with no raw signal Git submit tasks", () => {
    expect(
      gitSubmitTasks.every((task) => task.sourceObjectType !== "archive" || task.taskType === "git_archive_old_snapshots")
    ).toBe(true);
    expect(gitSubmitTasks.some((task) => task.targetPaths.some((path) => path.includes("signals")))).toBe(false);
  });

  it("seeds distillation sessions empty and report fixtures as published artifacts", () => {
    expect(knowledgeDistillationSessions).toEqual([]);
    expect(publishedReports.every((report) => report.status === "published")).toBe(true);
  });
});
