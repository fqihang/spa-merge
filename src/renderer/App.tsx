import {
  Archive,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  CircleAlert,
  ClipboardList,
  Database,
  FileText,
  Inbox,
  Lightbulb,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Tags,
  Trash2
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import spaDoctorIcon from "../assets/spa-doctor-icon.png";
import {
  captureEntry,
  createProject,
  createWeeklyDraft,
  deleteProject,
  loadBrainConfig,
  loadBrainPrompts,
  loadDashboard,
  loadEntries,
  loadLeads,
  loadProjects,
  loadThreads,
  loadTopics,
  processLead,
  testBrain,
  updateBrainConfig,
  updateBrainPrompt,
  updateEntry,
  updateLead,
  updateProject,
  updateThread
} from "./api";
import type {
  BrainConfigResponse,
  BrainLlmProviderPublicConfig,
  BrainPromptConfig,
  BrainPromptKey,
  BrainProvider,
  Dashboard,
  EntryStatus,
  EntryType,
  Lead,
  MemoryEntry,
  Project,
  ProjectInput,
  Thread,
  TopicSummary,
  WeeklyDraft
} from "./types";
import { entryStatuses, entryTypes, leadStatuses, projectKinds, threadStatuses } from "../shared/types";

type ViewKey = "today" | "inbox" | "projects" | "cases" | "ideas" | "gaps" | "weekly" | "brain" | "archive";

const typeLabels: Record<EntryType, string> = {
  progress: "进展",
  risk: "风险",
  idea: "Idea",
  badcase: "Badcase",
  goodcase: "Goodcase",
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

const views: Array<{ key: ViewKey; label: string; icon: typeof Inbox }> = [
  { key: "today", label: "Today", icon: CalendarDays },
  { key: "inbox", label: "Inbox", icon: Inbox },
  { key: "projects", label: "Projects", icon: ClipboardList },
  { key: "cases", label: "Cases", icon: BookOpen },
  { key: "ideas", label: "Ideas", icon: Lightbulb },
  { key: "gaps", label: "Gaps", icon: CircleAlert },
  { key: "weekly", label: "Weekly", icon: FileText },
  { key: "brain", label: "Brain", icon: BrainCircuit },
  { key: "archive", label: "Archive", icon: Archive }
];

const brainFunctions: Array<{ key: BrainPromptKey; title: string; description: string }> = [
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

const emptyDashboard: Dashboard = {
  todayCount: 0,
  inboxCount: 0,
  weekCount: 0,
  projectCount: 0,
  openGaps: 0,
  casesCount: 0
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
      setSelectedProjectId((current) => current ?? nextProjects.find((project) => project.name !== "Inbox")?.id ?? nextProjects[0]?.id);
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
    return window.poa?.onFocusCapture?.(() => {
      setActiveView("today");
      window.setTimeout(() => captureRef.current?.focus(), 80);
    });
  }, []);

  const filteredEntries = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const queryText = query.trim().toLocaleLowerCase();

    return entries.filter((entry) => {
      if (activeProject && entry.project !== activeProject) return false;
      if (activeView === "today" && new Date(entry.created_at).getTime() < todayStart) return false;
      if (activeView === "inbox" && entry.project !== "Inbox" && entry.status !== "raw") return false;
      if (activeView === "cases" && entry.type !== "badcase" && entry.type !== "goodcase") return false;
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
    const queryText = query.trim().toLocaleLowerCase();
    return projects.filter((project) => {
      if (!queryText) return true;
      return [project.name, project.description, project.status].join(" ").toLocaleLowerCase().includes(queryText);
    });
  }, [projects, query]);

  const filteredLeads = useMemo(() => {
    const queryText = query.trim().toLocaleLowerCase();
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
    const queryText = query.trim().toLocaleLowerCase();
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

  const selectedEntry = entries.find((entry) => entry.id === selectedId) ?? filteredEntries[0];
  const selectedProject = projects.find((project) => project.id === selectedProjectId);
  const selectedLead = leads.find((lead) => lead.id === selectedLeadId) ?? filteredLeads[0];
  const selectedThread = threads.find((thread) => thread.id === selectedThreadId) ?? filteredThreads[0];

  async function handleCapture(input: CaptureFormState) {
    setSaving(true);
    setError(undefined);
    try {
      const entry = await captureEntry({
        content: input.content,
        source: input.source || "manual",
        project: input.project || undefined,
        topics: splitTopics(input.topics),
        type: input.type || undefined,
        status: input.status || undefined
      });
      setSelectedId(entry.id);
      await refresh();
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : "Capture failed.");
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
    const confirmed = window.confirm(`Delete project "${project.name}"? Existing entries will be moved to Inbox.`);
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
          {views.map((view) => {
            const Icon = view.icon;
            return (
              <button
                key={view.key}
                className={activeView === view.key ? "nav-item active" : "nav-item"}
                type="button"
                onClick={() => {
                  setActiveView(view.key);
                  if (view.key !== "projects") setActiveProject(undefined);
                }}
                title={view.label}
              >
                <Icon size={17} />
                <span>{view.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-section">
          <div className="section-title">Projects</div>
          <button className={!activeProject && activeView === "projects" ? "project-chip active" : "project-chip"} onClick={() => selectProject(undefined)}>
            <span>All</span>
            <b>{projects.length}</b>
          </button>
          {projects.slice(0, 8).map((project) => (
            <button
              className={activeProject === project.name ? "project-chip active" : "project-chip"}
              key={project.name}
              onClick={() => selectProject(project)}
              title={project.name}
            >
              <span>{project.name}</span>
              <b>{project.entry_count}</b>
            </button>
          ))}
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <h1>{activeProject ?? views.find((view) => view.key === activeView)?.label}</h1>
            <div className="metrics">
              <Metric label="Today" value={dashboard.todayCount} />
              <Metric label="Week" value={dashboard.weekCount} />
              <Metric label="Inbox" value={dashboard.inboxCount} />
              <Metric label="Cases" value={dashboard.casesCount} />
              <Metric label="Gaps" value={dashboard.openGaps} />
            </div>
          </div>
          <div className="topbar-actions">
            <div className="search-box">
              <Search size={16} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" />
            </div>
            <button className="icon-button" type="button" title="Refresh" onClick={() => void refresh()}>
              {loading ? <Loader2 size={17} className="spin" /> : <RefreshCw size={17} />}
            </button>
          </div>
        </header>

        {error ? <div className="error-banner">{error}</div> : null}

        <section className="capture-band">
          <CaptureForm refElement={captureRef} disabled={saving} onSubmit={handleCapture} />
        </section>

        <section className="content-grid">
          <div className="list-pane">
            <div className="pane-header">
              <div>
                <strong>{listCount(activeView, filteredProjects.length, filteredLeads.length, filteredThreads.length, filteredEntries.length)}</strong>
                <span>{listLabel(activeView)}</span>
              </div>
              {activeView === "projects" ? (
                <button className="mini-button" type="button" onClick={() => setSelectedProjectId(undefined)}>
                  <Plus size={15} />
                  <span>New</span>
                </button>
              ) : activeView === "brain" ? (
                <BrainCircuit size={17} />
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
                        setActiveProject(project.name === "Inbox" ? undefined : project.name);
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
              ) : activeView === "brain" ? (
                <>
                  {brainFunctions.map((item) => (
                    <div className="project-row" key={item.key}>
                      <div className="entry-row-top">
                        <span className="type-pill type-decision">Prompt</span>
                      </div>
                      <strong>{item.title}</strong>
                      <p>{item.description}</p>
                    </div>
                  ))}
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
            {activeView === "weekly" ? (
              <WeeklyPanel projects={projects} topics={topics} onDraft={refresh} />
            ) : activeView === "brain" ? (
              <BrainPanel />
            ) : activeView === "projects" ? (
              <ProjectPanel
                project={selectedProjectId ? selectedProject : undefined}
                disabled={saving}
                onCreate={handleCreateProject}
                onSave={handleSaveProject}
                onDelete={handleDeleteProject}
              />
            ) : activeView === "inbox" ? (
              selectedLead ? (
                <LeadPanel lead={selectedLead} disabled={saving} onSave={handleSaveLead} onProcess={handleProcessLead} />
              ) : (
                <div className="empty-detail">
                  <Inbox size={28} />
                  <span>Select a lead</span>
                </div>
              )
            ) : activeView === "ideas" || activeView === "gaps" ? (
              selectedThread ? (
                <ThreadPanel thread={selectedThread} disabled={saving} onSave={handleSaveThread} />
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
                <span>Select an entry</span>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

interface CaptureFormState {
  content: string;
  project: string;
  topics: string;
  type: EntryType | "";
  status: EntryStatus | "";
  source: string;
}

function CaptureForm({
  refElement,
  disabled,
  onSubmit
}: {
  refElement: React.RefObject<HTMLTextAreaElement | null>;
  disabled: boolean;
  onSubmit: (input: CaptureFormState) => Promise<void>;
}) {
  const [form, setForm] = useState<CaptureFormState>({
    content: "",
    project: "",
    topics: "",
    type: "",
    status: "",
    source: "manual"
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.content.trim()) return;
    await onSubmit(form);
    setForm((current) => ({ ...current, content: "", topics: "" }));
    refElement.current?.focus();
  }

  return (
    <form className="capture-form" onSubmit={submit}>
      <textarea
        ref={refElement}
        value={form.content}
        onChange={(event) => setForm({ ...form, content: event.target.value })}
        placeholder="Drop a project update, badcase, idea, or knowledge gap..."
      />
      <div className="capture-controls">
        <input value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })} placeholder="Project" />
        <input value={form.topics} onChange={(event) => setForm({ ...form, topics: event.target.value })} placeholder="Topics" />
        <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as EntryType | "" })}>
          <option value="">Auto type</option>
          {entryTypes.map((type) => (
            <option value={type} key={type}>
              {typeLabels[type]}
            </option>
          ))}
        </select>
        <button className="primary-button" disabled={disabled || !form.content.trim()} type="submit">
          {disabled ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
          <span>Capture</span>
        </button>
      </div>
    </form>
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
    </form>
  );
}

function LeadPanel({
  lead,
  disabled,
  onSave,
  onProcess
}: {
  lead: Lead;
  disabled: boolean;
  onSave: (lead: Lead) => Promise<void>;
  onProcess: (lead: Lead) => Promise<void>;
}) {
  const [draft, setDraft] = useState(lead);

  useEffect(() => {
    setDraft(lead);
  }, [lead]);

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
            <Lightbulb size={16} />
            <span>Process</span>
          </button>
          <button className="primary-button" disabled={disabled} type="submit">
            {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            <span>Save</span>
          </button>
        </div>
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
    </form>
  );
}

function BrainPanel() {
  const [config, setConfig] = useState<BrainConfigResponse | undefined>();
  const [provider, setProvider] = useState<BrainProvider>("openai");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [prompts, setPrompts] = useState<Record<BrainPromptKey, BrainPromptConfig> | undefined>();
  const [selectedKey, setSelectedKey] = useState<BrainPromptKey>("lead_triage");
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
        setProvider(Object.values(nextConfig.providers).find((item) => item.enabled)?.provider ?? "openai");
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
  const selectedPrompt = prompts?.[selectedKey];

  function patchProviderConfig(patch: Partial<BrainLlmProviderPublicConfig>) {
    if (!config || !providerConfig) return;
    setConfig({
      providers: {
        ...config.providers,
        [provider]: {
          ...providerConfig,
          ...patch
        }
      }
    });
  }

  async function saveConfig() {
    if (!providerConfig) return;
    setSaving(true);
    setMessage(undefined);
    try {
      const updated = await updateBrainConfig(provider, {
        base_url: providerConfig.base_url,
        api_key: apiKeyInput,
        model: providerConfig.model,
        temperature: providerConfig.temperature,
        max_tokens: providerConfig.max_tokens,
        enabled: providerConfig.enabled
      });
      setConfig(updated);
      setApiKeyInput("");
      setMessage("Brain config saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function savePrompt() {
    if (!selectedPrompt) return;
    setSaving(true);
    setMessage(undefined);
    try {
      const updated = await updateBrainPrompt(selectedPrompt.key, selectedPrompt.prompt);
      setPrompts(updated);
      setMessage("Prompt saved.");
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
      <div className="detail-head">
        <div>
          <span className="type-pill type-gap">Brain</span>
          <h2>Model & prompts</h2>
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

      {message ? <div className="info-banner">{message}</div> : null}

      <div className="field-grid">
        <label>
          <span>Provider</span>
          <select
            value={provider}
            onChange={(event) => {
              setProvider(event.target.value as BrainProvider);
              setApiKeyInput("");
            }}
          >
            <option value="openai">OpenAI</option>
            <option value="deepseek">DeepSeek</option>
            <option value="glm">GLM</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <label>
          <span>Enabled</span>
          <select value={providerConfig.enabled ? "true" : "false"} onChange={(event) => patchProviderConfig({ enabled: event.target.value === "true" })}>
            <option value="true">Enabled</option>
            <option value="false">Disabled</option>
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
            type="password"
            value={apiKeyInput}
            onChange={(event) => setApiKeyInput(event.target.value)}
            placeholder={providerConfig.api_key || "Paste API key"}
          />
        </label>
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

      <div className="prompt-editor">
        <div className="prompt-tabs">
          {brainFunctions.map((item) => (
            <button className={selectedKey === item.key ? "prompt-tab active" : "prompt-tab"} key={item.key} type="button" onClick={() => setSelectedKey(item.key)}>
              {prompts?.[item.key]?.label ?? item.title}
            </button>
          ))}
        </div>
        {selectedPrompt ? (
          <>
            <div className="prompt-head">
              <div>
                <strong>{selectedPrompt.label}</strong>
                <span>{brainFunctions.find((item) => item.key === selectedPrompt.key)?.description}</span>
              </div>
              <button className="primary-button" disabled={saving} type="button" onClick={() => void savePrompt()}>
                <Save size={16} />
                <span>Save Prompt</span>
              </button>
            </div>
            <textarea
              className="prompt-textarea"
              value={selectedPrompt.prompt}
              onChange={(event) =>
                setPrompts((current) =>
                  current
                    ? {
                        ...current,
                        [selectedPrompt.key]: {
                          ...selectedPrompt,
                          prompt: event.target.value
                        }
                      }
                    : current
                )
              }
            />
          </>
        ) : null}
      </div>
    </div>
  );
}

function ThreadPanel({
  thread,
  disabled,
  onSave
}: {
  thread: Thread;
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
    </form>
  );
}

function ProjectPanel({
  project,
  disabled,
  onCreate,
  onSave,
  onDelete
}: {
  project?: Project;
  disabled: boolean;
  onCreate: (input: ProjectInput) => Promise<void>;
  onSave: (id: string, input: ProjectInput) => Promise<void>;
  onDelete: (project: Project) => Promise<void>;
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

  const isInbox = project?.name === "Inbox";
  const isNew = !project;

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
          {project && !isInbox ? (
            <button className="danger-button" disabled={disabled} type="button" onClick={() => void onDelete(project)} title="Delete project">
              <Trash2 size={16} />
              <span>Delete</span>
            </button>
          ) : null}
          <button className="primary-button" disabled={disabled || !draft.name.trim() || isInbox} type="submit">
            {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            <span>{isNew ? "Create" : "Save"}</span>
          </button>
        </div>
      </div>

      {isInbox ? <div className="info-banner">Inbox is the system fallback for uncategorized memory and cannot be edited or deleted.</div> : null}

      <div className="field-grid">
        <label>
          <span>Name</span>
          <input value={draft.name} disabled={isInbox} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label>
          <span>Status</span>
          <select
            value={draft.status}
            disabled={isInbox}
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
            disabled={isInbox}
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
          disabled={isInbox}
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
    </form>
  );
}

function WeeklyPanel({
  projects,
  topics,
  onDraft
}: {
  projects: Project[];
  topics: TopicSummary[];
  onDraft: () => Promise<void>;
}) {
  const [weekStart, setWeekStart] = useState(currentWeekStart());
  const [projectText, setProjectText] = useState("");
  const [topicText, setTopicText] = useState("");
  const [draft, setDraft] = useState<WeeklyDraft | undefined>();
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      const nextDraft = await createWeeklyDraft({
        weekStart,
        projects: splitTopics(projectText),
        topics: splitTopics(topicText)
      });
      setDraft(nextDraft);
      await onDraft();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="weekly-panel" onSubmit={submit}>
      <div className="detail-head">
        <div>
          <span className="type-pill type-progress">Weekly</span>
          <h2>周报初版</h2>
        </div>
        <button className="primary-button" disabled={loading} type="submit">
          {loading ? <Loader2 size={16} className="spin" /> : <FileText size={16} />}
          <span>Generate</span>
        </button>
      </div>

      <div className="field-grid">
        <label>
          <span>Week start</span>
          <input type="date" value={weekStart} onChange={(event) => setWeekStart(event.target.value)} />
        </label>
        <label>
          <span>Projects</span>
          <input
            value={projectText}
            onChange={(event) => setProjectText(event.target.value)}
            placeholder={projects.slice(0, 3).map((project) => project.name).join(", ")}
          />
        </label>
        <label>
          <span>Topics</span>
          <input
            value={topicText}
            onChange={(event) => setTopicText(event.target.value)}
            placeholder={topics.slice(0, 3).map((topic) => topic.name).join(", ")}
          />
        </label>
      </div>

      <textarea
        className="weekly-output"
        value={draft?.draft_markdown ?? ""}
        onChange={(event) =>
          setDraft((current) =>
            current
              ? {
                  ...current,
                  draft_markdown: event.target.value
                }
              : current
          )
        }
        placeholder="Generated weekly draft"
      />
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

function listCount(view: ViewKey, projects: number, leads: number, threads: number, entries: number): number {
  if (view === "projects") return projects;
  if (view === "inbox") return leads;
  if (view === "ideas" || view === "gaps") return threads;
  if (view === "brain") return brainFunctions.length;
  return entries;
}

function listLabel(view: ViewKey): string {
  if (view === "projects") return "projects";
  if (view === "inbox") return "leads";
  if (view === "ideas" || view === "gaps") return "threads";
  if (view === "brain") return "functions";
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
