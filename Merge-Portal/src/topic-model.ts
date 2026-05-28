import { createMergePortalRouteKey } from "./route-key";
import type {
  TopicContributor,
  TopicGroup,
  TopicLevel,
  TopicMemberRoleReportTemplate,
  TopicReportTemplate,
  TopicReportTemplateFamily,
  TopicReportTemplateRoleKey
} from "./types";

export const defaultMaxTopicTreeDepth = 3;

const topicLevelByDepth: Record<number, TopicLevel> = {
  1: "L1",
  2: "L2",
  3: "L3"
};

export type ParentValidation =
  | { ok: true; level: TopicLevel }
  | { ok: false; reason: "cycle" | "max_depth" | "missing_parent" };

export function normalizeTopicGroupKey(key: string): string {
  return key
    .trim()
    .replace(/\s+/g, ".")
    .replace(/[^a-zA-Z0-9._-]/g, "")
    .replace(/\.+/g, ".")
    .replace(/^\./, "")
    .replace(/\.$/, "")
    .toLowerCase();
}

export function normalizeContributorKey(key: string): string {
  return key
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9_.-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-/, "")
    .replace(/-$/, "")
    .toLowerCase();
}

export function contributorRouteKey(topicKey: string, contributor: Pick<TopicContributor, "key">): string {
  return createMergePortalRouteKey(topicKey, normalizeContributorKey(contributor.key));
}

export function topicRouteKeyPreview(topicKey: string): string {
  const normalizedTopicKey = normalizeTopicGroupKey(topicKey);
  if (!normalizedTopicKey) return "";
  const topicParts = normalizedTopicKey
    .split(".")
    .map((part) => normalizeContributorKey(part))
    .filter(Boolean);
  if (topicParts.length === 1) topicParts.push(topicParts[0]);
  return `merge-t-${topicParts.join("-")}-<contributor-key>`;
}

export function peopleContributors(contributors: TopicContributor[]): TopicContributor[] {
  return contributors.filter((contributor) => contributor.role === "pic" || contributor.role === "member");
}

export function subtopicContributors(contributors: TopicContributor[]): TopicContributor[] {
  return contributors.filter((contributor) => contributor.role === "subtopic");
}

export function detachSubtopicFromParent(groups: TopicGroup[], subtopicKey: string): TopicGroup[] {
  const normalizedSubtopicKey = normalizeTopicGroupKey(subtopicKey);
  const detached = groups.map((group) =>
    group.key === normalizedSubtopicKey
      ? {
          ...group,
          parentKey: undefined,
          mergeTargetKey: undefined
        }
      : group
  );
  return syncSubtopicContributors(recalculateTopicLevels(detached));
}

export function topicDepth(groups: TopicGroup[], key: string): number {
  const group = groups.find((candidate) => candidate.key === key);
  if (!group) return 0;
  let depth = 1;
  const visited = new Set<string>([group.key]);
  let parentKey = group.parentKey;
  while (parentKey) {
    if (visited.has(parentKey)) return Number.POSITIVE_INFINITY;
    visited.add(parentKey);
    const parent = groups.find((candidate) => candidate.key === parentKey);
    if (!parent) break;
    depth += 1;
    parentKey = parent.parentKey;
  }
  return depth;
}

export function validateParentChange(
  groups: TopicGroup[],
  topicId: string,
  nextParentKey?: string,
  maxDepth = defaultMaxTopicTreeDepth
): ParentValidation {
  const topic = groups.find((candidate) => candidate.id === topicId);
  if (!topic) return { ok: false, reason: "missing_parent" };
  const normalizedParentKey = nextParentKey ? normalizeTopicGroupKey(nextParentKey) : undefined;
  if (normalizedParentKey && !groups.some((candidate) => candidate.key === normalizedParentKey)) {
    return { ok: false, reason: "missing_parent" };
  }
  if (normalizedParentKey === topic.key) return { ok: false, reason: "cycle" };

  const nextGroups = groups.map((group) =>
    group.id === topicId ? { ...group, parentKey: normalizedParentKey } : group
  );
  if (createsCycle(nextGroups, topic.key)) return { ok: false, reason: "cycle" };
  const maxObservedDepth = Math.max(...nextGroups.map((group) => topicDepth(nextGroups, group.key)));
  if (maxObservedDepth > maxDepth) return { ok: false, reason: "max_depth" };
  return { ok: true, level: levelForDepth(topicDepth(nextGroups, topic.key)) };
}

export function recalculateTopicLevels(groups: TopicGroup[]): TopicGroup[] {
  return groups.map((group) => ({
    ...group,
    level: levelForDepth(topicDepth(groups, group.key))
  }));
}

export function syncSubtopicContributors(groups: TopicGroup[]): TopicGroup[] {
  return groups.map((group) => {
    const childContributors = groups
      .filter((candidate) => candidate.parentKey === group.key)
      .sort((a, b) => a.key.localeCompare(b.key))
      .map<TopicContributor>((child) => ({
        id: `subtopic-${child.id}`,
        key: child.key,
        name: child.name,
        role: "subtopic",
        topicKey: child.key,
        jobFunction: "Subtopic",
        active: true
      }));
    return {
      ...group,
      contributors: [
        ...group.contributors.filter((contributor) => contributor.role !== "subtopic"),
        ...childContributors
      ],
      memberCount: group.contributors.filter((contributor) => contributor.role !== "subtopic").length
    };
  });
}

export function parseTopicReportTemplate(input: {
  rawText: string;
  topicName: string;
  metrics?: string[];
  sourceFileName?: string;
}): TopicReportTemplate {
  const cleaned = input.rawText.trim();
  const lines = cleaned.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const markdown =
    lines.length > 0
      ? lines.map((line, index) => (index === 0 ? `# ${line.replace(/^#+\s*/, "")}` : normalizeTemplateLine(line))).join("\n")
      : `# ${input.topicName} Report\n\n## Progress\n\n## Signals\n\n## Risks\n\n## Next steps`;
  const metrics = input.metrics?.filter(Boolean) ?? [];
  const prompt = [
    `Use this Topic report template for ${input.topicName}.`,
    metrics.length > 0 ? `Track these optional metrics when source evidence exists: ${metrics.join(", ")}.` : "Do not invent metrics that are not present in approved source material.",
    "Produce a report draft from pushed Reports and Signals only.",
    "Preserve provenance, separate facts from inference, and turn missing evidence into concrete review questions.",
    "Follow the Markdown template structure exactly unless the PIC edits the saved prompt."
  ].join("\n");
  return {
    sourceFileName: input.sourceFileName,
    rawText: input.rawText,
    markdown,
    prompt,
    updatedAt: new Date().toISOString()
  };
}

export function normalizeTemplateRoleKey(value: string): TopicReportTemplateRoleKey {
  const normalized = value
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9_.-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-/, "")
    .replace(/-$/, "")
    .toLowerCase();
  return normalized || "member";
}

export function defaultPicMergePrompt(topicName: string): string {
  return [
    `Use the member role templates and source submissions to merge member reports into the PIC output template for ${topicName}.`,
    "Treat member reports as evidence, not as the final structure.",
    "Preserve contributor provenance for material claims.",
    "When member inputs conflict, name the conflict and ask for PIC review.",
    "When expected evidence is missing, keep the section and write a concrete review question.",
    "Do not invent metrics, decisions, owners, or delivery status."
  ].join("\n");
}

export function createMemberRoleReportTemplate(input: {
  roleKey: string;
  label: string;
  rawText: string;
  description?: string;
  sourceFileName?: string;
}): TopicMemberRoleReportTemplate {
  const roleKey = normalizeTemplateRoleKey(input.roleKey);
  const parsed = parseTopicReportTemplate({
    rawText: input.rawText,
    topicName: input.label,
    sourceFileName: input.sourceFileName
  });
  return {
    ...parsed,
    id: `role-template-${roleKey}`,
    roleKey,
    label: input.label.trim() || roleKey,
    description: input.description?.trim()
  };
}

export function createDefaultTopicReportTemplateFamily(input: {
  topicName: string;
  metrics?: string[];
  sourceFileName?: string;
  rawText?: string;
}): TopicReportTemplateFamily {
  const now = new Date().toISOString();
  const picOutput = parseTopicReportTemplate({
    rawText:
      input.rawText ||
      `${input.topicName} Report\nOverall judgement\nKey progress\nMetrics and evidence\nRisks and blockers\nDecisions needed\nNext actions`,
    topicName: input.topicName,
    metrics: input.metrics,
    sourceFileName: input.sourceFileName
  });
  return {
    picOutput,
    picMergePrompt: defaultPicMergePrompt(input.topicName),
    aiMergeSkillId: "skill.topic_report_merge",
    memberRoleTemplates: [
      createMemberRoleReportTemplate({
        roleKey: "member",
        label: "Member",
        rawText: "Member update\nProgress\nEvidence\nRisks\nNext actions"
      }),
      createMemberRoleReportTemplate({
        roleKey: "subtopic",
        label: "Subtopic",
        rawText: "Subtopic synthesis\nHighlights\nOpen conflicts\nUpward asks"
      })
    ],
    updatedAt: now
  };
}

export function getTopicReportTemplateFamily(group: TopicGroup): TopicReportTemplateFamily {
  if (group.reportTemplateFamily) return group.reportTemplateFamily;
  const family = createDefaultTopicReportTemplateFamily({
    topicName: group.name,
    metrics: group.metrics
  });
  if (!group.reportTemplate) return family;
  return {
    ...family,
    picOutput: group.reportTemplate,
    updatedAt: group.reportTemplate.updatedAt
  };
}

export type ContributorReportTemplateBinding = {
  source: "topic_template_family" | "legacy_pic_output_only" | "missing_role_template" | "missing_pic_output";
  familyUpdatedAt?: string;
  aiMergeSkillId?: string;
  picOutputTemplateMarkdown?: string;
  picMergePrompt?: string;
  memberRoleTemplateKey?: string;
  memberRoleTemplateLabel?: string;
  memberRoleTemplateMarkdown?: string;
  warnings: string[];
};

export function resolveContributorReportTemplateBinding(
  family: TopicReportTemplateFamily,
  contributor: TopicContributor
): ContributorReportTemplateBinding {
  const warnings: string[] = [];
  const hasExplicitRoleKey = Boolean(contributor.templateRoleKey || contributor.jobFunction);
  const defaultInputRoleKey = contributor.role === "pic" ? "member" : contributor.role;
  const requestedRoleKey = normalizeTemplateRoleKey(contributor.templateRoleKey || contributor.jobFunction || defaultInputRoleKey);
  const roleTemplate =
    family.memberRoleTemplates.find((template) => template.roleKey === requestedRoleKey) ??
    (hasExplicitRoleKey ? undefined : family.memberRoleTemplates.find((template) => template.roleKey === defaultInputRoleKey));

  if (!family.picOutput.markdown.trim()) {
    warnings.push("PIC output template is empty.");
    return {
      source: "missing_pic_output",
      familyUpdatedAt: family.updatedAt,
      aiMergeSkillId: family.aiMergeSkillId,
      warnings
    };
  }

  if (!roleTemplate) {
    warnings.push(`No member role template exists for ${requestedRoleKey}.`);
    return {
      source: family.memberRoleTemplates.length === 0 ? "legacy_pic_output_only" : "missing_role_template",
      familyUpdatedAt: family.updatedAt,
      aiMergeSkillId: family.aiMergeSkillId,
      picOutputTemplateMarkdown: family.picOutput.markdown,
      picMergePrompt: family.picMergePrompt,
      memberRoleTemplateKey: requestedRoleKey,
      warnings
    };
  }

  return {
    source: "topic_template_family",
    familyUpdatedAt: family.updatedAt,
    aiMergeSkillId: family.aiMergeSkillId,
    picOutputTemplateMarkdown: family.picOutput.markdown,
    picMergePrompt: family.picMergePrompt,
    memberRoleTemplateKey: roleTemplate.roleKey,
    memberRoleTemplateLabel: roleTemplate.label,
    memberRoleTemplateMarkdown: roleTemplate.markdown,
    warnings
  };
}

function normalizeTemplateLine(line: string): string {
  if (/^#{1,6}\s/.test(line) || /^[-*]\s/.test(line) || /^\d+\.\s/.test(line)) return line;
  if (/[:：]$/.test(line) || line.length < 36) return `## ${line.replace(/[:：]$/, "")}`;
  return line;
}

function levelForDepth(depth: number): TopicLevel {
  return topicLevelByDepth[depth] ?? "L3";
}

function createsCycle(groups: TopicGroup[], startKey: string): boolean {
  const visited = new Set<string>();
  let current = groups.find((group) => group.key === startKey);
  while (current?.parentKey) {
    if (visited.has(current.parentKey)) return true;
    visited.add(current.parentKey);
    current = groups.find((group) => group.key === current?.parentKey);
  }
  return false;
}
