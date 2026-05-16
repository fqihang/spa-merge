import type { CaptureInput, EntryStatus, EntryType } from "../shared/types";
import { entryStatuses, entryTypes } from "../shared/types";

interface Classification {
  project?: string;
  topics: string[];
  type: EntryType;
  status: EntryStatus;
  summary: string;
  confidence: number;
}

const LEGACY_INBOX_PROJECT_NAME = "Inbox";

const keywordTypeMap: Array<[EntryType, RegExp]> = [
  ["evidence", /(evidence|证据|素材|网页|webpage|bookmark|收藏|截图|图片|image|reference|参考)/i],
  ["badcase", /(badcase|bad case|踩坑|失败|事故|问题|翻车|不符合预期|延迟|误判|阻塞|卡住)/i],
  ["goodcase", /(goodcase|good case|成功案例|亮点|有效|复用|效果不错|work well|正反馈)/i],
  ["risk", /(risk|风险|隐患|可能影响|依赖|不确定|blocked|blocker|concern)/i],
  ["decision", /(decision|决策|结论|确定|拍板|决定|aligned|agree|定下来)/i],
  ["todo", /(todo|待办|下一步|follow up|需要做|action item|计划)/i],
  ["gap", /(gap|知识缺口|不清楚|待确认|需要了解|补齐|unknown|open question)/i],
  ["idea", /(idea|想法|灵感|可以尝试|maybe|proposal|建议|脑洞|我觉得|应该|不应该|不需要|没必要|可以优化|优化|影响.*(?:留存|转化|体验)|用户.*(?:留存|体验))/i],
  ["progress", /(progress|进展|完成|推进|上线|交付|落地|实现|done|finished)/i]
];

const commonTopicKeywords: Array<[string, RegExp]> = [
  ["AI", /\bAI\b|大模型|LLM|agent|智能体/i],
  ["MCP", /\bMCP\b|Model Context Protocol/i],
  ["Codex", /\bCodex\b|Claude Code|代码助手/i],
  ["周报", /周报|weekly|weekly report/i],
  ["知识库", /知识库|knowledge base|KB|记忆|沉淀/i],
  ["办公助手", /办公助手|office assistant|个人助手/i],
  ["产品体验", /产品体验|心流|桌面|菜单栏|Mac App/i]
];

export function classifyEntry(input: CaptureInput): Classification {
  const content = normalizeContent(input.content);
  const project = normalizeProject(input.project === undefined ? inferProject(content) : input.project);
  const topics = mergeTopics(input.topics, inferHashTopics(content), inferKeywordTopics(content));
  const type = normalizeType(input.type) ?? inferType(content);
  const summary = summarize(content);
  const confidence = scoreConfidence({ project, topics, type, hasExplicitProject: Boolean(input.project) });
  const status = normalizeStatus(input.status) ?? (project || topics.length > 0 ? "triaged" : "raw");

  return {
    project,
    topics,
    type,
    status,
    summary,
    confidence
  };
}

export function normalizeTopic(topic: string): string {
  return topic.trim().replace(/^#/, "").replace(/\s+/g, " ").slice(0, 48);
}

function normalizeContent(content: string): string {
  return content.trim().replace(/\r\n/g, "\n");
}

function normalizeProject(project?: string | null): string | undefined {
  const normalized = project?.trim().replace(/^项目[:：]\s*/, "").replace(/\s+/g, " ").slice(0, 80);
  if (!normalized || isLegacyInboxProjectName(normalized)) {
    return undefined;
  }
  return normalized;
}

function normalizeType(type?: string): EntryType | undefined {
  return entryTypes.includes(type as EntryType) ? (type as EntryType) : undefined;
}

function normalizeStatus(status?: string): EntryStatus | undefined {
  return entryStatuses.includes(status as EntryStatus) ? (status as EntryStatus) : undefined;
}

function inferProject(content: string): string | undefined {
  const patterns = [
    /(?:^|\n)\s*(?:project|proj|项目)\s*[:：]\s*([^\n,，;；#]{2,80})/i,
    /(?:^|\n)\s*\[([^\]\n]{2,80})\]/,
    /(?:关于|围绕)\s*([^\n,，;；#]{2,40})\s*(?:项目|topic|方向)/
  ];

  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match?.[1]) {
      return match[1];
    }
  }

  return undefined;
}

function inferHashTopics(content: string): string[] {
  const matches = content.match(/#[\p{L}\p{N}_-]+/gu) ?? [];
  return matches.map(normalizeTopic);
}

function inferKeywordTopics(content: string): string[] {
  return commonTopicKeywords
    .filter(([, pattern]) => pattern.test(content))
    .map(([topic]) => topic);
}

function inferType(content: string): EntryType {
  return keywordTypeMap.find(([, pattern]) => pattern.test(content))?.[0] ?? "note";
}

function mergeTopics(...topicGroups: Array<string[] | undefined>): string[] {
  const topics = new Map<string, string>();

  for (const group of topicGroups) {
    for (const topic of group ?? []) {
      const normalized = normalizeTopic(topic);
      if (normalized) {
        topics.set(normalized.toLocaleLowerCase(), normalized);
      }
    }
  }

  return [...topics.values()].slice(0, 12);
}

function summarize(content: string): string {
  const firstLine = content.split("\n").find((line) => line.trim().length > 0)?.trim() ?? "";
  if (firstLine.length <= 96) {
    return firstLine;
  }
  return `${firstLine.slice(0, 94)}...`;
}

function scoreConfidence(input: {
  project?: string;
  topics: string[];
  type: EntryType;
  hasExplicitProject: boolean;
}): number {
  let score = 0.38;
  if (input.project) score += input.hasExplicitProject ? 0.28 : 0.18;
  if (input.topics.length > 0) score += 0.16;
  if (input.type !== "note") score += 0.14;
  return Math.min(0.96, Number(score.toFixed(2)));
}

function isLegacyInboxProjectName(project: string): boolean {
  return project.trim().toLocaleLowerCase() === LEGACY_INBOX_PROJECT_NAME.toLocaleLowerCase();
}
