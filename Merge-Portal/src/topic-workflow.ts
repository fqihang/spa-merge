import type { AuthUser } from "./auth";
import type {
  ContributionArtifact,
  ContributionChangeMode,
  ContributionRevision,
  ContributionSourceSystem,
  Feedback,
  SignalKindDefinition,
  TopicContribution,
  TopicContributorRole,
  TopicGroup,
  UsageLink
} from "./types";

export type TopicDeskMode = "myWork" | "topicReview";

export type TopicActor = {
  email: string;
  displayName: string;
  contributorKey: string;
  role: TopicContributorRole | "super_admin";
  isTopicContributor: boolean;
  isTopicPic: boolean;
  isSuperAdmin: boolean;
  defaultDeskMode: TopicDeskMode;
};

export const defaultSignalKindDefinitions: SignalKindDefinition[] = [
  { key: "idea", label: "Idea", active: true },
  { key: "badcase", label: "Badcase", active: true },
  { key: "goodcase", label: "Goodcase", active: true },
  { key: "key_finding", label: "Key finding", active: true },
  { key: "solution", label: "Solution", active: true },
  { key: "gap", label: "Gap", active: true }
];

export function resolveTopicActor(topic: TopicGroup | null | undefined, user: AuthUser | null, isSuperAdmin: boolean): TopicActor {
  const email = user?.email ?? "";
  const contributor = topic?.contributors.find(
    (item) => item.email?.toLowerCase() === email.toLowerCase() && item.active
  );
  const isTopicPic = contributor?.role === "pic";
  const role = contributor?.role ?? (isSuperAdmin ? "super_admin" : "member");

  return {
    email,
    displayName: contributor?.name ?? user?.name ?? email,
    contributorKey: contributor?.key ?? (isSuperAdmin ? "super-admin" : "unknown"),
    role,
    isTopicContributor: Boolean(contributor),
    isTopicPic,
    isSuperAdmin,
    defaultDeskMode: isTopicPic || isSuperAdmin ? "topicReview" : "myWork"
  };
}

export function canReviseContribution(contribution: TopicContribution, actor: TopicActor): boolean {
  return contribution.sourceContributorKey === actor.contributorKey;
}

export function canUseDirectSignalEdit(contribution: TopicContribution, actor: TopicActor): boolean {
  return contribution.lane === "signal" && canReviseContribution(contribution, actor);
}

export function canMergeContribution(actor: TopicActor): boolean {
  return actor.isTopicPic || actor.isSuperAdmin;
}

export function createContributionRevision(input: {
  contribution: TopicContribution;
  editorContributorKey: string;
  sourceSystem: ContributionSourceSystem;
  changeMode: ContributionChangeMode;
  artifact: ContributionArtifact;
  summary: string;
  now?: string;
}): ContributionRevision {
  const createdAt = input.now ?? new Date().toISOString();
  return {
    id: `rev-${input.contribution.id}-${createdAt.replace(/[^0-9]/g, "")}`,
    contributionId: input.contribution.id,
    sourceSystem: input.sourceSystem,
    editorContributorKey: input.editorContributorKey,
    changeMode: input.changeMode,
    artifact: input.artifact,
    createdAt,
    summary: input.summary
  };
}

export function createTopicFeedback(input: {
  targetContributionId: string;
  targetTopicKey: string;
  targetRevisionId?: string;
  authorContributorKey: string;
  authorDisplayName: string;
  type: Feedback["kind"];
  body: string;
  now?: string;
}): Feedback {
  const createdAt = input.now ?? new Date().toISOString();
  return {
    id: `fb-${input.type}-${input.targetContributionId}-${createdAt.replace(/[^0-9]/g, "")}`,
    targetPushId: input.targetContributionId,
    targetTopicKey: input.targetTopicKey,
    targetRevisionId: input.targetRevisionId,
    authorMemberKey: input.authorContributorKey,
    authorDisplayName: input.authorDisplayName,
    body: input.body,
    kind: input.type,
    visibility: "topic_visible",
    propagatesToUpstream: false,
    createdAt,
    pullStatus: "pending",
    resolvedStatus: "open"
  };
}

export function createUsageLink(input: {
  sourceContributionId: string;
  sourceRevisionId: string;
  targetArtifactId: string;
  usageType: UsageLink["usageType"];
  createdByContributorKey: string;
  now?: string;
}): UsageLink {
  const createdAt = input.now ?? new Date().toISOString();
  return {
    id: `usage-${input.sourceContributionId}-${input.usageType}-${createdAt.replace(/[^0-9]/g, "")}`,
    sourceContributionId: input.sourceContributionId,
    sourceRevisionId: input.sourceRevisionId,
    targetArtifactId: input.targetArtifactId,
    usageType: input.usageType,
    createdByContributorKey: input.createdByContributorKey,
    createdAt
  };
}
