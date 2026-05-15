import {
  Archive,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  ChevronDown,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Copy,
  Database,
  Download,
  FileText,
  FileUp,
  Inbox,
  KeyRound,
  Lightbulb,
  Loader2,
  MessageSquare,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Sparkles,
  Tags,
  Trash2,
  Wand2
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import spaDoctorIcon from "../assets/spa-doctor-icon.png";
import {
  createLead,
  createProject,
  createTelegramPairingCode,
  createWeeklyDraft,
  createProjectAccessToken,
  deleteProject,
  exportProjectWeeklyReports,
  exportWeeklyReport,
  getApiBase,
  importWeeklyReport,
  importWeeklyTemplate,
  loadBrainConfig,
  loadBrainPrompts,
  loadDashboard,
  loadEntries,
  loadLeads,
  loadProjectAccessTokens,
  loadProjects,
  loadTelegramConfig,
  loadTelegramStatus,
  loadThreads,
  loadTopics,
  loadWeeklyReports,
  loadWeeklyTemplates,
  processLead,
  reviewWeeklyReport,
  revokeProjectAccessToken,
  sendChatMessage,
  syncTelegramNow,
  testBrain,
  testTelegramConfig,
  updateBrainConfigs,
  updateBrainPrompt,
  updateEntry,
  updateLead,
  updateProject,
  updateTelegramConfig,
  updateThread,
  updateWeeklyReport
} from "./api";
import type {
  BrainConfigResponse,
  BrainLlmProviderPublicConfig,
  BrainPromptConfig,
  BrainPromptKey,
  BrainProvider,
  ChatMessageInput,
  ChatMode,
  Dashboard,
  EntryStatus,
  EntryType,
  Lead,
  MemoryEntry,
  Project,
  ProjectAccessToken,
  ProjectAccessTokenCreated,
  ProjectInput,
  TelegramIntegrationPublicConfig,
  TelegramIntegrationStatus,
  TelegramPairingCode,
  Thread,
  TopicSummary,
  WeeklyReport,
  WeeklyReportExport,
  WeeklyReportStatus,
  WeeklyTemplate
} from "./types";
import { brainProviderTypes, chatModes, entryStatuses, entryTypes, leadStatuses, projectKinds, threadStatuses } from "../shared/types";

type ViewKey = "today" | "agent" | "inbox" | "projects" | "evidence" | "ideas" | "gaps" | "weekly" | "archive";
type AgentWorkspaceTab = "chat" | "brain" | "integrations" | "agent-api" | "runs";
type ProjectWorkspaceTab = "overview" | "leads" | "knowledge" | "threads" | "reports" | "agent-runs" | "access";

const typeLabels: Record<EntryType, string> = {
  progress: "进展",
  risk: "风险",
  idea: "Idea",
  badcase: "Negative Evidence",
  goodcase: "Positive Evidence",
  decision: "决策",
  todo: "待办",
  gap: "缺口",
  note: "记录"
};

const statusLabels: Record<EntryStatus, string> = {
  raw: "Raw",
  triaged: "Triaged",
  confirmed: "Confirmed",
  used: "Used",
  archived: "Archived"
};

type NavItem = { key: ViewKey; label: string; icon: typeof Inbox };

const navSections: Array<{ key: string; title: string; className?: string; items: NavItem[] }> = [
  {
    key: "workflows",
    title: "Workflows",
    items: [
      { key: "today", label: "Today", icon: CalendarDays },
      { key: "inbox", label: "Inbox", icon: Inbox },
      { key: "projects", label: "Projects", icon: ClipboardList },
      { key: "weekly", label: "Weekly", icon: FileText }
    ]
  },
  {
    key: "artifact-lenses",
    title: "Artifact Lenses",
    items: [
      { key: "evidence", label: "Evidence", icon: BookOpen },
      { key: "ideas", label: "Ideas", icon: Lightbulb },
      { key: "gaps", label: "Gaps", icon: CircleAlert },
      { key: "archive", label: "Archive", icon: Archive }
    ]
  },
  {
    key: "agent",
    title: "Agent",
    className: "agent-tools",
    items: [
      { key: "agent", label: "Agent", icon: BrainCircuit }
    ]
  }
];

const viewCopy: Record<ViewKey, { title: string; subtitle: string }> = {
  today: {
    title: "Today",
    subtitle: "Cockpit for leads, agent work, and artifacts that need attention."
  },
  agent: {
    title: "Agent",
    subtitle: "Talk to, configure, connect, and observe SPA's agent system."
  },
  inbox: {
    title: "Inbox",
    subtitle: "New Lead intake, lead queue, and pipeline actions."
  },
  projects: {
    title: "Projects",
    subtitle: "Real project, topic, and area context for classification."
  },
  evidence: {
    title: "Evidence",
    subtitle: "Positive and negative evidence artifacts from confirmed knowledge."
  },
  ideas: {
    title: "Ideas",
    subtitle: "Idea threads proposed from leads and agent processing."
  },
  gaps: {
    title: "Gaps",
    subtitle: "Human questions and missing context before artifacts are finalized."
  },
  weekly: {
    title: "Weekly",
    subtitle: "Build a weekly artifact from reviewed memory and project context."
  },
  archive: {
    title: "Archive",
    subtitle: "Recovery and audit view for inactive memory."
  }
};

const agentTabs: Array<{ key: AgentWorkspaceTab; label: string; icon: typeof MessageSquare }> = [
  { key: "chat", label: "Chat", icon: MessageSquare },
  { key: "brain", label: "Brain", icon: BrainCircuit },
  { key: "integrations", label: "Integrations", icon: Plug },
  { key: "agent-api", label: "Agent API", icon: KeyRound },
  { key: "runs", label: "Runs", icon: Wand2 }
];

const searchPlaceholders: Partial<Record<ViewKey, string>> = {
  inbox: "Find leads",
  projects: "Find projects",
  evidence: "Find evidence",
  ideas: "Find idea threads",
  gaps: "Find gap threads",
  archive: "Search archive"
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
  }
];

const brainProviderLabels: Record<BrainProvider, string> = {
  openai: "OpenAI",
  deepseek: "DeepSeek",
  glm: "GLM",
  custom: "Custom"
};

const chatModeLabels: Record<ChatMode, string> = {
  ask: "Ask",
  search: "Search",
  summarize: "Summarize",
  discover: "Discover"
};

const chatSuggestions: Array<{ mode: ChatMode; text: string; label: string }> = [
  { mode: "search", label: "Search", text: "帮我找一下最近一个月和知识管理相关的记录" },
  { mode: "summarize", label: "Summarize", text: "总结一下最近一个月我主要在推进什么" },
  { mode: "discover", label: "Discover", text: "从最近的知识里帮我发现可能的机会、风险和下一步" },
  { mode: "ask", label: "Ask", text: "我现在最应该关注哪几个知识点？" }
];

function selectInitialBrainProvider(config: BrainConfigResponse): BrainProvider {
  return (
    Object.values(config.providers).find((item) => item.enabled)?.provider ??
    Object.values(config.providers).find((item) => item.configured)?.provider ??
    "openai"
  );
}

const emptyDashboard: Dashboard = {
  todayCount: 0,
  inboxCount: 0,
  weekCount: 0,
  projectCount: 0,
  openGaps: 0,
  evidenceCount: 0
};

export default function App() {
  const [dashboard, setDashboard] = useState<Dashboard>(emptyDashboard);
  const [entries, setEntries] = useState<MemoryEntry[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [activeView, setActiveView] = useState<ViewKey>("today");
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>();
  const [selectedLeadId, setSelectedLeadId] = useState<string | undefined>();
  const [selectedThreadId, setSelectedThreadId] = useState<string | undefined>();
  const [query, setQuery] = useState("");
  const [activeProject, setActiveProject] = useState<string | undefined>();
  const [activeAgentTab, setActiveAgentTab] = useState<AgentWorkspaceTab>("chat");
  const [apiBase, setApiBase] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const captureRef = useRef<HTMLTextAreaElement>(null);

  async function refresh() {
    setLoading(true);
    setError(undefined);
    try {
      const [nextDashboard, nextEntries, nextLeads, nextThreads, nextProjects, nextTopics] = await Promise.all([
        loadDashboard(),
        loadEntries(),
        loadLeads(),
        loadThreads(),
        loadProjects(),
        loadTopics()
      ]);
      setDashboard(nextDashboard);
      setEntries(nextEntries);
      setLeads(nextLeads);
      setThreads(nextThreads);
      setProjects(nextProjects);
      setTopics(nextTopics);
      setSelectedId((current) => current ?? nextEntries[0]?.id);
      setSelectedLeadId((current) => current ?? nextLeads[0]?.id);
      setSelectedThreadId((current) => current ?? nextThreads[0]?.id);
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
      if (!document.hidden) void refresh();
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
      setActiveProject(undefined);
      window.setTimeout(() => captureRef.current?.focus(), 80);
    });
  }, []);

  const realProjects = useMemo(() => projects.filter((project) => project.name !== "Inbox"), [projects]);
  const activeSidebarProjects = useMemo(() => realProjects.filter((project) => project.status === "active"), [realProjects]);
  const searchPlaceholder = searchPlaceholders[activeView];
  const pageCopy = viewCopy[activeView];
  const showSearch = Boolean(searchPlaceholder) && !(activeView === "projects" && activeProject);

  const filteredEntries = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const queryText = activeView === "evidence" || activeView === "archive" ? query.trim().toLocaleLowerCase() : "";

    return entries.filter((entry) => {
      if (activeProject && entry.project !== activeProject) return false;
      if (activeView === "today" && new Date(entry.created_at).getTime() < todayStart) return false;
      if (activeView === "evidence" && entry.type !== "badcase" && entry.type !== "goodcase") return false;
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
      await refresh();
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : "Create lead failed.");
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

  function selectProject(project: Project | undefined) {
    setActiveProject(project?.name);
    setSelectedProjectId(project?.id);
    setActiveView("projects");
    setQuery("");
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-mark" src={spaDoctorIcon} alt="" />
          <div>
            <strong>SPA</strong>
            <span>{loading ? "Syncing" : "S Personal Assistance"}</span>
          </div>
        </div>

        <nav className="nav-list">
          {navSections.map((section) => (
            <div className={section.className ? `nav-section ${section.className}` : "nav-section"} key={section.key}>
              <div className="nav-section-title">{section.title}</div>
              {section.items.map((view) => {
                const Icon = view.icon;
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
                          setQuery("");
                        }}
                        title={view.label}
                      >
                        <Icon size={17} />
                        <span>{view.label}</span>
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
                          {activeSidebarProjects.length === 0 ? <div className="nav-project-empty">No active projects</div> : null}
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
                      if (view.key !== "projects") setActiveProject(undefined);
                      setQuery("");
                    }}
                    title={view.label}
                  >
                    <Icon size={17} />
                    <span>{view.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <h1>{activeProject ?? pageCopy.title}</h1>
            <p className="view-subtitle">{activeProject ? "Project context for classification and artifact ownership." : pageCopy.subtitle}</p>
          </div>
          <div className="topbar-actions">
            {showSearch ? (
              <div className="search-box">
                <Search size={16} />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} />
              </div>
            ) : null}
            <button className="icon-button" type="button" title="Refresh" onClick={() => void refresh()}>
              {loading ? <Loader2 size={17} className="spin" /> : <RefreshCw size={17} />}
            </button>
          </div>
        </header>

        {error ? <div className="error-banner">{error}</div> : null}

        {activeView === "inbox" ? (
          <section className="capture-band">
            <LeadCaptureForm refElement={captureRef} disabled={saving} onSubmit={handleCreateLead} />
          </section>
        ) : null}

        {activeView === "inbox" ? <InboxPipelineSummary leads={leads} threads={threads} /> : null}

        {activeView === "today" ? (
          <TodayCockpit
            dashboard={dashboard}
            leads={leads}
            threads={threads}
            entries={entries}
            projects={realProjects}
            onOpenView={(view) => {
              setActiveView(view);
              setActiveProject(undefined);
              setQuery("");
            }}
            onOpenAgentTab={(tab) => {
              setActiveView("agent");
              setActiveProject(undefined);
              setActiveAgentTab(tab);
              setQuery("");
            }}
          />
        ) : activeView === "agent" ? (
          <AgentWorkspace activeTab={activeAgentTab} onSelectTab={setActiveAgentTab} />
        ) : activeView === "weekly" ? (
          <WeeklyPanel
            dashboard={dashboard}
            leads={leads}
            threads={threads}
            entries={entries}
            projects={realProjects}
            topics={topics}
            onDraft={refresh}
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
          <section className={activeView === "projects" && selectedProject ? "content-grid project-workspace-grid" : "content-grid"}>
          <div className="list-pane">
            <div className="pane-header">
              <div>
                <strong>
                  {listCount(activeView, filteredProjects.length, filteredLeads.length, filteredThreads.length, filteredEntries.length, dashboard.weekCount)}
                </strong>
                <span>{listLabel(activeView)}</span>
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
                  <span>New</span>
                </button>
              ) : (
                <Tags size={17} />
              )}
            </div>
            <div className={activeView === "projects" ? "project-list" : "entry-list"}>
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
                        <span className={`project-status status-${project.status}`}>{project.status}</span>
                        <time>{project.latest_entry_at ? formatShortDate(project.latest_entry_at) : "No entries"}</time>
                      </div>
                      <strong>{project.name}</strong>
                      <p>{project.description || "No description yet"}</p>
                      <div className="entry-row-bottom">
                        <span>{project.entry_count} entries</span>
                      </div>
                    </button>
                  ))}
                  {filteredProjects.length === 0 ? (
                    <div className="empty-state">
                      <ClipboardList size={28} />
                      <span>No projects</span>
                    </div>
                  ) : null}
                </>
              ) : activeView === "inbox" ? (
                <>
                  {filteredLeads.map((lead) => (
                    <button
                      className={selectedLead?.id === lead.id ? "entry-row active" : "entry-row"}
                      key={lead.id}
                      type="button"
                      onClick={() => setSelectedLeadId(lead.id)}
                    >
                      <div className="entry-row-top">
                        <span className="type-pill type-note">Lead</span>
                        <time>{formatShortDate(lead.created_at)}</time>
                      </div>
                      <strong>{lead.summary}</strong>
                      <LeadImagePreview apiBase={apiBase} lead={lead} mode="thumbnail" />
                      <div className="tag-strip">
                        {lead.knowledge_tags.slice(0, 3).map((tag) => (
                          <span key={tag}>{tag}</span>
                        ))}
                      </div>
                      <div className="entry-row-bottom">
                        <span>{lead.source}</span>
                        <span className={`status-dot status-${lead.status}`}>{lead.status}</span>
                      </div>
                    </button>
                  ))}
                  {filteredLeads.length === 0 ? (
                    <div className="empty-state">
                      <Inbox size={28} />
                      <span>No leads</span>
                    </div>
                  ) : null}
                </>
              ) : activeView === "ideas" || activeView === "gaps" ? (
                <>
                  {filteredThreads.map((thread) => (
                    <button
                      className={selectedThread?.id === thread.id ? "entry-row active" : "entry-row"}
                      key={thread.id}
                      type="button"
                      onClick={() => setSelectedThreadId(thread.id)}
                    >
                      <div className="entry-row-top">
                        <span className={`type-pill type-${thread.type}`}>{thread.type}</span>
                        <time>{formatShortDate(thread.updated_at)}</time>
                      </div>
                      <strong>{thread.title}</strong>
                      <p className="row-description">{thread.type === "gap" ? thread.question || thread.description : thread.problem || thread.description}</p>
                      <div className="entry-row-bottom">
                        <span>{thread.classification_tags[0] ?? "Unclassified"}</span>
                        <span className={`status-dot status-${thread.status}`}>{thread.status}</span>
                      </div>
                    </button>
                  ))}
                  {filteredThreads.length === 0 ? (
                    <div className="empty-state">
                      {activeView === "gaps" ? <CircleAlert size={28} /> : <Lightbulb size={28} />}
                      <span>No {activeView}</span>
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  {filteredEntries.map((entry) => (
                    <button
                      className={selectedEntry?.id === entry.id ? "entry-row active" : "entry-row"}
                      key={entry.id}
                      type="button"
                      onClick={() => setSelectedId(entry.id)}
                    >
                      <div className="entry-row-top">
                        <span className={`type-pill type-${entry.type}`}>{typeLabels[entry.type]}</span>
                        <time>{formatShortDate(entry.created_at)}</time>
                      </div>
                      <strong>{entry.summary}</strong>
                      <div className="entry-row-bottom">
                        <span>{entry.project}</span>
                        <span className={`status-dot status-${entry.status}`}>{statusLabels[entry.status]}</span>
                      </div>
                    </button>
                  ))}
                  {filteredEntries.length === 0 ? (
                    <div className="empty-state">
                      <Database size={28} />
                      <span>No entries</span>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>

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
            ) : activeView === "inbox" ? (
              selectedLead ? (
                <LeadPanel
                  lead={selectedLead}
                  threads={threads.filter((thread) => thread.lead_id === selectedLead.id)}
                  disabled={saving}
                  onSave={handleSaveLead}
                  onProcess={handleProcessLead}
                  apiBase={apiBase}
                />
              ) : (
                <div className="empty-detail">
                  <Inbox size={28} />
                  <span>Select a lead</span>
                </div>
              )
            ) : activeView === "ideas" || activeView === "gaps" ? (
              selectedThread ? (
                <ThreadPanel
                  thread={selectedThread}
                  sourceLead={selectedThread.lead_id ? leads.find((lead) => lead.id === selectedThread.lead_id) : undefined}
                  disabled={saving}
                  onSave={handleSaveThread}
                />
              ) : (
                <div className="empty-detail">
                  {activeView === "gaps" ? <CircleAlert size={28} /> : <Lightbulb size={28} />}
                  <span>Select a thread</span>
                </div>
              )
            ) : selectedEntry ? (
              <EntryDetail entry={selectedEntry} disabled={saving} onSave={handleSaveEntry} />
            ) : (
              <div className="empty-detail">
                <Pencil size={28} />
                <span>{activeView === "evidence" ? "Select evidence" : "Select an entry"}</span>
              </div>
            )}
          </div>
        </section>
        )}
      </main>
    </div>
  );
}

interface LeadCaptureFormState {
  content: string;
  knowledgeTags: string;
  classificationTags: string;
  source: string;
}

function LeadCaptureForm({
  refElement,
  disabled,
  onSubmit
}: {
  refElement: React.RefObject<HTMLTextAreaElement | null>;
  disabled: boolean;
  onSubmit: (input: LeadCaptureFormState) => Promise<void>;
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
          <span className="type-pill type-note">New Lead</span>
          <strong>Lead intake</strong>
        </div>
        <p>{"Lead -> Pipeline/Agent -> Artifact"}</p>
      </div>
      <textarea
        ref={refElement}
        value={form.content}
        onChange={(event) => setForm({ ...form, content: event.target.value })}
        placeholder="Capture a raw signal, question, case, decision, or follow-up..."
      />
      <div className="capture-controls">
        <input value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })} placeholder="Source" />
        <input
          value={form.classificationTags}
          onChange={(event) => setForm({ ...form, classificationTags: event.target.value })}
          placeholder="Project/topic suggestions"
        />
        <input value={form.knowledgeTags} onChange={(event) => setForm({ ...form, knowledgeTags: event.target.value })} placeholder="Artifact tags" />
        <button className="primary-button" disabled={disabled || !form.content.trim()} type="submit">
          {disabled ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
          <span>Create Lead</span>
        </button>
      </div>
    </form>
  );
}

function InboxPipelineSummary({ leads, threads }: { leads: Lead[]; threads: Thread[] }) {
  const activeLeads = leads.filter((lead) => lead.status !== "archived");
  const activeLeadIdsWithThreads = new Set(
    threads.filter((thread) => thread.status !== "archived" && thread.lead_id).map((thread) => thread.lead_id as string)
  );
  const hasProposalCount = activeLeads.filter((lead) => activeLeadIdsWithThreads.has(lead.id) || lead.status === "threaded").length;
  const noArtifactCount = activeLeads.filter((lead) => !activeLeadIdsWithThreads.has(lead.id) && lead.status !== "merged").length;

  return (
    <section className="scope-summary" aria-label="Inbox lead pipeline summary">
      <div className="scope-summary-head">
        <span className="type-pill type-note">Lead Pipeline</span>
        <strong>Inbox scope</strong>
      </div>
      <div className="scope-summary-metrics">
        <Metric label="New leads" value={activeLeads.filter((lead) => lead.status === "inbox").length} />
        <Metric label="Needs review" value={activeLeads.filter((lead) => lead.status === "triaged").length} />
        <Metric label="Has proposal" value={hasProposalCount} />
        <Metric label="No artifact yet" value={noArtifactCount} />
      </div>
    </section>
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

function TodayCockpit({
  dashboard,
  leads,
  threads,
  entries,
  projects,
  onOpenView,
  onOpenAgentTab
}: {
  dashboard: Dashboard;
  leads: Lead[];
  threads: Thread[];
  entries: MemoryEntry[];
  projects: Project[];
  onOpenView: (view: ViewKey) => void;
  onOpenAgentTab: (tab: AgentWorkspaceTab) => void;
}) {
  const activeLeads = leads.filter((lead) => lead.status !== "archived").slice(0, 4);
  const activeThreadList = threads.filter((thread) => thread.status === "open" || thread.status === "in_review");
  const activeThreads = activeThreadList.slice(0, 4);
  const recentArtifacts = entries
    .filter((entry) => entry.status !== "archived")
    .slice()
    .sort((left, right) => new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime())
    .slice(0, 5);
  const activeProjectList = projects.filter((project) => project.status === "active");
  const activeProjects = activeProjectList.slice(0, 4);

  return (
    <section className="today-cockpit">
      <div className="cockpit-hero">
        <div>
          <span className="type-pill type-progress">{"Lead -> Pipeline/Agent -> Artifact"}</span>
          <h2>Work cockpit</h2>
          <p>Review fresh leads, run agent work where it matters, and keep durable artifacts moving.</p>
        </div>
        <div className="cockpit-actions">
          <button className="primary-button" type="button" onClick={() => onOpenAgentTab("chat")}>
            <MessageSquare size={16} />
            <span>Chat</span>
          </button>
          <button className="primary-button" type="button" onClick={() => onOpenView("inbox")}>
            <Inbox size={16} />
            <span>Review Leads</span>
          </button>
          <button className="mini-button" type="button" onClick={() => onOpenView("weekly")}>
            <FileText size={16} />
            <span>Weekly Artifact</span>
          </button>
          <button className="mini-button" type="button" onClick={() => onOpenAgentTab("brain")}>
            <BrainCircuit size={16} />
            <span>Agent Setup</span>
          </button>
        </div>
      </div>

      <div className="cockpit-metric-groups" aria-label="Today grouped cockpit metrics">
        <MetricGroup label="Attention">
          <Metric label="Inbox leads" value={dashboard.inboxCount} />
          <Metric label="Today leads" value={dashboard.todayCount} />
        </MetricGroup>
        <MetricGroup label="Pipeline">
          <Metric label="Open threads" value={activeThreadList.length} />
          <Metric label="Open gaps" value={dashboard.openGaps} />
        </MetricGroup>
        <MetricGroup label="Artifacts">
          <Metric label="Week entries" value={dashboard.weekCount} />
          <Metric label="Evidence entries" value={dashboard.evidenceCount} />
        </MetricGroup>
        <MetricGroup label="Context">
          <Metric label="Active projects" value={activeProjectList.length} />
        </MetricGroup>
      </div>

      <div className="cockpit-grid">
        <section className="cockpit-panel">
          <div className="panel-title">
            <Inbox size={17} />
            <strong>Lead Queue</strong>
          </div>
          <DataRows
            emptyLabel="No active leads"
            rows={activeLeads.map((lead) => ({
              id: lead.id,
              title: lead.summary || lead.raw_content,
              meta: `${lead.source} · ${lead.status}`
            }))}
          />
        </section>

        <section className="cockpit-panel">
          <div className="panel-title">
            <BrainCircuit size={17} />
            <strong>Agent Work</strong>
          </div>
          <DataRows
            emptyLabel="No open agent outputs"
            rows={activeThreads.map((thread) => ({
              id: thread.id,
              title: thread.title,
              meta: `${thread.type} · ${thread.status}`
            }))}
          />
        </section>

        <section className="cockpit-panel">
          <div className="panel-title">
            <Database size={17} />
            <strong>Recent Artifacts</strong>
          </div>
          <DataRows
            emptyLabel="No recent artifacts"
            rows={recentArtifacts.map((entry) => ({
              id: entry.id,
              title: entry.summary,
              meta: `${typeLabels[entry.type]} · ${entry.project || "Unclassified"}`
            }))}
          />
        </section>

        <section className="cockpit-panel">
          <div className="panel-title">
            <ClipboardList size={17} />
            <strong>Project Context</strong>
          </div>
          <DataRows
            emptyLabel="No active projects"
            rows={activeProjects.map((project) => ({
              id: project.id,
              title: project.name,
              meta: `${project.kind} · ${project.entry_count} artifacts`
            }))}
          />
        </section>
      </div>
    </section>
  );
}

function WeeklyReadiness({
  dashboard,
  leads,
  threads,
  projects,
  topics
}: {
  dashboard: Dashboard;
  leads: Lead[];
  threads: Thread[];
  projects: Project[];
  topics: TopicSummary[];
}) {
  const activeLeadCount = leads.filter((lead) => lead.status !== "archived").length;
  const openGapCount = threads.filter((thread) => thread.type === "gap" && thread.status !== "archived" && thread.status !== "merged").length;
  const rows = [
    {
      id: "signals",
      title: `${dashboard.weekCount} weekly source signals`,
      meta: "Reviewed memory available for draft generation"
    },
    {
      id: "leads",
      title: `${activeLeadCount} unmaterialized leads`,
      meta: "Review before presenting them as durable outcomes"
    },
    {
      id: "gaps",
      title: `${openGapCount} open human questions`,
      meta: "Resolve or keep visible in the weekly artifact"
    },
    {
      id: "projects",
      title: projects.slice(0, 3).map((project) => project.name).join(", ") || "No project context",
      meta: "Top project filters"
    },
    {
      id: "topics",
      title: topics.slice(0, 3).map((topic) => topic.name).join(", ") || "No topic context",
      meta: "Top topic filters"
    }
  ];

  return (
    <div className="readiness-list">
      <div className="readiness-note">
        <span className="type-pill type-progress">Weekly Sources</span>
        <p>Drafts should pull from reviewed artifacts and keep unresolved leads visible.</p>
      </div>
      <DataRows rows={rows} emptyLabel="No weekly sources" />
    </div>
  );
}

function DataRows({ rows, emptyLabel }: { rows: Array<{ id: string; title: string; meta: string }>; emptyLabel: string }) {
  if (rows.length === 0) {
    return <div className="compact-empty">{emptyLabel}</div>;
  }

  return (
    <div className="data-rows">
      {rows.map((row) => (
        <div className="data-row" key={row.id}>
          <strong>{row.title}</strong>
          <span>{row.meta}</span>
        </div>
      ))}
    </div>
  );
}

function EntryDetail({
  entry,
  disabled,
  onSave
}: {
  entry: MemoryEntry;
  disabled: boolean;
  onSave: (entry: MemoryEntry) => Promise<void>;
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
          <span className={`type-pill type-${draft.type}`}>{typeLabels[draft.type]}</span>
          <h2>{draft.summary || "Untitled"}</h2>
        </div>
        <button className="primary-button" disabled={disabled} type="submit">
          {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
          <span>Save</span>
        </button>
      </div>

      <div className="field-grid">
        <label>
          <span>Project</span>
          <input value={draft.project} onChange={(event) => setDraft({ ...draft, project: event.target.value })} />
        </label>
        <label>
          <span>Source</span>
          <input value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} />
        </label>
        <label>
          <span>Type</span>
          <select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as EntryType })}>
            {entryTypes.map((type) => (
              <option value={type} key={type}>
                {typeLabels[type]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Status</span>
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as EntryStatus })}>
            {entryStatuses.map((status) => (
              <option value={status} key={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="full-field">
        <span>Summary</span>
        <input value={draft.summary} onChange={(event) => setDraft({ ...draft, summary: event.target.value })} />
      </label>

      <label className="full-field">
        <span>Topics</span>
        <input value={draft.topics.join(", ")} onChange={(event) => setDraft({ ...draft, topics: splitTopics(event.target.value) })} />
      </label>

      <label className="full-field grow">
        <span>Content</span>
        <textarea value={draft.raw_content} onChange={(event) => setDraft({ ...draft, raw_content: event.target.value })} />
      </label>

      <div className="detail-meta">
        <span>Created {formatFullDate(draft.created_at)}</span>
        <span>Confidence {Math.round(draft.confidence * 100)}%</span>
      </div>

      <ArtifactTracePanel
        title="Trace"
        rows={[
          { label: "Source", value: draft.source },
          { label: "Source fields", value: `project: ${draft.project || "unassigned"}; type: ${draft.type}; status: ${draft.status}` },
          { label: "Manual fields", value: `summary, project, source, type, status, topics, content` },
          { label: "Occurred", value: formatFullDate(draft.occurred_at) }
        ]}
        chips={[
          { label: "topics", values: draft.topics },
          { label: "artifact", values: [draft.type, draft.status] }
        ]}
      />
    </form>
  );
}

function LeadPanel({
  lead,
  threads,
  disabled,
  onSave,
  onProcess,
  apiBase
}: {
  lead: Lead;
  threads: Thread[];
  disabled: boolean;
  onSave: (lead: Lead) => Promise<void>;
  onProcess: (lead: Lead) => Promise<void>;
  apiBase: string;
}) {
  const [draft, setDraft] = useState(lead);

  useEffect(() => {
    setDraft(lead);
  }, [lead]);

  const activeThreads = threads.filter((thread) => thread.status !== "archived");
  const artifactReason = inferLeadArtifactReason(draft, activeThreads);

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
          <span className="type-pill type-note">Lead</span>
          <h2>{draft.summary || "Untitled lead"}</h2>
        </div>
        <div className="detail-actions">
          <button className="mini-button" disabled={disabled} type="button" onClick={() => void onProcess(draft)}>
            <BrainCircuit size={16} />
            <span>Run Pipeline</span>
          </button>
          <button className="primary-button" disabled={disabled} type="submit">
            {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            <span>Save</span>
          </button>
        </div>
      </div>

      <div className="pipeline-strip">
        <div>
          <span>Lead</span>
          <strong>{draft.status}</strong>
        </div>
        <div>
          <span>Agent</span>
          <strong>{draft.status === "inbox" ? "ready" : "reviewed"}</strong>
        </div>
        <div>
          <span>Artifact</span>
          <strong>{draft.status === "threaded" || draft.status === "merged" ? "proposed" : "pending"}</strong>
        </div>
      </div>

      <LeadImagePreview apiBase={apiBase} lead={draft} mode="detail" />

      <section className="pipeline-visibility-panel" aria-label="Inbox pipeline visibility">
        <div className="section-head-row">
          <div>
            <span className="type-pill type-note">Pipeline</span>
            <h3>Classification and proposals</h3>
          </div>
        </div>
        <div className="trace-chip-groups">
          <TagGroup label="Knowledge tags" values={draft.knowledge_tags} emptyLabel="No knowledge tags" />
          <TagGroup label="Classification tags" values={draft.classification_tags} emptyLabel="No classification tags" />
        </div>
        <div className="proposal-list">
          {activeThreads.map((thread) => (
            <div className="proposal-card" key={thread.id}>
              <div className="entry-row-top">
                <span className={`type-pill type-${thread.type}`}>{thread.type}</span>
                <span className={`status-dot status-${thread.status}`}>{thread.status}</span>
              </div>
              <strong>{thread.title}</strong>
              <span>{readStringMeta(thread.meta, "proposal_reason") || "existing_thread"}</span>
            </div>
          ))}
          {activeThreads.length === 0 ? (
            <div className="trace-empty">
              <strong>No thread proposal yet</strong>
              <span>{artifactReason}</span>
            </div>
          ) : null}
        </div>
      </section>

      <div className="action-grid">
        <button className="mini-button" disabled={disabled} type="button" onClick={() => void onProcess(draft)}>
          <Tags size={16} />
          <span>Run Triage</span>
        </button>
        <button className="mini-button" disabled={disabled} type="button" onClick={() => void onProcess(draft)}>
          <Lightbulb size={16} />
          <span>Propose Thread</span>
        </button>
        <button className="mini-button" disabled={disabled} type="button" onClick={() => void onSave({ ...draft, status: "archived" })}>
          <Archive size={16} />
          <span>Archive Lead</span>
        </button>
      </div>

      <div className="field-grid">
        <label>
          <span>Source</span>
          <input value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} />
        </label>
        <label>
          <span>Status</span>
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as Lead["status"] })}>
            {leadStatuses.map((status) => (
              <option value={status} key={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="full-field">
        <span>Summary</span>
        <input value={draft.summary} onChange={(event) => setDraft({ ...draft, summary: event.target.value })} />
      </label>

      <label className="full-field">
        <span>Knowledge Tags</span>
        <input value={draft.knowledge_tags.join(", ")} onChange={(event) => setDraft({ ...draft, knowledge_tags: splitTopics(event.target.value) })} />
      </label>

      <label className="full-field">
        <span>Classification Tags</span>
        <input
          value={draft.classification_tags.join(", ")}
          onChange={(event) => setDraft({ ...draft, classification_tags: splitTopics(event.target.value) })}
        />
      </label>

      <label className="full-field grow">
        <span>Raw Lead</span>
        <textarea value={draft.raw_content} onChange={(event) => setDraft({ ...draft, raw_content: event.target.value })} />
      </label>

      <div className="detail-meta">
        <span>Created {formatFullDate(draft.created_at)}</span>
        <span>{draft.classification_tags.length} classification tags</span>
      </div>

      <ArtifactTracePanel
        title="Trace"
        rows={[
          { label: "Source", value: draft.source },
          { label: "Source lead", value: draft.id },
          { label: "Source fields", value: `raw_content, summary, source, status, knowledge_tags, classification_tags` },
          { label: "Artifact outcome", value: activeThreads.length > 0 ? `${activeThreads.length} active thread proposal(s)` : artifactReason }
        ]}
        chips={[
          { label: "knowledge", values: draft.knowledge_tags },
          { label: "classification", values: draft.classification_tags }
        ]}
      />
    </form>
  );
}

interface ChatPanelMessage extends ChatMessageInput {
  id: string;
  createdAt: string;
  sourceCount?: number;
}

function AgentWorkspace({
  activeTab,
  onSelectTab
}: {
  activeTab: AgentWorkspaceTab;
  onSelectTab: (tab: AgentWorkspaceTab) => void;
}) {
  return (
    <section className="agent-workspace">
      <div className="agent-tabs" role="tablist" aria-label="Agent workspace">
        {agentTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              className={activeTab === tab.key ? "workspace-tab active" : "workspace-tab"}
              key={tab.key}
              type="button"
              onClick={() => onSelectTab(tab.key)}
              role="tab"
              aria-selected={activeTab === tab.key}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="agent-tab-body">
        {activeTab === "chat" ? (
          <ChatPanel />
        ) : activeTab === "brain" ? (
          <BrainPanel />
        ) : activeTab === "integrations" ? (
          <IntegrationsPanel />
        ) : activeTab === "agent-api" ? (
          <AgentPlaceholderPanel
            icon={KeyRound}
            eyebrow="Agent API"
            title="Agent API"
            description="Future surface for scoped agent tokens, message routes, MCP/API health, and skill-to-SPA delivery."
          />
        ) : (
          <AgentPlaceholderPanel
            icon={Wand2}
            eyebrow="Runs"
            title="Runs"
            description="Future surface for pipeline runs, step history, failures, retries, and human review checkpoints."
          />
        )}
      </div>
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

function ChatPanel() {
  const [messages, setMessages] = useState<ChatPanelMessage[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ChatMode>("ask");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ block: "end" });
  }, [loading, messages.length]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const content = input.trim();
    if (!content || loading) return;

    const history = messages.map(({ role, content: messageContent }) => ({ role, content: messageContent }));
    const userMessage: ChatPanelMessage = {
      id: createLocalId(),
      role: "user",
      content,
      createdAt: new Date().toISOString()
    };

    setMessages((current) => [...current, userMessage]);
    setInput("");
    setError(undefined);
    setLoading(true);

    try {
      const response = await sendChatMessage({ message: content, mode, messages: history });
      const assistantMessage: ChatPanelMessage = {
        id: createLocalId(),
        role: "assistant",
        content: response.reply || "Brain returned an empty response.",
        createdAt: new Date().toISOString(),
        sourceCount: response.context.source_count
      };
      setMessages((current) => [...current, assistantMessage]);
    } catch (chatError) {
      const message = chatError instanceof Error ? chatError.message : "Chat request failed.";
      setError(message);
      setMessages((current) => [
        ...current,
        {
          id: createLocalId(),
          role: "assistant",
          content: message,
          createdAt: new Date().toISOString()
        }
      ]);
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
              <strong>今天想从本地知识里找什么？</strong>
              <span>直接提问，SPA 会带着最近一个月的本地知识一起思考。</span>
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
                    <span>{suggestion.label}</span>
                    {suggestion.text}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <article className={`chat-message ${message.role}`} key={message.id}>
                <div className="chat-message-meta">
                  <span>{message.role === "user" ? "You" : "SPA"}</span>
                  <time>{formatShortDate(message.createdAt)}</time>
                </div>
                <p>{message.content}</p>
                {message.role === "assistant" && message.sourceCount !== undefined ? (
                  <div className="chat-message-sources">
                    <BookOpen size={14} />
                    <span>引用了 {message.sourceCount} 条本地知识</span>
                  </div>
                ) : null}
              </article>
            ))
          )}
          {loading ? (
            <article className="chat-message assistant pending">
              <Loader2 size={16} className="spin" />
              <span>正在结合本地知识思考</span>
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
                title={chatModeLabels[item]}
              >
                <Icon size={15} />
                <span>{chatModeLabels[item]}</span>
              </button>
            );
          })}
        </div>

        <form className="chat-composer" onSubmit={submit}>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="问问 SPA..."
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button className="primary-button" disabled={loading || !input.trim()} type="submit">
            {loading ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
            <span>Send</span>
          </button>
        </form>
      </div>

    </section>
  );
}

function BrainPanel() {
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
        <span>{message ?? "Loading brain"}</span>
      </div>
    );
  }

  return (
    <div className="brain-panel">
      {message ? <div className="info-banner">{message}</div> : null}

      <section className="brain-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-gap">Model</span>
            <h2>Model Config</h2>
          </div>
          <div className="detail-actions">
            <button className="mini-button" disabled={saving} type="button" onClick={() => void runTest()}>
              <BrainCircuit size={16} />
              <span>Test</span>
            </button>
            <button className="primary-button" disabled={saving} type="button" onClick={() => void saveConfig()}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              <span>Save Config</span>
            </button>
          </div>
        </div>

        <div className="field-grid model-config-grid">
          <label>
            <span>Provider</span>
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
            <span>Base URL</span>
            <input value={providerConfig.base_url} onChange={(event) => patchProviderConfig({ base_url: event.target.value })} />
          </label>
          <label>
            <span>Model</span>
            <input value={providerConfig.model} onChange={(event) => patchProviderConfig({ model: event.target.value })} />
          </label>
          <label>
            <span>API Key</span>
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
              placeholder={providerConfig.configured ? "Saved API key" : "Paste API key"}
            />
          </label>
          <div className="provider-save-state">
            <span>{providerConfig.enabled ? "Active provider" : "Selected provider"}</span>
            <span>{providerConfig.configured || apiKeyInput.trim() ? "API key configured" : "API key missing"}</span>
          </div>
          <label>
            <span>Temperature</span>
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
            <span>Max Tokens</span>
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
            <span className="type-pill type-decision">Skills</span>
            <h2>Prompt Skills</h2>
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
                    <span>Save Prompt</span>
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
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | undefined>();

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [nextConfig, nextStatus] = await Promise.all([loadTelegramConfig(), loadTelegramStatus()]);
        if (!mounted) return;
        setTelegramConfig(nextConfig);
        setTelegramStatus(nextStatus);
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
      const status = await loadTelegramStatus();
      setTelegramConfig(updated);
      setTelegramStatus(status);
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
      const [nextConfig, nextStatus] = await Promise.all([loadTelegramConfig(), loadTelegramStatus()]);
      setTelegramConfig(nextConfig);
      setTelegramStatus(nextStatus);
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
      const [nextConfig, nextStatus] = await Promise.all([loadTelegramConfig(), loadTelegramStatus()]);
      setTelegramConfig(nextConfig);
      setTelegramStatus(nextStatus);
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
        <input value={draft.knowledge_tags.join(", ")} onChange={(event) => setDraft({ ...draft, knowledge_tags: splitTopics(event.target.value) })} />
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
  return (
    <div className="trace-chip-group">
      <span>{label}</span>
      <div className="tag-strip">
        {values.length > 0 ? values.map((value) => <span key={value}>{value}</span>) : <span className="muted-tag">{emptyLabel}</span>}
      </div>
    </div>
  );
}

function ArtifactTracePanel({
  title,
  rows,
  chips,
  sourceExcerpt
}: {
  title: string;
  rows: Array<{ label: string; value?: string | number | null }>;
  chips?: Array<{ label: string; values: string[] }>;
  sourceExcerpt?: string;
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
            <TagGroup label={group.label} values={group.values} emptyLabel="none" key={group.label} />
          ))}
        </div>
      ) : null}
      {sourceExcerpt ? (
        <div className="trace-source-excerpt">
          <span>Source excerpt</span>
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
                      <span className={`type-pill type-${entry.type}`}>{typeLabels[entry.type]}</span>
                      <time>{formatShortDate(entry.updated_at)}</time>
                    </div>
                    <strong>{entry.summary}</strong>
                    <span>{entry.topics.slice(0, 3).join(", ") || "No topics"}</span>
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
                    <span className={`type-pill type-${entry.type}`}>{typeLabels[entry.type]}</span>
                    <time>{formatShortDate(entry.updated_at)}</time>
                  </div>
                  <strong>{entry.summary}</strong>
                  <span>{entry.raw_content}</span>
                  <div className="entry-row-bottom">
                    <span>{entry.topics.slice(0, 3).join(", ") || "No topics"}</span>
                    <span className={`status-dot status-${entry.status}`}>{statusLabels[entry.status]}</span>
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

function WeeklyPanel({
  dashboard,
  leads,
  threads,
  entries,
  projects,
  topics,
  onDraft
}: {
  dashboard: Dashboard;
  leads: Lead[];
  threads: Thread[];
  entries: MemoryEntry[];
  projects: Project[];
  topics: TopicSummary[];
  onDraft: () => Promise<void>;
}) {
  const [weekStart, setWeekStart] = useState(currentWeekStart());
  const [knowledgeFrom, setKnowledgeFrom] = useState(currentWeekStart());
  const [knowledgeTo, setKnowledgeTo] = useState(addInputDays(currentWeekStart(), 6));
  const [selectedProjectNames, setSelectedProjectNames] = useState<string[]>([]);
  const [activeWeeklyProjectName, setActiveWeeklyProjectName] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [projectTemplateIds, setProjectTemplateIds] = useState<Record<string, string>>({});
  const [topicText, setTopicText] = useState("");
  const [templates, setTemplates] = useState<WeeklyTemplate[]>([]);
  const [reports, setReports] = useState<WeeklyReport[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string | undefined>();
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
  const [busy, setBusy] = useState<string | undefined>();
  const [reportsLoading, setReportsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [templateImportProjectName, setTemplateImportProjectName] = useState<string | undefined>();
  const [reportImportProjectName, setReportImportProjectName] = useState<string | undefined>();
  const templateImportRef = useRef<HTMLInputElement>(null);
  const reportImportRef = useRef<HTMLInputElement>(null);

  const weekDays = useMemo(() => buildWeekDays(weekStart), [weekStart]);
  const selectedReport = reports.find((report) => report.id === selectedReportId);
  const selectedTemplate = templates.find((template) => template.id === selectedTemplateId);
  const selectedReportTemplate = templates.find((template) => template.id === selectedReport?.template_id);
  const selectedTopicNames = splitTopics(topicText);
  const activeProjects = useMemo(() => projects.filter((project) => project.status === "active"), [projects]);
  const activeWeeklyProject = activeProjects.find((project) => project.name === activeWeeklyProjectName);
  const projectKnowledge = useMemo(
    () =>
      new Map(
        activeProjects.map((project) => [
          project.name,
          entries
            .filter((entry) => entry.project === project.name)
            .filter((entry) => isEntryInsideDateWindow(entry, knowledgeFrom, knowledgeTo))
            .filter((entry) => selectedTopicNames.length === 0 || selectedTopicNames.some((topic) => entry.topics.includes(topic)))
        ])
      ),
    [activeProjects, entries, knowledgeFrom, knowledgeTo, selectedTopicNames]
  );
  const activeProjectKnowledge = activeWeeklyProjectName ? projectKnowledge.get(activeWeeklyProjectName) ?? [] : [];
  const activeProjectReports = activeWeeklyProjectName
    ? reports.filter((report) => report.project_names.includes(activeWeeklyProjectName))
    : reports;
  const activeProjectTemplateId = activeWeeklyProjectName ? projectTemplateIds[activeWeeklyProjectName] || selectedTemplateId : selectedTemplateId;
  const activeProjectTemplate = templates.find((template) => template.id === activeProjectTemplateId);
  const activeProjectSelected = activeWeeklyProjectName ? selectedProjectNames.includes(activeWeeklyProjectName) : false;
  const selectedSourceCount = selectedProjectNames.reduce((count, name) => count + (projectKnowledge.get(name)?.length ?? 0), 0);
  const canGenerate =
    !busy && selectedProjectNames.length > 0 && selectedProjectNames.every((projectName) => Boolean(projectTemplateIds[projectName] || selectedTemplateId));

  useEffect(() => {
    let cancelled = false;
    void loadWeeklyTemplates().then((items) => {
      if (cancelled) return;
      setTemplates(items);
      setSelectedTemplateId((current) => (current && items.some((item) => item.id === current) ? current : items[0]?.id ?? ""));
      setProjectTemplateIds((current) => {
        const fallback = items[0]?.id ?? "";
        if (!fallback) return current;
        const next = { ...current };
        for (const project of activeProjects) {
          if (!next[project.name]) next[project.name] = fallback;
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [activeProjects]);

  useEffect(() => {
    setSelectedProjectNames((current) => {
      const activeNames = activeProjects.map((project) => project.name);
      if (current.length === 0) return activeNames;
      return current.filter((name) => activeNames.includes(name));
    });
    setProjectTemplateIds((current) => {
      const fallback = selectedTemplateId || templates[0]?.id || "";
      const next: Record<string, string> = {};
      for (const project of activeProjects) {
        next[project.name] = current[project.name] || fallback;
      }
      return next;
    });
  }, [activeProjects, selectedTemplateId, templates]);

  useEffect(() => {
    setActiveWeeklyProjectName((current) =>
      current && activeProjects.some((project) => project.name === current) ? current : activeProjects[0]?.name ?? ""
    );
  }, [activeProjects]);

  useEffect(() => {
    void reloadReports();
  }, [weekStart]);

  useEffect(() => {
    if (!activeWeeklyProjectName) return;
    setSelectedReportId((current) => {
      if (current && activeProjectReports.some((report) => report.id === current)) return current;
      return activeProjectReports[0]?.id;
    });
  }, [activeWeeklyProjectName, reports]);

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

  async function reloadReports(selectId?: string) {
    setReportsLoading(true);
    try {
      const next = await loadWeeklyReports({ weekStart, limit: 100 });
      setReports(next);
      setSelectedReportId((current) => {
        if (selectId) return selectId;
        if (current && next.some((report) => report.id === current)) return current;
        return next[0]?.id;
      });
    } finally {
      setReportsLoading(false);
    }
  }

  function setWeekFromDate(value: string) {
    const nextWeekStart = startOfWeekInput(value);
    setWeekStart(nextWeekStart);
    setKnowledgeFrom(nextWeekStart);
    setKnowledgeTo(addInputDays(nextWeekStart, 6));
  }

  function moveWeek(days: number) {
    setWeekFromDate(addInputDays(weekStart, days));
  }

  function toggleProject(projectName: string) {
    setSelectedProjectNames((current) =>
      current.includes(projectName) ? current.filter((name) => name !== projectName) : [...current, projectName]
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canGenerate) {
      setMessage("Choose at least one project and one template first.");
      return;
    }
    await generateProjectReports(selectedProjectNames);
  }

  async function generateProjectReports(projectNames: string[]) {
    if (projectNames.length === 0) {
      setMessage("Choose at least one project first.");
      return;
    }
    setBusy("generate");
    setMessage("");
    try {
      const generated: WeeklyReport[] = [];
      for (const projectName of projectNames) {
        const templateId = projectTemplateIds[projectName] || selectedTemplateId;
        if (!templateId) continue;
        const report = await createWeeklyDraft({
          weekStart,
          knowledgeFrom,
          knowledgeTo,
          projects: [projectName],
          topics: selectedTopicNames,
          template_id: templateId
        });
        generated.push(report);
      }
      setReports((current) => generated.reduce((next, report) => upsertWeeklyReport(next, report), current));
      setSelectedReportId(generated[0]?.id);
      if (generated[0]?.project_names[0]) setActiveWeeklyProjectName(generated[0].project_names[0]);
      await onDraft();
      setMessage(`Generated ${generated.length} project weekly report${generated.length === 1 ? "" : "s"}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to generate weekly report.");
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
      setReports((current) => upsertWeeklyReport(current, saved));
      setMessage("Weekly report saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to save weekly report.");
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
      setReports((current) => upsertWeeklyReport(current, reviewed));
      setMessage("Review generated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to review weekly report.");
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
      setMessage(error instanceof Error ? error.message : "Failed to export weekly report.");
    } finally {
      setBusy(undefined);
    }
  }

  async function importTemplateFile(file?: File, projectName?: string) {
    if (!file) return;
    setBusy("template-import");
    setMessage("");
    try {
      const format = inferWeeklyFileFormat(file);
      const template = await importWeeklyTemplate({
        source_type: format === "docx" ? "docx" : "markdown",
        filename: file.name,
        name: stripFileExtension(file.name),
        ...(format === "docx" ? { content_base64: await readFileAsBase64(file) } : { content: await file.text() })
      });
      setTemplates((current) => [template, ...current.filter((item) => item.id !== template.id)]);
      setSelectedTemplateId(template.id);
      setProjectTemplateIds((current) => {
        const next = { ...current };
        for (const targetProjectName of projectName ? [projectName] : selectedProjectNames.length > 0 ? selectedProjectNames : activeProjects.map((project) => project.name)) {
          next[targetProjectName] = template.id;
        }
        return next;
      });
      setMessage("Template imported.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to import template.");
    } finally {
      setTemplateImportProjectName(undefined);
      setBusy(undefined);
    }
  }

  async function importReportFile(file?: File, projectName?: string) {
    if (!file) return;
    setBusy("report-import");
    setMessage("");
    try {
      const format = inferWeeklyFileFormat(file);
      const reportProjects = projectName ? [projectName] : selectedProjectNames;
      const report = await importWeeklyReport({
        format,
        filename: file.name,
        weekStart,
        projects: reportProjects,
        topics: selectedTopicNames,
        template_id: reportProjects.length === 1 ? projectTemplateIds[reportProjects[0]] || selectedTemplateId || undefined : undefined,
        status: "draft",
        ...(format === "docx" ? { content_base64: await readFileAsBase64(file) } : { content: await file.text() })
      });
      setReports((current) => upsertWeeklyReport(current, report));
      setSelectedReportId(report.id);
      if (projectName) setActiveWeeklyProjectName(projectName);
      await onDraft();
      setMessage("Report imported.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to import report.");
    } finally {
      setReportImportProjectName(undefined);
      setBusy(undefined);
    }
  }

  return (
    <form className="weekly-panel" onSubmit={submit}>
      <input
        ref={templateImportRef}
        hidden
        type="file"
        accept=".md,.markdown,.docx"
        onChange={(event) => {
          void importTemplateFile(event.currentTarget.files?.[0], templateImportProjectName);
          event.currentTarget.value = "";
        }}
      />
      <input
        ref={reportImportRef}
        hidden
        type="file"
        accept=".md,.markdown,.docx"
        onChange={(event) => {
          void importReportFile(event.currentTarget.files?.[0], reportImportProjectName);
          event.currentTarget.value = "";
        }}
      />

      <div className="detail-head">
        <div>
          <span className="type-pill type-progress">Weekly</span>
          <h2>{formatWeekRange(weekStart)}</h2>
        </div>
        <div className="detail-actions">
          <button className="primary-button" disabled={!canGenerate} type="submit">
            {busy === "generate" ? <Loader2 size={16} className="spin" /> : <Wand2 size={16} />}
            <span>Generate</span>
          </button>
        </div>
      </div>

      {message ? <div className="info-banner">{message}</div> : null}

      <section className="weekly-calendar">
        <div className="calendar-nav-row">
          <button className="mini-button" type="button" onClick={() => moveWeek(-7)}>
            Prev
          </button>
          <label>
            <span>Week</span>
            <input type="date" value={weekStart} onChange={(event) => setWeekFromDate(event.target.value)} />
          </label>
          <button className="mini-button" type="button" onClick={() => moveWeek(7)}>
            Next
          </button>
          <button className="mini-button" type="button" onClick={() => setWeekFromDate(currentWeekStart())}>
            Today
          </button>
        </div>
        <div className="week-day-grid">
          {weekDays.map((day) => (
            <button
              className={knowledgeFrom === day.value && knowledgeTo === day.value ? "week-day active" : "week-day"}
              key={day.value}
              type="button"
              onClick={() => {
                setKnowledgeFrom(day.value);
                setKnowledgeTo(day.value);
              }}
            >
              <span>{day.label}</span>
              <strong>{day.shortDate}</strong>
            </button>
          ))}
          <button
            className={knowledgeFrom === weekStart && knowledgeTo === addInputDays(weekStart, 6) ? "week-day active" : "week-day"}
            type="button"
            onClick={() => {
              setKnowledgeFrom(weekStart);
              setKnowledgeTo(addInputDays(weekStart, 6));
            }}
          >
            <span>All</span>
            <strong>Week</strong>
          </button>
        </div>
      </section>

      <section className="weekly-project-tabs-panel">
        <div className="weekly-project-tabs-title">
          <span className="type-pill type-decision">Active Projects</span>
          <strong>{selectedProjectNames.length}/{activeProjects.length} selected</strong>
        </div>
        <div className="weekly-project-tabs" role="tablist" aria-label="Weekly projects">
          {activeProjects.map((project) => {
            const knowledgeCount = projectKnowledge.get(project.name)?.length ?? 0;
            const projectReportCount = reports.filter((report) => report.project_names.includes(project.name)).length;
            const isActive = activeWeeklyProjectName === project.name;
            const isSelected = selectedProjectNames.includes(project.name);
            return (
              <button
                className={isActive ? "weekly-project-tab active" : "weekly-project-tab"}
                key={project.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveWeeklyProjectName(project.name)}
              >
                <span className="weekly-project-tab-main">
                  <strong>{project.name}</strong>
                  <small>{isSelected ? "selected" : "excluded"}</small>
                </span>
                <span className="weekly-project-tab-meta">{knowledgeCount} knowledge · {projectReportCount} reports</span>
              </button>
            );
          })}
          {activeProjects.length === 0 ? <div className="compact-empty">No active projects</div> : null}
        </div>
        <div className="project-selection-actions weekly-project-actions">
          <button className="mini-button" type="button" onClick={() => setSelectedProjectNames(activeProjects.map((project) => project.name))}>
            All
          </button>
          <button className="mini-button" type="button" onClick={() => setSelectedProjectNames([])}>
            Clear
          </button>
        </div>
      </section>

      <div className="weekly-layout">
        <aside className="weekly-info-column">
          {activeWeeklyProject ? (
            <>
              <section className="weekly-section">
                <div className="section-head-row">
                  <div>
                    <span className="type-pill type-progress">Project</span>
                    <h3>{activeWeeklyProject.name}</h3>
                  </div>
                  <button className={activeProjectSelected ? "selection-chip active" : "selection-chip"} type="button" onClick={() => toggleProject(activeWeeklyProject.name)}>
                    {activeProjectSelected ? "Selected" : "Include"}
                  </button>
                </div>
                <div className="weekly-scope-grid">
                  <Metric label="Knowledge" value={activeProjectKnowledge.length} />
                  <Metric label="Reports" value={activeProjectReports.length} />
                  <Metric label="Selected total" value={selectedSourceCount} />
                </div>
                <button
                  className="primary-button"
                  disabled={Boolean(busy) || !activeProjectTemplateId}
                  type="button"
                  onClick={() => void generateProjectReports([activeWeeklyProject.name])}
                >
                  {busy === "generate" ? <Loader2 size={16} className="spin" /> : <Wand2 size={16} />}
                  <span>Generate Project Report</span>
                </button>
              </section>

              <section className="weekly-section">
                <div className="section-head-row">
                  <div>
                    <span className="type-pill type-idea">Knowledge</span>
                    <h3>{activeProjectKnowledge.length} items in window</h3>
                  </div>
                </div>
                <div className="field-grid compact-fields">
                  <label>
                    <span>Topics</span>
                    <input
                      value={topicText}
                      onChange={(event) => setTopicText(event.target.value)}
                      placeholder={topics.slice(0, 3).map((topic) => topic.name).join(", ")}
                    />
                  </label>
                  <label>
                    <span>Knowledge from</span>
                    <input type="date" value={knowledgeFrom} onChange={(event) => setKnowledgeFrom(event.target.value)} />
                  </label>
                  <label>
                    <span>Knowledge to</span>
                    <input type="date" value={knowledgeTo} onChange={(event) => setKnowledgeTo(event.target.value)} />
                  </label>
                </div>
                <div className="project-knowledge-list">
                  {activeProjectKnowledge.slice(0, 8).map((entry) => (
                    <span key={entry.id}>{entry.summary}</span>
                  ))}
                  {activeProjectKnowledge.length === 0 ? <span>No confirmed knowledge in this window</span> : null}
                </div>
              </section>

              <section className="weekly-section">
                <div className="section-head-row">
                  <div>
                    <span className="type-pill type-decision">Template</span>
                    <h3>{activeProjectTemplate?.name ?? selectedTemplate?.name ?? "None"}</h3>
                  </div>
                  <button
                    className="mini-button"
                    type="button"
                    onClick={() => {
                      setTemplateImportProjectName(activeWeeklyProject.name);
                      templateImportRef.current?.click();
                    }}
                  >
                    <FileUp size={15} />
                    <span>Import</span>
                  </button>
                </div>
                <label>
                  <span>Weekly template</span>
                  <select
                    value={activeProjectTemplateId}
                    onChange={(event) =>
                      setProjectTemplateIds((current) => ({
                        ...current,
                        [activeWeeklyProject.name]: event.target.value
                      }))
                    }
                  >
                    {templates.map((template) => (
                      <option value={template.id} key={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                </label>
              </section>

              <section className="weekly-report-list">
                <div className="section-head-row">
                  <div>
                    <span className="type-pill type-progress">Reports</span>
                    <h3>{reportsLoading ? "Loading" : activeProjectReports.length}</h3>
                  </div>
                  <button
                    className="mini-button"
                    disabled={Boolean(busy)}
                    type="button"
                    onClick={() => {
                      setReportImportProjectName(activeWeeklyProject.name);
                      reportImportRef.current?.click();
                    }}
                  >
                    <FileUp size={15} />
                    <span>Import</span>
                  </button>
                </div>

                <div className="report-list-scroll">
                  {activeProjectReports.map((report) => (
                    <button
                      className={report.id === selectedReportId ? "report-row active" : "report-row"}
                      key={report.id}
                      type="button"
                      onClick={() => setSelectedReportId(report.id)}
                    >
                      <strong>{report.title}</strong>
                      <span>{report.project_names.join(", ") || "No project"}</span>
                      <span className={`status-dot status-${report.status}`}>{report.status}</span>
                    </button>
                  ))}
                  {!reportsLoading && activeProjectReports.length === 0 ? <div className="compact-empty">No reports for this project/week</div> : null}
                </div>
              </section>
            </>
          ) : (
            <div className="empty-detail">
              <ClipboardList size={28} />
              <span>No active projects</span>
            </div>
          )}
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
                    <select
                      value={editor.status}
                      onChange={(event) => setEditor({ ...editor, status: event.target.value as WeeklyReportStatus })}
                    >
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
                  <textarea
                    value={editor.human_notes}
                    onChange={(event) => setEditor({ ...editor, human_notes: event.target.value })}
                  />
                </label>
                <label>
                  <span>AI review</span>
                  <textarea readOnly value={selectedReport.ai_review_markdown} />
                </label>
              </div>
              <ArtifactTracePanel
                title="Weekly Report Trace"
                rows={[
                  { label: "Projects", value: selectedReport.project_names.join(", ") || "none" },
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
              <span>Select or generate a report</span>
            </div>
          )}
        </section>
      </div>
    </form>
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

function MetricGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="metric-group" aria-label={label}>
      <span>{label}</span>
      <div>{children}</div>
    </section>
  );
}

function chatModeIcon(mode: ChatMode) {
  if (mode === "search") return Search;
  if (mode === "summarize") return FileText;
  if (mode === "discover") return Sparkles;
  return MessageSquare;
}

function createLocalId(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function listCount(view: ViewKey, projects: number, leads: number, threads: number, entries: number, weekSignals: number): number {
  if (view === "projects") return projects;
  if (view === "inbox") return leads;
  if (view === "ideas" || view === "gaps") return threads;
  if (view === "weekly") return weekSignals;
  return entries;
}

function listLabel(view: ViewKey): string {
  if (view === "projects") return "projects";
  if (view === "inbox") return "leads";
  if (view === "ideas" || view === "gaps") return "threads";
  if (view === "weekly") return "source signals";
  if (view === "evidence") return "evidence";
  return "entries";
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

function readStringMeta(meta: Record<string, unknown>, key: string): string | undefined {
  const value = meta[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}

function inferLeadArtifactReason(lead: Lead, threads: Thread[]): string {
  if (threads.length > 0) return `${threads.length} active thread proposal(s) exist for this lead.`;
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
