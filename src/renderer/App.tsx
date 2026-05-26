import {
  Archive,
  ArrowLeft,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  Database,
  Folder,
  FolderOpen,
  Globe2,
  Inbox,
  Loader2,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  Tags,
  X
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import spaDoctorIcon from "../assets/spa-doctor-icon.png";
import { defaultPetSettings } from "../shared/pet";
import { defaultMergePortalOrigin } from "../shared/merge-portal";
import {
  archiveTypedObject,
  compileDocumentProposal,
  confirmDocumentProposalAsLead,
  createLead,
  createProject,
  createThread,
  createThreadConversionDraft,
  compileThread,
  createWhiteboard,
  deleteProject,
  deleteWhiteboard,
  exportWhiteboard,
  getApiBase,
  importDocxDocument,
  ignoreDocumentProposal,
  loadEntries,
  loadArchiveRecords,
  loadBrainRuns,
  loadLeads,
  loadProductSettings,
  loadProjects,
  loadThreads,
  loadWhiteboards,
  processLead,
  recordCompileFeedback,
  scanSuggestions,
  updateEntry,
  updateDocumentProposal,
  updateLead,
  updateProductSettings,
  updateProject,
  updateThread,
  updateWhiteboard
} from "./api";
import type {
  ArchiveObjectType,
  ArchiveRecord,
  ActionRun,
  EntryStatus,
  EntryType,
  Lead,
  MemoryEntry,
  Project,
  ProjectInput,
  ProductSettings,
  ProactiveSuggestion,
  Thread,
  ThreadType,
  Whiteboard
} from "./types";
import {
  type ArtifactCreateDraft,
  ArtifactCreateModal,
  ArtifactCreateSurface,
  ArtifactTracePanel,
  ThreadPanel,
  createCorrectionArtifactDraft,
  createEmptyArtifactDraft,
  threadPreviewText
} from "./features/artifacts";
import {
  type LeadCaptureFormState,
  LeadCreatePage,
  LeadPanel
} from "./features/inbox";
import { ProjectPanel, ProjectWorkspace } from "./features/topics";
import { AgentWorkspace } from "./features/agent";
import { MetricsWorkspace } from "./features/metrics";
import { PetCompanionApp } from "./features/pet/pet-companion";
import { type WhiteboardCreateInput, WhiteboardWorkspace } from "./features/whiteboard";
import {
  entryStatuses,
  entryTypes
} from "../shared/types";
import {
  createTranslator,
  languageOptions,
  type LanguageCode,
  type TranslationKey,
  type Translator,
  usePreferredLanguage
} from "./i18n";
import { shouldShowLeadInActiveInbox } from "./inbox-filters";
import { findActiveActionRun } from "./features/agent/use-action-run-state";

import type {
  ViewKey,
  AgentWorkspaceTab,
  KnowledgeDetailView,
  SuggestionKind,
  SuggestionTarget,
  SuggestionScanCache
} from "./app-types";
import {
  typeLabelKeys,
  statusLabelKeys,
  leadStatusLabelKeys,
  threadStatusLabelKeys,
  projectStatusLabelKeys,
  weeklyStatusLabelKeys,
  navSections,
  viewCopy,
  agentMainTabs,
  agentSettingsTabs,
  agentSurfaceCopy,
  isAgentSettingsTab,
  searchPlaceholderKeys,
  suggestionScanCacheKey,
  navIconForView,
  type NavItem
} from "./app-constants";
import {
  entryTypeLabel,
  entryStatusLabel,
  leadStatusLabel,
  threadStatusLabel,
  projectStatusLabel,
  weeklyStatusLabel,
  threadTypeLabel,
  languageLabelKey,
  listLabel,
  listFirstGridClass,
  isKnowledgeDetailView,
  knowledgeDetailTitle,
  viewToThreadType,
  threadTypeToView,
  createLocalId,
  truncateText,
  splitTopics,
  displayTagValue,
  formatDisplayTags,
  formatShortDate,
  formatFullDate,
  parseInputDate,
  toInputDate,
  formatInputDateShort,
  buildWeekDays,
  clampNumber,
  base64ToArrayBuffer,
  readFileAsBase64
} from "./utils/display";
import {
  isEvidenceEntry,
  leadRowPreview,
  leadSenderLabel,
  leadSourceKind,
  readLeadMetaString
} from "./utils/lead-utils";
import {
  upsertWhiteboard,
  downloadTextExport
} from "./utils/whiteboard-utils";
import {
  buildProactiveSuggestions,
  buildSuggestionScanSignature,
  localDateKey,
  readSuggestionScanCache,
  writeSuggestionScanCache
} from "./utils/suggestions";

const sidebarCollapsedStorageKey = "spa.sidebar.collapsed.v1";

function readSidebarCollapsedPreference() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(sidebarCollapsedStorageKey) === "1";
  } catch {
    return false;
  }
}

export default function App() {
  const [shellSurface, setShellSurface] = useState<"main" | "pet-companion">("main");

  useEffect(() => {
    let mounted = true;
    void window.poa?.getShellSurface?.().then((surface) => {
      if (mounted && surface === "pet-companion") setShellSurface(surface);
    });
    return () => {
      mounted = false;
    };
  }, []);

  if (shellSurface === "pet-companion") {
    return <PetCompanionApp />;
  }

  return <MainApp />;
}

function MainApp() {
  const isDesktopShell = typeof window !== "undefined" && Boolean(window.poa);
  const isWailsShell = typeof window !== "undefined" && window.location.protocol === "wails:";
  const [language, setLanguage] = usePreferredLanguage();
  const t = useMemo(() => createTranslator(language), [language]);
  const [entries, setEntries] = useState<MemoryEntry[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [whiteboards, setWhiteboards] = useState<Whiteboard[]>([]);
  const [archiveRecords, setArchiveRecords] = useState<ArchiveRecord[]>([]);
  const [actionRuns, setActionRuns] = useState<ActionRun[]>([]);
  const [productSettings, setProductSettings] = useState<ProductSettings>({
    auto_compile_new_leads: false,
    archive_vault_path: "",
    merge_portal_origin: defaultMergePortalOrigin,
    ...defaultPetSettings
  });
  const [activeView, setActiveView] = useState<ViewKey>("inbox");
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>();
  const [selectedLeadId, setSelectedLeadId] = useState<string | undefined>();
  const [selectedThreadId, setSelectedThreadId] = useState<string | undefined>();
  const [selectedWhiteboardId, setSelectedWhiteboardId] = useState<string | undefined>();
  const [selectedArchiveRecordId, setSelectedArchiveRecordId] = useState<string | undefined>();
  const [query, setQuery] = useState("");
  const [archiveVaultDraft, setArchiveVaultDraft] = useState("");
  const [activeProject, setActiveProject] = useState<string | undefined>();
  const [projectCreateOpen, setProjectCreateOpen] = useState(false);
  const [activeAgentTab, setActiveAgentTab] = useState<AgentWorkspaceTab>("chat");
  const [mergePortalRouteHandoff, setMergePortalRouteHandoff] = useState<{ id: string; routeKey: string; source: "inbox-paste" } | undefined>();
  const [settingsNavOpen, setSettingsNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => readSidebarCollapsedPreference());
  const [inboxCreateOpen, setInboxCreateOpen] = useState(false);
  const [inboxDetailOpen, setInboxDetailOpen] = useState(false);
  const [knowledgeDetailOpen, setKnowledgeDetailOpen] = useState(false);
  const [artifactCreateDraft, setArtifactCreateDraft] = useState<ArtifactCreateDraft | undefined>();
  const [artifactModalDraft, setArtifactModalDraft] = useState<ArtifactCreateDraft | undefined>();
  const [apiBase, setApiBase] = useState("");
  const [loading, setLoading] = useState(true);
  const [suggestionScanLoading, setSuggestionScanLoading] = useState(false);
  const [scannedSuggestions, setScannedSuggestions] = useState<ProactiveSuggestion[] | undefined>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const captureRef = useRef<HTMLTextAreaElement>(null);

  async function refresh() {
    setLoading(true);
    setError(undefined);
    try {
      const [nextEntries, nextLeads, nextThreads, nextProjects, nextWhiteboards, nextArchiveRecords, nextProductSettings, nextBrainRuns] = await Promise.all([
        loadEntries(),
        loadLeads(),
        loadThreads(),
        loadProjects(),
        loadWhiteboards(),
        loadArchiveRecords(),
        loadProductSettings(),
        loadBrainRuns({ limit: 100 })
      ]);
      setEntries(nextEntries);
      setLeads(nextLeads);
      setThreads(nextThreads);
      setProjects(nextProjects);
      setWhiteboards(nextWhiteboards);
      setArchiveRecords(nextArchiveRecords);
      setActionRuns(nextBrainRuns.runs);
      setProductSettings(nextProductSettings);
      setArchiveVaultDraft(nextProductSettings.archive_vault_path);
      setSelectedId((current) => current ?? nextEntries[0]?.id);
      setSelectedLeadId((current) => current ?? nextLeads[0]?.id);
      setSelectedThreadId((current) => current ?? nextThreads[0]?.id);
      setSelectedArchiveRecordId((current) => current ?? nextArchiveRecords[0]?.id);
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

  async function refreshActionRuns() {
    const nextBrainRuns = await loadBrainRuns({ limit: 100 });
    setActionRuns(nextBrainRuns.runs);
  }

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(sidebarCollapsedStorageKey, sidebarCollapsed ? "1" : "0");
    } catch {
      // Sidebar chrome preference should not block app rendering.
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const refreshOnFocus = () => {
      if (!document.hidden) {
        void refresh();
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
      setArtifactCreateDraft(undefined);
      setActiveProject(undefined);
      setProjectCreateOpen(false);
      window.setTimeout(() => captureRef.current?.focus(), 80);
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
    if (!viewToThreadType(activeView)) {
      setArtifactCreateDraft(undefined);
    }
    if (activeView !== "projects") {
      setProjectCreateOpen(false);
    }
  }, [activeView]);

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
  const activeThreadType = viewToThreadType(activeView);
  const agentCopy = agentSurfaceCopy[activeAgentTab];
  const isArtifactCreateOpen = Boolean(artifactCreateDraft);
  const isKnowledgeDetailOpen = isKnowledgeDetailView(activeView) && knowledgeDetailOpen;
  const isInboxReturnMode = activeView === "inbox" && (inboxCreateOpen || inboxDetailOpen);
  const showBackToList =
    isInboxReturnMode ||
    isKnowledgeDetailOpen ||
    isArtifactCreateOpen ||
    (activeView === "projects" && (projectCreateOpen || Boolean(activeProject)));
  const showSearch =
    Boolean(searchPlaceholder) &&
    !(activeView === "projects" && (activeProject || projectCreateOpen)) &&
    !isInboxReturnMode &&
    !isKnowledgeDetailOpen &&
    !isArtifactCreateOpen;
  const workspaceTitle =
    activeProject ??
    (activeView === "agent"
      ? t(agentCopy.titleKey)
      : activeView === "inbox" && inboxCreateOpen
        ? t("common.newLeadNote")
        : activeView === "inbox" && inboxDetailOpen
          ? t("view.inboxDetail.title")
          : activeView === "projects" && projectCreateOpen
            ? t("common.createProject")
          : artifactCreateDraft
            ? `${t("common.new")} ${threadTypeLabel(artifactCreateDraft.input.type, t)}`
          : isKnowledgeDetailOpen
            ? knowledgeDetailTitle(activeView, t)
          : t(pageCopy.titleKey));
  const filteredEntries = useMemo(() => {
    const queryText = activeView === "evidence" || activeView === "archive" ? query.trim().toLocaleLowerCase() : "";

    return entries.filter((entry) => {
      if (activeProject && entry.project !== activeProject) return false;
      if (activeView === "evidence" && !isEvidenceEntry(entry)) return false;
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
      if (activeView === "inbox" && !shouldShowLeadInActiveInbox(lead)) return false;
      if (!queryText) return true;
      return [lead.raw_content, lead.summary, lead.source, lead.status, ...lead.knowledge_tags, ...lead.classification_tags]
        .join(" ")
        .toLocaleLowerCase()
        .includes(queryText);
    });
  }, [activeView, leads, query]);

  const filteredThreads = useMemo(() => {
    const queryText = viewToThreadType(activeView) ? query.trim().toLocaleLowerCase() : "";
    const viewType = viewToThreadType(activeView);
    return threads
      .filter((thread) => {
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
      })
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, [activeView, query, threads]);

  const filteredArchiveRecords = useMemo(() => {
    const queryText = activeView === "archive" ? query.trim().toLocaleLowerCase() : "";
    return archiveRecords.filter((record) => {
      if (!queryText) return true;
      return [record.title, record.summary, record.object_type, record.object_id, record.relative_path, record.reason ?? ""]
        .join(" ")
        .toLocaleLowerCase()
        .includes(queryText);
    });
  }, [activeView, archiveRecords, query]);

  const selectedEntry = filteredEntries.find((entry) => entry.id === selectedId) ?? filteredEntries[0];
  const selectedProject = realProjects.find((project) => project.id === selectedProjectId);
  const selectedLead = filteredLeads.find((lead) => lead.id === selectedLeadId) ?? filteredLeads[0];
  const selectedLeadActionRun = selectedLead ? findActiveActionRun(actionRuns, "lead.compile", `lead:${selectedLead.id}`) : undefined;
  const selectedThread = filteredThreads.find((thread) => thread.id === selectedThreadId) ?? filteredThreads[0];
  const selectedWhiteboard = whiteboards.find((board) => board.id === selectedWhiteboardId) ?? whiteboards[0];
  const selectedArchiveRecord = filteredArchiveRecords.find((record) => record.id === selectedArchiveRecordId) ?? filteredArchiveRecords[0];
  const listGridClassName =
    activeView === "projects" && activeProject && selectedProject ? "content-grid project-workspace-grid" : listFirstGridClass(activeView);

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

  async function handleImportDocxLead(file: File | undefined) {
    if (!file) return;
    setSaving(true);
    setError(undefined);
    try {
      const result = await importDocxDocument({
        filename: file.name,
        content_base64: await readFileAsBase64(file)
      });
      setSelectedLeadId(result.lead.id);
      setActiveView("inbox");
      setInboxCreateOpen(false);
      setInboxDetailOpen(true);
      setKnowledgeDetailOpen(false);
      await refresh();
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Import DOCX failed.");
    } finally {
      setSaving(false);
    }
  }

  function handleInboxMergePortalRoutePaste(routeKey: string) {
    setMergePortalRouteHandoff({ id: createLocalId(), routeKey, source: "inbox-paste" });
    setActiveView("agent");
    setActiveAgentTab("integrations");
    setSettingsNavOpen(true);
    setInboxCreateOpen(false);
    setInboxDetailOpen(false);
    setKnowledgeDetailOpen(false);
    setActiveProject(undefined);
    setProjectCreateOpen(false);
    setQuery("");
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
        setActiveView(threadTypeToView(result.threads[0].type));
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

  async function handleConfirmDocumentProposalAsLead(parentLeadId: string, proposalId: string) {
    setSaving(true);
    setError(undefined);
    try {
      await confirmDocumentProposalAsLead(parentLeadId, proposalId);
      setSelectedLeadId(parentLeadId);
      setInboxDetailOpen(true);
      await refresh();
      setSelectedLeadId(parentLeadId);
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : "Confirm document proposal failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateDocumentProposal(
    parentLeadId: string,
    proposalId: string,
    patch: { title?: string; summary?: string; suggested_target_type?: string; suggested_topic_id?: string; reason?: string }
  ) {
    setSaving(true);
    setError(undefined);
    try {
      await updateDocumentProposal(parentLeadId, proposalId, patch);
      setSelectedLeadId(parentLeadId);
      setInboxDetailOpen(true);
      await refresh();
      setSelectedLeadId(parentLeadId);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Update document proposal failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleIgnoreDocumentProposal(parentLeadId: string, proposalId: string) {
    setSaving(true);
    setError(undefined);
    try {
      await ignoreDocumentProposal(parentLeadId, proposalId);
      setSelectedLeadId(parentLeadId);
      setInboxDetailOpen(true);
      await refresh();
      setSelectedLeadId(parentLeadId);
    } catch (ignoreError) {
      setError(ignoreError instanceof Error ? ignoreError.message : "Ignore document proposal failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCompileDocumentProposal(parentLeadId: string, proposalId: string) {
    setSaving(true);
    setError(undefined);
    try {
      const result = await compileDocumentProposal(parentLeadId, proposalId);
      setSelectedLeadId(parentLeadId);
      setSelectedThreadId(result.threads[0]?.id);
      setInboxDetailOpen(true);
      await refresh();
      setSelectedLeadId(parentLeadId);
    } catch (compileError) {
      setError(compileError instanceof Error ? compileError.message : "Compile document proposal failed.");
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

  async function handleCreateArtifactThread(type: ThreadType) {
    setArtifactCreateDraft(createEmptyArtifactDraft(type, "page"));
    setKnowledgeDetailOpen(false);
    setInboxCreateOpen(false);
    setInboxDetailOpen(false);
  }

  async function handleSubmitArtifactDraft(draft: ArtifactCreateDraft) {
    setSaving(true);
    setError(undefined);
    try {
      const thread = await createThread(draft.input);
      setSelectedThreadId(thread.id);
      setActiveView(threadTypeToView(thread.type));
      setKnowledgeDetailOpen(true);
      setInboxCreateOpen(false);
      setInboxDetailOpen(false);
      if (draft.mode === "modal") setArtifactModalDraft(undefined);
      if (draft.mode === "page") setArtifactCreateDraft(undefined);
      await refresh();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Create artifact failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleOpenCorrectionCreate(thread: Thread, targetType: ThreadType, instruction: string) {
    setSaving(true);
    setError(undefined);
    try {
      const sourceLead = thread.lead_id ? leads.find((lead) => lead.id === thread.lead_id) : undefined;
      const suggestedInput = await createThreadConversionDraft(thread.id, { target_type: targetType, instruction });
      setArtifactModalDraft(createCorrectionArtifactDraft({ sourceThread: thread, sourceLead, targetType, instruction, suggestedInput }));
    } catch (conversionError) {
      const sourceLead = thread.lead_id ? leads.find((lead) => lead.id === thread.lead_id) : undefined;
      setArtifactModalDraft(createCorrectionArtifactDraft({ sourceThread: thread, sourceLead, targetType, instruction }));
      setError(conversionError instanceof Error ? conversionError.message : "AI correction draft failed; local fallback was loaded.");
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveObject(objectType: ArchiveObjectType, objectId: string) {
    setSaving(true);
    setError(undefined);
    try {
      const result = await archiveTypedObject(objectType, objectId);
      setSelectedArchiveRecordId(result.record.id);
      await refresh();
      setActiveView("archive");
      setInboxDetailOpen(false);
      setKnowledgeDetailOpen(false);
    } catch (archiveError) {
      setError(archiveError instanceof Error ? archiveError.message : "Archive failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveArchiveVaultPath() {
    setSaving(true);
    setError(undefined);
    try {
      const updated = await updateProductSettings({ archive_vault_path: archiveVaultDraft });
      setProductSettings(updated);
      setArchiveVaultDraft(updated.archive_vault_path);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Archive settings save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleBrowseArchiveVaultPath() {
    setError(undefined);
    try {
      const selected = await window.poa?.chooseDirectory?.();
      if (selected) setArchiveVaultDraft(selected);
      if (!selected && !window.poa?.chooseDirectory) {
        setError("Directory picker is available in the desktop shell. Paste a local path here when using the web dev server.");
      }
    } catch (browseError) {
      setError(browseError instanceof Error ? browseError.message : "Directory selection failed.");
    }
  }

  async function handleCompileThread(thread: Thread): Promise<Thread> {
    setSaving(true);
    setError(undefined);
    try {
      const updated = await compileThread(thread.id);
      setThreads((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      await refresh();
      return updated;
    } catch (compileError) {
      setError(compileError instanceof Error ? compileError.message : "AI compile failed.");
      throw compileError;
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordCompileFeedback(input: Parameters<typeof recordCompileFeedback>[0]): Promise<void> {
    setSaving(true);
    setError(undefined);
    try {
      const updated = await recordCompileFeedback(input);
      if (input.object_type === "thread") {
        setThreads((current) => current.map((item) => (item.id === updated.id ? (updated as Thread) : item)));
      } else {
        setLeads((current) => current.map((item) => (item.id === updated.id ? (updated as Lead) : item)));
      }
      await refresh();
    } catch (feedbackError) {
      setError(feedbackError instanceof Error ? feedbackError.message : "Compile feedback failed.");
      throw feedbackError;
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
      setProjectCreateOpen(false);
      await refresh();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Create topic failed.");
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
      setProjectCreateOpen(false);
      await refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Save topic failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProject(project: Project) {
    const confirmed = window.confirm(`Delete topic "${project.name}"? Existing entries will keep their memory and lose this topic context.`);
    if (!confirmed) return;

    setSaving(true);
    setError(undefined);
    try {
      await deleteProject(project.id);
      setSelectedProjectId(undefined);
      setActiveProject(undefined);
      setProjectCreateOpen(false);
      await refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Delete topic failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateWhiteboard(input: WhiteboardCreateInput = {}) {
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
    setProjectCreateOpen(false);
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
      setActiveView(threadTypeToView(target.threadType));
      setKnowledgeDetailOpen(true);
      setActiveProject(undefined);
      setQuery("");
      return;
    }
    if (target.kind === "project") {
      setSelectedProjectId(target.id);
      setActiveProject(target.name);
      setProjectCreateOpen(false);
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
    if (artifactCreateDraft) {
      setArtifactCreateDraft(undefined);
      return;
    }
    if (activeView === "projects") {
      setProjectCreateOpen(false);
      setActiveProject(undefined);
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
          setProjectCreateOpen(false);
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

  const shellClassName = [
    "app-shell",
    isDesktopShell && !isWailsShell ? "desktop-shell" : "",
    isWailsShell ? "native-titlebar-shell" : "",
    sidebarCollapsed ? "sidebar-collapsed" : ""
  ]
    .filter(Boolean)
    .join(" ");
  const sidebarToggleTitle = sidebarCollapsed ? t("common.expandSidebar") : t("common.collapseSidebar");
  const ActiveViewIcon = navIconForView(activeView);
  const archiveVaultNeedsSetup = activeView === "archive" && !productSettings.archive_vault_path;
  const visibleError = error ?? (archiveVaultNeedsSetup ? "Archive vault path is not configured." : undefined);

  return (
    <div className={shellClassName}>
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-mark" src={spaDoctorIcon} alt="" />
          <div>
            <strong>SPA</strong>
            <span>{loading ? t("brand.syncing") : t("brand.tagline")}</span>
          </div>
          <button
            className={sidebarCollapsed ? "sidebar-toggle collapsed" : "sidebar-toggle expanded"}
            type="button"
            title={sidebarToggleTitle}
            aria-label={sidebarToggleTitle}
            aria-pressed={sidebarCollapsed}
            onClick={() => setSidebarCollapsed((current) => !current)}
          >
            {sidebarCollapsed ? <ChevronsRight size={22} strokeWidth={2.7} /> : <ChevronsLeft size={22} strokeWidth={2.7} />}
          </button>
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
                          setProjectCreateOpen(false);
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
                      if (view.key !== "projects") {
                        setActiveProject(undefined);
                        setProjectCreateOpen(false);
                      }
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
                    setProjectCreateOpen(false);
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
                            setProjectCreateOpen(false);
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
            <button className="icon-button" type="button" title={t("common.refresh")} onClick={() => void handleTopbarRefresh()}>
              {loading || suggestionScanLoading ? <Loader2 size={17} className="spin" /> : <RefreshCw size={17} />}
            </button>
            <label className="language-selector" aria-label={t("language.selectorLabel")} title={`${t("language.label")}: ${t(languageLabelKey(language))}`}>
              <Globe2 size={17} aria-hidden="true" />
              <select value={language} onChange={(event) => setLanguage(event.target.value as LanguageCode)}>
                {languageOptions.map((option) => (
                  <option value={option.code} key={option.code}>
                    {t(languageLabelKey(option.code))}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>

        {visibleError ? (
          <div className={`error-banner${archiveVaultNeedsSetup ? " error-banner-with-action" : ""}`}>
            <span>{visibleError}</span>
            {archiveVaultNeedsSetup ? (
              <button className="mini-button archive-browse-button" disabled={saving} type="button" onClick={() => void handleBrowseArchiveVaultPath()}>
                <FolderOpen size={16} />
                <span>Choose vault folder</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {activeView === "inbox" && inboxCreateOpen ? (
          <LeadCreatePage
            refElement={captureRef}
            disabled={saving}
            t={t}
            onMergePortalRoutePaste={handleInboxMergePortalRoutePaste}
            onDocxImport={handleImportDocxLead}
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
                onArchive={(lead) => handleArchiveObject("lead", lead.id)}
                onProcess={handleProcessLead}
                onConfirmDocumentProposalAsLead={handleConfirmDocumentProposalAsLead}
                onUpdateDocumentProposal={handleUpdateDocumentProposal}
                onIgnoreDocumentProposal={handleIgnoreDocumentProposal}
                onCompileDocumentProposal={handleCompileDocumentProposal}
                actionRun={selectedLeadActionRun}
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
        ) : artifactCreateDraft ? (
          <ArtifactCreateSurface
            draft={artifactCreateDraft}
            projects={realProjects}
            disabled={saving}
            onCancel={() => setArtifactCreateDraft(undefined)}
            onSubmit={handleSubmitArtifactDraft}
            t={t}
          />
        ) : activeView === "evidence" && isKnowledgeDetailOpen ? (
          <section className="detail-pane detail-page note-detail-page">
            {selectedEntry ? (
              <EntryDetail
                entry={selectedEntry}
                disabled={saving}
                onSave={handleSaveEntry}
                onArchive={(entry) => handleArchiveObject("entry", entry.id)}
                t={t}
              />
            ) : (
              <div className="empty-detail">
                <Pencil size={28} />
                <span>{t("common.selectNote")}</span>
              </div>
            )}
          </section>
        ) : viewToThreadType(activeView) && isKnowledgeDetailOpen ? (
          <section className={`detail-pane detail-page thread-detail-page ${viewToThreadType(activeView)}-detail-page`}>
            {selectedThread ? (
              <ThreadPanel
                thread={selectedThread}
                sourceLead={selectedThread.lead_id ? leads.find((lead) => lead.id === selectedThread.lead_id) : undefined}
                projects={realProjects}
                apiBase={apiBase}
                disabled={saving}
                onSave={handleSaveThread}
                onArchive={(thread) => handleArchiveObject("thread", thread.id)}
                onCompile={handleCompileThread}
                onRecordCompileFeedback={handleRecordCompileFeedback}
                onOpenCorrectionCreate={handleOpenCorrectionCreate}
              />
            ) : (
              <div className="empty-detail">
                <ActiveViewIcon size={28} />
                <span>{t("common.selectThread")}</span>
              </div>
            )}
          </section>
        ) : activeView === "agent" ? (
          <AgentWorkspace
            activeTab={activeAgentTab}
            entries={entries}
            leads={leads}
            mergePortalRouteHandoff={mergePortalRouteHandoff}
            projects={realProjects}
            suggestions={proactiveSuggestions}
            threads={threads}
            onOpenTarget={openSuggestionTarget}
            onRefresh={refresh}
            onSelectTab={setActiveAgentTab}
            t={t}
          />
        ) : activeView === "whiteboard" ? (
          <WhiteboardWorkspace
            whiteboards={whiteboards}
            selectedBoard={selectedWhiteboard}
            externalContext={{
              sourceCount: entries.length + leads.length + threads.length,
              topicNames: realProjects.map((project) => project.name)
            }}
            disabled={saving}
            onCreate={handleCreateWhiteboard}
            onSelect={setSelectedWhiteboardId}
            onSave={handleSaveWhiteboard}
            onDelete={handleDeleteWhiteboard}
            onExport={handleExportWhiteboard}
            t={t}
          />
        ) : activeView === "metrics" ? (
          <MetricsWorkspace t={t} />
        ) : activeView === "projects" && projectCreateOpen ? (
          <section className="detail-pane detail-page project-detail-page">
            <ProjectPanel
              disabled={saving}
              onCreate={handleCreateProject}
              onSave={handleSaveProject}
              onDelete={handleDeleteProject}
              showAccess={false}
            />
          </section>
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
              onActionRunsRefresh={refreshActionRuns}
              t={t}
            />
          </section>
        ) : (
          <section className={listGridClassName}>
            <div className={activeView === "inbox" ? "list-pane inbox-mail-pane" : isKnowledgeDetailView(activeView) ? "list-pane list-first-pane" : "list-pane"}>
              <div className="pane-header">
                <div>
                  <span>{listLabel(activeView, t)}</span>
                </div>
                {activeView === "archive" ? (
                  <Archive size={17} />
                ) : activeView === "projects" ? (
                  <button
                    className="mini-button"
                    type="button"
                    onClick={() => {
                      setSelectedProjectId(undefined);
                      setActiveProject(undefined);
                      setProjectCreateOpen(true);
                    }}
                  >
                    <Plus size={15} />
                    <span>{t("common.createProject")}</span>
                  </button>
                ) : activeThreadType ? (
                  <button className="mini-button" disabled={saving} type="button" onClick={() => void handleCreateArtifactThread(activeThreadType)}>
                    <Plus size={15} />
                    <span>{`${t("common.new")} ${threadTypeLabel(activeThreadType, t)}`}</span>
                  </button>
                ) : (
                  <Tags size={17} />
                )}
              </div>
              <div className={activeView === "inbox" ? "gmail-lead-list" : activeView === "projects" ? "project-list" : "entry-list"}>
                {activeView === "archive" ? (
                  <>
                    {filteredArchiveRecords.map((record) => (
                      <button
                        className={selectedArchiveRecord?.id === record.id ? "entry-row active" : "entry-row"}
                        key={record.id}
                        type="button"
                        onClick={() => setSelectedArchiveRecordId(record.id)}
                      >
                        <div className="entry-row-top">
                          <span className={`type-pill type-${record.object_type}`}>{record.object_type}</span>
                          <time>{formatShortDate(record.created_at)}</time>
                        </div>
                        <strong>{record.title}</strong>
                        <p className="row-description">{record.relative_path}</p>
                      </button>
                    ))}
                    {filteredArchiveRecords.length === 0 ? (
                      <div className="empty-state">
                        <Archive size={28} />
                        <span>No archived exports yet</span>
                      </div>
                    ) : null}
                  </>
                ) : activeView === "projects" ? (
                  <>
                    {filteredProjects.map((project) => (
                      <button
                        className={activeProject === project.name ? "project-row active" : "project-row"}
                        key={project.id}
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(project.id);
                          setActiveProject(project.name);
                          setProjectCreateOpen(false);
                        }}
                      >
                        <div className="entry-row-top">
                          <span className={`project-status status-${project.status}`}>{projectStatusLabel(project.status, t)}</span>
                        </div>
                        <strong>{project.name}</strong>
                        <p>{project.description || t("common.noDescription")}</p>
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
                ) : viewToThreadType(activeView) ? (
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
                          <span className={`type-pill type-${thread.type}`}>{threadTypeLabel(thread.type, t)}</span>
                          <time>{formatShortDate(thread.updated_at)}</time>
                        </div>
                        <strong>{thread.title}</strong>
                        <p className="row-description">{threadPreviewText(thread)}</p>
                      </button>
                    ))}
                    {filteredThreads.length === 0 ? (
                      <div className="empty-state">
                        <ActiveViewIcon size={28} />
                        <span>{t(viewCopy[activeView].titleKey)}: 0</span>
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

            {activeView === "archive" ? (
              <div className="detail-pane">
                <ArchiveDetail
                  record={selectedArchiveRecord}
                  settings={productSettings}
                  vaultDraft={archiveVaultDraft}
                  disabled={saving}
                  onVaultDraftChange={setArchiveVaultDraft}
                  onBrowseVaultPath={handleBrowseArchiveVaultPath}
                  onSaveVaultPath={handleSaveArchiveVaultPath}
                />
              </div>
            ) : null}
          </section>
        )}
      </main>
      {artifactModalDraft ? (
        <ArtifactCreateModal
          draft={artifactModalDraft}
          projects={realProjects}
          disabled={saving}
          onCancel={() => setArtifactModalDraft(undefined)}
          onSubmit={handleSubmitArtifactDraft}
          t={t}
        />
      ) : null}
    </div>
  );
}



function ArchiveDetail({
  record,
  settings,
  vaultDraft,
  disabled,
  onVaultDraftChange,
  onBrowseVaultPath,
  onSaveVaultPath
}: {
  record?: ArchiveRecord;
  settings: ProductSettings;
  vaultDraft: string;
  disabled: boolean;
  onVaultDraftChange: (value: string) => void;
  onBrowseVaultPath: () => Promise<void>;
  onSaveVaultPath: () => Promise<void>;
}) {
  return (
    <div className="detail-form">
      <div className="detail-head">
        <div>
          <span className="type-pill type-note">Archive vault</span>
          <h2>Local Markdown archive</h2>
        </div>
        <div className="detail-head-actions">
          <button className="mini-button archive-browse-button" disabled={disabled} type="button" onClick={() => void onBrowseVaultPath()}>
            <FolderOpen size={16} />
            <span>Browse vault</span>
          </button>
          <button className="primary-button" disabled={disabled} type="button" onClick={() => void onSaveVaultPath()}>
            {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            <span>Save vault</span>
          </button>
        </div>
      </div>

      <div className="full-field archive-vault-field">
        <label>
          <span>Repository directory</span>
          <input
            value={vaultDraft}
            onChange={(event) => onVaultDraftChange(event.target.value)}
            placeholder="~/Documents/SPA Archive"
          />
        </label>
        <button className="mini-button" disabled={disabled} type="button" onClick={() => void onBrowseVaultPath()}>
          <FolderOpen size={16} />
          <span>Browse</span>
        </button>
      </div>
      <p className="form-helper">
        Archive writes Markdown into year / month / local Monday-Sunday week folders. Current path: {settings.archive_vault_path || "not configured"}.
      </p>

      {record ? (
        <section className="idea-source-card">
          <div className="section-head-row">
            <div>
              <span className={`type-pill type-${record.object_type}`}>{record.object_type}</span>
              <h3>{record.title}</h3>
            </div>
          </div>
          <div className="detail-meta">
            <span>{formatFullDate(record.created_at)}</span>
            <span>{record.asset_count} asset(s)</span>
          </div>
          <label className="full-field">
            <span>Markdown file</span>
            <input readOnly value={record.archive_path} />
          </label>
          <label className="full-field">
            <span>Vault relative path</span>
            <input readOnly value={record.relative_path} />
          </label>
          {record.summary ? <div className="source-text-block">{record.summary}</div> : null}
          {record.reason ? <p className="form-helper">{record.reason}</p> : null}
        </section>
      ) : (
        <div className="empty-detail">
          <Archive size={28} />
          <span>No archive record selected</span>
        </div>
      )}
    </div>
  );
}

function EntryDetail({
  entry,
  disabled,
  onSave,
  onArchive,
  t
}: {
  entry: MemoryEntry;
  disabled: boolean;
  onSave: (entry: MemoryEntry) => Promise<void>;
  onArchive: (entry: MemoryEntry) => Promise<void>;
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
        <div className="detail-head-actions">
          <button className="primary-button" disabled={disabled} type="submit">
            {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            <span>{t("common.save")}</span>
          </button>
          <button className="mini-button" disabled={disabled} type="button" onClick={() => void onArchive(draft)}>
            <Archive size={16} />
            <span>Archive</span>
          </button>
        </div>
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
        <input readOnly value={formatDisplayTags(draft.topics)} title="Matched from configured Topics only" />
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
          { label: t("trace.manualFields"), value: `summary, project, source, type, status, content` },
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
