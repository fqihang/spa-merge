import {
  Archive,
  ArrowLeft,
  BookOpen,
  BrainCircuit,
  ChevronDown,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Copy,
  Database,
  Download,
  FileText,
  FileUp,
  Folder,
  FolderOpen,
  Inbox,
  KeyRound,
  Link2,
  Lightbulb,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  Network,
  Palette,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  Sparkles,
  Tags,
  Trash2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import spaDoctorIcon from "../assets/spa-doctor-icon.png";
import {
  createLead,
  createImageLead,
  createProject,
  createProjectTopicKey,
  createTelegramPairingCode,
  createWhiteboard,
  createWeeklyDraft,
  createProjectAccessToken,
  deleteProject,
  deleteProjectTopicKey,
  deleteWhiteboard,
  exportWhiteboard,
  exportProjectWeeklyReports,
  exportWeeklyReport,
  getApiBase,
  importWeeklyReport,
  importWeeklyTemplate,
  judgeClipboard,
  loadBrainConfig,
  loadBrainPrompts,
  loadEntries,
  loadInboundMessages,
  loadLeads,
  loadProjectAccessTokens,
  loadProjectTopicKeys,
  loadProjects,
  loadTelegramConfig,
  loadTelegramStatus,
  loadThreads,
  loadWhiteboards,
  loadWeeklyReports,
  loadWeeklyTemplates,
  processLead,
  reviewWeeklyReport,
  revokeProjectAccessToken,
  scanSuggestions,
  sendChatMessage,
  syncTelegramNow,
  testBrain,
  testTelegramConfig,
  updateBrainConfigs,
  updateBrainPrompt,
  updateEntry,
  updateLead,
  updateProject,
  updateProjectTopicKey,
  updateTelegramConfig,
  updateThread,
  updateWhiteboard,
  updateWeeklyReport
} from "./api";
import type {
  BrainConfigResponse,
  BrainLlmProviderPublicConfig,
  BrainPromptConfig,
  BrainPromptKey,
  BrainProvider,
  ClipboardJudgeInput,
  ClipboardJudgeResponse,
  ChatMessageInput,
  ChatMode,
  EntryStatus,
  EntryType,
  InboundMessage,
  Lead,
  MemoryEntry,
  Project,
  ProjectAccessToken,
  ProjectAccessTokenCreated,
  ProjectInput,
  ProjectTopicKey,
  ProjectTopicKeyInput,
  ProactiveSuggestion,
  TelegramIntegrationPublicConfig,
  TelegramIntegrationStatus,
  TelegramPairingCode,
  Thread,
  Whiteboard,
  WhiteboardCanvas,
  WhiteboardCard,
  WhiteboardConnection,
  WhiteboardExport,
  WhiteboardSourceRef,
  WeeklyReport,
  WeeklyReportExport,
  WeeklyReportStatus,
  WeeklyTemplate
} from "./types";
import {
  brainProviderTypes,
  chatModes,
  entryStatuses,
  entryTypes,
  leadStatuses,
  projectKinds,
  projectTopicKeyKinds,
  projectTopicKeyMatchTypes,
  threadStatuses
} from "../shared/types";
import {
  createTranslator,
  languageOptions,
  type LanguageCode,
  type TranslationKey,
  type Translator,
  usePreferredLanguage
} from "./i18n";

type ViewKey = "inbox" | "evidence" | "ideas" | "gaps" | "archive" | "whiteboard" | "projects" | "agent";
type AgentWorkspaceTab = "chat" | "brain" | "rules" | "integrations" | "agent-api" | "suggestions" | "agent";
type ProjectWorkspaceTab = "overview" | "leads" | "knowledge" | "threads" | "reports" | "agent-runs" | "access";
type SuggestionKind = ProactiveSuggestion["kind"];
type SuggestionTarget = ProactiveSuggestion["target"];
type KnowledgeDetailView = Extract<ViewKey, "evidence" | "ideas" | "gaps">;

const fallbackT = createTranslator("en");

const typeLabelKeys: Record<EntryType, TranslationKey> = {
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

const statusLabelKeys: Record<EntryStatus, TranslationKey> = {
  raw: "status.raw",
  triaged: "status.triaged",
  confirmed: "status.confirmed",
  used: "status.used",
  archived: "status.archived"
};

const leadStatusLabelKeys: Record<Lead["status"], TranslationKey> = {
  inbox: "status.inbox",
  triaged: "status.triaged",
  threaded: "status.threaded",
  merged: "status.merged",
  archived: "status.archived"
};

const threadStatusLabelKeys: Record<Thread["status"], TranslationKey> = {
  open: "status.open",
  in_review: "status.inReview",
  merged: "status.merged",
  archived: "status.archived"
};

const projectStatusLabelKeys: Record<Project["status"], TranslationKey> = {
  active: "status.active",
  paused: "status.paused",
  archived: "status.archived"
};

const weeklyStatusLabelKeys: Record<WeeklyReportStatus, TranslationKey> = {
  draft: "status.draft",
  ready: "status.ready"
};

type NavItem = { key: ViewKey; labelKey: TranslationKey; icon: typeof Inbox };

const navSections: Array<{ key: string; titleKey: TranslationKey; className?: string; items: NavItem[] }> = [
  {
    key: "inbox",
    titleKey: "nav.section.inbox",
    items: [
      { key: "inbox", labelKey: "nav.inbox", icon: Inbox }
    ]
  },
  {
    key: "artifacts",
    titleKey: "nav.section.artifacts",
    items: [
      { key: "evidence", labelKey: "nav.evidence", icon: BookOpen },
      { key: "ideas", labelKey: "nav.ideas", icon: Lightbulb },
      { key: "gaps", labelKey: "nav.gaps", icon: CircleAlert },
      { key: "archive", labelKey: "nav.archive", icon: Archive }
    ]
  },
  {
    key: "visual",
    titleKey: "nav.section.visual",
    items: [
      { key: "whiteboard", labelKey: "nav.whiteboard", icon: Network }
    ]
  },
  {
    key: "projects",
    titleKey: "nav.section.projects",
    items: [
      { key: "projects", labelKey: "nav.projects", icon: ClipboardList }
    ]
  }
];

const viewCopy: Record<ViewKey, { titleKey: TranslationKey; subtitleKey: TranslationKey }> = {
  inbox: {
    titleKey: "view.inbox.title",
    subtitleKey: "view.inbox.subtitle"
  },
  evidence: {
    titleKey: "view.evidence.title",
    subtitleKey: "view.evidence.subtitle"
  },
  ideas: {
    titleKey: "view.ideas.title",
    subtitleKey: "view.ideas.subtitle"
  },
  gaps: {
    titleKey: "view.gaps.title",
    subtitleKey: "view.gaps.subtitle"
  },
  archive: {
    titleKey: "view.archive.title",
    subtitleKey: "view.archive.subtitle"
  },
  whiteboard: {
    titleKey: "view.whiteboard.title",
    subtitleKey: "view.whiteboard.subtitle"
  },
  projects: {
    titleKey: "view.projects.title",
    subtitleKey: "view.projects.subtitle"
  },
  agent: {
    titleKey: "view.agent.title",
    subtitleKey: "view.agent.subtitle"
  }
};

const agentMainTabs: Array<{ key: AgentWorkspaceTab; labelKey: TranslationKey; icon: typeof MessageSquare }> = [
  { key: "chat", labelKey: "nav.chat", icon: MessageSquare },
  { key: "suggestions", labelKey: "nav.suggestions", icon: Sparkles },
  { key: "agent", labelKey: "nav.agent", icon: BrainCircuit }
];

const agentSettingsTabs: Array<{ key: AgentWorkspaceTab; labelKey: TranslationKey; icon: typeof MessageSquare }> = [
  { key: "brain", labelKey: "nav.brain", icon: BrainCircuit },
  { key: "rules", labelKey: "nav.rules", icon: ClipboardList },
  { key: "integrations", labelKey: "nav.integrations", icon: Plug },
  { key: "agent-api", labelKey: "nav.agentApi", icon: KeyRound }
];

const agentSurfaceCopy: Record<AgentWorkspaceTab, { titleKey: TranslationKey; subtitleKey: TranslationKey }> = {
  chat: {
    titleKey: "agent.chat.title",
    subtitleKey: "agent.chat.subtitle"
  },
  brain: {
    titleKey: "agent.brain.title",
    subtitleKey: "agent.brain.subtitle"
  },
  rules: {
    titleKey: "agent.rules.title",
    subtitleKey: "agent.rules.subtitle"
  },
  integrations: {
    titleKey: "agent.integrations.title",
    subtitleKey: "agent.integrations.subtitle"
  },
  "agent-api": {
    titleKey: "agent.agentApi.title",
    subtitleKey: "agent.agentApi.subtitle"
  },
  suggestions: {
    titleKey: "agent.suggestions.title",
    subtitleKey: "agent.suggestions.subtitle"
  },
  agent: {
    titleKey: "agent.workbench.title",
    subtitleKey: "agent.workbench.subtitle"
  }
};

function isAgentSettingsTab(tab: AgentWorkspaceTab): boolean {
  return agentSettingsTabs.some((item) => item.key === tab);
}

const suggestionKindCopy: Record<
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

const searchPlaceholderKeys: Partial<Record<ViewKey, TranslationKey>> = {
  inbox: "search.inbox",
  projects: "search.projects",
  evidence: "search.evidence",
  ideas: "search.ideas",
  gaps: "search.gaps",
  archive: "search.archive"
};

const brainFunctions: Array<{ key: BrainPromptKey; title: string; description: string }> = [
  {
    key: "chat_assistant",
    title: "Chat Assistant",
    description: "基于最近 30 天本地知识，支持知识搜索、总结、提示和发现。"
  },
  {
    key: "lead_triage",
    title: "Lead Triage",
    description: "给 Leads 打知识类型 tag 和归类 tag。"
  },
  {
    key: "clipboard_judge",
    title: "Clipboard Judge",
    description: "保存剪贴板前判断标题、知识标签和项目/主题标签。"
  },
  {
    key: "thread_proposal",
    title: "Thread Proposal",
    description: "从 Lead 中派生 idea/gap 等 thread。"
  },
  {
    key: "gap_question",
    title: "Gap Question",
    description: "把不完整信息转成 human-in-the-loop 问答。"
  },
  {
    key: "weekly_draft",
    title: "Weekly Draft",
    description: "按 topic/key projects 汇总周报初版。"
  },
  {
    key: "merge_knowledge",
    title: "Merge Knowledge",
    description: "把完善后的 thread 合并回知识库。"
  },
  {
    key: "suggestion_scan",
    title: "Suggestion Scan",
    description: "定期判断哪些主动建议真正值得展示。"
  }
];

const brainProviderLabels: Record<BrainProvider, string> = {
  openai: "OpenAI",
  deepseek: "DeepSeek",
  glm: "GLM",
  custom: "Custom"
};

const chatModeLabelKeys: Record<ChatMode, TranslationKey> = {
  ask: "chat.mode.ask",
  search: "chat.mode.search",
  summarize: "chat.mode.summarize",
  discover: "chat.mode.discover"
};

const chatSuggestions: Array<{ mode: ChatMode; text: string; label: string }> = [
  { mode: "search", label: "Search", text: "帮我找一下最近一个月和知识管理相关的记录" },
  { mode: "summarize", label: "Summarize", text: "总结一下最近一个月我主要在推进什么" },
  { mode: "discover", label: "Discover", text: "从最近的知识里帮我发现可能的机会、风险和下一步" },
  { mode: "ask", label: "Ask", text: "我现在最应该关注哪几个知识点？" }
];

const suggestionScanCacheKey = "spa:suggestion-scan:v1";

type SuggestionScanCache = {
  date: string;
  signature: string;
  suggestions: ProactiveSuggestion[];
};

function selectInitialBrainProvider(config: BrainConfigResponse): BrainProvider {
  return (
    Object.values(config.providers).find((item) => item.enabled)?.provider ??
    Object.values(config.providers).find((item) => item.configured)?.provider ??
    "openai"
  );
}

function buildProactiveSuggestions({
  entries,
  leads,
  threads,
  projects
}: {
  entries: MemoryEntry[];
  leads: Lead[];
  threads: Thread[];
  projects: Project[];
}): ProactiveSuggestion[] {
  const suggestions: ProactiveSuggestion[] = [];
  const openLead = leads.find(
    (lead) =>
      (lead.status === "inbox" || lead.status === "triaged") &&
      lead.raw_content.trim().length > 40 &&
      hoursSince(lead.updated_at || lead.created_at) >= 12
  );
  if (openLead) {
    suggestions.push({
      id: `follow-up-${openLead.id}`,
      kind: "follow_up",
      title: `Process "${openLead.summary || "new lead"}"`,
      summary: "This lead is still waiting for routing. Decide whether it should become a note, an idea, a gap, or a follow-up task.",
      evidence: [
        `Lead status: ${openLead.status}`,
        truncateText(openLead.raw_content || openLead.summary, 120),
        openLead.knowledge_tags.length ? `Knowledge tags: ${formatDisplayTags(openLead.knowledge_tags.slice(0, 3))}` : "No reviewed knowledge tag yet"
      ],
      prompt: `Process this Lead into the right artifact. Preserve source truth, identify whether it is a note, idea, gap, decision, todo, or follow-up, and recommend the next user-visible action:\n\n${openLead.raw_content}`,
      confidence: "high",
      approval: "local",
      target: { kind: "lead", id: openLead.id }
    });
  }

  const openGap = threads.find(
    (thread) =>
      thread.type === "gap" &&
      thread.status === "open" &&
      [thread.question, thread.description, thread.title].join(" ").trim().length > 12
  );
  if (openGap) {
    suggestions.push({
      id: `gap-${openGap.id}`,
      kind: "knowledge_gap",
      title: `Clarify "${openGap.title}"`,
      summary: "An unresolved gap is blocking cleaner knowledge compilation. Turn it into one precise question or a small evidence request.",
      evidence: [
        openGap.question || openGap.description || "Open gap without a clear question",
        openGap.classification_tags[0] ? `Project/topic: ${openGap.classification_tags[0]}` : "No project/topic classification",
        `Status: ${openGap.status}`
      ],
      prompt: `Help me resolve this knowledge gap. Ask the smallest useful clarification question and suggest what evidence would close it:\n\n${openGap.question || openGap.description || openGap.title}`,
      confidence: "medium",
      approval: "local",
      target: { kind: "thread", id: openGap.id, threadType: openGap.type }
    });
  }

  const activeProject = projects.find((project) => {
    if (project.status !== "active" || project.name === "Inbox") return false;
    const projectEvidenceCount = entries.filter((entry) => entry.project === project.name && entry.status !== "archived").length;
    const projectLeadCount = leads.filter((lead) => lead.classification_tags.includes(project.name)).length;
    return projectEvidenceCount + projectLeadCount >= 3;
  });
  if (activeProject) {
    const projectEvidence = entries.filter((entry) => entry.project === activeProject.name && entry.status !== "archived").slice(0, 4);
    suggestions.push({
      id: `report-${activeProject.id}`,
      kind: "report_review",
      title: `Check report readiness for ${activeProject.name}`,
      summary: "A Project workspace should be able to produce a source-backed report. Review whether the recent notes are enough before drafting.",
      evidence:
        projectEvidence.length > 0
          ? projectEvidence.map((entry) => `${entryTypeLabel(entry.type)}: ${truncateText(entry.summary || entry.raw_content, 92)}`)
          : [`${activeProject.entry_count} total project entries`, "No recent reviewed notes surfaced in this view"],
      prompt: `Review report readiness for project "${activeProject.name}". Summarize available notes, missing source material, risky claims, and the next best report action.`,
      confidence: projectEvidence.length >= 3 ? "medium" : "low",
      approval: "local",
      target: { kind: "project", id: activeProject.id, name: activeProject.name }
    });
  }

  const evidenceGroup = findRelatedEvidenceGroup(entries);
  if (evidenceGroup.length >= 3) {
    const evidenceEntry = evidenceGroup[0];
    suggestions.push({
      id: `map-${evidenceEntry.id}`,
      kind: "knowledge_map",
      title: "Map a cluster of related notes",
      summary: "Multiple related notes may be easier to reason about spatially with questions and relationships around them.",
      evidence: [
        `${entryTypeLabel(evidenceEntry.type)}: ${truncateText(evidenceEntry.summary || evidenceEntry.raw_content, 110)}`,
        `${evidenceGroup.length} related notes`,
        evidenceEntry.topics.length ? `Topics: ${formatDisplayTags(evidenceEntry.topics.slice(0, 3))}` : "No topic tags"
      ],
      prompt: `Create a whiteboard thinking map around these related notes. Include known facts, open questions, relationships, missing context, and recommended next cards:\n\n${evidenceGroup.map((entry) => `- ${entry.summary || entry.raw_content}`).join("\n")}`,
      confidence: "medium",
      approval: "local",
      target: { kind: "whiteboard" }
    });
  }

  const toolSource = [...leads, ...entries].find((item) =>
    [item.summary, item.raw_content].join(" ").match(/code|bug|404|api|开发|编程|报错|实现|测试/i)
  );
  if (toolSource) {
    suggestions.push({
      id: `tool-${toolSource.id}`,
      kind: "tool",
      title: "Delegate technical investigation to Codex",
      summary: "This looks like code inspection, reproduction, or local implementation work, so SPA should package it as a tool prompt instead of only chatting.",
      evidence: [
        truncateText(toolSource.summary || toolSource.raw_content, 120),
        "Suggested tool: Codex/local code workspace",
        "Requires user approval before invoking external or workspace-changing action"
      ],
      prompt: `Codex task prompt:\n\nInspect the local SPA codebase for the issue described below. Reproduce if possible, make the smallest safe fix, update PRD/change log if the behavior changes, and run typecheck/build.\n\nContext:\n${toolSource.raw_content}`,
      confidence: "medium",
      approval: "approval_required",
      target: { kind: "agent", tab: "chat" }
    });
  }

  const reviewedIdea = threads.find((thread) => {
    if (thread.type !== "idea" || thread.status === "archived") return false;
    const text = [thread.title, thread.description, thread.problem, thread.classification_tags.join(" ")].join(" ").toLocaleLowerCase();
    return /group|merge|share|cloud|portal|pic|团队|协作|共享|合并/.test(text);
  });
  if (reviewedIdea) {
    suggestions.push({
      id: `merge-${reviewedIdea.id}`,
      kind: "merge_candidate",
      title: "Prepare a shareable merge candidate",
      summary: "Some local thinking may later be promoted into a group portal, but it needs privacy review and a clean summary first.",
      evidence: [
        `Idea: ${reviewedIdea.title}`,
        "Destination: future group/cloud portal",
        "External sharing requires explicit approval"
      ],
      prompt: `Prepare this as a possible group merge candidate. Separate private context from shareable facts, list source evidence, open questions, suggested group action, and privacy risks.`,
      confidence: "low",
      approval: "external_approval",
      target: { kind: "thread", id: reviewedIdea.id, threadType: reviewedIdea.type }
    });
  }

  return suggestions.slice(0, 3);
}

export default function App() {
  const isDesktopShell = typeof window !== "undefined" && Boolean(window.poa);
  const [language, setLanguage] = usePreferredLanguage();
  const t = useMemo(() => createTranslator(language), [language]);
  const [entries, setEntries] = useState<MemoryEntry[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [whiteboards, setWhiteboards] = useState<Whiteboard[]>([]);
  const [activeView, setActiveView] = useState<ViewKey>("inbox");
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>();
  const [selectedLeadId, setSelectedLeadId] = useState<string | undefined>();
  const [selectedThreadId, setSelectedThreadId] = useState<string | undefined>();
  const [selectedWhiteboardId, setSelectedWhiteboardId] = useState<string | undefined>();
  const [query, setQuery] = useState("");
  const [activeProject, setActiveProject] = useState<string | undefined>();
  const [activeAgentTab, setActiveAgentTab] = useState<AgentWorkspaceTab>("chat");
  const [settingsNavOpen, setSettingsNavOpen] = useState(false);
  const [inboxCreateOpen, setInboxCreateOpen] = useState(false);
  const [inboxDetailOpen, setInboxDetailOpen] = useState(false);
  const [knowledgeDetailOpen, setKnowledgeDetailOpen] = useState(false);
  const [apiBase, setApiBase] = useState("");
  const [loading, setLoading] = useState(true);
  const [suggestionScanLoading, setSuggestionScanLoading] = useState(false);
  const [scannedSuggestions, setScannedSuggestions] = useState<ProactiveSuggestion[] | undefined>();
  const [clipboardCandidate, setClipboardCandidate] = useState<ClipboardCaptureCandidate | undefined>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const captureRef = useRef<HTMLTextAreaElement>(null);
  const lastClipboardSignatureRef = useRef<string | undefined>(undefined);

  async function refresh() {
    setLoading(true);
    setError(undefined);
    try {
      const [nextEntries, nextLeads, nextThreads, nextProjects, nextWhiteboards] = await Promise.all([
        loadEntries(),
        loadLeads(),
        loadThreads(),
        loadProjects(),
        loadWhiteboards()
      ]);
      setEntries(nextEntries);
      setLeads(nextLeads);
      setThreads(nextThreads);
      setProjects(nextProjects);
      setWhiteboards(nextWhiteboards);
      setSelectedId((current) => current ?? nextEntries[0]?.id);
      setSelectedLeadId((current) => current ?? nextLeads[0]?.id);
      setSelectedThreadId((current) => current ?? nextThreads[0]?.id);
      setSelectedWhiteboardId((current) => {
        if (current && nextWhiteboards.some((board) => board.id === current)) return current;
        return nextWhiteboards[0]?.id;
      });
      setSelectedProjectId((current) => {
        const firstRealProject = nextProjects.find((project) => project.name !== "Inbox");
        const currentProject = nextProjects.find((project) => project.id === current);
        return currentProject && currentProject.name !== "Inbox" ? current : firstRealProject?.id;
      });
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : "Failed to load local memory.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    const refreshOnFocus = () => {
      if (!document.hidden) {
        void refresh();
        void checkClipboardCandidate();
      }
    };

    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);
    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, []);

  useEffect(() => {
    void getApiBase().then(setApiBase).catch(() => setApiBase("http://127.0.0.1:37621"));
  }, []);

  useEffect(() => {
    return window.poa?.onFocusCapture?.(() => {
      setActiveView("inbox");
      setInboxCreateOpen(true);
      setInboxDetailOpen(false);
      setKnowledgeDetailOpen(false);
      setActiveProject(undefined);
      window.setTimeout(() => captureRef.current?.focus(), 80);
      void checkClipboardCandidate();
    });
  }, []);

  useEffect(() => {
    if (activeView !== "inbox") {
      setInboxCreateOpen(false);
      setInboxDetailOpen(false);
    }
    if (!isKnowledgeDetailView(activeView)) {
      setKnowledgeDetailOpen(false);
    }
  }, [activeView]);

  useEffect(() => {
    return window.poa?.onClipboardCaptureShortcut?.(() => {
      void checkClipboardCandidate({ force: true });
    });
  }, []);

  useEffect(() => {
    const handleClipboardShortcut = (event: KeyboardEvent) => {
      if (event.key.toLocaleLowerCase() !== "v") return;
      if (!event.ctrlKey && !event.metaKey) return;
      if (event.altKey || event.shiftKey) return;
      event.preventDefault();
      void checkClipboardCandidate({ force: true });
    };

    window.addEventListener("keydown", handleClipboardShortcut, true);
    return () => window.removeEventListener("keydown", handleClipboardShortcut, true);
  }, []);

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      if (!window.poa?.readClipboardCandidate) return;
      event.preventDefault();
      void checkClipboardCandidate({ force: true });
    };

    window.addEventListener("paste", handlePaste, true);
    return () => window.removeEventListener("paste", handlePaste, true);
  }, []);

  const realProjects = useMemo(() => projects.filter((project) => project.name !== "Inbox"), [projects]);
  const activeSidebarProjects = useMemo(() => realProjects.filter((project) => project.status === "active"), [realProjects]);
  const localProactiveSuggestions = useMemo(
    () => buildProactiveSuggestions({ entries, leads, threads, projects: realProjects }),
    [entries, leads, realProjects, threads]
  );
  const suggestionScanSignature = useMemo(
    () => buildSuggestionScanSignature({ entries, leads, threads, projects: realProjects }),
    [entries, leads, realProjects, threads]
  );
  const proactiveSuggestions = scannedSuggestions ?? localProactiveSuggestions;

  async function runSuggestionScan(force = false, signature = suggestionScanSignature, surfaceError = false) {
    setSuggestionScanLoading(true);
    try {
      const result = await scanSuggestions({ force });
      setScannedSuggestions(result.suggestions);
      writeSuggestionScanCache({
        date: localDateKey(),
        signature,
        suggestions: result.suggestions
      });
    } catch (scanError) {
      const fallback = localProactiveSuggestions.slice(0, 3);
      setScannedSuggestions(fallback);
      writeSuggestionScanCache({
        date: localDateKey(),
        signature,
        suggestions: fallback
      });
      if (surfaceError) {
        setError(scanError instanceof Error ? scanError.message : "Suggestion scan failed.");
      }
    } finally {
      setSuggestionScanLoading(false);
    }
  }

  useEffect(() => {
    if (loading) return;
    const cached = readSuggestionScanCache();
    if (cached && cached.date === localDateKey() && cached.signature === suggestionScanSignature) {
      setScannedSuggestions(cached.suggestions);
      return;
    }
    void runSuggestionScan(false, suggestionScanSignature, false);
  }, [loading, suggestionScanSignature]);

  const searchPlaceholderKey = searchPlaceholderKeys[activeView];
  const searchPlaceholder = searchPlaceholderKey ? t(searchPlaceholderKey) : undefined;
  const pageCopy = viewCopy[activeView];
  const agentCopy = agentSurfaceCopy[activeAgentTab];
  const isKnowledgeDetailOpen = isKnowledgeDetailView(activeView) && knowledgeDetailOpen;
  const isInboxReturnMode = activeView === "inbox" && (inboxCreateOpen || inboxDetailOpen);
  const showBackToList = isInboxReturnMode || isKnowledgeDetailOpen;
  const showSearch =
    Boolean(searchPlaceholder) && !(activeView === "projects" && activeProject) && !isInboxReturnMode && !isKnowledgeDetailOpen;
  const workspaceTitle =
    activeProject ??
    (activeView === "agent"
      ? t(agentCopy.titleKey)
      : activeView === "inbox" && inboxCreateOpen
        ? t("common.newLeadNote")
        : activeView === "inbox" && inboxDetailOpen
          ? t("view.inboxDetail.title")
          : isKnowledgeDetailOpen
            ? knowledgeDetailTitle(activeView, t)
          : t(pageCopy.titleKey));
  const workspaceSubtitle =
    activeProject
      ? t("view.project.subtitle")
      : activeView === "agent"
        ? t(agentCopy.subtitleKey)
        : activeView === "inbox" && inboxCreateOpen
          ? t("view.inboxCreate.subtitle")
          : activeView === "inbox" && inboxDetailOpen
            ? t("view.inboxDetail.subtitle")
          : isKnowledgeDetailOpen
            ? knowledgeDetailSubtitle(activeView, t)
          : t(pageCopy.subtitleKey);

  const filteredEntries = useMemo(() => {
    const queryText = activeView === "evidence" || activeView === "archive" ? query.trim().toLocaleLowerCase() : "";

    return entries.filter((entry) => {
      if (activeProject && entry.project !== activeProject) return false;
      if (activeView === "evidence" && !isEvidenceEntry(entry)) return false;
      if (activeView === "ideas" && entry.type !== "idea") return false;
      if (activeView === "gaps" && entry.type !== "gap") return false;
      if (activeView === "archive" && entry.status !== "archived") return false;
      if (activeView !== "archive" && entry.status === "archived") return false;
      if (!queryText) return true;

      const haystack = [entry.raw_content, entry.summary, entry.project, entry.type, entry.status, ...entry.topics]
        .join(" ")
        .toLocaleLowerCase();
      return haystack.includes(queryText);
    });
  }, [activeProject, activeView, entries, query]);

  const filteredProjects = useMemo(() => {
    const queryText = activeView === "projects" ? query.trim().toLocaleLowerCase() : "";
    return realProjects.filter((project) => {
      if (activeView === "projects" && activeProject && project.name !== activeProject) return false;
      if (!queryText) return true;
      return [project.name, project.description, project.status].join(" ").toLocaleLowerCase().includes(queryText);
    });
  }, [activeProject, activeView, query, realProjects]);

  const filteredLeads = useMemo(() => {
    const queryText = activeView === "inbox" ? query.trim().toLocaleLowerCase() : "";
    return leads.filter((lead) => {
      if (activeView === "inbox" && lead.status === "archived") return false;
      if (!queryText) return true;
      return [lead.raw_content, lead.summary, lead.source, lead.status, ...lead.knowledge_tags, ...lead.classification_tags]
        .join(" ")
        .toLocaleLowerCase()
        .includes(queryText);
    });
  }, [activeView, leads, query]);

  const filteredThreads = useMemo(() => {
    const queryText = activeView === "ideas" || activeView === "gaps" ? query.trim().toLocaleLowerCase() : "";
    const viewType = activeView === "ideas" ? "idea" : activeView === "gaps" ? "gap" : undefined;
    return threads.filter((thread) => {
      if (viewType && thread.type !== viewType) return false;
      if (thread.status === "archived") return false;
      if (!queryText) return true;
      return [
        thread.title,
        thread.description,
        thread.problem,
        thread.question,
        thread.answer,
        thread.status,
        ...thread.knowledge_tags,
        ...thread.classification_tags
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(queryText);
    });
  }, [activeView, query, threads]);

  const selectedEntry = filteredEntries.find((entry) => entry.id === selectedId) ?? filteredEntries[0];
  const selectedProject = realProjects.find((project) => project.id === selectedProjectId);
  const selectedLead = filteredLeads.find((lead) => lead.id === selectedLeadId) ?? filteredLeads[0];
  const selectedThread = filteredThreads.find((thread) => thread.id === selectedThreadId) ?? filteredThreads[0];
  const selectedWhiteboard = whiteboards.find((board) => board.id === selectedWhiteboardId) ?? whiteboards[0];
  const listGridClassName =
    activeView === "projects" && selectedProject ? "content-grid project-workspace-grid" : listFirstGridClass(activeView);

  async function handleCreateLead(input: LeadCaptureFormState) {
    setSaving(true);
    setError(undefined);
    try {
      const lead = await createLead({
        content: input.content,
        source: input.source || "manual",
        knowledge_tags: splitTopics(input.knowledgeTags),
        classification_tags: splitTopics(input.classificationTags)
      });
      setSelectedLeadId(lead.id);
      setActiveView("inbox");
      setInboxCreateOpen(false);
      setInboxDetailOpen(false);
      setKnowledgeDetailOpen(false);
      await refresh();
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : "Create lead failed.");
    } finally {
      setSaving(false);
    }
  }

  async function checkClipboardCandidate(options: { force?: boolean } = {}) {
    if (!window.poa?.readClipboardCandidate) return;
    try {
      const candidate = await window.poa.readClipboardCandidate();
      if (!candidate) return;
      if (!options.force && candidate.signature === lastClipboardSignatureRef.current) return;
      if (!options.force && window.localStorage.getItem(clipboardDismissedKey(candidate.signature))) return;
      lastClipboardSignatureRef.current = candidate.signature;
      setClipboardCandidate(candidate);
    } catch {
      // Clipboard preview is opportunistic; failing to read it should never block the app.
    }
  }

  function dismissClipboardCandidate() {
    if (clipboardCandidate) {
      window.localStorage.setItem(clipboardDismissedKey(clipboardCandidate.signature), "1");
      lastClipboardSignatureRef.current = clipboardCandidate.signature;
    }
    setClipboardCandidate(undefined);
  }

  async function acceptClipboardCandidate() {
    if (!clipboardCandidate) return;
    setSaving(true);
    setError(undefined);
    try {
      const judge = await safeJudgeClipboard(clipboardCandidate);
      const baseMeta = {
        capture_surface: "app_open_clipboard_prompt",
        clipboard_signature: clipboardCandidate.signature,
        ai_judge: clipboardJudgeMeta(judge)
      };
      const lead =
        clipboardCandidate.kind === "image"
          ? await createImageLead({
              content_base64: clipboardCandidate.dataUrl,
              filename: `clipboard-screenshot-${Date.now()}.png`,
              caption: judge.title,
              summary: judge.summary,
              source: "clipboard:image",
              knowledge_tags: mergeClipboardTags(judge.knowledge_tags, clipboardCaptureTags(clipboardCandidate.kind)),
              classification_tags: judge.classification_tags,
              meta: {
                ...baseMeta,
                clipboard_mime_type: clipboardCandidate.mimeType,
                width: clipboardCandidate.width,
                height: clipboardCandidate.height
              }
            })
          : await createLead({
              content: clipboardCaptureContent(clipboardCandidate),
              source: clipboardCaptureSource(clipboardCandidate.kind),
              summary: judge.summary,
              knowledge_tags: mergeClipboardTags(judge.knowledge_tags, clipboardCaptureTags(clipboardCandidate.kind)),
              classification_tags: judge.classification_tags,
              meta: {
                ...baseMeta,
                modality: clipboardCandidate.kind,
                ...(clipboardCandidate.kind === "document"
                  ? {
                      reference_type: "local_document",
                      document_reference: {
                        kind: "local_file",
                        filename: clipboardCandidate.filename,
                        path: clipboardCandidate.path
                      }
                    }
                  : {})
              }
            });
      window.localStorage.setItem(clipboardDismissedKey(clipboardCandidate.signature), "1");
      lastClipboardSignatureRef.current = clipboardCandidate.signature;
      setClipboardCandidate(undefined);
      setSelectedLeadId(lead.id);
      setActiveView("inbox");
      setInboxCreateOpen(false);
      setInboxDetailOpen(false);
      setKnowledgeDetailOpen(false);
      setActiveProject(undefined);
      await refresh();
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : "Import clipboard to Inbox failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEntry(entry: MemoryEntry) {
    setSaving(true);
    setError(undefined);
    try {
      const updated = await updateEntry(entry.id, {
        raw_content: entry.raw_content,
        summary: entry.summary,
        project: entry.project,
        source: entry.source,
        type: entry.type,
        status: entry.status,
        topics: entry.topics
      });
      setEntries((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      await refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveLead(lead: Lead) {
    setSaving(true);
    setError(undefined);
    try {
      const updated = await updateLead(lead.id, {
        raw_content: lead.raw_content,
        summary: lead.summary,
        source: lead.source,
        status: lead.status,
        knowledge_tags: lead.knowledge_tags,
        classification_tags: lead.classification_tags,
        meta: lead.meta
      });
      setLeads((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      await refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Save lead failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleProcessLead(lead: Lead) {
    setSaving(true);
    setError(undefined);
    try {
      const result = await processLead(lead.id);
      setSelectedLeadId(result.lead.id);
      setSelectedThreadId(result.threads[0]?.id);
      await refresh();
      if (result.threads[0]) {
        setActiveView(result.threads[0].type === "gap" ? "gaps" : "ideas");
        setKnowledgeDetailOpen(true);
      } else if (result.entries[0]) {
        setSelectedId(result.entries[0].id);
        setActiveView("evidence");
        setKnowledgeDetailOpen(true);
      }
    } catch (processError) {
      setError(processError instanceof Error ? processError.message : "Process lead failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveThread(thread: Thread) {
    setSaving(true);
    setError(undefined);
    try {
      const updated = await updateThread(thread.id, {
        title: thread.title,
        description: thread.description,
        problem: thread.problem,
        question: thread.question,
        answer: thread.answer,
        status: thread.status,
        knowledge_tags: thread.knowledge_tags,
        classification_tags: thread.classification_tags,
        meta: thread.meta
      });
      setThreads((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      await refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Save thread failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateProject(input: ProjectInput) {
    setSaving(true);
    setError(undefined);
    try {
      const project = await createProject(input);
      setSelectedProjectId(project.id);
      setActiveProject(project.name);
      await refresh();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Create project failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveProject(id: string, input: ProjectInput) {
    setSaving(true);
    setError(undefined);
    try {
      const project = await updateProject(id, input);
      setSelectedProjectId(project.id);
      setActiveProject(project.name);
      await refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Save project failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProject(project: Project) {
    const confirmed = window.confirm(`Delete project "${project.name}"? Existing entries will keep their memory and lose this project context.`);
    if (!confirmed) return;

    setSaving(true);
    setError(undefined);
    try {
      await deleteProject(project.id);
      setSelectedProjectId(undefined);
      setActiveProject(undefined);
      await refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Delete project failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateWhiteboard(input: { title?: string; folder_path?: string; project?: string | null; canvas?: WhiteboardCanvas } = {}) {
    setSaving(true);
    setError(undefined);
    try {
      const board = await createWhiteboard({
        title: input.title || "Untitled whiteboard",
        folder_path: input.folder_path,
        project: input.project ?? activeProject ?? "",
        canvas: input.canvas
      });
      setWhiteboards((current) => upsertWhiteboard(current, board));
      setSelectedWhiteboardId(board.id);
      setActiveView("whiteboard");
      setQuery("");
      await refresh();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Create whiteboard failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveWhiteboard(board: Whiteboard) {
    setSaving(true);
    setError(undefined);
    try {
      const updated = await updateWhiteboard(board.id, {
        title: board.title,
        description: board.description,
        folder_path: board.folder_path,
        project: board.project,
        status: board.status,
        canvas: board.canvas
      });
      setWhiteboards((current) => upsertWhiteboard(current, updated));
      setSelectedWhiteboardId(updated.id);
      await refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Save whiteboard failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteWhiteboard(board: Whiteboard) {
    const confirmed = window.confirm(`Delete whiteboard "${board.title}"?`);
    if (!confirmed) return;

    setSaving(true);
    setError(undefined);
    try {
      await deleteWhiteboard(board.id);
      setWhiteboards((current) => current.filter((item) => item.id !== board.id));
      setSelectedWhiteboardId((current) => (current === board.id ? undefined : current));
      await refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Delete whiteboard failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleExportWhiteboard(board: Whiteboard) {
    setError(undefined);
    try {
      downloadTextExport(await exportWhiteboard(board.id));
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "Export whiteboard failed.");
    }
  }

  function selectProject(project: Project | undefined) {
    setActiveProject(project?.name);
    setSelectedProjectId(project?.id);
    setActiveView("projects");
    setKnowledgeDetailOpen(false);
    setQuery("");
  }

  function openSuggestionTarget(target: SuggestionTarget) {
    if (target.kind === "lead") {
      setSelectedLeadId(target.id);
      setActiveView("inbox");
      setInboxCreateOpen(false);
      setInboxDetailOpen(true);
      setKnowledgeDetailOpen(false);
      setActiveProject(undefined);
      setQuery("");
      return;
    }
    if (target.kind === "thread") {
      setSelectedThreadId(target.id);
      setActiveView(target.threadType === "gap" ? "gaps" : "ideas");
      setKnowledgeDetailOpen(true);
      setActiveProject(undefined);
      setQuery("");
      return;
    }
    if (target.kind === "project") {
      setSelectedProjectId(target.id);
      setActiveProject(target.name);
      setActiveView("projects");
      setKnowledgeDetailOpen(false);
      setQuery("");
      return;
    }
    if (target.kind === "whiteboard") {
      setActiveView("whiteboard");
      setActiveProject(undefined);
      setKnowledgeDetailOpen(false);
      setQuery("");
      return;
    }
    setActiveView("agent");
    setActiveAgentTab(target.tab);
    if (isAgentSettingsTab(target.tab)) setSettingsNavOpen(true);
    setActiveProject(undefined);
    setKnowledgeDetailOpen(false);
    setQuery("");
  }

  async function handleTopbarRefresh() {
    await refresh();
    if (activeView === "agent" && activeAgentTab === "suggestions") {
      await runSuggestionScan(true, suggestionScanSignature, true);
    }
  }

  function returnToCurrentList() {
    if (activeView === "inbox") {
      setInboxCreateOpen(false);
      setInboxDetailOpen(false);
      return;
    }
    if (isKnowledgeDetailView(activeView)) {
      setKnowledgeDetailOpen(false);
    }
  }

  function renderAgentMainNavButton(tab: (typeof agentMainTabs)[number]) {
    const TabIcon = tab.icon;
    const isActiveAgentItem = activeView === "agent" && activeAgentTab === tab.key;
    const label = t(tab.labelKey);
    return (
      <button
        className={isActiveAgentItem ? "nav-item active" : "nav-item"}
        key={tab.key}
        type="button"
        onClick={() => {
          setActiveView("agent");
          setActiveAgentTab(tab.key);
          setSettingsNavOpen(false);
          setActiveProject(undefined);
          setKnowledgeDetailOpen(false);
          setQuery("");
        }}
        title={label}
      >
        <TabIcon size={17} />
        <span>{label}</span>
        {tab.key === "suggestions" && proactiveSuggestions.length > 0 ? <b className="nav-sub-count">{proactiveSuggestions.length}</b> : null}
      </button>
    );
  }

  return (
    <div className={isDesktopShell ? "app-shell desktop-shell" : "app-shell"}>
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-mark" src={spaDoctorIcon} alt="" />
          <div>
            <strong>SPA</strong>
            <span>{loading ? t("brand.syncing") : t("brand.tagline")}</span>
          </div>
        </div>

        <nav className="nav-list">
          {navSections.map((section) => (
            <div className={section.className ? `nav-section ${section.className}` : "nav-section"} key={section.key}>
              <div className="nav-section-title">{t(section.titleKey)}</div>
              {section.items.map((view) => {
                const Icon = view.icon;
                const label = t(view.labelKey);
                if (view.key === "projects") {
                  const projectsOpen = activeView === "projects";
                  return (
                    <div className="nav-project-group" key={view.key}>
                      <button
                        className={projectsOpen ? "nav-item active" : "nav-item"}
                        type="button"
                        onClick={() => {
                          setActiveView("projects");
                          setSelectedProjectId(undefined);
                          setActiveProject(undefined);
                          setKnowledgeDetailOpen(false);
                          setQuery("");
                        }}
                        title={label}
                      >
                        <Icon size={17} />
                        <span>{label}</span>
                        <ChevronDown className={projectsOpen ? "nav-caret open" : "nav-caret"} size={15} />
                      </button>

                      {projectsOpen ? (
                        <div className="nav-project-list">
                          {activeSidebarProjects.map((project) => (
                            <button
                              className={activeProject === project.name ? "project-chip active" : "project-chip"}
                              key={project.id}
                              onClick={() => selectProject(project)}
                              title={project.name}
                              type="button"
                            >
                              <span>{project.name}</span>
                              <b>{project.entry_count}</b>
                            </button>
                          ))}
                          {activeSidebarProjects.length === 0 ? <div className="nav-project-empty">{t("common.noActiveProjects")}</div> : null}
                        </div>
                      ) : null}
                    </div>
                  );
                }
                return (
                  <button
                    key={view.key}
                    className={activeView === view.key ? "nav-item active" : "nav-item"}
                    type="button"
                    onClick={() => {
                      setActiveView(view.key);
                      if (view.key === "inbox") {
                        setInboxCreateOpen(false);
                        setInboxDetailOpen(false);
                      }
                      setKnowledgeDetailOpen(false);
                      if (view.key !== "projects") setActiveProject(undefined);
                      setQuery("");
                    }}
                    title={label}
                  >
                    <Icon size={17} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          ))}
          <div className="nav-section agent-tools">
            <div className="nav-section-title">{t("nav.section.agent")}</div>
            <div className="nav-agent-flat-list">
              {agentMainTabs.slice(0, 1).map(renderAgentMainNavButton)}
              <div className="nav-agent-settings-group">
                <button
                  className={activeView === "agent" && isAgentSettingsTab(activeAgentTab) ? "nav-item active" : "nav-item"}
                  type="button"
                  onClick={() => {
                    setActiveView("agent");
                    if (!isAgentSettingsTab(activeAgentTab)) setActiveAgentTab("brain");
                    setSettingsNavOpen((current) => !current);
                    setActiveProject(undefined);
                    setKnowledgeDetailOpen(false);
                    setQuery("");
                  }}
                  title={t("nav.settings")}
                >
                  <Settings size={17} />
                  <span>{t("nav.settings")}</span>
                  <ChevronDown className={settingsNavOpen ? "nav-caret open" : "nav-caret"} size={15} />
                </button>
                {settingsNavOpen ? (
                  <div className="nav-agent-list">
                    {agentSettingsTabs.map((tab) => {
                      const TabIcon = tab.icon;
                      const isActiveAgentItem = activeView === "agent" && activeAgentTab === tab.key;
                      const label = t(tab.labelKey);
                      return (
                        <button
                          className={isActiveAgentItem ? "nav-agent-item active" : "nav-agent-item"}
                          key={tab.key}
                          type="button"
                          onClick={() => {
                            setActiveView("agent");
                            setActiveAgentTab(tab.key);
                            setSettingsNavOpen(true);
                            setActiveProject(undefined);
                            setKnowledgeDetailOpen(false);
                            setQuery("");
                          }}
                          title={label}
                        >
                          <TabIcon size={15} />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
              {agentMainTabs.slice(1).map(renderAgentMainNavButton)}
            </div>
          </div>
        </nav>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <h1>{workspaceTitle}</h1>
            <p className="view-subtitle">{workspaceSubtitle}</p>
          </div>
          <div className="topbar-actions">
            {showBackToList ? (
              <button className="mini-button" type="button" onClick={returnToCurrentList}>
                <ArrowLeft size={16} />
                <span>{activeView === "inbox" ? t("common.backToInbox") : t("common.backToList")}</span>
              </button>
            ) : activeView === "inbox" ? (
              <button
                className="primary-button"
                type="button"
                onClick={() => {
                  setInboxCreateOpen(true);
                  setInboxDetailOpen(false);
                  setKnowledgeDetailOpen(false);
                  window.setTimeout(() => captureRef.current?.focus(), 80);
                }}
              >
                <Plus size={16} />
                <span>{t("common.newLeadNote")}</span>
              </button>
            ) : null}
            {showSearch ? (
              <div className="search-box">
                <Search size={16} />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} />
              </div>
            ) : null}
            <label className="language-selector" aria-label={t("language.selectorLabel")}>
              <span>{t("language.label")}</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value as LanguageCode)}>
                {languageOptions.map((option) => (
                  <option value={option.code} key={option.code}>
                    {t(languageLabelKey(option.code))}
                  </option>
                ))}
              </select>
            </label>
            <button className="icon-button" type="button" title={t("common.refresh")} onClick={() => void handleTopbarRefresh()}>
              {loading || suggestionScanLoading ? <Loader2 size={17} className="spin" /> : <RefreshCw size={17} />}
            </button>
          </div>
        </header>

        {error ? <div className="error-banner">{error}</div> : null}

        {activeView === "inbox" && inboxCreateOpen ? (
          <LeadCreatePage
            refElement={captureRef}
            disabled={saving}
            t={t}
            onSubmit={handleCreateLead}
          />
        ) : activeView === "inbox" && inboxDetailOpen ? (
          <section className="detail-pane detail-page inbox-detail-page">
            {selectedLead ? (
              <LeadPanel
                lead={selectedLead}
                threads={threads.filter((thread) => thread.lead_id === selectedLead.id)}
                entries={entries}
                disabled={saving}
                onSave={handleSaveLead}
                onProcess={handleProcessLead}
                apiBase={apiBase}
                t={t}
              />
            ) : (
              <div className="empty-detail">
                <Inbox size={28} />
                <span>{t("common.selectLead")}</span>
              </div>
            )}
          </section>
        ) : activeView === "evidence" && isKnowledgeDetailOpen ? (
          <section className="detail-pane detail-page note-detail-page">
            {selectedEntry ? (
              <EntryDetail entry={selectedEntry} disabled={saving} onSave={handleSaveEntry} t={t} />
            ) : (
              <div className="empty-detail">
                <Pencil size={28} />
                <span>{t("common.selectNote")}</span>
              </div>
            )}
          </section>
        ) : (activeView === "ideas" || activeView === "gaps") && isKnowledgeDetailOpen ? (
          <section className={`detail-pane detail-page thread-detail-page ${activeView === "ideas" ? "idea-detail-page" : "gap-detail-page"}`}>
            {selectedThread ? (
              <ThreadPanel
                thread={selectedThread}
                sourceLead={selectedThread.lead_id ? leads.find((lead) => lead.id === selectedThread.lead_id) : undefined}
                disabled={saving}
                onSave={handleSaveThread}
              />
            ) : (
              <div className="empty-detail">
                {activeView === "gaps" ? <CircleAlert size={28} /> : <Lightbulb size={28} />}
                <span>{t("common.selectThread")}</span>
              </div>
            )}
          </section>
        ) : activeView === "agent" ? (
          <AgentWorkspace
            activeTab={activeAgentTab}
            entries={entries}
            leads={leads}
            projects={realProjects}
            suggestions={proactiveSuggestions}
            threads={threads}
            onOpenTarget={openSuggestionTarget}
            onSelectTab={setActiveAgentTab}
            t={t}
          />
        ) : activeView === "whiteboard" ? (
          <WhiteboardPanel
            whiteboards={whiteboards}
            selectedBoard={selectedWhiteboard}
            entries={entries}
            leads={leads}
            threads={threads}
            projects={realProjects}
            disabled={saving}
            onCreate={handleCreateWhiteboard}
            onSelect={setSelectedWhiteboardId}
            onSave={handleSaveWhiteboard}
            onDelete={handleDeleteWhiteboard}
            onExport={handleExportWhiteboard}
            t={t}
          />
        ) : activeView === "projects" && activeProject && selectedProject ? (
          <section className="project-workspace-shell">
            <ProjectWorkspace
              project={selectedProject}
              disabled={saving}
              entries={entries}
              leads={leads}
              threads={threads}
              onCreate={handleCreateProject}
              onSave={handleSaveProject}
              onDelete={handleDeleteProject}
            />
          </section>
        ) : (
          <section className={listGridClassName}>
          <div className={activeView === "inbox" ? "list-pane inbox-mail-pane" : isKnowledgeDetailView(activeView) ? "list-pane list-first-pane" : "list-pane"}>
            <div className="pane-header">
              <div>
                <strong>{listCount(activeView, filteredProjects.length, filteredLeads.length, filteredThreads.length, filteredEntries.length)}</strong>
                <span>{listLabel(activeView, t)}</span>
              </div>
              {activeView === "projects" ? (
                <button
                  className="mini-button"
                  type="button"
                  onClick={() => {
                    setSelectedProjectId(undefined);
                    setActiveProject(undefined);
                  }}
                >
                  <Plus size={15} />
                  <span>{t("common.new")}</span>
                </button>
              ) : (
                <Tags size={17} />
              )}
            </div>
            <div className={activeView === "inbox" ? "gmail-lead-list" : activeView === "projects" ? "project-list" : "entry-list"}>
              {activeView === "projects" ? (
                <>
                  {filteredProjects.map((project) => (
                    <button
                      className={selectedProject?.id === project.id ? "project-row active" : "project-row"}
                      key={project.id}
                      type="button"
                      onClick={() => {
                        setSelectedProjectId(project.id);
                        setActiveProject(project.name);
                      }}
                    >
                      <div className="entry-row-top">
                        <span className={`project-status status-${project.status}`}>{projectStatusLabel(project.status, t)}</span>
                        <time>{project.latest_entry_at ? formatShortDate(project.latest_entry_at) : t("common.noEntries")}</time>
                      </div>
                      <strong>{project.name}</strong>
                      <p>{project.description || t("common.noDescription")}</p>
                      <div className="entry-row-bottom">
                        <span>{t("project.entries")}: {project.entry_count}</span>
                      </div>
                    </button>
                  ))}
                  {filteredProjects.length === 0 ? (
                    <div className="empty-state">
                      <ClipboardList size={28} />
                      <span>{t("common.noProjects")}</span>
                    </div>
                  ) : null}
                </>
              ) : activeView === "inbox" ? (
                <>
                  {filteredLeads.map((lead) => (
                    <button
                      className={inboxDetailOpen && selectedLead?.id === lead.id ? "gmail-lead-row active" : "gmail-lead-row"}
                      key={lead.id}
                      type="button"
                      onClick={() => {
                        setSelectedLeadId(lead.id);
                        setInboxCreateOpen(false);
                        setInboxDetailOpen(true);
                        setKnowledgeDetailOpen(false);
                      }}
                    >
                      <div className="gmail-lead-sender">
                        <span className={`gmail-source-dot source-${leadSourceKind(lead)}`} aria-hidden="true" />
                        <strong>{leadSenderLabel(lead)}</strong>
                      </div>
                      <div className="gmail-lead-content">
                        <div className="gmail-lead-message">
                          <strong>{lead.summary || t("common.untitledLead")}</strong>
                          <span>{leadRowPreview(lead)}</span>
                        </div>
                        <div className="gmail-lead-tags">
                          {getLeadImageAsset(lead) ? <span>image</span> : null}
                          {displayTagValues([...lead.classification_tags, ...lead.knowledge_tags]).slice(0, 4).map((tag) => (
                            <span key={tag}>{displayTagValue(tag)}</span>
                          ))}
                        </div>
                      </div>
                      <div className="gmail-lead-side">
                        <time>{formatShortDate(lead.created_at)}</time>
                        <span className={`status-dot status-${lead.status}`}>{leadStatusLabel(lead.status, t)}</span>
                      </div>
                    </button>
                  ))}
                  {filteredLeads.length === 0 ? (
                    <div className="empty-state">
                      <Inbox size={28} />
                      <span>{t("common.noLeads")}</span>
                    </div>
                  ) : null}
                </>
              ) : activeView === "ideas" || activeView === "gaps" ? (
                <>
                  {filteredThreads.map((thread) => (
                    <button
                      className={knowledgeDetailOpen && selectedThread?.id === thread.id ? "entry-row active" : "entry-row"}
                      key={thread.id}
                      type="button"
                      onClick={() => {
                        setSelectedThreadId(thread.id);
                        setKnowledgeDetailOpen(true);
                      }}
                    >
                      <div className="entry-row-top">
                        <span className={`type-pill type-${thread.type}`}>{thread.type === "gap" ? t("type.gap") : t("type.idea")}</span>
                        <time>{formatShortDate(thread.updated_at)}</time>
                      </div>
                      <strong>{thread.title}</strong>
                      <p className="row-description">{thread.type === "gap" ? thread.question || thread.description : thread.problem || thread.description}</p>
                      <div className="entry-row-bottom">
                        <span>{thread.classification_tags[0] ?? "Unclassified"}</span>
                        <span className={`status-dot status-${thread.status}`}>{threadStatusLabel(thread.status, t)}</span>
                      </div>
                    </button>
                  ))}
                  {filteredThreads.length === 0 ? (
                    <div className="empty-state">
                      {activeView === "gaps" ? <CircleAlert size={28} /> : <Lightbulb size={28} />}
                      <span>{activeView === "gaps" ? t("view.gaps.title") : t("view.ideas.title")}: 0</span>
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  {filteredEntries.map((entry) => (
                    <button
                      className={activeView === "evidence" && knowledgeDetailOpen && selectedEntry?.id === entry.id ? "entry-row active" : "entry-row"}
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(entry.id);
                        if (activeView === "evidence") setKnowledgeDetailOpen(true);
                      }}
                    >
                      <div className="entry-row-top">
                        <span className={`type-pill type-${entry.type}`}>{entryTypeLabel(entry.type, t)}</span>
                        <time>{formatShortDate(entry.created_at)}</time>
                      </div>
                      <strong>{entry.summary}</strong>
                      <div className="entry-row-bottom">
                        <span>{entry.project}</span>
                        <span className={`status-dot status-${entry.status}`}>{entryStatusLabel(entry.status, t)}</span>
                      </div>
                    </button>
                  ))}
                  {filteredEntries.length === 0 ? (
                    <div className="empty-state">
                      <Database size={28} />
                      <span>{t("common.noEntries")}</span>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>

          {activeView === "projects" || activeView === "archive" ? (
          <div className="detail-pane">
            {activeView === "projects" ? (
              selectedProjectId && selectedProject ? (
                <ProjectWorkspace
                  project={selectedProject}
                  disabled={saving}
                  entries={entries}
                  leads={leads}
                  threads={threads}
                  onCreate={handleCreateProject}
                  onSave={handleSaveProject}
                  onDelete={handleDeleteProject}
                />
              ) : (
                <ProjectPanel
                  disabled={saving}
                  onCreate={handleCreateProject}
                  onSave={handleSaveProject}
                  onDelete={handleDeleteProject}
                  showAccess={false}
                />
              )
            ) : selectedEntry ? (
              <EntryDetail entry={selectedEntry} disabled={saving} onSave={handleSaveEntry} t={t} />
            ) : (
              <div className="empty-detail">
                <Pencil size={28} />
                <span>{t("common.selectEntry")}</span>
              </div>
            )}
          </div>
          ) : null}
        </section>
        )}
      </main>
      {clipboardCandidate ? (
        <ClipboardCapturePrompt
          candidate={clipboardCandidate}
          disabled={saving}
          onAccept={() => void acceptClipboardCandidate()}
          onDismiss={dismissClipboardCandidate}
          t={t}
        />
      ) : null}
    </div>
  );
}

type WhiteboardKnowledgeItem = {
  key: string;
  source: WhiteboardSourceRef;
  cardType: WhiteboardCard["type"];
  label: string;
};

type WhiteboardDragState =
  | {
      kind: "card";
      id: string;
      clientX: number;
      clientY: number;
      startX: number;
      startY: number;
    }
  | {
      kind: "pan";
      clientX: number;
      clientY: number;
      startX: number;
      startY: number;
    };

type WhiteboardFolderNode = {
  name: string;
  path: string;
  boards: Whiteboard[];
  children: WhiteboardFolderNode[];
};

function WhiteboardPanel({
  whiteboards,
  selectedBoard,
  entries,
  leads,
  threads,
  projects,
  disabled,
  onCreate,
  onSelect,
  onSave,
  onDelete,
  onExport,
  t
}: {
  whiteboards: Whiteboard[];
  selectedBoard?: Whiteboard;
  entries: MemoryEntry[];
  leads: Lead[];
  threads: Thread[];
  projects: Project[];
  disabled: boolean;
  onCreate: (input?: { title?: string; folder_path?: string; project?: string | null; canvas?: WhiteboardCanvas }) => Promise<void>;
  onSelect: (id: string) => void;
  onSave: (board: Whiteboard) => Promise<void>;
  onDelete: (board: Whiteboard) => Promise<void>;
  onExport: (board: Whiteboard) => Promise<void>;
  t: Translator;
}) {
  const [draft, setDraft] = useState<Whiteboard | undefined>(selectedBoard);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [boardQuery, setBoardQuery] = useState("");
  const [activeFolderPath, setActiveFolderPath] = useState(selectedBoard?.folder_path ?? "Myworks");
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [dragState, setDragState] = useState<WhiteboardDragState | undefined>();
  const [editingCardId, setEditingCardId] = useState<string | undefined>();
  const [renamingTabId, setRenamingTabId] = useState<string | undefined>();
  const canvasRef = useRef<HTMLDivElement>(null);
  const tabTitleInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | undefined>(undefined);
  const latestDraftRef = useRef<Whiteboard | undefined>(selectedBoard);
  const savedSnapshotRef = useRef("");
  const cardInteractionRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    setDraft(selectedBoard);
    setDirty(false);
    setSaveState("saved");
    setSelectedCardIds([]);
    setDragState(undefined);
    setEditingCardId(undefined);
    setRenamingTabId(undefined);
    latestDraftRef.current = selectedBoard;
    savedSnapshotRef.current = selectedBoard ? serializeWhiteboardForSave(selectedBoard) : "";
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    if (selectedBoard?.folder_path) setActiveFolderPath(selectedBoard.folder_path);
  }, [selectedBoard?.id]);

  useEffect(() => {
    latestDraftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    if (!renamingTabId) return;
    const focusTimer = window.setTimeout(() => {
      tabTitleInputRef.current?.focus();
      tabTitleInputRef.current?.select();
    }, 0);
    return () => window.clearTimeout(focusTimer);
  }, [renamingTabId, draft?.id]);

  useEffect(() => {
    if (!dirty || !draft || editingCardId) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void saveWhiteboardDraft();
    }, 850);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [dirty, draft, editingCardId]);

  const filteredBoards = useMemo(() => {
    const text = boardQuery.trim().toLocaleLowerCase();
    if (!text) return whiteboards;
    return whiteboards.filter((board) =>
      [board.title, board.description, board.folder_path, board.project].join(" ").toLocaleLowerCase().includes(text)
    );
  }, [boardQuery, whiteboards]);

  const folderTree = useMemo(() => buildWhiteboardFolderTree(filteredBoards), [filteredBoards]);
  const tabBoards = useMemo(() => {
    const activeFolderBoards = whiteboards.filter((board) => board.folder_path === (draft?.folder_path ?? activeFolderPath)).slice(0, 7);
    if (!draft || activeFolderBoards.some((board) => board.id === draft.id)) return activeFolderBoards;
    return [draft, ...activeFolderBoards].slice(0, 8);
  }, [activeFolderPath, draft, whiteboards]);

  const knowledgeCount = entries.length + leads.length + threads.length;

  const selectedCard = useMemo(() => {
    if (!draft) return undefined;
    const latestId = selectedCardIds[selectedCardIds.length - 1];
    return draft.canvas.cards.find((card) => card.id === latestId);
  }, [draft, selectedCardIds]);

  function editDraft(updater: (current: Whiteboard) => Whiteboard) {
    setDraft((current) => {
      if (!current) return current;
      setDirty(true);
      setSaveState("dirty");
      return updater(current);
    });
  }

  function editCanvas(updater: (canvas: WhiteboardCanvas) => WhiteboardCanvas) {
    editDraft((current) => ({
      ...current,
      canvas: updater(current.canvas)
    }));
  }

  function addCard(
    type: WhiteboardCard["type"],
    title: string,
    content = "",
    source?: WhiteboardSourceRef,
    position?: { x: number; y: number }
  ) {
    if (!draft) return;
    const cardWidth = type === "question" ? 340 : 360;
    const cardHeight = type === "question" ? 160 : 132;
    const nextPosition = position ?? visibleWhiteboardCardPosition(cardWidth, cardHeight);
    const card: WhiteboardCard = {
      id: crypto.randomUUID(),
      type,
      x: nextPosition.x,
      y: nextPosition.y,
      width: cardWidth,
      height: cardHeight,
      title,
      content,
      source,
      color: type === "question" ? "#fff4d6" : source ? "#eef7f1" : "#fffef9",
      generated: false,
      reviewed: false,
      meta: source || content.trim() ? {} : { transient: true }
    };
    editCanvas((canvas) => ({ ...canvas, cards: [...canvas.cards, card] }));
    setSelectedCardIds([card.id]);
    setEditingCardId(card.id);
  }

  function addNoteAt(position?: { x: number; y: number }) {
    addCard("text", "Untitled note", "", undefined, position);
  }

  function visibleWhiteboardCardPosition(width: number, height: number): { x: number; y: number } {
    if (!draft || !canvasRef.current) return { x: 160, y: 140 };
    const rect = canvasRef.current.getBoundingClientRect();
    const zoom = draft.canvas.viewport.zoom || 1;
    const cascade = (draft.canvas.cards.length % 4) * 18;
    return {
      x: Math.round((rect.width / 2 - draft.canvas.viewport.x) / zoom - width / 2 + cascade),
      y: Math.round((rect.height / 2 - draft.canvas.viewport.y) / zoom - height / 2 + cascade)
    };
  }

  function addKnowledgeCard(item: WhiteboardKnowledgeItem) {
    addCard(item.cardType, item.source.title, item.source.excerpt, item.source);
  }

  function addGroup() {
    if (!draft) return;
    const position = nextWhiteboardCardPosition(draft.canvas);
    editCanvas((canvas) => ({
      ...canvas,
      groups: [
        ...canvas.groups,
        {
          id: crypto.randomUUID(),
          title: "Group",
          x: position.x - 40,
          y: position.y - 34,
          width: 720,
          height: 420,
          color: "#e9efe9"
        }
      ]
    }));
  }

  function connectSelectedCards() {
    if (!draft || selectedCardIds.length < 2) return;
    const [from, to] = selectedCardIds.slice(-2);
    if (from === to || draft.canvas.connections.some((connection) => connection.from_card_id === from && connection.to_card_id === to)) return;
    const connection: WhiteboardConnection = {
      id: crypto.randomUUID(),
      from_card_id: from,
      to_card_id: to,
      label: "related",
      directed: true,
      color: "#6f7f78"
    };
    editCanvas((canvas) => ({ ...canvas, connections: [...canvas.connections, connection] }));
  }

  function updateSelectedCard(patch: Partial<WhiteboardCard>) {
    if (!selectedCard) return;
    editCanvas((canvas) => ({
      ...canvas,
      cards: canvas.cards.map((card) => (card.id === selectedCard.id ? { ...card, ...patch } : card))
    }));
  }

  function deleteSelectedCard() {
    if (!selectedCard) return;
    editCanvas((canvas) => ({
      ...canvas,
      cards: canvas.cards.filter((card) => card.id !== selectedCard.id),
      connections: canvas.connections.filter(
        (connection) => connection.from_card_id !== selectedCard.id && connection.to_card_id !== selectedCard.id
      )
    }));
    setSelectedCardIds((current) => current.filter((id) => id !== selectedCard.id));
  }

  function updateCard(cardId: string, patch: Partial<WhiteboardCard>) {
    editCanvas((canvas) => ({
      ...canvas,
      cards: canvas.cards.map((card) => (card.id === cardId ? { ...card, ...patch } : card))
    }));
  }

  function updateCardContent(card: WhiteboardCard, content: string) {
    updateCard(card.id, {
      content,
      title: card.source ? card.title : summarizeWhiteboardNoteTitle(content),
      meta: {
        ...(card.meta ?? {}),
        transient: false
      }
    });
  }

  async function saveWhiteboardDraft(boardOverride?: Whiteboard) {
    const current = boardOverride ?? latestDraftRef.current;
    if (!current || disabled) return;
    const prepared = prepareWhiteboardForSave(current);
    const serialized = serializeWhiteboardForSave(prepared);

    if (serialized === savedSnapshotRef.current) {
      setDraft(prepared);
      setDirty(false);
      setSaveState("saved");
      return;
    }

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setSaveState("saving");
    try {
      await onSave(prepared);
      savedSnapshotRef.current = serialized;
      setDraft(prepared);
      setDirty(false);
      setSaveState("saved");
    } catch {
      setDirty(true);
      setSaveState("error");
    }
  }

  function finishCardEditing(saveNow = true) {
    if (!editingCardId) return;
    const current = latestDraftRef.current;
    if (!current) {
      setEditingCardId(undefined);
      return;
    }

    const prepared = finalizeWhiteboardEditingCard(current, editingCardId);
    const serialized = serializeWhiteboardForSave(prepared);
    const hasChanged = serialized !== savedSnapshotRef.current;
    setDraft(prepared);
    setEditingCardId(undefined);
    setSelectedCardIds((ids) => ids.filter((id) => prepared.canvas.cards.some((card) => card.id === id)));

    if (!hasChanged) {
      setDirty(false);
      setSaveState("saved");
      return;
    }

    setDirty(true);
    setSaveState("dirty");
    if (saveNow) void saveWhiteboardDraft(prepared);
  }

  function cycleSelectedCardColor() {
    if (!selectedCard) return;
    const palette = ["#fffef9", "#eef7f1", "#fff4d6", "#f6eefc", "#eef3ff"];
    const currentIndex = palette.indexOf(selectedCard.color ?? "#fffef9");
    updateSelectedCard({ color: palette[(currentIndex + 1) % palette.length] });
  }

  function handleCardPointerDown(event: React.PointerEvent<HTMLDivElement>, card: WhiteboardCard) {
    if (event.button !== 0 || isInteractiveTarget(event.target)) return;
    event.stopPropagation();
    cardInteractionRef.current = card.id;
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelectedCardIds((current) => {
      if (event.shiftKey || event.metaKey) {
        return current.includes(card.id) ? current.filter((id) => id !== card.id) : [...current.slice(-1), card.id];
      }
      return [card.id];
    });
    setDragState({
      kind: "card",
      id: card.id,
      clientX: event.clientX,
      clientY: event.clientY,
      startX: card.x,
      startY: card.y
    });
  }

  function handleCanvasPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!draft || event.button !== 0) return;
    if (!isWhiteboardBlankCanvasTarget(event.target)) return;
    cardInteractionRef.current = undefined;
    finishCardEditing(true);
    setSelectedCardIds([]);
    setEditingCardId(undefined);
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragState({
      kind: "pan",
      clientX: event.clientX,
      clientY: event.clientY,
      startX: draft.canvas.viewport.x,
      startY: draft.canvas.viewport.y
    });
  }

  function handleCanvasPointerUp() {
    const interactedCardId = cardInteractionRef.current;
    window.setTimeout(() => {
      if (cardInteractionRef.current === interactedCardId) cardInteractionRef.current = undefined;
    }, 0);
    setDragState(undefined);
  }

  function handleCardEditorBlur(cardId: string) {
    window.setTimeout(() => {
      if (cardInteractionRef.current === cardId) return;
      const activeElement = document.activeElement;
      if (activeElement instanceof HTMLElement && activeElement.closest(`[data-whiteboard-card-id="${cardId}"]`)) return;
      finishCardEditing(true);
    }, 0);
  }

  function handleCanvasDoubleClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!draft || event.button !== 0 || !isWhiteboardBlankCanvasTarget(event.target)) return;
    addNoteAt(screenToWhiteboardPoint(event));
  }

  function handleCanvasPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragState || !draft) return;
    if (dragState.kind === "pan") {
      const dx = event.clientX - dragState.clientX;
      const dy = event.clientY - dragState.clientY;
      editCanvas((canvas) => ({
        ...canvas,
        viewport: {
          ...canvas.viewport,
          x: dragState.startX + dx,
          y: dragState.startY + dy
        }
      }));
      return;
    }

    const zoom = draft.canvas.viewport.zoom || 1;
    const dx = (event.clientX - dragState.clientX) / zoom;
    const dy = (event.clientY - dragState.clientY) / zoom;
    editCanvas((canvas) => ({
      ...canvas,
      cards: canvas.cards.map((card) =>
        card.id === dragState.id
          ? {
              ...card,
              x: Math.round(dragState.startX + dx),
              y: Math.round(dragState.startY + dy)
            }
          : card
      )
    }));
  }

  function handleCanvasWheel(event: React.WheelEvent<HTMLDivElement>) {
    if (!draft) return;
    event.preventDefault();
    const nextZoom = clampNumber(draft.canvas.viewport.zoom + (event.deltaY > 0 ? -0.08 : 0.08), 0.35, 1.8);
    editCanvas((canvas) => ({
      ...canvas,
      viewport: {
        ...canvas.viewport,
        zoom: Number(nextZoom.toFixed(2))
      }
    }));
  }

  function setZoom(delta: number) {
    if (!draft) return;
    editCanvas((canvas) => ({
      ...canvas,
      viewport: {
        ...canvas.viewport,
        zoom: Number(clampNumber(canvas.viewport.zoom + delta, 0.35, 1.8).toFixed(2))
      }
    }));
  }

  function resetView() {
    editCanvas((canvas) => ({ ...canvas, viewport: { x: 0, y: 0, zoom: 1 } }));
  }

  function startTabRename(board: Whiteboard) {
    if (disabled) return;
    if (board.id !== draft?.id) onSelect(board.id);
    setRenamingTabId(board.id);
  }

  function screenToWhiteboardPoint(event: { clientX: number; clientY: number }): { x: number; y: number } {
    if (!draft || !canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    const zoom = draft.canvas.viewport.zoom || 1;
    return {
      x: Math.round((event.clientX - rect.left - draft.canvas.viewport.x) / zoom - 180),
      y: Math.round((event.clientY - rect.top - draft.canvas.viewport.y) / zoom - 66)
    };
  }

  function createBoardInActiveFolder() {
    return onCreate({
      title: nextUntitledWhiteboardTitle(whiteboards),
      folder_path: activeFolderPath
    });
  }

  function createFolder() {
    const name = window.prompt(t("common.newFolder"));
    if (!name?.trim()) return;
    setActiveFolderPath(joinWhiteboardFolder(activeFolderPath, name));
  }

  function renderFolderNode(node: WhiteboardFolderNode, depth = 0): React.ReactNode {
    const isActiveFolder = activeFolderPath === node.path;
    const Icon = depth === 0 || isActiveFolder ? FolderOpen : Folder;
    return (
      <div className="whiteboard-tree-node" key={node.path}>
        <button
          className={isActiveFolder ? "whiteboard-tree-folder active" : "whiteboard-tree-folder"}
          type="button"
          style={{ paddingLeft: 10 + depth * 14 }}
          onClick={() => setActiveFolderPath(node.path)}
        >
          <Icon size={15} />
          <span>{node.name}</span>
        </button>
        {node.boards.map((board) => (
          <button
            className={draft?.id === board.id ? "whiteboard-tree-file active" : "whiteboard-tree-file"}
            key={board.id}
            type="button"
            style={{ paddingLeft: 26 + depth * 14 }}
            onClick={() => onSelect(board.id)}
          >
            <FileText size={14} />
            <span>{draft?.id === board.id ? draft.title : board.title}</span>
          </button>
        ))}
        {node.children.map((child) => renderFolderNode(child, depth + 1))}
      </div>
    );
  }

  if (!draft) {
    return (
      <section className="whiteboard-page obsidian-mode">
        <aside className="whiteboard-vault-pane">
          <div className="whiteboard-vault-search">
            <div className="search-box whiteboard-search">
              <Search size={15} />
              <input value={boardQuery} onChange={(event) => setBoardQuery(event.target.value)} placeholder={t("whiteboard.search")} />
            </div>
            <button className="icon-button" type="button" title={t("common.newFolder")} onClick={createFolder}>
              <Folder size={16} />
            </button>
          </div>
          <div className="whiteboard-tree">{renderFolderNode(folderTree)}</div>
          <div className="whiteboard-vault-footer">Myworks</div>
        </aside>
        <div className="whiteboard-main obsidian-canvas-shell">
          <div className="whiteboard-tabbar">
            <button className="whiteboard-new-tab" type="button" disabled={disabled} onClick={() => void createBoardInActiveFolder()}>
              <Plus size={17} />
            </button>
          </div>
          <div className="whiteboard-empty-shell">
            <Network size={34} />
            <h2>{t("view.whiteboard.title")}</h2>
            <p>{t("view.whiteboard.subtitle")}</p>
            <button className="primary-button" type="button" disabled={disabled} onClick={() => void createBoardInActiveFolder()}>
              <Plus size={16} />
              <span>{t("whiteboard.newTab")}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="whiteboard-page obsidian-mode">
      <aside className="whiteboard-vault-pane">
        <div className="whiteboard-vault-search">
          <div className="search-box whiteboard-search">
            <Search size={15} />
            <input value={boardQuery} onChange={(event) => setBoardQuery(event.target.value)} placeholder={t("whiteboard.search")} />
          </div>
          <button className="icon-button" type="button" title={t("common.newFolder")} onClick={createFolder}>
            <Folder size={16} />
          </button>
        </div>
        <div className="whiteboard-tree">{renderFolderNode(folderTree)}</div>
        <div className="whiteboard-vault-footer">Myworks</div>
      </aside>

      <div className="whiteboard-main obsidian-canvas-shell">
        <div className="whiteboard-tabbar">
          {tabBoards.map((board) => {
            const isActiveTab = board.id === draft.id;
            const displayBoard = isActiveTab ? draft : board;
            const isRenamingTab = isActiveTab && renamingTabId === board.id;
            return (
              <div className={isActiveTab ? "whiteboard-tab active" : "whiteboard-tab"} key={board.id}>
                {isRenamingTab ? (
                  <div className="whiteboard-tab-main renaming">
                    <Network size={14} />
                    <input
                      ref={tabTitleInputRef}
                      className="whiteboard-tab-title-input"
                      value={draft.title}
                      aria-label={t("common.whiteboardTitle")}
                      onChange={(event) => editDraft((current) => ({ ...current, title: event.target.value }))}
                      onBlur={() => {
                        setRenamingTabId(undefined);
                        void saveWhiteboardDraft();
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") event.currentTarget.blur();
                        if (event.key === "Escape") setRenamingTabId(undefined);
                      }}
                    />
                  </div>
                ) : (
                  <button
                    className="whiteboard-tab-main"
                    type="button"
                    title={t("common.edit")}
                    onClick={() => onSelect(board.id)}
                    onDoubleClick={(event) => {
                      event.preventDefault();
                      startTabRename(board);
                    }}
                  >
                    <Network size={14} />
                    <span>{displayBoard.title}</span>
                  </button>
                )}
                <button className="whiteboard-tab-close" type="button" title={t("common.deleteWhiteboard")} onClick={() => void onDelete(displayBoard)}>
                  <X size={13} />
                </button>
              </div>
            );
          })}
          <button className="whiteboard-new-tab" type="button" disabled={disabled} onClick={() => void createBoardInActiveFolder()}>
            <Plus size={17} />
          </button>
          <div className="whiteboard-tab-spacer" />
          <button className="icon-button" type="button" title={t("common.exportCanvas")} onClick={() => void onExport(draft)}>
            <Download size={16} />
          </button>
          <button className="icon-button" type="button" title="More">
            <MoreHorizontal size={16} />
          </button>
        </div>

        <div className="whiteboard-canvas-title">
          <input
            value={draft.title}
            onChange={(event) => editDraft((current) => ({ ...current, title: event.target.value }))}
            onBlur={() => void saveWhiteboardDraft()}
            aria-label={t("common.whiteboardTitle")}
          />
          <select
            value={draft.folder_path}
            onChange={(event) => {
              const folderPath = event.target.value;
              setActiveFolderPath(folderPath);
              editDraft((current) => ({ ...current, folder_path: folderPath }));
            }}
            onBlur={() => void saveWhiteboardDraft()}
            aria-label="Whiteboard folder"
          >
            {collectWhiteboardFolderPaths(whiteboards, activeFolderPath).map((folderPath) => (
              <option value={folderPath} key={folderPath}>
                {folderPath}
              </option>
            ))}
          </select>
          <select
            value={draft.project}
            onChange={(event) => editDraft((current) => ({ ...current, project: event.target.value }))}
            onBlur={() => void saveWhiteboardDraft()}
            aria-label="Whiteboard project"
          >
            <option value="">{t("common.noProjects")}</option>
            {projects.map((project) => (
              <option value={project.name} key={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          <div className={`whiteboard-save-state ${saveState}`}>{whiteboardSaveStateLabel(saveState, t)}</div>
        </div>

        <div className="whiteboard-canvas-frame">
          <div className="whiteboard-canvas-controls">
            <button className="icon-button" type="button" title={t("whiteboard.addNote")} onClick={() => addNoteAt()}>
              <Plus size={16} />
            </button>
            <button className="icon-button" type="button" title={t("whiteboard.resetView")} onClick={resetView}>
              <RefreshCw size={16} />
            </button>
            <button className="icon-button" type="button" title={t("whiteboard.zoomIn")} onClick={() => setZoom(0.1)}>
              <ZoomIn size={16} />
            </button>
            <button className="icon-button" type="button" title={t("whiteboard.zoomOut")} onClick={() => setZoom(-0.1)}>
              <ZoomOut size={16} />
            </button>
          </div>
          <div className="whiteboard-create-dock">
            <button type="button" title={t("common.createNote")} onClick={() => addNoteAt()}>
              <FileText size={25} />
            </button>
            <button type="button" title={t("common.createQuestion")} onClick={() => addCard("question", "Open question")}>
              <Sparkles size={25} />
            </button>
            <button type="button" title={t("whiteboard.sourcesAvailable", { count: knowledgeCount })}>
              <Tags size={25} />
            </button>
          </div>

          <div
            className="whiteboard-canvas"
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerLeave={() => setDragState(undefined)}
            onDoubleClick={handleCanvasDoubleClick}
            onWheel={handleCanvasWheel}
          >
            <div
              className="whiteboard-world"
              style={{
                transform: `translate(${draft.canvas.viewport.x}px, ${draft.canvas.viewport.y}px) scale(${draft.canvas.viewport.zoom})`
              }}
            >
              <svg className="whiteboard-edges" width="4200" height="3000" viewBox="-1000 -800 4200 3000" aria-hidden="true">
                {draft.canvas.connections.map((connection) => {
                  const from = draft.canvas.cards.find((card) => card.id === connection.from_card_id);
                  const to = draft.canvas.cards.find((card) => card.id === connection.to_card_id);
                  if (!from || !to) return null;
                  const start = cardCenter(from);
                  const end = cardCenter(to);
                  const midX = (start.x + end.x) / 2;
                  const midY = (start.y + end.y) / 2;
                  return (
                    <g key={connection.id}>
                      <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={connection.color ?? "#6f7f78"} strokeWidth="2" />
                      {connection.label ? (
                        <text x={midX} y={midY - 8} textAnchor="middle">
                          {connection.label}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </svg>

              {draft.canvas.groups.map((group) => (
                <div
                  className="whiteboard-group"
                  key={group.id}
                  style={{
                    left: group.x,
                    top: group.y,
                    width: group.width,
                    height: group.height,
                    background: group.color
                  }}
                >
                  <span>{group.title}</span>
                </div>
              ))}

              {selectedCard ? (
                <div
                  className="whiteboard-floating-toolbar"
                  style={{
                    left: selectedCard.x + selectedCard.width / 2 - 92,
                    top: selectedCard.y - 58
                  }}
                >
                  <button type="button" title={t("common.deleteCard")} onClick={deleteSelectedCard}>
                    <Trash2 size={17} />
                  </button>
                  <button type="button" title="Color" onClick={cycleSelectedCardColor}>
                    <Palette size={17} />
                  </button>
                  <button type="button" title={t("common.connectSelectedCards")} onClick={connectSelectedCards}>
                    <Link2 size={17} />
                  </button>
                  <button type="button" title={t("common.edit")} onClick={() => setEditingCardId(selectedCard.id)}>
                    <Pencil size={17} />
                  </button>
                </div>
              ) : null}

              {draft.canvas.cards.map((card) => (
                <div
                  className={selectedCardIds.includes(card.id) ? `whiteboard-card selected type-${card.type}` : `whiteboard-card type-${card.type}`}
                  key={card.id}
                  data-whiteboard-card-id={card.id}
                  onPointerDownCapture={(event) => {
                    if (event.button === 0) cardInteractionRef.current = card.id;
                  }}
                  onPointerDown={(event) => handleCardPointerDown(event, card)}
                  style={{
                    left: card.x,
                    top: card.y,
                    width: card.width,
                    minHeight: card.height,
                    background: card.color
                  }}
                  onDoubleClick={() => setEditingCardId(card.id)}
                >
                  <div className="whiteboard-card-head">
                    <span>{whiteboardCardTypeLabel(card.type, t)}</span>
                    {card.source ? <b>{card.source.kind}</b> : <span className="whiteboard-drag-dots">::</span>}
                  </div>
                  {card.source ? <strong>{card.title}</strong> : null}
                  <textarea
                    className="whiteboard-note-editor"
                    value={card.content}
                    placeholder={t("whiteboard.notePlaceholder")}
                    autoFocus={editingCardId === card.id}
                    onFocus={() => {
                      setSelectedCardIds([card.id]);
                      setEditingCardId(card.id);
                    }}
                    onChange={(event) => updateCardContent(card, event.target.value)}
                    onBlur={() => handleCardEditorBlur(card.id)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface LeadCaptureFormState {
  content: string;
  knowledgeTags: string;
  classificationTags: string;
  source: string;
}

function LeadCreatePage({
  refElement,
  disabled,
  onSubmit,
  t
}: {
  refElement: React.RefObject<HTMLTextAreaElement | null>;
  disabled: boolean;
  onSubmit: (input: LeadCaptureFormState) => Promise<void>;
  t: Translator;
}) {
  return (
    <section className="lead-create-page">
      <LeadCaptureForm refElement={refElement} disabled={disabled} onSubmit={onSubmit} t={t} />
    </section>
  );
}

function LeadCaptureForm({
  refElement,
  disabled,
  onSubmit,
  t
}: {
  refElement: React.RefObject<HTMLTextAreaElement | null>;
  disabled: boolean;
  onSubmit: (input: LeadCaptureFormState) => Promise<void>;
  t: Translator;
}) {
  const [form, setForm] = useState<LeadCaptureFormState>({
    content: "",
    knowledgeTags: "",
    classificationTags: "",
    source: "manual"
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.content.trim()) return;
    await onSubmit(form);
    setForm((current) => ({ ...current, content: "", knowledgeTags: "", classificationTags: "" }));
    refElement.current?.focus();
  }

  return (
    <form className="capture-form" onSubmit={submit}>
      <div className="capture-head">
        <div>
          <span className="type-pill type-note">{t("common.newLead")}</span>
          <strong>{t("common.lead")}</strong>
        </div>
        <p>{"Lead -> Pipeline/Agent -> Artifact"}</p>
      </div>
      <textarea
        ref={refElement}
        value={form.content}
        onChange={(event) => setForm({ ...form, content: event.target.value })}
        placeholder={t("common.capturePlaceholder")}
      />
      <div className="capture-controls">
        <input value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })} placeholder={t("common.source")} />
        <input
          value={form.classificationTags}
          onChange={(event) => setForm({ ...form, classificationTags: event.target.value })}
          placeholder={t("common.projectTopicSuggestions")}
        />
        <input value={form.knowledgeTags} onChange={(event) => setForm({ ...form, knowledgeTags: event.target.value })} placeholder={t("common.artifactTags")} />
        <button className="primary-button" disabled={disabled || !form.content.trim()} type="submit">
          {disabled ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
          <span>{t("common.saveToInbox")}</span>
        </button>
      </div>
    </form>
  );
}

function ClipboardCapturePrompt({
  candidate,
  disabled,
  onAccept,
  onDismiss,
  t
}: {
  candidate: ClipboardCaptureCandidate;
  disabled: boolean;
  onAccept: () => void;
  onDismiss: () => void;
  t: Translator;
}) {
  const title =
    candidate.kind === "image"
      ? t("clipboard.imageTitle")
      : candidate.kind === "link"
        ? t("clipboard.linkTitle")
        : candidate.kind === "document"
          ? t("clipboard.documentTitle")
          : t("clipboard.textTitle");
  const description =
    candidate.kind === "image"
      ? t("clipboard.imageDescription", { width: candidate.width, height: candidate.height })
      : candidate.kind === "link"
        ? t("clipboard.linkDescription")
        : candidate.kind === "document"
          ? t("clipboard.documentDescription")
        : t("clipboard.textDescription");

  return (
    <div className="clipboard-modal-overlay" role="presentation">
      <section className="clipboard-prompt" role="dialog" aria-modal="true" aria-label={t("clipboard.dialogLabel")}>
        <div className="clipboard-prompt-body">
          <div className="clipboard-prompt-copy">
            <span className="type-pill type-note">{t("common.clipboard")}</span>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          <div className="clipboard-preview">
            {candidate.kind === "image" ? (
              <img src={candidate.dataUrl} alt={t("clipboard.previewAlt")} />
            ) : candidate.kind === "link" ? (
              <a href={candidate.text} target="_blank" rel="noreferrer">
                {candidate.preview}
              </a>
            ) : candidate.kind === "document" ? (
              <p>{candidate.preview}</p>
            ) : (
              <p>{candidate.preview}</p>
            )}
          </div>
        </div>
        <div className="clipboard-prompt-actions">
          <button className="mini-button" type="button" onClick={onDismiss}>
            <X size={15} />
            <span>{t("common.ignore")}</span>
          </button>
          <button className="primary-button" disabled={disabled} type="button" onClick={onAccept}>
            {disabled ? <Loader2 size={15} className="spin" /> : <Plus size={15} />}
            <span>{t("common.saveToInbox")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}

function LeadImagePreview({ lead, apiBase, mode }: { lead: Lead; apiBase: string; mode: "thumbnail" | "detail" }) {
  const asset = getLeadImageAsset(lead);
  if (!asset || !apiBase) return null;

  const src = buildLeadImageUrl(apiBase, asset.relativePath);
  if (mode === "thumbnail") {
    return <img className="lead-row-image" src={src} alt={asset.label} loading="lazy" />;
  }

  return (
    <figure className="lead-image-preview">
      <img src={src} alt={asset.label} />
      <figcaption>
        <span>{asset.label}</span>
        {asset.byteSize ? <span>{formatBytes(asset.byteSize)}</span> : null}
      </figcaption>
    </figure>
  );
}

function EntryDetail({
  entry,
  disabled,
  onSave,
  t
}: {
  entry: MemoryEntry;
  disabled: boolean;
  onSave: (entry: MemoryEntry) => Promise<void>;
  t: Translator;
}) {
  const [draft, setDraft] = useState(entry);

  useEffect(() => {
    setDraft(entry);
  }, [entry]);

  return (
    <form
      className="detail-form"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave(draft);
      }}
    >
      <div className="detail-head">
        <div>
          <span className={`type-pill type-${draft.type}`}>{entryTypeLabel(draft.type, t)}</span>
          <h2>{draft.summary || t("common.untitled")}</h2>
        </div>
        <button className="primary-button" disabled={disabled} type="submit">
          {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
          <span>{t("common.save")}</span>
        </button>
      </div>

      <div className="field-grid">
        <label>
          <span>{t("common.project")}</span>
          <input value={draft.project} onChange={(event) => setDraft({ ...draft, project: event.target.value })} />
        </label>
        <label>
          <span>{t("common.source")}</span>
          <input value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} />
        </label>
        <label>
          <span>{t("common.type")}</span>
          <select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as EntryType })}>
            {entryTypes.map((type) => (
              <option value={type} key={type}>
                {entryTypeLabel(type, t)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t("common.status")}</span>
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as EntryStatus })}>
            {entryStatuses.map((status) => (
              <option value={status} key={status}>
                {entryStatusLabel(status, t)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="full-field">
        <span>{t("common.summary")}</span>
        <input value={draft.summary} onChange={(event) => setDraft({ ...draft, summary: event.target.value })} />
      </label>

      <label className="full-field">
        <span>{t("common.topics")}</span>
        <input value={formatDisplayTags(draft.topics)} onChange={(event) => setDraft({ ...draft, topics: splitTopics(event.target.value) })} />
      </label>

      <label className="full-field grow">
        <span>{t("common.content")}</span>
        <textarea value={draft.raw_content} onChange={(event) => setDraft({ ...draft, raw_content: event.target.value })} />
      </label>

      <div className="detail-meta">
        <span>{t("common.created", { date: formatFullDate(draft.created_at) })}</span>
        <span>{t("trace.confidence", { percent: Math.round(draft.confidence * 100) })}</span>
      </div>

      <ArtifactTracePanel
        title={t("common.trace")}
        rows={[
          { label: t("common.source"), value: draft.source },
          { label: t("common.sourceFields"), value: `project: ${draft.project || "unassigned"}; type: ${entryTypeLabel(draft.type, t)}; status: ${entryStatusLabel(draft.status, t)}` },
          { label: t("trace.manualFields"), value: `summary, project, source, type, status, topics, content` },
          { label: t("trace.occurred"), value: formatFullDate(draft.occurred_at) }
        ]}
        chips={[
          { label: t("common.topics"), values: draft.topics },
          { label: t("common.artifact"), values: [entryTypeLabel(draft.type, t), entryStatusLabel(draft.status, t)] }
        ]}
        t={t}
      />
    </form>
  );
}

function LeadPanel({
  lead,
  threads,
  entries,
  disabled,
  onSave,
  onProcess,
  apiBase,
  t
}: {
  lead: Lead;
  threads: Thread[];
  entries: MemoryEntry[];
  disabled: boolean;
  onSave: (lead: Lead) => Promise<void>;
  onProcess: (lead: Lead) => Promise<void>;
  apiBase: string;
  t: Translator;
}) {
  const [draft, setDraft] = useState(lead);

  useEffect(() => {
    setDraft(lead);
  }, [lead]);

  const activeThreads = threads.filter((thread) => thread.status !== "archived");
  const evidenceEntries = entries.filter((entry) => evidenceEntryMatchesLead(entry, draft));
  const artifactReason = inferLeadArtifactReason(draft, activeThreads, evidenceEntries);

  return (
    <form
      className="detail-form"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave(draft);
      }}
    >
      <div className="detail-head">
        <div>
          <span className="type-pill type-note">{t("common.lead")}</span>
          <h2>{draft.summary || t("common.untitledLead")}</h2>
        </div>
        <div className="detail-actions">
          <button className="mini-button" disabled={disabled} type="button" onClick={() => void onProcess(draft)}>
            <BrainCircuit size={16} />
            <span>{t("common.runPipeline")}</span>
          </button>
          <button className="primary-button" disabled={disabled} type="submit">
            {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            <span>{t("common.save")}</span>
          </button>
        </div>
      </div>

      <div className="pipeline-strip">
        <div>
          <span>{t("common.lead")}</span>
          <strong>{leadStatusLabel(draft.status, t)}</strong>
        </div>
        <div>
          <span>{t("common.agent")}</span>
          <strong>{draft.status === "inbox" ? t("status.ready") : t("status.reviewed")}</strong>
        </div>
        <div>
          <span>{t("common.artifact")}</span>
          <strong>{draft.status === "threaded" || draft.status === "merged" ? t("status.proposed") : t("common.pending")}</strong>
        </div>
      </div>

      <LeadImagePreview apiBase={apiBase} lead={draft} mode="detail" />

      <section className="pipeline-visibility-panel" aria-label="Inbox pipeline visibility">
        <div className="section-head-row">
          <div>
            <span className="type-pill type-note">Pipeline</span>
            <h3>{t("common.classification")}</h3>
          </div>
        </div>
        <div className="trace-chip-groups">
          <TagGroup label={t("common.knowledgeTags")} values={draft.knowledge_tags} emptyLabel={t("common.noKnowledgeTags")} />
          <TagGroup label={t("common.classificationTags")} values={draft.classification_tags} emptyLabel={t("common.classificationTags")} />
        </div>
        <div className="proposal-list">
          {activeThreads.map((thread) => (
            <div className="proposal-card" key={thread.id}>
              <div className="entry-row-top">
                <span className={`type-pill type-${thread.type}`}>{thread.type === "gap" ? t("type.gap") : t("type.idea")}</span>
                <span className={`status-dot status-${thread.status}`}>{threadStatusLabel(thread.status, t)}</span>
              </div>
              <strong>{thread.title}</strong>
              <span>{readStringMeta(thread.meta, "proposal_reason") || "existing_thread"}</span>
            </div>
          ))}
          {activeThreads.length === 0 ? (
            evidenceEntries.length > 0 ? (
              evidenceEntries.map((entry) => (
                <div className="proposal-card" key={entry.id}>
                  <div className="entry-row-top">
                    <span className={`type-pill type-${entry.type}`}>{entryTypeLabel(entry.type, t)}</span>
                    <span className={`status-dot status-${entry.status}`}>{entryStatusLabel(entry.status, t)}</span>
                  </div>
                  <strong>{entry.summary}</strong>
                  <span>default_note_artifact</span>
                </div>
              ))
            ) : (
              <div className="trace-empty">
                <strong>{t("common.artifact")}: 0</strong>
                <span>{artifactReason}</span>
              </div>
            )
          ) : null}
        </div>
      </section>

      <div className="action-grid">
        <button className="mini-button" disabled={disabled} type="button" onClick={() => void onProcess(draft)}>
          <Tags size={16} />
          <span>{t("common.runTriage")}</span>
        </button>
        <button className="mini-button" disabled={disabled} type="button" onClick={() => void onProcess(draft)}>
          <Lightbulb size={16} />
          <span>{t("suggestion.knowledgeGap.action")}</span>
        </button>
        <button className="mini-button" disabled={disabled} type="button" onClick={() => void onSave({ ...draft, status: "archived" })}>
          <Archive size={16} />
          <span>{t("common.archiveLead")}</span>
        </button>
      </div>

      <div className="field-grid">
        <label>
          <span>{t("common.source")}</span>
          <input value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} />
        </label>
        <label>
          <span>{t("common.status")}</span>
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as Lead["status"] })}>
            {leadStatuses.map((status) => (
              <option value={status} key={status}>
                {leadStatusLabel(status, t)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="full-field">
        <span>{t("common.summary")}</span>
        <input value={draft.summary} onChange={(event) => setDraft({ ...draft, summary: event.target.value })} />
      </label>

      <label className="full-field">
        <span>{t("common.knowledgeTags")}</span>
        <input value={formatDisplayTags(draft.knowledge_tags)} onChange={(event) => setDraft({ ...draft, knowledge_tags: splitTopics(event.target.value) })} />
      </label>

      <label className="full-field">
        <span>{t("common.classificationTags")}</span>
        <input
          value={draft.classification_tags.join(", ")}
          onChange={(event) => setDraft({ ...draft, classification_tags: splitTopics(event.target.value) })}
        />
      </label>

      <label className="full-field grow">
        <span>{t("common.rawLead")}</span>
        <textarea value={draft.raw_content} onChange={(event) => setDraft({ ...draft, raw_content: event.target.value })} />
      </label>

      <div className="detail-meta">
        <span>{t("common.created", { date: formatFullDate(draft.created_at) })}</span>
        <span>{t("common.classificationTagsCount", { count: draft.classification_tags.length })}</span>
      </div>

      <ArtifactTracePanel
        title={t("common.trace")}
        rows={[
          { label: t("common.source"), value: draft.source },
          { label: t("common.sourceLead"), value: draft.id },
          { label: t("common.sourceFields"), value: `raw_content, summary, source, status, knowledge_tags, classification_tags` },
          {
            label: t("trace.artifactOutcome"),
            value:
              activeThreads.length > 0
                ? `${activeThreads.length} active thread proposal(s)`
                : evidenceEntries.length > 0
                  ? `${evidenceEntries.length} note artifact(s)`
                  : artifactReason
          }
        ]}
        chips={[
          { label: t("common.knowledgeLower"), values: draft.knowledge_tags },
          { label: t("common.classificationTagsLower"), values: draft.classification_tags }
        ]}
        t={t}
      />
    </form>
  );
}

interface ChatPanelMessage extends ChatMessageInput {
  id: string;
  createdAt: string;
  sourceCount?: number;
}

const agentChatHistoryKey = "spa.agent.chat.history.v1";
const agentChatHistoryLimit = 200;
const chatContextMessageLimit = 20;

function trimAgentChatHistory(messages: ChatPanelMessage[]): ChatPanelMessage[] {
  return messages.slice(-agentChatHistoryLimit);
}

function readStoredAgentChatHistory(): ChatPanelMessage[] {
  if (typeof window === "undefined") return [];

  try {
    const rawHistory = window.localStorage.getItem(agentChatHistoryKey);
    if (!rawHistory) return [];

    const parsed = JSON.parse(rawHistory) as unknown;
    if (!Array.isArray(parsed)) return [];

    return trimAgentChatHistory(
      parsed
        .filter((item): item is Partial<ChatPanelMessage> => Boolean(item) && typeof item === "object")
        .filter((item) => (item.role === "user" || item.role === "assistant") && typeof item.content === "string" && item.content.trim())
        .map((item) => ({
          id: typeof item.id === "string" ? item.id : createLocalId(),
          role: item.role as ChatPanelMessage["role"],
          content: item.content ?? "",
          createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString(),
          sourceCount: typeof item.sourceCount === "number" ? item.sourceCount : undefined
        }))
    );
  } catch {
    return [];
  }
}

function writeStoredAgentChatHistory(messages: ChatPanelMessage[]) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(agentChatHistoryKey, JSON.stringify(trimAgentChatHistory(messages)));
  } catch {
    // Chat should remain usable even if localStorage is unavailable or full.
  }
}

function AgentWorkspace({
  activeTab,
  entries,
  leads,
  projects,
  suggestions,
  threads,
  onOpenTarget,
  onSelectTab,
  t
}: {
  activeTab: AgentWorkspaceTab;
  entries: MemoryEntry[];
  leads: Lead[];
  projects: Project[];
  suggestions: ProactiveSuggestion[];
  threads: Thread[];
  onOpenTarget: (target: SuggestionTarget) => void;
  onSelectTab: (tab: AgentWorkspaceTab) => void;
  t: Translator;
}) {
  return (
    <section className="agent-workspace">
      <div className="agent-tab-body">
        {activeTab === "chat" ? (
          <ChatPanel t={t} />
        ) : activeTab === "brain" ? (
          <BrainPanel t={t} />
        ) : activeTab === "rules" ? (
          <AgentPlaceholderPanel
            icon={ClipboardList}
            eyebrow={t("agent.rules.title")}
            title={t("agent.rules.panelTitle")}
            description={t("agent.rules.panelDescription")}
          />
        ) : activeTab === "integrations" ? (
          <IntegrationsPanel />
        ) : activeTab === "agent-api" ? (
          <AgentPlaceholderPanel
            icon={KeyRound}
            eyebrow={t("agent.agentApi.title")}
            title={t("agent.agentApi.title")}
            description={t("agent.api.panelDescription")}
          />
        ) : activeTab === "suggestions" ? (
          <SuggestionsPanel
            suggestions={suggestions}
            onOpenTarget={onOpenTarget}
            onSelectTab={onSelectTab}
            t={t}
          />
        ) : (
          <AgentPlaceholderPanel
            icon={BrainCircuit}
            eyebrow={t("agent.workbench.title")}
            title={t("agent.workbench.panelTitle")}
            description={t("agent.workbench.panelDescription")}
          />
        )}
      </div>
    </section>
  );
}

function SuggestionsPanel({
  suggestions,
  onOpenTarget,
  onSelectTab,
  t
}: {
  suggestions: ProactiveSuggestion[];
  onOpenTarget: (target: SuggestionTarget) => void;
  onSelectTab: (tab: AgentWorkspaceTab) => void;
  t: Translator;
}) {
  const [copiedId, setCopiedId] = useState<string | undefined>();

  async function copyPrompt(suggestion: ProactiveSuggestion) {
    await navigator.clipboard?.writeText(suggestion.prompt);
    setCopiedId(suggestion.id);
    window.setTimeout(() => setCopiedId((current) => (current === suggestion.id ? undefined : current)), 1400);
  }

  return (
    <section className="suggestions-panel">
      <div className="suggestion-board compact-list">
        {suggestions.map((suggestion) => {
          const copy = suggestionKindCopy[suggestion.kind];
          const Icon = copy.icon;
          const primaryCopiesPrompt = suggestion.kind === "tool" || suggestion.kind === "merge_candidate";
          return (
            <article className={`suggestion-card compact suggestion-${suggestion.kind}`} key={suggestion.id}>
              <div className="suggestion-card-head">
                <div>
                  <span className="suggestion-kind-label">
                    <Icon size={15} />
                    {t(copy.labelKey)}
                  </span>
                  <h3>{suggestion.title}</h3>
                </div>
                <span className={`suggestion-approval ${suggestion.approval}`}>{suggestionApprovalLabel(suggestion.approval, t)}</span>
              </div>
              <p>{suggestion.summary}</p>

              <div className="suggestion-evidence compact">
                {suggestion.evidence.slice(0, 2).map((item) => (
                  <span key={item}>{item}</span>
                ))}
                {suggestion.evidence.length > 2 ? <span>{t("suggestion.moreSignals", { count: suggestion.evidence.length - 2 })}</span> : null}
              </div>

              <div className="suggestion-actions compact">
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => (primaryCopiesPrompt ? void copyPrompt(suggestion) : onOpenTarget(suggestion.target))}
                >
                  <span>{primaryCopiesPrompt && copiedId === suggestion.id ? t("common.copied") : t(copy.actionKey)}</span>
                </button>
                {primaryCopiesPrompt ? (
                  <button
                    className="mini-button"
                    type="button"
                    onClick={() => (suggestion.kind === "tool" ? onSelectTab("chat") : onOpenTarget(suggestion.target))}
                  >
                    {suggestion.kind === "tool" ? <MessageSquare size={14} /> : null}
                    <span>{suggestion.kind === "tool" ? t("common.openChat") : t("common.openSource")}</span>
                  </button>
                ) : (
                  <button className="mini-button" type="button" onClick={() => void copyPrompt(suggestion)}>
                    <Copy size={14} />
                    <span>{copiedId === suggestion.id ? t("common.copied") : t("common.copyPrompt")}</span>
                  </button>
                )}
                <span className="suggestion-confidence">{t("suggestion.confidence", { level: suggestion.confidence })}</span>
              </div>
            </article>
          );
        })}
      </div>

      {suggestions.length === 0 ? (
        <div className="empty-detail suggestion-empty">
          <Sparkles size={28} />
          <span>{t("common.noHighValueSuggestions")}</span>
        </div>
      ) : null}
    </section>
  );
}

function AgentPlaceholderPanel({
  icon: Icon,
  eyebrow,
  title,
  description
}: {
  icon: typeof MessageSquare;
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <section className="brain-section agent-placeholder-panel">
      <div>
        <span className="type-pill type-note">{eyebrow}</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <Icon size={26} />
    </section>
  );
}

function ChatPanel({ t }: { t: Translator }) {
  const [messages, setMessages] = useState<ChatPanelMessage[]>(() => readStoredAgentChatHistory());
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ChatMode>("ask");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ block: "end" });
  }, [loading, messages.length]);

  useEffect(() => {
    writeStoredAgentChatHistory(messages);
  }, [messages]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const content = input.trim();
    if (!content || loading) return;

    const history = messages.slice(-chatContextMessageLimit).map(({ role, content: messageContent }) => ({ role, content: messageContent }));
    const userMessage: ChatPanelMessage = {
      id: createLocalId(),
      role: "user",
      content,
      createdAt: new Date().toISOString()
    };

    setMessages((current) => trimAgentChatHistory([...current, userMessage]));
    setInput("");
    setError(undefined);
    setLoading(true);

    try {
      const response = await sendChatMessage({ message: content, mode, messages: history });
      const assistantMessage: ChatPanelMessage = {
        id: createLocalId(),
        role: "assistant",
        content: response.reply || t("chat.emptyResponse"),
        createdAt: new Date().toISOString(),
        sourceCount: response.context.source_count
      };
      setMessages((current) => trimAgentChatHistory([...current, assistantMessage]));
    } catch (chatError) {
      const message = chatError instanceof Error ? chatError.message : "Chat request failed.";
      setError(message);
      setMessages((current) =>
        trimAgentChatHistory([
          ...current,
          {
            id: createLocalId(),
            role: "assistant",
            content: message,
            createdAt: new Date().toISOString()
          }
        ])
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="chat-panel">
      <div className="chat-main">
        <div className="chat-transcript">
          {messages.length === 0 ? (
            <div className="chat-empty">
              <Sparkles size={28} />
              <strong>{t("chat.empty.title")}</strong>
              <span>{t("chat.empty.subtitle")}</span>
              <div className="chat-suggestions">
                {chatSuggestions.map((suggestion) => (
                  <button
                    key={suggestion.text}
                    type="button"
                    onClick={() => {
                      setMode(suggestion.mode);
                      setInput(suggestion.text);
                    }}
                  >
                    <span>{t(chatModeLabelKeys[suggestion.mode])}</span>
                    {suggestion.text}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <article className={`chat-message ${message.role}`} key={message.id}>
                <div className="chat-message-meta">
                  <span>{message.role === "user" ? t("chat.you") : "SPA"}</span>
                  <time>{formatShortDate(message.createdAt)}</time>
                </div>
                <p>{message.content}</p>
                {message.role === "assistant" && message.sourceCount !== undefined ? (
                  <div className="chat-message-sources">
                    <BookOpen size={14} />
                    <span>{t("chat.sources", { count: message.sourceCount })}</span>
                  </div>
                ) : null}
              </article>
            ))
          )}
          {loading ? (
            <article className="chat-message assistant pending">
              <Loader2 size={16} className="spin" />
              <span>{t("chat.thinking")}</span>
            </article>
          ) : null}
          <div ref={transcriptEndRef} />
        </div>

        {error ? <div className="error-banner chat-error">{error}</div> : null}

        <div className="chat-mode-bar" role="group" aria-label="Chat mode">
          {chatModes.map((item) => {
            const Icon = chatModeIcon(item);
            return (
              <button
                className={mode === item ? "chat-mode-button active" : "chat-mode-button"}
                key={item}
                type="button"
                onClick={() => setMode(item)}
                title={t(chatModeLabelKeys[item])}
              >
                <Icon size={15} />
                <span>{t(chatModeLabelKeys[item])}</span>
              </button>
            );
          })}
        </div>

        <form className="chat-composer" onSubmit={submit}>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={t("chat.placeholder")}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button className="primary-button" disabled={loading || !input.trim()} type="submit">
            {loading ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
            <span>{t("chat.send")}</span>
          </button>
        </form>
      </div>

    </section>
  );
}

function BrainPanel({ t }: { t: Translator }) {
  const [config, setConfig] = useState<BrainConfigResponse | undefined>();
  const [provider, setProvider] = useState<BrainProvider>("openai");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [apiKeyEditing, setApiKeyEditing] = useState(false);
  const [prompts, setPrompts] = useState<Record<BrainPromptKey, BrainPromptConfig> | undefined>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | undefined>();

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [nextConfig, nextPrompts] = await Promise.all([loadBrainConfig(), loadBrainPrompts()]);
        if (!mounted) return;
        setConfig(nextConfig);
        setPrompts(nextPrompts);
        setProvider(selectInitialBrainProvider(nextConfig));
        setApiKeyInput("");
        setApiKeyEditing(false);
      } catch (error) {
        if (!mounted) return;
        setMessage(error instanceof Error ? error.message : "Failed to load brain settings.");
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const providerConfig = config?.providers[provider];

  function patchProviderConfig(patch: Partial<BrainLlmProviderPublicConfig>) {
    setConfig((current) => {
      const currentProviderConfig = current?.providers[provider];
      if (!current || !currentProviderConfig) return current;

      return {
        providers: {
          ...current.providers,
          [provider]: {
            ...currentProviderConfig,
            ...patch
          }
        }
      };
    });
  }

  async function saveConfig() {
    const currentProviderConfig = config?.providers[provider];
    if (!config || !currentProviderConfig) return;
    setSaving(true);
    setMessage(undefined);
    try {
      const providerPatch = {
        base_url: currentProviderConfig.base_url,
        model: currentProviderConfig.model,
        temperature: currentProviderConfig.temperature,
        max_tokens: currentProviderConfig.max_tokens,
        enabled: true,
        ...(apiKeyEditing && apiKeyInput.trim() ? { api_key: apiKeyInput } : {})
      };
      const providerPatches = Object.fromEntries(
        brainProviderTypes.map((item) => [
          item,
          item === provider ? providerPatch : { enabled: false }
        ])
      );
      const updated = await updateBrainConfigs(providerPatches);
      const savedProvider = updated.providers[provider];
      setConfig(updated);
      setProvider(savedProvider.provider);
      setApiKeyInput("");
      setApiKeyEditing(false);
      setMessage(`${brainProviderLabels[provider]} config saved and active.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  function changeApiKeyInput(value: string) {
    const maskedApiKey = providerConfig?.api_key ?? "";
    setApiKeyEditing(true);

    if (maskedApiKey && value.startsWith(maskedApiKey)) {
      setApiKeyInput(value.slice(maskedApiKey.length));
      return;
    }
    if (maskedApiKey && maskedApiKey.startsWith(value)) {
      setApiKeyInput("");
      return;
    }
    setApiKeyInput(value);
  }

  function patchPrompt(key: BrainPromptKey, prompt: string) {
    setPrompts((current) =>
      current
        ? {
            ...current,
            [key]: {
              ...current[key],
              prompt
            }
          }
        : current
    );
  }

  async function savePrompt(key: BrainPromptKey) {
    const prompt = prompts?.[key];
    if (!prompt) return;
    setSaving(true);
    setMessage(undefined);
    try {
      const updated = await updateBrainPrompt(key, prompt.prompt);
      setPrompts(updated);
      setMessage(`${prompt.label} prompt saved.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Prompt save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function runTest() {
    setSaving(true);
    setMessage(undefined);
    try {
      const result = await testBrain(provider);
      setMessage(result.ok ? "Brain provider is configured." : `Brain is not ready: ${result.reason ?? result.error ?? "unknown"}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Brain test failed.");
    } finally {
      setSaving(false);
    }
  }

  if (!config || !providerConfig) {
    return (
      <div className="empty-detail">
        <BrainCircuit size={28} />
        <span>{message ?? t("brain.loading")}</span>
      </div>
    );
  }

  return (
    <div className="brain-panel">
      {message ? <div className="info-banner">{message}</div> : null}

      <section className="brain-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-gap">{t("common.model")}</span>
            <h2>{t("brain.modelConfig")}</h2>
          </div>
          <div className="detail-actions">
            <button className="mini-button" disabled={saving} type="button" onClick={() => void runTest()}>
              <BrainCircuit size={16} />
              <span>{t("common.test")}</span>
            </button>
            <button className="primary-button" disabled={saving} type="button" onClick={() => void saveConfig()}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              <span>{t("common.saveConfig")}</span>
            </button>
          </div>
        </div>

        <div className="field-grid model-config-grid">
          <label>
            <span>{t("common.provider")}</span>
            <select
              value={provider}
              onChange={(event) => {
                setProvider(event.target.value as BrainProvider);
                setApiKeyInput("");
                setApiKeyEditing(false);
              }}
            >
              {brainProviderTypes.map((item) => (
                <option key={item} value={item}>
                  {brainProviderLabels[item]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{t("common.baseUrl")}</span>
            <input value={providerConfig.base_url} onChange={(event) => patchProviderConfig({ base_url: event.target.value })} />
          </label>
          <label>
            <span>{t("common.model")}</span>
            <input value={providerConfig.model} onChange={(event) => patchProviderConfig({ model: event.target.value })} />
          </label>
          <label>
            <span>{t("common.apiKey")}</span>
            <input
              className={providerConfig.configured && !apiKeyEditing ? "api-key-masked" : undefined}
              type={apiKeyEditing ? "password" : "text"}
              value={apiKeyEditing ? apiKeyInput : providerConfig.api_key}
              onFocus={(event) => {
                if (!apiKeyEditing && providerConfig.api_key) event.currentTarget.select();
              }}
              onBlur={() => {
                if (apiKeyEditing && !apiKeyInput.trim()) setApiKeyEditing(false);
              }}
              onChange={(event) => changeApiKeyInput(event.target.value)}
              placeholder={providerConfig.configured ? t("brain.savedApiKey") : t("brain.pasteApiKey")}
            />
          </label>
          <div className="provider-save-state">
            <span>{providerConfig.enabled ? t("brain.activeProvider") : t("brain.selectedProvider")}</span>
            <span>{providerConfig.configured || apiKeyInput.trim() ? t("brain.apiKeyConfigured") : t("brain.apiKeyMissing")}</span>
          </div>
          <label>
            <span>{t("common.temperature")}</span>
            <input
              type="number"
              min="0"
              max="2"
              step="0.1"
              value={providerConfig.temperature}
              onChange={(event) => patchProviderConfig({ temperature: Number(event.target.value) })}
            />
          </label>
          <label>
            <span>{t("common.maxTokens")}</span>
            <input
              type="number"
              min="256"
              step="256"
              value={providerConfig.max_tokens}
              onChange={(event) => patchProviderConfig({ max_tokens: Number(event.target.value) })}
            />
          </label>
        </div>
      </section>

      <section className="brain-section prompt-skill-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-decision">{t("brain.skills")}</span>
            <h2>{t("brain.promptSkills")}</h2>
          </div>
        </div>

        <div className="prompt-skill-list">
          {brainFunctions.map((item) => (
            <div className="prompt-skill-row" key={item.key}>
              <div className="prompt-skill-summary">
                <span className="type-pill type-decision">Skill</span>
                <h3>{prompts?.[item.key]?.label ?? item.title}</h3>
                <p>{item.description}</p>
              </div>
              <div className="prompt-skill-editor">
                <div className="prompt-skill-actions">
                  <span>{item.key.replace(/_/g, " ")}</span>
                  <button className="primary-button" disabled={saving || !prompts?.[item.key]} type="button" onClick={() => void savePrompt(item.key)}>
                    <Save size={16} />
                    <span>{t("common.savePrompt")}</span>
                  </button>
                </div>
                <textarea
                  className="prompt-textarea"
                  value={prompts?.[item.key]?.prompt ?? ""}
                  onChange={(event) => patchPrompt(item.key, event.target.value)}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function IntegrationsPanel() {
  const [telegramConfig, setTelegramConfig] = useState<TelegramIntegrationPublicConfig | undefined>();
  const [telegramStatus, setTelegramStatus] = useState<TelegramIntegrationStatus | undefined>();
  const [telegramTokenInput, setTelegramTokenInput] = useState("");
  const [telegramTokenEditing, setTelegramTokenEditing] = useState(false);
  const [pairingCode, setPairingCode] = useState<TelegramPairingCode | undefined>();
  const [inboundMessages, setInboundMessages] = useState<InboundMessage[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | undefined>();

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [nextConfig, nextStatus, nextInboundMessages] = await Promise.all([
          loadTelegramConfig(),
          loadTelegramStatus(),
          loadInboundMessages({ limit: 8 })
        ]);
        if (!mounted) return;
        setTelegramConfig(nextConfig);
        setTelegramStatus(nextStatus);
        setInboundMessages(nextInboundMessages);
        setTelegramTokenInput("");
        setTelegramTokenEditing(false);
      } catch (error) {
        if (!mounted) return;
        setMessage(error instanceof Error ? error.message : "Failed to load integrations.");
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  function patchTelegramConfig(patch: Partial<TelegramIntegrationPublicConfig>) {
    setTelegramConfig((current) => (current ? { ...current, ...patch } : current));
  }

  function changeTelegramTokenInput(value: string) {
    const maskedToken = telegramConfig?.bot_token ?? "";
    setTelegramTokenEditing(true);

    if (maskedToken && value.startsWith(maskedToken)) {
      setTelegramTokenInput(value.slice(maskedToken.length));
      return;
    }
    if (maskedToken && maskedToken.startsWith(value)) {
      setTelegramTokenInput("");
      return;
    }
    setTelegramTokenInput(value);
  }

  async function saveTelegram() {
    if (!telegramConfig) return;
    setSaving(true);
    setMessage(undefined);
    try {
      const updated = await updateTelegramConfig({
        enabled: telegramConfig.enabled,
        poll_interval_ms: telegramConfig.poll_interval_ms,
        long_poll_timeout_sec: telegramConfig.long_poll_timeout_sec,
        auto_ack: telegramConfig.auto_ack,
        ...(telegramTokenEditing && telegramTokenInput.trim() ? { bot_token: telegramTokenInput } : {})
      });
      const [status, nextInboundMessages] = await Promise.all([loadTelegramStatus(), loadInboundMessages({ limit: 8 })]);
      setTelegramConfig(updated);
      setTelegramStatus(status);
      setInboundMessages(nextInboundMessages);
      setTelegramTokenInput("");
      setTelegramTokenEditing(false);
      setMessage(updated.enabled ? "Telegram integration saved and polling." : "Telegram integration saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Telegram save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function testTelegram() {
    setSaving(true);
    setMessage(undefined);
    try {
      const result = await testTelegramConfig(telegramTokenEditing && telegramTokenInput.trim() ? telegramTokenInput : undefined);
      const [nextConfig, nextStatus, nextInboundMessages] = await Promise.all([
        loadTelegramConfig(),
        loadTelegramStatus(),
        loadInboundMessages({ limit: 8 })
      ]);
      setTelegramConfig(nextConfig);
      setTelegramStatus(nextStatus);
      setInboundMessages(nextInboundMessages);
      setMessage(
        result.ok
          ? result.webhook_conflict
            ? "Telegram token works, but webhook mode is active for this bot."
            : `Telegram token works${result.bot?.username ? ` for @${result.bot.username}` : ""}.`
          : `Telegram is not ready: ${result.error ?? "unknown"}`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Telegram test failed.");
    } finally {
      setSaving(false);
    }
  }

  async function createPairing() {
    setSaving(true);
    setMessage(undefined);
    try {
      const code = await createTelegramPairingCode();
      setPairingCode(code);
      await navigator.clipboard?.writeText(code.code);
      setMessage("Telegram pairing code generated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Pairing code failed.");
    } finally {
      setSaving(false);
    }
  }

  async function syncTelegram() {
    setSaving(true);
    setMessage(undefined);
    try {
      const result = await syncTelegramNow();
      const [nextConfig, nextStatus, nextInboundMessages] = await Promise.all([
        loadTelegramConfig(),
        loadTelegramStatus(),
        loadInboundMessages({ limit: 8 })
      ]);
      setTelegramConfig(nextConfig);
      setTelegramStatus(nextStatus);
      setInboundMessages(nextInboundMessages);
      setMessage(
        result.ok
          ? `Telegram sync complete: ${result.updates_seen} updates, ${result.leads_created} Leads.`
          : `Telegram sync failed: ${result.error ?? "unknown"}`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Telegram sync failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="brain-panel integrations-panel">
      {message ? <div className="info-banner">{message}</div> : null}

      <section className="brain-section integration-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-note">Connector</span>
            <h2>Telegram</h2>
          </div>
          <div className="detail-actions">
            <button className="mini-button" disabled={saving} type="button" onClick={() => void testTelegram()}>
              <KeyRound size={16} />
              <span>Test</span>
            </button>
            <button className="mini-button" disabled={saving} type="button" onClick={() => void createPairing()}>
              <Copy size={16} />
              <span>Pair Code</span>
            </button>
            <button className="mini-button" disabled={saving} type="button" onClick={() => void syncTelegram()}>
              <RefreshCw size={16} />
              <span>Sync</span>
            </button>
            <button className="primary-button" disabled={saving || !telegramConfig} type="button" onClick={() => void saveTelegram()}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              <span>Save Telegram</span>
            </button>
          </div>
        </div>

        {telegramConfig ? (
          <>
            <div className="field-grid telegram-config-grid">
              <label>
                <span>Bot Token</span>
                <input
                  className={telegramConfig.configured && !telegramTokenEditing ? "api-key-masked" : undefined}
                  type={telegramTokenEditing ? "password" : "text"}
                  value={telegramTokenEditing ? telegramTokenInput : telegramConfig.bot_token}
                  onFocus={(event) => {
                    if (!telegramTokenEditing && telegramConfig.bot_token) event.currentTarget.select();
                  }}
                  onBlur={() => {
                    if (telegramTokenEditing && !telegramTokenInput.trim()) setTelegramTokenEditing(false);
                  }}
                  onChange={(event) => changeTelegramTokenInput(event.target.value)}
                  placeholder={telegramConfig.configured ? "Saved bot token" : "Paste BotFather token"}
                />
              </label>
              <label>
                <span>Poll Interval</span>
                <input
                  type="number"
                  min="1000"
                  step="500"
                  value={telegramConfig.poll_interval_ms}
                  onChange={(event) => patchTelegramConfig({ poll_interval_ms: Number(event.target.value) })}
                />
              </label>
              <label>
                <span>Long Poll Timeout</span>
                <input
                  type="number"
                  min="1"
                  max="50"
                  step="1"
                  value={telegramConfig.long_poll_timeout_sec}
                  onChange={(event) => patchTelegramConfig({ long_poll_timeout_sec: Number(event.target.value) })}
                />
              </label>
              <div className="telegram-toggle-row">
                <label className="checkbox-field">
                  <input type="checkbox" checked={telegramConfig.enabled} onChange={(event) => patchTelegramConfig({ enabled: event.target.checked })} />
                  <span>Enabled</span>
                </label>
                <label className="checkbox-field">
                  <input type="checkbox" checked={telegramConfig.auto_ack} onChange={(event) => patchTelegramConfig({ auto_ack: event.target.checked })} />
                  <span>Auto Ack</span>
                </label>
              </div>
            </div>

            <div className="telegram-status-grid">
              <span>{telegramStatus?.running ? "Polling" : "Stopped"}</span>
              <span>{telegramConfig.configured || telegramTokenInput.trim() ? "Token configured" : "Token missing"}</span>
              <span>{telegramConfig.bot_username ? `@${telegramConfig.bot_username}` : "Bot untested"}</span>
              <span>{telegramStatus?.paired_chat_count ?? telegramConfig.paired_chats.length} paired chats</span>
              <span>{telegramStatus?.last_sync_at ? `Last sync ${formatShortDate(telegramStatus.last_sync_at)}` : "No sync yet"}</span>
              {telegramStatus?.last_error ? <span className="status-warning">{telegramStatus.last_error}</span> : null}
              {telegramStatus?.webhook_url ? <span className="status-warning">Webhook active</span> : null}
            </div>

            {pairingCode ? (
              <div className="pairing-code-panel">
                <span>Pairing Code</span>
                <strong>{pairingCode.code}</strong>
                <small>Expires {formatShortDate(pairingCode.expires_at)}</small>
              </div>
            ) : null}

            <div className="paired-chat-list">
              {telegramConfig.paired_chats.length > 0 ? (
                telegramConfig.paired_chats.map((chat) => (
                  <div className="paired-chat-row" key={chat.chat_id}>
                    <MessageSquare size={16} />
                    <strong>{chat.display_name || chat.username || chat.chat_id}</strong>
                    <span>{chat.chat_type}</span>
                    <span>{chat.enabled ? "Enabled" : "Disabled"}</span>
                  </div>
                ))
              ) : (
                <div className="empty-inline">No paired Telegram chats</div>
              )}
            </div>
          </>
        ) : (
          <div className="empty-inline">Loading Telegram integration</div>
        )}
      </section>

      <section className="brain-section integration-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-evidence">Routes</span>
            <h2>Recent inbound messages</h2>
          </div>
          <button
            className="mini-button"
            disabled={saving}
            type="button"
            onClick={async () => {
              setSaving(true);
              try {
                setInboundMessages(await loadInboundMessages({ limit: 8 }));
              } finally {
                setSaving(false);
              }
            }}
          >
            <RefreshCw size={16} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="inbound-message-list">
          {inboundMessages.length > 0 ? (
            inboundMessages.map((item) => (
              <div className="inbound-message-row" key={item.id}>
                <MessageSquare size={16} />
                <div>
                  <strong>{item.body || item.source_id || "Inbound event"}</strong>
                  <span>{[item.source_type, item.sender, formatShortDate(item.received_at)].filter(Boolean).join(" · ")}</span>
                </div>
                <span>{item.route_mode}</span>
                <span>{item.route_outcome ?? item.status}</span>
              </div>
            ))
          ) : (
            <div className="empty-inline">No inbound messages yet</div>
          )}
        </div>
      </section>
    </div>
  );
}

function ThreadPanel({
  thread,
  sourceLead,
  disabled,
  onSave
}: {
  thread: Thread;
  sourceLead?: Lead;
  disabled: boolean;
  onSave: (thread: Thread) => Promise<void>;
}) {
  const [draft, setDraft] = useState(thread);

  useEffect(() => {
    setDraft(thread);
  }, [thread]);

  return (
    <form
      className="detail-form"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave(draft);
      }}
    >
      <div className="detail-head">
        <div>
          <span className={`type-pill type-${draft.type}`}>{draft.type}</span>
          <h2>{draft.title || "Untitled thread"}</h2>
        </div>
        <button className="primary-button" disabled={disabled} type="submit">
          {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
          <span>Save</span>
        </button>
      </div>

      <div className="field-grid">
        <label>
          <span>Status</span>
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as Thread["status"] })}>
            {threadStatuses.map((status) => (
              <option value={status} key={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Classification Tags</span>
          <input
            value={draft.classification_tags.join(", ")}
            onChange={(event) => setDraft({ ...draft, classification_tags: splitTopics(event.target.value) })}
          />
        </label>
      </div>

      <label className="full-field">
        <span>Title</span>
        <input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
      </label>

      <label className="full-field">
        <span>Knowledge Tags</span>
        <input value={formatDisplayTags(draft.knowledge_tags)} onChange={(event) => setDraft({ ...draft, knowledge_tags: splitTopics(event.target.value) })} />
      </label>

      {draft.type === "idea" ? (
        <label className="full-field">
          <span>Problem</span>
          <input value={draft.problem} onChange={(event) => setDraft({ ...draft, problem: event.target.value })} />
        </label>
      ) : (
        <>
          <label className="full-field">
            <span>Question</span>
            <input value={draft.question} onChange={(event) => setDraft({ ...draft, question: event.target.value })} />
          </label>
          <label className="full-field">
            <span>Human Answer</span>
            <input value={draft.answer} onChange={(event) => setDraft({ ...draft, answer: event.target.value })} />
          </label>
        </>
      )}

      <label className="full-field grow">
        <span>Description</span>
        <textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
      </label>

      <ArtifactTracePanel
        title="Artifact Trace"
        rows={[
          { label: "Source", value: sourceLead?.source ?? readStringMeta(draft.meta, "generated_from") ?? "manual" },
          { label: "Source lead", value: draft.lead_id ?? "manual thread" },
          { label: "Source fields", value: draft.lead_id ? "lead.raw_content, lead.summary, lead.tags" : "manual title, description, problem/question" },
          { label: "Proposal reason", value: readStringMeta(draft.meta, "proposal_reason") ?? (draft.lead_id ? "existing_thread" : "manual") }
        ]}
        chips={[
          { label: "knowledge", values: draft.knowledge_tags },
          { label: "classification", values: draft.classification_tags },
          { label: "source lead tags", values: sourceLead ? [...sourceLead.knowledge_tags, ...sourceLead.classification_tags] : [] }
        ]}
        sourceExcerpt={sourceLead?.raw_content}
      />
    </form>
  );
}

function TagGroup({ label, values, emptyLabel }: { label: string; values: string[]; emptyLabel: string }) {
  const displayValues = displayTagValues(values);
  return (
    <div className="trace-chip-group">
      <span>{label}</span>
      <div className="tag-strip">
        {displayValues.length > 0 ? displayValues.map((value) => <span key={value}>{value}</span>) : <span className="muted-tag">{emptyLabel}</span>}
      </div>
    </div>
  );
}

function ArtifactTracePanel({
  title,
  rows,
  chips,
  sourceExcerpt,
  t = fallbackT
}: {
  title: string;
  rows: Array<{ label: string; value?: string | number | null }>;
  chips?: Array<{ label: string; values: string[] }>;
  sourceExcerpt?: string;
  t?: Translator;
}) {
  return (
    <section className="trace-panel" aria-label={title}>
      <div className="section-head-row">
        <div>
          <span className="type-pill type-decision">Trace</span>
          <h3>{title}</h3>
        </div>
      </div>
      <div className="trace-grid">
        {rows.map((row) => (
          <div className="trace-row" key={row.label}>
            <span>{row.label}</span>
            <strong>{formatTraceValue(row.value)}</strong>
          </div>
        ))}
      </div>
      {chips?.length ? (
        <div className="trace-chip-groups">
          {chips.map((group) => (
            <TagGroup label={group.label} values={group.values} emptyLabel={t("common.none")} key={group.label} />
          ))}
        </div>
      ) : null}
      {sourceExcerpt ? (
        <div className="trace-source-excerpt">
          <span>{t("common.sourceExcerpt")}</span>
          <p>{sourceExcerpt}</p>
        </div>
      ) : null}
    </section>
  );
}

function ProjectWorkspace({
  project,
  disabled,
  entries,
  leads,
  threads,
  onCreate,
  onSave,
  onDelete
}: {
  project: Project;
  disabled: boolean;
  entries: MemoryEntry[];
  leads: Lead[];
  threads: Thread[];
  onCreate: (input: ProjectInput) => Promise<void>;
  onSave: (id: string, input: ProjectInput) => Promise<void>;
  onDelete: (project: Project) => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<ProjectWorkspaceTab>("overview");
  const [reports, setReports] = useState<WeeklyReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);

  const projectKnowledge = useMemo(
    () => entries.filter((entry) => entry.project === project.name && entry.status !== "archived"),
    [entries, project.name]
  );
  const projectLeads = useMemo(() => leads.filter((lead) => leadMatchesProject(lead, project.name)), [leads, project.name]);
  const projectLeadIds = useMemo(() => new Set(projectLeads.map((lead) => lead.id)), [projectLeads]);
  const projectThreads = useMemo(
    () =>
      threads.filter(
        (thread) =>
          (thread.lead_id ? projectLeadIds.has(thread.lead_id) : false) ||
          tagsMatchProject(thread.classification_tags, project.name) ||
          metaMatchesProject(thread.meta, project.name)
      ),
    [project.name, projectLeadIds, threads]
  );
  const latestKnowledge = projectKnowledge.slice(0, 4);
  const latestReports = reports.slice(0, 4);
  const processedLeads = projectLeads.filter((lead) => lead.status !== "inbox");

  useEffect(() => {
    setActiveTab("overview");
  }, [project.id]);

  useEffect(() => {
    let cancelled = false;
    setReportsLoading(true);
    void loadWeeklyReports({ project: project.name, limit: 100 })
      .then((items) => {
        if (!cancelled) setReports(items);
      })
      .finally(() => {
        if (!cancelled) setReportsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [project.name]);

  const tabs: Array<{ key: ProjectWorkspaceTab; label: string; count?: number }> = [
    { key: "overview", label: "Overview" },
    { key: "leads", label: "Leads", count: projectLeads.length },
    { key: "knowledge", label: "Knowledge", count: projectKnowledge.length },
    { key: "threads", label: "Threads", count: projectThreads.length },
    { key: "reports", label: "Reports", count: reports.length },
    { key: "agent-runs", label: "Agent Runs", count: processedLeads.length },
    { key: "access", label: "Access" }
  ];

  return (
    <div className="project-workspace">
      <div className="project-workspace-head">
        <div>
          <span className={`project-status status-${project.status}`}>{project.status}</span>
          <p>{project.description || "No description yet"}</p>
        </div>
        <div className="workspace-metrics">
          <Metric label="Knowledge" value={projectKnowledge.length} />
          <Metric label="Leads" value={projectLeads.length} />
          <Metric label="Threads" value={projectThreads.length} />
          <Metric label="Reports" value={reports.length} />
        </div>
      </div>

      <div className="project-workspace-tabs" role="tablist" aria-label={`${project.name} workspace`}>
        {tabs.map((tab) => (
          <button
            className={activeTab === tab.key ? "workspace-tab active" : "workspace-tab"}
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" ? <b>{tab.count}</b> : null}
          </button>
        ))}
      </div>

      <div className="project-workspace-body">
        {activeTab === "overview" ? (
          <div className="project-overview-grid">
            <section className="workspace-section">
              <div className="section-head-row">
                <div>
                  <span className="type-pill type-progress">Knowledge</span>
                  <h3>Recent knowledge</h3>
                </div>
                <button className="mini-button" type="button" onClick={() => setActiveTab("knowledge")}>
                  <BookOpen size={15} />
                  <span>Open Knowledge</span>
                </button>
              </div>
              <div className="workspace-card-list">
                {latestKnowledge.map((entry) => (
                  <div className="workspace-card" key={entry.id}>
                    <div className="entry-row-top">
                      <span className={`type-pill type-${entry.type}`}>{entryTypeLabel(entry.type)}</span>
                      <time>{formatShortDate(entry.updated_at)}</time>
                    </div>
                    <strong>{entry.summary}</strong>
                    <span>{formatDisplayTags(entry.topics.slice(0, 3)) || "No topics"}</span>
                  </div>
                ))}
                {latestKnowledge.length === 0 ? <div className="compact-empty">No confirmed knowledge yet</div> : null}
              </div>
            </section>

            <section className="workspace-section">
              <div className="section-head-row">
                <div>
                  <span className="type-pill type-decision">Reports</span>
                  <h3>{reportsLoading ? "Loading reports" : "Recent reports"}</h3>
                </div>
                <button className="mini-button" type="button" onClick={() => setActiveTab("reports")}>
                  <FileText size={15} />
                  <span>Write Weekly</span>
                </button>
              </div>
              <div className="workspace-card-list">
                {latestReports.map((report) => (
                  <ProjectReportCard report={report} key={report.id} />
                ))}
                {!reportsLoading && latestReports.length === 0 ? <div className="compact-empty">No reports for this project yet</div> : null}
              </div>
            </section>
          </div>
        ) : null}

        {activeTab === "leads" ? (
          <section className="workspace-section">
            <div className="section-head-row">
              <div>
                <span className="type-pill type-note">Leads</span>
                <h3>{projectLeads.length} project leads</h3>
              </div>
            </div>
            <div className="workspace-card-list">
              {projectLeads.map((lead) => (
                <div className="workspace-card" key={lead.id}>
                  <div className="entry-row-top">
                    <span className="type-pill type-note">Lead</span>
                    <time>{formatShortDate(lead.updated_at)}</time>
                  </div>
                  <strong>{lead.summary}</strong>
                  <span>{lead.raw_content}</span>
                  <div className="entry-row-bottom">
                    <span>{lead.source}</span>
                    <span className={`status-dot status-${lead.status}`}>{lead.status}</span>
                  </div>
                </div>
              ))}
              {projectLeads.length === 0 ? <div className="compact-empty">No leads classified to this project yet</div> : null}
            </div>
          </section>
        ) : null}

        {activeTab === "knowledge" ? (
          <section className="workspace-section">
            <div className="section-head-row">
              <div>
                <span className="type-pill type-progress">Knowledge</span>
                <h3>{projectKnowledge.length} confirmed items</h3>
              </div>
            </div>
            <div className="workspace-card-list">
              {projectKnowledge.map((entry) => (
                <div className="workspace-card" key={entry.id}>
                  <div className="entry-row-top">
                    <span className={`type-pill type-${entry.type}`}>{entryTypeLabel(entry.type)}</span>
                    <time>{formatShortDate(entry.updated_at)}</time>
                  </div>
                  <strong>{entry.summary}</strong>
                  <span>{entry.raw_content}</span>
                  <div className="entry-row-bottom">
                    <span>{formatDisplayTags(entry.topics.slice(0, 3)) || "No topics"}</span>
                    <span className={`status-dot status-${entry.status}`}>{entryStatusLabel(entry.status)}</span>
                  </div>
                </div>
              ))}
              {projectKnowledge.length === 0 ? <div className="compact-empty">No confirmed knowledge for this project</div> : null}
            </div>
          </section>
        ) : null}

        {activeTab === "threads" ? (
          <section className="workspace-section">
            <div className="section-head-row">
              <div>
                <span className="type-pill type-idea">Threads</span>
                <h3>{projectThreads.length} project threads</h3>
              </div>
            </div>
            <div className="workspace-card-list">
              {projectThreads.map((thread) => (
                <div className="workspace-card" key={thread.id}>
                  <div className="entry-row-top">
                    <span className={`type-pill type-${thread.type}`}>{thread.type}</span>
                    <time>{formatShortDate(thread.updated_at)}</time>
                  </div>
                  <strong>{thread.title}</strong>
                  <span>{thread.type === "gap" ? thread.question || thread.description : thread.problem || thread.description}</span>
                  <div className="entry-row-bottom">
                    <span>{thread.lead_id ? "from lead" : "manual"}</span>
                    <span className={`status-dot status-${thread.status}`}>{thread.status}</span>
                  </div>
                </div>
              ))}
              {projectThreads.length === 0 ? <div className="compact-empty">No idea or gap threads for this project</div> : null}
            </div>
          </section>
        ) : null}

        {activeTab === "reports" ? (
          <ProjectReportsPanel
            project={project}
            reports={reports}
            reportsLoading={reportsLoading}
            entries={projectKnowledge}
            onReportsChange={setReports}
          />
        ) : null}

        {activeTab === "agent-runs" ? (
          <section className="workspace-section">
            <div className="section-head-row">
              <div>
                <span className="type-pill type-gap">Agent Runs</span>
                <h3>Pipeline visibility</h3>
              </div>
            </div>
            <div className="workspace-metric-grid">
              <Metric label="Leads processed" value={processedLeads.length} />
              <Metric label="Threaded" value={projectLeads.filter((lead) => lead.status === "threaded").length} />
              <Metric label="Triaged only" value={projectLeads.filter((lead) => lead.status === "triaged").length} />
            </div>
            <div className="info-banner">
              Agent run history will live here after PipelineRun and AgentStep are promoted from metadata into first-class records.
            </div>
          </section>
        ) : null}

        {activeTab === "access" ? (
          <div className="project-access-grid">
            <section className="workspace-section project-settings-section">
              <ProjectPanel
                project={project}
                disabled={disabled}
                onCreate={onCreate}
                onSave={onSave}
                onDelete={onDelete}
                showAccess={false}
              />
              <ProjectTopicKeyPanel project={project} />
            </section>
            <ProjectAccessPanel project={project} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ProjectReportCard({ report }: { report: WeeklyReport }) {
  return (
    <div className="workspace-card">
      <div className="entry-row-top">
        <span className="type-pill type-decision">Weekly</span>
        <time>{formatShortDate(report.updated_at)}</time>
      </div>
      <strong>{report.title}</strong>
      <span>{formatWeekRange(report.week_start)}</span>
      <div className="entry-row-bottom">
        <span>{report.source_entry_ids.length} source items</span>
        <span className={`status-dot status-${report.status}`}>{report.status}</span>
      </div>
    </div>
  );
}

function ProjectReportsPanel({
  project,
  reports,
  reportsLoading,
  entries,
  onReportsChange
}: {
  project: Project;
  reports: WeeklyReport[];
  reportsLoading: boolean;
  entries: MemoryEntry[];
  onReportsChange: Dispatch<SetStateAction<WeeklyReport[]>>;
}) {
  const [weekStart, setWeekStart] = useState(currentWeekStart());
  const [knowledgeFrom, setKnowledgeFrom] = useState(currentWeekStart());
  const [knowledgeTo, setKnowledgeTo] = useState(addInputDays(currentWeekStart(), 6));
  const [templates, setTemplates] = useState<WeeklyTemplate[]>([]);
  const [topicKeys, setTopicKeys] = useState<ProjectTopicKey[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [selectedReportId, setSelectedReportId] = useState<string | undefined>();
  const [busy, setBusy] = useState<string | undefined>();
  const [message, setMessage] = useState("");
  const templateImportRef = useRef<HTMLInputElement>(null);
  const reportImportRef = useRef<HTMLInputElement>(null);
  const [editor, setEditor] = useState<{
    title: string;
    status: WeeklyReportStatus;
    content_markdown: string;
    human_notes: string;
  }>({
    title: "",
    status: "draft",
    content_markdown: "",
    human_notes: ""
  });

  const weekReports = useMemo(() => reports.filter((report) => report.week_start === weekStart), [reports, weekStart]);
  const selectedReport = reports.find((report) => report.id === selectedReportId);
  const selectedTemplate = templates.find((template) => template.id === selectedTemplateId);
  const selectedReportTemplate = templates.find((template) => template.id === selectedReport?.template_id);
  const sourceEntries = useMemo(
    () => entries.filter((entry) => isEntryInsideDateWindow(entry, knowledgeFrom, knowledgeTo)),
    [entries, knowledgeFrom, knowledgeTo]
  );
  const pushReadiness = useMemo(
    () => buildMemberPushReadiness(sourceEntries, weekReports, topicKeys),
    [sourceEntries, weekReports, topicKeys]
  );
  const canGenerate = !busy && Boolean(selectedTemplateId);

  useEffect(() => {
    setWeekStart(currentWeekStart());
    setKnowledgeFrom(currentWeekStart());
    setKnowledgeTo(addInputDays(currentWeekStart(), 6));
    setSelectedReportId(undefined);
    setMessage("");
  }, [project.id]);

  useEffect(() => {
    let cancelled = false;
    void loadWeeklyTemplates().then((items) => {
      if (cancelled) return;
      setTemplates(items);
      setSelectedTemplateId((current) => (current && items.some((item) => item.id === current) ? current : items[0]?.id ?? ""));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadProjectTopicKeys(project.id).then((items) => {
      if (!cancelled) setTopicKeys(items);
    });
    return () => {
      cancelled = true;
    };
  }, [project.id]);

  useEffect(() => {
    setSelectedReportId((current) => {
      if (current && weekReports.some((report) => report.id === current)) return current;
      return weekReports[0]?.id;
    });
  }, [weekReports]);

  useEffect(() => {
    if (!selectedReport) {
      setEditor({ title: "", status: "draft", content_markdown: "", human_notes: "" });
      return;
    }
    setEditor({
      title: selectedReport.title,
      status: selectedReport.status,
      content_markdown: selectedReport.content_markdown || selectedReport.draft_markdown,
      human_notes: selectedReport.human_notes
    });
  }, [selectedReport?.id, selectedReport?.updated_at]);

  function setWeekFromDate(value: string) {
    const nextWeekStart = startOfWeekInput(value);
    setWeekStart(nextWeekStart);
    setKnowledgeFrom(nextWeekStart);
    setKnowledgeTo(addInputDays(nextWeekStart, 6));
  }

  async function generateReport() {
    if (!selectedTemplateId) {
      setMessage("Select or import a project report template first.");
      return;
    }
    setBusy("generate");
    setMessage("");
    try {
      const report = await createWeeklyDraft({
        weekStart,
        knowledgeFrom,
        knowledgeTo,
        projects: [project.name],
        template_id: selectedTemplateId
      });
      onReportsChange((current) => upsertWeeklyReport(current, report));
      setSelectedReportId(report.id);
      setMessage("Project weekly report generated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to generate project report.");
    } finally {
      setBusy(undefined);
    }
  }

  async function saveReport() {
    if (!selectedReport) return;
    setBusy("save");
    setMessage("");
    try {
      const saved = await updateWeeklyReport(selectedReport.id, {
        title: editor.title,
        status: editor.status,
        draft_markdown: editor.content_markdown,
        content_markdown: editor.content_markdown,
        human_notes: editor.human_notes
      });
      onReportsChange((current) => upsertWeeklyReport(current, saved));
      setMessage("Project report saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to save project report.");
    } finally {
      setBusy(undefined);
    }
  }

  async function reviewReport() {
    if (!selectedReport) return;
    setBusy("review");
    setMessage("");
    try {
      const reviewed = await reviewWeeklyReport(selectedReport.id);
      onReportsChange((current) => upsertWeeklyReport(current, reviewed));
      setMessage("Review generated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to review project report.");
    } finally {
      setBusy(undefined);
    }
  }

  async function exportReport(format: "markdown" | "docx") {
    if (!selectedReport) return;
    setBusy(`export-${format}`);
    setMessage("");
    try {
      downloadWeeklyExport(await exportWeeklyReport(selectedReport.id, format));
      setMessage(`Exported ${format}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to export project report.");
    } finally {
      setBusy(undefined);
    }
  }

  async function importTemplateFile(file?: File) {
    if (!file) return;
    setBusy("template-import");
    setMessage("");
    try {
      const format = inferWeeklyFileFormat(file);
      const template = await importWeeklyTemplate({
        source_type: format === "docx" ? "docx" : "markdown",
        filename: file.name,
        name: stripFileExtension(file.name),
        description: `${project.name} report template`,
        ...(format === "docx" ? { content_base64: await readFileAsBase64(file) } : { content: await file.text() })
      });
      setTemplates((current) => [template, ...current.filter((item) => item.id !== template.id)]);
      setSelectedTemplateId(template.id);
      setMessage("Project report template imported.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to import project template.");
    } finally {
      setBusy(undefined);
    }
  }

  async function importReportFile(file?: File) {
    if (!file) return;
    setBusy("report-import");
    setMessage("");
    try {
      const format = inferWeeklyFileFormat(file);
      const report = await importWeeklyReport({
        format,
        filename: file.name,
        weekStart,
        projects: [project.name],
        template_id: selectedTemplateId || undefined,
        status: "draft",
        ...(format === "docx" ? { content_base64: await readFileAsBase64(file) } : { content: await file.text() })
      });
      onReportsChange((current) => upsertWeeklyReport(current, report));
      setSelectedReportId(report.id);
      setMessage("Project weekly report imported.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to import project report.");
    } finally {
      setBusy(undefined);
    }
  }

  async function exportProjectMarkdown() {
    setBusy("export-project");
    setMessage("");
    try {
      const output = await exportProjectWeeklyReports(project.id, { weekStart, knowledgeFrom, knowledgeTo });
      downloadWeeklyExport(output);
      setMessage(`Exported project Markdown bundle (${output.report_count ?? weekReports.length} reports).`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to export project Markdown.");
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <section className="project-report-studio">
      <input
        ref={templateImportRef}
        hidden
        type="file"
        accept=".md,.markdown,.docx"
        onChange={(event) => {
          void importTemplateFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
      <input
        ref={reportImportRef}
        hidden
        type="file"
        accept=".md,.markdown,.docx"
        onChange={(event) => {
          void importReportFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
      <div className="weekly-calendar">
        <div className="section-head-row">
          <div>
            <span className="type-pill type-decision">Reports</span>
            <h3>{formatWeekRange(weekStart)}</h3>
          </div>
          <div className="detail-actions">
            <button className="mini-button" disabled={Boolean(busy)} type="button" onClick={() => void exportProjectMarkdown()}>
              <Download size={15} />
              <span>Export Project MD</span>
            </button>
            <button className="primary-button" disabled={!canGenerate} type="button" onClick={() => void generateReport()}>
              {busy === "generate" ? <Loader2 size={16} className="spin" /> : <Wand2 size={16} />}
              <span>Generate</span>
            </button>
          </div>
        </div>
        <div className="calendar-nav-row">
          <button className="mini-button" type="button" onClick={() => setWeekFromDate(addInputDays(weekStart, -7))}>
            Prev
          </button>
          <label>
            <span>Week</span>
            <input type="date" value={weekStart} onChange={(event) => setWeekFromDate(event.target.value)} />
          </label>
          <label>
            <span>Knowledge from</span>
            <input type="date" value={knowledgeFrom} onChange={(event) => setKnowledgeFrom(event.target.value)} />
          </label>
          <label>
            <span>Knowledge to</span>
            <input type="date" value={knowledgeTo} onChange={(event) => setKnowledgeTo(event.target.value)} />
          </label>
          <button className="mini-button" type="button" onClick={() => setWeekFromDate(addInputDays(weekStart, 7))}>
            Next
          </button>
          <button className="mini-button" type="button" onClick={() => setWeekFromDate(currentWeekStart())}>
            Today
          </button>
        </div>
        <div className="workspace-metric-grid">
          <Metric label="Source items" value={sourceEntries.length} />
          <Metric label="Reports this week" value={weekReports.length} />
          <Metric label="All reports" value={reports.length} />
          <Metric label="Ready" value={reports.filter((report) => report.status === "ready").length} />
        </div>
      </div>

      <section className="push-readiness-panel" aria-label="Member Push Readiness">
        <div className="section-head-row">
          <div>
            <span className="type-pill type-progress">Member Push Readiness</span>
            <h3>{pushReadiness.title}</h3>
          </div>
          <span className={`readiness-badge ${pushReadiness.ready ? "ready" : "blocked"}`}>
            {pushReadiness.ready ? "Ready for approval" : "Needs work"}
          </span>
        </div>
        <div className="readiness-check-grid">
          {pushReadiness.checks.map((check) => (
            <article className={`readiness-check ${check.state}`} key={check.label}>
              {check.state === "ready" ? <CheckCircle2 size={16} /> : <CircleAlert size={16} />}
              <div>
                <strong>{check.label}</strong>
                <span>{check.detail}</span>
              </div>
            </article>
          ))}
        </div>
        <div className="readiness-next-action">
          <strong>Next action</strong>
          <span>{pushReadiness.nextAction}</span>
          {pushReadiness.route ? <code>{pushReadiness.route.topicGroupKey}/{pushReadiness.route.memberKey}</code> : null}
        </div>
        <p>
          Readiness only means the local Project is prepared. SPA still requires an explicit future push approval before anything leaves this Mac.
        </p>
      </section>

      {message ? <div className="info-banner">{message}</div> : null}

      <div className="project-report-layout">
        <aside className="project-report-side">
          <section className="weekly-section project-report-template">
            <div className="section-head-row">
              <div>
                <span className="type-pill type-decision">Template</span>
                <h3>{selectedTemplate?.name ?? "No template selected"}</h3>
              </div>
              <button className="mini-button" disabled={Boolean(busy)} type="button" onClick={() => templateImportRef.current?.click()}>
                <FileUp size={15} />
                <span>Import</span>
              </button>
            </div>
            <label>
              <span>Project report template</span>
              <select value={selectedTemplateId} onChange={(event) => setSelectedTemplateId(event.target.value)}>
                {templates.map((template) => (
                  <option value={template.id} key={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="template-summary-card">
              <span>{selectedTemplate?.source_type ?? "template"}</span>
              <strong>{selectedTemplate?.spa_format.sections.length ?? 0} sections</strong>
              <small>{selectedTemplate?.parse_status ?? "waiting"}</small>
            </div>
          </section>

          <section className="weekly-report-list">
            <div className="section-head-row">
              <div>
                <span className="type-pill type-progress">Week Reports</span>
                <h3>{reportsLoading ? "Loading" : weekReports.length}</h3>
              </div>
              <button className="mini-button" disabled={Boolean(busy)} type="button" onClick={() => reportImportRef.current?.click()}>
                <FileUp size={15} />
                <span>Import</span>
              </button>
            </div>
            <div className="report-list-scroll">
              {weekReports.map((report) => (
                <button
                  className={report.id === selectedReportId ? "report-row active" : "report-row"}
                  key={report.id}
                  type="button"
                  onClick={() => setSelectedReportId(report.id)}
                >
                  <strong>{report.title}</strong>
                  <span>{report.source_entry_ids.length} source items</span>
                  <span className={`status-dot status-${report.status}`}>{report.status}</span>
                </button>
              ))}
              {!reportsLoading && weekReports.length === 0 ? <div className="compact-empty">No project report for this week yet</div> : null}
            </div>
          </section>
        </aside>

        <section className="weekly-editor">
          {selectedReport ? (
            <>
              <div className="weekly-editor-head">
                <div className="field-grid compact-fields">
                  <label>
                    <span>Title</span>
                    <input value={editor.title} onChange={(event) => setEditor({ ...editor, title: event.target.value })} />
                  </label>
                  <label>
                    <span>Status</span>
                    <select value={editor.status} onChange={(event) => setEditor({ ...editor, status: event.target.value as WeeklyReportStatus })}>
                      <option value="draft">draft</option>
                      <option value="ready">ready</option>
                    </select>
                  </label>
                </div>
                <div className="detail-actions">
                  <button className="mini-button" disabled={Boolean(busy)} type="button" onClick={() => void reviewReport()}>
                    {busy === "review" ? <Loader2 size={15} className="spin" /> : <CheckCircle2 size={15} />}
                    <span>Review</span>
                  </button>
                  <button className="mini-button" disabled={Boolean(busy)} type="button" onClick={() => void exportReport("markdown")}>
                    <Download size={15} />
                    <span>MD</span>
                  </button>
                  <button className="mini-button" disabled={Boolean(busy)} type="button" onClick={() => void exportReport("docx")}>
                    <Download size={15} />
                    <span>DOCX</span>
                  </button>
                  <button className="primary-button" disabled={Boolean(busy)} type="button" onClick={() => void saveReport()}>
                    {busy === "save" ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
                    <span>Save</span>
                  </button>
                </div>
              </div>
              <textarea
                className="weekly-output"
                value={editor.content_markdown}
                onChange={(event) => setEditor({ ...editor, content_markdown: event.target.value })}
              />
              <div className="weekly-review-grid">
                <label>
                  <span>Human notes</span>
                  <textarea value={editor.human_notes} onChange={(event) => setEditor({ ...editor, human_notes: event.target.value })} />
                </label>
                <label>
                  <span>AI review</span>
                  <textarea readOnly value={selectedReport.ai_review_markdown} />
                </label>
              </div>
              <ArtifactTracePanel
                title="Weekly Report Trace"
                rows={[
                  { label: "Project", value: selectedReport.project_names.join(", ") || project.name },
                  { label: "Template", value: selectedReportTemplate?.name ?? selectedTemplate?.name ?? selectedReport.template_id ?? "none" },
                  { label: "Week", value: `${selectedReport.week_start} - ${selectedReport.week_end}` },
                  { label: "Knowledge window", value: `${selectedReport.knowledge_from || selectedReport.week_start} - ${selectedReport.knowledge_to || selectedReport.week_end}` },
                  { label: "Source entries", value: selectedReport.source_entry_ids.length },
                  { label: "Human status", value: selectedReport.status }
                ]}
                chips={[
                  { label: "projects", values: selectedReport.project_names },
                  { label: "topics", values: selectedReport.topic_names }
                ]}
              />
            </>
          ) : (
            <div className="empty-detail">
              <FileText size={28} />
              <span>Select or generate this project's weekly report</span>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}

function ProjectPanel({
  project,
  disabled,
  onCreate,
  onSave,
  onDelete,
  showAccess = true
}: {
  project?: Project;
  disabled: boolean;
  onCreate: (input: ProjectInput) => Promise<void>;
  onSave: (id: string, input: ProjectInput) => Promise<void>;
  onDelete: (project: Project) => Promise<void>;
  showAccess?: boolean;
}) {
  const [draft, setDraft] = useState<ProjectInput>({
    name: "",
    description: "",
    status: "active"
  });

  useEffect(() => {
    setDraft({
      name: project?.name ?? "",
      description: project?.description ?? "",
      kind: project?.kind ?? "project",
      status: project?.status ?? "active"
    });
  }, [project]);

  const isNew = !project;
  const isReservedName = draft.name.trim().toLocaleLowerCase() === "inbox";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.name.trim()) return;

    if (project) {
      await onSave(project.id, draft);
      return;
    }

    await onCreate(draft);
  }

  return (
    <form className="detail-form project-panel" onSubmit={submit}>
      <div className="detail-head">
        <div>
          <span className="type-pill type-decision">{isNew ? "New Project" : "Project"}</span>
          <h2>{isNew ? "Create project" : draft.name || "Untitled project"}</h2>
        </div>
        <div className="detail-actions">
          {project ? (
            <button className="danger-button" disabled={disabled} type="button" onClick={() => void onDelete(project)} title="Delete project">
              <Trash2 size={16} />
              <span>Delete</span>
            </button>
          ) : null}
          <button className="primary-button" disabled={disabled || !draft.name.trim() || isReservedName} type="submit">
            {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            <span>{isNew ? "Create" : "Save"}</span>
          </button>
        </div>
      </div>

      {isReservedName ? <div className="info-banner">Inbox is a lead-processing feature, not a project name.</div> : null}

      <div className="field-grid">
        <label>
          <span>Name</span>
          <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label>
          <span>Status</span>
          <select
            value={draft.status}
            onChange={(event) => setDraft({ ...draft, status: event.target.value as ProjectInput["status"] })}
          >
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <label>
          <span>Kind</span>
          <select
            value={draft.kind}
            onChange={(event) => setDraft({ ...draft, kind: event.target.value as ProjectInput["kind"] })}
          >
            {projectKinds.map((kind) => (
              <option value={kind} key={kind}>
                {kind}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="full-field grow">
        <span>Description</span>
        <textarea
          value={draft.description}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          placeholder="Describe the project scope, keywords, goals, related teams, and examples. SPA will use this later as classification context."
        />
      </label>

      {project ? (
        <div className="project-stats">
          <Metric label="Entries" value={project.entry_count} />
          <span>{project.latest_entry_at ? `Latest ${formatFullDate(project.latest_entry_at)}` : "No entries yet"}</span>
        </div>
      ) : null}

      {project && showAccess ? <ProjectAccessPanel project={project} /> : null}
    </form>
  );
}

function ProjectTopicKeyPanel({ project }: { project: Project }) {
  const [keys, setKeys] = useState<ProjectTopicKey[]>([]);
  const [draft, setDraft] = useState<ProjectTopicKeyInput>({
    key: "",
    label: "",
    kind: "project",
    match_type: "contains",
    enabled: true,
    merge_trigger: false,
    merge_target_key: "",
    push_route_key: ""
  });
  const [loading, setLoading] = useState(false);
  const draftRoute = parsePushRouteKey(draft.push_route_key);

  useEffect(() => {
    let cancelled = false;
    setDraft({
      key: "",
      label: "",
      kind: "project",
      match_type: "contains",
      enabled: true,
      merge_trigger: false,
      merge_target_key: "",
      push_route_key: ""
    });
    void loadProjectTopicKeys(project.id).then((items) => {
      if (!cancelled) setKeys(items);
    });
    return () => {
      cancelled = true;
    };
  }, [project.id]);

  async function createKey() {
    if (!draft.key.trim()) return;
    setLoading(true);
    try {
      const created = await createProjectTopicKey(project.id, draft);
      setKeys((current) => [...current, created]);
      setDraft({
        key: "",
        label: "",
        kind: "project",
        match_type: "contains",
        enabled: true,
        merge_trigger: false,
        merge_target_key: "",
        push_route_key: ""
      });
    } finally {
      setLoading(false);
    }
  }

  async function toggleKey(key: ProjectTopicKey, patch: Partial<ProjectTopicKeyInput>) {
    setLoading(true);
    try {
      const updated = await updateProjectTopicKey(project.id, key.id, patch);
      setKeys((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } finally {
      setLoading(false);
    }
  }

  async function deleteKey(keyId: string) {
    setLoading(true);
    try {
      await deleteProjectTopicKey(project.id, keyId);
      setKeys((current) => current.filter((item) => item.id !== keyId));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="project-token-panel project-key-panel">
      <div className="section-head-row">
        <div>
          <span className="type-pill type-evidence">Routing Keys</span>
          <h3>Project / topic keys</h3>
        </div>
        <button className="mini-button" disabled={loading || !draft.key.trim()} type="button" onClick={() => void createKey()}>
          {loading ? <Loader2 size={15} className="spin" /> : <Plus size={15} />}
          <span>Add Key</span>
        </button>
      </div>

      <div className="project-key-create-row">
        <label>
          <span>Key</span>
          <input value={draft.key} onChange={(event) => setDraft({ ...draft, key: event.target.value })} placeholder="growth.checkout" />
        </label>
        <label>
          <span>Label</span>
          <input value={draft.label ?? ""} onChange={(event) => setDraft({ ...draft, label: event.target.value })} placeholder="Checkout" />
        </label>
        <label>
          <span>Kind</span>
          <select value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value as ProjectTopicKeyInput["kind"] })}>
            {projectTopicKeyKinds.map((kind) => (
              <option key={kind} value={kind}>
                {kind}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Match</span>
          <select
            value={draft.match_type}
            onChange={(event) => setDraft({ ...draft, match_type: event.target.value as ProjectTopicKeyInput["match_type"] })}
          >
            {projectTopicKeyMatchTypes.map((matchType) => (
              <option key={matchType} value={matchType}>
                {matchType}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Merge up target</span>
          <input
            value={draft.merge_target_key ?? ""}
            onChange={(event) => setDraft({ ...draft, merge_target_key: event.target.value })}
            placeholder="growth"
          />
        </label>
        <label className="project-key-route">
          <span>Push route key</span>
          <input
            value={draft.push_route_key ?? ""}
            onChange={(event) => setDraft({ ...draft, push_route_key: event.target.value })}
            placeholder="growth.checkout/mina"
          />
          <small>
            {draftRoute
              ? `Routes to ${draftRoute.topicGroupKey} as ${draftRoute.memberKey}`
              : "Routing identity from Portal, not an auth token"}
          </small>
        </label>
        <label className="checkbox-field project-key-checkbox">
          <input
            type="checkbox"
            checked={Boolean(draft.merge_trigger)}
            onChange={(event) => setDraft({ ...draft, merge_trigger: event.target.checked })}
          />
          <span>Trigger merge candidate</span>
        </label>
      </div>

      <div className="project-key-list">
        {keys.length > 0 ? (
          keys.map((item) => (
            <div className="project-key-row" key={item.id}>
              <div>
                <strong>{item.key}</strong>
                <span>
                  {item.label} · {item.kind} · {item.match_type}
                  {item.merge_trigger ? ` · merge to ${item.merge_target_key || "parent"}` : ""}
                </span>
                <label className="inline-route-editor">
                  <span>Push route</span>
                  <input
                    defaultValue={item.push_route_key ?? ""}
                    onBlur={(event) => {
                      const nextRoute = event.currentTarget.value;
                      if (nextRoute !== (item.push_route_key ?? "")) {
                        void toggleKey(item, { push_route_key: nextRoute });
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                    placeholder="growth.checkout/mina"
                  />
                </label>
                <RouteStatus route={item.push_route_key} />
              </div>
              <div className="project-key-actions">
                <label className="checkbox-field">
                  <input type="checkbox" checked={item.enabled} onChange={(event) => void toggleKey(item, { enabled: event.target.checked })} />
                  <span>Enabled</span>
                </label>
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={item.merge_trigger}
                    onChange={(event) => void toggleKey(item, { merge_trigger: event.target.checked })}
                  />
                  <span>Merge</span>
                </label>
                <button className="mini-button" disabled={loading} type="button" onClick={() => void deleteKey(item.id)}>
                  <Trash2 size={15} />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="empty-inline">No routing keys yet</div>
        )}
      </div>
    </section>
  );
}

function RouteStatus({ route }: { route?: string }) {
  const parsed = parsePushRouteKey(route);
  return (
    <div className={parsed ? "route-status ready" : "route-status missing"}>
      {parsed ? (
        <>
          <KeyRound size={13} />
          <span>{parsed.topicGroupKey}</span>
          <span>{parsed.memberKey}</span>
        </>
      ) : (
        <>
          <CircleAlert size={13} />
          <span>Route missing or invalid</span>
          <span>Save a Portal route before push</span>
        </>
      )}
    </div>
  );
}

function ProjectAccessPanel({ project }: { project: Project }) {
  const [tokens, setTokens] = useState<ProjectAccessToken[]>([]);
  const [createdToken, setCreatedToken] = useState<ProjectAccessTokenCreated | undefined>();
  const [name, setName] = useState("Weekly reader");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setCreatedToken(undefined);
    void loadProjectAccessTokens(project.id).then((items) => {
      if (!cancelled) setTokens(items);
    });
    return () => {
      cancelled = true;
    };
  }, [project.id]);

  async function createToken() {
    setLoading(true);
    try {
      const created = await createProjectAccessToken(project.id, {
        name,
        scopes: ["knowledge:read", "weekly:read"]
      });
      setCreatedToken(created);
      setTokens((current) => [created.access_token, ...current]);
    } finally {
      setLoading(false);
    }
  }

  async function revokeToken(tokenId: string) {
    setLoading(true);
    try {
      const revoked = await revokeProjectAccessToken(project.id, tokenId);
      setTokens((current) => current.map((token) => (token.id === revoked.id ? revoked : token)));
    } finally {
      setLoading(false);
    }
  }

  async function copyCreatedToken() {
    if (!createdToken) return;
    await navigator.clipboard?.writeText(createdToken.token);
  }

  return (
    <section className="project-token-panel">
      <div className="section-head-row">
        <div>
          <span className="type-pill type-gap">Access Token</span>
          <h3>Project access</h3>
        </div>
        <button className="mini-button" disabled={loading} type="button" onClick={() => void createToken()}>
          {loading ? <Loader2 size={15} className="spin" /> : <KeyRound size={15} />}
          <span>Generate</span>
        </button>
      </div>

      <div className="token-create-row">
        <label>
          <span>Token name</span>
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
      </div>

      {createdToken ? (
        <div className="token-once">
          <label>
            <span>Token</span>
            <input readOnly value={createdToken.token} />
          </label>
          <button className="mini-button" type="button" onClick={() => void copyCreatedToken()}>
            <Copy size={15} />
            <span>Copy</span>
          </button>
        </div>
      ) : null}

      <div className="token-list">
        {tokens.map((token) => (
          <div className="token-row" key={token.id}>
            <div>
              <strong>{token.name}</strong>
              <span>
                {token.token_prefix}... · {token.scopes.join(", ")}
              </span>
            </div>
            <div className="token-row-actions">
              <span className={`status-dot ${token.revoked_at ? "status-archived" : "status-ready"}`}>
                {token.revoked_at ? "revoked" : "active"}
              </span>
              {!token.revoked_at ? (
                <button className="mini-button" disabled={loading} type="button" onClick={() => void revokeToken(token.id)}>
                  Revoke
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {tokens.length === 0 ? <div className="compact-empty">No tokens</div> : null}
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <span className="metric">
      <b>{value}</b>
      {label}
    </span>
  );
}

function chatModeIcon(mode: ChatMode) {
  if (mode === "search") return Search;
  if (mode === "summarize") return FileText;
  if (mode === "discover") return Sparkles;
  return MessageSquare;
}

function languageLabelKey(language: LanguageCode): TranslationKey {
  if (language === "zh") return "language.zh";
  if (language === "id") return "language.id";
  return "language.en";
}

function entryTypeLabel(type: EntryType, t: Translator = fallbackT): string {
  return t(typeLabelKeys[type]);
}

function entryStatusLabel(status: EntryStatus, t: Translator = fallbackT): string {
  return t(statusLabelKeys[status]);
}

function leadStatusLabel(status: Lead["status"], t: Translator = fallbackT): string {
  return t(leadStatusLabelKeys[status]);
}

function threadStatusLabel(status: Thread["status"], t: Translator = fallbackT): string {
  return t(threadStatusLabelKeys[status]);
}

function projectStatusLabel(status: Project["status"], t: Translator = fallbackT): string {
  return t(projectStatusLabelKeys[status]);
}

function weeklyStatusLabel(status: WeeklyReportStatus, t: Translator = fallbackT): string {
  return t(weeklyStatusLabelKeys[status]);
}

function createLocalId(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function listCount(view: ViewKey, projects: number, leads: number, threads: number, entries: number): number {
  if (view === "projects") return projects;
  if (view === "inbox") return leads;
  if (view === "ideas" || view === "gaps") return threads;
  return entries;
}

function listLabel(view: ViewKey, t: Translator = fallbackT): string {
  if (view === "projects") return t("list.projects");
  if (view === "inbox") return t("list.leads");
  if (view === "ideas" || view === "gaps") return t("list.threads");
  if (view === "evidence") return t("list.notes");
  return t("list.entries");
}

function listFirstGridClass(view: ViewKey): string {
  if (view === "inbox") return "content-grid inbox-list-grid";
  if (view === "evidence") return "content-grid notes-list-grid";
  if (view === "ideas") return "content-grid ideas-list-grid";
  if (view === "gaps") return "content-grid gaps-list-grid";
  return "content-grid";
}

function isKnowledgeDetailView(view: ViewKey): view is KnowledgeDetailView {
  return view === "evidence" || view === "ideas" || view === "gaps";
}

function knowledgeDetailTitle(view: KnowledgeDetailView, t: Translator = fallbackT): string {
  if (view === "evidence") return t("view.noteDetail.title");
  if (view === "ideas") return t("view.ideaDetail.title");
  return t("view.gapDetail.title");
}

function knowledgeDetailSubtitle(view: KnowledgeDetailView, t: Translator = fallbackT): string {
  if (view === "evidence") return t("view.noteDetail.subtitle");
  if (view === "ideas") return t("view.ideaDetail.subtitle");
  return t("view.gapDetail.subtitle");
}

function buildWhiteboardKnowledgeItems(
  entries: MemoryEntry[],
  leads: Lead[],
  threads: Thread[],
  query: string
): WhiteboardKnowledgeItem[] {
  const text = query.trim().toLocaleLowerCase();
  const items: WhiteboardKnowledgeItem[] = [
    ...entries.slice(0, 120).map((entry) => ({
      key: `memory:${entry.id}`,
      cardType: "knowledge_ref" as const,
      label: entryTypeLabel(entry.type),
      source: {
        kind: "memory" as const,
        id: entry.id,
        title: entry.summary || entry.raw_content.slice(0, 60) || "Knowledge",
        excerpt: truncateText(entry.raw_content || entry.summary, 260),
        project: entry.project || undefined
      }
    })),
    ...leads.slice(0, 80).map((lead) => ({
      key: `lead:${lead.id}`,
      cardType: "lead_ref" as const,
      label: "Lead",
      source: {
        kind: "lead" as const,
        id: lead.id,
        title: lead.summary || lead.raw_content.slice(0, 60) || "Lead",
        excerpt: truncateText(lead.raw_content || lead.summary, 260),
        project: lead.classification_tags[0]
      }
    })),
    ...threads.slice(0, 80).map((thread) => ({
      key: `thread:${thread.id}`,
      cardType: "thread_ref" as const,
      label: thread.type === "gap" ? "Gap" : "Idea",
      source: {
        kind: "thread" as const,
        id: thread.id,
        title: thread.title || thread.description || "Thread",
        excerpt: truncateText(thread.problem || thread.question || thread.answer || thread.description, 260),
        project: thread.classification_tags[0]
      }
    }))
  ];

  return items
    .filter((item) => {
      if (!text) return true;
      return [item.label, item.source.title, item.source.excerpt, item.source.project ?? ""]
        .join(" ")
        .toLocaleLowerCase()
        .includes(text);
    })
    .slice(0, 32);
}

function nextWhiteboardCardPosition(canvas: WhiteboardCanvas): { x: number; y: number } {
  const index = canvas.cards.length;
  const zoom = canvas.viewport.zoom || 1;
  const visibleX = -canvas.viewport.x / zoom + 120;
  const visibleY = -canvas.viewport.y / zoom + 120;
  return {
    x: Math.round(visibleX + (index % 3) * 340),
    y: Math.round(visibleY + Math.floor(index / 3) * 230)
  };
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("button,input,textarea,select,a"));
}

function isWhiteboardBlankCanvasTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement || target instanceof SVGElement)) return false;
  return (
    target.classList.contains("whiteboard-canvas") ||
    target.classList.contains("whiteboard-world") ||
    target.classList.contains("whiteboard-edges")
  );
}

function cardCenter(card: WhiteboardCard): { x: number; y: number } {
  return {
    x: card.x + card.width / 2,
    y: card.y + card.height / 2
  };
}

function whiteboardCardTypeLabel(type: WhiteboardCard["type"], t: Translator = fallbackT): string {
  if (type === "knowledge_ref") return t("whiteboard.typeKnowledge");
  if (type === "lead_ref") return t("whiteboard.typeLead");
  if (type === "thread_ref") return t("whiteboard.typeThread");
  if (type === "report_ref") return t("whiteboard.typeReport");
  if (type === "question") return t("whiteboard.typeQuestion");
  return t("whiteboard.typeText");
}

function whiteboardSaveStateLabel(state: "saved" | "dirty" | "saving" | "error", t: Translator = fallbackT): string {
  if (state === "saving") return t("whiteboard.saving");
  if (state === "dirty") return t("whiteboard.unsaved");
  if (state === "error") return t("whiteboard.saveFailed");
  return t("whiteboard.saved");
}

function suggestionApprovalLabel(approval: ProactiveSuggestion["approval"], t: Translator = fallbackT): string {
  if (approval === "external_approval") return t("suggestion.approval.external");
  if (approval === "approval_required") return t("suggestion.approval.required");
  return t("suggestion.approval.local");
}

function upsertWhiteboard(boards: Whiteboard[], board: Whiteboard): Whiteboard[] {
  return [board, ...boards.filter((item) => item.id !== board.id)].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

function prepareWhiteboardForSave(board: Whiteboard): Whiteboard {
  const removedIds = new Set(board.canvas.cards.filter(isDiscardableWhiteboardCard).map((card) => card.id));
  const cards = board.canvas.cards
    .filter((card) => !removedIds.has(card.id))
    .map((card) => stripWhiteboardTransientMeta(card));

  return {
    ...board,
    title: board.title.trim() || "Untitled whiteboard",
    folder_path: normalizeWhiteboardFolderPath(board.folder_path),
    project: board.project.trim(),
    canvas: {
      ...board.canvas,
      cards,
      connections: board.canvas.connections.filter(
        (connection) => !removedIds.has(connection.from_card_id) && !removedIds.has(connection.to_card_id)
      )
    }
  };
}

function finalizeWhiteboardEditingCard(board: Whiteboard, cardId: string): Whiteboard {
  const card = board.canvas.cards.find((item) => item.id === cardId);
  if (!card) return prepareWhiteboardForSave(board);
  if (!isDiscardableWhiteboardCard(card)) return prepareWhiteboardForSave(board);

  return {
    ...board,
    canvas: {
      ...board.canvas,
      cards: board.canvas.cards.filter((item) => item.id !== cardId),
      connections: board.canvas.connections.filter((connection) => connection.from_card_id !== cardId && connection.to_card_id !== cardId)
    }
  };
}

function serializeWhiteboardForSave(board: Whiteboard): string {
  return JSON.stringify(prepareWhiteboardForSave(board));
}

function isDiscardableWhiteboardCard(card: WhiteboardCard): boolean {
  return Boolean(card.meta?.transient) && !card.source && !card.content.trim();
}

function stripWhiteboardTransientMeta(card: WhiteboardCard): WhiteboardCard {
  if (!card.meta || !("transient" in card.meta)) return card;
  const { transient: _transient, ...meta } = card.meta;
  return {
    ...card,
    meta
  };
}

function downloadTextExport(output: WhiteboardExport): void {
  const blob = new Blob([output.content], { type: output.mime_type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = output.filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function buildWhiteboardFolderTree(boards: Whiteboard[]): WhiteboardFolderNode {
  const root: WhiteboardFolderNode = { name: "Myworks", path: "Myworks", boards: [], children: [] };
  const nodes = new Map<string, WhiteboardFolderNode>([[root.path, root]]);

  for (const board of boards) {
    const parts = normalizeWhiteboardFolderPath(board.folder_path).split("/");
    let current = root;
    let currentPath = "";

    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      if (!nodes.has(currentPath)) {
        const node: WhiteboardFolderNode = { name: part, path: currentPath, boards: [], children: [] };
        nodes.set(currentPath, node);
        current.children.push(node);
      }
      current = nodes.get(currentPath) as WhiteboardFolderNode;
    }
    current.boards.push(board);
  }

  sortWhiteboardTree(root);
  return root;
}

function sortWhiteboardTree(node: WhiteboardFolderNode): void {
  node.children.sort((a, b) => a.name.localeCompare(b.name));
  node.boards.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  for (const child of node.children) sortWhiteboardTree(child);
}

function collectWhiteboardFolderPaths(boards: Whiteboard[], activeFolderPath: string): string[] {
  const paths = new Set<string>(["Myworks", normalizeWhiteboardFolderPath(activeFolderPath)]);
  for (const board of boards) paths.add(normalizeWhiteboardFolderPath(board.folder_path));
  return [...paths].sort((a, b) => a.localeCompare(b));
}

function normalizeWhiteboardFolderPath(value?: string): string {
  const normalized = (value ?? "Myworks")
    .split("/")
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join("/");
  return normalized || "Myworks";
}

function joinWhiteboardFolder(parent: string, child: string): string {
  return normalizeWhiteboardFolderPath(`${normalizeWhiteboardFolderPath(parent)}/${child}`);
}

function nextUntitledWhiteboardTitle(boards: Whiteboard[]): string {
  const existing = new Set(boards.map((board) => board.title.trim().toLocaleLowerCase()));
  for (let index = 1; index < 1000; index += 1) {
    const title = index === 1 ? "Untitled whiteboard" : `Untitled whiteboard ${index}`;
    if (!existing.has(title.toLocaleLowerCase())) return title;
  }
  return `Untitled whiteboard ${Date.now()}`;
}

function summarizeWhiteboardNoteTitle(content: string): string {
  const firstLine = content.split(/\r?\n/).find((line) => line.trim())?.trim();
  if (!firstLine) return "Untitled note";
  return firstLine.length > 42 ? `${firstLine.slice(0, 39)}...` : firstLine;
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function truncateText(value: string, maxLength: number): string {
  const text = value.trim().replace(/\s+/g, " ");
  return text.length > maxLength ? `${text.slice(0, maxLength - 3)}...` : text;
}

function splitTopics(value?: string | string[]): string[] {
  const values = Array.isArray(value) ? value : value?.split(",");
  return (
    values
      ?.map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 12) ?? []
  );
}

function tagsMatchProject(tags: string[], projectName: string): boolean {
  const normalizedProject = projectName.trim().toLocaleLowerCase();
  return tags.some((tag) => tag.trim().toLocaleLowerCase() === normalizedProject);
}

function metaMatchesProject(meta: Record<string, unknown>, projectName: string): boolean {
  const normalizedProject = projectName.trim().toLocaleLowerCase();
  const values = [meta.project, meta.project_name, meta.projectName, meta.topic].filter((value): value is string => typeof value === "string");
  return values.some((value) => value.trim().toLocaleLowerCase() === normalizedProject);
}

function leadMatchesProject(lead: Lead, projectName: string): boolean {
  return tagsMatchProject(lead.classification_tags, projectName) || metaMatchesProject(lead.meta, projectName);
}

function isEvidenceEntry(entry: MemoryEntry): boolean {
  return entry.type === "evidence" || entry.type === "badcase" || entry.type === "goodcase";
}

function evidenceEntryMatchesLead(entry: MemoryEntry, lead: Lead): boolean {
  return isEvidenceEntry(entry) && entry.source === lead.source && entry.raw_content === lead.raw_content;
}

function leadRowPreview(lead: Lead): string {
  return truncateText((lead.raw_content || lead.summary || lead.source).replace(/\s+/g, " "), 180);
}

function leadSenderLabel(lead: Lead): string {
  const metaSender = readLeadMetaString(lead.meta, "sender") || readLeadMetaString(lead.meta, "source_sender") || readLeadMetaString(lead.meta, "author");
  if (metaSender) return truncateText(metaSender, 28);

  const source = lead.source.trim();
  const normalized = source.toLocaleLowerCase();
  if (normalized.startsWith("clipboard:")) return "Clipboard";
  if (normalized.includes("seatalk")) return "SeaTalk";
  if (normalized.includes("telegram")) return "Telegram";
  if (normalized.includes("codex")) return "Codex";
  if (normalized.startsWith("chrome-extension")) return "Chrome";
  if (normalized.includes("macos")) return "Mac";
  if (normalized.includes("agent-api") || normalized.includes("agent_api")) return "Agent API";
  if (normalized.includes("mcp")) return "MCP";
  if (normalized === "manual") return "Me";
  if (normalized.startsWith("im:")) return titleCaseSource(source.slice(3));
  if (normalized.startsWith("webhook:")) return "Webhook";
  return truncateText(titleCaseSource(source), 28);
}

function leadSourceKind(lead: Lead): string {
  const normalized = lead.source.trim().toLocaleLowerCase();
  if (normalized.startsWith("clipboard:")) return "clipboard";
  if (normalized.includes("seatalk") || normalized.startsWith("im:")) return "im";
  if (normalized.includes("codex")) return "codex";
  if (normalized.startsWith("chrome-extension")) return "browser";
  if (normalized.includes("macos") || normalized.includes("file")) return "file";
  if (normalized.includes("agent")) return "agent";
  if (normalized === "manual") return "manual";
  return "other";
}

function readLeadMetaString(meta: Record<string, unknown>, key: string): string | undefined {
  const value = meta[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function titleCaseSource(value: string): string {
  const first = value.split(/[/:]/).find(Boolean) || value;
  return first
    .replace(/[-_]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part.slice(0, 1).toLocaleUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function hoursSince(value: string): number {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return 0;
  return (Date.now() - time) / (1000 * 60 * 60);
}

function findRelatedEvidenceGroup(entries: MemoryEntry[]): MemoryEntry[] {
  const evidence = entries.filter((entry) => isEvidenceEntry(entry) && entry.status !== "archived");
  const groups = new Map<string, MemoryEntry[]>();

  for (const entry of evidence) {
    const keys = [entry.project ? `project:${entry.project}` : "", ...entry.topics.map((topic) => `topic:${topic.toLocaleLowerCase()}`)].filter(Boolean);
    for (const key of keys) {
      const group = groups.get(key) ?? [];
      group.push(entry);
      groups.set(key, group);
    }
  }

  return [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
}

function buildSuggestionScanSignature({
  entries,
  leads,
  threads,
  projects
}: {
  entries: MemoryEntry[];
  leads: Lead[];
  threads: Thread[];
  projects: Project[];
}): string {
  const latest = [...entries, ...leads, ...threads, ...projects].reduce((current, item) => {
    const updatedAt = new Date(item.updated_at).getTime();
    return Number.isFinite(updatedAt) && updatedAt > current ? updatedAt : current;
  }, 0);
  return [entries.length, leads.length, threads.length, projects.length, latest].join(":");
}

function localDateKey(): string {
  const date = new Date();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function readSuggestionScanCache(): SuggestionScanCache | undefined {
  try {
    const raw = window.localStorage.getItem(suggestionScanCacheKey);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<SuggestionScanCache>;
    if (!parsed.date || !parsed.signature || !Array.isArray(parsed.suggestions)) return undefined;
    return parsed as SuggestionScanCache;
  } catch {
    return undefined;
  }
}

function writeSuggestionScanCache(cache: SuggestionScanCache): void {
  try {
    window.localStorage.setItem(suggestionScanCacheKey, JSON.stringify(cache));
  } catch {
    // Local cache is an optimization; Suggestions still render from in-memory state.
  }
}

async function safeJudgeClipboard(candidate: ClipboardCaptureCandidate): Promise<ClipboardJudgeResponse> {
  try {
    return await judgeClipboard(clipboardJudgeInput(candidate));
  } catch (error) {
    const coreTitle = clipboardFallbackJudgeTitle(candidate);
    return {
      title: `clipboard:${coreTitle}`,
      summary: `clipboard:${coreTitle}`,
      knowledge_tags: clipboardCaptureTags(candidate.kind),
      classification_tags: [],
      confidence: "low",
      source: "fallback",
      reason: error instanceof Error ? error.message : "clipboard_judge_request_failed"
    };
  }
}

function clipboardJudgeInput(candidate: ClipboardCaptureCandidate): ClipboardJudgeInput {
  if (candidate.kind === "image") {
    return {
      kind: "image",
      preview: candidate.preview,
      data_url: candidate.dataUrl,
      mime_type: candidate.mimeType
    };
  }

  if (candidate.kind === "document") {
    return {
      kind: "document",
      text: candidate.text,
      preview: candidate.preview,
      filename: candidate.filename,
      path: candidate.path
    };
  }

  return {
    kind: candidate.kind,
    text: candidate.text,
    preview: candidate.preview
  };
}

function clipboardFallbackJudgeTitle(candidate: ClipboardCaptureCandidate): string {
  const value = "filename" in candidate && candidate.filename ? candidate.filename : candidate.preview || candidate.kind;
  return truncateText(
    value
      .replace(/^clipboard:/i, "")
      .replace(/\(from ai\)$/i, "")
      .trim(),
    64
  );
}

function clipboardJudgeMeta(judge: ClipboardJudgeResponse): Record<string, unknown> {
  return {
    source: judge.source,
    provider: judge.provider,
    model: judge.model,
    confidence: judge.confidence,
    title: judge.title,
    knowledge_tags: judge.knowledge_tags,
    classification_tags: judge.classification_tags,
    reason: judge.reason
  };
}

function mergeClipboardTags(primary: string[], fallback: string[]): string[] {
  return [...new Set([...primary, ...fallback].map((tag) => tag.trim()).filter(Boolean))];
}

function clipboardDismissedKey(signature: string): string {
  return `spa:clipboard-dismissed:${signature}`;
}

function clipboardCaptureSummaryPrefix(kind: ClipboardCaptureCandidate["kind"]): string {
  if (kind === "link") return "Clipboard link";
  if (kind === "document") return "Document reference";
  if (kind === "image") return "Clipboard screenshot";
  return "Clipboard note";
}

function clipboardCaptureContent(candidate: Exclude<ClipboardCaptureCandidate, { kind: "image" }>): string {
  if (candidate.kind === "document") {
    return `Local document reference\nName: ${candidate.filename || candidate.preview}\nPath: ${candidate.path || candidate.text}`;
  }
  return candidate.text;
}

function clipboardCaptureSource(kind: ClipboardCaptureCandidate["kind"]): string {
  if (kind === "document") return "clipboard:document-reference";
  return `clipboard:${kind}`;
}

function clipboardCaptureTags(kind: ClipboardCaptureCandidate["kind"]): string[] {
  if (kind === "link") return ["clipboard", "link"];
  if (kind === "document") return ["clipboard", "document reference", "note"];
  if (kind === "image") return ["clipboard", "image", "note"];
  return ["clipboard", "note"];
}

function readStringMeta(meta: Record<string, unknown>, key: string): string | undefined {
  const value = meta[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}

function inferLeadArtifactReason(lead: Lead, threads: Thread[], evidenceEntries: MemoryEntry[] = []): string {
  if (threads.length > 0) return `${threads.length} active thread proposal(s) exist for this lead.`;
  if (evidenceEntries.length > 0) return `${evidenceEntries.length} note artifact(s) exist for this lead.`;
  if (lead.status === "inbox") return "Pipeline has not run for this lead yet.";
  if (lead.status === "archived") return "Lead is archived, so no active artifact is expected.";
  const tags = lead.knowledge_tags.map((tag) => tag.toLocaleLowerCase());
  if (!tags.includes("idea") && !tags.includes("gap")) return "No idea or gap signal was detected from current tags/content.";
  return "Pipeline did not create a new artifact, likely because an existing matching thread was absent or the lead needs manual review.";
}

function formatTraceValue(value?: string | number | null): string {
  if (value === undefined || value === null || value === "") return "none";
  return String(value);
}

function displayTagValue(value: string): string {
  const normalized = value.trim().toLocaleLowerCase();
  if (normalized === "evidence") return "note";
  if (normalized === "badcase") return "negative note";
  if (normalized === "goodcase") return "positive note";
  return value;
}

function displayTagValues(values: string[]): string[] {
  const seen = new Set<string>();
  return values
    .map(displayTagValue)
    .filter((value) => {
      const normalized = value.trim().toLocaleLowerCase();
      if (!normalized || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
}

function formatDisplayTags(values: string[]): string {
  return displayTagValues(values).join(", ");
}

function formatShortDate(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function formatFullDate(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function currentWeekStart(): string {
  const now = new Date();
  const day = now.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);
  const year = monday.getFullYear();
  const month = String(monday.getMonth() + 1).padStart(2, "0");
  const date = String(monday.getDate()).padStart(2, "0");
  return `${year}-${month}-${date}`;
}

function getLeadImageAsset(lead: Lead): { relativePath: string; label: string; byteSize?: number } | undefined {
  const asset = lead.meta.asset;
  if (!asset || typeof asset !== "object" || Array.isArray(asset)) return undefined;
  const record = asset as Record<string, unknown>;
  if (record.kind !== "image" || typeof record.relative_path !== "string") return undefined;

  const originalFilename = typeof record.original_filename === "string" ? record.original_filename : undefined;
  const storedFilename = typeof record.stored_filename === "string" ? record.stored_filename : undefined;
  const byteSize = typeof record.byte_size === "number" ? record.byte_size : undefined;
  return {
    relativePath: record.relative_path,
    label: originalFilename || storedFilename || "Image lead",
    byteSize
  };
}

function buildLeadImageUrl(apiBase: string, relativePath: string): string {
  const encoded = relativePath
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `${apiBase}/lead-assets/images/${encoded}`;
}

function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function startOfWeekInput(value: string): string {
  const date = parseInputDate(value);
  if (!date) return currentWeekStart();
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + mondayOffset);
  return toInputDate(date);
}

function addInputDays(value: string, days: number): string {
  const date = parseInputDate(value) ?? parseInputDate(currentWeekStart()) ?? new Date();
  date.setDate(date.getDate() + days);
  return toInputDate(date);
}

function buildWeekDays(weekStart: string): Array<{ value: string; label: string; shortDate: string }> {
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return labels.map((label, index) => {
    const value = addInputDays(weekStart, index);
    return {
      value,
      label,
      shortDate: formatInputDateShort(value)
    };
  });
}

function formatWeekRange(weekStart: string): string {
  return `${weekStart} - ${addInputDays(weekStart, 6)}`;
}

function buildMemberPushReadiness(
  sourceEntries: MemoryEntry[],
  weekReports: WeeklyReport[],
  topicKeys: ProjectTopicKey[]
): {
  title: string;
  ready: boolean;
  nextAction: string;
  route?: { topicGroupKey: string; memberKey: string };
  checks: Array<{ label: string; detail: string; state: "ready" | "blocked" }>;
} {
  const routeKey = topicKeys.find((key) => key.enabled && key.merge_trigger && parsePushRouteKey(key.push_route_key));
  const route = parsePushRouteKey(routeKey?.push_route_key);
  const readyReport = weekReports.find((report) => report.status === "ready");
  const draftReport = weekReports.find((report) => report.status === "draft");
  const materialReady = sourceEntries.length >= 3;
  const reportReady = Boolean(readyReport);
  const routeReady = Boolean(route);
  const ready = materialReady && reportReady && routeReady;

  let nextAction = "Ready for explicit push approval.";
  if (!routeReady) nextAction = "Save the Portal push route key in Project / topic keys.";
  else if (!materialReady) nextAction = "Capture or confirm more weekly source material before push.";
  else if (!readyReport && !draftReport) nextAction = "Generate this project's weekly report draft.";
  else if (!readyReport) nextAction = "Review the draft and mark the weekly report ready.";

  return {
    title: ready ? "Project is ready for weekly push" : "Prepare this project before weekly push",
    ready,
    nextAction,
    route,
    checks: [
      {
        label: "Material",
        detail: `${sourceEntries.length} source items in this report window`,
        state: materialReady ? "ready" : "blocked"
      },
      {
        label: "Report",
        detail: readyReport ? `${readyReport.title} is ready` : draftReport ? `${draftReport.title} is still draft` : "No report for this week",
        state: reportReady ? "ready" : "blocked"
      },
      {
        label: "Route",
        detail: route ? `Routes to ${route.topicGroupKey} as ${route.memberKey}` : "No enabled merge-trigger key has a valid push route",
        state: routeReady ? "ready" : "blocked"
      }
    ]
  };
}

function parsePushRouteKey(route?: string): { topicGroupKey: string; memberKey: string } | undefined {
  const trimmed = route?.trim();
  if (!trimmed) return undefined;
  const [topicGroupKey, memberKey, extra] = trimmed.split("/");
  if (!topicGroupKey || !memberKey || extra) return undefined;
  if (!topicGroupKey.includes(".") && topicGroupKey.length < 2) return undefined;
  return { topicGroupKey, memberKey };
}

function isEntryInsideDateWindow(entry: MemoryEntry, from: string, to: string): boolean {
  const occurredAt = entry.occurred_at || entry.created_at;
  return occurredAt.slice(0, 10) >= from && occurredAt.slice(0, 10) <= to;
}

function formatInputDateShort(value: string): string {
  const date = parseInputDate(value);
  if (!date) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function parseInputDate(value: string): Date | undefined {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day);
}

function toInputDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function upsertWeeklyReport(reports: WeeklyReport[], report: WeeklyReport): WeeklyReport[] {
  return [report, ...reports.filter((item) => item.id !== report.id)].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

function inferWeeklyFileFormat(file: File): "markdown" | "docx" {
  const name = file.name.toLocaleLowerCase();
  if (name.endsWith(".docx")) return "docx";
  if (name.endsWith(".md") || name.endsWith(".markdown") || name.endsWith(".txt")) return "markdown";
  throw new Error("Only Markdown and DOCX files are supported.");
}

function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, "").trim() || "Imported weekly file";
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.includes(",") ? result.slice(result.indexOf(",") + 1) : result);
    };
    reader.readAsDataURL(file);
  });
}

function downloadWeeklyExport(output: WeeklyReportExport): void {
  const content = output.encoding === "base64" ? base64ToArrayBuffer(output.content) : output.content;
  const blob = new Blob([content], { type: output.mime_type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = output.filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function base64ToArrayBuffer(value: string): ArrayBuffer {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer as ArrayBuffer;
}
