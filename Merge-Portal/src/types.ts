export type TopicLevel = "L1" | "L2" | "L3";

export type TopicCadence = "daily" | "3day" | "weekly" | "biweekly" | "monthly" | "ondemand";

export type TopicContributorRole = "pic" | "member" | "subtopic";

export type TopicLifecycleStatus = "ongoing" | "completed";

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
  inboxStatus: {
    newReports: number;
    newSignals: number;
    pendingFeedback: number;
  };
};

export type ContributionArtifact = {
  html?: string;
  markdown?: string;
  structuredSource?: Record<string, unknown>;
};

export type ContributionSourceSystem = "spa" | "merge_portal" | "codex" | "claude" | "api";

export type ContributionChangeMode = "direct_edit" | "agent_rewrite" | "repush";

export type ContributionRevision = {
  id: string;
  contributionId: string;
  sourceSystem: ContributionSourceSystem;
  editorContributorKey: string;
  changeMode: ContributionChangeMode;
  artifact: ContributionArtifact;
  createdAt: string;
  summary: string;
};

export type UsageLink = {
  id: string;
  sourceContributionId: string;
  sourceRevisionId: string;
  targetArtifactId: string;
  usageType: "topic_report_draft" | "published_report" | "parent_topic_push";
  createdByContributorKey: string;
  createdAt: string;
};

export type SignalKindDefinition = {
  key: string;
  label: string;
  description?: string;
  schemaVersion?: string;
  active: boolean;
};

export type PushSourceKind = "member" | "pic" | "subtopic";

export type Lane = "report" | "signal";

export type SignalKind = "idea" | "badcase" | "solution" | "note" | "gap";

export type TopicContributionStatus = "proposal";

export type LegacyPushStatus = "open" | "merged_up" | "archived";

export type PushStatus = TopicContributionStatus | LegacyPushStatus;

export type ProvenanceLink = {
  upstreamPushId: string;
  upstreamTopicKey: string;
  originalAuthorKey: string;
  originalAuthorName: string;
  mergedAt: string;
  mergedByMemberKey: string;
  mergedByName: string;
};

export type TopicContribution = {
  id: string;
  topicKey: string;
  sourceKind: PushSourceKind;
  sourceContributorKey: string;
  sourceMemberKey: string;
  sourceDisplayName: string;
  routeKey: string;
  lane: Lane;
  signalKindKey?: string;
  signalKind?: SignalKind;
  title: string;
  body: string;
  currentArtifact: ContributionArtifact;
  revisions: ContributionRevision[];
  usageLinks: UsageLink[];
  cadenceWindow?: string;
  provenanceChain: ProvenanceLink[];
  createdAt: string;
  updatedAt: string;
  status: PushStatus;
  detailHtml?: string;
  detailMarkdown?: string;
};

export type Push = TopicContribution;

export type TopicFeedbackKind =
  | "comment"
  | "ack"
  | "interesting"
  | "need_more_offline_discussion"
  | "request_change"
  | "merged_into_draft"
  | "merged_up_notice";

export type FeedbackKind = TopicFeedbackKind;

export type FeedbackPullStatus = "pending" | "pulled";

export type Feedback = {
  id: string;
  targetPushId: string;
  targetTopicKey: string;
  targetRevisionId?: string;
  authorMemberKey: string;
  authorDisplayName: string;
  body: string;
  kind: FeedbackKind;
  visibility: "private" | "topic_visible";
  propagatesToUpstream: boolean;
  createdAt: string;
  pullStatus: FeedbackPullStatus;
  resolvedStatus?: "open" | "resolved";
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
