import { BookOpen, CheckCircle2, CircleAlert, Copy, Download, FileText, FileUp, KeyRound, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import {
  createProjectAccessToken,
  createProjectTopicKey,
  createWeeklyDraft,
  deleteProjectTopicKey,
  exportProjectWeeklyReports,
  exportWeeklyReport,
  highlightTopicReportSignals,
  importWeeklyReport,
  importWeeklyTemplate,
  loadProjectAccessTokens,
  loadProjectTopicKeys,
  loadWeeklyReports,
  loadWeeklyTemplates,
  reviewWeeklyReport,
  revokeProjectAccessToken,
  updateProjectTopicKey,
  updateWeeklyReport
} from "../../api";
import type { ProjectWorkspaceTab } from "../../app-types";
import { projectKinds, projectTopicKeyKinds, projectTopicKeyMatchTypes } from "../../../shared/types";
import { ArtifactTracePanel, threadPreviewText } from "../artifacts";
import type { Translator } from "../../i18n";
import type {
  Lead,
  MemoryEntry,
  Project,
  ProjectAccessToken,
  ProjectAccessTokenCreated,
  ProjectInput,
  PortalMemberReportTemplateInput,
  ProjectTopicKey,
  ProjectTopicKeyInput,
  Thread,
  WeeklyReport,
  WeeklyReportStatus,
  WeeklyTemplate
} from "../../types";
import {
  addInputDays,
  currentWeekStart,
  downloadWeeklyExport,
  formatShortDate,
  formatWeekRange,
  inferWeeklyFileFormat,
  projectStatusLabel,
  readFileAsBase64,
  startOfWeekInput,
  stripFileExtension,
  threadTypeLabel
} from "../../utils/display";
import { leadMatchesProject, metaMatchesProject, tagsMatchProject } from "../../utils/lead-utils";
import { parsePushRouteKey, upsertWeeklyReport } from "../../utils/suggestions";
import { TopicReportComposer } from "./topic-report-composer";

type TopicLens = "all" | "follow_up" | "cases" | "ideas" | "insights";

function threadMatchesTopicLens(thread: Thread, lens: TopicLens): boolean {
  if (lens === "all") return true;
  if (lens === "cases") return thread.type === "badcase" || thread.type === "goodcase";
  if (lens === "ideas") return thread.type === "idea";
  if (lens === "insights") return thread.type === "verification";
  return thread.type === "follow_up" || thread.type === "gap";
}

export function ProjectWorkspace({
  project,
  disabled,
  entries,
  leads,
  threads,
  onCreate,
  onSave,
  onDelete,
  onActionRunsRefresh,
  t
}: {
  project: Project;
  disabled: boolean;
  entries: MemoryEntry[];
  leads: Lead[];
  threads: Thread[];
  onCreate: (input: ProjectInput) => Promise<void>;
  onSave: (id: string, input: ProjectInput) => Promise<void>;
  onDelete: (project: Project) => Promise<void>;
  onActionRunsRefresh?: () => Promise<void>;
  t: Translator;
}) {
  const [activeTab, setActiveTab] = useState<ProjectWorkspaceTab>("overview");
  const [topicLens, setTopicLens] = useState<TopicLens>("all");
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
  const focusFeedThreads = useMemo(
    () =>
      projectThreads
        .filter((thread) => threadMatchesTopicLens(thread, topicLens))
        .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)),
    [projectThreads, topicLens]
  );
  const latestKnowledge = projectKnowledge.slice(0, 4);
  const latestReports = reports.slice(0, 4);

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

  const tabs: Array<{ key: ProjectWorkspaceTab; label: string }> = [
    { key: "overview", label: t("project.overview") },
    { key: "leads", label: "Leads" },
    { key: "knowledge", label: t("project.knowledge") },
    { key: "threads", label: "Artifacts" },
    { key: "reports", label: t("project.reports") },
    { key: "agent-runs", label: "Agent" },
    { key: "access", label: t("project.access") }
  ];

  return (
    <div className="project-workspace">
      <div className="project-workspace-head">
        <div className="project-workspace-title-row">
          <div>
            <span className={`project-status status-${project.status}`}>{projectStatusLabel(project.status, t)}</span>
            <h2>{project.name}</h2>
            <p>{project.description || t("common.noDescription")}</p>
          </div>
          <button className="danger-button" disabled={disabled} type="button" onClick={() => void onDelete(project)} title={t("common.deleteProject")}>
            <Trash2 size={16} />
            <span>{t("common.delete")}</span>
          </button>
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
                      <time>{formatShortDate(entry.updated_at)}</time>
                    </div>
                    <strong>{entry.summary}</strong>
                    <span>{entry.raw_content}</span>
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
                {!reportsLoading && latestReports.length === 0 ? <div className="compact-empty">No reports for this topic yet</div> : null}
              </div>
            </section>
          </div>
        ) : null}

        {activeTab === "leads" ? (
          <section className="workspace-section">
            <div className="section-head-row">
              <div>
                <span className="type-pill type-note">Leads</span>
                <h3>{projectLeads.length} topic leads</h3>
              </div>
            </div>
            <div className="workspace-card-list">
              {projectLeads.map((lead) => (
                <div className="workspace-card" key={lead.id}>
                  <div className="entry-row-top">
                    <time>{formatShortDate(lead.updated_at)}</time>
                  </div>
                  <strong>{lead.summary}</strong>
                  <span>{lead.raw_content}</span>
                </div>
              ))}
              {projectLeads.length === 0 ? <div className="compact-empty">No leads classified to this topic yet</div> : null}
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
                    <time>{formatShortDate(entry.updated_at)}</time>
                  </div>
                  <strong>{entry.summary}</strong>
                  <span>{entry.raw_content}</span>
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
                <span className="type-pill type-note">Focus Feed</span>
                <h3>{projectThreads.length} topic artifacts</h3>
              </div>
              <div className="lens-row">
                {(["all", "follow_up", "cases", "ideas", "insights"] as TopicLens[]).map((lens) => (
                  <button className={topicLens === lens ? "mini-button active" : "mini-button"} type="button" onClick={() => setTopicLens(lens)} key={lens}>
                    {lens}
                  </button>
                ))}
              </div>
            </div>
            <div className="topic-feed-list">
              {focusFeedThreads.map((thread) => (
                <div className="topic-feed-item" key={thread.id}>
                  <span className={`type-pill type-${thread.type === "gap" ? "follow_up" : thread.type}`}>{threadTypeLabel(thread.type)}</span>
                  <strong>{thread.title}</strong>
                  <time>{formatShortDate(thread.updated_at)}</time>
                  <span>{threadPreviewText(thread)}</span>
                </div>
              ))}
              {focusFeedThreads.length === 0 ? <div className="compact-empty">No artifacts in this lens.</div> : null}
            </div>
          </section>
        ) : null}

        {activeTab === "reports" ? (
          <ProjectReportsPanel
            project={project}
            threads={projectThreads}
            reports={reports}
            reportsLoading={reportsLoading}
            onActionRunsRefresh={onActionRunsRefresh}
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
  threads,
  reports,
  reportsLoading,
  onReportsChange,
  onActionRunsRefresh
}: {
  project: Project;
  threads: Thread[];
  reports: WeeklyReport[];
  reportsLoading: boolean;
  onReportsChange: Dispatch<SetStateAction<WeeklyReport[]>>;
  onActionRunsRefresh?: () => Promise<void>;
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
  const portalTemplateBinding = topicKeys
    .map((key) => key.portal_topic_meta?.report_template_binding)
    .find((binding) => Boolean(binding?.member_role_template_markdown));
  const portalMemberTemplate = portalTemplateBinding?.member_role_template_markdown
    ? {
        role_key: portalTemplateBinding.member_role_template_key ?? "member",
        label: portalTemplateBinding.member_role_template_label ?? "Portal Member",
        markdown: portalTemplateBinding.member_role_template_markdown,
        source:
          portalTemplateBinding.source === "legacy_pic_output_only"
            ? ("legacy_pic_output_only" as const)
            : ("topic_template_family" as const)
      }
    : undefined;
  const portalWeeklyTemplate = portalMemberTemplate ? portalMemberTemplateToWeeklyTemplate(portalMemberTemplate) : undefined;
  const selectedTemplate =
    portalWeeklyTemplate && selectedTemplateId === portalWeeklyTemplate.id
      ? portalWeeklyTemplate
      : templates.find((template) => template.id === selectedTemplateId);
  const selectedReportTemplate = templates.find((template) => template.id === selectedReport?.template_id);
  const orderedTemplates = useMemo(
    () => {
      const baseTemplates = portalWeeklyTemplate ? [portalWeeklyTemplate, ...templates] : templates;
      return selectedTemplate ? [selectedTemplate, ...baseTemplates.filter((template) => template.id !== selectedTemplate.id)] : baseTemplates;
    },
    [portalWeeklyTemplate, selectedTemplate, templates]
  );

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
      if (cancelled) return;
      setTopicKeys(items);
      const binding = items
        .map((key) => key.portal_topic_meta?.report_template_binding)
        .find((candidate) => Boolean(candidate?.member_role_template_markdown));
      if (binding?.member_role_template_markdown) {
        setSelectedTemplateId((current) => current || `portal-${binding.member_role_template_key ?? "member"}`);
      }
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

  async function generateComposerReport(input: Parameters<typeof createWeeklyDraft>[0]) {
    setBusy("generate");
    setMessage("");
    try {
      const report = await createWeeklyDraft({
        ...input,
        weekStart,
        knowledgeFrom,
        knowledgeTo,
        projects: input.projects?.length ? input.projects : [project.name],
        template_id: portalMemberTemplate ? undefined : input.template_id || selectedTemplateId || undefined,
        portalMemberTemplate: input.portalMemberTemplate ?? portalMemberTemplate
      });
      onReportsChange((current) => upsertWeeklyReport(current, report));
      setSelectedReportId(report.id);
      setMessage("Topic report generated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to generate topic report.");
    } finally {
      await onActionRunsRefresh?.().catch(() => undefined);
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
      setMessage("Topic report saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to save topic report.");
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
      setMessage(error instanceof Error ? error.message : "Failed to review topic report.");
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
      setMessage(error instanceof Error ? error.message : "Failed to export topic report.");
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
      setMessage("Topic report template imported.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to import topic template.");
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
      setMessage("Topic report imported.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to import topic report.");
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
      setMessage(`Exported topic Markdown bundle (${output.report_count ?? weekReports.length} reports).`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to export topic Markdown.");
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
      </div>

      {message ? <div className="info-banner">{message}</div> : null}

      <TopicReportComposer
        project={project}
        threads={threads}
        reports={reports}
        reportsLoading={reportsLoading}
        templates={orderedTemplates}
        disabled={Boolean(busy)}
        onReportsChange={onReportsChange}
        onHighlight={async (signalIds) => {
          try {
            const result = await highlightTopicReportSignals(project.name, { signal_ids: signalIds, previous_report_id: selectedReportId });
            return result.run;
          } finally {
            await onActionRunsRefresh?.().catch(() => undefined);
          }
        }}
        onGenerateDraft={generateComposerReport}
      />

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
              <span>Topic report template</span>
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
            {portalMemberTemplate ? (
              <div className="info-banner">
                Portal canonical template: {portalMemberTemplate.label}. Ask the PIC to change this structure in Merge Portal.
              </div>
            ) : null}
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
              {!reportsLoading && weekReports.length === 0 ? <div className="compact-empty">No topic report for this week yet</div> : null}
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
                  { label: "Topic", value: selectedReport.project_names.join(", ") || project.name },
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

export function ProjectPanel({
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
          <span className="type-pill type-decision">{isNew ? "New Topic" : "Topic"}</span>
          <h2>{isNew ? "Create topic" : draft.name || "Untitled topic"}</h2>
        </div>
        <div className="detail-actions">
          {project ? (
            <button className="danger-button" disabled={disabled} type="button" onClick={() => void onDelete(project)} title="Delete topic">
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

      {isReservedName ? <div className="info-banner">Inbox is a lead-processing feature, not a topic name.</div> : null}

      <div className="field-grid">
        <label>
          <span>Name</span>
          <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label>
          <span>Status</span>
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as ProjectInput["status"] })}>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <label>
          <span>Kind</span>
          <select value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value as ProjectInput["kind"] })}>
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
          placeholder="Describe the topic direction, keywords, goals, related teams, and examples. SPA will use this later as classification context."
        />
      </label>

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
          <h3>Topic keys</h3>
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
          <input value={draft.merge_target_key ?? ""} onChange={(event) => setDraft({ ...draft, merge_target_key: event.target.value })} placeholder="growth" />
        </label>
        <label className="project-key-route">
          <span>Push route key</span>
          <input value={draft.push_route_key ?? ""} onChange={(event) => setDraft({ ...draft, push_route_key: event.target.value })} placeholder="growth.checkout/mina" />
          <small>{draftRoute ? `Routes to ${draftRoute.topicGroupKey} as ${draftRoute.memberKey}` : "Routing identity from Portal, not an auth token"}</small>
        </label>
        <label className="checkbox-field project-key-checkbox">
          <input type="checkbox" checked={Boolean(draft.merge_trigger)} onChange={(event) => setDraft({ ...draft, merge_trigger: event.target.checked })} />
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
                  <input type="checkbox" checked={item.merge_trigger} onChange={(event) => void toggleKey(item, { merge_trigger: event.target.checked })} />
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

function portalMemberTemplateToWeeklyTemplate(template: PortalMemberReportTemplateInput): WeeklyTemplate {
  const now = new Date().toISOString();
  const headings = template.markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^#{1,6}\s+/.test(line))
    .map((line) => line.replace(/^#{1,6}\s+/, "").trim())
    .filter(Boolean);
  const title = template.label || headings[0] || "Portal Member";
  const sectionTitles = headings.slice(headings[0] === title ? 1 : 0);
  const sections = (sectionTitles.length ? sectionTitles : ["Progress", "Evidence", "Risks"]).map((sectionTitle, index) => ({
    id: `${template.role_key}-${index + 1}`,
    title: sectionTitle,
    kind: "custom",
    prompt: "",
    required: true
  }));

  return {
    id: `portal-${template.role_key}`,
    created_at: now,
    updated_at: now,
    name: template.label,
    description: `Portal canonical member role template: ${template.role_key}`,
    source_type: "markdown",
    raw_content: template.markdown,
    spa_format: {
      format_version: 1,
      title,
      sections
    },
    parse_status: "parsed",
    parse_notes: "",
    status: "active"
  };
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
