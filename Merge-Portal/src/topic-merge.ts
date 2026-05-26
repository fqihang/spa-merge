import type { Push, TopicContributor, TopicReportTemplateFamily } from "./types";

export type TopicMergeContextInput = {
  topicKey: string;
  family: TopicReportTemplateFamily;
  contributors: TopicContributor[];
  pushes: Push[];
};

export type TopicMergeContext = {
  systemPrompt: string;
  sourceBlocks: string;
  warnings: string[];
  visibleMappingTable: false;
};

export function buildTopicMergeContext(input: TopicMergeContextInput): TopicMergeContext {
  const reportPushes = input.pushes.filter((push) => push.topicKey === input.topicKey && push.lane === "report");
  const warnings: string[] = [];
  const sourceBlocks = reportPushes
    .map((push) =>
      [
        `## Contributor: ${push.sourceDisplayName}`,
        `- Push id: ${push.id}`,
        `- Route key: ${push.routeKey}`,
        `- Created at: ${push.createdAt}`,
        "",
        push.title,
        "",
        push.body.trim()
      ].join("\n")
    )
    .join("\n\n");

  for (const contributor of input.contributors.filter((item) => item.active && item.role !== "pic")) {
    if (!reportPushes.some((push) => push.sourceMemberKey === contributor.key)) {
      warnings.push(`No report push found for contributor ${contributor.name}.`);
    }
  }
  if (!input.family.picOutput.markdown.trim()) warnings.push("PIC output template is empty.");
  if (!input.family.picMergePrompt.trim()) warnings.push("PIC merge prompt is empty; default merge behavior will be used.");

  return {
    visibleMappingTable: false,
    warnings,
    sourceBlocks,
    systemPrompt: [
      `AI Merge Skill: ${input.family.aiMergeSkillId}`,
      "",
      "PIC Output Template:",
      input.family.picOutput.markdown,
      "",
      "PIC Merge Prompt:",
      input.family.picMergePrompt || "Use default AI merge rules.",
      "",
      "Member Role Templates:",
      ...input.family.memberRoleTemplates.map((template) =>
        [`### ${template.label} (${template.roleKey})`, template.markdown].join("\n")
      )
    ].join("\n")
  };
}
