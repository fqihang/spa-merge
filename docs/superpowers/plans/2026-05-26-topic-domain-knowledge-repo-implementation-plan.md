# Topic Domain Knowledge Repo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the V0 Domain Knowledge Repo workflow where published Topic weekly reports and PIC-approved knowledge cards are asynchronously submitted to a Domain Git repo, while SPA clients can sync the repo with simple directory filtering.

**Architecture:** Keep Merge Portal DB/UI as the workflow source of truth and treat the Domain Git repo as a published knowledge artifact store. Add pure domain helpers for repo paths, Git submit tasks, knowledge distillation cards, stale-topic warnings, and SPA file filters before wiring React UI. Git submission is modeled as an auditable queue; no foreground UI action depends on a successful Git commit.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, Testing Library, existing Merge Portal fixture arrays, localStorage-backed prototype state, and pure TypeScript helpers shared by Merge Portal and SPA.

---

## File Structure

- Modify: `Merge-Portal/src/types.ts`
  - Add Domain knowledge repo metadata, Git submit queue types, knowledge distillation session/card types, and SPA sync provenance types.
  - Extend `PublishedReport` with optional Git submit linkage.
- Create: `Merge-Portal/src/topic-knowledge.ts`
  - Pure helpers for repo naming, repo paths, published report artifacts, Git submit tasks, distillation cards, stale warnings, and SPA sync filtering.
- Create: `Merge-Portal/src/topic-knowledge.test.ts`
  - Unit tests for the helpers independent of React.
- Modify: `Merge-Portal/src/data.ts`
  - Seed Domain repo metadata for ShopeePay Domains, report fixtures for one published report, Git submit task fixtures, and empty distillation session fixtures.
- Modify: `Merge-Portal/src/data.test.ts`
  - Assert Domain repo metadata, no raw signal Git fixtures, and empty DP Domain knowledge seed behavior.
- Modify: `Merge-Portal/src/App.tsx`
  - Add report publish action, post-publish distillation prompt, Git sync status, Knowledge Audit surface, distillation card review UI, Domain candidate review UI, and failed task retry behavior.
- Modify: `Merge-Portal/src/App.test.tsx`
  - Add user-facing tests for publish queueing, distillation start/review, Domain PIC audit, stale-topic warning, and retry.
- Modify: `Merge-Portal/src/i18n.ts`
  - Add labels in `en`, `zh`, and `id` for Knowledge Audit, Git sync status, distillation prompt, card actions, and stale Topic warnings. Keep `Topic` untranslated.
- Modify: `Merge-Portal/src/styles.css`
  - Add compact report publish, audit log, knowledge card, and Domain PIC review styling without nested cards.
- Modify: `Merge-Portal/scripts/prototype-smoke.mjs`
  - Add prototype invariants for no raw signal Git export, async Git submit audit, no Memory Index API, and no automatic AI scan.
- Create: `src/shared/domain-knowledge-sync.ts`
  - SPA-side pure filtering and provenance mapping for Domain Git repo files.
- Create: `src/shared/domain-knowledge-sync.test.ts`
  - Unit tests for SPA sync filtering and provenance.
- Modify: `prd/requirements.md`
  - Add a short implementation note only if the code shape reveals a changed product requirement during implementation.
- Modify: `prd/change-log.md`
  - Add a dated implementation entry after the final verified slice.

Before each task, run `git status --short` and stage only the files listed in that task. The current worktree contains unrelated dirty files; do not stage root SPA, Wails, pet, metrics, or PRD files unless the active task explicitly touches them.

---

### Task 1: Domain Knowledge Types And Pure Helper Contract

**Files:**
- Modify: `Merge-Portal/src/types.ts`
- Create: `Merge-Portal/src/topic-knowledge.ts`
- Create: `Merge-Portal/src/topic-knowledge.test.ts`

- [ ] **Step 1: Write failing helper tests**

Create `Merge-Portal/src/topic-knowledge.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  buildDomainKnowledgeRepoConfig,
  buildReportArtifactPaths,
  buildTopicCurrentMemoryPaths,
  createGitSubmitTask,
  domainKnowledgeRepoName,
  isGitSubmitTerminal,
  topicKnowledgeBasePath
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
});
```

- [ ] **Step 2: Run the failing helper tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-knowledge.test.ts
```

Expected: fail with an import error for `./topic-knowledge` or missing exported helper names.

- [ ] **Step 3: Add knowledge repo and Git submit types**

Append these types to `Merge-Portal/src/types.ts` after `PublishedReport`:

```ts
export type DomainKnowledgeRepoConfig = {
  productLineKey: string;
  domainKey: string;
  domainName: string;
  repoName: string;
  repoUrl: string;
  defaultBranch: "main";
  ownerEmail: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type GitSubmitTaskType =
  | "git_submit_report"
  | "git_submit_topic_memory"
  | "git_submit_domain_memory"
  | "git_archive_old_snapshots";

export type GitSubmitTaskStatus = "queued" | "running" | "success" | "failed";

export type GitSubmitTask = {
  id: string;
  productLineKey: string;
  domainKey: string;
  topicKey?: string;
  taskType: GitSubmitTaskType;
  status: GitSubmitTaskStatus;
  targetRepo: string;
  targetPaths: string[];
  sourceObjectType: "published_report" | "topic_memory" | "domain_memory" | "archive";
  sourceObjectId: string;
  sourceRevisionId?: string;
  requestedBy: string;
  requestedAt: string;
  startedAt?: string;
  finishedAt?: string;
  commitHash?: string;
  errorCode?: string;
  errorMessage?: string;
};
```

Add the optional link to the existing `PublishedReport` type:

```ts
  gitSubmitTaskId?: string;
```

- [ ] **Step 4: Implement the pure helper module**

Create `Merge-Portal/src/topic-knowledge.ts`:

```ts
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
    targetPaths: input.targetPaths,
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

function hashId(value: string): string {
  let hash = 0;
  for (const char of value) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return hash.toString(36);
}
```

- [ ] **Step 5: Run the helper tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-knowledge.test.ts
```

Expected: pass.

- [ ] **Step 6: Commit the type and helper contract**

Run:

```bash
git add Merge-Portal/src/types.ts Merge-Portal/src/topic-knowledge.ts Merge-Portal/src/topic-knowledge.test.ts
git commit -m "feat: add Domain knowledge repo helpers"
```

Expected: commit succeeds and `git status --short` still shows unrelated pre-existing dirty files.

---

### Task 2: Published Report Artifacts And Fixture Data

**Files:**
- Modify: `Merge-Portal/src/types.ts`
- Modify: `Merge-Portal/src/topic-knowledge.ts`
- Modify: `Merge-Portal/src/topic-knowledge.test.ts`
- Modify: `Merge-Portal/src/data.ts`
- Modify: `Merge-Portal/src/data.test.ts`

- [ ] **Step 1: Write failing artifact rendering tests**

Append to `Merge-Portal/src/topic-knowledge.test.ts`:

```ts
import {
  renderPublishedReportManifest,
  renderPublishedReportMarkdown,
  renderWeeklyIndexMarkdown
} from "./topic-knowledge";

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
```

- [ ] **Step 2: Run artifact tests and verify failure**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-knowledge.test.ts
```

Expected: fail with missing exports for the three render helpers.

- [ ] **Step 3: Add report artifact render helpers**

Append to `Merge-Portal/src/topic-knowledge.ts`:

```ts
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
```

- [ ] **Step 4: Write failing fixture tests**

Append to `Merge-Portal/src/data.test.ts`:

```ts
import { domainKnowledgeRepos, gitSubmitTasks, knowledgeDistillationSessions, publishedReports } from "./data";

describe("Domain knowledge fixtures", () => {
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

  it("starts with no raw signal Git submit tasks", () => {
    expect(gitSubmitTasks.every((task) => task.sourceObjectType !== "archive" || task.taskType === "git_archive_old_snapshots")).toBe(true);
    expect(gitSubmitTasks.some((task) => task.targetPaths.some((path) => path.includes("signals")))).toBe(false);
  });

  it("seeds distillation sessions empty and report fixtures as published artifacts", () => {
    expect(knowledgeDistillationSessions).toEqual([]);
    expect(publishedReports.every((report) => report.status === "published")).toBe(true);
  });
});
```

- [ ] **Step 5: Run fixture tests and verify failure**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/data.test.ts
```

Expected: fail with missing exported arrays `domainKnowledgeRepos`, `gitSubmitTasks`, or `knowledgeDistillationSessions`.

- [ ] **Step 6: Add distillation session/card types**

Append to `Merge-Portal/src/types.ts`:

```ts
export type KnowledgeEvidenceRef = {
  sourceType: "report" | "signal" | "feedback" | "usage_link" | "memory";
  sourceId: string;
  sourceRevisionId?: string;
  quoteOrSummary: string;
};

export type KnowledgeExperienceCard = {
  id: string;
  sessionId: string;
  title: string;
  scope: "topic_memory" | "domain_candidate";
  summary: string;
  reusableLesson: string;
  evidenceRefs: KnowledgeEvidenceRef[];
  confidence: "low" | "medium" | "high";
  conflictsOrOpenQuestions: string[];
  suggestedTargetPath: string;
  status: "draft" | "approved_topic_memory" | "nominated_domain_memory" | "approved_domain_memory" | "rejected";
  editedMarkdown: string;
  updatedAt: string;
};

export type KnowledgeDistillationSession = {
  id: string;
  productLineKey: string;
  domainKey: string;
  topicKey: string;
  startedBy: string;
  startedAt: string;
  sourceReportIds: string[];
  sourceSignalIds: string[];
  sourceFeedbackIds: string[];
  status: "drafting" | "ready_for_pic" | "completed";
  cards: KnowledgeExperienceCard[];
  promptConfigId: string;
};
```

- [ ] **Step 7: Seed Domain repo metadata and report data**

Modify the import in `Merge-Portal/src/data.ts`:

```ts
import {
  buildDomainKnowledgeRepoConfig,
  buildReportArtifactPaths,
  createGitSubmitTask,
  renderPublishedReportMarkdown
} from "./topic-knowledge";
import type {
  CompiledReport,
  DomainKnowledgeRepoConfig,
  Feedback,
  GitSubmitTask,
  KnowledgeDistillationSession,
  ProductLine,
  PublishedReport,
  Push,
  TopicGroup
} from "./types";
```

Replace the empty `publishedReports` export with:

```ts
export const publishedReports: PublishedReport[] = [
  {
    id: "report-payment-processing-2026-w21",
    productLineKey: "shopeepay",
    domainKey: "payment-processing",
    topicKey: "payment-processing",
    title: "Payment Processing Weekly Report",
    periodLabel: "2026-W21",
    periodStart: "2026-05-18",
    periodEnd: "2026-05-24",
    outputAt: "2026-05-24T09:00:00.000Z",
    publishedAt: "2026-05-24T09:05:00.000Z",
    publishedBy: "Jenson@shopee.com",
    picContributorKey: "jenson",
    status: "published",
    topicLifecycleStatus: "ongoing",
    htmlArtifact:
      "<article><h1>Payment Processing Weekly Report</h1><p>Payment routing and settlement stability stayed within expected range.</p></article>",
    markdownSource:
      "# Payment Processing Weekly Report\n\nPayment routing and settlement stability stayed within expected range.\n\n## Key Findings\n\n- Retry recovery stayed stable during the weekly window.\n- No raw signal payload is stored in Git.",
    sourceSystem: "merge_portal",
    version: 1,
    viewUrl: "/shopeepay/reports/report-payment-processing-2026-w21"
  }
];
```

Then add after `publishedReports`:

```ts
export const domainKnowledgeRepos: DomainKnowledgeRepoConfig[] = topicGroups
  .filter((topic) => topic.productLineKey === "shopeepay" && topic.level === "L1")
  .map((topic) =>
    buildDomainKnowledgeRepoConfig({
      productLineKey: topic.productLineKey,
      domainKey: topic.key,
      domainName: topic.name,
      ownerEmail: topic.contributors.find((contributor) => contributor.role === "pic")?.email ?? "qihang.feng@shopee.com",
      now: "2026-05-24T09:05:00.000Z"
    })
  );

const firstPublishedReport = publishedReports[0];
const firstReportRepo = domainKnowledgeRepos.find((repo) => repo.domainKey === firstPublishedReport.domainKey);

export const gitSubmitTasks: GitSubmitTask[] =
  firstReportRepo == null
    ? []
    : [
        createGitSubmitTask({
          productLineKey: firstPublishedReport.productLineKey,
          domainKey: firstPublishedReport.domainKey,
          topicKey: firstPublishedReport.topicKey,
          taskType: "git_submit_report",
          targetRepo: firstReportRepo.repoUrl,
          targetPaths: Object.values(buildReportArtifactPaths(firstPublishedReport)),
          sourceObjectType: "published_report",
          sourceObjectId: firstPublishedReport.id,
          sourceRevisionId: `v${firstPublishedReport.version}`,
          requestedBy: firstPublishedReport.publishedBy,
          now: "2026-05-24T09:05:01.000Z"
        })
      ];

export const knowledgeDistillationSessions: KnowledgeDistillationSession[] = [];

void renderPublishedReportMarkdown;
```

The `void renderPublishedReportMarkdown;` line keeps the artifact helper import visible for the next task if the linter flags unused imports. Remove that line if the local TypeScript configuration does not require it.

- [ ] **Step 8: Run fixture and helper tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-knowledge.test.ts Merge-Portal/src/data.test.ts
```

Expected: pass.

- [ ] **Step 9: Commit fixtures and artifact rendering**

Run:

```bash
git add Merge-Portal/src/types.ts Merge-Portal/src/topic-knowledge.ts Merge-Portal/src/topic-knowledge.test.ts Merge-Portal/src/data.ts Merge-Portal/src/data.test.ts
git commit -m "feat: seed Domain knowledge repo fixtures"
```

Expected: commit succeeds.

---

### Task 3: Publish Weekly Report And Queue Git Submit

**Files:**
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/i18n.ts`
- Modify: `Merge-Portal/src/styles.css`

- [ ] **Step 1: Write failing publish UI tests**

Append to the `describe("Merge Portal App", () => { ... })` block in `Merge-Portal/src/App.test.tsx`:

```ts
it("lets a Topic PIC publish a weekly report and queues Git submit asynchronously", async () => {
  renderWithLocation("/shopeepay?mock=Jenson@shopee.com");

  await screen.findByRole("heading", { name: /Topic 工作台|Topic Desk/i });
  await userEvent.click(screen.getByRole("button", { name: /汇报|Reports/i }));

  expect(await screen.findByText(/Payment Processing Weekly Report/i)).toBeInTheDocument();
  expect(screen.getByText(/Git sync queued|Git 提交已入队/i)).toBeInTheDocument();
  expect(screen.getByText(/Start knowledge distillation|启动知识沉淀/i)).toBeInTheDocument();
});

it("keeps published report visible even when Git submit is only queued", async () => {
  renderWithLocation("/shopeepay/reports?mock=Jenson@shopee.com");

  expect(await screen.findByText(/Payment Processing Weekly Report/i)).toBeInTheDocument();
  expect(screen.getByText(/queued|已入队/i)).toBeInTheDocument();
  expect(screen.queryByText(/Git commit required|需要 Git commit 成功/i)).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run publish UI tests and verify failure**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "weekly report"
```

Expected: fail because the report surface does not show Git sync status or distillation prompt.

- [ ] **Step 3: Import seeded Git task state and helper functions into App**

In `Merge-Portal/src/App.tsx`, replace the data import:

```ts
import {
  compiledReports,
  domainKnowledgeRepos,
  feedbacks,
  gitSubmitTasks,
  knowledgeDistillationSessions,
  productLines,
  publishedReports,
  pushes,
  topicGroups as seedTopicGroups
} from "./data";
```

Add type imports:

```ts
import type {
  GitSubmitTask,
  KnowledgeDistillationSession,
  PublishedReport
} from "./types";
```

Add helper imports:

```ts
import { buildReportArtifactPaths, createGitSubmitTask } from "./topic-knowledge";
```

- [ ] **Step 4: Add local state for published reports and Git tasks**

Inside `function App()`, near existing `useState` calls for portal data, add:

```ts
const [portalPublishedReports, setPortalPublishedReports] = useState<PublishedReport[]>(() => publishedReports);
const [portalGitSubmitTasks, setPortalGitSubmitTasks] = useState<GitSubmitTask[]>(() => gitSubmitTasks);
const [portalDistillationSessions, setPortalDistillationSessions] = useState<KnowledgeDistillationSession[]>(
  () => knowledgeDistillationSessions
);
```

Replace references to imported `publishedReports` in derived UI data with `portalPublishedReports`. Keep the fixture import name for the initial state only.

- [ ] **Step 5: Add an enqueue helper for report Git submit**

Inside `function App()`, add this function near other event handlers:

```ts
function enqueueReportGitSubmit(report: PublishedReport): GitSubmitTask | null {
  const repo = domainKnowledgeRepos.find(
    (candidate) => candidate.productLineKey === report.productLineKey && candidate.domainKey === report.domainKey
  );

  if (repo == null) {
    return null;
  }

  const task = createGitSubmitTask({
    productLineKey: report.productLineKey,
    domainKey: report.domainKey,
    topicKey: report.topicKey,
    taskType: "git_submit_report",
    targetRepo: repo.repoUrl,
    targetPaths: Object.values(buildReportArtifactPaths(report)),
    sourceObjectType: "published_report",
    sourceObjectId: report.id,
    sourceRevisionId: `v${report.version}`,
    requestedBy: report.publishedBy,
    now: new Date().toISOString()
  });

  setPortalGitSubmitTasks((tasks) => {
    if (tasks.some((existing) => existing.id === task.id || existing.sourceObjectId === task.sourceObjectId)) {
      return tasks;
    }
    return [task, ...tasks];
  });

  return task;
}
```

- [ ] **Step 6: Render Git sync state and distillation prompt on report rows**

In the report sharing surface where each `PublishedReport` is rendered, compute:

```ts
const reportGitTask = portalGitSubmitTasks.find((task) => task.sourceObjectId === report.id);
```

Then render this block inside each report row:

```tsx
<div className="report-git-sync">
  <span className={`git-sync-pill ${reportGitTask?.status ?? "queued"}`}>
    {reportGitTask?.status === "success"
      ? t("knowledge.gitSync.success")
      : reportGitTask?.status === "failed"
        ? t("knowledge.gitSync.failed")
        : t("knowledge.gitSync.queued")}
  </span>
  <button className="link-button" type="button" onClick={() => openKnowledgeDistillation(report.topicKey)}>
    {t("knowledge.distillation.start")}
  </button>
</div>
```

Add the handler stub in `function App()`:

```ts
function openKnowledgeDistillation(topicKey: string) {
  setSelectedTopicKey(topicKey);
  setSurface("knowledgeAudit");
}
```

Task 5 replaces the stub with session creation behavior.

- [ ] **Step 7: Add i18n labels**

In `Merge-Portal/src/i18n.ts`, add these keys to each locale:

```ts
"knowledge.gitSync.queued": "Git sync queued",
"knowledge.gitSync.success": "Git sync complete",
"knowledge.gitSync.failed": "Git sync failed",
"knowledge.distillation.start": "Start knowledge distillation",
"surface.knowledgeAudit.title": "Knowledge Audit"
```

Chinese:

```ts
"knowledge.gitSync.queued": "Git 提交已入队",
"knowledge.gitSync.success": "Git 提交完成",
"knowledge.gitSync.failed": "Git 提交失败",
"knowledge.distillation.start": "启动知识沉淀",
"surface.knowledgeAudit.title": "知识沉淀 Audit"
```

Indonesian:

```ts
"knowledge.gitSync.queued": "Git sync queued",
"knowledge.gitSync.success": "Git sync complete",
"knowledge.gitSync.failed": "Git sync failed",
"knowledge.distillation.start": "Start knowledge distillation",
"surface.knowledgeAudit.title": "Knowledge Audit"
```

- [ ] **Step 8: Add minimal styles**

Append to `Merge-Portal/src/styles.css`:

```css
.report-git-sync {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.git-sync-pill {
  border: 1px solid #d7e0ee;
  border-radius: 8px;
  background: #f7f9fc;
  color: #334155;
  font-size: 12px;
  font-weight: 700;
  padding: 6px 8px;
}

.git-sync-pill.success {
  border-color: #bbf7d0;
  background: #f0fdf4;
  color: #166534;
}

.git-sync-pill.failed {
  border-color: #fecaca;
  background: #fef2f2;
  color: #b91c1c;
}

.link-button {
  border: 0;
  background: transparent;
  color: #2563eb;
  cursor: pointer;
  font: inherit;
  font-weight: 700;
  padding: 0;
}
```

- [ ] **Step 9: Run publish UI tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "weekly report"
```

Expected: pass.

- [ ] **Step 10: Commit publish UI queueing**

Run:

```bash
git add Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/styles.css
git commit -m "feat: queue Git submit after report publish"
```

Expected: commit succeeds.

---

### Task 4: Git Submit Audit Log And Retry Surface

**Files:**
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/i18n.ts`
- Modify: `Merge-Portal/src/styles.css`

- [ ] **Step 1: Write failing Audit UI tests**

Append to `Merge-Portal/src/App.test.tsx`:

```ts
it("shows Git submit tasks in the Domain Knowledge Audit page", async () => {
  renderWithLocation("/shopeepay?mock=Jenson@shopee.com");

  await userEvent.click(await screen.findByRole("button", { name: /Super Admin/i }));
  await userEvent.click(screen.getByRole("button", { name: /Knowledge Audit|知识沉淀 Audit/i }));

  expect(await screen.findByRole("heading", { name: /Knowledge Audit|知识沉淀 Audit/i })).toBeInTheDocument();
  expect(screen.getByText(/git_submit_report/)).toBeInTheDocument();
  expect(screen.getByText(/topics\/payment-processing\/history\/2026-W21\/report.md/)).toBeInTheDocument();
});

it("lets Domain PIC retry a failed Git submit task without unpublishing the report", async () => {
  renderWithLocation("/shopeepay?mock=Jenson@shopee.com&forceFailedGitTask=1");

  await userEvent.click(await screen.findByRole("button", { name: /Super Admin/i }));
  await userEvent.click(screen.getByRole("button", { name: /Knowledge Audit|知识沉淀 Audit/i }));
  await userEvent.click(await screen.findByRole("button", { name: /Retry Git submit|重试 Git 提交/i }));

  expect(screen.getByText(/Git submit re-queued|Git 提交已重新入队/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /汇报|Reports/i }));
  expect(await screen.findByText(/Payment Processing Weekly Report/i)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run Audit UI tests and verify failure**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "Git submit"
```

Expected: fail because the Knowledge Audit page and retry action do not exist.

- [ ] **Step 3: Add the `knowledgeAudit` surface**

In `Merge-Portal/src/App.tsx`, extend the local `Surface` union:

```ts
type Surface = "desk" | "reports" | "metrics" | "docs" | "topicSetup" | "superAdmin" | "knowledgeAudit" | "account";
```

Add to `surfaceTitleKeys`:

```ts
knowledgeAudit: "surface.knowledgeAudit.title",
```

Update `surfaceFromPath`:

```ts
if (surfaceSegment === "knowledge-audit") return "knowledgeAudit";
```

Update `pathForSurface`:

```ts
if (surface === "knowledgeAudit") return `/${productLineKey}/knowledge-audit`;
```

- [ ] **Step 4: Add a Knowledge Audit navigation button**

Near existing top navigation buttons, add:

```tsx
<button
  type="button"
  className={`knowledge-audit-entry ${surface === "knowledgeAudit" ? "active" : ""}`}
  onClick={() => setSurface("knowledgeAudit")}
>
  <BookOpen size={18} aria-hidden="true" />
  {t("surface.knowledgeAudit.title")}
</button>
```

Use the existing icon import style. If `BookOpen` is already imported for Docs, reuse it. If not, add it from `lucide-react`.

- [ ] **Step 5: Add failed task test seeding for URL flag**

After the `portalGitSubmitTasks` state initializes, add an effect:

```ts
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  if (params.get("forceFailedGitTask") !== "1") {
    return;
  }

  setPortalGitSubmitTasks((tasks) =>
    tasks.map((task, index) =>
      index === 0
        ? {
            ...task,
            status: "failed",
            errorCode: "git_push_failed",
            errorMessage: "Simulated Git push failure for UI verification.",
            finishedAt: "2026-05-24T09:06:00.000Z"
          }
        : task
    )
  );
}, []);
```

- [ ] **Step 6: Implement retry handler**

Inside `function App()`, add:

```ts
const [knowledgeAuditNotice, setKnowledgeAuditNotice] = useState("");

function retryGitSubmitTask(taskId: string) {
  setPortalGitSubmitTasks((tasks) =>
    tasks.map((task) =>
      task.id === taskId
        ? {
            ...task,
            status: "queued",
            errorCode: undefined,
            errorMessage: undefined,
            startedAt: undefined,
            finishedAt: undefined,
            requestedAt: new Date().toISOString()
          }
        : task
    )
  );
  setKnowledgeAuditNotice(t("knowledge.audit.retryQueued"));
}
```

- [ ] **Step 7: Render the Knowledge Audit surface**

Add a render branch near the existing `surface === "reports"` branch:

```tsx
{surface === "knowledgeAudit" ? (
  <section className="knowledge-audit-surface" aria-label={t("surface.knowledgeAudit.title")}>
    <div className="surface-section-header">
      <p className="eyebrow">Domain Knowledge</p>
      <h2>{t("surface.knowledgeAudit.title")}</h2>
      <p>{t("knowledge.audit.subtitle")}</p>
    </div>
    {knowledgeAuditNotice ? <div className="status-banner success">{knowledgeAuditNotice}</div> : null}
    <div className="audit-task-table" role="table" aria-label={t("knowledge.audit.gitTasks")}>
      <div className="audit-task-row header" role="row">
        <span>{t("knowledge.audit.taskType")}</span>
        <span>{t("knowledge.audit.status")}</span>
        <span>{t("knowledge.audit.targetPaths")}</span>
        <span>{t("knowledge.audit.action")}</span>
      </div>
      {portalGitSubmitTasks.map((task) => (
        <div className="audit-task-row" role="row" key={task.id}>
          <span>{task.taskType}</span>
          <span>{task.status}</span>
          <span className="audit-path-list">{task.targetPaths.join("\n")}</span>
          <span>
            {task.status === "failed" ? (
              <button type="button" onClick={() => retryGitSubmitTask(task.id)}>
                {t("knowledge.audit.retry")}
              </button>
            ) : (
              task.commitHash ?? "-"
            )}
          </span>
        </div>
      ))}
    </div>
  </section>
) : null}
```

If the existing render tree uses a single ternary chain, insert this branch before `surface === "reports"` and keep the final desk branch unchanged.

- [ ] **Step 8: Add i18n labels**

Add to each locale in `Merge-Portal/src/i18n.ts`:

```ts
"knowledge.audit.subtitle": "Published reports and approved knowledge are submitted to Git asynchronously. Portal visibility does not wait for Git commit success.",
"knowledge.audit.gitTasks": "Git submit tasks",
"knowledge.audit.taskType": "Task type",
"knowledge.audit.status": "Status",
"knowledge.audit.targetPaths": "Target paths",
"knowledge.audit.action": "Action",
"knowledge.audit.retry": "Retry Git submit",
"knowledge.audit.retryQueued": "Git submit re-queued"
```

Chinese:

```ts
"knowledge.audit.subtitle": "已发布汇报和已审批知识会异步提交到 Git。Portal 可见性不等待 Git commit 成功。",
"knowledge.audit.gitTasks": "Git 提交任务",
"knowledge.audit.taskType": "任务类型",
"knowledge.audit.status": "状态",
"knowledge.audit.targetPaths": "目标路径",
"knowledge.audit.action": "操作",
"knowledge.audit.retry": "重试 Git 提交",
"knowledge.audit.retryQueued": "Git 提交已重新入队"
```

- [ ] **Step 9: Add Audit UI styles**

Append to `Merge-Portal/src/styles.css`:

```css
.knowledge-audit-surface {
  display: grid;
  gap: 16px;
}

.audit-task-table {
  border: 1px solid #d7e0ee;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.audit-task-row {
  display: grid;
  grid-template-columns: 180px 120px minmax(280px, 1fr) 160px;
  gap: 12px;
  align-items: center;
  border-top: 1px solid #e6edf7;
  padding: 12px 14px;
}

.audit-task-row.header {
  border-top: 0;
  background: #f7f9fc;
  color: #475569;
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
}

.audit-path-list {
  color: #334155;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 12px;
  white-space: pre-wrap;
}
```

- [ ] **Step 10: Run Audit UI tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "Git submit"
```

Expected: pass.

- [ ] **Step 11: Commit Audit surface**

Run:

```bash
git add Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/styles.css
git commit -m "feat: add Domain knowledge audit log"
```

Expected: commit succeeds.

---

### Task 5: Manual Knowledge Distillation Cards

**Files:**
- Modify: `Merge-Portal/src/topic-knowledge.ts`
- Modify: `Merge-Portal/src/topic-knowledge.test.ts`
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/i18n.ts`
- Modify: `Merge-Portal/src/styles.css`

- [ ] **Step 1: Write failing domain tests for manual distillation**

Append to `Merge-Portal/src/topic-knowledge.test.ts`:

```ts
import {
  approveKnowledgeCardAsTopicMemory,
  createKnowledgeDistillationSession,
  nominateKnowledgeCardToDomain
} from "./topic-knowledge";

describe("manual knowledge distillation", () => {
  it("creates evidence-backed cards only when a PIC starts a session", () => {
    const session = createKnowledgeDistillationSession({
      productLineKey: "shopeepay",
      domainKey: "payment-processing",
      topicKey: "payment-processing.routing",
      startedBy: "mina@shopee.com",
      sourceReports: [publishedReport],
      sourceSignals: [],
      sourceFeedback: [],
      currentMemoryMarkdown: "Retry stability is a recurring concern.",
      now: "2026-05-24T10:10:00.000Z"
    });

    expect(session.status).toBe("ready_for_pic");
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

    const approved = approveKnowledgeCardAsTopicMemory(session.cards[0], "## Edited memory\n\nKeep retry context visible.");
    const nominated = nominateKnowledgeCardToDomain(approved);

    expect(approved.status).toBe("approved_topic_memory");
    expect(approved.editedMarkdown).toContain("Keep retry context visible");
    expect(nominated.status).toBe("nominated_domain_memory");
    expect(nominated.scope).toBe("domain_candidate");
    expect(nominated.suggestedTargetPath).toBe("domain-memory/current.md");
  });
});
```

- [ ] **Step 2: Run distillation domain tests and verify failure**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-knowledge.test.ts -t "manual knowledge distillation"
```

Expected: fail with missing distillation helper exports.

- [ ] **Step 3: Add distillation helper implementations**

Append to `Merge-Portal/src/topic-knowledge.ts`:

```ts
import type {
  Feedback,
  KnowledgeDistillationSession,
  KnowledgeExperienceCard,
  Push
} from "./types";
```

If this creates a second import block from `./types`, merge it into the first import.

Append the functions:

```ts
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
};

export function createKnowledgeDistillationSession(input: DistillationInput): KnowledgeDistillationSession {
  const primaryReport = input.sourceReports[0];
  const evidenceRefs = [
    ...input.sourceReports.slice(0, 3).map((report) => ({
      sourceType: "report" as const,
      sourceId: report.id,
      sourceRevisionId: `v${report.version}`,
      quoteOrSummary: report.markdownSource.split("\n").find((line) => line.trim().length > 0) ?? report.title
    })),
    ...input.sourceSignals.slice(0, 3).map((signal) => ({
      sourceType: "signal" as const,
      sourceId: signal.id,
      sourceRevisionId: signal.revisions.at(-1)?.id,
      quoteOrSummary: signal.title
    })),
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

  const card: KnowledgeExperienceCard = {
    id: `knowledge-card-${hashId(`${input.topicKey}-${input.now}`)}`,
    sessionId: `knowledge-session-${hashId(`${input.topicKey}-${input.startedBy}-${input.now}`)}`,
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
    editedMarkdown: [
      `# ${title}`,
      "",
      `Summary: ${summary}`,
      "",
      `Reusable lesson: ${
        input.currentMemoryMarkdown.trim().length > 0
          ? input.currentMemoryMarkdown.trim()
          : "Capture the reusable product lesson from the published report."
      }`,
      ""
    ].join("\n"),
    updatedAt: input.now
  };

  return {
    id: card.sessionId,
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
    promptConfigId: "topic-knowledge-distillation-v0"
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
```

- [ ] **Step 4: Run distillation domain tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-knowledge.test.ts -t "manual knowledge distillation"
```

Expected: pass.

- [ ] **Step 5: Write failing UI test for starting distillation**

Append to `Merge-Portal/src/App.test.tsx`:

```ts
it("starts manual Topic knowledge distillation from the report prompt", async () => {
  renderWithLocation("/shopeepay/reports?mock=Jenson@shopee.com");

  await userEvent.click(await screen.findByRole("button", { name: /Start knowledge distillation|启动知识沉淀/i }));

  expect(await screen.findByRole("heading", { name: /Knowledge Audit|知识沉淀 Audit/i })).toBeInTheDocument();
  expect(screen.getByText(/knowledge card|知识经验卡/i)).toBeInTheDocument();
  expect(screen.getByText(/Payment Processing Weekly Report knowledge card/i)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Approve as Topic memory|批准为 Topic memory/i })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Nominate to Domain memory|提名到 Domain memory/i })).toBeInTheDocument();
});
```

- [ ] **Step 6: Run UI distillation test and verify failure**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "manual Topic knowledge"
```

Expected: fail because the prompt only opens an empty Knowledge Audit surface.

- [ ] **Step 7: Wire distillation session creation in App**

Import helpers in `Merge-Portal/src/App.tsx`:

```ts
import {
  approveKnowledgeCardAsTopicMemory,
  buildReportArtifactPaths,
  buildTopicCurrentMemoryPaths,
  createGitSubmitTask,
  createKnowledgeDistillationSession,
  nominateKnowledgeCardToDomain
} from "./topic-knowledge";
```

Replace `openKnowledgeDistillation` with:

```ts
function openKnowledgeDistillation(topicKey: string) {
  const reportsForTopic = portalPublishedReports.filter(
    (report) => report.topicKey === topicKey && report.status === "published"
  );
  const signalsForTopic = portalPushes.filter((push) => push.topicKey === topicKey);
  const feedbackForTopic = portalFeedbacks.filter((feedback) => feedback.targetTopicKey === topicKey);
  const topic = topicGroups.find((candidate) => candidate.key === topicKey);
  const domainKey = topic?.parentKey ?? topic?.key ?? selectedTopicKey;
  const existing = portalDistillationSessions.find(
    (session) => session.topicKey === topicKey && session.status !== "completed"
  );

  if (existing == null && topic != null) {
    const session = createKnowledgeDistillationSession({
      productLineKey: topic.productLineKey,
      domainKey,
      topicKey,
      startedBy: auth.user?.email ?? "mock-user@shopee.com",
      sourceReports: reportsForTopic,
      sourceSignals: signalsForTopic,
      sourceFeedback: feedbackForTopic,
      currentMemoryMarkdown: "",
      now: new Date().toISOString()
    });
    setPortalDistillationSessions((sessions) => [session, ...sessions]);
  }

  setSelectedTopicKey(topicKey);
  setSurface("knowledgeAudit");
}
```

- [ ] **Step 8: Render knowledge cards and PIC actions**

Inside the Knowledge Audit surface, after the Git task table, add:

```tsx
<div className="knowledge-card-list">
  <h3>{t("knowledge.cards.title")}</h3>
  {portalDistillationSessions
    .filter((session) => session.topicKey === selectedTopicKey)
    .flatMap((session) => session.cards)
    .map((card) => (
      <article className="knowledge-card" key={card.id}>
        <p className="eyebrow">knowledge card</p>
        <h4>{card.title}</h4>
        <p>{card.summary}</p>
        <textarea
          aria-label={t("knowledge.cards.editMarkdown")}
          value={card.editedMarkdown}
          onChange={(event) => updateKnowledgeCardMarkdown(card.id, event.target.value)}
        />
        <div className="knowledge-card-actions">
          <button type="button" onClick={() => approveTopicMemoryCard(card.id)}>
            {t("knowledge.cards.approveTopic")}
          </button>
          <button type="button" onClick={() => nominateDomainMemoryCard(card.id)}>
            {t("knowledge.cards.nominateDomain")}
          </button>
        </div>
      </article>
    ))}
</div>
```

Add the handlers:

```ts
function updateKnowledgeCardMarkdown(cardId: string, markdown: string) {
  setPortalDistillationSessions((sessions) =>
    sessions.map((session) => ({
      ...session,
      cards: session.cards.map((card) => (card.id === cardId ? { ...card, editedMarkdown: markdown } : card))
    }))
  );
}

function approveTopicMemoryCard(cardId: string) {
  setPortalDistillationSessions((sessions) =>
    sessions.map((session) => ({
      ...session,
      cards: session.cards.map((card) =>
        card.id === cardId ? approveKnowledgeCardAsTopicMemory(card, card.editedMarkdown, new Date().toISOString()) : card
      )
    }))
  );
}

function nominateDomainMemoryCard(cardId: string) {
  setPortalDistillationSessions((sessions) =>
    sessions.map((session) => ({
      ...session,
      cards: session.cards.flatMap((card) =>
        card.id === cardId ? [card, nominateKnowledgeCardToDomain(card, new Date().toISOString())] : [card]
      )
    }))
  );
}
```

- [ ] **Step 9: Add i18n labels and styles**

Add i18n keys:

```ts
"knowledge.cards.title": "Knowledge experience cards",
"knowledge.cards.editMarkdown": "Edit knowledge markdown",
"knowledge.cards.approveTopic": "Approve as Topic memory",
"knowledge.cards.nominateDomain": "Nominate to Domain memory"
```

Chinese:

```ts
"knowledge.cards.title": "知识经验卡",
"knowledge.cards.editMarkdown": "编辑知识 Markdown",
"knowledge.cards.approveTopic": "批准为 Topic memory",
"knowledge.cards.nominateDomain": "提名到 Domain memory"
```

Append styles:

```css
.knowledge-card-list {
  display: grid;
  gap: 12px;
}

.knowledge-card {
  border: 1px solid #d7e0ee;
  border-radius: 8px;
  background: #fff;
  display: grid;
  gap: 10px;
  padding: 16px;
}

.knowledge-card textarea {
  border: 1px solid #d7e0ee;
  border-radius: 8px;
  font: inherit;
  min-height: 140px;
  padding: 12px;
  resize: vertical;
}

.knowledge-card-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
```

- [ ] **Step 10: Run distillation tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-knowledge.test.ts -t "manual knowledge distillation"
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "manual Topic knowledge"
```

Expected: both pass.

- [ ] **Step 11: Commit manual distillation cards**

Run:

```bash
git add Merge-Portal/src/topic-knowledge.ts Merge-Portal/src/topic-knowledge.test.ts Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/styles.css
git commit -m "feat: add manual Topic knowledge distillation"
```

Expected: commit succeeds.

---

### Task 6: Topic Memory And Domain Memory Git Submit Actions

**Files:**
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/topic-knowledge.ts`
- Modify: `Merge-Portal/src/topic-knowledge.test.ts`

- [ ] **Step 1: Write failing tests for memory Git submit actions**

Append to `Merge-Portal/src/App.test.tsx`:

```ts
it("enqueues Topic memory Git submit only after PIC approval", async () => {
  renderWithLocation("/shopeepay/reports?mock=Jenson@shopee.com");

  await userEvent.click(await screen.findByRole("button", { name: /Start knowledge distillation|启动知识沉淀/i }));
  await userEvent.click(await screen.findByRole("button", { name: /Approve as Topic memory|批准为 Topic memory/i }));

  expect(screen.getByText(/git_submit_topic_memory/)).toBeInTheDocument();
  expect(screen.getByText(/current\/memory.md/)).toBeInTheDocument();
});

it("keeps nominated Domain memory pending until Domain PIC approves it", async () => {
  renderWithLocation("/shopeepay/reports?mock=Jenson@shopee.com");

  await userEvent.click(await screen.findByRole("button", { name: /Start knowledge distillation|启动知识沉淀/i }));
  await userEvent.click(await screen.findByRole("button", { name: /Nominate to Domain memory|提名到 Domain memory/i }));

  expect(screen.getByText(/Pending Domain memory candidate|待 Domain memory 审批/i)).toBeInTheDocument();
  expect(screen.queryByText(/git_submit_domain_memory/)).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: /Approve Domain memory|批准 Domain memory/i }));

  expect(screen.getByText(/git_submit_domain_memory/)).toBeInTheDocument();
  expect(screen.getByText(/domain-memory\/current.md/)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run memory submit UI tests and verify failure**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "memory Git submit"
```

Expected: fail because approving cards does not enqueue Git submit tasks.

- [ ] **Step 3: Add memory target path helpers**

Append to `Merge-Portal/src/topic-knowledge.test.ts`:

```ts
import { buildDomainMemoryPaths } from "./topic-knowledge";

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
```

Append to `Merge-Portal/src/topic-knowledge.ts`:

```ts
export type DomainMemoryPaths = {
  currentMarkdownPath: string;
  aiMemoryPath: string;
  reviewLogPath: string;
  snapshotManifestPath: string;
};

export function buildDomainMemoryPaths(): DomainMemoryPaths {
  return {
    currentMarkdownPath: "domain-memory/current.md",
    aiMemoryPath: "domain-memory/ai-memory.json",
    reviewLogPath: "domain-memory/review-log.md",
    snapshotManifestPath: "domain-memory/snapshot-manifest.json"
  };
}
```

- [ ] **Step 4: Enqueue Topic memory Git submit on approval**

In `Merge-Portal/src/App.tsx`, add `buildTopicCurrentMemoryPaths` and `buildDomainMemoryPaths` to the `topic-knowledge` imports.

Replace `approveTopicMemoryCard` with:

```ts
function approveTopicMemoryCard(cardId: string) {
  let approvedSession: KnowledgeDistillationSession | null = null;
  let approvedCardTopicKey = selectedTopicKey;

  setPortalDistillationSessions((sessions) =>
    sessions.map((session) => ({
      ...session,
      cards: session.cards.map((card) => {
        if (card.id !== cardId) {
          return card;
        }
        approvedSession = session;
        approvedCardTopicKey = session.topicKey;
        return approveKnowledgeCardAsTopicMemory(card, card.editedMarkdown, new Date().toISOString());
      })
    }))
  );

  const session = approvedSession;
  const repo = domainKnowledgeRepos.find(
    (candidate) => session != null && candidate.productLineKey === session.productLineKey && candidate.domainKey === session.domainKey
  );
  if (session == null || repo == null) {
    return;
  }

  const paths = buildTopicCurrentMemoryPaths(approvedCardTopicKey);
  const task = createGitSubmitTask({
    productLineKey: session.productLineKey,
    domainKey: session.domainKey,
    topicKey: session.topicKey,
    taskType: "git_submit_topic_memory",
    targetRepo: repo.repoUrl,
    targetPaths: Object.values(paths),
    sourceObjectType: "topic_memory",
    sourceObjectId: cardId,
    sourceRevisionId: session.id,
    requestedBy: auth.user?.email ?? session.startedBy,
    now: new Date().toISOString()
  });
  setPortalGitSubmitTasks((tasks) => [task, ...tasks]);
}
```

- [ ] **Step 5: Enqueue Domain memory Git submit only after Domain approval**

Add handler:

```ts
function approveDomainMemoryCard(cardId: string) {
  let sourceSession: KnowledgeDistillationSession | null = null;

  setPortalDistillationSessions((sessions) =>
    sessions.map((session) => ({
      ...session,
      cards: session.cards.map((card) => {
        if (card.id !== cardId) {
          return card;
        }
        sourceSession = session;
        return { ...card, status: "approved_domain_memory", updatedAt: new Date().toISOString() };
      })
    }))
  );

  const session = sourceSession;
  const repo = domainKnowledgeRepos.find(
    (candidate) => session != null && candidate.productLineKey === session.productLineKey && candidate.domainKey === session.domainKey
  );
  if (session == null || repo == null) {
    return;
  }

  const task = createGitSubmitTask({
    productLineKey: session.productLineKey,
    domainKey: session.domainKey,
    taskType: "git_submit_domain_memory",
    targetRepo: repo.repoUrl,
    targetPaths: Object.values(buildDomainMemoryPaths()),
    sourceObjectType: "domain_memory",
    sourceObjectId: cardId,
    sourceRevisionId: session.id,
    requestedBy: auth.user?.email ?? session.startedBy,
    now: new Date().toISOString()
  });
  setPortalGitSubmitTasks((tasks) => [task, ...tasks]);
}
```

- [ ] **Step 6: Render pending Domain memory candidates**

Inside the Knowledge Audit surface, after the knowledge card list, add:

```tsx
<div className="domain-memory-candidates">
  <h3>{t("knowledge.domainCandidates.title")}</h3>
  {portalDistillationSessions
    .flatMap((session) => session.cards)
    .filter((card) => card.status === "nominated_domain_memory")
    .map((card) => (
      <article className="knowledge-card" key={card.id}>
        <p className="eyebrow">{t("knowledge.domainCandidates.pending")}</p>
        <h4>{card.title}</h4>
        <p>{card.reusableLesson}</p>
        <button type="button" onClick={() => approveDomainMemoryCard(card.id)}>
          {t("knowledge.domainCandidates.approve")}
        </button>
      </article>
    ))}
</div>
```

- [ ] **Step 7: Add i18n labels**

Add:

```ts
"knowledge.domainCandidates.title": "Domain memory candidates",
"knowledge.domainCandidates.pending": "Pending Domain memory candidate",
"knowledge.domainCandidates.approve": "Approve Domain memory"
```

Chinese:

```ts
"knowledge.domainCandidates.title": "Domain memory 候选",
"knowledge.domainCandidates.pending": "待 Domain memory 审批",
"knowledge.domainCandidates.approve": "批准 Domain memory"
```

- [ ] **Step 8: Run memory submit tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-knowledge.test.ts -t "memory artifact paths"
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "memory Git submit"
```

Expected: pass.

- [ ] **Step 9: Commit memory submit actions**

Run:

```bash
git add Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/topic-knowledge.ts Merge-Portal/src/topic-knowledge.test.ts
git commit -m "feat: enqueue approved knowledge memory Git tasks"
```

Expected: commit succeeds.

---

### Task 7: Domain PIC Stale Topic Warning

**Files:**
- Modify: `Merge-Portal/src/topic-knowledge.ts`
- Modify: `Merge-Portal/src/topic-knowledge.test.ts`
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/i18n.ts`
- Modify: `Merge-Portal/src/styles.css`

- [ ] **Step 1: Write failing stale warning domain test**

Append to `Merge-Portal/src/topic-knowledge.test.ts`:

```ts
import { shouldWarnStaleDistillation } from "./topic-knowledge";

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
            promptConfigId: "topic-knowledge-distillation-v0"
          }
        ],
        now: "2026-05-26T00:00:00.000Z",
        staleDays: 30
      })
    ).toBe(false);
  });
});
```

- [ ] **Step 2: Run stale warning test and verify failure**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-knowledge.test.ts -t "stale knowledge"
```

Expected: fail with missing `shouldWarnStaleDistillation` export.

- [ ] **Step 3: Implement stale warning helper**

Append to `Merge-Portal/src/topic-knowledge.ts`:

```ts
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
  const latestSession = input.sessions
    .filter((session) => session.topicKey === input.topic.key)
    .map((session) => Date.parse(session.startedAt))
    .filter((timestamp) => Number.isFinite(timestamp))
    .sort((a, b) => b - a)[0];

  if (latestSession == null) {
    return true;
  }

  return nowMs - latestSession > thresholdMs;
}
```

- [ ] **Step 4: Write failing UI stale warning test**

Append to `Merge-Portal/src/App.test.tsx`:

```ts
it("shows Domain PIC a warning for ongoing Topics without distillation for more than 30 days", async () => {
  renderWithLocation("/shopeepay/knowledge-audit?mock=Jenson@shopee.com&now=2026-06-30T00:00:00.000Z");

  expect(await screen.findByText(/No knowledge distillation in 30 days|超过 30 天没有知识沉淀/i)).toBeInTheDocument();
  expect(screen.getByText(/Payment Processing/)).toBeInTheDocument();
});
```

- [ ] **Step 5: Add URL-controlled clock helper in App**

Inside `function App()`, add:

```ts
const currentNow = useMemo(() => {
  const params = new URLSearchParams(window.location.search);
  return params.get("now") ?? new Date().toISOString();
}, []);
```

Replace `new Date().toISOString()` calls added by this plan with `currentNow` only where tests need deterministic output: distillation creation, retry, card approval, Domain approval, and report Git submit enqueue.

- [ ] **Step 6: Render stale Topic warnings in Knowledge Audit**

Import `shouldWarnStaleDistillation` from `./topic-knowledge`.

Inside the Knowledge Audit surface before the Git task table, add:

```tsx
<div className="stale-topic-list">
  <h3>{t("knowledge.stale.title")}</h3>
  {topicGroups
    .filter((topic) => topic.productLineKey === currentProductLine.key)
    .filter((topic) =>
      shouldWarnStaleDistillation({
        topic,
        sessions: portalDistillationSessions,
        now: currentNow,
        staleDays: 30
      })
    )
    .map((topic) => (
      <div className="stale-topic-row" key={topic.key}>
        <span aria-hidden="true">!</span>
        <strong>{topic.name}</strong>
        <span>{t("knowledge.stale.tip")}</span>
      </div>
    ))}
</div>
```

- [ ] **Step 7: Add i18n labels and styles**

Add:

```ts
"knowledge.stale.title": "Topic knowledge freshness",
"knowledge.stale.tip": "No knowledge distillation in 30 days"
```

Chinese:

```ts
"knowledge.stale.title": "Topic 知识新鲜度",
"knowledge.stale.tip": "超过 30 天没有知识沉淀"
```

Append styles:

```css
.stale-topic-list {
  display: grid;
  gap: 8px;
}

.stale-topic-row {
  align-items: center;
  background: #fff7ed;
  border: 1px solid #fed7aa;
  border-radius: 8px;
  color: #9a3412;
  display: grid;
  gap: 8px;
  grid-template-columns: 24px 180px minmax(220px, 1fr);
  padding: 10px 12px;
}
```

- [ ] **Step 8: Run stale warning tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-knowledge.test.ts -t "stale knowledge"
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "without distillation"
```

Expected: pass.

- [ ] **Step 9: Commit stale warning surface**

Run:

```bash
git add Merge-Portal/src/topic-knowledge.ts Merge-Portal/src/topic-knowledge.test.ts Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/styles.css
git commit -m "feat: show stale Topic knowledge warnings"
```

Expected: commit succeeds.

---

### Task 8: SPA Domain Repo Sync Filter

**Files:**
- Create: `src/shared/domain-knowledge-sync.ts`
- Create: `src/shared/domain-knowledge-sync.test.ts`

- [ ] **Step 1: Write failing SPA sync tests**

Create `src/shared/domain-knowledge-sync.test.ts`:

```ts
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
```

- [ ] **Step 2: Run SPA sync tests and verify failure**

Run:

```bash
npm run test -- src/shared/domain-knowledge-sync.test.ts
```

Expected: fail because `src/shared/domain-knowledge-sync.ts` does not exist.

- [ ] **Step 3: Implement SPA sync filtering**

Create `src/shared/domain-knowledge-sync.ts`:

```ts
export type DomainKnowledgeSyncFilterInput = {
  ongoingTopicKeys: string[];
  recentPeriodLabels: string[];
};

export type SyncedKnowledgeFileInput = {
  filePath: string;
  repoUrl: string;
  gitCommit: string;
  syncedAt: string;
  productLineKey: string;
  domainKey: string;
};

export type SyncedKnowledgeFileProvenance = {
  sourceScope: "domain_git_repo";
  repoUrl: string;
  gitCommit: string;
  filePath: string;
  syncedAt: string;
  productLineKey: string;
  domainKey: string;
  topicKey?: string;
};

export function filterDomainKnowledgeFilesForSpa(
  filePaths: string[],
  input: DomainKnowledgeSyncFilterInput
): string[] {
  return filePaths
    .filter((filePath) => !filePath.startsWith("archive/"))
    .filter((filePath) => {
      if (filePath === "index.md") {
        return true;
      }

      if (filePath.startsWith("domain-memory/")) {
        return true;
      }

      const topicKey = topicKeyFromRepoPath(filePath);
      if (topicKey == null || !input.ongoingTopicKeys.includes(topicKey)) {
        return false;
      }

      if (filePath.includes("/current/")) {
        return true;
      }

      const period = periodFromRepoPath(filePath);
      return period != null && input.recentPeriodLabels.includes(period);
    });
}

export function mapSyncedKnowledgeFileProvenance(input: SyncedKnowledgeFileInput): SyncedKnowledgeFileProvenance {
  return {
    sourceScope: "domain_git_repo",
    repoUrl: input.repoUrl,
    gitCommit: input.gitCommit,
    filePath: input.filePath,
    syncedAt: input.syncedAt,
    productLineKey: input.productLineKey,
    domainKey: input.domainKey,
    topicKey: topicKeyFromRepoPath(input.filePath)
  };
}

function topicKeyFromRepoPath(filePath: string): string | undefined {
  const parts = filePath.split("/");
  if (parts[0] !== "topics" || parts[1] == null) {
    return undefined;
  }

  const keyParts = [parts[1]];
  for (let index = 2; index < parts.length; index += 1) {
    if (parts[index] === "subtopics" && parts[index + 1] != null) {
      keyParts.push(parts[index + 1]);
      index += 1;
      continue;
    }

    if (parts[index] === "current" || parts[index] === "history") {
      break;
    }
  }

  return keyParts.join(".");
}

function periodFromRepoPath(filePath: string): string | undefined {
  const parts = filePath.split("/");
  const historyIndex = parts.indexOf("history");
  if (historyIndex < 0) {
    return undefined;
  }
  return parts[historyIndex + 1];
}
```

- [ ] **Step 4: Run SPA sync tests**

Run:

```bash
npm run test -- src/shared/domain-knowledge-sync.test.ts
```

Expected: pass.

- [ ] **Step 5: Commit SPA sync helper**

Run:

```bash
git add src/shared/domain-knowledge-sync.ts src/shared/domain-knowledge-sync.test.ts
git commit -m "feat: add SPA Domain knowledge sync filter"
```

Expected: commit succeeds. If unrelated root files remain dirty, do not stage them.

---

### Task 9: Harness, Docs, And Full Verification

**Files:**
- Modify: `Merge-Portal/scripts/prototype-smoke.mjs`
- Modify: `prd/requirements.md`
- Modify: `prd/change-log.md`

- [ ] **Step 1: Add failing harness invariants**

In `Merge-Portal/scripts/prototype-smoke.mjs`, add these assertions to the existing invariant section:

```js
assert(
  output.includes("Git 提交已入队") || output.includes("Git sync queued"),
  "report publish surface must show queued async Git submit state"
);
assert(
  output.includes("启动知识沉淀") || output.includes("Start knowledge distillation"),
  "report publish surface must expose manual knowledge distillation entry"
);
assert(
  !output.includes("Memory Index API"),
  "V0 must not expose a Memory Index API in the prototype"
);
assert(
  !output.includes("raw signals to Git"),
  "V0 must not present raw signal export to Git as a feature"
);
```

Use the script's existing captured variable name instead of `output` if it uses a different name.

- [ ] **Step 2: Run harness and verify failure if UI text is missing**

Run:

```bash
npm run test:merge-portal:harness
```

Expected: pass if prior UI tasks are complete; otherwise fail on one of the new invariant messages.

- [ ] **Step 3: Add PRD implementation entry**

Append to `prd/change-log.md`:

```md

## 2026-05-26 - Topic Domain Knowledge Repo V0 Implementation

- Implemented the V0 Domain Knowledge Repo path for Merge Portal: published reports enqueue asynchronous Git submit tasks, Knowledge Audit exposes queue state, Topic PICs manually start knowledge distillation, and Domain PICs can approve Domain memory candidates.
- Preserved the product constraint that raw signals, drafts, proposals, and local SPA private material do not enter Git.
- Added SPA-side Domain Git repo filtering so local memory sync can include Domain memory, ongoing Topic current memory, and recent report history without a Memory Index API.
```

If `prd/requirements.md` already contains the approved design from the spec, add only this implementation note under the Topic Domain knowledge section:

```md

Implementation note (2026-05-26): V0 uses a local prototype queue and fixture-backed Git submit tasks. Git commit execution remains asynchronous and auditable; foreground report publish success is Portal visibility plus queued task creation.
```

- [ ] **Step 4: Run focused tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-knowledge.test.ts Merge-Portal/src/data.test.ts
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "Knowledge|Git submit|weekly report|distillation"
npm run test -- src/shared/domain-knowledge-sync.test.ts
```

Expected: all pass.

- [ ] **Step 5: Run full Merge Portal and type verification**

Run:

```bash
npm run test:merge-portal
npm run test:merge-portal:harness
npm run typecheck -- --pretty false
```

Expected:
- `npm run test:merge-portal`: pass.
- `npm run test:merge-portal:harness`: pass.
- `npm run typecheck -- --pretty false`: pass or fail only on unrelated pre-existing root workspace changes. If it fails on files touched by this plan, fix before committing.

- [ ] **Step 6: Commit verification and PRD updates**

Run:

```bash
git add Merge-Portal/scripts/prototype-smoke.mjs prd/requirements.md prd/change-log.md
git commit -m "test: verify Domain knowledge repo workflow"
```

Expected: commit succeeds.

---

## Final Acceptance Checklist

- [ ] A Topic PIC can see a published weekly report and a non-blocking Git sync status.
- [ ] Publishing or displaying a report never requires Git commit success in the foreground.
- [ ] Weekly reports enqueue `git_submit_report` tasks with only report, manifest, and weekly-index paths.
- [ ] Raw signals, drafts, proposals, and local SPA private material are not exported to Git.
- [ ] Knowledge distillation starts only from a PIC action.
- [ ] The AI/prototype distillation output is shown as editable knowledge experience cards with evidence refs.
- [ ] Approving Topic memory enqueues `git_submit_topic_memory`.
- [ ] Nominating Domain memory does not enqueue Git until Domain PIC approval.
- [ ] Domain PIC Knowledge Audit shows Git task status, retry for failed tasks, Domain candidates, and stale Topic warnings.
- [ ] Ongoing Topics with no distillation for more than 30 days show a warning icon/tip.
- [ ] SPA sync includes Domain memory, ongoing Topic current memory, and recent report history.
- [ ] SPA sync excludes archive, inactive Topic directories, old history, and raw signals.
- [ ] No Memory Index API, automatic AI scanning, or scheduled AI reminder is introduced.

## Self-Review Notes

- Spec coverage: Tasks 1-2 cover repo metadata, path layout, and published report artifacts. Tasks 3-4 cover async Git submit and Audit Log. Tasks 5-7 cover manual knowledge distillation, Domain PIC review, and stale warnings. Task 8 covers SPA direct Git file sync. Task 9 covers harness and PRD maintenance.
- Type consistency: The plan uses camelCase TypeScript names in code (`taskType`, `targetRepo`) while preserving the product spec semantics from the approved snake_case sketch.
- Scope control: V0 remains prototype-local and does not build Git transport, PR review, Memory Index API, automatic AI scans, scheduled reminders, or file-level permission modeling.
