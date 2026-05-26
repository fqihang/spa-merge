export type TopicLevel = "L1" | "L2" | "L3";

export type TopicCadence = "daily" | "3day" | "weekly" | "biweekly" | "monthly" | "ondemand";

export type TopicContributorRole = "pic" | "member" | "subtopic";

export type TopicLifecycleStatus = "ongoing" | "completed";

export type TopicReportTemplateRoleKey =
  | "member"
  | "subtopic"
  | "data"
  | "backend"
  | "ops"
  | "risk"
  | string;

export type ProductLine = {
  key: string;
  name: string;
  superAdminEmail: string;
  defaultTopicKey?: string;
};

export type TopicContributor = {
  id: string;
  key: string;
  name: string;
  email?: string;
  role: TopicContributorRole;
  jobFunction?: string;
  templateRoleKey?: TopicReportTemplateRoleKey;
  topicKey?: string;
  active: boolean;
};

export type TopicMember = TopicContributor;

export type TopicReportTemplate = {
  sourceFileName?: string;
  rawText: string;
  markdown: string;
  prompt: string;
  updatedAt: string;
};

export type TopicMemberRoleReportTemplate = TopicReportTemplate & {
  id: string;
  roleKey: TopicReportTemplateRoleKey;
  label: string;
  description?: string;
};

export type TopicReportTemplateFamily = {
  picOutput: TopicReportTemplate;
  picMergePrompt: string;
  aiMergeSkillId: "skill.topic_report_merge";
  memberRoleTemplates: TopicMemberRoleReportTemplate[];
  updatedAt: string;
};

export type TopicGroup = {
  id: string;
  productLineKey: string;
  key: string;
  name: string;
  level: TopicLevel;
  parentKey?: string;
  theme: string;
  metrics: string[];
  pic: string;
  memberCount: number;
  contributors: TopicContributor[];
  description: string;
  mergeTargetKey?: string;
  cadence: TopicCadence;
  lifecycleStatus?: TopicLifecycleStatus;
  reportTemplate?: TopicReportTemplate;
  reportTemplateFamily?: TopicReportTemplateFamily;
  inboxStatus: {
    newReports: number;
    newSignals: number;
    pendingFeedback: number;
  };
};

export type PushSourceKind = "member" | "subtopic";

export type Lane = "report" | "signal";

export type SignalKind = "idea" | "badcase" | "solution" | "note" | "gap";

export type PushStatus = "open" | "merged_up" | "archived";

export type ProvenanceLink = {
  upstreamPushId: string;
  upstreamTopicKey: string;
  originalAuthorKey: string;
  originalAuthorName: string;
  mergedAt: string;
  mergedByMemberKey: string;
  mergedByName: string;
};

export type Push = {
  id: string;
  topicKey: string;
  sourceKind: PushSourceKind;
  sourceMemberKey: string;
  sourceDisplayName: string;
  routeKey: string;
  lane: Lane;
  signalKind?: SignalKind;
  title: string;
  body: string;
  cadenceWindow?: string;
  provenanceChain: ProvenanceLink[];
  createdAt: string;
  status: PushStatus;
  detailHtml?: string;
  detailMarkdown?: string;
};

export type FeedbackKind = "comment" | "merged_up_notice";

export type FeedbackPullStatus = "pending" | "pulled";

export type Feedback = {
  id: string;
  targetPushId: string;
  targetTopicKey: string;
  authorMemberKey: string;
  authorDisplayName: string;
  body: string;
  kind: FeedbackKind;
  visibility: "private" | "topic_visible";
  propagatesToUpstream: boolean;
  createdAt: string;
  pullStatus: FeedbackPullStatus;
};

export type CompiledReport = {
  id: string;
  topicKey: string;
  cadenceWindow: string;
  draftBody: string;
  attachedPushIds: string[];
  feedbackContextIds: string[];
  status: "draft" | "ready" | "pushed_up";
  createdAt: string;
};

export type PublishedReportStatus = "published" | "superseded" | "archived";

export type PublishedReportSourceSystem = "merge_portal" | "spa" | "codex" | "claude" | "api";

export type PublishedReport = {
  id: string;
  productLineKey: string;
  domainKey: string;
  topicKey: string;
  title: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  outputAt: string;
  publishedAt: string;
  publishedBy: string;
  picContributorKey: string;
  status: PublishedReportStatus;
  topicLifecycleStatus: TopicLifecycleStatus;
  htmlArtifact: string;
  markdownSource: string;
  structuredSource?: Record<string, unknown>;
  sourceSystem: PublishedReportSourceSystem;
  version: number;
  viewUrl: string;
};
