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
import { useEffect, useMemo, useState, type ChangeEvent, type Dispatch, type SetStateAction } from "react";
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
import { compiledReports, feedbacks, productLines, publishedReports, pushes, topicGroups as seedTopicGroups } from "./data";
import {
  createTranslator,
  getInitialLanguage,
  languageOptions,
  persistLanguage,
  type I18nKey,
  type LanguageCode,
  type TFunction
} from "./i18n";
import {
  contributorRouteKey,
  normalizeContributorKey,
  normalizeTopicGroupKey,
  parseTopicReportTemplate,
  recalculateTopicLevels,
  syncSubtopicContributors,
  validateParentChange
} from "./topic-model";
import type {
  Feedback,
  PublishedReport,
  Push,
  SignalKind,
  TopicCadence,
  ProductLine,
  TopicGroup,
  TopicLifecycleStatus,
  TopicLevel,
  TopicContributor
} from "./types";

type Surface = "desk" | "reports" | "metrics" | "docs" | "topicSetup" | "superAdmin" | "account";
type InboxTab = "reports" | "signals";
type ReportViewMode = "recent" | "topic";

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
  account: "surface.account.title"
};

const domainTaxonomyLabelKeys: Record<TopicLevel, I18nKey> = {
  L1: "superAdmin.taxonomy.domain",
  L2: "superAdmin.taxonomy.topic",
  L3: "superAdmin.taxonomy.subtopic"
};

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
  const [topicGroups, setTopicGroups] = useState<TopicGroup[]>(seedTopicGroups);
  const [portalPushes, setPortalPushes] = useState<Push[]>(pushes);
  const [portalFeedbacks, setPortalFeedbacks] = useState<Feedback[]>(feedbacks);
  const [selectedTopicKey, setSelectedTopicKey] = useState(
    () => productLines.find((line) => line.key === productLineKeyFromPath(window.location.pathname))?.defaultTopicKey ?? "growth.checkout"
  );
  const [adminLaunch, setAdminLaunch] = useState({ detailOpen: false, token: 0 });
  const [inboxTab, setInboxTab] = useState<InboxTab>("reports");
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

  useEffect(() => { persistLanguage(language); }, [language]);

  const currentProductLine = productLines.find((line) => line.key === productLineKey) ?? productLines[0];
  const isCurrentProductLineSuperAdmin = isProductLineSuperAdmin(authUser, currentProductLine);
  const productLineTopicGroups = useMemo(
    () => topicGroups.filter((group) => group.productLineKey === currentProductLine.key),
    [currentProductLine.key, topicGroups]
  );
  const productLinePublishedReports = useMemo(
    () =>
      publishedReports
        .filter((report) => report.productLineKey === currentProductLine.key)
        .sort((a, b) => b.outputAt.localeCompare(a.outputAt))
        .slice(0, 100),
    [currentProductLine.key]
  );
  const selectedTopicGroup =
    productLineTopicGroups.find((g) => g.key === selectedTopicKey) ?? productLineTopicGroups[0];
  const topicBreadcrumb = selectedTopicGroup
    ? topicGroupBreadcrumb(selectedTopicGroup, productLineTopicGroups).join(" / ")
    : selectedTopicKey;
  const parentGroup = selectedTopicGroup?.parentKey
    ? productLineTopicGroups.find((g) => g.key === selectedTopicGroup.parentKey)
    : undefined;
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

  function updateProductLineTopicGroups(action: SetStateAction<TopicGroup[]>) {
    setTopicGroups((current) => {
      const scopedGroups = current.filter((group) => group.productLineKey === currentProductLine.key);
      const otherGroups = current.filter((group) => group.productLineKey !== currentProductLine.key);
      const nextScopedGroups = typeof action === "function" ? action(scopedGroups) : action;
      return [...otherGroups, ...nextScopedGroups];
    });
  }

  const inboxPushes = useMemo(
    () => portalPushes.filter((p) => scopedKeys.has(p.topicKey)),
    [portalPushes, scopedKeys]
  );
  const reportPushes = useMemo(
    () => inboxPushes.filter((p) => p.lane === "report"),
    [inboxPushes]
  );
  const signalPushes = useMemo(
    () => inboxPushes.filter((p) => p.lane === "signal"),
    [inboxPushes]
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

  function openReports() {
    openSurface("reports");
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
    setPortalPushes((current) =>
      current.map((item) => (item.id === push.id ? { ...item, status: "merged_up" } : item))
    );
    setPortalFeedbacks((current) => [
      {
        id: `fb-merge-${push.id}-${Date.now()}`,
        targetPushId: push.id,
        targetTopicKey: push.topicKey,
        authorMemberKey: selectedTopicGroup?.contributors.find((member) => member.role === "pic")?.key ?? "pic",
        authorDisplayName: selectedTopicGroup?.pic ?? "PIC",
        body: t("feedback.mergeUp.done", { target: parentGroup.key }),
        kind: "merged_up_notice",
        visibility: "topic_visible",
        propagatesToUpstream: push.sourceKind === "subtopic",
        createdAt: formatPortalTimestamp(),
        pullStatus: "pending"
      },
      ...current
    ]);
  }

  function handleGenerateDraft() {
    const draft =
      compiledReport?.draftBody ??
      `## ${selectedTopicGroup?.name} Report\n\n[AI-generated draft based on ${reportPushes.length} report(s) and ${signalPushes.length} signal(s)]\n\nKey points from this period:\n${inboxPushes
        .slice(0, 3)
        .map((p) => `- ${p.title}: ${p.body.slice(0, 80)}...`)
        .join("\n")}`;
    setDraftBody(draft);
  }

  function handleSendComment() {
    if (!newComment.trim() || !selectedPush) return;
    setPortalFeedbacks((current) => [
      {
        id: `fb-local-${Date.now()}`,
        targetPushId: selectedPush.id,
        targetTopicKey: selectedPush.topicKey,
        authorMemberKey: selectedTopicGroup?.contributors.find((member) => member.role === "pic")?.key ?? "pic",
        authorDisplayName: selectedTopicGroup?.pic ?? "PIC",
        body: newComment.trim(),
        kind: "comment",
        visibility: commentVisibility,
        propagatesToUpstream: selectedPush.sourceKind === "subtopic",
        createdAt: formatPortalTimestamp(),
        pullStatus: "pending"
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

        <div className="scope-context-row">
          <div className="scope-controls" aria-label={t("scope.aria")}>
            <label className="topic-scope-control language-control">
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
            <label className="topic-scope-control">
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
            <span className="product-line-scope">
              {currentProductLine.name}
              <code>/{currentProductLine.key}</code>
            </span>
            <span>{topicBreadcrumb}</span>
          </div>
          {surface === "desk" && (
            <div className="push-summary" aria-label="Inbox summary">
              <StatusPill label={t("scope.summary.reports")} value={inboxSummary.reports} tone="blue" />
              <StatusPill label={t("scope.summary.signals")} value={inboxSummary.signals} tone="amber" />
              <StatusPill label={t("scope.summary.feedback")} value={inboxSummary.pendingFeedback} tone="red" />
            </div>
          )}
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
      ) : surface === "reports" ? (
        <ReportSharingSurface
          groups={productLineTopicGroups}
          mode={reportViewMode}
          onModeChange={setReportViewMode}
          onReportSelect={selectPublishedReport}
          onTopicSelect={selectReportTopic}
          productLine={currentProductLine}
          reports={productLinePublishedReports}
          selectedReportId={selectedPublishedReportId}
          selectedTopicKey={selectedReportTopicKey}
          t={t}
        />
      ) : surface === "metrics" ? (
        <MetricsManagementEntrySurface productLine={currentProductLine} t={t} />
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
                  {inboxTab === "reports" ? t("inbox.empty.reports") : t("inbox.empty.signals")}
                </div>
              ) : (
                tabPushes.map((push) => (
                  <PushCard
                    feedbackCount={portalFeedbacks.filter((fb) => fb.targetPushId === push.id).length}
                    key={push.id}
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
                  />
                ))
              )}
            </div>
          </aside>

          <section className="topic-workbench" aria-label="Topic workbench">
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

type MetricsProductTab = "sets" | "registry" | "keys";
type DemoMetricRow = {
  definition: string;
  domain: string;
  id: string;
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
  valueType: "compact" | "currency" | "number" | "percent" | "string";
  write: string;
};
type DemoMetricAccessKey = {
  created: string;
  email: string;
  fingerprint: string;
  id: string;
  lastUsed: string;
  name: string;
  scopes: string[];
};
type DemoMetricSet = {
  admin: string;
  id: string;
  name: string;
  owner: string;
  rowIds: string[];
};

const demoMetricRows: DemoMetricRow[] = [
  metricRow("mau", "App Growth", "MAU", "", "MAU", "18.6M", "compact", "App", "Monthly active users across ShopeePay App.", "COUNT(DISTINCT user_id)"),
  metricRow("mtu", "App Growth", "MTU", "", "MTU", "7.4M", "compact", "App", "Monthly transacting users in App.", "COUNT(DISTINCT user_id) WHERE tx_count > 0"),
  metricRow("monthly-installs", "App Growth", "App Monthly Installs", "", "App Monthly Installs", "1.2M", "compact", "App", "Monthly completed app installs.", "COUNT(*) FROM installs"),
  metricRow("app-mtu-mau", "App Growth", "App MTU/MAU %", "", "App MTU/MAU %", "39.8%", "percent", "App", "MTU divided by MAU.", "mtu / mau"),
  metricRow("app-mtu-spp-mtu", "App Growth", "App MTU/SPP MTU %", "", "App MTU / SPP MTU %", "74.5%", "percent", "App", "App MTU contribution to total SPP MTU.", "app_mtu / spp_mtu"),
  metricRow("app-mau-retention", "App Growth", "App MAU Retention", "", "App MAU Retention", "68.2%", "percent", "App", "MAU retained from previous period.", "retained_mau / prior_mau"),
  metricRow("app-mtu-retention", "App Growth", "App MTU Retention", "", "App MTU Retention", "61.9%", "percent", "App", "MTU retained from previous period.", "retained_mtu / prior_mtu"),
  metricRow("dau", "App Growth", "DAU", "", "DAU", "820K", "compact", "App", "Daily active users.", "COUNT(DISTINCT user_id)"),
  metricRow("dtu", "App Growth", "DTU", "", "DTU", "356K", "compact", "App", "Daily transacting users.", "COUNT(DISTINCT user_id) WHERE tx_count > 0"),
  metricRow("dau-dtu", "App Growth", "DAU/DTU %", "", "DAU/DTU %", "43.4%", "percent", "App", "DTU divided by DAU.", "dtu / dau"),
  metricRow("dau-mau", "App Growth", "DAU/MAU %", "", "DAU/MAU %", "4.4%", "percent", "App", "DAU divided by MAU.", "dau / mau"),
  metricRow("total-mtu", "Overall Growth", "Overall SPP MTU", "Total MTU", "Total MTU", "9.9M", "compact", "Overall", "Total monthly transacting users.", "COUNT(DISTINCT user_id)"),
  metricRow("off-eco-p2m-mtu", "Overall Growth", "Overall SPP MTU", "Off eco P2M MTU", "Off eco P2M MTU", "2.6M", "compact", "P2M", "Off-ecosystem P2M MTU.", "COUNT(DISTINCT user_id) WHERE channel='off_eco_p2m'"),
  metricRow("total-mtu-share", "Overall Growth", "Overall SPP MTU", "% of total MTU", "% of total MTU", "26.4%", "percent", "P2M", "Off-eco P2M MTU as share of total MTU.", "off_eco_p2m_mtu / total_mtu"),
  metricRow("monee-buyer-adoption", "Overall Growth", "Monee MP Buyer Adoption", "", "Monee MP Buyer Adoption", "18.9%", "percent", "Monee", "Monee marketplace buyer adoption.", "monee_mp_buyers / mp_buyers"),
  metricRow("spl-spp-seabank-adoption", "Overall Growth", "SPL/SPP/SeaBank MP Buyer Adoption", "", "SPL/SPP/SeaBank MP Buyer Adoption", "34.2%", "percent", "Financial Services", "Cross-product buyer adoption across SPL, SPP, and SeaBank.", "cross_product_buyers / mp_buyers"),
  metricRow("monee-gmv-adoption", "Overall Growth", "Monee MP GMV Adoption", "", "Monee MP GMV Adoption", "12.7%", "percent", "Monee", "Monee marketplace GMV adoption.", "monee_mp_gmv / mp_gmv"),
  metricRow("cross-sale-mtu", "Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "Cross sale in % MTU", "Cross sale in % MTU", "21.6%", "percent", "DFS", "Cross-sell share in MTU.", "cross_sell_mtu / total_mtu"),
  metricRow("spl-tpv-adoption-p2m", "Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "SPL TPV Adoption in P2M", "SPL TPV Adoption in P2M", "8.8%", "percent", "SPL", "SPL TPV adoption in P2M.", "spl_tpv_p2m / p2m_tpv"),
  metricRow("kyced-mtu", "Overall Growth", "KYC %; DFS User %; SPL TPV Adoption in P2M", "KYC-ed % in MTU", "KYC-ed % in MTU", "72.1%", "percent", "KYC", "KYC-ed users as share of MTU.", "kyced_mtu / total_mtu"),
  metricRow("off-eco-p2m-adt-offline", "Overall Growth", "P2M ADT - Offline and Online", "Off-eco P2M ADT / Offline", "Off-eco P2M ADT / Offline", "1.85M", "compact", "P2M", "Offline off-ecosystem P2M average daily transactions.", "AVG(daily_txn) WHERE channel='offline'"),
  metricRow("off-eco-p2m-adt-online", "Overall Growth", "P2M ADT - Offline and Online", "Off-eco P2M ADT / Online", "Off-eco P2M ADT / Online", "920K", "compact", "P2M", "Online off-ecosystem P2M average daily transactions.", "AVG(daily_txn) WHERE channel='online'"),
  metricRow("off-eco-p2m-adtpv-offline", "Overall Growth", "P2M ADT - Offline and Online", "Off-eco P2M ADTPV / Offline", "Off-eco P2M ADTPV / Offline", "SGD 42.6M", "currency", "P2M", "Offline off-ecosystem P2M average daily TPV.", "SUM(tpv) WHERE channel='offline'"),
  metricRow("off-eco-p2m-adtpv-online", "Overall Growth", "P2M ADT - Offline and Online", "Off-eco P2M ADTPV / Online", "Off-eco P2M ADTPV / Online", "SGD 19.8M", "currency", "P2M", "Online off-ecosystem P2M average daily TPV.", "SUM(tpv) WHERE channel='online'"),
  metricRow("gross-wallet-btf", "Cost Reduction", "Wallet & Overall Cost Optimisation", "Gross Wallet BTF as % of TPV", "Gross Wallet BTF as % of TPV", "1.42%", "percent", "Wallet", "Gross wallet BTF as share of TPV.", "gross_wallet_btf / tpv"),
  metricRow("net-wallet-btf", "Cost Reduction", "Wallet & Overall Cost Optimisation", "Net Wallet BTF as % of TPV", "Net Wallet BTF as % of TPV", "0.86%", "percent", "Wallet", "Net wallet BTF as share of TPV.", "net_wallet_btf / tpv"),
  metricRow("overall-inbound-btf", "Cost Reduction", "Wallet & Overall Cost Optimisation", "Overall Inbound BTF as % of TPV", "Overall Inbound BTF as % of TPV", "1.18%", "percent", "Wallet", "Overall inbound BTF as share of TPV.", "overall_inbound_btf / tpv"),
  metricRow("revenue", "ShopeePay PnL Overview", "Revenue", "", "Revenue", "SGD 16.4M", "currency", "PnL", "ShopeePay revenue for current operating month.", "SUM(revenue)"),
  metricRow("btf", "ShopeePay PnL Overview", "BTF", "", "BTF", "SGD 6.7M", "currency", "PnL", "Bank transfer fee amount.", "SUM(btf)")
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

function metricRow(
  id: string,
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
    definition,
    domain,
    id,
    key: `spp_${id.replace(/-/g, "_")}`,
    l1,
    l2,
    l3,
    name,
    owner: "qihang.feng@shopee.com",
    read: "ShopeePay",
    sql,
    updated: "2026-05-24",
    value,
    valueType,
    write: "Metric Set Admin"
  };
}

function MetricsManagementEntrySurface({ productLine, t }: { productLine: ProductLine; t: TFunction }) {
  const [activeTab, setActiveTab] = useState<MetricsProductTab>("sets");
  const [rows, setRows] = useState<DemoMetricRow[]>(demoMetricRows);
  const [metricSets, setMetricSets] = useState<DemoMetricSet[]>(defaultMetricSets);
  const [selectedMetricSetId, setSelectedMetricSetId] = useState(defaultMetricSetId);
  const [createMetricSetOpen, setCreateMetricSetOpen] = useState(false);
  const [metricSetDraft, setMetricSetDraft] = useState(defaultMetricSetDraft);
  const [query, setQuery] = useState("");
  const [keys, setKeys] = useState<DemoMetricAccessKey[]>(demoMetricAccessKeys);
  const [dirty, setDirty] = useState(false);
  const selectedMetricSet = metricSets.find((metricSet) => metricSet.id === selectedMetricSetId) ?? metricSets[0];
  const selectedRows = useMemo(() => {
    const allowedIds = new Set(selectedMetricSet.rowIds);
    return rows.filter((row) => allowedIds.has(row.id));
  }, [rows, selectedMetricSet]);

  const visibleRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return selectedRows;
    return selectedRows.filter((row) =>
      [row.l1, row.l2, row.l3, row.name, row.key, row.domain, row.value, row.definition]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [query, selectedRows]);

  function updateMetricValue(id: string, value: string) {
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, value, updated: "Unsaved" } : row))
    );
    setDirty(true);
  }

  function addMetricRow() {
    const id = `new-metric-${Date.now()}`;
    const nextRow = metricRow(
      id,
      "Overall Growth",
      "New metric",
      "",
      "New metric",
      "0",
      "number",
      "ShopeePay",
      "Define the metric口径 before production use.",
      "-- SQL口径 to be added"
    );
    setRows((current) => [...current, nextRow]);
    setMetricSets((current) =>
      current.map((metricSet) =>
        metricSet.id === selectedMetricSetId ? { ...metricSet, rowIds: [...metricSet.rowIds, id] } : metricSet
      )
    );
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

  function createMetricSet() {
    const id = `metric-set-${Date.now()}`;
    const nextMetricSet: DemoMetricSet = {
      admin: metricSetDraft.admin.trim() || "qihang.feng@shopee.com",
      id,
      name: metricSetDraft.name.trim(),
      owner: metricSetDraft.owner.trim() || productLine.name,
      rowIds: []
    };
    if (!nextMetricSet.name) return;
    setMetricSets((current) => [...current, nextMetricSet]);
    setSelectedMetricSetId(id);
    setQuery("");
    setCreateMetricSetOpen(false);
    setMetricSetDraft(defaultMetricSetDraft);
    setDirty(true);
  }

  function createAccessKey() {
    const nextIndex = keys.length + 1;
    setKeys((current) => [
      {
        created: "2026-05-24",
        email: "qihang.feng@shopee.com",
        fingerprint: `SHA256:SPPMetricKey${nextIndex}`,
        id: `metric-key-${Date.now()}`,
        lastUsed: "Never",
        name: `Metrics API Key ${nextIndex}`,
        scopes: ["metric:read", "metric_set:read"]
      },
      ...current
    ]);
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
          <span className={dirty ? "dirty" : ""}>{dirty ? t("metrics.summary.unsaved") : t("metrics.summary.saved")}</span>
        </div>
      </header>

      <div className="metrics-product-tabs" role="tablist" aria-label="Metrics sections">
        {[
          ["sets", t("metrics.tab.sets")],
          ["registry", t("metrics.tab.registry")],
          ["keys", t("metrics.tab.keys")]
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

      {activeTab === "sets" ? (
        <div className="metrics-management-layout">
          <aside className="metric-set-sidebar">
            {metricSets.map((metricSet) => (
              <button
                className={`metric-set-card ${metricSet.id === selectedMetricSetId ? "active" : ""}`}
                key={metricSet.id}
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
              <button className="primary-button" disabled={!dirty} onClick={() => setDirty(false)} type="button">
                <Save size={14} />
                {t("metrics.action.saveHierarchy")}
              </button>
            </div>

            <div className="metrics-table-wrap">
              <table className="metrics-hierarchy-table" aria-label="ShopeePay metrics hierarchy">
                <thead>
                  <tr>
                    <th>{t("metrics.table.l1")}</th>
                    <th>{t("metrics.table.l2")}</th>
                    <th>{t("metrics.table.l3")}</th>
                    <th>{t("metrics.table.metric")}</th>
                    <th>{t("metrics.table.value")}</th>
                    <th>{t("metrics.table.type")}</th>
                    <th>{t("metrics.table.domain")}</th>
                    <th>{t("metrics.table.permission")}</th>
                    <th>{t("metrics.table.updated")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.length > 0 ? visibleRows.map((row) => (
                    <tr key={row.id}>
                      <td><strong>{row.l1}</strong></td>
                      <td>{row.l2}</td>
                      <td>{row.l3 || "-"}</td>
                      <td>
                        <div className="metric-name-cell">
                          <strong>{row.name}</strong>
                          <code>{row.key}</code>
                        </div>
                      </td>
                      <td>
                        <input
                          aria-label={`${row.name} value`}
                          className="metric-value-input"
                          onChange={(event) => updateMetricValue(row.id, event.target.value)}
                          value={row.value}
                        />
                      </td>
                      <td><span className="metric-type-pill">{row.valueType}</span></td>
                      <td>{row.domain}</td>
                      <td>
                        <div className="metric-permission-cell">
                          <span>R: {row.read}</span>
                          <span>W: {row.write}</span>
                        </div>
                      </td>
                      <td>{row.updated}</td>
                    </tr>
                  )) : (
                    <tr className="metrics-empty-row">
                      <td colSpan={9}>{t("metrics.emptySet")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </main>
        </div>
      ) : activeTab === "registry" ? (
        <section className="metrics-registry-panel">
          <div className="metrics-toolbar">
            <h3>{t("metrics.registry.title")}</h3>
            <label className="metrics-search">
              <Search size={15} />
              <input aria-label={t("metrics.search")} onChange={(event) => setQuery(event.target.value)} placeholder={t("metrics.search")} value={query} />
            </label>
          </div>
          <div className="metrics-registry-list">
            {visibleRows.map((row) => (
              <article className="metric-definition-card" key={row.id}>
                <div>
                  <strong>{row.name}</strong>
                  <code>{row.key}</code>
                </div>
                <p>{row.definition}</p>
                <pre>{row.sql}</pre>
                <span>{row.domain} · {row.owner}</span>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <section className="metrics-keys-panel">
          <div className="metrics-toolbar">
            <h3>{t("metrics.keys.title")}</h3>
            <button className="primary-button" onClick={createAccessKey} type="button">
              <Plus size={14} />
              {t("metrics.keys.create")}
            </button>
          </div>
          <div className="metrics-access-key-list">
            {keys.map((key) => (
              <article className="metric-access-key-card" key={key.id}>
                <div>
                  <strong>{key.name}</strong>
                  <code>{key.fingerprint}</code>
                </div>
                <p>{key.email}</p>
                <div className="metric-key-scopes">
                  {key.scopes.map((scope) => <span key={scope}>{scope}</span>)}
                </div>
                <small>{t("metrics.keys.created")}: {key.created} · {t("metrics.keys.lastUsed")}: {key.lastUsed}</small>
              </article>
            ))}
          </div>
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
          zh: "指标定义、指标值、指标集、权限、access key 和可审计更新。",
          en: "Metric definitions, values, Metric Sets, permissions, access keys, and auditable updates.",
          id: "Definisi metrik, nilai, Metric Set, izin, access key, dan pembaruan yang dapat diaudit."
        },
        audience: "Metric admins, product owners, report authors, and API/agent users who read or update metrics.",
        updateModel: "Update when Metric, Metric Set, Metric Update, access key, value type, or ACL behavior changes.",
        icon: "metrics",
        sections: [
          {
            title: "Scope",
            bullets: [
              "Metric definitions own name, natural-language口径, SQL口径, value type, Domains, current value, and ACL.",
              "Metric Sets organize L1/L2/L3 hierarchies through table-first editing.",
              "Metric Updates record actor email, timestamp, before/after value, source, and reason."
            ]
          },
          {
            title: "Important boundary",
            body: "Topic and Merge Portal may reference metric ids or keys, but they should not duplicate metric definitions or own metric value changes."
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
          zh: "用于指标读取、层级查看、值更新和 report sync 的 skill 创建蓝图。",
          en: "A skill creation blueprint for Metrics reads, hierarchy inspection, value updates, and report sync.",
          id: "Blueprint pembuatan skill untuk membaca metrik, melihat hierarki, memperbarui nilai, dan sinkronisasi laporan."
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
            chips: ["GET /metrics", "GET /metric-sets/:id/tree", "POST /metric-access-keys", "MetricUpdate audit record"]
          },
          {
            title: "Operating rules",
            bullets: [
              "Authenticate as an email principal through an email-bound access key.",
              "Preserve natural-language口径, SQL口径, value type, Domains, ACLs, and L1/L2/L3 hierarchy.",
              "Block writes when actor email, key scope, write permission, source, or reason is missing."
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
      <header className="docs-hero">
        <div>
          <p className="eyebrow">{productLine.name} / Docs</p>
          <h2>{t("docs.hero.title")}</h2>
          <p>{t("docs.hero.description")}</p>
        </div>
        <div className="docs-hero-actions">
          <span>{t("docs.skills.label")}</span>
          <code>/topicswork</code>
          <code>/metricsync</code>
          <code>/spa-capture</code>
        </div>
      </header>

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
        </aside>

        <DocsDocumentReader
          document={selectedDocument}
          key={`${selectedDocument.key}-${language}`}
          language={language}
          t={t}
        />
      </div>
    </section>
  );
}

function DocsDocumentReader({
  document,
  language,
  t
}: {
  document: DocsDocument;
  language: LanguageCode;
  t: TFunction;
}) {
  const documentTitle = localizedText(document.title, language);
  const htmlPath = docsHtmlPath(document, language);

  return (
    <article className="docs-section docs-document-reader">
      <div className="docs-html-preview">
        <div>
          <span>{t("docs.preview.label")}</span>
          <a href={htmlPath} key={htmlPath} rel="noreferrer" target="_blank">
            {t("docs.preview.openFullPage")}
            <ExternalLink size={12} />
          </a>
        </div>
        <DocsInlinePreview document={document} documentTitle={documentTitle} language={language} />
      </div>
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
  groups,
  mode,
  onModeChange,
  onReportSelect,
  onTopicSelect,
  productLine,
  reports,
  selectedReportId,
  selectedTopicKey,
  t
}: {
  groups: TopicGroup[];
  mode: ReportViewMode;
  onModeChange: (mode: ReportViewMode) => void;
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
                <span role="columnheader">{t("reports.table.link")}</span>
              </div>
              {reports.length === 0 ? (
                <div className="empty-state compact">{t("reports.noRecent")}</div>
              ) : (
                reports.map((report) => {
                  const topic = groups.find((group) => group.key === report.topicKey);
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

        <ReportArtifactViewer report={reportForViewer} topic={reportTopic} t={t} />
      </section>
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
  report,
  topic,
  t
}: {
  report: PublishedReport | null;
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
  onMergeUp,
  onSelect,
  onSendComment,
  onVisibilityChange,
  parentKey,
  push,
  pushFeedbacks,
  selected,
  t
}: {
  feedbackCount: number;
  newComment: string;
  commentVisibility: "private" | "topic_visible";
  onCommentChange: (v: string) => void;
  onMergeUp: (push: Push) => void;
  onSelect: () => void;
  onSendComment: () => void;
  onVisibilityChange: (v: "private" | "topic_visible") => void;
  parentKey?: string;
  push: Push;
  pushFeedbacks: Feedback[];
  selected: boolean;
  t: TFunction;
}) {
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

          <div className="comment-section">
            <div className="comment-section-head">
              <h3>{t("feedback.title")}</h3>
              <span style={{ color: "var(--muted)", fontSize: 11 }}>
                {pushFeedbacks.length > 0 ? `${pushFeedbacks.length}` : ""}
              </span>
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
                        {fb.kind === "merged_up_notice"
                          ? t("feedback.kind.merged_up_notice")
                          : t(`feedback.visibility.${fb.visibility}` as I18nKey)}
                      </span>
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
  onGroupsChange: Dispatch<SetStateAction<TopicGroup[]>>;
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
  const selectedGroup = groups.find((g) => g.key === selectedKey) ?? groups[0];
  const [draft, setDraft] = useState<TopicGroupDraft>(() =>
    selectedGroup ? toTopicGroupDraft(selectedGroup) : emptyTopicGroupDraft()
  );
  const [notice, setNotice] = useState<{ key: I18nKey; values?: Record<string, string | number> }>({
    key: "admin.notice.ready"
  });
  const [copiedRouteKey, setCopiedRouteKey] = useState<string | null>(null);
  const [pendingRemoveMemberIndex, setPendingRemoveMemberIndex] = useState<number | null>(null);
  const [picRoleConflict, setPicRoleConflict] = useState<{ attemptedName: string; currentPicName: string } | null>(null);

  useEffect(() => {
    if (!selectedGroup && groups[0]) {
      setSelectedKey(groups[0].key);
      onSelectedKeyChange(groups[0].key);
    }
  }, [groups, selectedGroup]);

  useEffect(() => {
    if (selectedGroup) setDraft(toTopicGroupDraft(selectedGroup));
  }, [selectedGroup?.id, selectedGroup?.key]);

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
  const children = selectedGroup ? sortTopicGroups(groups.filter((g) => g.parentKey === selectedGroup.key)) : [];
  const parentGroup = selectedGroup?.parentKey
    ? groups.find((g) => g.key === selectedGroup.parentKey)
    : undefined;
  const canInsertChild = Boolean(selectedGroup && nextTopicLevel(selectedGroup.level));
  const isSuperAdmin = mode === "superAdmin";

  function addRootTopic() {
    const group = createTopicGroup(groups, productLine.key);
    onGroupsChange((current) => [...current, group]);
    setSelectedKey(group.key);
    onSelectedKeyChange(group.key);
    setExpandedKeys((current) => new Set([...current, group.key]));
    setDetailOpen(true);
    setNotice({ key: isSuperAdmin ? "admin.notice.addedDomain" : "admin.notice.addedRoot" });
  }

  function insertChildTopic() {
    if (!selectedGroup) return;
    const level = nextTopicLevel(selectedGroup.level);
    /* v8 ignore start -- Insert Child is disabled for L3 in the UI. */
    if (!level) { setNotice({ key: "admin.notice.l3NoChildren" }); return; }
    /* v8 ignore stop */
    const group = createTopicGroup(groups, productLine.key, selectedGroup);
    onGroupsChange((current) => [...current, group]);
    setSelectedKey(group.key);
    onSelectedKeyChange(group.key);
    setExpandedKeys((current) => new Set([...current, selectedGroup.key]));
    setDetailOpen(true);
    setNotice({ key: "admin.notice.insertedChild", values: { level, parentKey: selectedGroup.key } });
  }

  function saveTopicGroup() {
    if (!selectedGroup) return;
    const nextKey = normalizeTopicGroupKey(draft.key);
    if (!nextKey) { setNotice({ key: "admin.notice.keyRequired" }); return; }
    if (groups.some((g) => g.id !== selectedGroup.id && g.key === nextKey)) {
      setNotice({ key: "admin.notice.keyUnique" });
      return;
    }
    const nextParentKey = draft.parentKey ? normalizeTopicGroupKey(draft.parentKey) : undefined;
    const parentValidation = validateParentChange(groups, selectedGroup.id, nextParentKey);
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
      reportTemplate:
        draft.templateMarkdown || draft.templatePrompt || draft.templateRawText
          ? {
              sourceFileName: draft.templateSourceFileName || selectedGroup.reportTemplate?.sourceFileName,
              rawText: draft.templateRawText,
              markdown: draft.templateMarkdown,
              prompt: draft.templatePrompt,
              updatedAt: selectedGroup.reportTemplate?.updatedAt ?? new Date().toISOString()
            }
          : undefined
    };
    onGroupsChange((current) => {
      const renamed = current.map((g) => {
        if (g.id === selectedGroup.id) return nextGroup;
        return {
          ...g,
          parentKey: g.parentKey === oldKey ? nextKey : g.parentKey,
          mergeTargetKey: g.mergeTargetKey === oldKey ? nextKey : g.mergeTargetKey
        };
      });
      return syncSubtopicContributors(recalculateTopicLevels(renamed));
    });
    setSelectedKey(nextKey);
    onSelectedKeyChange(nextKey);
    setNotice({ key: "admin.notice.saved" });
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
        { id: `mem-${Date.now()}`, key: "", name: "", role: "member", active: true }
      ]
    }));
    setNotice({ key: "admin.notice.memberAdded" });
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

  function copyRouteKey(routeKey: string) {
    if (!routeKey) return;
    const copyPromise = navigator.clipboard?.writeText(routeKey);
    void copyPromise?.catch(() => undefined);
    setCopiedRouteKey(routeKey);
    setNotice({ key: "admin.notice.routeKeyCopied" });
    window.setTimeout(() => {
      setCopiedRouteKey((current) => (current === routeKey ? null : current));
    }, 1400);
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
    if (children.length > 0) { setNotice({ key: "admin.notice.deleteChildrenFirst" }); return; }
    const remaining = groups.filter((g) => g.id !== selectedGroup.id);
    const fallback = parentGroup ?? remaining[0];
    onGroupsChange(remaining);
    setSelectedKey(fallback?.key ?? "");
    if (fallback) onSelectedKeyChange(fallback.key);
    setDetailOpen(false);
    setNotice({ key: "admin.notice.deleted", values: { key: selectedGroup.key } });
  }

  function toggleTopicGroup(key: string) {
    setExpandedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function openTopicGroupDetail(key: string) {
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
          {isSuperAdmin && (
            <button className="secondary-button topic-back-button" onClick={() => setDetailOpen(false)} type="button">
              <ArrowLeft size={15} />
              {t("admin.backToList")}
            </button>
          )}

          {selectedGroup ? (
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
                    <span>{t("admin.form.metrics")}</span>
                    <input value={draft.metricsText} onChange={(e) => setDraft({ ...draft, metricsText: e.target.value })} />
                  </label>
                  <div className="topic-form-field parent-topic-field">
                    <span>{t("admin.form.parent")}</span>
                    <ParentTopicPicker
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
                    <h3>{t("admin.template.title")}</h3>
                    <p>{t("admin.template.description")}</p>
                  </div>
                  <div className="template-actions">
                    <label className="secondary-button template-upload-button">
                      <Upload size={15} />
                      {t("admin.template.upload")}
                      <input
                        accept=".md,.markdown,.txt,.text"
                        aria-label={t("admin.template.upload.aria")}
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
                    {t("admin.template.sourceFile", { name: draft.templateSourceFileName })}
                  </div>
                )}
                <div className="template-grid">
                  <label>
                    <span>{t("admin.template.raw")}</span>
                    <textarea
                      aria-label={t("admin.template.raw")}
                      value={draft.templateRawText}
                      onChange={(e) => setDraft({ ...draft, templateRawText: e.target.value })}
                    />
                  </label>
                  <label>
                    <span>{t("admin.template.markdown")}</span>
                    <textarea
                      aria-label={t("admin.template.markdown")}
                      value={draft.templateMarkdown}
                      onChange={(e) => setDraft({ ...draft, templateMarkdown: e.target.value })}
                    />
                  </label>
                  <label className="template-prompt-field">
                    <span>{t("admin.template.prompt")}</span>
                    <textarea
                      aria-label={t("admin.template.prompt")}
                      value={draft.templatePrompt}
                      onChange={(e) => setDraft({ ...draft, templatePrompt: e.target.value })}
                    />
                  </label>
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

function ParentTopicPicker({
  groups,
  onChange,
  selectedTopicId,
  t,
  value
}: {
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
    () => sortTopicGroups(groups.filter((group) => !group.parentKey && !excludedKeys.has(group.key))),
    [excludedKeys, groups]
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

function toTopicGroupDraft(group: TopicGroup): TopicGroupDraft {
  return {
    key: group.key,
    name: group.name,
    theme: group.theme,
    metricsText: group.metrics.join(", "),
    parentKey: group.parentKey ?? "",
    contributors: group.contributors.map((m) => ({ ...m })),
    description: group.description,
    mergeTargetKey: group.mergeTargetKey ?? "",
    cadence: group.cadence,
    templateSourceFileName: group.reportTemplate?.sourceFileName ?? "",
    templateRawText: group.reportTemplate?.rawText ?? "",
    templateMarkdown: group.reportTemplate?.markdown ?? "",
    templatePrompt: group.reportTemplate?.prompt ?? ""
  };
}

/* v8 ignore next */
function emptyTopicGroupDraft(): TopicGroupDraft {
  return {
    key: "",
    name: "",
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
    templatePrompt: ""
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

function productLineKeyFromPath(pathname: string): string {
  const slug = pathname.split("/").filter(Boolean)[0];
  return productLines.some((line) => line.key === slug) ? slug : productLines[0].key;
}

function surfaceFromPath(pathname: string): Surface {
  const [, surfaceSegment] = pathname.split("/").filter(Boolean);
  if (surfaceSegment === "account") return "account";
  if (surfaceSegment === "docs") return "docs";
  if (surfaceSegment === "metrics") return "metrics";
  return surfaceSegment === "reports" ? "reports" : "desk";
}

function pathForSurface(productLineKey: string, surface: Surface): string {
  if (surface === "account") return `/${productLineKey}/account`;
  if (surface === "docs") return `/${productLineKey}/docs`;
  if (surface === "metrics") return `/${productLineKey}/metrics`;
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
