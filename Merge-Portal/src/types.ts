export type Lane = "weekly" | "signals";

export type TopicLevel = "L1" | "L2" | "L3";

export type TemplateSectionKey =
  | "metrics"
  | "this_week_progress"
  | "next_week_plan"
  | "reusable_conclusion"
  | "key_insights"
  | "findings_problem_solving"
  | "pic_thinking"
  | "references";

export type TemplateSectionState = "ready" | "weak" | "missing" | "conflict" | "accepted";

export type TopicMember = {
  id: string;
  key: string;
  name: string;
  role: "PIC" | "Member";
  active: boolean;
};

export type WeeklyTemplateSection = {
  key: TemplateSectionKey;
  label: string;
  state: TemplateSectionState;
  direction: string;
  summary: string;
  evidence: "Strong" | "Partial" | "Weak" | "Missing";
  sourceMembers: string[];
  sourceReports: string[];
  feedbackPrompt: string;
  mergeOutput: "TopicGroupWeeklySynthesis" | "MergeFeedback" | "ActionProposal" | "GroupArtifact";
};

export type TopicGroup = {
  id: string;
  key: string;
  name: string;
  level: TopicLevel;
  parentKey?: string;
  pic: string;
  memberCount: number;
  members: TopicMember[];
  description: string;
  mergeTargetKey?: string;
  weeklyStatus: {
    pushed: number;
    missing: number;
    late: number;
    needsFeedback: number;
  };
};

export type ReviewStatus =
  | "not_pushed"
  | "pushed"
  | "late"
  | "needs_feedback"
  | "accepted"
  | "new"
  | "rejected";

export type ItemType =
  | "weekly_report"
  | "badcase"
  | "idea"
  | "gap"
  | "action_candidate"
  | "contract_candidate";

export type ReviewItem = {
  id: string;
  lane: Lane;
  type: ItemType;
  title: string;
  summary: string;
  contributor: string;
  project: string;
  topicGroupKey: string;
  topicGroupPath: string;
  week?: string;
  status: ReviewStatus;
  pushedAt?: string;
  confidence: "High" | "Medium" | "Low";
  evidenceQuality: "Strong" | "Partial" | "Weak" | "Missing";
  redactionState: "Ready" | "Needs review" | "Private fields hidden";
  whyItMatters: string;
  source: {
    type: string;
    id: string;
    path: string;
  };
  weeklySections?: WeeklyTemplateSection[];
  visiblePreview: string;
  hiddenFields: string[];
  history: string[];
  pushRouteKey: string;
  portalMergeRequestId: string;
  targetLocalSignalId: string;
};

export type Decision =
  | "accept"
  | "request_evidence"
  | "request_clarification"
  | "suggest_rewrite"
  | "suggest_redaction"
  | "convert_to_action"
  | "assign_contract"
  | "reject"
  | "archive";

export type FeedbackVisibility = "private_to_contributor" | "group_visible" | "pic_note";

export type FeedbackAuthorRole = "PIC" | "Peer" | "Member";

export type SignalComment = {
  id: string;
  targetReviewItemId: string;
  targetSectionKey?: TemplateSectionKey;
  authorName: string;
  authorMemberKey: string;
  authorRole: FeedbackAuthorRole;
  body: string;
  createdAt: string;
  visibility: FeedbackVisibility;
  requestedNextStep?: string;
  emitsFeedbackEvent: boolean;
};

export type FeedbackEventStatus = "pending_pull" | "pulled" | "compiled" | "archived";

export type FeedbackEvent = {
  id: string;
  targetReviewItemId: string;
  targetSectionKey?: TemplateSectionKey;
  targetLocalSignalId: string;
  portalMergeRequestId: string;
  topicGroupKey: string;
  pushRouteKey: string;
  authorName: string;
  authorMemberKey: string;
  authorRole: FeedbackAuthorRole;
  commentBody: string;
  requestedNextStep?: string;
  visibility: FeedbackVisibility;
  createdAt: string;
  cursor: string;
  status: FeedbackEventStatus;
  compileOutcome?: string;
};
