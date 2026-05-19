export type TopicLevel = "L1" | "L2" | "L3";

export type TopicCadence = "daily" | "3day" | "weekly" | "biweekly" | "monthly" | "ondemand";

export type TopicMember = {
  id: string;
  key: string;
  name: string;
  role: "PIC" | "Member";
  active: boolean;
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
  cadence: TopicCadence;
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
