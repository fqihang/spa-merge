import {
  Archive,
  BarChart3,
  BookOpen,
  BrainCircuit,
  CircleAlert,
  ClipboardList,
  Inbox,
  KeyRound,
  Lightbulb,
  MessageSquare,
  Network,
  Plug,
  Sparkles,
  StickyNote,
  ThumbsDown,
  ThumbsUp,
  Wand2
} from "lucide-react";
import type {
  BrainPromptKey,
  BrainProvider,
  BrainVisionProvider,
  ChatMode,
  EntryStatus,
  EntryType,
  Lead,
  Project,
  Thread,
  WeeklyReportStatus
} from "../shared/types";
import { createTranslator } from "./i18n";
import type { TranslationKey } from "./i18n";
import type { AgentWorkspaceTab, SuggestionKind, ViewKey } from "./app-types";

// ─── Shared translator fallback ───────────────────────────────────────────────

export const fallbackT = createTranslator("en");

// ─── Label key maps ───────────────────────────────────────────────────────────

export const typeLabelKeys: Record<EntryType, TranslationKey> = {
  progress: "type.progress",
  risk: "type.risk",
  idea: "type.idea",
  evidence: "type.evidence",
  badcase: "type.badcase",
  goodcase: "type.goodcase",
  decision: "type.decision",
  todo: "type.todo",
  gap: "type.gap",
  note: "type.note"
};

export const statusLabelKeys: Record<EntryStatus, TranslationKey> = {
  raw: "status.raw",
  triaged: "status.triaged",
  confirmed: "status.confirmed",
  used: "status.used",
  archived: "status.archived"
};

export const leadStatusLabelKeys: Record<Lead["status"], TranslationKey> = {
  inbox: "status.inbox",
  triaged: "status.triaged",
  threaded: "status.threaded",
  merged: "status.merged",
  materialized: "status.materialized",
  archived: "status.archived"
};

export const threadStatusLabelKeys: Record<Thread["status"], TranslationKey> = {
  open: "status.open",
  in_review: "status.inReview",
  merged: "status.merged",
  archived: "status.archived"
};

export const projectStatusLabelKeys: Record<Project["status"], TranslationKey> = {
  active: "status.active",
  paused: "status.paused",
  archived: "status.archived"
};

export const weeklyStatusLabelKeys: Record<WeeklyReportStatus, TranslationKey> = {
  draft: "status.draft",
  ready: "status.ready"
};

// ─── Navigation ───────────────────────────────────────────────────────────────

export type NavItem = { key: ViewKey; labelKey: TranslationKey; icon: typeof Inbox };

export const navSections: Array<{ key: string; titleKey: TranslationKey; className?: string; items: NavItem[] }> = [
  {
    key: "inbox",
    titleKey: "nav.section.inbox",
    items: [{ key: "inbox", labelKey: "nav.inbox", icon: Inbox }]
  },
  {
    key: "artifacts",
    titleKey: "nav.section.artifacts",
    items: [
      { key: "evidence", labelKey: "nav.evidence", icon: BookOpen },
      { key: "followUps", labelKey: "nav.followUps", icon: StickyNote },
      { key: "badcases", labelKey: "nav.badcases", icon: ThumbsDown },
      { key: "goodcases", labelKey: "nav.goodcases", icon: ThumbsUp },
      { key: "ideas", labelKey: "nav.ideas", icon: Lightbulb },
      { key: "verifications", labelKey: "nav.verifications", icon: Sparkles },
      { key: "archive", labelKey: "nav.archive", icon: Archive }
    ]
  },
  {
    key: "visual",
    titleKey: "nav.section.visual",
    items: [{ key: "whiteboard", labelKey: "nav.whiteboard", icon: Network }]
  },
  {
    key: "operations",
    titleKey: "nav.section.operations",
    items: [{ key: "metrics", labelKey: "nav.metrics", icon: BarChart3 }]
  },
  {
    key: "projects",
    titleKey: "nav.section.projects",
    items: [{ key: "projects", labelKey: "nav.projects", icon: ClipboardList }]
  }
];

const navItemsByView = new Map<ViewKey, NavItem>(navSections.flatMap((section) => section.items).map((item) => [item.key, item]));

export function navIconForView(view: ViewKey): NavItem["icon"] {
  return navItemsByView.get(view)?.icon ?? Inbox;
}

export const viewCopy: Record<ViewKey, { titleKey: TranslationKey; subtitleKey: TranslationKey }> = {
  inbox: { titleKey: "view.inbox.title", subtitleKey: "view.inbox.subtitle" },
  evidence: { titleKey: "view.evidence.title", subtitleKey: "view.evidence.subtitle" },
  followUps: { titleKey: "view.followUps.title", subtitleKey: "view.followUps.subtitle" },
  badcases: { titleKey: "view.badcases.title", subtitleKey: "view.badcases.subtitle" },
  goodcases: { titleKey: "view.goodcases.title", subtitleKey: "view.goodcases.subtitle" },
  ideas: { titleKey: "view.ideas.title", subtitleKey: "view.ideas.subtitle" },
  verifications: { titleKey: "view.verifications.title", subtitleKey: "view.verifications.subtitle" },
  archive: { titleKey: "view.archive.title", subtitleKey: "view.archive.subtitle" },
  whiteboard: { titleKey: "view.whiteboard.title", subtitleKey: "view.whiteboard.subtitle" },
  metrics: { titleKey: "view.metrics.title", subtitleKey: "view.metrics.subtitle" },
  projects: { titleKey: "view.projects.title", subtitleKey: "view.projects.subtitle" },
  agent: { titleKey: "view.agent.title", subtitleKey: "view.agent.subtitle" }
};

// ─── Agent workspace ──────────────────────────────────────────────────────────

export const agentMainTabs: Array<{ key: AgentWorkspaceTab; labelKey: TranslationKey; icon: typeof MessageSquare }> = [
  { key: "chat", labelKey: "nav.chat", icon: MessageSquare },
  { key: "suggestions", labelKey: "nav.suggestions", icon: Sparkles },
  { key: "agent", labelKey: "nav.agent", icon: BrainCircuit }
];

export const agentSettingsTabs: Array<{ key: AgentWorkspaceTab; labelKey: TranslationKey; icon: typeof MessageSquare }> = [
  { key: "brain", labelKey: "nav.brain", icon: BrainCircuit },
  { key: "rules", labelKey: "nav.rules", icon: ClipboardList },
  { key: "capture", labelKey: "nav.capture", icon: Inbox },
  { key: "integrations", labelKey: "nav.integrations", icon: Plug },
  { key: "agent-api", labelKey: "nav.agentApi", icon: KeyRound }
];

export const agentSurfaceCopy: Record<AgentWorkspaceTab, { titleKey: TranslationKey; subtitleKey: TranslationKey }> = {
  chat: { titleKey: "agent.chat.title", subtitleKey: "agent.chat.subtitle" },
  brain: { titleKey: "agent.brain.title", subtitleKey: "agent.brain.subtitle" },
  rules: { titleKey: "agent.rules.title", subtitleKey: "agent.rules.subtitle" },
  capture: { titleKey: "agent.capture.title", subtitleKey: "agent.capture.subtitle" },
  integrations: { titleKey: "agent.integrations.title", subtitleKey: "agent.integrations.subtitle" },
  "agent-api": { titleKey: "agent.agentApi.title", subtitleKey: "agent.agentApi.subtitle" },
  suggestions: { titleKey: "agent.suggestions.title", subtitleKey: "agent.suggestions.subtitle" },
  agent: { titleKey: "agent.workbench.title", subtitleKey: "agent.workbench.subtitle" }
};

export function isAgentSettingsTab(tab: AgentWorkspaceTab): boolean {
  return agentSettingsTabs.some((item) => item.key === tab);
}

// ─── Suggestion copy ──────────────────────────────────────────────────────────

export const suggestionKindCopy: Record<
  SuggestionKind,
  { labelKey: TranslationKey; toneKey: TranslationKey; icon: typeof Sparkles; actionKey: TranslationKey; linkKey: TranslationKey }
> = {
  follow_up: {
    labelKey: "suggestion.followUp.label",
    toneKey: "suggestion.followUp.tone",
    icon: Inbox,
    actionKey: "suggestion.followUp.action",
    linkKey: "suggestion.followUp.link"
  },
  knowledge_gap: {
    labelKey: "suggestion.knowledgeGap.label",
    toneKey: "suggestion.knowledgeGap.tone",
    icon: CircleAlert,
    actionKey: "suggestion.knowledgeGap.action",
    linkKey: "suggestion.knowledgeGap.link"
  },
  report_review: {
    labelKey: "suggestion.reportReview.label",
    toneKey: "suggestion.reportReview.tone",
    icon: ClipboardList,
    actionKey: "suggestion.reportReview.action",
    linkKey: "suggestion.reportReview.link"
  },
  tool: {
    labelKey: "suggestion.tool.label",
    toneKey: "suggestion.tool.tone",
    icon: Wand2,
    actionKey: "suggestion.tool.action",
    linkKey: "suggestion.tool.link"
  },
  knowledge_map: {
    labelKey: "suggestion.knowledgeMap.label",
    toneKey: "suggestion.knowledgeMap.tone",
    icon: Network,
    actionKey: "suggestion.knowledgeMap.action",
    linkKey: "suggestion.knowledgeMap.link"
  },
  merge_candidate: {
    labelKey: "suggestion.mergeCandidate.label",
    toneKey: "suggestion.mergeCandidate.tone",
    icon: Sparkles,
    actionKey: "suggestion.mergeCandidate.action",
    linkKey: "suggestion.mergeCandidate.link"
  }
};

// ─── Search / misc ────────────────────────────────────────────────────────────

export const searchPlaceholderKeys: Partial<Record<ViewKey, TranslationKey>> = {
  inbox: "search.inbox",
  projects: "search.projects",
  evidence: "search.evidence",
  followUps: "search.followUps",
  badcases: "search.badcases",
  goodcases: "search.goodcases",
  ideas: "search.ideas",
  verifications: "search.verifications",
  archive: "search.archive"
};

// ─── Brain functions ──────────────────────────────────────────────────────────

export const brainFunctions: Array<{ key: BrainPromptKey; title: string; description: string }> = [
  { key: "chat_assistant", title: "Chat Assistant", description: "基于最近 30 天本地知识，支持知识搜索、总结、提示和发现。" },
  { key: "lead_triage", title: "Lead Triage", description: "给 Leads 打知识类型 tag 和归类 tag。" },
  { key: "clipboard_judge", title: "Clipboard Judge", description: "保存剪贴板前判断标题、知识标签和项目/主题标签。" },
  { key: "lead_distribution_compile", title: "Lead Distribution Compile", description: "把 Inbox Lead 分流并转换为目标 Thread 结构。" },
  { key: "vision_understanding", title: "Vision Understanding", description: "把图片/截图转换为结构化视觉理解包，供文本模型继续编译。" },
  { key: "thread_proposal", title: "Thread Proposal", description: "从 Lead 中派生 follow-up、badcase、goodcase、idea、insight 等 artifact。" },
  { key: "follow_up_compile", title: "Follow-up Compile", description: "把普通知识点、待办或兜底信号整理为 follow-up。" },
  { key: "badcase_compile", title: "Badcase Compile", description: "把负向案例整理为可复盘的问题分析。" },
  { key: "goodcase_compile", title: "Goodcase Compile", description: "把正向案例整理为可复用经验。" },
  { key: "idea_compile", title: "Idea Compile", description: "结构化解读、润色、批判/建议/肯定一个想法。" },
  { key: "verification_compile", title: "Insight Compile", description: "把 idea/case/Lead 提炼成 key finding、依据和汇报角度。" },
  { key: "weekly_draft", title: "Weekly Draft", description: "按 topic/key projects 汇总周报初版。" },
  { key: "merge_knowledge", title: "Merge Knowledge", description: "把完善后的 thread 合并回知识库。" },
  { key: "suggestion_scan", title: "Suggestion Scan", description: "定期判断哪些主动建议真正值得展示。" }
];

export const brainProviderLabels: Record<BrainProvider, string> = {
  openai: "OpenAI",
  deepseek: "DeepSeek",
  glm: "GLM",
  custom: "Custom"
};

export const brainVisionProviderLabels: Record<BrainVisionProvider, string> = {
  siliconflow: "SiliconFlow",
  custom: "Custom vision"
};

export const chatModeLabelKeys: Record<ChatMode, TranslationKey> = {
  ask: "chat.mode.ask",
  search: "chat.mode.search",
  summarize: "chat.mode.summarize",
  discover: "chat.mode.discover"
};

export const chatSuggestions: Array<{ mode: ChatMode; text: string; label: string }> = [
  { mode: "search", label: "Search", text: "帮我找一下最近一个月和知识管理相关的记录" },
  { mode: "summarize", label: "Summarize", text: "总结一下最近一个月我主要在推进什么" },
  { mode: "discover", label: "Discover", text: "从最近的知识里帮我发现可能的机会、风险和下一步" },
  { mode: "ask", label: "Ask", text: "我现在最应该关注哪几个知识点？" }
];

export const suggestionScanCacheKey = "spa:suggestion-scan:v1";
