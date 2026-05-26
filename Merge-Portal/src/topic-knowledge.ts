import type {
  DomainKnowledgeRepoConfig,
  Feedback,
  GitSubmitTask,
  GitSubmitTaskStatus,
  GitSubmitTaskType,
  KnowledgeDistillationPromptConfig,
  KnowledgeDistillationSession,
  KnowledgeExperienceCard,
  PublishedReport,
  Push,
  TopicGroup
} from "./types";

type RepoConfigInput = {
  productLineKey: string;
  domainKey: string;
  domainName: string;
  ownerEmail: string;
  now?: string;
};

type GitTaskInput = {
  productLineKey: string;
  domainKey: string;
  topicKey?: string;
  taskType: GitSubmitTaskType;
  targetRepo: string;
  targetPaths: string[];
  sourceObjectType: GitSubmitTask["sourceObjectType"];
  sourceObjectId: string;
  sourceRevisionId?: string;
  requestedBy: string;
  now: string;
};

export type ReportArtifactPaths = {
  reportMarkdownPath: string;
  reportManifestPath: string;
  weeklyIndexPath: string;
};

export type TopicCurrentMemoryPaths = {
  memoryPath: string;
  aiMemoryPath: string;
  snapshotManifestPath: string;
};

export type DomainMemoryPaths = {
  currentMarkdownPath: string;
  aiMemoryPath: string;
  reviewLogPath: string;
  snapshotManifestPath: string;
};

const DEFAULT_GITLAB_GROUP = "git@gitlab.shopee.io:merge-portal";

export function domainKnowledgeRepoName(productLineKey: string, domainKey: string): string {
  return `topic-knowledge-${slug(productLineKey)}-${slug(domainKey)}`;
}

export function buildDomainKnowledgeRepoConfig(input: RepoConfigInput): DomainKnowledgeRepoConfig {
  const timestamp = input.now ?? "2026-05-26T00:00:00.000Z";
  const repoName = domainKnowledgeRepoName(input.productLineKey, input.domainKey);

  return {
    productLineKey: input.productLineKey,
    domainKey: input.domainKey,
    domainName: input.domainName,
    repoName,
    repoUrl: `${DEFAULT_GITLAB_GROUP}/${repoName}.git`,
    defaultBranch: "main",
    ownerEmail: input.ownerEmail,
    active: true,
    createdAt: timestamp,
    updatedAt: timestamp
  };
}

export function topicKnowledgeBasePath(topic: Pick<TopicGroup, "key" | "parentKey"> | string): string {
  const topicKey = typeof topic === "string" ? topic : topic.key;
  const segments = topicKey.split(".").filter(Boolean).map(slug);

  if (segments.length <= 1) {
    return `topics/${segments[0] ?? "unknown-topic"}`;
  }

  const [domainSegment, ...subtopicSegments] = segments;
  return `topics/${domainSegment}/subtopics/${subtopicSegments.join("/subtopics/")}`;
}

export function buildReportArtifactPaths(report: Pick<PublishedReport, "topicKey" | "periodLabel">): ReportArtifactPaths {
  const basePath = `${topicKnowledgeBasePath(report.topicKey)}/history/${slugPeriod(report.periodLabel)}`;

  return {
    reportMarkdownPath: `${basePath}/report.md`,
    reportManifestPath: `${basePath}/report-manifest.json`,
    weeklyIndexPath: `weekly-index/${slugPeriod(report.periodLabel)}.md`
  };
}

export function buildTopicCurrentMemoryPaths(topicKey: string): TopicCurrentMemoryPaths {
  const basePath = `${topicKnowledgeBasePath(topicKey)}/current`;

  return {
    memoryPath: `${basePath}/memory.md`,
    aiMemoryPath: `${basePath}/ai-memory.json`,
    snapshotManifestPath: `${basePath}/snapshot-manifest.json`
  };
}

export function buildDomainMemoryPaths(): DomainMemoryPaths {
  return {
    currentMarkdownPath: "domain-memory/current.md",
    aiMemoryPath: "domain-memory/ai-memory.json",
    reviewLogPath: "domain-memory/review-log.md",
    snapshotManifestPath: "domain-memory/snapshot-manifest.json"
  };
}

export function createGitSubmitTask(input: GitTaskInput): GitSubmitTask {
  const idBase = [
    input.taskType,
    input.productLineKey,
    input.domainKey,
    input.topicKey ?? "domain",
    input.sourceObjectId,
    input.now
  ]
    .join("-")
    .toLowerCase();

  return {
    id: `git-task-${hashId(idBase)}`,
    productLineKey: input.productLineKey,
    domainKey: input.domainKey,
    topicKey: input.topicKey,
    taskType: input.taskType,
    status: "queued",
    targetRepo: input.targetRepo,
    targetPaths: sanitizeTargetPaths(input.targetPaths),
    sourceObjectType: input.sourceObjectType,
    sourceObjectId: input.sourceObjectId,
    sourceRevisionId: input.sourceRevisionId,
    requestedBy: input.requestedBy,
    requestedAt: input.now
  };
}

export function isGitSubmitTerminal(task: Pick<GitSubmitTask, "status">): boolean {
  return task.status === "success" || task.status === "failed";
}

export function advanceGitSubmitTask(
  task: GitSubmitTask,
  status: GitSubmitTaskStatus,
  now: string,
  patch: Partial<Pick<GitSubmitTask, "commitHash" | "errorCode" | "errorMessage">> = {}
): GitSubmitTask {
  return {
    ...task,
    ...patch,
    status,
    startedAt: task.startedAt ?? (status === "running" ? now : task.startedAt),
    finishedAt: status === "success" || status === "failed" ? now : task.finishedAt
  };
}

type ReportManifestContext = {
  taskId: string;
  commitIntent: string;
};

export type PublishedReportManifest = {
  schemaVersion: 1;
  productLineKey: string;
  domainKey: string;
  topicKey: string;
  reportId: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  publishedAt: string;
  publishedBy: string;
  sourceSystem: PublishedReport["sourceSystem"];
  version: number;
  viewUrl: string;
  gitSubmitTaskId: string;
  commitIntent: string;
};

export function renderPublishedReportMarkdown(report: PublishedReport): string {
  return [
    `# ${report.title}`,
    "",
    "## Provenance",
    "",
    `- Product line: ${report.productLineKey}`,
    `- Domain: ${report.domainKey}`,
    `- Topic: ${report.topicKey}`,
    `- Period: ${report.periodLabel}`,
    `- Published at: ${report.publishedAt}`,
    `- Published by: ${report.publishedBy}`,
    `- Merge Portal report id: ${report.id}`,
    `- Version: ${report.version}`,
    "",
    "## Report",
    "",
    report.markdownSource.trim(),
    ""
  ].join("\n");
}

export function renderPublishedReportManifest(
  report: PublishedReport,
  context: ReportManifestContext
): PublishedReportManifest {
  return {
    schemaVersion: 1,
    productLineKey: report.productLineKey,
    domainKey: report.domainKey,
    topicKey: report.topicKey,
    reportId: report.id,
    periodLabel: report.periodLabel,
    periodStart: report.periodStart,
    periodEnd: report.periodEnd,
    publishedAt: report.publishedAt,
    publishedBy: report.publishedBy,
    sourceSystem: report.sourceSystem,
    version: report.version,
    viewUrl: report.viewUrl,
    gitSubmitTaskId: context.taskId,
    commitIntent: context.commitIntent
  };
}

export function renderWeeklyIndexMarkdown(periodLabel: string, reports: PublishedReport[]): string {
  const rows = reports
    .filter((report) => report.periodLabel === periodLabel && report.status === "published")
    .sort((a, b) => a.topicKey.localeCompare(b.topicKey))
    .map((report) => `| ${report.topicKey} | ${report.title} | ${report.publishedAt} | ${report.viewUrl} |`);

  return [
    `# Weekly Index ${periodLabel}`,
    "",
    "| Topic | Report | Published At | Link |",
    "| --- | --- | --- | --- |",
    ...rows,
    ""
  ].join("\n");
}

type DistillationInput = {
  productLineKey: string;
  domainKey: string;
  topicKey: string;
  startedBy: string;
  sourceReports: PublishedReport[];
  sourceSignals: Push[];
  sourceFeedback: Feedback[];
  currentMemoryMarkdown: string;
  now: string;
  promptConfig?: Pick<KnowledgeDistillationPromptConfig, "id" | "version">;
};

type PromptConfigInput = {
  productLineKey: string;
  domainKey: string;
  domainName: string;
  updatedBy: string;
  now: string;
};

type PromptConfigPatch = Partial<Pick<KnowledgeDistillationPromptConfig, "systemPrompt" | "evidencePolicy" | "outputContract" | "status">>;

export function buildDefaultKnowledgeDistillationPromptConfig(input: PromptConfigInput): KnowledgeDistillationPromptConfig {
  return {
    id: `knowledge-distillation-${slug(input.productLineKey)}-${slug(input.domainKey)}`,
    productLineKey: input.productLineKey,
    domainKey: input.domainKey,
    domainName: input.domainName,
    name: `${input.domainName} knowledge distillation`,
    version: 1,
    status: "active",
    systemPrompt: [
      "Run only after a manual PIC action starts knowledge distillation.",
      "Read current Topic reports, signals, feedback, usage links, and approved memory as evidence.",
      "Do not invent Product line, Domain, Topic, contributor, route key, metric, or Git path values.",
      "Create concise reusable product knowledge for future SPA and Merge Portal agents."
    ].join("\n"),
    evidencePolicy: [
      "Use reports, signals, feedback, usage links, and existing memory as source evidence.",
      "Separate evidence from inference and mark uncertainty clearly.",
      "Never include raw private SPA material or unapproved draft/proposal payloads in Git-bound output."
    ].join("\n"),
    outputContract: [
      "Return knowledge experience cards with title, summary, reusable lesson, evidence refs, confidence, conflicts/open questions, and suggested target path.",
      "Use Topic memory for immediately reusable Topic-specific knowledge.",
      "Use Domain memory candidate only when the lesson generalizes beyond the current Topic."
    ].join("\n"),
    updatedBy: input.updatedBy,
    updatedAt: input.now
  };
}

export function updateKnowledgeDistillationPromptConfig(
  config: KnowledgeDistillationPromptConfig,
  patch: PromptConfigPatch,
  updatedBy: string,
  now: string
): KnowledgeDistillationPromptConfig {
  return {
    ...config,
    ...patch,
    version: config.version + 1,
    updatedBy,
    updatedAt: now
  };
}

export function createKnowledgeDistillationSession(input: DistillationInput): KnowledgeDistillationSession {
  const primaryReport = input.sourceReports[0];
  const sessionId = `knowledge-session-${hashId(`${input.topicKey}-${input.startedBy}-${input.now}`)}`;
  const evidenceRefs = [
    ...input.sourceReports.slice(0, 3).map((report) => ({
      sourceType: "report" as const,
      sourceId: report.id,
      sourceRevisionId: `v${report.version}`,
      quoteOrSummary: firstMeaningfulLine(report.markdownSource) ?? report.title
    })),
    ...input.sourceSignals.slice(0, 3).map((signal) => {
      const latestRevision = signal.revisions[signal.revisions.length - 1];
      return {
        sourceType: "signal" as const,
        sourceId: signal.id,
        sourceRevisionId: latestRevision?.id,
        quoteOrSummary: signal.title
      };
    }),
    ...input.sourceFeedback.slice(0, 3).map((feedback) => ({
      sourceType: "feedback" as const,
      sourceId: feedback.id,
      sourceRevisionId: feedback.targetRevisionId,
      quoteOrSummary: feedback.body
    }))
  ];

  const title = primaryReport == null ? "Topic operating lesson" : `${primaryReport.title} knowledge card`;
  const summary =
    primaryReport == null
      ? "PIC started a knowledge distillation session from current Topic material."
      : `Distilled from ${primaryReport.periodLabel}: ${primaryReport.title}.`;
  const reusableLesson =
    input.currentMemoryMarkdown.trim().length > 0
      ? input.currentMemoryMarkdown.trim()
      : "Capture the reusable product lesson from the published report.";

  const card: KnowledgeExperienceCard = {
    id: `knowledge-card-${hashId(`${input.topicKey}-${input.now}`)}`,
    sessionId,
    title,
    scope: "topic_memory",
    summary,
    reusableLesson:
      input.currentMemoryMarkdown.trim().length > 0
        ? `Preserve existing memory and add the new weekly learning: ${input.currentMemoryMarkdown.trim()}`
        : "Capture the reusable product lesson from the published report and supporting Topic evidence.",
    evidenceRefs,
    confidence: evidenceRefs.length >= 2 ? "high" : "medium",
    conflictsOrOpenQuestions: [],
    suggestedTargetPath: buildTopicCurrentMemoryPaths(input.topicKey).memoryPath,
    status: "draft",
    editedMarkdown: [`# ${title}`, "", `Summary: ${summary}`, "", `Reusable lesson: ${reusableLesson}`, ""].join("\n"),
    updatedAt: input.now
  };

  return {
    id: sessionId,
    productLineKey: input.productLineKey,
    domainKey: input.domainKey,
    topicKey: input.topicKey,
    startedBy: input.startedBy,
    startedAt: input.now,
    sourceReportIds: input.sourceReports.map((report) => report.id),
    sourceSignalIds: input.sourceSignals.map((signal) => signal.id),
    sourceFeedbackIds: input.sourceFeedback.map((feedback) => feedback.id),
    status: "ready_for_pic",
    cards: [card],
    promptConfigId: input.promptConfig?.id ?? "topic-knowledge-distillation-v0",
    promptConfigVersion: input.promptConfig?.version ?? 1
  };
}

export function approveKnowledgeCardAsTopicMemory(
  card: KnowledgeExperienceCard,
  editedMarkdown: string,
  now = "2026-05-26T00:00:00.000Z"
): KnowledgeExperienceCard {
  return {
    ...card,
    status: "approved_topic_memory",
    editedMarkdown,
    updatedAt: now
  };
}

export function nominateKnowledgeCardToDomain(
  card: KnowledgeExperienceCard,
  now = "2026-05-26T00:00:00.000Z"
): KnowledgeExperienceCard {
  return {
    ...card,
    id: `${card.id}-domain-candidate`,
    scope: "domain_candidate",
    status: "nominated_domain_memory",
    suggestedTargetPath: "domain-memory/current.md",
    updatedAt: now
  };
}

type StaleDistillationInput = {
  topic: Pick<TopicGroup, "key" | "lifecycleStatus">;
  sessions: Pick<KnowledgeDistillationSession, "topicKey" | "startedAt">[];
  now: string;
  staleDays?: number;
};

export function shouldWarnStaleDistillation(input: StaleDistillationInput): boolean {
  if (input.topic.lifecycleStatus === "completed") {
    return false;
  }

  const thresholdMs = (input.staleDays ?? 30) * 24 * 60 * 60 * 1000;
  const nowMs = Date.parse(input.now);
  const latestSessionMs = input.sessions
    .filter((session) => session.topicKey === input.topic.key)
    .map((session) => Date.parse(session.startedAt))
    .filter((timestamp) => Number.isFinite(timestamp))
    .sort((a, b) => b - a)[0];

  if (latestSessionMs == null) {
    return true;
  }

  return nowMs - latestSessionMs > thresholdMs;
}

function slug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function firstMeaningfulLine(markdown: string): string | undefined {
  return markdown.split("\n").find((line) => line.trim().length > 0)?.trim();
}

function slugPeriod(value: string): string {
  return value.trim().replace(/[^0-9A-Za-z-]+/g, "-");
}

function sanitizeTargetPaths(paths: string[]): string[] {
  return paths.filter((path) => !isRawSignalExportPath(path));
}

function isRawSignalExportPath(path: string): boolean {
  return path.startsWith("signals/") || path.includes("/signals/");
}

function hashId(value: string): string {
  let hash = 0;
  for (const char of value) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return hash.toString(36);
}
