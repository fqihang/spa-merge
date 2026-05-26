import type {
  DomainKnowledgeRepoConfig,
  GitSubmitTask,
  GitSubmitTaskStatus,
  GitSubmitTaskType,
  PublishedReport,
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

function slug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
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
