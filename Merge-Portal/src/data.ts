import {
  buildDefaultKnowledgeDistillationPromptConfig,
  buildDomainKnowledgeRepoConfig,
  buildReportArtifactPaths,
  createGitSubmitTask
} from "./topic-knowledge";
import { syncSubtopicContributors } from "./topic-model";
import type {
  CompiledReport,
  DomainKnowledgeRepoConfig,
  Feedback,
  GitSubmitTask,
  KnowledgeDistillationPromptConfig,
  KnowledgeDistillationSession,
  ProductLine,
  PublishedReport,
  Push,
  TopicGroup
} from "./types";

export const productLines: ProductLine[] = [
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
];

const baseTopicGroups: TopicGroup[] = [
  {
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
      {
        id: "pic-payment-processing-jenson",
        key: "jenson",
        name: "Jenson",
        email: "Jenson@shopee.com",
        role: "pic",
        active: true
      }
    ],
    description: "ShopeePay Domain for Payment Processing.",
    cadence: "weekly",
    lifecycleStatus: "ongoing",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  },
  {
    id: "domain-acquire-services",
    productLineKey: "shopeepay",
    key: "acquire-services",
    name: "Acquire Services",
    level: "L1",
    theme: "Acquire Services",
    metrics: [],
    pic: "Jack",
    memberCount: 1,
    contributors: [
      {
        id: "pic-acquire-services-jack",
        key: "jack",
        name: "Jack",
        email: "Jack@shopee.com",
        role: "pic",
        active: true
      }
    ],
    description: "ShopeePay Domain for Acquire Services.",
    cadence: "weekly",
    lifecycleStatus: "ongoing",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  },
  {
    id: "domain-merchant-services",
    productLineKey: "shopeepay",
    key: "merchant-services",
    name: "Merchant Services",
    level: "L1",
    theme: "Merchant Services",
    metrics: [],
    pic: "Jack",
    memberCount: 1,
    contributors: [
      {
        id: "pic-merchant-services-jack",
        key: "jack",
        name: "Jack",
        email: "Jack@shopee.com",
        role: "pic",
        active: true
      }
    ],
    description: "ShopeePay Domain for Merchant Services.",
    cadence: "weekly",
    lifecycleStatus: "ongoing",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  },
  {
    id: "domain-promotion",
    productLineKey: "shopeepay",
    key: "promotion",
    name: "Promotion",
    level: "L1",
    theme: "Promotion",
    metrics: [],
    pic: "zhaoyu",
    memberCount: 1,
    contributors: [
      {
        id: "pic-promotion-zhaoyu",
        key: "zhaoyu",
        name: "zhaoyu",
        email: "zhaoyu@shopee.com",
        role: "pic",
        active: true
      }
    ],
    description: "ShopeePay Domain for Promotion.",
    cadence: "weekly",
    lifecycleStatus: "ongoing",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  }
];

export const topicGroups: TopicGroup[] = syncSubtopicContributors(baseTopicGroups);

export const pushes: Push[] = [];

export const feedbacks: Feedback[] = [];

export const compiledReports: CompiledReport[] = [];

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

export const knowledgeDistillationPromptConfigs: KnowledgeDistillationPromptConfig[] = domainKnowledgeRepos.map((repo) =>
  buildDefaultKnowledgeDistillationPromptConfig({
    productLineKey: repo.productLineKey,
    domainKey: repo.domainKey,
    domainName: repo.domainName,
    updatedBy: repo.ownerEmail,
    now: repo.updatedAt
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
