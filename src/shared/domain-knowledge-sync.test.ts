import { describe, expect, it } from "vitest";
import {
  filterDomainKnowledgeFilesForSpa,
  mapSyncedKnowledgeFileProvenance
} from "./domain-knowledge-sync";

const files = [
  "index.md",
  "domain-memory/current.md",
  "domain-memory/ai-memory.json",
  "topics/payment-processing/current/memory.md",
  "topics/payment-processing/history/2026-W21/report.md",
  "topics/payment-processing/history/2025-W40/report.md",
  "topics/payment-processing/subtopics/refund-risk/current/memory.md",
  "topics/payment-processing/subtopics/refund-risk/history/2026-W21/report.md",
  "topics/promotion/current/memory.md",
  "archive/2025/topics/payment-processing/history/2025-W01/report.md"
];

describe("Domain knowledge repo SPA sync", () => {
  it("syncs Domain memory and current ongoing Topic files with a small recent history window", () => {
    const selected = filterDomainKnowledgeFilesForSpa(files, {
      ongoingTopicKeys: ["payment-processing", "payment-processing.refund-risk"],
      recentPeriodLabels: ["2026-W21"]
    });

    expect(selected).toEqual([
      "index.md",
      "domain-memory/current.md",
      "domain-memory/ai-memory.json",
      "topics/payment-processing/current/memory.md",
      "topics/payment-processing/history/2026-W21/report.md",
      "topics/payment-processing/subtopics/refund-risk/current/memory.md",
      "topics/payment-processing/subtopics/refund-risk/history/2026-W21/report.md"
    ]);
  });

  it("excludes archive, inactive Topic directories, and old history", () => {
    const selected = filterDomainKnowledgeFilesForSpa(files, {
      ongoingTopicKeys: ["payment-processing"],
      recentPeriodLabels: ["2026-W21"]
    });

    expect(selected).not.toContain("topics/promotion/current/memory.md");
    expect(selected).not.toContain("topics/payment-processing/history/2025-W40/report.md");
    expect(selected).not.toContain("archive/2025/topics/payment-processing/history/2025-W01/report.md");
  });

  it("maps synced files into local memory provenance", () => {
    expect(
      mapSyncedKnowledgeFileProvenance({
        filePath: "topics/payment-processing/history/2026-W21/report.md",
        repoUrl: "git@gitlab.shopee.io:merge-portal/topic-knowledge-shopeepay-payment-processing.git",
        gitCommit: "abc123",
        syncedAt: "2026-05-26T00:00:00.000Z",
        productLineKey: "shopeepay",
        domainKey: "payment-processing"
      })
    ).toEqual({
      sourceScope: "domain_git_repo",
      repoUrl: "git@gitlab.shopee.io:merge-portal/topic-knowledge-shopeepay-payment-processing.git",
      gitCommit: "abc123",
      filePath: "topics/payment-processing/history/2026-W21/report.md",
      syncedAt: "2026-05-26T00:00:00.000Z",
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      topicKey: "payment-processing"
    });
  });
});
