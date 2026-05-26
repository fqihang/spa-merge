import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Check,
  Copy,
  Database,
  ExternalLink,
  FileText,
  GitMerge,
  KeyRound,
  Lightbulb,
  LogOut,
  Plus,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  UserCircle
} from "lucide-react";
import { useEffect, useMemo, useState, type ChangeEvent, type CSSProperties, type SetStateAction } from "react";
import {
  buildGoogleOAuthAuthorizationUrl,
  clearAuthSession,
  consumeMockAuthFromUrl,
  createGoogleOAuthState,
  isGoogleOAuthCallback,
  isProductLineSuperAdmin,
  persistGoogleOAuthState,
  readAuthSession,
  writeAuthSession,
  type AuthUser
} from "./auth";
import {
  compiledReports,
  domainKnowledgeRepos,
  feedbacks,
  gitSubmitTasks,
  knowledgeDistillationSessions,
  knowledgeDistillationPromptConfigs,
  productLines,
  publishedReports,
  pushes,
  topicGroups as seedTopicGroups
} from "./data";
import {
  createTranslator,
  getInitialLanguage,
  languageOptions,
  persistLanguage,
  type I18nKey,
  type LanguageCode,
  type TFunction
} from "./i18n";
import { recordPortalEvent } from "./portal-events";
import {
  approveKnowledgeCardAsTopicMemory,
  buildDomainMemoryPaths,
  buildTopicCurrentMemoryPaths,
  createGitSubmitTask,
  createKnowledgeDistillationSession,
  nominateKnowledgeCardToDomain,
  shouldWarnStaleDistillation,
  updateKnowledgeDistillationPromptConfig
} from "./topic-knowledge";
import {
  canReviseContribution,
  canUseDirectSignalEdit,
  createContributionRevision,
  createTopicFeedback,
  createUsageLink,
  resolveTopicActor,
  type TopicActor,
  type TopicDeskMode
} from "./topic-workflow";
import {
  createMetric,
  createMetricAccessKey,
  createMetricSet as createMetricSetRecord,
  deleteMetric,
  deleteMetricSet as deleteMetricSetRecord,
  loadMetricAccessKeys,
  loadMetricAuditLog,
  loadMetricSets,
  loadMetricSetTree,
  saveMetricSetItems,
  updateMetric,
  updateMetricValue as updateMetricValueRecord,
  revokeMetricAccessKey,
  type Metric,
  type MetricAccessKey,
  type MetricAccessKeyScope,
  type MetricSet,
  type MetricSetItemInput,
  type MetricSetTree,
  type MetricUpdate,
  type MetricUpdateSource,
  type MetricValueType
} from "./metrics-api";
import {
  contributorRouteKey,
  createMemberRoleReportTemplate,
  defaultPicMergePrompt,
  getTopicReportTemplateFamily,
  normalizeTemplateRoleKey,
  normalizeContributorKey,
  normalizeTopicGroupKey,
  parseTopicReportTemplate,
  recalculateTopicLevels,
  syncSubtopicContributors,
  validateParentChange
} from "./topic-model";
import type {
  Feedback,
  GitSubmitTask,
  KnowledgeDistillationPromptConfig,
  KnowledgeDistillationSession,
  PublishedReport,
  ProductLine,
  Push,
  SignalKind,
  TopicCadence,
  TopicGroup,
  TopicLifecycleStatus,
  TopicLevel,
  TopicContributor,
  TopicMemberRoleReportTemplate
} from "./types";

type Surface = "desk" | "reports" | "metrics" | "docs" | "topicSetup" | "superAdmin" | "knowledgeAudit" | "account";
type InboxTab = "reports" | "signals";
type ReportViewMode = "recent" | "topic";

const TOPIC_GROUPS_STORAGE_KEY = "merge-portal.topicGroups.v1";
const TOPIC_GROUPS_STORAGE_VERSION = 1;

type TopicGroupsPersistenceResult = { ok: true } | { ok: false; error: string };
type TopicGroupsChangeHandler = (action: SetStateAction<TopicGroup[]>) => TopicGroupsPersistenceResult;

const signalKindLabelKeys: Record<SignalKind, I18nKey> = {
  idea: "push.kind.idea",
  badcase: "push.kind.badcase",
  solution: "push.kind.solution",
  note: "push.kind.note",
  gap: "push.kind.gap"
};

const surfaceTitleKeys: Record<Surface, I18nKey> = {
  desk: "surface.desk.title",
  reports: "surface.reports.title",
  metrics: "surface.metrics.title",
  docs: "surface.docs.title",
  topicSetup: "surface.topicSetup.title",
  superAdmin: "surface.superAdmin.title",
  knowledgeAudit: "surface.knowledgeAudit.title",
  account: "surface.account.title"
};

const domainTaxonomyLabelKeys: Record<TopicLevel, I18nKey> = {
  L1: "superAdmin.taxonomy.domain",
  L2: "superAdmin.taxonomy.topic",
  L3: "superAdmin.taxonomy.subtopic"
};

function topicActorRoleLabel(role: ReturnType<typeof resolveTopicActor>["role"], t: TFunction) {
  if (role === "pic") return t("push.source.pic");
  if (role === "subtopic") return t("push.source.subtopic");
  if (role === "super_admin") return t("superAdmin.short");
  return t("push.source.member");
}

function feedbackKindLabel(kind: Feedback["kind"], t: TFunction) {
  if (kind === "ack") return t("feedback.kind.ack");
  if (kind === "interesting") return t("feedback.kind.interesting");
  if (kind === "need_more_offline_discussion") return t("feedback.kind.need_more_offline_discussion");
  if (kind === "request_change") return t("feedback.kind.request_change");
  if (kind === "merged_into_draft") return t("feedback.kind.merged_into_draft");
  if (kind === "merged_up_notice") return t("feedback.kind.merged_up_notice");
  return t("feedback.kind.comment");
}

function quickFeedbackBody(kind: Feedback["kind"], t: TFunction) {
  if (kind === "ack") return t("feedback.quick.ack.body");
  if (kind === "interesting") return t("feedback.quick.interesting.body");
  if (kind === "need_more_offline_discussion") return t("feedback.quick.need_more_offline_discussion.body");
  return t("feedback.quick.comment.body");
}

export function App() {
  const [language, setLanguage] = useState<LanguageCode>(() => getInitialLanguage());
  const t = useMemo(() => createTranslator(language), [language]);
  const [productLineKey, setProductLineKey] = useState(() => productLineKeyFromPath(window.location.pathname));
  const [surface, setSurface] = useState<Surface>(() => surfaceFromPath(window.location.pathname));
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    const initialProductLine =
      productLines.find((line) => line.key === productLineKeyFromPath(window.location.pathname)) ?? productLines[0];
    const mockUser = consumeMockAuthFromUrl(initialProductLine.superAdminEmail);
    if (mockUser) {
      writeAuthSession(mockUser);
      return mockUser;
    }
    return readAuthSession();
  });
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [topicGroups, setTopicGroups] = useState<TopicGroup[]>(
    () => readStoredTopicGroups(seedTopicGroups) ?? cloneTopicGroups(seedTopicGroups)
  );
  const [portalPushes, setPortalPushes] = useState<Push[]>(pushes);
  const [portalFeedbacks, setPortalFeedbacks] = useState<Feedback[]>(feedbacks);
  const [portalPublishedReports] = useState<PublishedReport[]>(() => publishedReports);
  const [portalGitSubmitTasks, setPortalGitSubmitTasks] = useState<GitSubmitTask[]>(() => gitSubmitTasks);
  const [portalDistillationSessions, setPortalDistillationSessions] = useState<KnowledgeDistillationSession[]>(
    () => knowledgeDistillationSessions
  );
  const [portalKnowledgePromptConfigs, setPortalKnowledgePromptConfigs] = useState<KnowledgeDistillationPromptConfig[]>(
    () => knowledgeDistillationPromptConfigs
  );
  const [knowledgeAuditNotice, setKnowledgeAuditNotice] = useState("");
  const [selectedTopicKey, setSelectedTopicKey] = useState(
    () => productLines.find((line) => line.key === productLineKeyFromPath(window.location.pathname))?.defaultTopicKey ?? "growth.checkout"
  );
  const [adminLaunch, setAdminLaunch] = useState({ detailOpen: false, token: 0 });
  const [inboxTab, setInboxTab] = useState<InboxTab>("reports");
  const [deskMode, setDeskMode] = useState<TopicDeskMode>("topicReview");
  const [selectedPushId, setSelectedPushId] = useState<string | null>("push-001");
  const initialReportRoute = useMemo(() => reportRouteFromPath(window.location.pathname), []);
  const [reportViewMode, setReportViewMode] = useState<ReportViewMode>(
    () => (initialReportRoute.kind === "topic" ? "topic" : "recent")
  );
  const [selectedReportTopicKey, setSelectedReportTopicKey] = useState(
    () =>
      initialReportRoute.kind === "topic"
        ? initialReportRoute.topicKey
        : productLines.find((line) => line.key === productLineKeyFromPath(window.location.pathname))?.defaultTopicKey ?? "growth.checkout"
  );
  const [selectedPublishedReportId, setSelectedPublishedReportId] = useState<string | null>(
    () => (initialReportRoute.kind === "report" ? initialReportRoute.reportId : null)
  );
  const [draftBody, setDraftBody] = useState<string>("");
  const [newComment, setNewComment] = useState("");
  const [commentVisibility, setCommentVisibility] = useState<"private" | "topic_visible">("private");
  const currentNow = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("now") ?? new Date().toISOString();
  }, []);

  useEffect(() => { persistLanguage(language); }, [language]);

  const currentProductLine = productLines.find((line) => line.key === productLineKey) ?? productLines[0];
  const isCurrentProductLineSuperAdmin = isProductLineSuperAdmin(authUser, currentProductLine);
  const productLineTopicGroups = useMemo(
    () => topicGroups.filter((group) => group.productLineKey === currentProductLine.key),
    [currentProductLine.key, topicGroups]
  );
  const productLinePublishedReports = useMemo(
    () =>
      portalPublishedReports
        .filter((report) => report.productLineKey === currentProductLine.key)
        .sort((a, b) => b.outputAt.localeCompare(a.outputAt))
        .slice(0, 100),
    [currentProductLine.key, portalPublishedReports]
  );
  const staleKnowledgeTopics = useMemo(
    () =>
      productLineTopicGroups.filter((topic) =>
        shouldWarnStaleDistillation({
          topic,
          sessions: portalDistillationSessions,
          now: currentNow,
          staleDays: 30
        })
      ),
    [currentNow, portalDistillationSessions, productLineTopicGroups]
  );
  const selectedTopicGroup =
    productLineTopicGroups.find((g) => g.key === selectedTopicKey) ?? productLineTopicGroups[0];
  const selectedDomainKey = selectedTopicGroup ? domainKeyForGroup(selectedTopicGroup, productLineTopicGroups) : "";
  const selectedKnowledgePromptConfig = useMemo(
    () =>
      portalKnowledgePromptConfigs.find(
        (config) => config.productLineKey === currentProductLine.key && config.domainKey === selectedDomainKey
      ),
    [currentProductLine.key, portalKnowledgePromptConfigs, selectedDomainKey]
  );
  const topicBreadcrumb = selectedTopicGroup
    ? topicGroupBreadcrumb(selectedTopicGroup, productLineTopicGroups).join(" / ")
    : selectedTopicKey;
  const parentGroup = selectedTopicGroup?.parentKey
    ? productLineTopicGroups.find((g) => g.key === selectedTopicGroup.parentKey)
    : undefined;
  const topicActor = useMemo(
    () => resolveTopicActor(selectedTopicGroup, authUser, isCurrentProductLineSuperAdmin),
    [authUser, isCurrentProductLineSuperAdmin, selectedTopicGroup]
  );
  const scopedKeys = useMemo(
    () => selectedTopicKey ? topicDescendantKeys(productLineTopicGroups, selectedTopicKey) : new Set<string>(),
    [selectedTopicKey, productLineTopicGroups]
  );

  useEffect(() => {
    function handleProductLinePathChange() {
      const route = reportRouteFromPath(window.location.pathname);
      setProductLineKey(productLineKeyFromPath(window.location.pathname));
      setSurface(surfaceFromPath(window.location.pathname));
      if (route.kind === "topic" && route.topicKey) {
        setReportViewMode("topic");
        setSelectedReportTopicKey(route.topicKey);
      }
      if (route.kind === "report" && route.reportId) {
        setReportViewMode("recent");
        setSelectedPublishedReportId(route.reportId);
      }
    }
    window.addEventListener("popstate", handleProductLinePathChange);
    return () => window.removeEventListener("popstate", handleProductLinePathChange);
  }, []);

  useEffect(() => {
    const mockUser = consumeMockAuthFromUrl(currentProductLine.superAdminEmail);
    if (!mockUser) return;
    writeAuthSession(mockUser);
    setAuthUser(mockUser);
    setAuthNotice(null);
  }, [currentProductLine.superAdminEmail]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("forceFailedGitTask") !== "1") {
      return;
    }

    setPortalGitSubmitTasks((tasks) =>
      tasks.map((task, index) =>
        index === 0
          ? {
              ...task,
              status: "failed",
              errorCode: "git_push_failed",
              errorMessage: "Simulated Git push failure for UI verification.",
              finishedAt: "2026-05-24T09:06:00.000Z"
            }
          : task
      )
    );
  }, []);

  useEffect(() => {
    const targetPath = pathForSurface(currentProductLine.key, surface);
    const pathname = window.location.pathname;
    const isValidReportsPath = surface === "reports" && pathname.startsWith(`/${currentProductLine.key}/reports`);
    if (pathname !== targetPath && !isValidReportsPath) {
      window.history.replaceState(null, "", `${targetPath}${window.location.search}${window.location.hash}`);
    }
  }, [currentProductLine.key, surface]);

  useEffect(() => {
    const fallbackTopicKey = currentProductLine.defaultTopicKey ?? productLineTopicGroups[0]?.key ?? "";
    if (!fallbackTopicKey && selectedTopicKey) {
      setSelectedTopicKey("");
      setSelectedPushId(null);
      setInboxTab("reports");
      return;
    }
    if (fallbackTopicKey && !productLineTopicGroups.some((group) => group.key === selectedTopicKey)) {
      setSelectedTopicKey(fallbackTopicKey);
      setSelectedPushId(null);
      setInboxTab("reports");
    }
  }, [currentProductLine.defaultTopicKey, productLineTopicGroups, selectedTopicKey]);

  useEffect(() => {
    const fallbackTopicKey = currentProductLine.defaultTopicKey ?? productLineTopicGroups[0]?.key ?? "";
    if (fallbackTopicKey && !productLineTopicGroups.some((group) => group.key === selectedReportTopicKey)) {
      setSelectedReportTopicKey(fallbackTopicKey);
    }
  }, [currentProductLine.defaultTopicKey, productLineTopicGroups, selectedReportTopicKey]);

  useEffect(() => {
    if (selectedPublishedReportId && productLinePublishedReports.some((report) => report.id === selectedPublishedReportId)) {
      return;
    }
    setSelectedPublishedReportId(productLinePublishedReports[0]?.id ?? null);
  }, [productLinePublishedReports, selectedPublishedReportId]);

  useEffect(() => {
    setDeskMode(topicActor.defaultDeskMode);
    setSelectedPushId(null);
  }, [selectedTopicGroup?.key, topicActor.contributorKey, topicActor.defaultDeskMode]);

  function updateProductLineTopicGroups(action: SetStateAction<TopicGroup[]>): TopicGroupsPersistenceResult {
    const scopedGroups = topicGroups.filter((group) => group.productLineKey === currentProductLine.key);
    const otherGroups = topicGroups.filter((group) => group.productLineKey !== currentProductLine.key);
    const nextScopedGroups = typeof action === "function" ? action(scopedGroups) : action;
    const nextTopicGroups = [...otherGroups, ...nextScopedGroups];
    const persistenceResult = writeStoredTopicGroups(nextTopicGroups);
    if (!persistenceResult.ok) return persistenceResult;
    setTopicGroups(nextTopicGroups);
    return persistenceResult;
  }

  const inboxPushes = useMemo(
    () => portalPushes.filter((p) => scopedKeys.has(p.topicKey)),
    [portalPushes, scopedKeys]
  );
  const visibleInboxPushes = useMemo(
    () =>
      deskMode === "myWork"
        ? inboxPushes.filter((push) => push.sourceContributorKey === topicActor.contributorKey)
        : inboxPushes,
    [deskMode, inboxPushes, topicActor.contributorKey]
  );
  const reportPushes = useMemo(
    () => visibleInboxPushes.filter((p) => p.lane === "report"),
    [visibleInboxPushes]
  );
  const signalPushes = useMemo(
    () => visibleInboxPushes.filter((p) => p.lane === "signal"),
    [visibleInboxPushes]
  );
  const tabPushes = inboxTab === "reports" ? reportPushes : signalPushes;
  const selectedPush = tabPushes.find((p) => p.id === selectedPushId) ?? null;
  const pushFeedbacks = useMemo(
    () => (selectedPush ? portalFeedbacks.filter((fb) => fb.targetPushId === selectedPush.id) : []),
    [portalFeedbacks, selectedPush]
  );

  const inboxSummary = useMemo(() => {
    const pending = portalFeedbacks.filter(
      (fb) => scopedKeys.has(fb.targetTopicKey) && fb.pullStatus === "pending"
    ).length;
    return {
      reports: portalPushes.filter((p) => scopedKeys.has(p.topicKey) && p.lane === "report").length,
      signals: portalPushes.filter((p) => scopedKeys.has(p.topicKey) && p.lane === "signal").length,
      pendingFeedback: pending
    };
  }, [portalFeedbacks, portalPushes, scopedKeys]);

  const compiledReport = useMemo(
    () => compiledReports.find((r) => r.topicKey === selectedTopicKey) ?? null,
    [selectedTopicKey]
  );

  useEffect(() => {
    setDraftBody(compiledReport?.draftBody ?? "");
  }, [selectedTopicKey, compiledReport?.id]);

  function chooseTopicGroup(nextKey: string) {
    setSelectedTopicKey(nextKey);
    setSelectedPushId(null);
    setInboxTab("reports");
  }

  function chooseInboxTab(tab: InboxTab) {
    setInboxTab(tab);
    setSelectedPushId(null);
  }

  function chooseDeskMode(mode: TopicDeskMode) {
    setDeskMode(mode);
    setSelectedPushId(null);
  }

  function openSurface(nextSurface: Surface) {
    setSurface(nextSurface);
    window.history.pushState(null, "", pathForSurface(currentProductLine.key, nextSurface));
  }

  function openTopicSetup() {
    setAdminLaunch((current) => ({ detailOpen: true, token: current.token + 1 }));
    openSurface("topicSetup");
  }

  function openSuperAdmin() {
    if (!isCurrentProductLineSuperAdmin) return;
    setAdminLaunch((current) => ({ detailOpen: false, token: current.token + 1 }));
    openSurface("superAdmin");
  }

  function openKnowledgeAudit() {
    openSurface("knowledgeAudit");
  }

  function openReports() {
    openSurface("reports");
  }

  function openKnowledgeDistillation(topicKey: string) {
    const topic = topicGroups.find((candidate) => candidate.key === topicKey);
    const existing = portalDistillationSessions.find(
      (session) => session.topicKey === topicKey && session.status !== "completed"
    );

    if (!existing && topic) {
      const domainKey = domainKeyForGroup(topic, topicGroups);
      const promptConfig = portalKnowledgePromptConfigs.find(
        (config) => config.productLineKey === topic.productLineKey && config.domainKey === domainKey
      );
      const session = createKnowledgeDistillationSession({
        productLineKey: topic.productLineKey,
        domainKey,
        topicKey,
        startedBy: authUser?.email ?? "mock-user@shopee.com",
        sourceReports: portalPublishedReports.filter((report) => report.topicKey === topicKey && report.status === "published"),
        sourceSignals: portalPushes.filter((push) => push.topicKey === topicKey),
        sourceFeedback: portalFeedbacks.filter((feedback) => feedback.targetTopicKey === topicKey),
        currentMemoryMarkdown: "",
        now: currentNow,
        promptConfig
      });
      setPortalDistillationSessions((sessions) => [session, ...sessions]);
    }

    setSelectedTopicKey(topicKey);
    setSelectedReportTopicKey(topicKey);
    setReportViewMode("topic");
    openSurface("knowledgeAudit");
  }

  function saveKnowledgePromptConfig(
    configId: string,
    patch: Partial<Pick<KnowledgeDistillationPromptConfig, "systemPrompt" | "evidencePolicy" | "outputContract">>
  ) {
    setPortalKnowledgePromptConfigs((configs) =>
      configs.map((config) =>
        config.id === configId
          ? updateKnowledgeDistillationPromptConfig(
              config,
              patch,
              authUser?.email ?? currentProductLine.superAdminEmail,
              currentNow
            )
          : config
      )
    );
    setKnowledgeAuditNotice(t("knowledge.prompt.saved"));
  }

  function updateKnowledgeCardMarkdown(cardId: string, markdown: string) {
    setPortalDistillationSessions((sessions) =>
      sessions.map((session) => ({
        ...session,
        cards: session.cards.map((card) => (card.id === cardId ? { ...card, editedMarkdown: markdown } : card))
      }))
    );
  }

  function approveTopicMemoryCard(cardId: string) {
    const sourceSession = portalDistillationSessions.find((session) =>
      session.cards.some((card) => card.id === cardId)
    );
    const repo = domainKnowledgeRepos.find(
      (candidate) =>
        sourceSession != null &&
        candidate.productLineKey === sourceSession.productLineKey &&
        candidate.domainKey === sourceSession.domainKey
    );

    setPortalDistillationSessions((sessions) =>
      sessions.map((session) => ({
        ...session,
        cards: session.cards.map((card) =>
          card.id === cardId ? approveKnowledgeCardAsTopicMemory(card, card.editedMarkdown, currentNow) : card
        )
      }))
    );

    if (!sourceSession || !repo) {
      return;
    }

    const task = createGitSubmitTask({
      productLineKey: sourceSession.productLineKey,
      domainKey: sourceSession.domainKey,
      topicKey: sourceSession.topicKey,
      taskType: "git_submit_topic_memory",
      targetRepo: repo.repoUrl,
      targetPaths: Object.values(buildTopicCurrentMemoryPaths(sourceSession.topicKey)),
      sourceObjectType: "topic_memory",
      sourceObjectId: cardId,
      sourceRevisionId: sourceSession.id,
      requestedBy: authUser?.email ?? sourceSession.startedBy,
      now: currentNow
    });
    setPortalGitSubmitTasks((tasks) => [task, ...tasks]);
  }

  function nominateDomainMemoryCard(cardId: string) {
    setPortalDistillationSessions((sessions) =>
      sessions.map((session) => ({
        ...session,
        cards: session.cards.flatMap((card) =>
          card.id === cardId ? [card, nominateKnowledgeCardToDomain(card, currentNow)] : [card]
        )
      }))
    );
  }

  function approveDomainMemoryCard(cardId: string) {
    const sourceSession = portalDistillationSessions.find((session) =>
      session.cards.some((card) => card.id === cardId)
    );
    const repo = domainKnowledgeRepos.find(
      (candidate) =>
        sourceSession != null &&
        candidate.productLineKey === sourceSession.productLineKey &&
        candidate.domainKey === sourceSession.domainKey
    );

    setPortalDistillationSessions((sessions) =>
      sessions.map((session) => ({
        ...session,
        cards: session.cards.map((card) =>
          card.id === cardId ? { ...card, status: "approved_domain_memory", updatedAt: currentNow } : card
        )
      }))
    );

    if (!sourceSession || !repo) {
      return;
    }

    const task = createGitSubmitTask({
      productLineKey: sourceSession.productLineKey,
      domainKey: sourceSession.domainKey,
      taskType: "git_submit_domain_memory",
      targetRepo: repo.repoUrl,
      targetPaths: Object.values(buildDomainMemoryPaths()),
      sourceObjectType: "domain_memory",
      sourceObjectId: cardId,
      sourceRevisionId: sourceSession.id,
      requestedBy: authUser?.email ?? sourceSession.startedBy,
      now: currentNow
    });
    setPortalGitSubmitTasks((tasks) => [task, ...tasks]);
  }

  function retryGitSubmitTask(taskId: string) {
    setPortalGitSubmitTasks((tasks) =>
      tasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              status: "queued",
              errorCode: undefined,
              errorMessage: undefined,
              startedAt: undefined,
              finishedAt: undefined,
              requestedAt: currentNow
            }
          : task
      )
    );
    setKnowledgeAuditNotice(t("knowledge.audit.retryQueued"));
  }

  function openMetrics() {
    openSurface("metrics");
  }

  function openDocs() {
    openSurface("docs");
  }

  function openAccount() {
    openSurface("account");
  }

  function handleGoogleSignIn() {
    const clientId = import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID?.trim();
    if (!clientId) {
      setAuthNotice(t("auth.google.configMissing"));
      return;
    }
    const state = createGoogleOAuthState(currentProductLine.key);
    persistGoogleOAuthState(state);
    const redirectUri =
      import.meta.env.VITE_GOOGLE_OAUTH_REDIRECT_URI?.trim() ||
      `${window.location.origin}${pathForSurface(currentProductLine.key, "desk")}`;
    window.location.assign(
      buildGoogleOAuthAuthorizationUrl({
        clientId,
        redirectUri,
        state
      })
    );
  }

  function handleSignOut() {
    clearAuthSession();
    setAuthUser(null);
    setAuthNotice(null);
  }

  function selectReportTopic(topicKey: string) {
    setReportViewMode("topic");
    setSelectedReportTopicKey(topicKey);
    const latestReport = latestPublishedReportForTopic(productLinePublishedReports, topicKey);
    setSelectedPublishedReportId(latestReport?.id ?? null);
    window.history.pushState(null, "", `/${currentProductLine.key}/reports/topic/${encodeURIComponent(topicKey)}`);
  }

  function selectPublishedReport(reportId: string) {
    setReportViewMode("recent");
    setSelectedPublishedReportId(reportId);
    window.history.pushState(null, "", `/${currentProductLine.key}/reports/report/${encodeURIComponent(reportId)}`);
  }

  function handleMergeUp(push: Push) {
    if (!parentGroup) return;
    const latestRevisionId = push.revisions[push.revisions.length - 1]?.id ?? `${push.id}-initial`;
    const usageLink = createUsageLink({
      sourceContributionId: push.id,
      sourceRevisionId: latestRevisionId,
      targetArtifactId: parentGroup.key,
      usageType: "parent_topic_push",
      createdByContributorKey: topicActor.contributorKey
    });
    const feedback = {
      ...createTopicFeedback({
        targetContributionId: push.id,
        targetTopicKey: push.topicKey,
        targetRevisionId: latestRevisionId,
        authorContributorKey: topicActor.contributorKey,
        authorDisplayName: topicActor.displayName || topicActor.email,
        type: "merged_up_notice",
        body: t("feedback.mergeUp.noticeBody")
      }),
      propagatesToUpstream: push.sourceKind === "subtopic"
    };
    setPortalPushes((current) =>
      current.map((item) =>
        item.id === push.id
          ? { ...item, usageLinks: [...item.usageLinks, usageLink], updatedAt: usageLink.createdAt }
          : item
      )
    );
    setPortalFeedbacks((current) => [feedback, ...current]);
  }

  function handleQuickFeedback(push: Push, kind: Feedback["kind"]) {
    const feedback = {
      ...createTopicFeedback({
        targetContributionId: push.id,
        targetTopicKey: push.topicKey,
        targetRevisionId: push.revisions[push.revisions.length - 1]?.id,
        authorContributorKey: topicActor.contributorKey,
        authorDisplayName: topicActor.displayName || topicActor.email,
        type: kind,
        body: quickFeedbackBody(kind, t)
      }),
      propagatesToUpstream: push.sourceKind === "subtopic"
    };
    setPortalFeedbacks((current) => [feedback, ...current]);
  }

  function handleCreateRevision(push: Push, markdown: string, changeMode: "direct_edit" | "agent_rewrite", summary: string) {
    if (!canReviseContribution(push, topicActor)) return;
    const nextMarkdown = markdown.trim();
    if (!nextMarkdown) return;
    const artifact = {
      markdown: nextMarkdown,
      html: `<article><p>${escapeHtml(nextMarkdown).replace(/\n/g, "<br />")}</p></article>`,
      structuredSource: {
        editedIn: "merge_portal",
        changeMode
      }
    };
    const revision = createContributionRevision({
      contribution: push,
      editorContributorKey: topicActor.contributorKey,
      sourceSystem: "merge_portal",
      changeMode,
      artifact,
      summary
    });
    setPortalPushes((current) =>
      current.map((item) =>
        item.id === push.id
          ? {
              ...item,
              body: nextMarkdown,
              currentArtifact: artifact,
              detailHtml: artifact.html,
              detailMarkdown: artifact.markdown,
              revisions: [...item.revisions, revision],
              updatedAt: revision.createdAt
            }
          : item
      )
    );
  }

  function handleGenerateDraft() {
    const draft =
      compiledReport?.draftBody ??
      `## ${selectedTopicGroup?.name} Report\n\n[AI-generated draft based on ${reportPushes.length} report(s) and ${signalPushes.length} signal(s)]\n\nKey points from this period:\n${visibleInboxPushes
        .slice(0, 3)
        .map((p) => `- ${p.title}: ${p.body.slice(0, 80)}...`)
        .join("\n")}`;
    setDraftBody(draft);
  }

  function handleSendComment() {
    if (!newComment.trim() || !selectedPush) return;
    setPortalFeedbacks((current) => [
      {
        ...createTopicFeedback({
          targetContributionId: selectedPush.id,
          targetTopicKey: selectedPush.topicKey,
          targetRevisionId: selectedPush.revisions[selectedPush.revisions.length - 1]?.id,
          authorContributorKey: topicActor.contributorKey,
          authorDisplayName: topicActor.displayName || topicActor.email,
          type: "comment",
          body: newComment.trim()
        }),
        visibility: commentVisibility,
        propagatesToUpstream: selectedPush.sourceKind === "subtopic",
      },
      ...current
    ]);
    setNewComment("");
  }

  if (!authUser) {
    return (
      <LoginPage
        authNotice={authNotice}
        callbackPending={isGoogleOAuthCallback(window.location.search)}
        onGoogleSignIn={handleGoogleSignIn}
        productLine={currentProductLine}
        t={t}
      />
    );
  }

  return (
    <main className="app-shell">
      <header className="scope-bar">
        <div className="scope-title">
          <p className="eyebrow">{t("app.eyebrow")}</p>
          <h1>{t(surfaceTitleKeys[surface])}</h1>
        </div>

        <div className="header-actions" aria-label="Primary actions">
          <label className="topic-scope-control language-control header-language-control">
            <span>{t("language.selector.label")}</span>
            <select
              aria-label={t("language.selector.aria")}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              value={language}
            >
              {languageOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>{opt.label}</option>
              ))}
            </select>
          </label>
          <button
            className={`desk-entry ${surface === "desk" ? "active" : ""}`}
            onClick={() => openSurface("desk")}
            type="button"
          >
            <GitMerge size={16} />
            {t("nav.desk")}
          </button>
          <button
            className={`reports-entry ${surface === "reports" ? "active" : ""}`}
            onClick={openReports}
            type="button"
          >
            <FileText size={16} />
            {t("nav.reports")}
          </button>
          <button
            className={`metrics-entry ${surface === "metrics" ? "active" : ""}`}
            onClick={openMetrics}
            type="button"
          >
            <Database size={16} />
            {t("nav.metrics")}
          </button>
          <button
            className={`docs-entry ${surface === "docs" ? "active" : ""}`}
            onClick={openDocs}
            type="button"
          >
            <BookOpen size={16} />
            {t("nav.docs")}
          </button>
          <button
            className={`knowledge-audit-entry ${surface === "knowledgeAudit" ? "active" : ""}`}
            onClick={openKnowledgeAudit}
            type="button"
          >
            <BookOpen size={16} />
            {t("surface.knowledgeAudit.title")}
          </button>
          <button
            className="topic-setup-entry"
            onClick={openTopicSetup}
            type="button"
          >
            <Settings size={16} />
            {t("topicSetup.open")}
          </button>
          <button
            aria-label={t("superAdmin.open")}
            aria-disabled={!isCurrentProductLineSuperAdmin}
            className={`super-admin-entry ${surface === "superAdmin" ? "active" : ""}`}
            disabled={!isCurrentProductLineSuperAdmin}
            onClick={openSuperAdmin}
            title={t("superAdmin.title")}
            type="button"
          >
            <ShieldCheck size={16} />
            {t("superAdmin.short")}
          </button>
          <button
            aria-label={t("settings.open")}
            className={`settings-entry ${surface === "topicSetup" ? "active" : ""}`}
            onClick={openTopicSetup}
            title={t("settings.title")}
            type="button"
          >
            <Settings size={18} />
          </button>
          <button
            aria-label={t("auth.user.open")}
            className={`user-entry ${surface === "account" ? "active" : ""}`}
            onClick={openAccount}
            title={authUser.email}
            type="button"
          >
            <UserCircle size={16} />
            <span>{authUser.email}</span>
          </button>
        </div>
      </header>

      {surface === "topicSetup" || surface === "superAdmin" ? (
        <TopicGroupAdmin
          groups={productLineTopicGroups}
          initialSelectedKey={selectedTopicKey}
          launchToken={adminLaunch.token}
          mode={surface === "superAdmin" ? "superAdmin" : "topicSetup"}
          onGroupsChange={updateProductLineTopicGroups}
          onSelectedKeyChange={chooseTopicGroup}
          openDetailOnLaunch={adminLaunch.detailOpen}
          productLine={currentProductLine}
          productLines={productLines}
          t={t}
        />
      ) : surface === "knowledgeAudit" ? (
        <KnowledgeAuditSurface
          distillationSessions={portalDistillationSessions.filter((session) => session.topicKey === selectedTopicKey)}
          notice={knowledgeAuditNotice}
          onApproveDomainMemoryCard={approveDomainMemoryCard}
          onApproveTopicMemoryCard={approveTopicMemoryCard}
          onKnowledgeCardMarkdownChange={updateKnowledgeCardMarkdown}
          onNominateDomainMemoryCard={nominateDomainMemoryCard}
          onPromptConfigSave={saveKnowledgePromptConfig}
          onRetryGitSubmitTask={retryGitSubmitTask}
          promptConfig={selectedKnowledgePromptConfig}
          staleTopics={staleKnowledgeTopics}
          tasks={portalGitSubmitTasks}
          t={t}
        />
      ) : surface === "reports" ? (
        <ReportSharingSurface
          groups={productLineTopicGroups}
          mode={reportViewMode}
          onModeChange={setReportViewMode}
          onReportSelect={selectPublishedReport}
          onKnowledgeDistillationStart={openKnowledgeDistillation}
          onTopicSelect={selectReportTopic}
          productLine={currentProductLine}
          reports={productLinePublishedReports}
          gitSubmitTasks={portalGitSubmitTasks}
          selectedReportId={selectedPublishedReportId}
          selectedTopicKey={selectedReportTopicKey}
          t={t}
        />
      ) : surface === "metrics" ? (
        <MetricsManagementEntrySurface authUser={authUser} domains={productLineTopicGroups} productLine={currentProductLine} t={t} />
      ) : surface === "docs" ? (
        <DocsDirectorySurface language={language} productLine={currentProductLine} t={t} />
      ) : surface === "account" ? (
        <UserAccountPage
          isSuperAdmin={isCurrentProductLineSuperAdmin}
          onSignOut={handleSignOut}
          productLine={currentProductLine}
          t={t}
          user={authUser}
        />
      ) : (
        <section className="workbench desk" aria-label={t("surface.desk.title")}>
          <aside className="inbox-panel" aria-label={t("inbox.tab.reports")}>
            <div className="inbox-head">
              <p className="eyebrow">{selectedTopicGroup?.name ?? selectedTopicKey}</p>
              <div className="inbox-head-meta">
                {parentGroup && (
                  <span style={{ fontSize: 11 }}>
                    ↑ {parentGroup.name}
                  </span>
                )}
              </div>
            </div>

            <div className="inbox-tabs" role="tablist">
              <button
                aria-selected={inboxTab === "reports"}
                className={inboxTab === "reports" ? "active" : ""}
                onClick={() => chooseInboxTab("reports")}
                role="tab"
                type="button"
              >
                {t("inbox.tab.reports")}
                <span className="tab-count">{reportPushes.length}</span>
              </button>
              <button
                aria-selected={inboxTab === "signals"}
                className={inboxTab === "signals" ? "active" : ""}
                onClick={() => chooseInboxTab("signals")}
                role="tab"
                type="button"
              >
                {t("inbox.tab.signals")}
                <span className="tab-count">{signalPushes.length}</span>
              </button>
            </div>

            <div className="push-list" role="tabpanel">
              {tabPushes.length === 0 ? (
                <div className="empty-state compact" style={{ margin: 12 }}>
                  {inboxTab === "reports"
                    ? deskMode === "myWork"
                      ? t("desk.myWork.empty.reports")
                      : t("inbox.empty.reports")
                    : deskMode === "myWork"
                      ? t("desk.myWork.empty.signals")
                      : t("inbox.empty.signals")}
                </div>
              ) : (
                tabPushes.map((push) => (
                  <PushCard
                    feedbackCount={portalFeedbacks.filter((fb) => fb.targetPushId === push.id).length}
                    key={push.id}
                    onCreateRevision={handleCreateRevision}
                    onQuickFeedback={handleQuickFeedback}
                    onMergeUp={handleMergeUp}
                    onSelect={() => setSelectedPushId(push.id === selectedPushId ? null : push.id)}
                    onSendComment={handleSendComment}
                    newComment={newComment}
                    commentVisibility={commentVisibility}
                    onCommentChange={setNewComment}
                    onVisibilityChange={setCommentVisibility}
                    parentKey={parentGroup?.key}
                    push={push}
                    pushFeedbacks={portalFeedbacks.filter((fb) => fb.targetPushId === push.id)}
                    selected={push.id === selectedPushId}
                    t={t}
                    topicActor={topicActor}
                  />
                ))
              )}
            </div>
          </aside>

          <section className="topic-workbench" aria-label="Topic workbench">
            <div className="topic-workbench-context" aria-label={t("scope.aria")}>
              <div className="desk-mode-tabs" aria-label={t("desk.mode.aria")}>
                <button
                  aria-pressed={deskMode === "myWork"}
                  className={deskMode === "myWork" ? "active" : ""}
                  onClick={() => chooseDeskMode("myWork")}
                  type="button"
                >
                  {t("desk.mode.myWork")}
                </button>
                <button
                  aria-pressed={deskMode === "topicReview"}
                  className={deskMode === "topicReview" ? "active" : ""}
                  onClick={() => chooseDeskMode("topicReview")}
                  type="button"
                >
                  {t("desk.mode.topicReview")}
                </button>
              </div>
              <span className="topic-actor-chip" aria-label={t("desk.actor.aria")}>
                <UserCircle size={14} />
                <strong>{topicActor.displayName || topicActor.email}</strong>
                <span>{topicActorRoleLabel(topicActor.role, t)}</span>
              </span>
              <label className="topic-scope-control desk-topic-scope-control">
                <span>{t("scope.topic.label")}</span>
                <select
                  aria-label={t("scope.topic.aria")}
                  onChange={(e) => chooseTopicGroup(e.target.value)}
                  value={selectedTopicKey}
                >
                  {productLineTopicGroups.length === 0 ? (
                    <option value="">{t("scope.topic.empty")}</option>
                  ) : (
                    productLineTopicGroups.map((g) => (
                      <option key={g.id} value={g.key}>{g.key}</option>
                    ))
                  )}
                </select>
              </label>
              <span className="topic-breadcrumb-chip">{topicBreadcrumb}</span>
              <div className="push-summary" aria-label="Inbox summary">
                <StatusPill label={t("scope.summary.reports")} value={inboxSummary.reports} tone="blue" />
                <StatusPill label={t("scope.summary.signals")} value={inboxSummary.signals} tone="amber" />
                <StatusPill label={t("scope.summary.feedback")} value={inboxSummary.pendingFeedback} tone="red" />
              </div>
            </div>
            <div className="workbench-head">
              <div>
                <p className="eyebrow">{selectedTopicGroup?.name ?? selectedTopicKey}</p>
                <h2>{t("compile.section.title")}</h2>
              </div>
              <div className="workbench-head-meta">
                {compiledReport && (
                  <span className={`compile-status-chip ${compiledReport.status}`}>
                    {t(`compile.status.${compiledReport.status}` as I18nKey)}
                  </span>
                )}
                {compiledReport?.cadenceWindow && (
                  <span>{t("compile.window", { window: compiledReport.cadenceWindow })}</span>
                )}
              </div>
            </div>

            <div className="compile-card">
              <div className="compile-card-head">
                <h3 style={{ margin: 0 }}>{t("compile.section.title")}</h3>
              </div>
              <textarea
                aria-label={t("compile.section.title")}
                className="compile-draft-editor"
                onChange={(e) => setDraftBody(e.target.value)}
                placeholder={t("compile.placeholder")}
                value={draftBody}
              />
              <div className="compile-actions">
                <button
                  aria-label={t("compile.generate")}
                  className="compile-generate-button"
                  onClick={handleGenerateDraft}
                  type="button"
                >
                  ✦ {t("compile.generate")}
                </button>
                <button className="secondary-button" type="button">
                  <Save size={14} />
                  {t("compile.save")}
                </button>
              </div>
            </div>

            {compiledReport && compiledReport.attachedPushIds.length > 0 && (
              <div className="attached-signals" aria-label={t("compile.attachedSignals")}>
                <div className="attached-signals-head">
                  <h3 style={{ margin: 0, fontSize: 12 }}>{t("compile.attachedSignals")}</h3>
                </div>
                {compiledReport.attachedPushIds.map((pid) => {
                  const p = portalPushes.find((push) => push.id === pid);
                  if (!p) return null;
                  return (
                    <div className="attached-signal-row" key={pid}>
                      {p.signalKind && (
                        <span className="signal-kind-chip">{t(signalKindLabelKeys[p.signalKind])}</span>
                      )}
                      <span style={{ fontWeight: 700, fontSize: 12 }}>{p.title}</span>
                      <span style={{ color: "var(--muted)", fontSize: 11 }}>{p.sourceDisplayName}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {parentGroup && (
              <div className="merge-up-report-bar" aria-label={t("compile.mergeUp", { target: parentGroup.key })}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div>
                    <strong style={{ fontSize: 13 }}>
                      {t("compile.mergeUp", { target: parentGroup.key })}
                    </strong>
                    <div style={{ color: "var(--muted)", fontSize: 11, marginTop: 2 }}>
                      Route: {contributorRouteKey(selectedTopicKey, {
                        key: selectedTopicGroup?.contributors.find((m) => m.role === "pic")?.key ?? "pic"
                      })}
                    </div>
                  </div>
                  <button className="merge-up-button" type="button">
                    <GitMerge size={14} />
                    {t("compile.mergeUp", { target: parentGroup.key })}
                  </button>
                </div>
              </div>
            )}
          </section>
        </section>
      )}
    </main>
  );
}

function LoginPage({
  authNotice,
  callbackPending,
  onGoogleSignIn,
  productLine,
  t
}: {
  authNotice: string | null;
  callbackPending: boolean;
  onGoogleSignIn: () => void;
  productLine: ProductLine;
  t: TFunction;
}) {
  return (
    <main className="auth-shell">
      <section className="login-panel" aria-label={t("auth.login.aria")}>
        <div className="login-copy">
          <p className="eyebrow">{t("app.eyebrow")}</p>
          <h1>{t("auth.login.title")}</h1>
          <p>{t("auth.login.subtitle")}</p>
          <div className="login-product-line">
            <span>{productLine.name}</span>
            <code>/{productLine.key}</code>
          </div>
        </div>

        <div className="login-actions">
          <button
            aria-label={t("auth.google.button")}
            className="google-login-button"
            onClick={onGoogleSignIn}
            type="button"
          >
            <span className="google-mark">G</span>
            {t("auth.google.button")}
          </button>
          {callbackPending && (
            <div className="auth-notice" role="status">
              {t("auth.callback.pending")}
            </div>
          )}
          {authNotice && (
            <div className="auth-notice warning" role="alert">
              {authNotice}
            </div>
          )}
          <p className="login-mock-hint">{t("auth.mock.hint", { email: productLine.superAdminEmail })}</p>
        </div>
      </section>
    </main>
  );
}

function UserAccountPage({
  isSuperAdmin,
  onSignOut,
  productLine,
  t,
  user
}: {
  isSuperAdmin: boolean;
  onSignOut: () => void;
  productLine: ProductLine;
  t: TFunction;
  user: AuthUser;
}) {
  return (
    <section className="account-page" aria-label={t("account.title")}>
      <div className="account-panel">
        <div>
          <p className="eyebrow">{t("surface.account.title")}</p>
          <h2>{t("account.title")}</h2>
          <p>{t("account.description")}</p>
        </div>

        <div className="account-grid">
          <span>{t("account.email")}</span>
          <strong>{user.email}</strong>
          <span>{t("account.provider")}</span>
          <strong>{t("auth.provider.google")} · {t(user.mode === "mock" ? "auth.mode.mock" : "auth.mode.oauth")}</strong>
          <span>{t("account.productLine")}</span>
          <strong>{productLine.name}</strong>
          <span>{t("account.role")}</span>
          <strong>{t(isSuperAdmin ? "account.role.superAdmin" : "account.role.member")}</strong>
          <span>{t("account.superAdmin")}</span>
          <strong>{productLine.superAdminEmail}</strong>
        </div>

        <button className="secondary-button danger-text" onClick={onSignOut} type="button">
          <LogOut size={14} />
          {t("auth.logout")}
        </button>
      </div>
    </section>
  );
}

type MetricsProductTab = "sets" | "values" | "keys" | "audit";
type DemoMetricRow = {
  businessDirection: string;
  definition: string;
  domain: string;
  id: string;
  isDraft?: boolean;
  key: string;
  l1: string;
  l2: string;
  l3: string;
  name: string;
  owner: string;
  read: string;
  sql: string;
  updated: string;
  value: string;
  valueType: MetricValueType;
  write: string;
};
type DemoMetricAuditLog = {
  actor: string;
  at: string;
  id: string;
  metricName: string;
  reason: string;
  source: MetricUpdateSource | "manual";
  type: "access_key" | "create" | "definition" | "delete" | "hierarchy" | "value";
};
type DemoMetricAccessKey = {
  created: string;
  email: string;
  fingerprint: string;
  id: string;
  lastUsed: string;
  name: string;
  scopes: MetricAccessKeyScope[];
};
type DemoMetricSet = {
  admin: string;
  id: string;
  name: string;
  owner: string;
  rowIds: string[];
};
const metricValueTypeOptions: MetricValueType[] = ["number", "percent", "string", "compact_number", "currency"];
type DemoMetricTreeNode = {
  children: DemoMetricTreeNode[];
  key: string;
  label: string;
  level: "L1" | "L2";
  rows: DemoMetricRow[];
};

const demoMetricRows: DemoMetricRow[] = [
  metricRow("mau", "App Growth", "MAU", "", "", "MAU", "", "compact_number", "App", "Monthly active users across ShopeePay App.", "COUNT(DISTINCT user_id)"),
  metricRow("mtu", "App Growth", "MTU", "", "", "MTU", "", "compact_number", "App", "Monthly transacting users in App.", "COUNT(DISTINCT user_id) WHERE tx_count > 0"),
  metricRow("monthly-installs", "App Growth", "App Monthly Installs", "", "", "App Monthly Installs", "", "compact_number", "App", "Monthly completed app installs.", "COUNT(*) FROM installs"),
  metricRow("app-mtu-mau", "App Growth", "App MTU/MAU %", "", "", "App MTU/MAU %", "", "percent", "App", "MTU divided by MAU.", "mtu / mau"),
  metricRow("app-mtu-spp-mtu", "App Growth", "App MTU/SPP MTU %", "", "", "App MTU/SPP MTU %", "", "percent", "App", "App MTU contribution to total SPP MTU.", "app_mtu / spp_mtu"),
  metricRow("app-mau-retention", "App Growth", "App MAU Retention", "", "", "App MAU Retention", "", "percent", "App", "MAU retained from previous period.", "retained_mau / prior_mau"),
  metricRow("app-mtu-retention", "App Growth", "App MTU Retention", "", "", "App MTU Retention", "", "percent", "App", "MTU retained from previous period.", "retained_mtu / prior_mtu"),
  metricRow("dau", "App Growth", "DAU", "", "", "DAU", "", "compact_number", "App", "Daily active users.", "COUNT(DISTINCT user_id)"),
  metricRow("dtu", "App Growth", "DTU", "", "", "DTU", "", "compact_number", "App", "Daily transacting users.", "COUNT(DISTINCT user_id) WHERE tx_count > 0"),
  metricRow("dau-dtu", "App Growth", "DAU/DTU %", "", "", "DAU/DTU %", "", "percent", "App", "DTU divided by DAU.", "dtu / dau"),
  metricRow("dau-mau", "App Growth", "DAU/MAU %", "", "", "DAU/MAU %", "", "percent", "App", "DAU divided by MAU.", "dau / mau"),
  metricRow("total-mtu", "Overall Growth", "Overall SPP MTU", "Total MTU", "", "Total MTU", "", "compact_number", "Overall", "Total monthly transacting users.", "COUNT(DISTINCT user_id)"),
  metricRow("off-eco-p2m-mtu", "Overall Growth", "Overall SPP MTU", "Off eco P2M MTU", "", "Off eco P2M MTU", "", "compact_number", "P2M", "Off-ecosystem P2M MTU.", "COUNT(DISTINCT user_id) WHERE channel='off_eco_p2m'"),
  metricRow("total-mtu-share", "Overall Growth", "Overall SPP MTU", "% of total MTU", "", "% of total MTU", "", "percent", "P2M", "Off-eco P2M MTU as share of total MTU.", "off_eco_p2m_mtu / total_mtu"),
  metricRow("monee-buyer-adoption", "Overall Growth", "Monee MP Buyer Adoption", "", "", "Monee MP Buyer Adoption", "", "percent", "Monee", "Monee marketplace buyer adoption.", "monee_mp_buyers / mp_buyers"),
  metricRow("spl-spp-seabank-adoption", "Overall Growth", "SPL/SPP/SeaBank MP Buyer Adoption", "", "", "SPL/SPP/SeaBank MP Buyer Adoption", "", "percent", "Financial Services", "Cross-product buyer adoption across SPL, SPP, and SeaBank.", "cross_product_buyers / mp_buyers"),
  metricRow("monee-gmv-adoption", "Overall Growth", "Monee MP GMV Adoption", "", "", "Monee MP GMV Adoption", "", "percent", "Monee", "Monee marketplace GMV adoption.", "monee_mp_gmv / mp_gmv"),
  metricRow("cross-sale-mtu", "Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "Cross sale in % MTU", "", "Cross sale in % MTU", "", "percent", "DFS", "Cross-sell share in MTU.", "cross_sell_mtu / total_mtu"),
  metricRow("spl-tpv-adoption-p2m", "Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "SPL TPV Adoption in P2M", "", "SPL TPV Adoption in P2M", "", "percent", "SPL", "SPL TPV adoption in P2M.", "spl_tpv_p2m / p2m_tpv"),
  metricRow("kyced-mtu", "Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "KYC-ed % in MTU", "", "KYC-ed % in MTU", "", "percent", "KYC", "KYC-ed users as share of MTU.", "kyced_mtu / total_mtu"),
  metricRow("off-eco-p2m-adt", "Overall Growth", "P2M ADT - Offline and Online", "Off-eco P2M ADT", "", "Off-eco P2M ADT", "", "number", "P2M", "Off-ecosystem P2M average daily transactions.", "AVG(daily_txn) WHERE channel IN ('offline','online')"),
  metricRow("off-eco-p2m-adtpv", "Overall Growth", "P2M ADT - Offline and Online", "Off-eco P2M ADTPV", "", "Off-eco P2M ADTPV", "", "currency", "P2M", "Off-ecosystem P2M average daily TPV.", "SUM(tpv) WHERE channel IN ('offline','online')"),
  metricRow("gross-wallet-btf", "Cost Reduction", "Wallet & Overall Cost Optimisation", "Gross Wallet BTF as % of TPV", "", "Gross Wallet BTF as % of TPV", "", "percent", "Wallet", "Gross wallet BTF as share of TPV.", "gross_wallet_btf / tpv"),
  metricRow("net-wallet-btf", "Cost Reduction", "Wallet & Overall Cost Optimisation", "Net Wallet BTF as % of TPV", "", "Net Wallet BTF as % of TPV", "", "percent", "Wallet", "Net wallet BTF as share of TPV.", "net_wallet_btf / tpv"),
  metricRow("overall-inbound-btf", "Cost Reduction", "Wallet & Overall Cost Optimisation", "Overall Inbound BTF as % of TPV", "", "Overall Inbound BTF as % of TPV", "", "percent", "Wallet", "Overall inbound BTF as share of TPV.", "overall_inbound_btf / tpv"),
  metricRow("revenue", "ShopeePay PnL Overview", "Revenue", "", "", "Revenue", "", "currency", "PnL", "ShopeePay revenue for current operating month.", "SUM(revenue)"),
  metricRow("btf", "ShopeePay PnL Overview", "BTF", "", "", "BTF", "", "currency", "PnL", "Bank transfer fee amount.", "SUM(btf)")
];

const demoMetricAccessKeys: DemoMetricAccessKey[] = [
  {
    created: "2026-05-24",
    email: "qihang.feng@shopee.com",
    fingerprint: "SHA256:SPP7m8mJ2metricsRead",
    id: "metric-key-read",
    lastUsed: "Never",
    name: "Codex Metrics Read Key",
    scopes: ["metric:read", "metric_set:read"]
  }
];
const defaultMetricSetId = "spp-growth-pnl";
const defaultMetricSets: DemoMetricSet[] = [
  {
    admin: "qihang.feng@shopee.com",
    id: defaultMetricSetId,
    name: "ShopeePay Growth & PnL",
    owner: "ShopeePay",
    rowIds: demoMetricRows.map((row) => row.id)
  }
];
const defaultMetricSetDraft = {
  admin: "qihang.feng@shopee.com",
  name: "",
  owner: "ShopeePay"
};
const defaultMetricAccessKeyDraft = {
  accessMode: "read",
  email: "qihang.feng@shopee.com",
  name: "",
  publicKey: ""
};

function metricRow(
  id: string,
  businessDirection: string,
  l1: string,
  l2: string,
  l3: string,
  name: string,
  value: string,
  valueType: DemoMetricRow["valueType"],
  domain: string,
  definition: string,
  sql: string
): DemoMetricRow {
  return {
    businessDirection,
    definition: metricDefinitionText(definition),
    domain: demoDomainKey(domain),
    id,
    key: `spp_${id.replace(/-/g, "_")}`,
    l1,
    l2,
    l3,
    name,
    owner: "qihang.feng@shopee.com",
    read: "shopeepay-metrics-readers@shopee.com",
    sql,
    updated: "2026-05-24",
    value,
    valueType,
    write: "qihang.feng@shopee.com"
  };
}

function demoDomainKey(domain: string): string {
  const normalized = domain.trim().toLocaleLowerCase();
  if (["app", "monee", "overall"].includes(normalized)) return "acquire-services";
  if (["dfs", "financial services", "kyc", "p2m", "spl"].includes(normalized)) return "merchant-services";
  if (["pnl", "wallet"].includes(normalized)) return "payment-processing";
  return normalized || "payment-processing";
}

function splitListText(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function metricRowCanRead(row: DemoMetricRow, email: string): boolean {
  const normalizedEmail = email.trim().toLocaleLowerCase();
  const readAcl = splitListText(row.read).map((item) => item.toLocaleLowerCase());
  const writeAcl = splitListText(row.write).map((item) => item.toLocaleLowerCase());
  return readAcl.length === 0 || readAcl.includes(normalizedEmail) || writeAcl.includes(normalizedEmail);
}

function metricRowCanWrite(row: DemoMetricRow, email: string): boolean {
  const normalizedEmail = email.trim().toLocaleLowerCase();
  return splitListText(row.write).map((item) => item.toLocaleLowerCase()).includes(normalizedEmail);
}

function shouldUseMetricsApi(): boolean {
  return import.meta.env.MODE !== "test" && typeof fetch === "function";
}

function metricSetToDemo(metricSet: MetricSet, tree?: MetricSetTree): DemoMetricSet {
  return {
    admin: metricSet.admin_emails.join(", "),
    id: metricSet.id,
    name: metricSet.name,
    owner: metricSet.product_line_key,
    rowIds: tree ? tree.items.map((item) => item.metric_id) : []
  };
}

function metricRowsFromTree(tree: MetricSetTree): DemoMetricRow[] {
  const metricsById = new Map(tree.metrics.map((metric) => [metric.id, metric]));
  for (const item of tree.items) {
    if (item.metric) metricsById.set(item.metric.id, item.metric);
  }
  const itemByMetricId = new Map(tree.items.map((item) => [item.metric_id, item]));
  return [...tree.items]
    .sort((left, right) => left.sort_order - right.sort_order)
    .map((item) => {
      const metric = metricsById.get(item.metric_id);
      if (!metric) return undefined;
      const displayName = metricItemDisplayName(item, metric);
      const parentItem = item.parent_metric_id ? itemByMetricId.get(item.parent_metric_id) : undefined;
      const parentMetric = parentItem ? metricsById.get(parentItem.metric_id) : undefined;
      const grandParentItem = parentItem?.parent_metric_id ? itemByMetricId.get(parentItem.parent_metric_id) : undefined;
      const grandParentMetric = grandParentItem ? metricsById.get(grandParentItem.metric_id) : undefined;
      const l1 =
        item.level === "L1"
          ? displayName
          : grandParentItem && grandParentMetric
            ? metricItemDisplayName(grandParentItem, grandParentMetric)
            : parentItem && parentMetric
              ? metricItemDisplayName(parentItem, parentMetric)
              : "";
      const l2 =
        item.level === "L2"
          ? displayName
          : item.level === "L3" && parentItem && parentMetric
            ? metricItemDisplayName(parentItem, parentMetric)
            : "";
      const l3 = item.level === "L3" ? displayName : "";
      return {
        businessDirection: item.rollup_note || metricBusinessDirection(metric),
        definition: metricDefinitionText(metric.definition_text),
        domain: metric.domains.join(", "),
        id: metric.id,
        key: metric.key,
        l1,
        l2,
        l3,
        name: metric.name,
        owner: metric.created_by,
        read: metric.read_acl.join(", "),
        sql: metric.definition_sql,
        updated: formatMetricDate(metric.updated_at),
        value: metric.current_value,
        valueType: metric.value_type,
        write: metric.write_acl.join(", ")
      } satisfies DemoMetricRow;
    })
    .filter((row): row is DemoMetricRow => Boolean(row));
}

function metricItemDisplayName(item: { display_name_override: string }, metric: Metric): string {
  return item.display_name_override.trim() || metric.name;
}

function metricBusinessDirection(metric: Metric): string {
  const match = /^Business direction:\s*([^.]+)\./i.exec(metric.definition_text);
  return match?.[1]?.trim() ?? "";
}

function metricDefinitionText(definition: string): string {
  return definition.replace(/^Business direction:\s*[^.]+\.\s*/i, "");
}

function metricAccessKeyToDemo(key: MetricAccessKey): DemoMetricAccessKey {
  return {
    created: formatMetricDate(key.created_at),
    email: key.email,
    fingerprint: key.fingerprint,
    id: key.id,
    lastUsed: key.last_used_at ? formatMetricDate(key.last_used_at) : "Never",
    name: key.name,
    scopes: key.scopes
  };
}

function metricUpdatesToDemo(updates: MetricUpdate[], metricNames: Map<string, string>): DemoMetricAuditLog[] {
  return updates.map((update) => ({
    actor: update.actor_email,
    at: update.changed_at,
    id: update.id,
    metricName: metricNames.get(update.metric_id) ?? update.metric_id,
    reason: update.reason || update.update_type,
    source: update.source,
    type: metricAuditType(update.update_type)
  }));
}

function metricAuditType(type: MetricUpdate["update_type"]): DemoMetricAuditLog["type"] {
  if (type === "value") return "value";
  if (type === "hierarchy") return "hierarchy";
  if (type === "status") return "delete";
  return "definition";
}

function metricRowLevel(row: DemoMetricRow): "L1" | "L2" | "L3" {
  if (row.l3.trim()) return "L3";
  if (row.l2.trim()) return "L2";
  return "L1";
}

function metricRowDisplayName(row: DemoMetricRow): string {
  return row.l3.trim() || row.l2.trim() || row.l1.trim() || row.name.trim();
}

function metricRowKey(row: DemoMetricRow): string {
  return row.key.trim() || metricSlug(row.name || metricRowDisplayName(row));
}

function metricSlug(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase()
    .replace(/%/g, " pct ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

function metricRowToMetricInput(row: DemoMetricRow, productLineKey: string, actorEmail: string) {
  return {
    product_line_key: productLineKey,
    key: metricRowKey(row),
    name: row.name.trim() || metricRowDisplayName(row),
    definition_text: row.definition.trim(),
    definition_sql: row.sql.trim(),
    value_type: row.valueType,
    domains: splitListText(row.domain),
    read_acl: splitListText(row.read),
    write_acl: splitListText(row.write),
    actor_email: actorEmail,
    reason: "Metric definition saved from Merge Portal",
    source: "ui" as const
  };
}

function metricSetItemsFromRows(rows: DemoMetricRow[]): MetricSetItemInput[] {
  return rows.map((row, index) => ({
    metric_id: row.id,
    level: metricRowLevel(row),
    parent_metric_id: findParentMetricId(row, rows),
    sort_order: index + 1,
    display_name_override: metricRowDisplayName(row),
    rollup_note: row.businessDirection.trim()
  }));
}

function findParentMetricId(row: DemoMetricRow, rows: DemoMetricRow[]): string | undefined {
  const l1 = row.l1.trim().toLocaleLowerCase();
  const l2 = row.l2.trim().toLocaleLowerCase();
  if (metricRowLevel(row) === "L2") {
    return rows.find((candidate) => candidate.id !== row.id && candidate.l1.trim().toLocaleLowerCase() === l1 && !candidate.l2.trim() && !candidate.l3.trim())?.id;
  }
  if (metricRowLevel(row) === "L3") {
    return rows.find(
      (candidate) =>
        candidate.id !== row.id &&
        candidate.l1.trim().toLocaleLowerCase() === l1 &&
        candidate.l2.trim().toLocaleLowerCase() === l2 &&
        !candidate.l3.trim()
    )?.id;
  }
  return undefined;
}

function metricTreeFolderKey(level: "L1" | "L2", labels: string[]): string {
  const normalizedLabels = labels.map((label) => metricSlug(label) || "untitled").join("/");
  return `metric-tree-${level.toLocaleLowerCase()}-${normalizedLabels}`;
}

function metricTreeFallbackLabel(level: "L1" | "L2"): string {
  return `Unassigned ${level}`;
}

function buildMetricTree(rows: DemoMetricRow[]): DemoMetricTreeNode[] {
  const l1Nodes: DemoMetricTreeNode[] = [];
  const l1ByLabel = new Map<string, DemoMetricTreeNode>();

  function getL1Node(row: DemoMetricRow): DemoMetricTreeNode {
    const label = row.l1.trim() || metricTreeFallbackLabel("L1");
    const identity = label.toLocaleLowerCase();
    let node = l1ByLabel.get(identity);
    if (!node) {
      node = { children: [], key: metricTreeFolderKey("L1", [label]), label, level: "L1", rows: [] };
      l1ByLabel.set(identity, node);
      l1Nodes.push(node);
    }
    return node;
  }

  function getL2Node(parent: DemoMetricTreeNode, row: DemoMetricRow): DemoMetricTreeNode {
    const label = row.l2.trim() || metricTreeFallbackLabel("L2");
    const identity = label.toLocaleLowerCase();
    let node = parent.children.find((candidate) => candidate.label.toLocaleLowerCase() === identity);
    if (!node) {
      node = { children: [], key: metricTreeFolderKey("L2", [parent.label, label]), label, level: "L2", rows: [] };
      parent.children.push(node);
    }
    return node;
  }

  rows.forEach((row) => {
    const l1Node = getL1Node(row);
    if (row.l2.trim()) {
      getL2Node(l1Node, row).rows.push(row);
      return;
    }
    l1Node.rows.push(row);
  });

  return l1Nodes;
}

function metricTreeNodeMetricCount(node: DemoMetricTreeNode): number {
  return node.rows.length + node.children.reduce((total, child) => total + metricTreeNodeMetricCount(child), 0);
}

function MetricTreeNodeEditor({
  collapsedKeys,
  domainOptions,
  forceExpanded,
  node,
  onDelete,
  onSave,
  onToggle,
  onUpdate,
  t,
  depth
}: {
  collapsedKeys: Set<string>;
  domainOptions: { key: string; name: string }[];
  forceExpanded: boolean;
  node: DemoMetricTreeNode;
  onDelete: (row: DemoMetricRow) => void;
  onSave: (row: DemoMetricRow) => void;
  onToggle: (key: string) => void;
  onUpdate: (id: string, patch: Partial<DemoMetricRow>) => void;
  t: TFunction;
  depth: number;
}) {
  const expanded = forceExpanded || !collapsedKeys.has(node.key);
  const metricCount = metricTreeNodeMetricCount(node);

  return (
    <div className="metric-tree-node" style={{ "--metric-tree-depth": depth } as CSSProperties}>
      <div aria-expanded={expanded} aria-label={`${node.level} ${node.label}`} className="metric-tree-folder" role="treeitem">
        <button
          aria-label={`${expanded ? "Collapse" : "Expand"} ${node.level} ${node.label}`}
          className="metric-tree-toggle"
          onClick={() => onToggle(node.key)}
          type="button"
        >
          {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </button>
        <Database size={16} />
        <span className="metric-tree-level">{node.level}</span>
        <strong>{node.label}</strong>
        <span className="metric-tree-count">{metricCount}</span>
      </div>
      {expanded ? (
        <div className="metric-tree-children" role="group">
          {node.rows.map((row) => (
            <MetricTreeRowEditor
              depth={depth + 1}
              domainOptions={domainOptions}
              key={row.id}
              onDelete={onDelete}
              onSave={onSave}
              onUpdate={onUpdate}
              row={row}
              t={t}
            />
          ))}
          {node.children.map((child) => (
            <MetricTreeNodeEditor
              collapsedKeys={collapsedKeys}
              depth={depth + 1}
              domainOptions={domainOptions}
              forceExpanded={forceExpanded}
              key={child.key}
              node={child}
              onDelete={onDelete}
              onSave={onSave}
              onToggle={onToggle}
              onUpdate={onUpdate}
              t={t}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function MetricTreeRowEditor({
  depth,
  domainOptions,
  onDelete,
  onSave,
  onUpdate,
  row,
  t
}: {
  depth: number;
  domainOptions: { key: string; name: string }[];
  onDelete: (row: DemoMetricRow) => void;
  onSave: (row: DemoMetricRow) => void;
  onUpdate: (id: string, patch: Partial<DemoMetricRow>) => void;
  row: DemoMetricRow;
  t: TFunction;
}) {
  return (
    <article
      aria-label={`${t("metrics.meta.title")} ${metricRowDisplayName(row)}`}
      className="metric-tree-row"
      role="treeitem"
      style={{ "--metric-tree-depth": depth } as CSSProperties}
    >
      <header className="metric-tree-row-head">
        <div>
          <Database size={16} />
          <strong>{row.name}</strong>
          <code>{row.key}</code>
        </div>
        <span className="metric-type-pill">{row.valueType}</span>
        <span className="metric-tree-updated">{t("metrics.table.updated")}: {row.updated}</span>
        <div className="metric-row-actions">
          <button aria-label={`Save ${row.name}`} className="icon-button" onClick={() => onSave(row)} type="button">
            <Save size={14} />
          </button>
          <button aria-label={`Delete ${row.name}`} className="icon-danger-button" onClick={() => onDelete(row)} type="button">
            <Trash2 size={14} />
          </button>
        </div>
      </header>
      <div className="metric-tree-row-grid">
        <label>
          <span>{t("metrics.table.metric")}</span>
          <input aria-label={`${row.name} name`} className="metric-cell-input strong" onChange={(event) => onUpdate(row.id, { name: event.target.value })} value={row.name} />
        </label>
        <label>
          <span>{t("metrics.table.key")}</span>
          <input aria-label={`${row.name} key`} className="metric-cell-input" onChange={(event) => onUpdate(row.id, { key: event.target.value })} value={row.key} />
        </label>
        <label>
          <span>{t("metrics.table.type")}</span>
          <select
            aria-label={`${row.name} value type`}
            className="metric-cell-input"
            onChange={(event) => onUpdate(row.id, { valueType: event.currentTarget.value as MetricValueType })}
            value={row.valueType}
          >
            {metricValueTypeOptions.map((valueType) => <option key={valueType} value={valueType}>{valueType}</option>)}
          </select>
        </label>
        <label>
          <span>{t("metrics.table.domain")}</span>
          <select
            aria-label={`${row.name} domains`}
            className="metric-cell-input"
            multiple
            onChange={(event) =>
              onUpdate(row.id, {
                domain: Array.from(event.currentTarget.selectedOptions).map((option) => option.value).join(", ")
              })
            }
            value={splitListText(row.domain)}
          >
            {domainOptions.map((domain) => <option key={domain.key} value={domain.key}>{domain.name}</option>)}
          </select>
        </label>
        <label>
          <span>{t("metrics.table.readAcl")}</span>
          <input aria-label={`${row.name} read ACL`} className="metric-cell-input" onChange={(event) => onUpdate(row.id, { read: event.target.value })} value={row.read} />
        </label>
        <label>
          <span>{t("metrics.table.writeAcl")}</span>
          <input aria-label={`${row.name} write ACL`} className="metric-cell-input" onChange={(event) => onUpdate(row.id, { write: event.target.value })} value={row.write} />
        </label>
        <label className="metric-tree-wide-field">
          <span>{t("metrics.table.definition")}</span>
          <textarea aria-label={`${row.name} definition`} className="metric-cell-input metric-definition-textarea" onChange={(event) => onUpdate(row.id, { definition: event.target.value })} value={row.definition} />
        </label>
        <label className="metric-tree-wide-field">
          <span>{t("metrics.table.sql")}</span>
          <textarea aria-label={`${row.name} SQL`} className="metric-cell-input metric-sql-textarea" onChange={(event) => onUpdate(row.id, { sql: event.target.value })} value={row.sql} />
        </label>
      </div>
    </article>
  );
}

function formatMetricDate(value: string): string {
  if (!value) return "";
  return value.slice(0, 10);
}

function MetricsManagementEntrySurface({
  authUser,
  domains,
  productLine,
  t
}: {
  authUser: AuthUser | null;
  domains: TopicGroup[];
  productLine: ProductLine;
  t: TFunction;
}) {
  const [activeTab, setActiveTab] = useState<MetricsProductTab>("sets");
  const [rows, setRows] = useState<DemoMetricRow[]>(demoMetricRows);
  const [metricSets, setMetricSets] = useState<DemoMetricSet[]>(defaultMetricSets);
  const [selectedMetricSetId, setSelectedMetricSetId] = useState(defaultMetricSetId);
  const [createMetricSetOpen, setCreateMetricSetOpen] = useState(false);
  const [metricSetDraft, setMetricSetDraft] = useState(defaultMetricSetDraft);
  const [createAccessKeyOpen, setCreateAccessKeyOpen] = useState(false);
  const [accessKeyDraft, setAccessKeyDraft] = useState(defaultMetricAccessKeyDraft);
  const [metricNotice, setMetricNotice] = useState("");
  const [query, setQuery] = useState("");
  const [keys, setKeys] = useState<DemoMetricAccessKey[]>(demoMetricAccessKeys);
  const [auditLogs, setAuditLogs] = useState<DemoMetricAuditLog[]>([]);
  const [dirty, setDirty] = useState(false);
  const [metricsApiReady, setMetricsApiReady] = useState(false);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const currentUserEmail = authUser?.email ?? productLine.superAdminEmail;
  const domainOptions = useMemo(
    () => domains.filter((domain) => domain.level === "L1").map((domain) => ({ key: domain.key, name: domain.name })),
    [domains]
  );
  const selectedMetricSet =
    metricSets.find((metricSet) => metricSet.id === selectedMetricSetId) ??
    metricSets[0] ?? {
      admin: "",
      id: "",
      name: "",
      owner: productLine.name,
      rowIds: []
    };
  const selectedRows = useMemo(() => {
    const allowedIds = new Set(selectedMetricSet.rowIds);
    return rows.filter((row) => allowedIds.has(row.id));
  }, [rows, selectedMetricSet]);

  const visibleRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return selectedRows;
    return selectedRows.filter((row) =>
      [row.businessDirection, row.l1, row.l2, row.l3, row.name, row.key, row.domain, row.value, row.definition]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [query, selectedRows]);

  const readableRows = useMemo(() => visibleRows.filter((row) => metricRowCanRead(row, currentUserEmail)), [currentUserEmail, visibleRows]);
  const metricTree = useMemo(() => buildMetricTree(visibleRows), [visibleRows]);
  const [collapsedMetricTreeKeys, setCollapsedMetricTreeKeys] = useState<Set<string>>(() => new Set());
  const forceExpandedMetricTree = query.trim().length > 0;

  useEffect(() => {
    setCollapsedMetricTreeKeys(new Set());
  }, [selectedMetricSetId]);

  function toggleMetricTreeNode(key: string) {
    setCollapsedMetricTreeKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  async function reloadMetricsWorkspace(options: { keepNotice?: boolean } = {}) {
    if (!shouldUseMetricsApi()) return;
    setMetricsLoading(true);
    try {
      const nextSets = await loadMetricSets(currentUserEmail, { product_line_key: productLine.name, status: "active" });
      const trees = await Promise.all(nextSets.map((metricSet) => loadMetricSetTree(currentUserEmail, metricSet.id)));
      const nextRows = trees.flatMap(metricRowsFromTree);
      const metricNames = new Map(nextRows.map((row) => [row.id, row.name]));
      const nextKeys = await loadMetricAccessKeys(currentUserEmail, { include_revoked: true });
      const nextAuditLog = await loadMetricAuditLog(currentUserEmail);
      setMetricSets(trees.map((tree) => metricSetToDemo(tree.metric_set, tree)));
      setRows(nextRows);
      setSelectedMetricSetId((current) => (trees.some((tree) => tree.metric_set.id === current) ? current : trees[0]?.metric_set.id ?? ""));
      setKeys(nextKeys.map(metricAccessKeyToDemo));
      setAuditLogs(metricUpdatesToDemo(nextAuditLog, metricNames));
      setDirty(false);
      setMetricsApiReady(true);
      if (!options.keepNotice) setMetricNotice("");
    } catch (error) {
      setMetricsApiReady(false);
      setMetricNotice(error instanceof Error ? `Metrics API unavailable: ${error.message}` : "Metrics API unavailable");
    } finally {
      setMetricsLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    if (!shouldUseMetricsApi()) return undefined;
    setMetricsLoading(true);
    Promise.resolve()
      .then(async () => {
        const nextSets = await loadMetricSets(currentUserEmail, { product_line_key: productLine.name, status: "active" });
        const trees = await Promise.all(nextSets.map((metricSet) => loadMetricSetTree(currentUserEmail, metricSet.id)));
        const nextRows = trees.flatMap(metricRowsFromTree);
        const metricNames = new Map(nextRows.map((row) => [row.id, row.name]));
        const nextKeys = await loadMetricAccessKeys(currentUserEmail, { include_revoked: true });
        const nextAuditLog = await loadMetricAuditLog(currentUserEmail);
        if (cancelled) return;
        setMetricSets(trees.map((tree) => metricSetToDemo(tree.metric_set, tree)));
        setRows(nextRows);
        setSelectedMetricSetId((current) => (trees.some((tree) => tree.metric_set.id === current) ? current : trees[0]?.metric_set.id ?? ""));
        setKeys(nextKeys.map(metricAccessKeyToDemo));
        setAuditLogs(metricUpdatesToDemo(nextAuditLog, metricNames));
        setDirty(false);
        setMetricsApiReady(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setMetricsApiReady(false);
        setMetricNotice(error instanceof Error ? `Metrics API unavailable: ${error.message}` : "Metrics API unavailable");
      })
      .finally(() => {
        if (!cancelled) setMetricsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentUserEmail, productLine.name]);

  function recordMetricAudit(input: {
    metadata?: Record<string, unknown>;
    objectId: string;
    objectType: string;
    targetName: string;
    type: DemoMetricAuditLog["type"];
    reason: string;
  }) {
    const occurredAt = new Date().toISOString();
    setAuditLogs((current) => [
      {
        actor: currentUserEmail,
        at: occurredAt,
        id: `metric-audit-${Date.now()}-${input.objectId}`,
        metricName: input.targetName,
        reason: input.reason,
        source: "manual",
        type: input.type
      },
      ...current
    ]);
    recordPortalEvent({
      action: `metric.${input.type}`,
      actorEmail: currentUserEmail,
      category: "metric",
      level: "info",
      objectId: input.objectId,
      objectType: input.objectType,
      productLineKey: productLine.key,
      result: "success",
      sourceSystem: "merge_portal",
      metadata: {
        reason: input.reason,
        targetName: input.targetName,
        ...input.metadata
      }
    });
  }

  function recordAudit(row: DemoMetricRow, type: DemoMetricAuditLog["type"], reason: string, metadata?: Record<string, unknown>) {
    recordMetricAudit({
      metadata,
      objectId: row.id,
      objectType: "metric",
      reason,
      targetName: row.name,
      type
    });
  }

  function updateMetricRowField(id: string, patch: Partial<DemoMetricRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch, updated: "Unsaved" } : row)));
    setDirty(true);
  }

  function validateMetricDefinition(row: DemoMetricRow): string {
    if (!row.name.trim()) return t("metrics.validation.nameRequired");
    if (!row.l1.trim() && (row.l2.trim() || row.l3.trim())) return t("metrics.validation.l1Required");
    if (!row.l2.trim() && row.l3.trim()) return t("metrics.validation.l2Required");
    if (!row.write.trim()) return t("metrics.validation.writeRequired");
    const validDomains = new Set(domainOptions.map((domain) => domain.key));
    const rowDomains = splitListText(row.domain);
    if (rowDomains.length === 0) return t("metrics.validation.domainRequired");
    if (rowDomains.some((domain) => !validDomains.has(domain))) return t("metrics.validation.domainInvalid");
    return "";
  }

  function validateHierarchyRows(nextRows: DemoMetricRow[]): string {
    const draft = nextRows.find((candidate) => candidate.isDraft);
    if (draft) return `Save metric definition first: ${draft.name}`;
    const missingParent = nextRows.find(
      (candidate) =>
        (metricRowLevel(candidate) === "L2" || metricRowLevel(candidate) === "L3") &&
        !findParentMetricId(candidate, nextRows)
    );
    if (missingParent) return `Missing parent row for ${missingParent.name}. Save the parent L1/L2 metric in this set first.`;
    return "";
  }

  async function saveMetricDefinition(row: DemoMetricRow) {
    const error = validateMetricDefinition(row);
    if (error) {
      setMetricNotice(error);
      return;
    }
    if (metricsApiReady) {
      try {
        const input = metricRowToMetricInput(row, productLine.name, currentUserEmail);
        const { product_line_key: _productLineKey, ...metricPatch } = input;
        const savedMetric = row.isDraft
          ? await createMetric(currentUserEmail, input)
          : await updateMetric(currentUserEmail, row.id, metricPatch);
        const nextRowsForHierarchy = selectedRows.map((candidate) =>
          candidate.id === row.id
            ? { ...candidate, id: savedMetric.id, key: savedMetric.key, isDraft: false, name: savedMetric.name }
            : candidate
        );
        const hierarchyError = validateHierarchyRows(nextRowsForHierarchy);
        if (hierarchyError) {
          setMetricNotice(hierarchyError);
          await reloadMetricsWorkspace({ keepNotice: true });
          return;
        }
        if (selectedMetricSet.id) {
          await saveMetricSetItems(currentUserEmail, selectedMetricSet.id, metricSetItemsFromRows(nextRowsForHierarchy));
        }
        setMetricNotice(t("metrics.validation.saved"));
        await reloadMetricsWorkspace({ keepNotice: true });
      } catch (apiError) {
        setMetricNotice(apiError instanceof Error ? apiError.message : t("metrics.validation.domainInvalid"));
      }
      return;
    }
    setRows((current) => current.map((candidate) => (candidate.id === row.id ? { ...candidate, updated: "2026-05-24" } : candidate)));
    setMetricNotice(t("metrics.validation.saved"));
    recordAudit(row, "definition", "Metric definition saved", {
      domain: row.domain,
      readAcl: row.read,
      writeAcl: row.write
    });
    setDirty(false);
  }

  async function deleteMetricRow(row: DemoMetricRow) {
    if (!window.confirm(t("metrics.confirm.deleteMetric"))) return;
    if (metricsApiReady && !row.isDraft) {
      try {
        await deleteMetric(currentUserEmail, row.id);
        setMetricNotice(t("metrics.validation.deleted"));
        await reloadMetricsWorkspace({ keepNotice: true });
      } catch (apiError) {
        setMetricNotice(apiError instanceof Error ? apiError.message : t("metrics.validation.domainInvalid"));
      }
      return;
    }
    setRows((current) => current.filter((candidate) => candidate.id !== row.id));
    setMetricSets((current) =>
      current.map((metricSet) => ({ ...metricSet, rowIds: metricSet.rowIds.filter((rowId) => rowId !== row.id) }))
    );
    setMetricNotice(t("metrics.validation.deleted"));
    recordAudit(row, "delete", "Metric deleted");
    setDirty(true);
  }

  async function deleteMetricSet(metricSet: DemoMetricSet) {
    if (!window.confirm(t("metrics.confirm.deleteMetricSet"))) return;
    if (metricsApiReady) {
      try {
        await deleteMetricSetRecord(currentUserEmail, metricSet.id);
        setMetricNotice(t("metrics.validation.setDeleted"));
        await reloadMetricsWorkspace({ keepNotice: true });
      } catch (apiError) {
        setMetricNotice(apiError instanceof Error ? apiError.message : t("metrics.validation.domainInvalid"));
      }
      return;
    }
    const nextMetricSets = metricSets.filter((candidate) => candidate.id !== metricSet.id);
    setMetricSets(nextMetricSets);
    if (metricSet.id === selectedMetricSetId) setSelectedMetricSetId(nextMetricSets[0]?.id ?? "");
    recordMetricAudit({
      metadata: {
        owner: metricSet.owner,
        rowCount: metricSet.rowIds.length
      },
      objectId: metricSet.id,
      objectType: "metric_set",
      reason: "Metric Set deleted",
      targetName: metricSet.name,
      type: "delete"
    });
    setMetricNotice(t("metrics.validation.setDeleted"));
    setDirty(true);
  }

  function updateMetricValue(row: DemoMetricRow, value: string) {
    updateMetricRowField(row.id, { value });
  }

  async function saveMetricValue(row: DemoMetricRow) {
    if (!metricRowCanWrite(row, currentUserEmail)) {
      setMetricNotice(t("metrics.validation.writeDenied"));
      return;
    }
    if (metricsApiReady && !row.isDraft) {
      try {
        await updateMetricValueRecord(currentUserEmail, row.id, {
          current_value: row.value,
          current_value_raw: row.value,
          reason: "Manual metric value update from Merge Portal",
          source: "ui"
        });
        setMetricNotice(t("metrics.validation.valueSaved"));
        await reloadMetricsWorkspace({ keepNotice: true });
      } catch (apiError) {
        setMetricNotice(apiError instanceof Error ? apiError.message : t("metrics.validation.writeDenied"));
      }
      return;
    }
    setRows((current) => current.map((candidate) => (candidate.id === row.id ? { ...candidate, updated: "2026-05-24" } : candidate)));
    setMetricNotice(t("metrics.validation.valueSaved"));
    recordAudit(row, "value", "Metric value updated");
    setDirty(false);
  }

  function addMetricRow() {
    const id = `new-metric-${Date.now()}`;
    const nextRow = metricRow(
      id,
      "Overall Growth",
      "New metric",
      "",
      "",
      "New metric",
      "0",
      "number",
      domainOptions[0]?.key ?? "",
      "Define the metric口径 before production use.",
      "-- SQL口径 to be added"
    );
    nextRow.isDraft = true;
    setRows((current) => [...current, nextRow]);
    setMetricSets((current) =>
      current.map((metricSet) =>
        metricSet.id === selectedMetricSetId ? { ...metricSet, rowIds: [...metricSet.rowIds, id] } : metricSet
      )
    );
    recordAudit(nextRow, "create", "Metric draft row added", { metricSetId: selectedMetricSetId });
    setDirty(true);
  }

  function openMetricSetCreateDialog() {
    setMetricSetDraft({
      admin: "qihang.feng@shopee.com",
      name: "",
      owner: productLine.name
    });
    setCreateMetricSetOpen(true);
  }

  async function createMetricSet() {
    const id = `metric-set-${Date.now()}`;
    const nextMetricSet: DemoMetricSet = {
      admin: metricSetDraft.admin.trim() || "qihang.feng@shopee.com",
      id,
      name: metricSetDraft.name.trim(),
      owner: metricSetDraft.owner.trim() || productLine.name,
      rowIds: []
    };
    if (!nextMetricSet.name) return;
    if (metricsApiReady) {
      try {
        await createMetricSetRecord(currentUserEmail, {
          product_line_key: productLine.name,
          key: metricSlug(nextMetricSet.name),
          name: nextMetricSet.name,
          description: `Owner: ${nextMetricSet.owner}`,
          admin_emails: splitListText(nextMetricSet.admin)
        });
        setCreateMetricSetOpen(false);
        setMetricSetDraft(defaultMetricSetDraft);
        setMetricNotice(t("metrics.createSet.created"));
        await reloadMetricsWorkspace({ keepNotice: true });
      } catch (apiError) {
        setMetricNotice(apiError instanceof Error ? apiError.message : t("metrics.validation.domainInvalid"));
      }
      return;
    }
    setMetricSets((current) => [...current, nextMetricSet]);
    setSelectedMetricSetId(id);
    setQuery("");
    setCreateMetricSetOpen(false);
    setMetricSetDraft(defaultMetricSetDraft);
    recordMetricAudit({
      metadata: {
        admin: nextMetricSet.admin,
        owner: nextMetricSet.owner
      },
      objectId: nextMetricSet.id,
      objectType: "metric_set",
      reason: "Metric Set created",
      targetName: nextMetricSet.name,
      type: "create"
    });
    setDirty(true);
  }

  function openAccessKeyCreateDialog() {
    setAccessKeyDraft({
      accessMode: "read",
      email: "qihang.feng@shopee.com",
      name: "",
      publicKey: ""
    });
    setCreateAccessKeyOpen(true);
  }

  async function createAccessKey() {
    const nextIndex = keys.length + 1;
    if (!accessKeyDraft.name.trim() || !accessKeyDraft.email.trim() || !accessKeyDraft.publicKey.trim()) return;
    const scopes: MetricAccessKeyScope[] =
      accessKeyDraft.accessMode === "write"
        ? ["metric:read", "metric:write", "metric_set:read", "metric_set:write"]
        : ["metric:read", "metric_set:read"];
    if (metricsApiReady) {
      try {
        await createMetricAccessKey(currentUserEmail, {
          email: accessKeyDraft.email.trim(),
          name: accessKeyDraft.name.trim(),
          public_key: accessKeyDraft.publicKey.trim(),
          scopes
        });
        setCreateAccessKeyOpen(false);
        setAccessKeyDraft(defaultMetricAccessKeyDraft);
        await reloadMetricsWorkspace();
      } catch (apiError) {
        setMetricNotice(apiError instanceof Error ? apiError.message : t("metrics.validation.domainInvalid"));
      }
      return;
    }
    const nextKey: DemoMetricAccessKey = {
      created: "2026-05-24",
      email: accessKeyDraft.email.trim(),
      fingerprint: `SHA256:SPPMetricKey${nextIndex}${accessKeyDraft.publicKey.trim().slice(-4)}`,
      id: `metric-key-${Date.now()}`,
      lastUsed: "Never",
      name: accessKeyDraft.name.trim(),
      scopes
    };
    setKeys((current) => [nextKey, ...current]);
    recordMetricAudit({
      metadata: {
        email: nextKey.email,
        fingerprint: nextKey.fingerprint,
        scopes: nextKey.scopes
      },
      objectId: nextKey.id,
      objectType: "metric_access_key",
      reason: "Metric access key created",
      targetName: nextKey.name,
      type: "access_key"
    });
    setCreateAccessKeyOpen(false);
    setAccessKeyDraft(defaultMetricAccessKeyDraft);
  }

  async function deleteAccessKey(id: string) {
    const deleted = keys.find((key) => key.id === id);
    if (metricsApiReady) {
      try {
        await revokeMetricAccessKey(currentUserEmail, id);
        await reloadMetricsWorkspace();
      } catch (apiError) {
        setMetricNotice(apiError instanceof Error ? apiError.message : t("metrics.validation.domainInvalid"));
      }
      return;
    }
    setKeys((current) => current.filter((key) => key.id !== id));
    if (deleted) {
      recordMetricAudit({
        metadata: {
          email: deleted.email,
          fingerprint: deleted.fingerprint,
          scopes: deleted.scopes
        },
        objectId: deleted.id,
        objectType: "metric_access_key",
        reason: "Metric access key deleted",
        targetName: deleted.name,
        type: "access_key"
      });
    }
  }

  async function saveMetricHierarchy() {
    const hierarchyError = validateHierarchyRows(selectedRows);
    if (hierarchyError) {
      setMetricNotice(hierarchyError);
      return;
    }
    if (metricsApiReady && selectedMetricSet.id) {
      try {
        await saveMetricSetItems(currentUserEmail, selectedMetricSet.id, metricSetItemsFromRows(selectedRows));
        setMetricNotice(t("metrics.validation.saved"));
        await reloadMetricsWorkspace({ keepNotice: true });
      } catch (apiError) {
        setMetricNotice(apiError instanceof Error ? apiError.message : t("metrics.validation.domainInvalid"));
      }
      return;
    }
    setDirty(false);
    recordMetricAudit({
      metadata: {
        metricSetId: selectedMetricSet.id,
        rowCount: selectedMetricSet.rowIds.length
      },
      objectId: selectedMetricSet.id || productLine.key,
      objectType: "metric_hierarchy",
      reason: "Metric hierarchy saved",
      targetName: selectedMetricSet.name || productLine.name,
      type: "hierarchy"
    });
  }

  function accessModeLabel(scopes: string[]) {
    return scopes.includes("metric:write") || scopes.includes("metric_set:write") ? t("metrics.keys.modeReadWrite") : t("metrics.keys.modeReadOnly");
  }

  return (
    <section className="metrics-product-surface" aria-label={t("metrics.surface.aria")}>
      <header className="metrics-workspace-hero">
        <div>
          <p className="eyebrow">{productLine.name} / Metrics</p>
          <h2>{t("metrics.entry.title")}</h2>
          <p>{t("metrics.product.description")}</p>
        </div>
        <div className="metrics-workspace-summary">
          <span><strong>{selectedRows.length}</strong>{t("metrics.summary.metrics")}</span>
          <span><strong>{metricSets.length}</strong>{t("metrics.summary.sets")}</span>
          <span className={dirty ? "dirty" : ""}>{metricsLoading ? "Syncing" : dirty ? t("metrics.summary.unsaved") : t("metrics.summary.saved")}</span>
        </div>
      </header>

      <div className="metrics-product-tabs" role="tablist" aria-label="Metrics sections">
        {[
          ["sets", t("metrics.tab.sets")],
          ["values", t("metrics.tab.values")],
          ["keys", t("metrics.tab.keys")],
          ["audit", t("metrics.tab.audit")]
        ].map(([tab, label]) => (
          <button
            aria-selected={activeTab === tab}
            className={activeTab === tab ? "active" : ""}
            key={tab}
            onClick={() => setActiveTab(tab as MetricsProductTab)}
            role="tab"
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {metricNotice ? <div className="metrics-inline-notice">{metricNotice}</div> : null}

      {activeTab === "sets" ? (
        <div className="metrics-management-layout">
          <aside className="metric-set-sidebar">
            {metricSets.map((metricSet) => (
              <div
                className={`metric-set-card ${metricSet.id === selectedMetricSetId ? "active" : ""}`}
                key={metricSet.id}
              >
                <button
                  className="metric-set-select"
                  onClick={() => setSelectedMetricSetId(metricSet.id)}
                  type="button"
                >
                  <span>{t("metrics.set.owner")}: {metricSet.owner}</span>
                  <h3>{metricSet.name}</h3>
                  <p>{t("metrics.set.admin")}: {metricSet.admin}</p>
                  <div className="metric-set-stats">
                    <strong>{metricSet.rowIds.length}</strong>
                    <span>L1 / L2 / L3</span>
                  </div>
                </button>
                <button
                  aria-label={`Delete metric set ${metricSet.name}`}
                  className="metric-set-delete"
                  onClick={() => deleteMetricSet(metricSet)}
                  type="button"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <button className="secondary-button" onClick={openMetricSetCreateDialog} type="button">
              <Plus size={14} />
              {t("metrics.action.createSet")}
            </button>
          </aside>

          <main className="metrics-table-panel">
            <div className="metrics-toolbar">
              <label className="metrics-search">
                <Search size={15} />
                <input
                  aria-label={t("metrics.search")}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("metrics.search")}
                  value={query}
                />
              </label>
              <button className="secondary-button" onClick={addMetricRow} type="button">
                <Plus size={14} />
                {t("metrics.action.addRow")}
              </button>
              <button className="primary-button" disabled={!dirty} onClick={saveMetricHierarchy} type="button">
                <Save size={14} />
                {t("metrics.action.saveHierarchy")}
              </button>
            </div>

            <div className="metrics-tree-wrap">
              {metricTree.length > 0 ? (
                <div aria-label="ShopeePay metrics hierarchy" className="metrics-hierarchy-tree" role="tree">
                  {metricTree.map((node) => (
                    <MetricTreeNodeEditor
                      collapsedKeys={collapsedMetricTreeKeys}
                      depth={0}
                      domainOptions={domainOptions}
                      forceExpanded={forceExpandedMetricTree}
                      key={node.key}
                      node={node}
                      onDelete={deleteMetricRow}
                      onSave={saveMetricDefinition}
                      onToggle={toggleMetricTreeNode}
                      onUpdate={updateMetricRowField}
                      t={t}
                    />
                  ))}
                </div>
              ) : (
                <div className="metrics-empty-row">{t("metrics.emptySet")}</div>
              )}
            </div>
          </main>
        </div>
      ) : activeTab === "values" ? (
        <section className="metrics-registry-panel">
          <div className="metrics-toolbar">
            <h3>{t("metrics.values.title")}</h3>
            <label className="metrics-search">
              <Search size={15} />
              <input aria-label={t("metrics.search")} onChange={(event) => setQuery(event.target.value)} placeholder={t("metrics.search")} value={query} />
            </label>
          </div>
          <div className="metrics-registry-list">
            {readableRows.map((row) => (
              <article className="metric-definition-card" key={row.id}>
                <div>
                  <strong>{row.name}</strong>
                  <code>{row.key}</code>
                </div>
                <p>{row.definition}</p>
                <div className="metric-value-editor">
                  <label>
                    <span>{t("metrics.values.current")}</span>
                    <input
                      aria-label={`${row.name} current value`}
                      disabled={!metricRowCanWrite(row, currentUserEmail)}
                      onChange={(event) => updateMetricValue(row, event.target.value)}
                      placeholder={t("metrics.values.notSet")}
                      value={row.value}
                    />
                  </label>
                  <button
                    className="secondary-button"
                    disabled={!metricRowCanWrite(row, currentUserEmail)}
                    onClick={() => saveMetricValue(row)}
                    type="button"
                  >
                    <Save size={14} />
                    {t("metrics.values.save")}
                  </button>
                </div>
                <span>{row.domain} · {metricRowCanWrite(row, currentUserEmail) ? t("metrics.values.canWrite") : t("metrics.values.readOnly")}</span>
              </article>
            ))}
          </div>
        </section>
      ) : activeTab === "audit" ? (
        <section className="metrics-registry-panel">
          <div className="metrics-toolbar">
            <h3>{t("metrics.audit.title")}</h3>
            <span className="metric-table-count">{auditLogs.length}</span>
          </div>
          <div className="metrics-registry-list">
            {auditLogs.length > 0 ? auditLogs.map((log) => (
              <article className="metric-definition-card" key={log.id}>
                <div>
                  <strong>{log.metricName}</strong>
                  <span className="metric-type-pill">{log.type}</span>
                </div>
                <p>{log.reason}</p>
                <span>{log.actor} · {log.source} · {log.at}</span>
              </article>
            )) : (
              <div className="metrics-empty-audit">{t("metrics.audit.empty")}</div>
            )}
          </div>
        </section>
      ) : (
        <section className="metrics-keys-panel">
          <header className="metric-keys-github-header">
            <div>
              <h2>{t("metrics.keys.title")}</h2>
              <p>{t("metrics.keys.description")}</p>
            </div>
            <button className="github-green-button" onClick={openAccessKeyCreateDialog} type="button">
              <Plus size={14} />
              {t("metrics.keys.create")}
            </button>
          </header>
          <div className="metric-authentication-heading">
            <h3>{t("metrics.keys.authentication")}</h3>
          </div>
          <div className="metric-ssh-key-list">
            {keys.map((key) => (
              <article className="metric-ssh-key-row" key={key.id}>
                <div className="metric-ssh-key-icon" aria-hidden="true">
                  <KeyRound size={34} />
                  <span>SSH</span>
                </div>
                <div className="metric-ssh-key-main">
                  <strong>{key.name}</strong>
                  <code>{key.fingerprint}</code>
                  <p>{key.email}</p>
                  <small>
                    {t("metrics.keys.created")}: {key.created}
                    <span> · </span>
                    <span className={key.lastUsed === "Never" ? "" : "metric-key-last-used"}>{t("metrics.keys.lastUsed")}: {key.lastUsed}</span>
                    <span> - </span>
                    {accessModeLabel(key.scopes)}
                  </small>
                  <div className="metric-key-scopes">
                    {key.scopes.map((scope) => <span key={scope}>{scope}</span>)}
                  </div>
                </div>
                <button className="metric-key-delete-button" onClick={() => deleteAccessKey(key.id)} type="button">
                  <Trash2 size={14} />
                  {t("metrics.keys.delete")}
                </button>
              </article>
            ))}
          </div>
          <p className="metric-keys-help">{t("metrics.keys.help")}</p>
        </section>
      )}
      {createMetricSetOpen ? (
        <div className="confirm-dialog-backdrop">
          <form
            aria-labelledby="create-metric-set-title"
            aria-modal="true"
            className="confirm-dialog metric-set-create-dialog"
            onSubmit={(event) => {
              event.preventDefault();
              createMetricSet();
            }}
            role="dialog"
          >
            <h3 id="create-metric-set-title">{t("metrics.createSet.title")}</h3>
            <p>{t("metrics.createSet.description")}</p>
            <div className="metric-set-dialog-form">
              <label>
                <span>{t("metrics.createSet.name")}</span>
                <input
                  autoFocus
                  aria-label={t("metrics.createSet.name")}
                  onChange={(event) => setMetricSetDraft((current) => ({ ...current, name: event.target.value }))}
                  placeholder={t("metrics.createSet.namePlaceholder")}
                  value={metricSetDraft.name}
                />
              </label>
              <label>
                <span>{t("metrics.createSet.admin")}</span>
                <input
                  aria-label={t("metrics.createSet.admin")}
                  onChange={(event) => setMetricSetDraft((current) => ({ ...current, admin: event.target.value }))}
                  placeholder={t("metrics.createSet.adminPlaceholder")}
                  value={metricSetDraft.admin}
                />
              </label>
              <label>
                <span>{t("metrics.createSet.owner")}</span>
                <input
                  aria-label={t("metrics.createSet.owner")}
                  onChange={(event) => setMetricSetDraft((current) => ({ ...current, owner: event.target.value }))}
                  placeholder={t("metrics.createSet.ownerPlaceholder")}
                  value={metricSetDraft.owner}
                />
              </label>
            </div>
            <div className="confirm-dialog-actions">
              <button className="secondary-button" onClick={() => setCreateMetricSetOpen(false)} type="button">
                {t("admin.cancel")}
              </button>
              <button className="primary-button" disabled={!metricSetDraft.name.trim()} type="submit">
                {t("metrics.createSet.submit")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
      {createAccessKeyOpen ? (
        <div className="confirm-dialog-backdrop">
          <form
            aria-labelledby="create-access-key-title"
            aria-modal="true"
            className="confirm-dialog metric-set-create-dialog"
            onSubmit={(event) => {
              event.preventDefault();
              createAccessKey();
            }}
            role="dialog"
          >
            <h3 id="create-access-key-title">{t("metrics.keys.createTitle")}</h3>
            <p>{t("metrics.keys.createDescription")}</p>
            <div className="metric-set-dialog-form">
              <label>
                <span>{t("metrics.keys.keyName")}</span>
                <input
                  autoFocus
                  aria-label={t("metrics.keys.keyName")}
                  onChange={(event) => setAccessKeyDraft((current) => ({ ...current, name: event.target.value }))}
                  placeholder={t("metrics.keys.keyNamePlaceholder")}
                  value={accessKeyDraft.name}
                />
              </label>
              <label>
                <span>{t("metrics.keys.email")}</span>
                <input
                  aria-label={t("metrics.keys.email")}
                  onChange={(event) => setAccessKeyDraft((current) => ({ ...current, email: event.target.value }))}
                  placeholder="name@shopee.com"
                  value={accessKeyDraft.email}
                />
              </label>
              <label>
                <span>{t("metrics.keys.accessMode")}</span>
                <select
                  aria-label={t("metrics.keys.accessMode")}
                  onChange={(event) => setAccessKeyDraft((current) => ({ ...current, accessMode: event.target.value }))}
                  value={accessKeyDraft.accessMode}
                >
                  <option value="read">{t("metrics.keys.modeReadOnly")}</option>
                  <option value="write">{t("metrics.keys.modeReadWrite")}</option>
                </select>
              </label>
              <label className="wide-field">
                <span>{t("metrics.keys.publicKey")}</span>
                <textarea
                  aria-label={t("metrics.keys.publicKey")}
                  onChange={(event) => setAccessKeyDraft((current) => ({ ...current, publicKey: event.target.value }))}
                  placeholder="ssh-ed25519 AAAA..."
                  value={accessKeyDraft.publicKey}
                />
              </label>
            </div>
            <div className="confirm-dialog-actions">
              <button className="secondary-button" onClick={() => setCreateAccessKeyOpen(false)} type="button">
                {t("admin.cancel")}
              </button>
              <button
                className="primary-button"
                disabled={!accessKeyDraft.name.trim() || !accessKeyDraft.email.trim() || !accessKeyDraft.publicKey.trim()}
                type="submit"
              >
                {t("metrics.keys.create")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}

type DocsDocumentIcon = "manifesto" | "spa" | "portal" | "metrics" | "permissions" | "api" | "skill";
type LocalizedText = Record<LanguageCode, string>;
type DocsDocument = {
  audience: string;
  file: string;
  goal: LocalizedText;
  htmlFileName: string;
  icon: DocsDocumentIcon;
  key: string;
  sections: Array<{
    body?: LocalizedText | string;
    bullets?: Array<LocalizedText | string>;
    chips?: Array<LocalizedText | string>;
    code?: LocalizedText | string;
    title: LocalizedText | string;
  }>;
  title: LocalizedText;
  updateModel: string;
};
type DocsDocumentGroup = {
  docs: DocsDocument[];
  titleKey: I18nKey;
};

const docsDocumentGroups: DocsDocumentGroup[] = [
  {
    titleKey: "docs.group.vision",
    docs: [
      {
        key: "product-manifesto",
        title: {
          zh: "产品宣言",
          en: "Product Manifesto",
          id: "Manifesto Produk"
        },
        file: "docs/product-manifesto.md",
        htmlFileName: "product-manifesto.html",
        goal: {
          zh: "SPA、Merge Portal、指标管理和组织权限底座背后的产品运作模型。",
          en: "The operating model behind SPA, Merge Portal, Metrics Management, and the shared organization/permission backbone.",
          id: "Model operasi di balik SPA, Merge Portal, Metrics Management, dan fondasi organisasi/izin bersama."
        },
        audience: "Internal users, product owners, admins, and agent builders who need the shortest mental model for why these modules exist together.",
        updateModel: "Update when the product philosophy, module boundaries, Topic/Domain/Metric model, permission model, or SPA simplification direction changes.",
        icon: "manifesto",
        sections: [
          {
            title: {
              zh: "Product Soul",
              en: "Product Soul",
              id: "Product Soul"
            },
            body: {
              zh: "想法不该等到周五才被整理，知识不该困在某个人的笔记本里。SPA 负责接住个人思想，Merge Portal 负责让思想在 Topic 中被看见、被反馈、被合并、被继续使用。",
              en: "Ideas should not wait until Friday to be organized, and knowledge should not stay trapped in one person's notebook. SPA catches personal thinking; Merge Portal makes it visible, discussable, mergeable, and reusable inside Topics.",
              id: "Ide tidak seharusnya menunggu Jumat untuk dirapikan, dan knowledge tidak boleh terjebak di catatan pribadi. SPA menangkap pemikiran personal; Merge Portal membuatnya terlihat, diberi feedback, di-merge, dan digunakan ulang di Topic."
            }
          },
          {
            title: {
              zh: "工作从 Project 视角转向 Topic 视角",
              en: "Work Moves From Projects To Topics",
              id: "Kerja Bergerak Dari Project Ke Topic"
            },
            bullets: [
              {
                zh: "Topic 更适合持续方向和高不确定问题，例如 metric 优化、退款体验、支付成功率或 badcase 根因探索。",
                en: "Topic fits persistent directions and uncertain problem spaces: metric optimization, refund experience, payment success, or badcase root-cause exploration.",
                id: "Topic cocok untuk arah berkelanjutan dan masalah yang tidak pasti: optimasi metrik, pengalaman refund, payment success, atau eksplorasi root cause badcase."
              },
              {
                zh: "员工越来越像 researcher：持续发现 idea、分析 badcase、提出解决路径，而不是只完成任务。",
                en: "Employees increasingly work like researchers: finding ideas, analyzing badcases, and proposing solution paths, not only completing assigned tasks.",
                id: "Karyawan makin bekerja seperti researcher: menemukan idea, menganalisis badcase, dan mengusulkan solusi, bukan hanya menyelesaikan tugas."
              },
              {
                zh: "汇报不只是进展记录，也应该包含思考、分析、问题解决线索和下一步方向。",
                en: "Reports are not only progress logs; they should carry thinking, analysis, problem-solving clues, and next direction.",
                id: "Report bukan hanya catatan progress; ia harus membawa pemikiran, analisis, petunjuk pemecahan masalah, dan arah berikutnya."
              }
            ]
          },
          {
            title: {
              zh: "为什么是 SPA + Merge Portal",
              en: "Why SPA Plus Merge Portal",
              id: "Mengapa SPA Plus Merge Portal"
            },
            bullets: [
              {
                zh: "SPA 与人 1-on-1 配对，低摩擦接收 idea、线索、IM、浏览器、code agent、API、skill 和移动 IM 信息。",
                en: "SPA pairs 1-on-1 with a person and captures ideas, clues, IM snippets, browser context, code-agent output, APIs, skills, and mobile IM input.",
                id: "SPA berpasangan 1-on-1 dengan seseorang dan menangkap idea, clue, potongan IM, konteks browser, output code agent, API, skill, dan input mobile IM."
              },
              {
                zh: "Merge Portal 与组织的 Topic 网络配对，让 member、PIC、subtopic PIC push 上来的东西被看见、反馈、合并和向上流动。",
                en: "Merge Portal pairs with the organization's Topic network so member, PIC, and subtopic pushes can be seen, commented on, merged, and moved upward.",
                id: "Merge Portal berpasangan dengan jaringan Topic organisasi agar push dari member, PIC, dan subtopic bisa terlihat, diberi komentar, di-merge, dan naik ke atas."
              },
              {
                zh: "Push 不是 raw sync，而是显式选择、脱敏和确认后的知识流动。",
                en: "Push is not raw sync; it is selected, redacted, and human-approved knowledge movement.",
                id: "Push bukan raw sync; ia adalah perpindahan knowledge yang dipilih, diredaksi, dan disetujui manusia."
              }
            ]
          },
          {
            title: {
              zh: "SPA 的工作",
              en: "What SPA Owns",
              id: "Tanggung Jawab SPA"
            },
            bullets: [
              {
                zh: "Capture：用极低摩擦的 inbox 先接住碎片 idea、badcase、线索和 agent 输出。",
                en: "Capture: use a low-friction inbox to catch fragmentary ideas, badcases, clues, and agent outputs first.",
                id: "Capture: gunakan inbox low-friction untuk menangkap idea, badcase, clue, dan output agent terlebih dahulu."
              },
              {
                zh: "AI Compile：把 raw material 编译为 idea、badcase、knowledge gap、report draft 和 follow-up。",
                en: "AI Compile: transform raw material into ideas, badcases, knowledge gaps, report drafts, and follow-ups.",
                id: "AI Compile: ubah raw material menjadi idea, badcase, knowledge gap, report draft, dan follow-up."
              },
              {
                zh: "Human Review：让人蒸馏判断，再明确选择是否 push。",
                en: "Human Review: let people distill judgment, then explicitly choose whether to push.",
                id: "Human Review: biarkan manusia menyaring judgment, lalu memilih secara eksplisit apakah akan push."
              }
            ]
          },
          {
            title: {
              zh: "Merge Portal 的工作",
              en: "What Merge Portal Owns",
              id: "Tanggung Jawab Merge Portal"
            },
            bullets: [
              {
                zh: "以 Topic 为基本承载，让汇报和信号在 member、PIC、subtopic 之间自由流动、自由组合。",
                en: "Use Topic as the core container so reports and signals can flow and combine across members, PICs, and subtopics.",
                id: "Gunakan Topic sebagai kontainer inti agar reports dan signals dapat mengalir dan bergabung di antara member, PIC, dan subtopic."
              },
              {
                zh: "把 Topic 沟通简化为两条稳定通道：汇报 lane 和信号 lane。",
                en: "Simplify Topic communication into two stable lanes: Reports and Signals.",
                id: "Sederhanakan komunikasi Topic menjadi dua lane stabil: Reports dan Signals."
              },
              {
                zh: "用 AI 协助 merge，降低 PIC 阅读汇报、合并知识、向上同步和传递反馈的成本。",
                en: "Use AI-assisted merge to reduce PIC cost for reading reports, combining knowledge, moving upward, and delivering feedback.",
                id: "Gunakan AI-assisted merge untuk mengurangi biaya PIC membaca reports, menggabungkan knowledge, menaikkan informasi, dan mengirim feedback."
              }
            ]
          },
          {
            title: {
              zh: "Feedback 是闭环，不是留言板",
              en: "Feedback Is A Loop, Not A Comment Box",
              id: "Feedback Adalah Loop, Bukan Kotak Komentar"
            },
            bullets: [
              {
                zh: "Portal 中对任何 push 的评论都会成为 Feedback 记录，并流回贡献者的 SPA。",
                en: "Any Portal comment on a push becomes a Feedback record that flows back to the contributor's SPA.",
                id: "Setiap komentar Portal pada push menjadi Feedback record yang kembali ke SPA contributor."
              },
              {
                zh: "Merge Up 本身也是反馈：贡献者知道自己的信号被看见，并知道它流向哪个上级 Topic。",
                en: "Merge Up is feedback too: contributors know their signal was valued and where it moved in the Topic hierarchy.",
                id: "Merge Up juga feedback: contributor tahu sinyalnya dihargai dan ke mana sinyal itu bergerak dalam hierarki Topic."
              },
              {
                zh: "一条评论同时是汇报编译上下文、SPA 可拉取反馈、跨 Topic 层级传播的信号。",
                en: "One comment is simultaneously report-compile context, pullable SPA feedback, and a signal that can propagate across Topic layers.",
                id: "Satu komentar sekaligus menjadi konteks compile report, feedback yang bisa ditarik SPA, dan sinyal yang bisa menyebar lintas layer Topic."
              }
            ]
          },
          {
            title: {
              zh: "Metrics 与 Permissions 的补充边界",
              en: "Metrics And Permissions Add The Operating Boundary",
              id: "Metrics Dan Permissions Menambah Batas Operasi"
            },
            bullets: [
              {
                zh: "Metrics Management 是一等产品模块，独立拥有 metric definitions、values、Metric Sets、ACL、access keys 和 audit updates。",
                en: "Metrics Management is first-class and independently owns metric definitions, values, Metric Sets, ACL, access keys, and audit updates.",
                id: "Metrics Management adalah first-class dan memiliki definisi metrik, value, Metric Set, ACL, access key, dan audit update secara mandiri."
              },
              {
                zh: "Domain 是 Product line 下的责任边界；Topic 是协作和 merge 路由；Metric Set 是运营真实视图。",
                en: "Domain is the responsibility boundary under a Product line; Topic is the collaboration and merge route; Metric Set is the operating-truth view.",
                id: "Domain adalah batas tanggung jawab di bawah Product line; Topic adalah rute kolaborasi dan merge; Metric Set adalah tampilan operating truth."
              },
              {
                zh: "人和 agent 都必须通过 email principal、role、ACL、access key 和 audit record 工作。",
                en: "Humans and agents must work through email principal, role, ACL, access key, and audit record.",
                id: "Manusia dan agent harus bekerja melalui email principal, role, ACL, access key, dan audit record."
              }
            ]
          },
          {
            title: {
              zh: "设计原则",
              en: "Design Principles",
              id: "Prinsip Desain"
            },
            chips: ["SPA captures", "Merge Portal merges", "Metrics operates", "Permissions govern", "Agents extend"]
          },
          {
            title: {
              zh: "保留的旧 manifesto 精神",
              en: "Original Manifesto Spirit Preserved",
              id: "Semangat Manifesto Lama Dipertahankan"
            },
            bullets: [
              {
                zh: "不是做另一个知识库，而是让思想和知识低摩擦流动。",
                en: "Do not build another knowledge base; make thoughts and knowledge flow with low friction.",
                id: "Jangan membuat knowledge base lain; buat pikiran dan knowledge mengalir dengan low friction."
              },
              {
                zh: "个人侧做好 agent 化加工，组织侧做好 Topic merge。",
                en: "The personal side handles agentic preparation; the organizational side handles Topic merge.",
                id: "Sisi personal menangani persiapan agentic; sisi organisasi menangani Topic merge."
              },
              {
                zh: "人始终决策，AI 降低决策前的整理成本。",
                en: "Humans keep the decision; AI reduces the preparation cost before decisions.",
                id: "Manusia tetap mengambil keputusan; AI mengurangi biaya persiapan sebelum keputusan."
              }
            ]
          }
        ]
      }
    ]
  },
  {
    titleKey: "docs.group.modules",
    docs: [
      {
        key: "spa-guide",
        title: {
          zh: "SPA 功能指南",
          en: "SPA Function Guide",
          id: "Panduan Fungsi SPA"
        },
        file: "docs/spa-function-guide.md",
        htmlFileName: "spa-function-guide.html",
        goal: {
          zh: "个人侧的 capture、AI Compile、review、本地 artifact 和 agent-facing memory。",
          en: "Capture, AI Compile, review, local artifacts, and agent-facing memory on the personal side.",
          id: "Capture, AI Compile, review, artefak lokal, dan memori untuk agent di sisi personal."
        },
        audience: "SPA users, agent builders, and Merge Portal contributors who need to understand the personal-side workflow.",
        updateModel: "Update when SPA capture, artifact, Brain, MCP, or local review behavior changes.",
        icon: "spa",
        sections: [
          {
            title: "Scope",
            bullets: [
              "Inbox Leads from UI, API, MCP, IM, browser, clipboard, images, and skills.",
              "AI Compile turns raw input into reviewable follow-ups, ideas, cases, insights, and reports.",
              "Artifacts remain local until a user explicitly pushes reviewed material to another system."
            ]
          },
          {
            title: "Primary workflows",
            chips: ["Capture", "AI Compile", "Human review", "Artifact storage", "Agent integrations"]
          }
        ]
      },
      {
        key: "merge-portal-guide",
        title: {
          zh: "Merge Portal 功能指南",
          en: "Merge Portal Function Guide",
          id: "Panduan Fungsi Merge Portal"
        },
        file: "docs/merge-portal-function-guide.md",
        htmlFileName: "merge-portal-function-guide.html",
        goal: {
          zh: "Product line 工作区、Topic 设置、route key、report/signal 协作、feedback 和 upward merge。",
          en: "Product line workspaces, Topic setup, route keys, report/signal collaboration, feedback, and upward merge.",
          id: "Workspace Product line, setup Topic, route key, kolaborasi report/signal, feedback, dan upward merge."
        },
        audience: "Product line super admins, PICs, contributors, and agents integrating with Topic workflows.",
        updateModel: "Update when Topic hierarchy, report/signal lanes, feedback, route-key, or merge behavior changes.",
        icon: "portal",
        sections: [
          {
            title: "Scope",
            bullets: [
              "Product line URL spaces such as /shopeepay.",
              "Hierarchy: Product line -> Domain -> Topic -> Subtopic.",
              "Reports and Signals are the two core work lanes for shared Topic knowledge."
            ]
          },
          {
            title: "Collaboration contract",
            chips: ["Route key", "Contributor", "PIC", "Report", "Signal", "Feedback pullback"]
          }
        ]
      },
      {
        key: "metrics-guide",
        title: {
          zh: "指标管理指南",
          en: "Metrics Management Guide",
          id: "Panduan Metrics Management"
        },
        file: "docs/metrics-management-guide.md",
        htmlFileName: "metrics-management-guide.html",
        goal: {
          zh: "新用户如何操作 Metric Set Table、Metric View、Access Keys 和 Audit Log。",
          en: "How new users operate the Metric Set Table, Metric View, Access Keys, and Audit Log.",
          id: "Cara user baru memakai Metric Set Table, Metric View, Access Keys, dan Audit Log."
        },
        audience: "Metric admins, product owners, report authors, and API/agent users who read or update metrics.",
        updateModel: "Update when Metric, Metric Set, Metric Update, access key, value type, or ACL behavior changes.",
        icon: "metrics",
        sections: [
          {
            title: "Scope",
            bullets: [
              "Metric Set and Metric definition are maintained together in a table-first workspace.",
              "Metric View owns current-value reading and editing with permission checks.",
              "Access Keys and Audit Log explain how agent/API access stays governed."
            ]
          },
          {
            title: "Important boundary",
            body: "Topic and Merge Portal may reference metric ids or keys, but Metrics Management owns definitions, values, permissions, and audit."
          }
        ]
      },
      {
        key: "permissions-guide",
        title: {
          zh: "组织与权限模型",
          en: "Organization And Permission Model",
          id: "Model Organisasi Dan Izin"
        },
        file: "docs/organization-permission-model.md",
        htmlFileName: "organization-permission-model.html",
        goal: {
          zh: "共享的 Product line、Domain、PIC/admin、email principal、ACL 和 access-key 概念。",
          en: "Shared Product line, Domain, PIC/admin, email principal, ACL, and access-key concepts.",
          id: "Konsep bersama untuk Product line, Domain, PIC/admin, email principal, ACL, dan access key."
        },
        audience: "Super admins, module admins, and agent/API implementers who need to know who can read or write what.",
        updateModel: "Update when Product line, Domain, admin/PIC, contributor, email principal, or access-key rules change.",
        icon: "permissions",
        sections: [
          {
            title: "Shared concepts",
            chips: ["Product line", "Domain", "PIC", "Contributor", "Email principal", "Access key", "ACL"]
          },
          {
            title: "Policy",
            bullets: [
              "Google/email identity is the human principal for product permissions.",
              "Metrics access keys are bound to email and scoped to read/write actions.",
              "Write actions should stay auditable with actor, reason, source, and affected ids."
            ]
          }
        ]
      }
    ]
  },
  {
    titleKey: "docs.group.integrations",
    docs: [
      {
        key: "api-catalog",
        title: {
          zh: "MCP 与 Open API 目录",
          en: "MCP And Open API Catalog",
          id: "Katalog MCP Dan Open API"
        },
        file: "docs/integration-api-catalog.md",
        htmlFileName: "integration-api-catalog.html",
        goal: {
          zh: "面向内部 agent、automation 和产品集成可用的 MCP tools 与 HTTP APIs。",
          en: "MCP tools and HTTP APIs available for internal agents, automations, and product integrations.",
          id: "MCP tools dan HTTP API yang tersedia untuk agent internal, automation, dan integrasi produk."
        },
        audience: "Codex, Claude Code, Cursor-style skill builders, internal automation owners, and platform integrators.",
        updateModel: "Update whenever an MCP tool, SPA HTTP endpoint, Merge Portal API, or auth rule changes.",
        icon: "api",
        sections: [
          {
            title: "SPA MCP tools",
            chips: ["capture_lead", "capture_memory", "query_leads", "process_lead", "query_threads", "query_memory", "create_weekly_draft", "update_memory_status"]
          },
          {
            title: "HTTP APIs",
            chips: ["POST /leads", "POST /leads/image", "POST /threads/:id/compile", "GET /weekly/reports", "GET /metrics", "GET /metric-sets/:id/tree", "POST /api/merge-requests"]
          }
        ]
      }
    ]
  },
  {
    titleKey: "docs.group.skills",
    docs: [
      {
        key: "topicswork-skill",
        title: {
          zh: "/topicswork Skill 蓝图",
          en: "/topicswork Skill Blueprint",
          id: "Blueprint Skill /topicswork"
        },
        file: "docs/skill-topicswork.md",
        htmlFileName: "skill-topicswork.html",
        goal: {
          zh: "用于 SPA 与 Merge Portal Topic 协作的 skill 创建蓝图。",
          en: "A skill creation blueprint for Topic collaboration across SPA and Merge Portal.",
          id: "Blueprint pembuatan skill untuk kolaborasi Topic di SPA dan Merge Portal."
        },
        audience: "Agent builders creating a reusable skill for Topic work, report/signal preparation, route preview, and feedback pullback.",
        updateModel: "Update when Topic APIs, route-key behavior, report/signal contracts, or approval gates change.",
        icon: "skill",
        sections: [
          {
            title: "Creation instruction",
            code: "Create an agent skill with user-facing name /topicswork. Use folder/id topicswork if the runtime does not allow slashes in skill package names."
          },
          {
            title: "Implementation surfaces",
            chips: ["query_leads", "query_threads", "process_lead", "create_weekly_draft", "POST /integrations/merge-portal/pair/preview", "POST /api/merge-requests", "GET /api/feedbacks"]
          },
          {
            title: "Operating rules",
            bullets: [
              "Load only approved local SPA evidence before drafting.",
              "Never invent Product line, Domain, Topic, contributor, or route key from free text.",
              "Require explicit human approval before pushing or merging upward."
            ]
          }
        ]
      },
      {
        key: "metricsync-skill",
        title: {
          zh: "/metricsync Skill 蓝图",
          en: "/metricsync Skill Blueprint",
          id: "Blueprint Skill /metricsync"
        },
        file: "docs/skill-metricsync.md",
        htmlFileName: "skill-metricsync.html",
        goal: {
          zh: "创建一个遵守指标 ACL、Access Key scope 和 Audit Log 的指标同步 skill。",
          en: "Create a metrics sync skill that respects Metric ACL, Access Key scope, and Audit Log.",
          id: "Membuat skill sinkronisasi metrik yang mengikuti Metric ACL, scope Access Key, dan Audit Log."
        },
        audience: "Agent builders who need reliable metric reads, hierarchy inspection, value updates, and report metric sync.",
        updateModel: "Update when Metrics APIs, access-key scopes, Metric Update audit fields, or Metric Set contracts change.",
        icon: "skill",
        sections: [
          {
            title: "Creation instruction",
            code: "Create an agent skill with user-facing name /metricsync. Use folder/id metricsync."
          },
          {
            title: "Implementation surfaces",
            chips: ["GET /metrics", "GET /metrics/:id", "GET /metric-sets/:id/tree", "POST /metrics/:id/value", "PUT /metric-sets/:id/items", "GET /metric-audit-log"]
          },
          {
            title: "Operating rules",
            bullets: [
              "Resolve the access key to an email principal, then check scope and object permission.",
              "Preserve natural-language口径, SQL口径, value type, Domains, ACLs, and L1/L2/L3 hierarchy.",
              "Require source, reason, and human approval before any write."
            ]
          }
        ]
      },
      {
        key: "spa-capture-skill",
        title: {
          zh: "/spa-capture Skill 蓝图",
          en: "/spa-capture Skill Blueprint",
          id: "Blueprint Skill /spa-capture"
        },
        file: "docs/skill-spa-capture.md",
        htmlFileName: "skill-spa-capture.html",
        goal: {
          zh: "用于把 agent session 中明确指定的内容保存到 SPA Inbox 或 memory 的 skill 创建蓝图。",
          en: "A skill creation blueprint for explicit agent-session capture into SPA Inbox or memory.",
          id: "Blueprint pembuatan skill untuk menyimpan poin eksplisit dari sesi agent ke SPA Inbox atau memory."
        },
        audience: "Agent builders who want a safe handoff from an agent session into SPA Inbox or memory.",
        updateModel: "Update when SPA capture APIs, MCP capture tools, redaction rules, or provenance fields change.",
        icon: "skill",
        sections: [
          {
            title: "Creation instruction",
            code: "Create an agent skill with user-facing name /spa-capture. Use folder/id spa-capture."
          },
          {
            title: "Implementation surfaces",
            chips: ["capture_lead", "capture_memory", "query_leads", "query_memory", "POST /leads", "POST /leads/image"]
          },
          {
            title: "Operating rules",
            bullets: [
              "Capture only the referenced point, not the whole conversation.",
              "Ask one concise clarification if the target point, destination, tags, or artifact type is ambiguous.",
              "Return the SPA lead/memory id, saved title, warnings/redactions, and suggested next action."
            ]
          }
        ]
      }
    ]
  }
];

const docsDocuments = docsDocumentGroups.flatMap((group) => group.docs);
const defaultDocsDocument = docsDocuments[0] as DocsDocument;

function localizedText(text: LocalizedText, language: LanguageCode) {
  return text[language] ?? text.en;
}

function localizedDocText(text: LocalizedText | string, language: LanguageCode) {
  return typeof text === "string" ? text : localizedText(text, language);
}

function docsHtmlPath(document: DocsDocument, language: LanguageCode) {
  return `/docs/${language}/${document.htmlFileName}`;
}

function DocsDirectorySurface({
  language,
  productLine,
  t
}: {
  language: LanguageCode;
  productLine: ProductLine;
  t: TFunction;
}) {
  const [selectedDocKey, setSelectedDocKey] = useState(defaultDocsDocument.key);
  const selectedDocument = docsDocuments.find((document) => document.key === selectedDocKey) ?? defaultDocsDocument;

  return (
    <section className="docs-directory-surface" aria-label={t("docs.surface.aria")}>
      <div className="docs-layout">
        <aside className="docs-index-card" aria-label={t("docs.index.title")}>
          <h3>{t("docs.index.title")}</h3>
          {docsDocumentGroups.map((group) => (
            <div className="docs-nav-group" key={group.titleKey}>
              <p>{t(group.titleKey)}</p>
              {group.docs.map((document) => (
                <button
                  className={document.key === selectedDocument.key ? "active" : ""}
                  key={document.key}
                  onClick={() => setSelectedDocKey(document.key)}
                  type="button"
                >
                  {localizedText(document.title, language)}
                </button>
              ))}
            </div>
          ))}
          <a className="docs-open-link" href={docsHtmlPath(selectedDocument, language)} rel="noreferrer" target="_blank">
            {t("docs.preview.openFullPage")}
            <ExternalLink size={12} />
          </a>
        </aside>

        <DocsDocumentReader
          document={selectedDocument}
          key={`${selectedDocument.key}-${language}`}
          language={language}
        />
      </div>
    </section>
  );
}

function DocsDocumentReader({
  document,
  language
}: {
  document: DocsDocument;
  language: LanguageCode;
}) {
  const documentTitle = localizedText(document.title, language);
  const htmlPath = docsHtmlPath(document, language);

  return (
    <article aria-label={documentTitle} className="docs-document-reader">
      <iframe
        aria-label={`${documentTitle} preview`}
        className="docs-html-frame"
        key={htmlPath}
        src={htmlPath}
        title={`${documentTitle} preview`}
      />
    </article>
  );
}

function DocsInlinePreview({
  document,
  documentTitle,
  language
}: {
  document: DocsDocument;
  documentTitle: string;
  language: LanguageCode;
}) {
  return (
    <section className="docs-inline-preview" aria-label={`${documentTitle} preview`}>
      <div className="docs-inline-hero">
        <p className="eyebrow">{documentTitle}</p>
        <h2>{localizedText(document.title, language)}</h2>
        <p>{localizedText(document.goal, language)}</p>
      </div>
      <div className="docs-inline-sections">
        {document.sections.map((section) => {
          const sectionTitle = localizedDocText(section.title, language);
          return (
            <article className="docs-inline-card" key={sectionTitle}>
              <h4>{sectionTitle}</h4>
              {section.body && <p>{localizedDocText(section.body, language)}</p>}
              {section.code && <code>{localizedDocText(section.code, language)}</code>}
              {section.chips && (
                <div className="docs-inline-chip-row">
                  {section.chips.map((chip) => (
                    <span key={localizedDocText(chip, language)}>{localizedDocText(chip, language)}</span>
                  ))}
                </div>
              )}
              {section.bullets && (
                <ul>
                  {section.bullets.map((bullet) => (
                    <li key={localizedDocText(bullet, language)}>{localizedDocText(bullet, language)}</li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ReportSharingSurface({
  gitSubmitTasks,
  groups,
  mode,
  onModeChange,
  onKnowledgeDistillationStart,
  onReportSelect,
  onTopicSelect,
  productLine,
  reports,
  selectedReportId,
  selectedTopicKey,
  t
}: {
  gitSubmitTasks: GitSubmitTask[];
  groups: TopicGroup[];
  mode: ReportViewMode;
  onModeChange: (mode: ReportViewMode) => void;
  onKnowledgeDistillationStart: (topicKey: string) => void;
  onReportSelect: (reportId: string) => void;
  onTopicSelect: (topicKey: string) => void;
  productLine: ProductLine;
  reports: PublishedReport[];
  selectedReportId: string | null;
  selectedTopicKey: string;
  t: TFunction;
}) {
  const selectedTopic = groups.find((group) => group.key === selectedTopicKey) ?? groups[0];
  const selectedReport = reports.find((report) => report.id === selectedReportId) ?? reports[0] ?? null;
  const topicReport = selectedTopic ? latestPublishedReportForTopic(reports, selectedTopic.key) : null;
  const reportForViewer = mode === "topic" ? topicReport : selectedReport;
  const reportTopic = reportForViewer ? groups.find((group) => group.key === reportForViewer.topicKey) : selectedTopic;

  return (
    <section className="report-sharing-surface" aria-label={t("reports.surface.aria")}>
      <aside className="report-directory-panel" aria-label={t("reports.directory.title")}>
        <div className="report-directory-head">
          <p className="eyebrow">{productLine.name}</p>
          <h2>{t("reports.directory.title")}</h2>
          <p>{t("reports.directory.description")}</p>
        </div>
        <ReportDirectoryTree
          groups={groups}
          onTopicSelect={onTopicSelect}
          selectedTopicKey={selectedTopic?.key ?? selectedTopicKey}
          t={t}
        />
      </aside>

      <section className="report-reader-panel" aria-label={t("reports.detail.title")}>
        <div className="report-reader-head">
          <div>
            <p className="eyebrow">{t("surface.reports.title")}</p>
            <h2>{mode === "topic" ? t("reports.latestForTopic") : t("reports.recent.title")}</h2>
          </div>
          <div className="report-mode-tabs" role="tablist" aria-label={t("reports.mode.aria")}>
            <button
              aria-selected={mode === "recent"}
              className={mode === "recent" ? "active" : ""}
              onClick={() => onModeChange("recent")}
              role="tab"
              type="button"
            >
              {t("reports.mode.recent")}
            </button>
            <button
              aria-selected={mode === "topic"}
              className={mode === "topic" ? "active" : ""}
              onClick={() => onModeChange("topic")}
              role="tab"
              type="button"
            >
              {t("reports.mode.topic")}
            </button>
          </div>
        </div>

        {mode === "recent" && (
          <section className="recent-report-section" aria-label={t("reports.recent.title")}>
            <p className="report-section-copy">{t("reports.recent.description")}</p>
            <div className="published-report-table" role="table" aria-label={t("reports.recent.title")}>
              <div className="published-report-row published-report-header" role="row">
                <span role="columnheader">{t("reports.table.topic")}</span>
                <span role="columnheader">{t("reports.table.outputAt")}</span>
                <span role="columnheader">{t("reports.table.period")}</span>
                <span role="columnheader">{t("reports.table.gitSync")}</span>
                <span role="columnheader">{t("reports.table.link")}</span>
              </div>
              {reports.length === 0 ? (
                <div className="empty-state compact">{t("reports.noRecent")}</div>
              ) : (
                reports.map((report) => {
                  const topic = groups.find((group) => group.key === report.topicKey);
                  const reportGitTask = gitSubmitTasks.find((task) => task.sourceObjectId === report.id);
                  return (
                    <div
                      className={`published-report-row ${report.id === selectedReportId ? "selected" : ""}`}
                      key={report.id}
                      role="row"
                    >
                      <span role="cell">
                        <strong>{topic?.name ?? report.topicKey}</strong>
                        <code>{report.topicKey}</code>
                      </span>
                      <span role="cell">{report.outputAt}</span>
                      <span role="cell">{report.periodLabel}</span>
                      <span role="cell">
                        <ReportGitSyncStatus
                          report={report}
                          task={reportGitTask}
                          onKnowledgeDistillationStart={onKnowledgeDistillationStart}
                          t={t}
                        />
                      </span>
                      <span role="cell">
                        <button className="report-link-button" onClick={() => onReportSelect(report.id)} type="button">
                          <ExternalLink size={14} />
                          {t("reports.table.view")}
                        </button>
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        )}

        {mode === "topic" && (
          <section className="topic-report-section" aria-label={t("reports.mode.topic")}>
            <div className="topic-report-summary">
              <span>{t("reports.topicPath")}</span>
              <strong>{selectedTopic ? topicGroupBreadcrumb(selectedTopic, groups).join(" / ") : selectedTopicKey}</strong>
              {selectedTopic && <code>{selectedTopic.key}</code>}
            </div>
          </section>
        )}

        <ReportArtifactViewer
          report={reportForViewer}
          task={reportForViewer ? gitSubmitTasks.find((task) => task.sourceObjectId === reportForViewer.id) : undefined}
          topic={reportTopic}
          onKnowledgeDistillationStart={onKnowledgeDistillationStart}
          t={t}
        />
      </section>
    </section>
  );
}

function ReportGitSyncStatus({
  onKnowledgeDistillationStart,
  report,
  task,
  t
}: {
  onKnowledgeDistillationStart: (topicKey: string) => void;
  report: PublishedReport;
  task?: GitSubmitTask;
  t: TFunction;
}) {
  const status = task?.status ?? "queued";
  const statusLabel =
    status === "success"
      ? t("knowledge.gitSync.success")
      : status === "failed"
        ? t("knowledge.gitSync.failed")
        : t("knowledge.gitSync.queued");

  return (
    <div className="report-git-sync">
      <span className={`git-sync-pill ${status}`}>{statusLabel}</span>
      <button className="link-button" type="button" onClick={() => onKnowledgeDistillationStart(report.topicKey)}>
        {t("knowledge.distillation.start")}
      </button>
    </div>
  );
}

function KnowledgeAuditSurface({
  distillationSessions,
  notice,
  onApproveDomainMemoryCard,
  onApproveTopicMemoryCard,
  onKnowledgeCardMarkdownChange,
  onNominateDomainMemoryCard,
  onPromptConfigSave,
  onRetryGitSubmitTask,
  promptConfig,
  staleTopics,
  tasks,
  t
}: {
  distillationSessions: KnowledgeDistillationSession[];
  notice: string;
  onApproveDomainMemoryCard: (cardId: string) => void;
  onApproveTopicMemoryCard: (cardId: string) => void;
  onKnowledgeCardMarkdownChange: (cardId: string, markdown: string) => void;
  onNominateDomainMemoryCard: (cardId: string) => void;
  onPromptConfigSave: (
    configId: string,
    patch: Partial<Pick<KnowledgeDistillationPromptConfig, "systemPrompt" | "evidencePolicy" | "outputContract">>
  ) => void;
  onRetryGitSubmitTask: (taskId: string) => void;
  promptConfig?: KnowledgeDistillationPromptConfig;
  staleTopics: TopicGroup[];
  tasks: GitSubmitTask[];
  t: TFunction;
}) {
  const knowledgeCards = distillationSessions.flatMap((session) =>
    session.cards.map((card) => ({ card, session }))
  );
  const domainCandidates = knowledgeCards.filter(({ card }) => card.status === "nominated_domain_memory");
  const [promptDraft, setPromptDraft] = useState({
    systemPrompt: promptConfig?.systemPrompt ?? "",
    evidencePolicy: promptConfig?.evidencePolicy ?? "",
    outputContract: promptConfig?.outputContract ?? ""
  });

  useEffect(() => {
    setPromptDraft({
      systemPrompt: promptConfig?.systemPrompt ?? "",
      evidencePolicy: promptConfig?.evidencePolicy ?? "",
      outputContract: promptConfig?.outputContract ?? ""
    });
  }, [promptConfig]);

  return (
    <section className="knowledge-audit-surface" aria-label={t("surface.knowledgeAudit.title")}>
      <div className="knowledge-audit-header">
        <p className="eyebrow">Domain Knowledge</p>
        <h2>{t("surface.knowledgeAudit.title")}</h2>
        <p>{t("knowledge.audit.subtitle")}</p>
      </div>
      {notice ? <div className="status-banner success">{notice}</div> : null}
      {promptConfig ? (
        <section className="knowledge-prompt-config" aria-label={t("knowledge.prompt.title")}>
          <div className="knowledge-prompt-heading">
            <div>
              <h3>{t("knowledge.prompt.title")}</h3>
              <p>{t("knowledge.prompt.subtitle")}</p>
            </div>
            <span>{t("knowledge.prompt.version", { version: promptConfig.version })}</span>
          </div>
          <label>
            {t("knowledge.prompt.systemPrompt")}
            <textarea
              aria-label={t("knowledge.prompt.systemPrompt")}
              value={promptDraft.systemPrompt}
              onChange={(event) => setPromptDraft((current) => ({ ...current, systemPrompt: event.target.value }))}
            />
          </label>
          <div className="knowledge-prompt-grid">
            <label>
              {t("knowledge.prompt.evidencePolicy")}
              <textarea
                aria-label={t("knowledge.prompt.evidencePolicy")}
                value={promptDraft.evidencePolicy}
                onChange={(event) => setPromptDraft((current) => ({ ...current, evidencePolicy: event.target.value }))}
              />
            </label>
            <label>
              {t("knowledge.prompt.outputContract")}
              <textarea
                aria-label={t("knowledge.prompt.outputContract")}
                value={promptDraft.outputContract}
                onChange={(event) => setPromptDraft((current) => ({ ...current, outputContract: event.target.value }))}
              />
            </label>
          </div>
          <button
            className="secondary-button"
            type="button"
            onClick={() => onPromptConfigSave(promptConfig.id, promptDraft)}
          >
            {t("knowledge.prompt.save")}
          </button>
        </section>
      ) : null}
      <div className="stale-topic-list">
        <h3>{t("knowledge.stale.title")}</h3>
        {staleTopics.length === 0 ? (
          <div className="empty-state compact">{t("knowledge.stale.empty")}</div>
        ) : (
          staleTopics.map((topic) => (
            <div className="stale-topic-row" key={topic.key}>
              <span aria-hidden="true">!</span>
              <strong>{topic.name}</strong>
              <span>{t("knowledge.stale.tip")}</span>
            </div>
          ))
        )}
      </div>
      <div className="audit-task-table" role="table" aria-label={t("knowledge.audit.gitTasks")}>
        <div className="audit-task-row header" role="row">
          <span>{t("knowledge.audit.taskType")}</span>
          <span>{t("knowledge.audit.status")}</span>
          <span>{t("knowledge.audit.targetPaths")}</span>
          <span>{t("knowledge.audit.action")}</span>
        </div>
        {tasks.map((task) => (
          <div className="audit-task-row" role="row" key={task.id}>
            <span>{task.taskType}</span>
            <span>{task.status}</span>
            <span className="audit-path-list">{task.targetPaths.join("\n")}</span>
            <span>
              {task.status === "failed" ? (
                <button className="secondary-button" type="button" onClick={() => onRetryGitSubmitTask(task.id)}>
                  {t("knowledge.audit.retry")}
                </button>
              ) : (
                task.commitHash ?? "-"
              )}
            </span>
          </div>
        ))}
      </div>
      <div className="knowledge-card-list">
        <h3>{t("knowledge.cards.title")}</h3>
        {knowledgeCards.length === 0 ? (
          <div className="empty-state compact">{t("knowledge.cards.empty")}</div>
        ) : (
          knowledgeCards.map(({ card, session }) => (
            <article className="knowledge-card" key={card.id}>
              <p className="eyebrow">knowledge card</p>
              <div className="knowledge-card-head">
                <div>
                  <h4>{card.title}</h4>
                  <p>{card.summary}</p>
                </div>
                <span className={`knowledge-card-status ${card.status}`}>{card.status}</span>
              </div>
              <textarea
                aria-label={t("knowledge.cards.editMarkdown")}
                value={card.editedMarkdown}
                onChange={(event) => onKnowledgeCardMarkdownChange(card.id, event.target.value)}
              />
              <div className="knowledge-card-meta">
                <span>{card.confidence}</span>
                <span>{t("knowledge.prompt.sessionVersion", { version: session.promptConfigVersion })}</span>
                <code>{card.suggestedTargetPath}</code>
              </div>
              <div className="knowledge-card-actions">
                <button className="secondary-button" type="button" onClick={() => onApproveTopicMemoryCard(card.id)}>
                  {t("knowledge.cards.approveTopic")}
                </button>
                <button className="secondary-button" type="button" onClick={() => onNominateDomainMemoryCard(card.id)}>
                  {t("knowledge.cards.nominateDomain")}
                </button>
              </div>
            </article>
          ))
        )}
      </div>
      <div className="domain-memory-candidates">
        <h3>{t("knowledge.domainCandidates.title")}</h3>
        {domainCandidates.length === 0 ? (
          <div className="empty-state compact">{t("knowledge.domainCandidates.empty")}</div>
        ) : (
          domainCandidates.map(({ card }) => (
            <article className="knowledge-card" key={card.id}>
              <p className="eyebrow">{t("knowledge.domainCandidates.pending")}</p>
              <h4>{card.title}</h4>
              <p>{card.reusableLesson}</p>
              <button className="secondary-button" type="button" onClick={() => onApproveDomainMemoryCard(card.id)}>
                {t("knowledge.domainCandidates.approve")}
              </button>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function ReportDirectoryTree({
  groups,
  onTopicSelect,
  selectedTopicKey,
  t
}: {
  groups: TopicGroup[];
  onTopicSelect: (topicKey: string) => void;
  selectedTopicKey: string;
  t: TFunction;
}) {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => topicKeysWithChildren(groups));
  const ongoingRoots = useMemo(
    () => sortTopicGroups(groups.filter((group) => !group.parentKey && reportScopeMatches(group, groups, "ongoing"))),
    [groups]
  );
  const archiveRoots = useMemo(
    () => sortTopicGroups(groups.filter((group) => !group.parentKey && reportScopeMatches(group, groups, "completed"))),
    [groups]
  );

  function toggleTopicGroup(key: string) {
    setExpandedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  return (
    <div className="report-directory-groups">
      <ReportDirectorySection
        expandedKeys={expandedKeys}
        groups={groups}
        onSelect={onTopicSelect}
        onToggle={toggleTopicGroup}
        roots={ongoingRoots}
        scope="ongoing"
        selectedTopicKey={selectedTopicKey}
        title={t("reports.directory.ongoing")}
        t={t}
      />
      <ReportDirectorySection
        expandedKeys={expandedKeys}
        groups={groups}
        onSelect={onTopicSelect}
        onToggle={toggleTopicGroup}
        roots={archiveRoots}
        scope="completed"
        selectedTopicKey={selectedTopicKey}
        title={t("reports.directory.archive")}
        t={t}
      />
    </div>
  );
}

function ReportDirectorySection({
  expandedKeys,
  groups,
  onSelect,
  onToggle,
  roots,
  scope,
  selectedTopicKey,
  title,
  t
}: {
  expandedKeys: Set<string>;
  groups: TopicGroup[];
  onSelect: (topicKey: string) => void;
  onToggle: (topicKey: string) => void;
  roots: TopicGroup[];
  scope: TopicLifecycleStatus;
  selectedTopicKey: string;
  title: string;
  t: TFunction;
}) {
  return (
    <section className="report-directory-section">
      <h3>{title}</h3>
      {roots.length === 0 ? (
        <div className="empty-state compact">{t("reports.directory.empty")}</div>
      ) : (
        <div className="report-topic-tree" role="tree" aria-label={title}>
          {roots.map((group) => (
            <ReportTopicTreeNode
              depth={0}
              expandedKeys={expandedKeys}
              group={group}
              groups={groups}
              key={`${scope}-${group.id}`}
              onSelect={onSelect}
              onToggle={onToggle}
              scope={scope}
              selectedTopicKey={selectedTopicKey}
              t={t}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function ReportTopicTreeNode({
  depth,
  expandedKeys,
  group,
  groups,
  onSelect,
  onToggle,
  scope,
  selectedTopicKey,
  t
}: {
  depth: number;
  expandedKeys: Set<string>;
  group: TopicGroup;
  groups: TopicGroup[];
  onSelect: (topicKey: string) => void;
  onToggle: (topicKey: string) => void;
  scope: TopicLifecycleStatus;
  selectedTopicKey: string;
  t: TFunction;
}) {
  const children = sortTopicGroups(
    groups.filter((candidate) => candidate.parentKey === group.key && reportScopeMatches(candidate, groups, scope))
  );
  const isExpanded = expandedKeys.has(group.key);
  const hasChildren = children.length > 0;
  const lifecycle = group.lifecycleStatus ?? "ongoing";

  return (
    <div className="report-topic-node" role="treeitem" aria-expanded={hasChildren ? isExpanded : undefined}>
      <div className={`report-topic-row ${selectedTopicKey === group.key ? "selected" : ""}`}>
        <button
          aria-label={t(isExpanded ? "admin.disclosure.collapse" : "admin.disclosure.expand", { name: group.name })}
          className="topic-disclosure"
          disabled={!hasChildren}
          onClick={() => onToggle(group.key)}
          style={{ marginLeft: depth * 18 }}
          type="button"
        >
          {hasChildren ? isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} /> : null}
        </button>
        <button className="report-topic-select" onClick={() => onSelect(group.key)} type="button">
          <span className="topic-level">{t(domainTaxonomyLabelKeys[group.level])}</span>
          <span className="topic-tree-label">
            <strong>{group.name}</strong>
            <code>{group.key}</code>
          </span>
          {lifecycle === "completed" && <span className="report-archive-chip">{t("reports.directory.archive")}</span>}
        </button>
      </div>
      {isExpanded && children.length > 0 && (
        <div className="report-topic-children">
          {children.map((child) => (
            <ReportTopicTreeNode
              depth={depth + 1}
              expandedKeys={expandedKeys}
              group={child}
              groups={groups}
              key={`${scope}-${child.id}`}
              onSelect={onSelect}
              onToggle={onToggle}
              scope={scope}
              selectedTopicKey={selectedTopicKey}
              t={t}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ReportArtifactViewer({
  onKnowledgeDistillationStart,
  report,
  task,
  topic,
  t
}: {
  onKnowledgeDistillationStart: (topicKey: string) => void;
  report: PublishedReport | null;
  task?: GitSubmitTask;
  topic?: TopicGroup;
  t: TFunction;
}) {
  if (!report) {
    return <div className="empty-state report-empty-state">{t("reports.detail.empty")}</div>;
  }

  return (
    <section className="report-detail-card" aria-label={t("reports.detail.title")}>
      <div className="report-detail-meta">
        <span>
          {t("reports.detail.meta.topic")}
          <strong>{topic?.name ?? report.topicKey}</strong>
        </span>
        <span>
          {t("reports.detail.meta.period")}
          <strong>{report.periodLabel}</strong>
        </span>
        <span>
          {t("reports.detail.meta.outputAt")}
          <strong>{report.outputAt}</strong>
        </span>
        <span>
          {t("reports.detail.meta.pic")}
          <strong>{report.publishedBy}</strong>
        </span>
        <span>
          {t("reports.detail.meta.source")}
          <strong>{report.sourceSystem}</strong>
        </span>
        <span className={`published-report-status ${report.status}`}>
          {t(`reports.status.${report.status}` as I18nKey)}
        </span>
      </div>
      <ReportGitSyncStatus
        report={report}
        task={task}
        onKnowledgeDistillationStart={onKnowledgeDistillationStart}
        t={t}
      />
      <div
        aria-label={t("reports.viewer.aria")}
        className="report-artifact-viewer"
        dangerouslySetInnerHTML={{ __html: report.htmlArtifact }}
      />
    </section>
  );
}

function PushCard({
  feedbackCount,
  newComment,
  commentVisibility,
  onCommentChange,
  onCreateRevision,
  onMergeUp,
  onQuickFeedback,
  onSelect,
  onSendComment,
  onVisibilityChange,
  parentKey,
  push,
  pushFeedbacks,
  selected,
  t,
  topicActor
}: {
  feedbackCount: number;
  newComment: string;
  commentVisibility: "private" | "topic_visible";
  onCommentChange: (v: string) => void;
  onCreateRevision: (push: Push, markdown: string, changeMode: "direct_edit" | "agent_rewrite", summary: string) => void;
  onMergeUp: (push: Push) => void;
  onQuickFeedback: (push: Push, kind: Feedback["kind"]) => void;
  onSelect: () => void;
  onSendComment: () => void;
  onVisibilityChange: (v: "private" | "topic_visible") => void;
  parentKey?: string;
  push: Push;
  pushFeedbacks: Feedback[];
  selected: boolean;
  t: TFunction;
  topicActor: TopicActor;
}) {
  const [signalDraft, setSignalDraft] = useState(push.currentArtifact.markdown ?? push.detailMarkdown ?? push.body);
  const [reportRevisionPrompt, setReportRevisionPrompt] = useState("");
  const canRevise = canReviseContribution(push, topicActor);
  const canDirectEditSignal = canUseDirectSignalEdit(push, topicActor);

  useEffect(() => {
    setSignalDraft(push.currentArtifact.markdown ?? push.detailMarkdown ?? push.body);
    setReportRevisionPrompt("");
  }, [push.body, push.currentArtifact.markdown, push.detailMarkdown, push.id]);

  return (
    <div className={`push-card ${selected ? "selected" : ""}`} aria-expanded={selected}>
      <button className="push-card-header" onClick={onSelect} type="button">
        <div>
          <div className="push-card-title">{push.title}</div>
          <div className="push-card-subtitle">
            <span>{t("push.from", { name: push.sourceDisplayName })}</span>
            {push.signalKind && (
              <span className="signal-kind-chip" style={{ fontSize: 10 }}>
                {t(signalKindLabelKeys[push.signalKind])}
              </span>
            )}
            {feedbackCount > 0 && (
              <span style={{ color: "var(--blue)" }}>{feedbackCount} comments</span>
            )}
          </div>
        </div>
        <span className={`push-status-chip ${push.status}`}>
          {t(`push.status.${push.status}` as I18nKey)}
        </span>
      </button>

      {selected && (
        <div className="push-card-detail">
          {push.detailHtml ? (
            <div
              aria-label={push.lane === "report" ? t("push.rich.report") : t("push.rich.signal")}
              className="push-rich-preview"
              dangerouslySetInnerHTML={{ __html: push.detailHtml }}
            />
          ) : (
            <p className="push-detail-body">{push.body}</p>
          )}

          {push.cadenceWindow && (
            <div style={{ marginTop: 8 }}>
              <span style={{ background: "#f3f5f8", borderRadius: 999, color: "#475467", fontSize: 11, padding: "4px 8px" }}>
                {t("push.window", { window: push.cadenceWindow })}
              </span>
            </div>
          )}
          {push.revisions.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <span className="revision-count-chip">
                {t("push.revisions.count", { count: push.revisions.length })}
              </span>
            </div>
          )}

          {push.provenanceChain.length > 0 && (
            <div className="provenance-chain">
              <div className="provenance-chain-label">Provenance</div>
              {push.provenanceChain.map((link) => (
                <p key={link.upstreamPushId}>
                  {t("push.provenance.mergedBy", {
                    name: link.mergedByName,
                    topic: link.upstreamTopicKey
                  })}
                  {" · "}
                  {t("push.from", { name: link.originalAuthorName })}
                </p>
              ))}
            </div>
          )}

          {canDirectEditSignal && (
            <div className="revision-panel">
              <label>
                <span>{t("revision.signal.label")}</span>
                <textarea
                  aria-label={t("revision.signal.label")}
                  onChange={(event) => setSignalDraft(event.target.value)}
                  value={signalDraft}
                />
              </label>
              <button
                className="secondary-button"
                onClick={() => onCreateRevision(push, signalDraft, "direct_edit", t("revision.signal.summary"))}
                type="button"
              >
                {t("revision.save")}
              </button>
            </div>
          )}

          {canRevise && push.lane === "report" && (
            <div className="revision-panel">
              <label>
                <span>{t("revision.report.agentPrompt")}</span>
                <textarea
                  aria-label={t("revision.report.agentPrompt")}
                  onChange={(event) => setReportRevisionPrompt(event.target.value)}
                  placeholder={t("revision.report.agentPlaceholder")}
                  value={reportRevisionPrompt}
                />
              </label>
              <button
                className="secondary-button"
                disabled={!reportRevisionPrompt.trim()}
                onClick={() =>
                  onCreateRevision(
                    push,
                    `${push.currentArtifact.markdown ?? push.body}\n\n${t("revision.report.requestPrefix")}: ${reportRevisionPrompt.trim()}`,
                    "agent_rewrite",
                    t("revision.report.summary")
                  )
                }
                type="button"
              >
                {t("revision.report.request")}
              </button>
            </div>
          )}

          <div className="comment-section">
            <div className="comment-section-head">
              <h3>{t("feedback.title")}</h3>
              <span style={{ color: "var(--muted)", fontSize: 11 }}>
                {pushFeedbacks.length > 0 ? `${pushFeedbacks.length}` : ""}
              </span>
            </div>
            <div className="quick-feedback-actions" aria-label={t("feedback.quick.aria")}>
              <button onClick={() => onQuickFeedback(push, "ack")} type="button">
                {t("feedback.kind.ack")}
              </button>
              <button onClick={() => onQuickFeedback(push, "interesting")} type="button">
                {t("feedback.kind.interesting")}
              </button>
              <button onClick={() => onQuickFeedback(push, "need_more_offline_discussion")} type="button">
                {t("feedback.kind.need_more_offline_discussion")}
              </button>
            </div>

            {pushFeedbacks.length > 0 && (
              <div className="comment-list">
                {pushFeedbacks.map((fb) => (
                  <div
                    className={`comment-card ${fb.kind === "merged_up_notice" ? "notice" : ""}`}
                    key={fb.id}
                  >
                    <div className="comment-card-head">
                      <strong style={{ fontSize: 13 }}>{fb.authorDisplayName}</strong>
                      <span className={`feedback-pull-chip ${fb.pullStatus}`}>
                        {t(`feedback.pull.${fb.pullStatus}` as I18nKey)}
                      </span>
                    </div>
                    <p style={{ color: "#344054", fontSize: 13, lineHeight: 1.45, margin: 0 }}>
                      {fb.body}
                    </p>
                    <div className="comment-card-meta">
                      <span>
                        {feedbackKindLabel(fb.kind, t)}
                      </span>
                      {fb.kind === "comment" && (
                        <span>{t(`feedback.visibility.${fb.visibility}` as I18nKey)}</span>
                      )}
                      <span>{fb.createdAt}</span>
                      {fb.propagatesToUpstream && (
                        <span className="comment-propagates">↑ {t("feedback.propagates")}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="comment-composer">
              <textarea
                aria-label={t("feedback.add.placeholder")}
                onChange={(e) => onCommentChange(e.target.value)}
                placeholder={t("feedback.add.placeholder")}
                value={newComment}
              />
              <div className="comment-composer-footer">
                <select
                  aria-label="Visibility"
                  onChange={(e) => onVisibilityChange(e.target.value as "private" | "topic_visible")}
                  value={commentVisibility}
                >
                  <option value="private">{t("feedback.visibility.private")}</option>
                  <option value="topic_visible">{t("feedback.visibility.topic_visible")}</option>
                </select>
                <button
                  aria-label={t("feedback.add.send")}
                  className="secondary-button"
                  onClick={onSendComment}
                  type="button"
                >
                  {t("feedback.add.send")}
                </button>
              </div>
            </div>

            {push.status !== "merged_up" && parentKey && (
              <div className="merge-up-bar">
                <button
                  aria-label={t("feedback.mergeUp.button")}
                  className="merge-up-button"
                  onClick={() => onMergeUp(push)}
                  type="button"
                >
                  <GitMerge size={14} />
                  {t("feedback.mergeUp.button")}
                </button>
                <span className="merge-up-target-label">
                  {t("feedback.mergeUp.target", { target: parentKey })}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Admin surface (topic tree + settings) ───────────────────────────────────

type TopicGroupDraft = {
  key: string;
  name: string;
  domainKey: string;
  theme: string;
  metricsText: string;
  parentKey: string;
  contributors: TopicContributor[];
  description: string;
  mergeTargetKey: string;
  cadence: TopicCadence;
  templateSourceFileName: string;
  templateRawText: string;
  templateMarkdown: string;
  templatePrompt: string;
  picMergePrompt: string;
  memberRoleTemplates: TopicMemberRoleReportTemplate[];
  selectedRoleTemplateId: string;
};

const topicLevelOrder: TopicLevel[] = ["L1", "L2", "L3"];

function TopicGroupAdmin({
  groups,
  initialSelectedKey,
  launchToken,
  mode,
  onGroupsChange,
  onSelectedKeyChange,
  openDetailOnLaunch = false,
  productLine,
  productLines: configuredProductLines,
  t
}: {
  groups: TopicGroup[];
  initialSelectedKey?: string;
  launchToken?: number;
  mode: "topicSetup" | "superAdmin";
  onGroupsChange: TopicGroupsChangeHandler;
  onSelectedKeyChange: (key: string) => void;
  openDetailOnLaunch?: boolean;
  productLine: ProductLine;
  productLines: ProductLine[];
  t: TFunction;
}) {
  const [selectedKey, setSelectedKey] = useState(initialSelectedKey ?? groups[0]?.key ?? "");
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => topicKeysWithChildren(groups));
  const [query, setQuery] = useState("");
  const [detailOpen, setDetailOpen] = useState(openDetailOnLaunch);
  const initialDraftGroup = groups.find((g) => g.key === selectedKey) ?? groups[0];
  const [draft, setDraft] = useState<TopicGroupDraft>(() =>
    initialDraftGroup ? toTopicGroupDraft(initialDraftGroup, groups) : emptyTopicGroupDraft()
  );
  const [notice, setNotice] = useState<{ key: I18nKey; values?: Record<string, string | number> }>({
    key: "admin.notice.ready"
  });
  const [copiedRouteKey, setCopiedRouteKey] = useState<string | null>(null);
  const [pendingCreatedGroup, setPendingCreatedGroup] = useState<TopicGroup | null>(null);
  const [pendingRemoveMemberIndex, setPendingRemoveMemberIndex] = useState<number | null>(null);
  const [picRoleConflict, setPicRoleConflict] = useState<{ attemptedName: string; currentPicName: string } | null>(null);
  const selectedGroup =
    pendingCreatedGroup?.key === selectedKey
      ? pendingCreatedGroup
      : groups.find((g) => g.key === selectedKey) ?? groups[0];
  const isPendingCreatedGroup = Boolean(pendingCreatedGroup && selectedGroup?.id === pendingCreatedGroup.id);

  useEffect(() => {
    if (!selectedGroup && groups[0]) {
      setSelectedKey(groups[0].key);
      onSelectedKeyChange(groups[0].key);
    }
  }, [groups, selectedGroup]);

  useEffect(() => {
    if (selectedGroup) setDraft(toTopicGroupDraft(selectedGroup, groups));
  }, [groups, selectedGroup?.id, selectedGroup?.key]);

  useEffect(() => {
    if (initialSelectedKey && groups.some((group) => group.key === initialSelectedKey)) {
      setSelectedKey(initialSelectedKey);
    }
    setDetailOpen(openDetailOnLaunch);
  }, [launchToken]);

  useEffect(() => {
    if (!selectedGroup) return;
    const ancestors = topicAncestorKeys(selectedGroup, groups);
    if (ancestors.length === 0) return;
    setExpandedKeys((current) => new Set([...current, ...ancestors]));
  }, [groups, selectedGroup?.id, selectedGroup?.key]);

  const rootGroups = useMemo(() => sortTopicGroups(groups.filter((g) => !g.parentKey)), [groups]);
  const domainGroups = useMemo(() => sortTopicGroups(groups.filter((g) => g.level === "L1")), [groups]);
  const children = selectedGroup ? sortTopicGroups(groups.filter((g) => g.parentKey === selectedGroup.key)) : [];
  const parentGroup = selectedGroup?.parentKey
    ? groups.find((g) => g.key === selectedGroup.parentKey)
    : undefined;
  const canInsertChild = Boolean(selectedGroup && !isPendingCreatedGroup && nextTopicLevel(selectedGroup.level));
  const isSuperAdmin = mode === "superAdmin";
  const selectedGroupIsDomain = selectedGroup?.level === "L1";

  function addRootTopic() {
    const parentDomain = isSuperAdmin
      ? undefined
      : selectedGroup
        ? groups.find((group) => group.key === domainKeyForGroup(selectedGroup, groups))
        : domainGroups[0];
    const group = isSuperAdmin
      ? createDomainGroup(groups, productLine.key)
      : createTopicGroup(groups, productLine.key, parentDomain);
    if (!isSuperAdmin) {
      startTopicDraft(group, "admin.notice.draftTopicCreated", {
        level: group.level,
        parentKey: group.parentKey ?? parentDomain?.key ?? ""
      });
      return;
    }
    const persistenceResult = onGroupsChange((current) => [...current, group]);
    if (!persistenceResult.ok) {
      setNotice({ key: "admin.notice.persistFailed" });
      recordPortalEvent({
        action: "topic_admin.domain.create",
        actorRole: mode,
        category: "topic_admin",
        errorCode: "topic_setup_persist_failed",
        level: "error",
        message: persistenceResult.error,
        objectId: group.id,
        objectType: "topic_group",
        productLineKey: productLine.key,
        result: "failure",
        sourceSystem: "merge_portal",
        topicKey: group.key,
        metadata: {
          level: group.level
        }
      });
      return;
    }
    setSelectedKey(group.key);
    onSelectedKeyChange(group.key);
    setExpandedKeys((current) => new Set([...current, group.key]));
    setDetailOpen(true);
    setNotice({ key: isSuperAdmin ? "admin.notice.addedDomain" : "admin.notice.addedRoot" });
    recordPortalEvent({
      action: isSuperAdmin ? "topic_admin.domain.create" : "topic_admin.topic.create_root",
      actorRole: mode,
      category: "topic_admin",
      level: "info",
      objectId: group.id,
      objectType: "topic_group",
      productLineKey: productLine.key,
      result: "success",
      sourceSystem: "merge_portal",
      topicKey: group.key,
      metadata: {
        level: group.level
      }
    });
  }

  function insertChildTopic() {
    if (!selectedGroup) return;
    const level = nextTopicLevel(selectedGroup.level);
    /* v8 ignore start -- Insert Child is disabled for L3 in the UI. */
    if (!level) { setNotice({ key: "admin.notice.l3NoChildren" }); return; }
    /* v8 ignore stop */
    const group = createTopicGroup(groups, productLine.key, selectedGroup);
    startTopicDraft(group, "admin.notice.draftTopicCreated", { level, parentKey: selectedGroup.key });
    recordPortalEvent({
      action: "topic_admin.topic.insert_child",
      actorRole: mode,
      category: "topic_admin",
      level: "info",
      objectId: group.id,
      objectType: "topic_group",
      productLineKey: productLine.key,
      result: "success",
      sourceSystem: "merge_portal",
      topicKey: group.key,
      metadata: {
        level,
        parentKey: selectedGroup.key
      }
    });
  }

  function startTopicDraft(
    group: TopicGroup,
    noticeKey: I18nKey,
    noticeValues?: Record<string, string | number>
  ) {
    setPendingCreatedGroup(group);
    setSelectedKey(group.key);
    onSelectedKeyChange(group.key);
    setExpandedKeys((current) => new Set([...current, group.parentKey].filter(Boolean) as string[]));
    setDetailOpen(true);
    setDraft(toTopicGroupDraft(group, groups));
    setNotice({ key: noticeKey, values: noticeValues });
  }

  function saveTopicGroup() {
    if (!selectedGroup) return;
    if (selectedGroup.level === "L1") {
      setNotice({ key: "admin.notice.domainViewOnly" });
      return;
    }
    const nextKey = normalizeTopicGroupKey(draft.key);
    if (!nextKey) { setNotice({ key: "admin.notice.keyRequired" }); return; }
    if (groups.some((g) => g.id !== selectedGroup.id && g.key === nextKey)) {
      setNotice({ key: "admin.notice.keyUnique" });
      return;
    }
    const nextDomainKey = normalizeTopicGroupKey(draft.domainKey);
    const selectedDomain = groups.find((group) => group.key === nextDomainKey && group.level === "L1");
    if (!selectedDomain) {
      setNotice({ key: "admin.notice.domainRequired" });
      return;
    }
    const nextParentTopicKey = draft.parentKey ? normalizeTopicGroupKey(draft.parentKey) : undefined;
    if (nextParentTopicKey) {
      const nextParentTopic = groups.find((group) => group.key === nextParentTopicKey);
      if (!nextParentTopic || nextParentTopic.level === "L1" || domainKeyForGroup(nextParentTopic, groups) !== nextDomainKey) {
        setNotice({ key: "admin.notice.parentDomainMismatch" });
        return;
      }
    }
    const nextParentKey = nextParentTopicKey ?? nextDomainKey;
    const groupsForValidation = isPendingCreatedGroup ? [...groups, selectedGroup] : groups;
    const parentValidation = validateParentChange(groupsForValidation, selectedGroup.id, nextParentKey);
    if (!parentValidation.ok) {
      setNotice({
        key:
          parentValidation.reason === "max_depth"
            ? "admin.notice.parentDepth"
            : parentValidation.reason === "cycle"
              ? "admin.notice.parentCycle"
              : "admin.notice.parentMissing"
      });
      return;
    }
    const nextContributors = draft.contributors
      .map((m) => ({
        ...m,
        key: normalizeContributorKey(m.key || m.name),
        name: m.name.trim() || m.key,
        email: m.email?.trim(),
        jobFunction: m.jobFunction?.trim(),
        templateRoleKey: normalizeTemplateRoleKey(m.templateRoleKey ?? m.jobFunction ?? (m.role === "pic" ? "member" : m.role)),
        active: true
      }))
      .filter((m) => m.key || m.name || m.email || m.jobFunction || m.topicKey);
    const memberKeys = nextContributors.map((m) => m.key).filter(Boolean);
    if (new Set(memberKeys).size !== memberKeys.length) {
      setNotice({ key: "admin.notice.memberKeysUnique" });
      return;
    }
    const metrics = draft.metricsText
      .split(/[,，\n]/)
      .map((item) => item.trim())
      .filter(Boolean);
    const oldKey = selectedGroup.key;
    const templateUpdatedAt = new Date().toISOString();
    const savedTemplateFamily = {
      picOutput: {
        sourceFileName: draft.templateSourceFileName || selectedGroup.reportTemplate?.sourceFileName,
        rawText: draft.templateRawText,
        markdown: draft.templateMarkdown,
        prompt: draft.templatePrompt,
        updatedAt: templateUpdatedAt
      },
      picMergePrompt: draft.picMergePrompt.trim() || defaultPicMergePrompt(draft.name.trim() || nextKey),
      aiMergeSkillId: "skill.topic_report_merge" as const,
      memberRoleTemplates: draft.memberRoleTemplates.map((template) => ({
        ...template,
        roleKey: normalizeTemplateRoleKey(template.roleKey),
        label: template.label.trim() || template.roleKey,
        markdown: template.markdown.trim(),
        rawText: template.rawText,
        prompt: template.prompt,
        updatedAt: template.updatedAt || templateUpdatedAt
      })),
      updatedAt: templateUpdatedAt
    };
    const nextGroup: TopicGroup = {
      ...selectedGroup,
      key: nextKey,
      name: draft.name.trim() || nextKey,
      theme: draft.theme.trim() || draft.name.trim() || nextKey,
      metrics,
      parentKey: nextParentKey,
      level: parentValidation.level,
      pic: nextContributors.find((contributor) => contributor.role === "pic")?.name ?? "Unassigned",
      cadence: draft.cadence,
      memberCount: nextContributors.filter((contributor) => contributor.role !== "subtopic").length,
      contributors: nextContributors,
      description: draft.description.trim(),
      mergeTargetKey: nextParentKey,
      reportTemplate: savedTemplateFamily.picOutput,
      reportTemplateFamily: savedTemplateFamily
    };
    const persistenceResult = onGroupsChange((current) => {
      const renamed = isPendingCreatedGroup
        ? [...current, nextGroup]
        : current.map((g) => {
            if (g.id === selectedGroup.id) return nextGroup;
            return {
              ...g,
              parentKey: g.parentKey === oldKey ? nextKey : g.parentKey,
              mergeTargetKey: g.mergeTargetKey === oldKey ? nextKey : g.mergeTargetKey
            };
          });
      return syncSubtopicContributors(recalculateTopicLevels(renamed));
    });
    if (!persistenceResult.ok) {
      setNotice({ key: "admin.notice.persistFailed" });
      recordPortalEvent({
        action: "topic_admin.topic.save",
        actorRole: mode,
        category: "topic_admin",
        errorCode: "topic_setup_persist_failed",
        level: "error",
        message: persistenceResult.error,
        objectId: nextGroup.id,
        objectType: "topic_group",
        productLineKey: productLine.key,
        result: "failure",
        sourceSystem: "merge_portal",
        topicKey: nextGroup.key,
        metadata: {
          level: nextGroup.level,
          oldKey
        }
      });
      return;
    }
    setPendingCreatedGroup(null);
    setSelectedKey(nextKey);
    onSelectedKeyChange(nextKey);
    setNotice({ key: "admin.notice.saved" });
    recordPortalEvent({
      action: "topic_admin.topic.save",
      actorRole: mode,
      category: "topic_admin",
      level: "info",
      objectId: nextGroup.id,
      objectType: "topic_group",
      productLineKey: productLine.key,
      result: "success",
      sourceSystem: "merge_portal",
      topicKey: nextGroup.key,
      metadata: {
        cadence: nextGroup.cadence,
        contributorCount: nextContributors.length,
        level: nextGroup.level,
        metricsCount: metrics.length,
        oldKey,
        parentKey: nextGroup.parentKey ?? null,
        templateUpdated: Boolean(nextGroup.reportTemplate)
      }
    });
  }

  function updateDraftDomain(domainKey: string) {
    const normalizedDomainKey = normalizeTopicGroupKey(domainKey);
    setDraft((current) => {
      const parentTopic = current.parentKey ? groups.find((group) => group.key === current.parentKey) : undefined;
      const parentStillInDomain =
        parentTopic && domainKeyForGroup(parentTopic, groups) === normalizedDomainKey;
      return {
        ...current,
        domainKey: normalizedDomainKey,
        parentKey: parentStillInDomain ? current.parentKey : "",
        mergeTargetKey: parentStillInDomain ? current.parentKey : normalizedDomainKey
      };
    });
  }

  function updateDraftMember(index: number, patch: Partial<TopicContributor>) {
    setDraft((current) => ({
      ...current,
      contributors: current.contributors.map((m, i) => (i === index ? { ...m, ...patch } : m))
    }));
  }

  function updateDraftMemberName(index: number, name: string) {
    setDraft((current) => ({
      ...current,
      contributors: current.contributors.map((member, i) => {
        if (i !== index) return member;
        const currentAutoKey = normalizeContributorKey(member.name);
        const shouldFollowName = !member.key || member.key === currentAutoKey;
        return {
          ...member,
          key: shouldFollowName ? normalizeContributorKey(name) : member.key,
          name
        };
      })
    }));
  }

  function updateDraftMemberRole(index: number, role: TopicContributor["role"]) {
    if (role === "pic") {
      const existingPic = draft.contributors.find((member, memberIndex) => memberIndex !== index && member.role === "pic");
      if (existingPic) {
        setPicRoleConflict({
          attemptedName: draft.contributors[index]?.name || t("admin.contributors.unnamed"),
          currentPicName: existingPic.name || existingPic.key || t("admin.contributors.unnamed")
        });
        return;
      }
    }
    updateDraftMember(index, { role });
  }

  function addDraftMember() {
    setDraft((current) => ({
      ...current,
      contributors: [
        ...current.contributors,
        { id: `mem-${Date.now()}`, key: "", name: "", role: "member", templateRoleKey: "member", active: true }
      ]
    }));
    setNotice({ key: "admin.notice.memberAdded" });
  }

  function addRoleTemplateDraft() {
    const roleKey = nextRoleTemplateKey(draft.memberRoleTemplates);
    setDraft((current) => ({
      ...current,
      selectedRoleTemplateId: `role-template-${roleKey}`,
      memberRoleTemplates: [
        ...current.memberRoleTemplates,
        createMemberRoleReportTemplate({
          roleKey,
          label: `Role ${current.memberRoleTemplates.length + 1}`,
          rawText: `${draft.name || "Topic"} Role Update\nProgress\nEvidence\nRisks`
        })
      ]
    }));
  }

  function updateRoleTemplateDraft(id: string, patch: Partial<TopicMemberRoleReportTemplate>) {
    setDraft((current) => ({
      ...current,
      memberRoleTemplates: current.memberRoleTemplates.map((template) =>
        template.id === id
          ? {
              ...template,
              ...patch,
              roleKey: patch.roleKey === undefined ? template.roleKey : patch.roleKey,
              updatedAt: new Date().toISOString()
            }
          : template
      )
    }));
  }

  function removeDraftMember(index: number) {
    setDraft((current) => ({
      ...current,
      contributors: current.contributors.filter((_, i) => i !== index)
    }));
    setNotice({ key: "admin.notice.memberRemoved" });
  }

  function routeKeyForContributor(member: TopicContributor) {
    const topicKey = normalizeTopicGroupKey(draft.key);
    const contributorKey = normalizeContributorKey(member.key || member.name);
    if (!topicKey || !contributorKey) return "";
    return contributorRouteKey(topicKey, { key: contributorKey });
  }

  async function copyRouteKey(routeKey: string) {
    if (!routeKey) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API is unavailable");
      await navigator.clipboard.writeText(routeKey);
      setCopiedRouteKey(routeKey);
      setNotice({ key: "admin.notice.routeKeyCopied" });
      recordPortalEvent({
        action: "topic_admin.route_key.copy",
        actorRole: mode,
        category: "topic_admin",
        level: "info",
        productLineKey: productLine.key,
        result: "success",
        routeKey,
        sourceSystem: "merge_portal",
        topicKey: selectedGroup?.key
      });
      window.setTimeout(() => {
        setCopiedRouteKey((current) => (current === routeKey ? null : current));
      }, 1400);
    } catch (error) {
      setNotice({ key: "admin.notice.routeKeyCopyFailed" });
      recordPortalEvent({
        action: "topic_admin.route_key.copy",
        actorRole: mode,
        category: "topic_admin",
        errorCode: "clipboard_write_failed",
        level: "error",
        message: error instanceof Error ? error.message : "Failed to copy route key",
        productLineKey: productLine.key,
        result: "failure",
        routeKey,
        sourceSystem: "merge_portal",
        topicKey: selectedGroup?.key
      });
    }
  }

  function requestRemoveDraftMember(index: number) {
    setPendingRemoveMemberIndex(index);
  }

  function confirmRemoveDraftMember() {
    if (pendingRemoveMemberIndex === null) return;
    removeDraftMember(pendingRemoveMemberIndex);
    setPendingRemoveMemberIndex(null);
  }

  function parseTemplateDraft() {
    if (!selectedGroup) return;
    const parsed = parseTopicReportTemplate({
      rawText: draft.templateRawText,
      topicName: draft.name || selectedGroup.name,
      metrics: draft.metricsText.split(/[,，\n]/).map((item) => item.trim()).filter(Boolean),
      sourceFileName: draft.templateSourceFileName || selectedGroup.reportTemplate?.sourceFileName || "uploaded-template.md"
    });
    setDraft((current) => ({
      ...current,
      templateSourceFileName: parsed.sourceFileName ?? current.templateSourceFileName,
      templateRawText: parsed.rawText,
      templateMarkdown: parsed.markdown,
      templatePrompt: parsed.prompt
    }));
    setNotice({ key: "admin.notice.templateParsed" });
  }

  async function importTemplateFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const rawText = await file.text();
    const parsed = parseTopicReportTemplate({
      rawText,
      topicName: draft.name || selectedGroup?.name || "Topic",
      metrics: draft.metricsText.split(/[,，\n]/).map((item) => item.trim()).filter(Boolean),
      sourceFileName: file.name
    });
    setDraft((current) => ({
      ...current,
      templateSourceFileName: file.name,
      templateRawText: rawText,
      templateMarkdown: parsed.markdown,
      templatePrompt: parsed.prompt
    }));
    setNotice({ key: "admin.notice.templateUploaded", values: { name: file.name } });
  }

  function deleteTopicGroup() {
    if (!selectedGroup) return;
    if (isPendingCreatedGroup) {
      discardPendingCreatedGroup();
      return;
    }
    if (children.length > 0) { setNotice({ key: "admin.notice.deleteChildrenFirst" }); return; }
    const remaining = groups.filter((g) => g.id !== selectedGroup.id);
    const fallback = parentGroup ?? remaining[0];
    const persistenceResult = onGroupsChange(remaining);
    if (!persistenceResult.ok) {
      setNotice({ key: "admin.notice.persistFailed" });
      recordPortalEvent({
        action: "topic_admin.topic.delete",
        actorRole: mode,
        category: "topic_admin",
        errorCode: "topic_setup_persist_failed",
        level: "error",
        message: persistenceResult.error,
        objectId: selectedGroup.id,
        objectType: "topic_group",
        productLineKey: productLine.key,
        result: "failure",
        sourceSystem: "merge_portal",
        topicKey: selectedGroup.key,
        metadata: {
          level: selectedGroup.level,
          parentKey: selectedGroup.parentKey ?? null
        }
      });
      return;
    }
    setSelectedKey(fallback?.key ?? "");
    if (fallback) onSelectedKeyChange(fallback.key);
    setDetailOpen(false);
    setNotice({ key: "admin.notice.deleted", values: { key: selectedGroup.key } });
    recordPortalEvent({
      action: "topic_admin.topic.delete",
      actorRole: mode,
      category: "topic_admin",
      level: "warn",
      objectId: selectedGroup.id,
      objectType: "topic_group",
      productLineKey: productLine.key,
      result: "success",
      sourceSystem: "merge_portal",
      topicKey: selectedGroup.key,
      metadata: {
        level: selectedGroup.level,
        parentKey: selectedGroup.parentKey ?? null
      }
    });
  }

  function discardPendingCreatedGroup() {
    if (!pendingCreatedGroup) return;
    const fallback = pendingCreatedGroup.parentKey
      ? groups.find((group) => group.key === pendingCreatedGroup.parentKey)
      : groups[0];
    setPendingCreatedGroup(null);
    setSelectedKey(fallback?.key ?? "");
    if (fallback) onSelectedKeyChange(fallback.key);
    setDetailOpen(false);
    setNotice({ key: "admin.notice.draftDiscarded" });
  }

  function closeDetailOrDiscardDraft() {
    if (isPendingCreatedGroup) {
      discardPendingCreatedGroup();
      return;
    }
    setDetailOpen(false);
  }

  function toggleTopicGroup(key: string) {
    setExpandedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function openTopicGroupDetail(key: string) {
    setPendingCreatedGroup(null);
    setSelectedKey(key);
    onSelectedKeyChange(key);
    setDetailOpen(true);
  }

  return (
    <section className={`topic-admin ${isSuperAdmin ? "super-admin-view" : "topic-setup-view"}`} aria-label={t(isSuperAdmin ? "superAdmin.aria" : "admin.aria")}>
      {!detailOpen ? (
        <section className="topic-tree-panel topic-list-page">
          {isSuperAdmin && (
            <ProductLineAdminSummary
              productLine={productLine}
              productLines={configuredProductLines}
              t={t}
            />
          )}
          <div className="topic-panel-head">
            <div>
              <p className="eyebrow">{t(isSuperAdmin ? "superAdmin.domain.eyebrow" : "admin.routing.eyebrow")}</p>
              <h2>{t(isSuperAdmin ? "superAdmin.domain.title" : "admin.topicGroup.title")}</h2>
            </div>
            <button className="small-action-button" onClick={addRootTopic} type="button">
              <Plus size={15} />
              {t(isSuperAdmin ? "admin.domain.add" : "admin.addRoot")}
            </button>
          </div>
          <label className="topic-search">
            <Search size={15} />
            <input
              aria-label={t("admin.search.aria")}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("admin.search.placeholder")}
              value={query}
            />
          </label>
          <div className="topic-notice">{t(notice.key, notice.values)}</div>
          <div className="topic-tree" role="tree" aria-label={t(isSuperAdmin ? "admin.domain.tree.aria" : "admin.tree.aria")}>
            {rootGroups.map((group) => (
              <TopicTreeNode
                depth={0}
                expandedKeys={expandedKeys}
                group={group}
                groups={groups}
                key={group.id}
                onSelect={openTopicGroupDetail}
                onToggle={toggleTopicGroup}
                query={query}
                selectedKey={selectedKey}
                taxonomy={isSuperAdmin ? "domain" : "topic"}
                t={t}
              />
            ))}
          </div>
        </section>
      ) : (
        <section className="topic-settings-panel topic-detail-page">
          {isSuperAdmin && !selectedGroupIsDomain && (
            <button className="secondary-button topic-back-button" onClick={closeDetailOrDiscardDraft} type="button">
              <ArrowLeft size={15} />
              {t("admin.backToList")}
            </button>
          )}

          {selectedGroup ? selectedGroupIsDomain ? (
            <DomainDetailPage
              domain={selectedGroup}
              groups={groups}
              onBack={isSuperAdmin ? closeDetailOrDiscardDraft : undefined}
              onCreateTopic={insertChildTopic}
              onOpenTopic={openTopicGroupDetail}
              productLine={productLine}
              t={t}
            />
          ) : (
            <>
              <div className="topic-setup-hero">
                <div>
                  <p className="eyebrow">
                    {isSuperAdmin ? t("admin.settingsEyebrow") : t("topicSetup.eyebrow")}
                  </p>
                  <h2>{selectedGroup.name}</h2>
                  <p>{t("topicSetup.description")}</p>
                </div>
                <div className="setup-stage-strip" aria-label={t("topicSetup.sequence.aria")}>
                  <span>{t("topicSetup.sequence.define")}</span>
                  <span>{t("topicSetup.sequence.contributors")}</span>
                  <span>{t("topicSetup.sequence.routes")}</span>
                </div>
              </div>
              <div className="topic-toolbar">
                {isSuperAdmin && (
                  <button className="secondary-button" disabled={!canInsertChild} onClick={insertChildTopic} type="button">
                    <Plus size={15} />
                    {t("admin.insertChild")}
                  </button>
                )}
                <button className="secondary-button" onClick={saveTopicGroup} type="button">
                  <Save size={15} />
                  {t("admin.save")}
                </button>
                {isSuperAdmin && (
                  <button className="danger-button" onClick={deleteTopicGroup} type="button">
                    <Trash2 size={15} />
                    {t("admin.delete")}
                  </button>
                )}
              </div>
              <div className="topic-notice">{t(notice.key, notice.values)}</div>
              <section className="topic-settings-card">
                <div className="topic-settings-card-head">
                  <div>
                    <h3>{t("topicSetup.definition.title")}</h3>
                    <p>{t("topicSetup.definition.description")}</p>
                  </div>
                </div>
                <div className="topic-form-grid">
                  <label>
                    <span>{t("admin.form.topicIdKey")}</span>
                    <input value={draft.key} onChange={(e) => setDraft({ ...draft, key: e.target.value })} />
                  </label>
                  <label>
                    <span>{t("admin.form.name")}</span>
                    <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                  </label>
                  <label className="topic-goal-field">
                    <span>{t("admin.form.theme")}</span>
                    <input value={draft.theme} onChange={(e) => setDraft({ ...draft, theme: e.target.value })} />
                  </label>
                  <label>
                    <span>{t("admin.form.domain")}</span>
                    <select
                      aria-label={t("admin.form.domain")}
                      onChange={(e) => updateDraftDomain(e.target.value)}
                      value={draft.domainKey}
                    >
                      {domainGroups.map((domain) => (
                        <option key={domain.key} value={domain.key}>{domain.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>{t("admin.form.metrics")}</span>
                    <input value={draft.metricsText} onChange={(e) => setDraft({ ...draft, metricsText: e.target.value })} />
                  </label>
                  <div className="topic-form-field parent-topic-field">
                    <span>{t("admin.form.parent")}</span>
                    <ParentTopicPicker
                      domainKey={draft.domainKey}
                      groups={groups}
                      onChange={(parentKey) => setDraft({ ...draft, parentKey, mergeTargetKey: parentKey })}
                      selectedTopicId={selectedGroup.id}
                      t={t}
                      value={draft.parentKey}
                    />
                  </div>
                  <label className="topic-description-field">
                    <span>{t("admin.form.description")}</span>
                    <textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
                  </label>
                </div>
              </section>
              <section className="topic-settings-card member-key-section">
                <div className="member-key-head">
                  <div>
                    <h3>{t("admin.contributors.title")}</h3>
                    <p>{t("admin.contributors.description")}</p>
                  </div>
                  <div className="member-key-actions">
                    <button className="secondary-button" onClick={addDraftMember} type="button">
                      <Plus size={15} />
                      {t("admin.contributors.add")}
                    </button>
                    <button className="primary-button" onClick={saveTopicGroup} type="button">
                      <Save size={15} />
                      {t("admin.saveTopicSettings")}
                    </button>
                  </div>
                </div>
                <div className="member-key-table" aria-label={t("admin.contributors.table.aria")}>
                  <div className="member-key-row member-key-header">
                    <span>{t("admin.contributors.member")}</span>
                    <span>{t("admin.contributors.email")}</span>
                    <span>{t("admin.contributors.memberKey")}</span>
                    <span>{t("admin.contributors.role")}</span>
                    <span>{t("admin.contributors.templateRole")}</span>
                    <span>{t("admin.contributors.jobFunction")}</span>
                    <span>{t("admin.contributors.pushRoute")}</span>
                    <span>{t("admin.contributors.action")}</span>
                  </div>
                  {draft.contributors.map((member, index) => {
                    const routeKey = routeKeyForContributor(member);
                    const routeKeyCopied = copiedRouteKey === routeKey;
                    return (
                      <div className="member-key-row" key={member.id}>
                        <input
                          aria-label={t("admin.memberName.aria")}
                          value={member.name}
                          onChange={(e) => updateDraftMemberName(index, e.target.value)}
                        />
                        <input
                          aria-label={t("admin.memberEmail.aria")}
                          value={member.email ?? ""}
                          onChange={(e) => updateDraftMember(index, { email: e.target.value })}
                        />
                        <input
                          aria-label={t("admin.memberKey.aria")}
                          value={member.key}
                          onChange={(e) => updateDraftMember(index, { key: e.target.value })}
                        />
                        <select
                          aria-label={t("admin.memberRole.aria")}
                          value={member.role}
                          onChange={(e) => updateDraftMemberRole(index, e.target.value as TopicContributor["role"])}
                        >
                          <option value="pic">PIC</option>
                          <option value="member">{t("admin.contributors.member")}</option>
                          <option value="subtopic">{t("admin.contributors.subtopic")}</option>
                        </select>
                        <select
                          aria-label={t("admin.memberTemplateRole.aria")}
                          value={member.templateRoleKey ?? member.jobFunction ?? (member.role === "pic" ? "member" : member.role)}
                          onChange={(e) => updateDraftMember(index, { templateRoleKey: e.target.value })}
                        >
                          {draft.memberRoleTemplates.map((template) => (
                            <option key={template.id} value={template.roleKey}>
                              {template.label}
                            </option>
                          ))}
                        </select>
                        <input
                          aria-label={t("admin.memberJobFunction.aria")}
                          value={member.jobFunction ?? ""}
                          onChange={(e) => updateDraftMember(index, { jobFunction: e.target.value })}
                        />
                        <div className="route-key-cell">
                          {routeKey ? (
                            <code>{routeKey}</code>
                          ) : (
                            <span className="route-key-placeholder">{t("admin.routeKey.pending")}</span>
                          )}
                          <button
                            aria-label={t("admin.copyRouteKey.aria", {
                              name: member.name || t("admin.contributors.unnamed")
                            })}
                            className={`route-key-copy-button ${routeKeyCopied ? "copied" : ""}`}
                            disabled={!routeKey}
                            onClick={() => copyRouteKey(routeKey)}
                            title={
                              routeKey
                                ? routeKeyCopied
                                  ? t("admin.copyRouteKey.copied")
                                  : t("admin.copyRouteKey.title")
                                : t("admin.routeKey.pending")
                            }
                            type="button"
                          >
                            {routeKeyCopied ? <Check size={15} /> : <Copy size={15} />}
                          </button>
                        </div>
                        <div className="member-row-actions">
                          <button
                            aria-label={t("admin.removeMember.aria", { name: member.name })}
                            className="icon-danger-button"
                            onClick={() => requestRemoveDraftMember(index)}
                            type="button"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
              <section className="topic-settings-card template-section">
                <div className="member-key-head">
                  <div>
                    <h3>{t("admin.template.family.title")}</h3>
                    <p>{t("admin.template.family.description")}</p>
                  </div>
                  <div className="template-actions">
                    <label className="secondary-button template-upload-button">
                      <Upload size={15} />
                      {t("admin.template.upload")}
                      <input
                        accept=".md,.markdown,.txt,.text"
                        aria-label={t("admin.template.picOutput.upload.aria")}
                        className="template-upload-input"
                        onChange={importTemplateFile}
                        type="file"
                      />
                    </label>
                    <button className="secondary-button" onClick={parseTemplateDraft} type="button">
                      <Lightbulb size={15} />
                      {t("admin.template.parse")}
                    </button>
                  </div>
                </div>
                {draft.templateSourceFileName && (
                  <div className="template-source-file">
                    {t("admin.template.picOutput.sourceFile", { name: draft.templateSourceFileName })}
                  </div>
                )}
                <div className="template-grid">
                  <label>
                    <span>{t("admin.template.picOutput.raw")}</span>
                    <textarea
                      aria-label={t("admin.template.picOutput.raw")}
                      value={draft.templateRawText}
                      onChange={(e) => setDraft({ ...draft, templateRawText: e.target.value })}
                    />
                  </label>
                  <label>
                    <span>{t("admin.template.picOutput.markdown")}</span>
                    <textarea
                      aria-label={t("admin.template.picOutput.markdown")}
                      value={draft.templateMarkdown}
                      onChange={(e) => setDraft({ ...draft, templateMarkdown: e.target.value })}
                    />
                  </label>
                  <label className="template-prompt-field">
                    <span>{t("admin.template.picOutput.prompt")}</span>
                    <textarea
                      aria-label={t("admin.template.picOutput.prompt")}
                      value={draft.templatePrompt}
                      onChange={(e) => setDraft({ ...draft, templatePrompt: e.target.value })}
                    />
                  </label>
                  <label className="template-prompt-field">
                    <span>{t("admin.template.mergePrompt")}</span>
                    <textarea
                      aria-label={t("admin.template.mergePrompt")}
                      value={draft.picMergePrompt}
                      onChange={(e) => setDraft({ ...draft, picMergePrompt: e.target.value })}
                    />
                  </label>
                </div>
                <div className="member-role-template-editor">
                  <div className="topic-settings-card-head">
                    <div>
                      <h4>{t("admin.template.roleTemplates.title")}</h4>
                      <p>{t("admin.template.roleTemplates.description")}</p>
                    </div>
                    <button className="secondary-button" onClick={addRoleTemplateDraft} type="button">
                      <Plus size={15} />
                      {t("admin.template.roleTemplates.add")}
                    </button>
                  </div>
                  <div className="role-template-list">
                    {draft.memberRoleTemplates.map((template) => (
                      <div className="role-template-row" key={template.id}>
                        <input
                          aria-label={t("admin.template.roleTemplates.key")}
                          value={template.roleKey}
                          onChange={(event) => updateRoleTemplateDraft(template.id, { roleKey: event.target.value })}
                        />
                        <input
                          aria-label={t("admin.template.roleTemplates.label")}
                          value={template.label}
                          onChange={(event) => updateRoleTemplateDraft(template.id, { label: event.target.value })}
                        />
                        <textarea
                          aria-label={t("admin.template.roleTemplates.markdown")}
                          value={template.markdown}
                          onChange={(event) => updateRoleTemplateDraft(template.id, { markdown: event.target.value })}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </section>
              {pendingRemoveMemberIndex !== null && draft.contributors[pendingRemoveMemberIndex] && (
                <div className="confirm-dialog-backdrop">
                  <div aria-labelledby="remove-contributor-title" aria-modal="true" className="confirm-dialog" role="dialog">
                    <h3 id="remove-contributor-title">{t("admin.removeMember.confirm.title")}</h3>
                    <p>
                      {t("admin.removeMember.confirm.body", {
                        name: draft.contributors[pendingRemoveMemberIndex].name
                      })}
                    </p>
                    <div className="confirm-dialog-actions">
                      <button className="secondary-button" onClick={() => setPendingRemoveMemberIndex(null)} type="button">
                        {t("admin.cancel")}
                      </button>
                      <button className="danger-button" onClick={confirmRemoveDraftMember} type="button">
                        <Trash2 size={15} />
                        {t("admin.removeMember.confirm.action")}
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {picRoleConflict && (
                <div className="confirm-dialog-backdrop">
                  <div aria-labelledby="pic-role-conflict-title" aria-modal="true" className="confirm-dialog" role="dialog">
                    <h3 id="pic-role-conflict-title">{t("admin.picConflict.title")}</h3>
                    <p>
                      {t("admin.picConflict.body", {
                        attemptedName: picRoleConflict.attemptedName,
                        currentPic: picRoleConflict.currentPicName
                      })}
                    </p>
                    <div className="confirm-dialog-actions">
                      <button className="secondary-button" onClick={() => setPicRoleConflict(null)} type="button">
                        {t("admin.picConflict.action")}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="empty-state">{t("empty.noTopicGroupSelected")}</div>
          )}
        </section>
      )}
    </section>
  );
}

function DomainDetailPage({
  domain,
  groups,
  onBack,
  onCreateTopic,
  onOpenTopic,
  productLine,
  t
}: {
  domain: TopicGroup;
  groups: TopicGroup[];
  onBack?: () => void;
  onCreateTopic: () => void;
  onOpenTopic: (key: string) => void;
  productLine: ProductLine;
  t: TFunction;
}) {
  const domainTopics = sortTopicGroups(
    groups.filter((group) => group.key !== domain.key && domainKeyForGroup(group, groups) === domain.key)
  );
  const rootTopics = sortTopicGroups(groups.filter((group) => group.parentKey === domain.key));
  const picContributor = domain.contributors.find((contributor) => contributor.role === "pic");
  const subtopicCount = domainTopics.filter((topic) => topic.level === "L3").length;

  return (
    <section className="domain-detail-page" aria-label={t("domain.detail.aria", { name: domain.name })}>
      {onBack && (
        <button className="secondary-button topic-back-button" onClick={onBack} type="button">
          <ArrowLeft size={15} />
          {t("admin.backToList")}
        </button>
      )}
      <div className="domain-detail-hero">
        <div>
          <p className="eyebrow">{t("domain.detail.eyebrow")}</p>
          <h2>{domain.name}</h2>
          <p>{domain.description || t("domain.detail.descriptionFallback")}</p>
        </div>
        <button className="primary-button" onClick={onCreateTopic} type="button">
          <Plus size={15} />
          {t("domain.detail.newTopic")}
        </button>
      </div>

      <div className="domain-detail-grid">
        <article className="domain-meta-card">
          <span>{t("domain.detail.productLine")}</span>
          <strong>{productLine.name}</strong>
          <code>/{productLine.key}</code>
        </article>
        <article className="domain-meta-card">
          <span>{t("domain.detail.domainKey")}</span>
          <strong>{domain.key}</strong>
          <code>{domain.id}</code>
        </article>
        <article className="domain-meta-card">
          <span>{t("domain.detail.pic")}</span>
          <strong>{picContributor?.name ?? domain.pic}</strong>
          <code>{picContributor?.email ?? "-"}</code>
        </article>
        <article className="domain-meta-card">
          <span>{t("domain.detail.topicCount")}</span>
          <strong>{domainTopics.length}</strong>
          <code>{t("domain.detail.subtopicCount", { count: subtopicCount })}</code>
        </article>
      </div>

      <section className="topic-settings-card domain-topic-card">
        <div className="topic-settings-card-head">
          <div>
            <h3>{t("domain.detail.topics.title")}</h3>
            <p>{t("domain.detail.topics.description")}</p>
          </div>
        </div>
        {rootTopics.length > 0 ? (
          <div className="domain-topic-tree" role="tree" aria-label={t("domain.detail.topics.aria")}>
            {rootTopics.map((topic) => (
              <DomainTopicSummaryNode
                depth={0}
                groups={groups}
                key={topic.id}
                onOpenTopic={onOpenTopic}
                topic={topic}
                t={t}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state domain-topic-empty">{t("domain.detail.topics.empty")}</div>
        )}
      </section>
    </section>
  );
}

function DomainTopicSummaryNode({
  depth,
  groups,
  onOpenTopic,
  topic,
  t
}: {
  depth: number;
  groups: TopicGroup[];
  onOpenTopic: (key: string) => void;
  topic: TopicGroup;
  t: TFunction;
}) {
  const children = sortTopicGroups(groups.filter((group) => group.parentKey === topic.key));

  return (
    <div className="domain-topic-node" role="treeitem" aria-expanded={children.length > 0 ? true : undefined}>
      <button
        className="domain-topic-row"
        onClick={() => onOpenTopic(topic.key)}
        style={{ paddingLeft: 12 + depth * 20 }}
        type="button"
      >
        <span className="topic-level">{t(domainTaxonomyLabelKeys[topic.level])}</span>
        <span className="topic-tree-label">
          <strong>{topic.name}</strong>
          <code>{topic.key}</code>
        </span>
        <span className="domain-topic-meta">
          {t("domain.detail.contributors", {
            count: topic.contributors.filter((contributor) => contributor.role !== "subtopic").length
          })}
        </span>
      </button>
      {children.length > 0 && (
        <div className="domain-topic-children">
          {children.map((child) => (
            <DomainTopicSummaryNode
              depth={depth + 1}
              groups={groups}
              key={child.id}
              onOpenTopic={onOpenTopic}
              topic={child}
              t={t}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ParentTopicPicker({
  domainKey,
  groups,
  onChange,
  selectedTopicId,
  t,
  value
}: {
  domainKey: string;
  groups: TopicGroup[];
  onChange: (parentKey: string) => void;
  selectedTopicId: string;
  t: TFunction;
  value: string;
}) {
  const [open, setOpen] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => topicKeysWithChildren(groups));
  const selectedParent = value ? groups.find((group) => group.key === value) : undefined;
  const excludedKeys = useMemo(() => {
    const selectedTopic = groups.find((group) => group.id === selectedTopicId);
    return selectedTopic ? topicDescendantKeys(groups, selectedTopic.key) : new Set<string>();
  }, [groups, selectedTopicId]);
  const rootGroups = useMemo(
    () =>
      sortTopicGroups(
        groups.filter((group) =>
          group.level !== "L1" &&
          group.parentKey === domainKey &&
          !excludedKeys.has(group.key)
        )
      ),
    [domainKey, excludedKeys, groups]
  );

  function toggleTopicGroup(key: string) {
    setExpandedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function chooseParent(parentKey: string) {
    onChange(parentKey);
    setOpen(false);
  }

  return (
    <div className="parent-topic-picker">
      <button
        aria-expanded={open}
        aria-label={t("admin.parent.aria")}
        className="parent-topic-trigger"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <span className="parent-topic-trigger-label">
          {selectedParent ? selectedParent.name : t("admin.form.root")}
          {selectedParent && <code>{selectedParent.key}</code>}
        </span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="parent-topic-tree" role="tree" aria-label={t("admin.parent.tree.aria")}>
          <button
            className={`parent-topic-root ${value ? "" : "selected"}`}
            onClick={() => chooseParent("")}
            type="button"
          >
            {t("admin.form.root")}
          </button>
          {rootGroups.map((group) => (
            <ParentTopicTreeNode
              depth={0}
              expandedKeys={expandedKeys}
              excludedKeys={excludedKeys}
              group={group}
              groups={groups}
              key={group.id}
              onSelect={chooseParent}
              onToggle={toggleTopicGroup}
              selectedKey={value}
              t={t}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ParentTopicTreeNode({
  depth,
  expandedKeys,
  excludedKeys,
  group,
  groups,
  onSelect,
  onToggle,
  selectedKey,
  t
}: {
  depth: number;
  expandedKeys: Set<string>;
  excludedKeys: Set<string>;
  group: TopicGroup;
  groups: TopicGroup[];
  onSelect: (key: string) => void;
  onToggle: (key: string) => void;
  selectedKey: string;
  t: TFunction;
}) {
  const children = sortTopicGroups(
    groups.filter((candidate) => candidate.parentKey === group.key && !excludedKeys.has(candidate.key))
  );
  const isExpanded = expandedKeys.has(group.key);
  const hasChildren = children.length > 0;

  return (
    <div className="parent-topic-node" role="treeitem" aria-expanded={hasChildren ? isExpanded : undefined}>
      <div className={`parent-topic-row ${selectedKey === group.key ? "selected" : ""}`}>
        <button
          aria-label={t(isExpanded ? "admin.disclosure.collapse" : "admin.disclosure.expand", { name: group.name })}
          className="topic-disclosure"
          disabled={!hasChildren}
          onClick={() => onToggle(group.key)}
          style={{ marginLeft: depth * 18 }}
          type="button"
        >
          {hasChildren ? isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} /> : null}
        </button>
        <button className="parent-topic-select" onClick={() => onSelect(group.key)} type="button">
          <span>{group.name}</span>
          <code>{group.key}</code>
        </button>
      </div>
      {isExpanded && children.length > 0 && (
        <div className="parent-topic-children">
          {children.map((child) => (
            <ParentTopicTreeNode
              depth={depth + 1}
              expandedKeys={expandedKeys}
              excludedKeys={excludedKeys}
              group={child}
              groups={groups}
              key={child.id}
              onSelect={onSelect}
              onToggle={onToggle}
              selectedKey={selectedKey}
              t={t}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProductLineAdminSummary({
  productLine,
  productLines: configuredProductLines,
  t
}: {
  productLine: ProductLine;
  productLines: ProductLine[];
  t: TFunction;
}) {
  return (
    <section className="product-line-admin-card" aria-label={t("superAdmin.productLine.aria")}>
      <div className="product-line-admin-head">
        <div>
          <p className="eyebrow">{t("superAdmin.productLine.eyebrow")}</p>
          <h3>{productLine.name}</h3>
        </div>
        <div className="product-line-admin-meta">
          <span>
            {t("superAdmin.productLine.url")}
            <code>/{productLine.key}</code>
          </span>
          <span>
            {t("superAdmin.productLine.superAdmin")}
            <strong>{productLine.superAdminEmail}</strong>
          </span>
        </div>
      </div>
      <div className="product-line-registry" aria-label={t("superAdmin.registry.aria")}>
        {configuredProductLines.map((line) => (
          <span className={line.key === productLine.key ? "active" : ""} key={line.key}>
            <strong>{line.name}</strong>
            <code>/{line.key}</code>
            <em>{line.superAdminEmail}</em>
          </span>
        ))}
      </div>
    </section>
  );
}

function TopicTreeNode({
  depth, expandedKeys, group, groups, onSelect, onToggle, query, selectedKey, taxonomy = "topic", t
}: {
  depth: number;
  expandedKeys: Set<string>;
  group: TopicGroup;
  groups: TopicGroup[];
  onSelect: (key: string) => void;
  onToggle: (key: string) => void;
  query: string;
  selectedKey: string;
  taxonomy?: "topic" | "domain";
  t: TFunction;
}) {
  const children = sortTopicGroups(groups.filter((g) => g.parentKey === group.key));
  const visibleChildren = children.filter((child) => topicSubtreeMatches(child, groups, query));
  const searching = query.trim().length > 0;
  const isExpanded = searching || expandedKeys.has(group.key);
  const hasChildren = children.length > 0;
  if (!topicSubtreeMatches(group, groups, query)) return null;

  return (
    <div className="topic-tree-node" role="treeitem" aria-expanded={hasChildren ? isExpanded : undefined}>
      <div
        className={`topic-tree-row ${selectedKey === group.key ? "selected" : ""}`}
        style={{ paddingLeft: 6 + depth * 18 }}
      >
        <button
          aria-label={t(isExpanded ? "admin.disclosure.collapse" : "admin.disclosure.expand", { name: group.name })}
          className="topic-disclosure"
          disabled={!hasChildren}
          onClick={() => onToggle(group.key)}
          type="button"
        >
          {hasChildren ? isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} /> : null}
        </button>
        <button className="topic-tree-select" onClick={() => onSelect(group.key)} type="button">
          <span className="topic-level">
            {taxonomy === "domain" ? t(domainTaxonomyLabelKeys[group.level]) : group.level}
          </span>
          <span className="topic-tree-label">
            <strong>{group.name}</strong>
            <code>{group.key}</code>
          </span>
        </button>
      </div>
      {isExpanded && visibleChildren.length > 0 && (
        <div className="topic-tree-children">
          {visibleChildren.map((child) => (
            <TopicTreeNode
              depth={depth + 1}
              expandedKeys={expandedKeys}
              group={child}
              groups={groups}
              key={child.id}
              onSelect={onSelect}
              onToggle={onToggle}
              query={query}
              selectedKey={selectedKey}
              taxonomy={taxonomy}
              t={t}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function StatusPill({ label, value, tone }: { label: string; value: number; tone: "green" | "red" | "amber" | "blue" }) {
  return (
    <span className={`summary-pill ${tone}`}>
      <strong>{value}</strong>
      {label}
    </span>
  );
}

// ─── Pure helpers ─────────────────────────────────────────────────────────────

function toTopicGroupDraft(group: TopicGroup, groups: TopicGroup[]): TopicGroupDraft {
  const family = getTopicReportTemplateFamily(group);
  return {
    key: group.key,
    name: group.name,
    domainKey: domainKeyForGroup(group, groups),
    theme: group.theme,
    metricsText: group.metrics.join(", "),
    parentKey: parentTopicKeyForGroup(group, groups),
    contributors: group.contributors.map((m) => ({ ...m })),
    description: group.description,
    mergeTargetKey: group.mergeTargetKey ?? "",
    cadence: group.cadence,
    templateSourceFileName: family.picOutput.sourceFileName ?? "",
    templateRawText: family.picOutput.rawText,
    templateMarkdown: family.picOutput.markdown,
    templatePrompt: family.picOutput.prompt,
    picMergePrompt: family.picMergePrompt,
    memberRoleTemplates: family.memberRoleTemplates.map((template) => ({ ...template })),
    selectedRoleTemplateId: family.memberRoleTemplates[0]?.id ?? ""
  };
}

/* v8 ignore next */
function emptyTopicGroupDraft(): TopicGroupDraft {
  return {
    key: "",
    name: "",
    domainKey: "",
    theme: "",
    metricsText: "",
    parentKey: "",
    contributors: [],
    description: "",
    mergeTargetKey: "",
    cadence: "weekly",
    templateSourceFileName: "",
    templateRawText: "",
    templateMarkdown: "",
    templatePrompt: "",
    picMergePrompt: "",
    memberRoleTemplates: [],
    selectedRoleTemplateId: ""
  };
}

function nextRoleTemplateKey(templates: TopicMemberRoleReportTemplate[]): string {
  let index = templates.length + 1;
  const existing = new Set(templates.map((template) => template.roleKey));
  while (existing.has(`role-${index}`)) index += 1;
  return `role-${index}`;
}

function createDomainGroup(groups: TopicGroup[], productLineKey: string): TopicGroup {
  const key = makeUniqueTopicGroupKey(groups, "new-domain");
  return {
    id: `domain-${key.replace(/[^a-z0-9]+/gi, "-")}`,
    productLineKey,
    key,
    name: "New Domain",
    level: "L1",
    theme: "New Domain",
    metrics: [],
    pic: "Unassigned",
    memberCount: 0,
    contributors: [],
    description: "",
    cadence: "weekly",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  };
}

function createTopicGroup(groups: TopicGroup[], productLineKey: string, parent?: TopicGroup): TopicGroup {
  const level = parent ? nextTopicLevel(parent.level) ?? "L3" : "L1";
  const key = makeUniqueTopicGroupKey(groups, parent ? `${parent.key}.new-topic` : "new-topic");
  return {
    id: `tg-${key.replace(/[^a-z0-9]+/gi, "-")}`,
    productLineKey,
    key,
    name: "New Topic",
    level,
    parentKey: parent?.key,
    theme: "New Topic",
    metrics: [],
    pic: parent?.pic ?? "Unassigned",
    memberCount: 0,
    contributors: [],
    description: "",
    mergeTargetKey: parent?.key,
    cadence: parent?.cadence ?? "weekly",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  };
}

function domainKeyForGroup(group: TopicGroup, groups: TopicGroup[]): string {
  if (group.level === "L1") return group.key;
  let current: TopicGroup | undefined = group;
  const visited = new Set<string>();
  while (current?.parentKey && !visited.has(current.parentKey)) {
    visited.add(current.parentKey);
    const parent = groups.find((candidate) => candidate.key === current?.parentKey);
    if (!parent) break;
    if (parent.level === "L1") return parent.key;
    current = parent;
  }
  return groups.find((candidate) => candidate.level === "L1")?.key ?? "";
}

function parentTopicKeyForGroup(group: TopicGroup, groups: TopicGroup[]): string {
  if (!group.parentKey) return "";
  const parent = groups.find((candidate) => candidate.key === group.parentKey);
  return parent && parent.level !== "L1" ? parent.key : "";
}

function productLineKeyFromPath(pathname: string): string {
  const slug = pathname.split("/").filter(Boolean)[0];
  return productLines.some((line) => line.key === slug) ? slug : productLines[0].key;
}

function surfaceFromPath(pathname: string): Surface {
  const [, surfaceSegment] = pathname.split("/").filter(Boolean);
  if (surfaceSegment === "account") return "account";
  if (surfaceSegment === "docs") return "docs";
  if (surfaceSegment === "knowledge-audit") return "knowledgeAudit";
  if (surfaceSegment === "metrics") return "metrics";
  if (surfaceSegment === "super-admin") return "superAdmin";
  if (surfaceSegment === "topic-setup") return "topicSetup";
  return surfaceSegment === "reports" ? "reports" : "desk";
}

function pathForSurface(productLineKey: string, surface: Surface): string {
  if (surface === "account") return `/${productLineKey}/account`;
  if (surface === "docs") return `/${productLineKey}/docs`;
  if (surface === "knowledgeAudit") return `/${productLineKey}/knowledge-audit`;
  if (surface === "metrics") return `/${productLineKey}/metrics`;
  if (surface === "superAdmin") return `/${productLineKey}/super-admin`;
  if (surface === "topicSetup") return `/${productLineKey}/topic-setup`;
  return surface === "reports" ? `/${productLineKey}/reports` : `/${productLineKey}`;
}

function reportRouteFromPath(pathname: string):
  | { kind: "none" }
  | { kind: "topic"; topicKey: string }
  | { kind: "report"; reportId: string } {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[1] !== "reports") return { kind: "none" };
  if (segments[2] === "topic" && segments[3]) return { kind: "topic", topicKey: decodeURIComponent(segments[3]) };
  if (segments[2] === "report" && segments[3]) return { kind: "report", reportId: decodeURIComponent(segments[3]) };
  return { kind: "none" };
}

function nextTopicLevel(level: TopicLevel): TopicLevel | undefined {
  return topicLevelOrder[topicLevelOrder.indexOf(level) + 1];
}

function makeUniqueTopicGroupKey(groups: TopicGroup[], baseKey: string): string {
  const base = normalizeTopicGroupKey(baseKey) || "new-topic";
  const existing = new Set(groups.map((g) => g.key));
  if (!existing.has(base)) return base;
  let suffix = 2;
  while (existing.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

function sortTopicGroups(groups: TopicGroup[]): TopicGroup[] {
  return [...groups].sort((a, b) => a.key.localeCompare(b.key));
}

function latestPublishedReportForTopic(reports: PublishedReport[], topicKey: string): PublishedReport | null {
  return reports
    .filter((report) => report.topicKey === topicKey && report.status === "published")
    .sort((a, b) => b.outputAt.localeCompare(a.outputAt))[0] ?? null;
}

function cloneTopicGroup(group: TopicGroup): TopicGroup {
  return {
    ...group,
    metrics: [...group.metrics],
    contributors: group.contributors.map((contributor) => ({ ...contributor })),
    reportTemplate: group.reportTemplate ? { ...group.reportTemplate } : undefined,
    inboxStatus: { ...group.inboxStatus }
  };
}

function cloneTopicGroups(groups: TopicGroup[]): TopicGroup[] {
  return groups.map(cloneTopicGroup);
}

function readStoredTopicGroups(seedGroups: TopicGroup[]): TopicGroup[] | undefined {
  try {
    const raw = window.localStorage.getItem(TOPIC_GROUPS_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    const storedGroups = parseStoredTopicGroupsPayload(parsed);
    if (!storedGroups) return undefined;
    return mergeStoredTopicGroups(seedGroups, storedGroups);
  } catch {
    return undefined;
  }
}

function parseStoredTopicGroupsPayload(parsed: unknown): TopicGroup[] | undefined {
  if (Array.isArray(parsed)) return parsed as TopicGroup[];
  if (!parsed || typeof parsed !== "object") return undefined;
  const payload = parsed as { groups?: unknown; schemaVersion?: unknown };
  if (payload.schemaVersion !== TOPIC_GROUPS_STORAGE_VERSION || !Array.isArray(payload.groups)) {
    return undefined;
  }
  return payload.groups as TopicGroup[];
}

function mergeStoredTopicGroups(seedGroups: TopicGroup[], storedGroups: TopicGroup[]): TopicGroup[] {
  const mergedGroups = cloneTopicGroups(seedGroups);
  for (const storedGroup of cloneTopicGroups(storedGroups)) {
    const existingIndex = mergedGroups.findIndex(
      (seedGroup) =>
        seedGroup.id === storedGroup.id ||
        (seedGroup.productLineKey === storedGroup.productLineKey && seedGroup.key === storedGroup.key)
    );
    if (existingIndex >= 0) {
      mergedGroups[existingIndex] = { ...mergedGroups[existingIndex], ...storedGroup };
      continue;
    }
    mergedGroups.push(storedGroup);
  }
  return syncSubtopicContributors(recalculateTopicLevels(mergedGroups));
}

function writeStoredTopicGroups(groups: TopicGroup[]): TopicGroupsPersistenceResult {
  try {
    window.localStorage.setItem(
      TOPIC_GROUPS_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: TOPIC_GROUPS_STORAGE_VERSION,
        groups
      })
    );
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Failed to persist Topic setup."
    };
  }
}

function reportScopeMatches(group: TopicGroup, groups: TopicGroup[], scope: TopicLifecycleStatus): boolean {
  const lifecycle = group.lifecycleStatus ?? "ongoing";
  if (lifecycle === scope) return true;
  return groups
    .filter((candidate) => candidate.parentKey === group.key)
    .some((child) => reportScopeMatches(child, groups, scope));
}

function topicKeysWithChildren(groups: TopicGroup[]): Set<string> {
  return new Set(
    groups
      .filter((g) => groups.some((candidate) => candidate.parentKey === g.key))
      .map((g) => g.key)
  );
}

function topicAncestorKeys(group: TopicGroup, groups: TopicGroup[]): string[] {
  const ancestors: string[] = [];
  let parentKey = group.parentKey;
  while (parentKey) {
    ancestors.push(parentKey);
    parentKey = groups.find((g) => g.key === parentKey)?.parentKey;
  }
  return ancestors;
}

function formatPortalTimestamp(date = new Date()): string {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function topicGroupBreadcrumb(group: TopicGroup, groups: TopicGroup[]): string[] {
  const ancestors = topicAncestorKeys(group, groups)
    .map((key) => groups.find((g) => g.key === key)?.name ?? key)
    .reverse();
  return [...ancestors, group.name];
}

function topicDescendantKeys(groups: TopicGroup[], key: string): Set<string> {
  const keys = new Set<string>([key]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const group of groups) {
      if (group.parentKey && keys.has(group.parentKey) && !keys.has(group.key)) {
        keys.add(group.key);
        changed = true;
      }
    }
  }
  return keys;
}

function topicSubtreeMatches(group: TopicGroup, groups: TopicGroup[], query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  const haystack = [group.key, group.name, group.pic, group.parentKey ?? "", group.mergeTargetKey ?? ""]
    .join(" ")
    .toLowerCase();
  if (haystack.includes(normalized)) return true;
  return groups
    .filter((g) => g.parentKey === group.key)
    .some((child) => topicSubtreeMatches(child, groups, query));
}
