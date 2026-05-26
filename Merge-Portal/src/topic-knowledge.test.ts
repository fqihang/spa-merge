import { describe, expect, it } from "vitest";
import {
  approveKnowledgeCardAsTopicMemory,
  buildDefaultKnowledgeDistillationPromptConfig,
  buildDomainKnowledgeRepoConfig,
  buildDomainMemoryPaths,
  buildReportArtifactPaths,
  buildTopicCurrentMemoryPaths,
  createKnowledgeDistillationSession,
  createGitSubmitTask,
  domainKnowledgeRepoName,
  isGitSubmitTerminal,
  nominateKnowledgeCardToDomain,
  renderPublishedReportManifest,
  renderPublishedReportMarkdown,
  renderWeeklyIndexMarkdown,
  shouldWarnStaleDistillation,
  topicKnowledgeBasePath,
  updateKnowledgeDistillationPromptConfig
} from "./topic-knowledge";
import type { PublishedReport, TopicGroup } from "./types";

const domain: TopicGroup = {
  id: "domain-payment-processing",
  productLineKey: "shopeepay",
  key: "payment-processing",
  name: "Payment Processing",
  level: "L1",
  theme: "Payment Processing",
  metrics: [],
  pic: "Jenson",
  memberCount: 1,
  contributors: [
    { id: "pic-jenson", key: "jenson", name: "Jenson", email: "Jenson@shopee.com", role: "pic", active: true }
  ],
  description: "Payment Processing Domain.",
  cadence: "weekly",
  lifecycleStatus: "ongoing",
  inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
};

const topic: TopicGroup = {
  ...domain,
  id: "topic-routing",
  key: "payment-processing.routing",
  name: "Routing Reliability",
  level: "L2",
  parentKey: "payment-processing",
  pic: "Mina",
  contributors: [
    { id: "pic-mina", key: "mina", name: "Mina", email: "mina@shopee.com", role: "pic", active: true }
  ]
};

const publishedReport: PublishedReport = {
  id: "report-routing-2026-w21",
  productLineKey: "shopeepay",
  domainKey: "payment-processing",
  topicKey: "payment-processing.routing",
  title: "Routing Reliability Weekly Report",
  periodLabel: "2026-W21",
  periodStart: "2026-05-18",
  periodEnd: "2026-05-24",
  outputAt: "2026-05-24T10:00:00.000Z",
  publishedAt: "2026-05-24T10:05:00.000Z",
  publishedBy: "mina@shopee.com",
  picContributorKey: "mina",
  status: "published",
  topicLifecycleStatus: "ongoing",
  htmlArtifact: "<article><h1>Routing Reliability</h1></article>",
  markdownSource: "# Routing Reliability\n\nRetry fallback stayed stable.",
  sourceSystem: "merge_portal",
  version: 1,
  viewUrl: "/shopeepay/reports/report-routing-2026-w21"
};

describe("Topic Domain knowledge helpers", () => {
  it("builds stable Domain Git repo metadata from Product line and Domain keys", () => {
    const config = buildDomainKnowledgeRepoConfig({
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      domainName: "Payment Processing",
      ownerEmail: "Jenson@shopee.com"
    });

    expect(domainKnowledgeRepoName("shopeepay", "payment-processing")).toBe(
      "topic-knowledge-shopeepay-payment-processing"
    );
    expect(config).toMatchObject({
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      repoName: "topic-knowledge-shopeepay-payment-processing",
      defaultBranch: "main",
      ownerEmail: "Jenson@shopee.com"
    });
    expect(config.repoUrl).toContain("topic-knowledge-shopeepay-payment-processing");
  });

  it("maps Topic and subtopic keys into Domain repo directories", () => {
    expect(topicKnowledgeBasePath(domain)).toBe("topics/payment-processing");
    expect(topicKnowledgeBasePath(topic)).toBe("topics/payment-processing/subtopics/routing");
    expect(buildTopicCurrentMemoryPaths(topic.key)).toEqual({
      memoryPath: "topics/payment-processing/subtopics/routing/current/memory.md",
      aiMemoryPath: "topics/payment-processing/subtopics/routing/current/ai-memory.json",
      snapshotManifestPath: "topics/payment-processing/subtopics/routing/current/snapshot-manifest.json"
    });
  });

  it("creates weekly report artifact paths without raw signal paths", () => {
    expect(buildReportArtifactPaths(publishedReport)).toEqual({
      reportMarkdownPath: "topics/payment-processing/subtopics/routing/history/2026-W21/report.md",
      reportManifestPath: "topics/payment-processing/subtopics/routing/history/2026-W21/report-manifest.json",
      weeklyIndexPath: "weekly-index/2026-W21.md"
    });
  });

  it("creates queued Git submit tasks for report publish without blocking publish success", () => {
    const task = createGitSubmitTask({
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      topicKey: "payment-processing.routing",
      taskType: "git_submit_report",
      targetRepo: "git@gitlab.shopee.io:topic-knowledge-shopeepay-payment-processing.git",
      targetPaths: Object.values(buildReportArtifactPaths(publishedReport)),
      sourceObjectType: "published_report",
      sourceObjectId: publishedReport.id,
      sourceRevisionId: "v1",
      requestedBy: "mina@shopee.com",
      now: "2026-05-24T10:05:01.000Z"
    });

    expect(task).toMatchObject({
      status: "queued",
      taskType: "git_submit_report",
      sourceObjectType: "published_report",
      sourceObjectId: publishedReport.id,
      requestedBy: "mina@shopee.com"
    });
    expect(task.targetPaths).not.toContain("signals");
    expect(isGitSubmitTerminal(task)).toBe(false);
  });

  it("drops raw signal export paths from queued Git submit tasks", () => {
    const reportPaths = Object.values(buildReportArtifactPaths(publishedReport));
    const task = createGitSubmitTask({
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      topicKey: "payment-processing.routing",
      taskType: "git_submit_report",
      targetRepo: "git@gitlab.shopee.io:topic-knowledge-shopeepay-payment-processing.git",
      targetPaths: [
        ...reportPaths,
        "topics/payment-processing/subtopics/routing/signals/raw-signals.json",
        "signals/payment-processing.routing/raw.ndjson"
      ],
      sourceObjectType: "published_report",
      sourceObjectId: publishedReport.id,
      sourceRevisionId: "v1",
      requestedBy: "mina@shopee.com",
      now: "2026-05-24T10:05:01.000Z"
    });

    expect(task.targetPaths).toEqual(reportPaths);
  });
});

describe("published report Git artifacts", () => {
  it("renders report markdown with provenance and without raw signal payloads", () => {
    const markdown = renderPublishedReportMarkdown(publishedReport);

    expect(markdown).toContain("# Routing Reliability Weekly Report");
    expect(markdown).toContain("Period: 2026-W21");
    expect(markdown).toContain("Merge Portal report id: report-routing-2026-w21");
    expect(markdown).toContain("# Routing Reliability");
    expect(markdown).not.toContain("raw signal");
  });

  it("renders a machine-readable report manifest", () => {
    const manifest = renderPublishedReportManifest(publishedReport, {
      taskId: "git-task-1",
      commitIntent: "publish(report): payment-processing.routing 2026-W21"
    });

    expect(manifest).toMatchObject({
      schemaVersion: 1,
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      topicKey: "payment-processing.routing",
      reportId: "report-routing-2026-w21",
      periodLabel: "2026-W21",
      sourceSystem: "merge_portal",
      gitSubmitTaskId: "git-task-1"
    });
  });

  it("renders a Domain weekly index row for reader navigation", () => {
    const markdown = renderWeeklyIndexMarkdown("2026-W21", [publishedReport]);

    expect(markdown).toContain("# Weekly Index 2026-W21");
    expect(markdown).toContain("| payment-processing.routing | Routing Reliability Weekly Report |");
    expect(markdown).toContain("/shopeepay/reports/report-routing-2026-w21");
  });
});

describe("manual knowledge distillation", () => {
  it("builds editable distillation prompt config for manual PIC-triggered scans", () => {
    const config = buildDefaultKnowledgeDistillationPromptConfig({
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      domainName: "Payment Processing",
      updatedBy: "Jenson@shopee.com",
      now: "2026-05-24T10:00:00.000Z"
    });

    expect(config).toMatchObject({
      id: "knowledge-distillation-shopeepay-payment-processing",
      version: 1,
      status: "active",
      productLineKey: "shopeepay",
      domainKey: "payment-processing"
    });
    expect(config.systemPrompt).toContain("manual PIC action");
    expect(config.evidencePolicy).toContain("reports, signals, feedback");
    expect(config.outputContract).toContain("knowledge experience cards");
  });

  it("saves distillation prompt config as a new auditable version", () => {
    const config = buildDefaultKnowledgeDistillationPromptConfig({
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      domainName: "Payment Processing",
      updatedBy: "Jenson@shopee.com",
      now: "2026-05-24T10:00:00.000Z"
    });

    const updated = updateKnowledgeDistillationPromptConfig(
      config,
      { systemPrompt: `${config.systemPrompt}\nPrioritize reusable settlement lessons.` },
      "Jenson@shopee.com",
      "2026-05-24T10:20:00.000Z"
    );

    expect(updated.version).toBe(2);
    expect(updated.updatedBy).toBe("Jenson@shopee.com");
    expect(updated.updatedAt).toBe("2026-05-24T10:20:00.000Z");
    expect(updated.systemPrompt).toContain("Prioritize reusable settlement lessons.");
  });

  it("creates evidence-backed cards only when a PIC starts a session", () => {
    const promptConfig = buildDefaultKnowledgeDistillationPromptConfig({
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      domainName: "Payment Processing",
      updatedBy: "Jenson@shopee.com",
      now: "2026-05-24T10:00:00.000Z"
    });
    const session = createKnowledgeDistillationSession({
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      topicKey: "payment-processing.routing",
      startedBy: "mina@shopee.com",
      sourceReports: [publishedReport],
      sourceSignals: [],
      sourceFeedback: [],
      currentMemoryMarkdown: "Retry stability is a recurring concern.",
      now: "2026-05-24T10:10:00.000Z",
      promptConfig
    });

    expect(session.status).toBe("ready_for_pic");
    expect(session.promptConfigId).toBe(promptConfig.id);
    expect(session.promptConfigVersion).toBe(1);
    expect(session.cards).toHaveLength(1);
    expect(session.cards[0]).toMatchObject({
      scope: "topic_memory",
      confidence: "medium",
      suggestedTargetPath: "topics/payment-processing/subtopics/routing/current/memory.md"
    });
    expect(session.cards[0].evidenceRefs[0]).toMatchObject({
      sourceType: "report",
      sourceId: publishedReport.id
    });
  });

  it("lets PIC approve Topic memory and nominate Domain candidates without direct Git write", () => {
    const session = createKnowledgeDistillationSession({
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      topicKey: "payment-processing.routing",
      startedBy: "mina@shopee.com",
      sourceReports: [publishedReport],
      sourceSignals: [],
      sourceFeedback: [],
      currentMemoryMarkdown: "",
      now: "2026-05-24T10:10:00.000Z"
    });

    const approved = approveKnowledgeCardAsTopicMemory(
      session.cards[0],
      "## Edited memory\n\nKeep retry context visible."
    );
    const nominated = nominateKnowledgeCardToDomain(approved);

    expect(approved.status).toBe("approved_topic_memory");
    expect(approved.editedMarkdown).toContain("Keep retry context visible");
    expect(nominated.status).toBe("nominated_domain_memory");
    expect(nominated.scope).toBe("domain_candidate");
    expect(nominated.suggestedTargetPath).toBe("domain-memory/current.md");
  });
});

describe("memory artifact paths", () => {
  it("uses stable Domain memory paths", () => {
    expect(buildDomainMemoryPaths()).toEqual({
      currentMarkdownPath: "domain-memory/current.md",
      aiMemoryPath: "domain-memory/ai-memory.json",
      reviewLogPath: "domain-memory/review-log.md",
      snapshotManifestPath: "domain-memory/snapshot-manifest.json"
    });
  });
});

describe("stale knowledge distillation warning", () => {
  it("warns when an ongoing Topic has no distillation for more than 30 days", () => {
    expect(
      shouldWarnStaleDistillation({
        topic,
        sessions: [],
        now: "2026-05-26T00:00:00.000Z",
        staleDays: 30
      })
    ).toBe(true);
  });

  it("does not warn for completed Topics or recently distilled Topics", () => {
    expect(
      shouldWarnStaleDistillation({
        topic: { ...topic, lifecycleStatus: "completed" },
        sessions: [],
        now: "2026-05-26T00:00:00.000Z",
        staleDays: 30
      })
    ).toBe(false);

    expect(
      shouldWarnStaleDistillation({
        topic,
        sessions: [
          {
            id: "session-recent",
            productLineKey: "shopeepay",
            domainKey: "payment-processing",
            topicKey: topic.key,
            startedBy: "mina@shopee.com",
            startedAt: "2026-05-10T00:00:00.000Z",
            sourceReportIds: [],
            sourceSignalIds: [],
            sourceFeedbackIds: [],
            status: "completed",
            cards: [],
            promptConfigId: "topic-knowledge-distillation-v0",
            promptConfigVersion: 1
          }
        ],
        now: "2026-05-26T00:00:00.000Z",
        staleDays: 30
      })
    ).toBe(false);
  });
});
