import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Check,
  Copy,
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

type Surface = "desk" | "reports" | "topicSetup" | "superAdmin" | "account";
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
  return surfaceSegment === "reports" ? "reports" : "desk";
}

function pathForSurface(productLineKey: string, surface: Surface): string {
  if (surface === "account") return `/${productLineKey}/account`;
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
