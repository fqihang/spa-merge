import {
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileText,
  GitMerge,
  Lightbulb,
  MessageSquareText,
  Plus,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Search,
  Trash2,
  UserRound,
  XCircle
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { feedbackEvents, reviewItems, signalComments, topicGroups as seedTopicGroups } from "./data";
import {
  createTranslator,
  getInitialLanguage,
  languageOptions,
  persistLanguage,
  type I18nKey,
  type LanguageCode,
  type TFunction
} from "./i18n";
import type {
  Decision,
  FeedbackEvent,
  FeedbackEventStatus,
  ReviewItem,
  ReviewStatus,
  SignalComment,
  TemplateSectionState,
  TopicMember,
  TopicGroup,
  TopicLevel,
  WeeklyTemplateSection
} from "./types";

const statusLabelKeys: Record<ReviewStatus, I18nKey> = {
  not_pushed: "status.review.notPushed",
  pushed: "status.review.pushed",
  late: "status.review.late",
  needs_feedback: "status.review.needsFeedback",
  accepted: "status.review.accepted",
  new: "status.review.new",
  rejected: "status.review.rejected"
};

const decisionLabelKeys: Record<Decision, I18nKey> = {
  accept: "decision.accept",
  request_evidence: "decision.requestEvidence",
  request_clarification: "decision.requestClarification",
  suggest_rewrite: "decision.suggestRewrite",
  suggest_redaction: "decision.suggestRedaction",
  convert_to_action: "decision.convertToAction",
  assign_contract: "decision.assignContract",
  reject: "decision.reject",
  archive: "decision.archive"
};

const decisionOutputKeys: Record<Decision, I18nKey> = {
  accept: "decision.output.accept",
  request_evidence: "decision.output.requestEvidence",
  request_clarification: "decision.output.requestClarification",
  suggest_rewrite: "decision.output.suggestRewrite",
  suggest_redaction: "decision.output.suggestRedaction",
  convert_to_action: "decision.output.convertToAction",
  assign_contract: "decision.output.assignContract",
  reject: "decision.output.reject",
  archive: "decision.output.archive"
};

const sectionStateLabelKeys: Record<TemplateSectionState, I18nKey> = {
  ready: "section.state.ready",
  weak: "section.state.weak",
  missing: "section.state.missing",
  conflict: "section.state.conflict",
  accepted: "section.state.accepted"
};

const feedbackDefaultKeys: Partial<Record<Decision, I18nKey>> = {
  request_evidence: "feedback.default.requestEvidence",
  request_clarification: "feedback.default.requestClarification",
  suggest_rewrite: "feedback.default.suggestRewrite",
  suggest_redaction: "feedback.default.suggestRedaction",
  reject: "feedback.default.reject"
};

const statusOrder: ReviewStatus[] = [
  "needs_feedback",
  "late",
  "not_pushed",
  "new",
  "pushed",
  "accepted",
  "rejected"
];

type Surface = "desk" | "feedback" | "admin";
type SourceGroup = "needs_action" | "weekly" | "signals" | "child";
type FeedbackTextMode = "default" | "source" | "custom";

const surfaceTitleKeys: Record<Surface, I18nKey> = {
  desk: "surface.desk.title",
  feedback: "surface.feedback.title",
  admin: "surface.admin.title"
};

const sourceGroupLabelKeys: Record<SourceGroup, I18nKey> = {
  needs_action: "source.group.needsAction.label",
  weekly: "source.group.weekly.label",
  signals: "source.group.signals.label",
  child: "source.group.child.label"
};

const sourceGroupDescriptionKeys: Record<SourceGroup, I18nKey> = {
  needs_action: "source.group.needsAction.description",
  weekly: "source.group.weekly.description",
  signals: "source.group.signals.description",
  child: "source.group.child.description"
};

const feedbackStatusLabelKeys: Record<FeedbackEventStatus, I18nKey> = {
  pending_pull: "feedback.status.pendingPull",
  pulled: "feedback.status.pulled",
  compiled: "feedback.status.compiled",
  archived: "feedback.status.archived"
};

const itemTypeLabelKeys: Record<ReviewItem["type"], I18nKey> = {
  weekly_report: "item.type.weeklyReport",
  badcase: "item.type.badcase",
  idea: "item.type.idea",
  gap: "item.type.gap",
  action_candidate: "item.type.actionCandidate",
  contract_candidate: "item.type.contractCandidate"
};

const feedbackVisibilityLabelKeys: Record<SignalComment["visibility"], I18nKey> = {
  private_to_contributor: "comments.visibility.privateToContributor",
  group_visible: "comments.visibility.groupVisible",
  pic_note: "comments.visibility.picNote"
};

function scoreStatus(status: ReviewStatus) {
  return statusOrder.indexOf(status);
}

function itemHasAttentionNeed(item: ReviewItem) {
  return (
    ["not_pushed", "late", "needs_feedback"].includes(item.status) ||
    item.evidenceQuality === "Weak" ||
    item.evidenceQuality === "Missing" ||
    item.weeklySections?.some((section) =>
      ["weak", "missing", "conflict"].includes(section.state)
    ) === true
  );
}

function sourceGroupMatchesItem(
  item: ReviewItem,
  sourceGroup: SourceGroup,
  scopedTopicKeys: Set<string>
) {
  if (!scopedTopicKeys.has(item.topicGroupKey)) return false;
  if (sourceGroup === "weekly") return item.lane === "weekly";
  if (sourceGroup === "signals") return item.lane === "signals";
  if (sourceGroup === "needs_action") return itemHasAttentionNeed(item);
  return false;
}

function recommendedDecisionForContext(item?: ReviewItem, section?: WeeklyTemplateSection): Decision {
  if (!item) return "request_clarification";
  if (item.status === "not_pushed" || item.status === "late") return "request_clarification";
  if (section && ["weak", "missing", "conflict"].includes(section.state)) return "request_evidence";
  if (item.evidenceQuality === "Weak" || item.evidenceQuality === "Missing") return "request_evidence";
  if (item.status === "rejected") return "archive";
  return "accept";
}

function getItemIcon(item: ReviewItem) {
  if (item.type === "weekly_report") return FileText;
  if (item.type === "badcase") return ShieldCheck;
  if (item.type === "idea") return Lightbulb;
  /* v8 ignore next -- current V0 fixtures only render weekly reports, badcases, and ideas. */
  return ClipboardList;
}

function decisionNeedsFeedback(decision: Decision) {
  return [
    "request_evidence",
    "request_clarification",
    "suggest_rewrite",
    "suggest_redaction",
    "reject"
  ].includes(decision);
}

function getFeedbackDefault(decision: Decision, t: TFunction) {
  const key = feedbackDefaultKeys[decision];
  return key ? t(key) : "";
}

export function App() {
  const [language, setLanguage] = useState<LanguageCode>(() => getInitialLanguage());
  const t = useMemo(() => createTranslator(language), [language]);
  const [surface, setSurface] = useState<Surface>("desk");
  const [sourceGroup, setSourceGroup] = useState<SourceGroup>("needs_action");
  const [selectedTopicKey, setSelectedTopicKey] = useState("growth.checkout");
  const [selectedId, setSelectedId] = useState("wr-001");
  const [decision, setDecision] = useState<Decision>("request_evidence");
  const [feedbackText, setFeedbackText] = useState(() => getFeedbackDefault("request_evidence", t));
  const [feedbackTextMode, setFeedbackTextMode] = useState<FeedbackTextMode>("default");
  const [selectedSectionKey, setSelectedSectionKey] = useState<string>("findings_problem_solving");

  const selectedTopicGroup =
    seedTopicGroups.find((group) => group.key === selectedTopicKey) ?? seedTopicGroups[0];
  const selectedTopicPath = selectedTopicGroup
    ? topicGroupBreadcrumb(selectedTopicGroup, seedTopicGroups).join(" / ")
    : selectedTopicKey;
  const scopedTopicKeys = useMemo(
    () => topicDescendantKeys(seedTopicGroups, selectedTopicKey),
    [selectedTopicKey]
  );

  const deskItems = useMemo(
    () =>
      reviewItems
        .filter((item) => sourceGroupMatchesItem(item, sourceGroup, scopedTopicKeys))
        .sort((a, b) => scoreStatus(a.status) - scoreStatus(b.status)),
    [sourceGroup, scopedTopicKeys]
  );

  const selectedItem = deskItems.find((item) => item.id === selectedId) ?? deskItems[0];
  const selectedSection =
    selectedItem?.weeklySections?.find((section) => section.key === selectedSectionKey) ??
    selectedItem?.weeklySections?.find((section) =>
      ["weak", "missing", "conflict"].includes(section.state)
    ) ??
    selectedItem?.weeklySections?.[0];
  const selectedComments = useMemo(
    () =>
      selectedItem
        ? signalComments.filter((comment) => comment.targetReviewItemId === selectedItem.id)
        : [],
    [selectedItem?.id]
  );
  const selectedFeedbackEvents = useMemo(
    () =>
      selectedItem
        ? feedbackEvents.filter((event) => event.targetReviewItemId === selectedItem.id)
        : [],
    [selectedItem?.id]
  );

  useEffect(() => {
    persistLanguage(language);
  }, [language]);

  useEffect(() => {
    if (feedbackTextMode === "default") {
      setFeedbackText(getFeedbackDefault(decision, t));
    }
  }, [decision, feedbackTextMode, t]);

  useEffect(() => {
    const nextSection =
      selectedItem?.weeklySections?.find((section) =>
        ["weak", "missing", "conflict"].includes(section.state)
      ) ?? selectedItem?.weeklySections?.[0];
    if (nextSection) {
      setSelectedSectionKey(nextSection.key);
      if (["weak", "missing", "conflict"].includes(nextSection.state)) {
        setDecision("request_evidence");
        setFeedbackText(nextSection.feedbackPrompt);
        setFeedbackTextMode("source");
      }
    }
  }, [selectedItem?.id]);

  useEffect(() => {
    if (
      selectedItem?.type === "weekly_report" &&
      selectedSection &&
      ["weak", "missing", "conflict"].includes(selectedSection.state)
    ) {
      setDecision("request_evidence");
      setFeedbackText(selectedSection.feedbackPrompt);
      setFeedbackTextMode("source");
    }
  }, [selectedItem?.id, selectedSection?.key]);

  const weeklySummary = useMemo(
    () =>
      seedTopicGroups
        .filter((group) => scopedTopicKeys.has(group.key))
        .reduce(
          (summary, group) => ({
            pushed: summary.pushed + group.weeklyStatus.pushed,
            missing: summary.missing + group.weeklyStatus.missing,
            late: summary.late + group.weeklyStatus.late,
            needsFeedback: summary.needsFeedback + group.weeklyStatus.needsFeedback
          }),
          { pushed: 0, missing: 0, late: 0, needsFeedback: 0 }
        ),
    [scopedTopicKeys]
  );
  const scopedFeedbackEvents = useMemo(
    () => feedbackEvents.filter((event) => scopedTopicKeys.has(event.topicGroupKey)),
    [scopedTopicKeys]
  );
  const sourceCounts = useMemo(
    () => ({
      needs_action: reviewItems.filter((item) =>
        sourceGroupMatchesItem(item, "needs_action", scopedTopicKeys)
      ).length,
      weekly: reviewItems.filter((item) => sourceGroupMatchesItem(item, "weekly", scopedTopicKeys)).length,
      signals: reviewItems.filter((item) => sourceGroupMatchesItem(item, "signals", scopedTopicKeys)).length,
      child: seedTopicGroups.filter((group) => group.parentKey === selectedTopicKey).length
    }),
    [scopedTopicKeys, selectedTopicKey]
  );
  const childTopicGroups = useMemo(
    () => sortTopicGroups(seedTopicGroups.filter((group) => group.parentKey === selectedTopicKey)),
    [selectedTopicKey]
  );

  function chooseSourceGroup(nextSourceGroup: SourceGroup) {
    const firstItem = reviewItems.find(
      (item) => sourceGroupMatchesItem(item, nextSourceGroup, scopedTopicKeys)
    );
    setSourceGroup(nextSourceGroup);
    if (firstItem) {
      setSelectedId(firstItem.id);
      return;
    }
    if (nextSourceGroup !== "child") setSelectedId("");
  }

  function chooseSurface(nextSurface: Surface) {
    setSurface(nextSurface);
  }

  function chooseTopicGroup(nextKey: string) {
    const nextScopedKeys = topicDescendantKeys(seedTopicGroups, nextKey);
    const firstItem = reviewItems.find(
      (item) => sourceGroupMatchesItem(item, sourceGroup, nextScopedKeys)
    );
    setSelectedTopicKey(nextKey);
    if (firstItem) setSelectedId(firstItem.id);
    else setSelectedId("");
  }

  function chooseDecision(nextDecision: Decision) {
    setDecision(nextDecision);
    setFeedbackText(getFeedbackDefault(nextDecision, t));
    setFeedbackTextMode("default");
  }

  function chooseTemplateSection(section: WeeklyTemplateSection) {
    setSelectedSectionKey(section.key);
    if (["weak", "missing", "conflict"].includes(section.state)) {
      setDecision("request_evidence");
      setFeedbackText(section.feedbackPrompt);
      setFeedbackTextMode("source");
    } else {
      setDecision("accept");
      setFeedbackText("");
      setFeedbackTextMode("default");
    }
  }

  function openFeedbackTarget(event: FeedbackEvent) {
    const item = reviewItems.find((candidate) => candidate.id === event.targetReviewItemId);
    if (!item) return;
    setSurface("desk");
    setSourceGroup(item.lane === "weekly" ? "weekly" : "signals");
    setSelectedId(item.id);
    if (event.targetSectionKey) setSelectedSectionKey(event.targetSectionKey);
  }

  const recommendedDecision = recommendedDecisionForContext(selectedItem, selectedSection);

  return (
    <main className="app-shell">
      <header className="scope-bar">
        <div>
          <p className="eyebrow">{t("app.eyebrow")}</p>
          <h1>{t(surfaceTitleKeys[surface])}</h1>
        </div>
        <div className="scope-controls" aria-label={t("scope.aria")}>
          <label className="topic-scope-control language-control">
            <span>{t("language.selector.label")}</span>
            <select
              aria-label={t("language.selector.aria")}
              onChange={(event) => setLanguage(event.target.value as LanguageCode)}
              value={language}
            >
              {languageOptions.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="topic-scope-control">
            <span>{t("scope.topic.label")}</span>
            <select
              aria-label={t("scope.topic.aria")}
              onChange={(event) => chooseTopicGroup(event.target.value)}
              value={selectedTopicKey}
            >
              {seedTopicGroups.map((group) => (
                <option key={group.id} value={group.key}>
                  {group.key}
                </option>
              ))}
            </select>
          </label>
          <span>{selectedTopicPath}</span>
          <span>{t("scope.project.allActive")}</span>
          <span>{t("scope.week", { week: "2026-W20" })}</span>
        </div>
        {surface !== "admin" && (
          <div className="push-summary" aria-label={t("scope.summary.aria")}>
            <StatusPill label={t("scope.summary.pushed")} value={weeklySummary.pushed} tone="green" />
            <StatusPill label={t("scope.summary.missing")} value={weeklySummary.missing} tone="red" />
            <StatusPill label={t("scope.summary.late")} value={weeklySummary.late} tone="amber" />
            <StatusPill label={t("scope.summary.feedback")} value={weeklySummary.needsFeedback} tone="blue" />
          </div>
        )}
        <button
          aria-label={t("settings.open")}
          className={`settings-entry ${surface === "admin" ? "active" : ""}`}
          onClick={() => chooseSurface("admin")}
          title={t("settings.title")}
          type="button"
        >
          <Settings size={18} />
        </button>
      </header>

      <nav className="secondary-lens-bar" aria-label={t("nav.aria")}>
        <button
          className={surface === "desk" ? "active primary" : "primary"}
          onClick={() => chooseSurface("desk")}
          type="button"
        >
          <FileText size={16} />
          {t("nav.desk")}
        </button>
        <span>{t("nav.logs")}</span>
        <button
          className={surface === "feedback" ? "active" : ""}
          onClick={() => chooseSurface("feedback")}
          type="button"
        >
          <MessageSquareText size={16} />
          {t("nav.feedback")}
        </button>
      </nav>

      {surface === "admin" ? (
        <TopicGroupAdmin initialSelectedKey={selectedTopicKey} t={t} />
      ) : surface === "feedback" ? (
        <FeedbackTrackingSurface
          events={scopedFeedbackEvents}
          onOpenTarget={openFeedbackTarget}
          t={t}
          topicKey={selectedTopicKey}
        />
      ) : (
        <section className="workbench desk" aria-label={t("surface.desk.title")}>
        <aside className="queue-panel">
          <div className="source-panel-head">
            <p className="eyebrow">{t("source.eyebrow")}</p>
            <h2>{t(sourceGroupLabelKeys[sourceGroup])}</h2>
            <p>{t(sourceGroupDescriptionKeys[sourceGroup])}</p>
          </div>

          <div className="source-group-switcher" aria-label={t("source.groups.aria")}>
            {(Object.keys(sourceGroupLabelKeys) as SourceGroup[]).map((key) => (
              <button
                className={sourceGroup === key ? "active" : ""}
                key={key}
                onClick={() => chooseSourceGroup(key)}
                type="button"
              >
                <span>{t(sourceGroupLabelKeys[key])}</span>
                <strong>{sourceCounts[key]}</strong>
              </button>
            ))}
          </div>

          <div className="queue-meta">
            <span>
              {t("source.items.count", {
                count: sourceGroup === "child" ? childTopicGroups.length : deskItems.length
              })}
            </span>
            <span>{selectedTopicKey}</span>
          </div>

          <div className="queue-list">
            {sourceGroup === "child" ? (
              childTopicGroups.length > 0 ? (
                childTopicGroups.map((group) => (
                  <ChildSynthesisCard group={group} key={group.id} t={t} />
                ))
              ) : (
                <div className="empty-state compact">{t("empty.noChildSyntheses")}</div>
              )
            ) : deskItems.length > 0 ? (
              deskItems.map((item) => (
                <QueueItem
                  item={item}
                  key={item.id}
                  selected={item.id === selectedItem?.id}
                  onSelect={() => setSelectedId(item.id)}
                  t={t}
                />
              ))
            ) : (
              <div className="empty-state compact">{t("empty.noSourceItems")}</div>
            )}
          </div>
        </aside>

        {selectedItem ? (
          <>
            <section className="review-panel">
              {selectedTopicGroup && (
                <SynthesisOverview
                  group={selectedTopicGroup}
                  summary={weeklySummary}
                  sourceCount={deskItems.length}
                  t={t}
                />
              )}

              {selectedItem.weeklySections && (
                <WeeklyTemplateCoverage
                  sections={selectedItem.weeklySections}
                  selectedKey={selectedSection?.key}
                  topicGroupKey={selectedItem.topicGroupKey}
                  week={selectedItem.week ?? t("coverage.selectedWeek")}
                  onSelect={chooseTemplateSection}
                  t={t}
                />
              )}

              <details className="supporting-evidence">
                <summary>{t("detail.selectedEvidence")}</summary>
                <div className="review-header">
                  <div>
                    <p className="eyebrow">{t(itemTypeLabelKeys[selectedItem.type])}</p>
                    <h2>{selectedItem.title}</h2>
                  </div>
                  <span className={`status-chip ${selectedItem.status}`}>
                    {t(statusLabelKeys[selectedItem.status])}
                  </span>
                </div>

                <div className="summary-band">
                  <p>{selectedItem.summary}</p>
                </div>

                <div className="review-grid">
                  <InfoBlock label={t("info.contributor")} value={selectedItem.contributor} icon={<UserRound size={15} />} />
                  <InfoBlock label={t("info.project")} value={selectedItem.project} icon={<ClipboardList size={15} />} />
                  <InfoBlock
                    label={t("info.topicGroup")}
                    value={selectedItem.topicGroupKey}
                    icon={<GitMerge size={15} />}
                  />
                  <InfoBlock
                    label={t("info.confidence")}
                    value={selectedItem.confidence}
                    icon={<ShieldCheck size={15} />}
                  />
                  <InfoBlock
                    label={t("info.evidence")}
                    value={selectedItem.evidenceQuality}
                    icon={<FileText size={15} />}
                  />
                </div>

                <section className="detail-section">
                  <h3>{t("detail.whyItMatters")}</h3>
                  <p>{selectedItem.whyItMatters}</p>
                  <div className="chip-row detail-chips">
                    <span>{selectedItem.topicGroupPath}</span>
                    <span>{t("detail.keyPrefix", { key: selectedItem.topicGroupKey })}</span>
                  </div>
                </section>

                <section className="detail-section two-column">
                  <div>
                    <h3>{t("detail.provenance")}</h3>
                    <div className="chip-row">
                      <span>{selectedItem.source.type}</span>
                      <span>{selectedItem.source.id}</span>
                      <span>{selectedItem.source.path}</span>
                    </div>
                  </div>
                  <div>
                    <h3>{t("detail.redactionPreview")}</h3>
                    <p className="preview-text">{selectedItem.visiblePreview}</p>
                    <div className="chip-row">
                      <span>{selectedItem.redactionState}</span>
                      {selectedItem.hiddenFields.map((field) => (
                        <span key={field}>{t("detail.hiddenPrefix", { field })}</span>
                      ))}
                      {selectedItem.hiddenFields.length === 0 && <span>{t("detail.noHiddenFields")}</span>}
                    </div>
                  </div>
                </section>

                <section className="detail-section">
                  <h3>{t("detail.reviewHistory")}</h3>
                  <ul className="history-list">
                    {selectedItem.history.map((entry) => (
                      <li key={entry}>{entry}</li>
                    ))}
                  </ul>
                </section>
              </details>

              <SignalCommentThread
                comments={selectedComments}
                events={selectedFeedbackEvents}
                item={selectedItem}
                selectedSection={selectedSection}
                t={t}
              />
            </section>

            <aside className="decision-rail">
              <div className="rail-header">
                <p className="eyebrow">{t("context.eyebrow")}</p>
                <h2>{t("context.nextAction.title")}</h2>
              </div>

              <section className="recommended-action-card" aria-label={t("recommended.aria")}>
                <span>{t("recommended.label")}</span>
                <strong>{t(decisionLabelKeys[recommendedDecision])}</strong>
                <p>
                  {recommendedDecision === "accept"
                    ? t("recommended.ready")
                    : getFeedbackDefault(recommendedDecision, t) || t("recommended.fallback")}
                </p>
                <button onClick={() => chooseDecision(recommendedDecision)} type="button">
                  {t("recommended.use")}
                </button>
              </section>

              <details className="more-actions">
                <summary>{t("decision.moreActions")}</summary>
                <div className="decision-grid" aria-label={t("decision.chips.aria")}>
                  {(Object.keys(decisionLabelKeys) as Decision[]).map((key) => (
                    <button
                      className={decision === key ? "selected" : ""}
                      key={key}
                      onClick={() => chooseDecision(key)}
                      type="button"
                    >
                      {t(decisionLabelKeys[key])}
                    </button>
                  ))}
                </div>
              </details>

              <section className="outcome-preview">
                <h3>{t("outcome.preview.title")}</h3>
                <p>{t(decisionOutputKeys[decision])}</p>
              </section>

              <SyncContractCard
                events={selectedFeedbackEvents}
                item={selectedItem}
                selectedSection={selectedSection}
                t={t}
              />

              {selectedSection && selectedItem?.type === "weekly_report" && (
                <section className="section-feedback-card">
                  <h3>{t("feedback.section.title")}</h3>
                  <div className="section-feedback-meta">
                    <span className={`section-state ${selectedSection.state}`}>
                      {t(sectionStateLabelKeys[selectedSection.state])}
                    </span>
                    <span>{selectedSection.label}</span>
                  </div>
                  <p>{selectedSection.feedbackPrompt}</p>
                </section>
              )}

              {decisionNeedsFeedback(decision) && (
                <section className="feedback-box">
                  <div className="feedback-title">
                    <MessageSquareText size={16} />
                    <div>
                      <h3>{t("feedback.composer.title")}</h3>
                      <small>{t("feedback.composer.subtitle")}</small>
                    </div>
                  </div>
                  <div className="feedback-target">
                    {t("feedback.target.prefix")}{" "}
                    {selectedSection && selectedItem.type === "weekly_report"
                      ? `${selectedSection.label} · ${selectedSection.direction}`
                      : selectedItem.title}
                  </div>
                  <textarea
                    aria-label={t("feedback.message.aria")}
                    value={feedbackText}
                    onChange={(event) => {
                      setFeedbackText(event.target.value);
                      setFeedbackTextMode("custom");
                    }}
                  />
                  <div className="routing-grid">
                    <span>{t("feedback.route.returnsToSpa", { contributor: selectedItem.contributor })}</span>
                    <span>{t("feedback.route.attaches")}</span>
                    <span>{t("feedback.route.compileArchive")}</span>
                  </div>
                </section>
              )}

              <button className="send-button" type="button">
                {decision === "accept" ? <CheckCircle2 size={17} /> : <Send size={17} />}
                {decisionNeedsFeedback(decision)
                  ? t("action.createSignalComment")
                  : t("action.confirmDecision", { decision: t(decisionLabelKeys[decision]) })}
              </button>
            </aside>
          </>
        ) : (
          <>
            <section className="review-panel">
              <div className="empty-state">{t("empty.noSourceItemRouted")}</div>
            </section>
            <aside className="decision-rail">
              <div className="rail-header">
                <p className="eyebrow">{t("context.eyebrow")}</p>
                <h2>{t("empty.noSelection")}</h2>
              </div>
              <section className="outcome-preview">
                <h3>{t("outcome.preview.title")}</h3>
                <p>{t("empty.noSelectionDescription")}</p>
              </section>
            </aside>
          </>
        )}
        </section>
      )}
    </main>
  );
}

function SynthesisOverview({
  group,
  summary,
  sourceCount,
  t
}: {
  group: TopicGroup;
  summary: { pushed: number; missing: number; late: number; needsFeedback: number };
  sourceCount: number;
  t: TFunction;
}) {
  const blockerCount = summary.needsFeedback + summary.missing + summary.late;
  const readinessLabel =
    blockerCount === 0
      ? t("synthesis.readiness.ready")
      : blockerCount <= 2
        ? t("synthesis.readiness.close")
        : t("synthesis.readiness.blocked");

  return (
    <section className="synthesis-overview" aria-label={t("synthesis.output.aria")}>
      <div>
        <p className="eyebrow">{t("synthesis.eyebrow")}</p>
        <h2>{t("synthesis.title")} · {group.key} · 2026-W20</h2>
        <p>{t("synthesis.description")}</p>
      </div>
      <div className="synthesis-output-card" aria-label={t("synthesis.readinessCard.aria")}>
        <span>{t("synthesis.readiness")}</span>
        <strong>{readinessLabel}</strong>
        <small>{t("synthesis.blockers", { count: blockerCount })}</small>
        <div className="synthesis-readiness-grid">
          <span>{t("synthesis.metric.sources", { count: sourceCount })}</span>
          <span>{t("synthesis.metric.pushed", { count: summary.pushed })}</span>
          <span>{t("synthesis.metric.feedback", { count: summary.needsFeedback })}</span>
        </div>
      </div>
      <div className="cockpit-promise-grid" aria-label={t("synthesis.promises.aria")}>
        <article>
          <span>{t("synthesis.promise.member.label")}</span>
          <strong>{t("synthesis.promise.member.title")}</strong>
          <p>{t("synthesis.promise.member.body")}</p>
        </article>
        <article>
          <span>{t("synthesis.promise.pic.label")}</span>
          <strong>{t("synthesis.promise.pic.title")}</strong>
          <p>{t("synthesis.promise.pic.body")}</p>
        </article>
        <article>
          <span>{t("synthesis.promise.group.label")}</span>
          <strong>{t("synthesis.promise.group.title")}</strong>
          <p>{t("synthesis.promise.group.body")}</p>
        </article>
      </div>
    </section>
  );
}

function FeedbackTrackingSurface({
  events,
  onOpenTarget,
  t,
  topicKey
}: {
  events: FeedbackEvent[];
  onOpenTarget: (event: FeedbackEvent) => void;
  t: TFunction;
  topicKey: string;
}) {
  const pending = events.filter((event) => event.status === "pending_pull").length;
  const compiled = events.filter((event) => event.status === "compiled" || event.status === "archived").length;

  return (
    <section className="feedback-tracking thin-surface" aria-label={t("feedback.surface.aria")}>
      <div className="thin-surface-head">
        <p className="eyebrow">{t("feedback.surface.eyebrow")}</p>
        <h2>{t("feedback.surface.title")}</h2>
        <p>{t("feedback.surface.description")}</p>
      </div>

      <div className="feedback-metrics" aria-label={t("feedback.metrics.aria")}>
        <StatusPill label={t("feedback.metrics.pendingPull")} value={pending} tone="amber" />
        <StatusPill label={t("feedback.metrics.compiledArchived")} value={compiled} tone="green" />
        <span className="feedback-scope">{topicKey}</span>
      </div>

      <div className="feedback-event-list">
        {events.length > 0 ? events.map((event) => (
          <article className="feedback-event-card" key={event.id}>
            <div className="feedback-event-head">
              <div>
                <strong>{event.authorName}</strong>
                <span>
                  {event.authorRole} · {event.topicGroupKey} · {event.createdAt}
                </span>
              </div>
              <em className={`feedback-status ${event.status}`}>
                {t(feedbackStatusLabelKeys[event.status])}
              </em>
            </div>
            <p>{event.commentBody}</p>
            {event.compileOutcome && (
              <div className="compile-outcome">
                <span>{t("feedback.compileOutcome")}</span>
                {event.compileOutcome}
              </div>
            )}
            <div className="feedback-event-meta">
              <code>{event.pushRouteKey}</code>
              <code>{event.targetLocalSignalId}</code>
              <code>{event.cursor}</code>
            </div>
            <button className="secondary-button" onClick={() => onOpenTarget(event)} type="button">
              {t("feedback.openSourceSignal")}
            </button>
          </article>
        )) : (
          <div className="empty-state compact">{t("feedback.empty")}</div>
        )}
      </div>
    </section>
  );
}

function SignalCommentThread({
  comments,
  events,
  item,
  selectedSection,
  t
}: {
  comments: SignalComment[];
  events: FeedbackEvent[];
  item: ReviewItem;
  selectedSection?: WeeklyTemplateSection;
  t: TFunction;
}) {
  const selectedSectionComments = comments.filter(
    (comment) => !comment.targetSectionKey || comment.targetSectionKey === selectedSection?.key
  );
  const visibleComments = selectedSectionComments.length > 0 ? selectedSectionComments : comments;

  return (
    <section className="signal-comments detail-section" aria-label={t("comments.aria")}>
      <div className="signal-comments-head">
        <div>
          <h3>{t("comments.title")}</h3>
          <p>{t("comments.description")}</p>
        </div>
        <span>{t("comments.events", { count: events.length })}</span>
      </div>

      {visibleComments.length > 0 ? (
        <div className="comment-list">
          {visibleComments.map((comment) => (
            <article className="comment-card" key={comment.id}>
              <div>
                <strong>{comment.authorName}</strong>
                <span>
                  {comment.authorRole} · {comment.createdAt}
                  {comment.targetSectionKey ? ` · ${comment.targetSectionKey}` : ""}
                </span>
              </div>
              <p>{comment.body}</p>
              <div className="comment-meta">
                <span>{t(feedbackVisibilityLabelKeys[comment.visibility])}</span>
                {comment.requestedNextStep && <span>{comment.requestedNextStep}</span>}
                <span>
                  {comment.emitsFeedbackEvent ? t("comments.emitFeedbackEvent") : t("comments.picNoteOnly")}
                </span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state compact">{t("comments.empty", { title: item.title })}</div>
      )}
    </section>
  );
}

function SyncContractCard({
  events,
  item,
  selectedSection,
  t
}: {
  events: FeedbackEvent[];
  item: ReviewItem;
  selectedSection?: WeeklyTemplateSection;
  t: TFunction;
}) {
  const nextCursor = events[0]?.cursor ?? "cursor-next";
  return (
    <details className="sync-contract-card">
      <summary>{t("sync.summary")}</summary>
      <p>
        {selectedSection
          ? t("sync.description.section", {
              contributor: item.contributor,
              sectionLabel: selectedSection.label
            })
          : t("sync.description.signal", { contributor: item.contributor })}
      </p>
      <div className="sync-contract-grid">
        <span>
          <strong>POST /merge-requests</strong>
          {item.pushRouteKey}
        </span>
        <span>
          <strong>GET /feedbacks</strong>
          {t("sync.since", { cursor: nextCursor })}
        </span>
        <span>
          <strong>{t("sync.targetLocalSignal")}</strong>
          {item.targetLocalSignalId}
        </span>
        <span>
          <strong>{t("sync.portalSource")}</strong>
          {item.portalMergeRequestId}
        </span>
      </div>
    </details>
  );
}

function WeeklyTemplateCoverage({
  sections,
  selectedKey,
  topicGroupKey,
  week,
  onSelect,
  t
}: {
  sections: WeeklyTemplateSection[];
  selectedKey?: string;
  topicGroupKey: string;
  week: string;
  onSelect: (section: WeeklyTemplateSection) => void;
  t: TFunction;
}) {
  const stateCounts = sections.reduce<Record<TemplateSectionState, number>>(
    (counts, section) => ({
      ...counts,
      [section.state]: counts[section.state] + 1
    }),
    { ready: 0, weak: 0, missing: 0, conflict: 0, accepted: 0 }
  );

  return (
    <section className="template-coverage detail-section" aria-label={t("coverage.aria")}>
      <div className="template-coverage-head">
        <div>
          <h3>{t("coverage.title")}</h3>
          <p>{t("coverage.description", { topicGroupKey, week })}</p>
        </div>
        <div className="coverage-state-summary" aria-label={t("coverage.states.aria")}>
          {(Object.keys(stateCounts) as TemplateSectionState[]).map((state) => (
            <span className={`section-state ${state}`} key={state}>
              {t(sectionStateLabelKeys[state])} {stateCounts[state]}
            </span>
          ))}
        </div>
      </div>

      <div className="coverage-table" role="table" aria-label={t("coverage.table.aria")}>
        <div className="coverage-row coverage-header" role="row">
          <span>{t("coverage.column.templateSection")}</span>
          <span>{t("coverage.column.direction")}</span>
          <span>{t("coverage.column.status")}</span>
          <span>{t("coverage.column.source")}</span>
          <span>{t("coverage.column.mergeOutput")}</span>
        </div>
        {sections.map((section) => (
          <button
            className={`coverage-row ${selectedKey === section.key ? "selected" : ""}`}
            key={section.key}
            onClick={() => onSelect(section)}
            role="row"
            type="button"
          >
            <span>
              <strong>{section.label}</strong>
              <small>{section.summary}</small>
            </span>
            <span>{section.direction}</span>
            <span>
              <em className={`section-state ${section.state}`}>
                {t(sectionStateLabelKeys[section.state])}
              </em>
              <small>{t("coverage.evidencePrefix", { evidence: section.evidence })}</small>
            </span>
            <span>
              {section.sourceMembers.join(", ")}
              <small>{section.sourceReports.join(", ")}</small>
            </span>
            <span>{section.mergeOutput}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

type TopicGroupDraft = {
  key: string;
  name: string;
  pic: string;
  members: TopicMember[];
  description: string;
  mergeTargetKey: string;
};

const topicLevelOrder: TopicLevel[] = ["L1", "L2", "L3"];

function TopicGroupAdmin({ initialSelectedKey, t }: { initialSelectedKey?: string; t: TFunction }) {
  const [groups, setGroups] = useState<TopicGroup[]>(seedTopicGroups);
  const [selectedKey, setSelectedKey] = useState(initialSelectedKey ?? seedTopicGroups[0]?.key ?? "");
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => topicKeysWithChildren(seedTopicGroups));
  const [query, setQuery] = useState("");
  const selectedGroup = groups.find((group) => group.key === selectedKey) ?? groups[0];
  const [draft, setDraft] = useState<TopicGroupDraft>(() =>
    selectedGroup ? toTopicGroupDraft(selectedGroup) : emptyTopicGroupDraft()
  );
  const [notice, setNotice] = useState<{
    key: I18nKey;
    values?: Record<string, string | number>;
  }>({ key: "admin.notice.ready" });

  useEffect(() => {
    if (!selectedGroup && groups[0]) setSelectedKey(groups[0].key);
  }, [groups, selectedGroup]);

  useEffect(() => {
    if (selectedGroup) setDraft(toTopicGroupDraft(selectedGroup));
  }, [selectedGroup?.id, selectedGroup?.key]);

  useEffect(() => {
    if (!selectedGroup) return;
    const ancestors = topicAncestorKeys(selectedGroup, groups);
    if (ancestors.length === 0) return;
    setExpandedKeys((current) => new Set([...current, ...ancestors]));
  }, [groups, selectedGroup?.id, selectedGroup?.key]);

  const rootGroups = useMemo(() => sortTopicGroups(groups.filter((group) => !group.parentKey)), [groups]);
  const children = selectedGroup ? sortTopicGroups(groups.filter((group) => group.parentKey === selectedGroup.key)) : [];
  const parentGroup = selectedGroup?.parentKey ? groups.find((group) => group.key === selectedGroup.parentKey) : undefined;
  const canInsertChild = Boolean(selectedGroup && nextTopicLevel(selectedGroup.level));

  function addRootTopic() {
    const group = createTopicGroup(groups);
    setGroups((current) => [...current, group]);
    setSelectedKey(group.key);
    setExpandedKeys((current) => new Set([...current, group.key]));
    setNotice({ key: "admin.notice.addedRoot" });
  }

  function insertChildTopic() {
    if (!selectedGroup) return;
    const level = nextTopicLevel(selectedGroup.level);
    /* v8 ignore start -- the Insert Child control is disabled for L3 Topic Groups in the rendered UI. */
    if (!level) {
      setNotice({ key: "admin.notice.l3NoChildren" });
      return;
    }
    /* v8 ignore stop */
    const group = createTopicGroup(groups, selectedGroup);
    setGroups((current) => [...current, group]);
    setSelectedKey(group.key);
    setExpandedKeys((current) => new Set([...current, selectedGroup.key]));
    setNotice({ key: "admin.notice.insertedChild", values: { level, parentKey: selectedGroup.key } });
  }

  function saveTopicGroup() {
    if (!selectedGroup) return;
    const nextKey = normalizeTopicGroupKey(draft.key);
    if (!nextKey) {
      setNotice({ key: "admin.notice.keyRequired" });
      return;
    }
    if (groups.some((group) => group.id !== selectedGroup.id && group.key === nextKey)) {
      setNotice({ key: "admin.notice.keyUnique" });
      return;
    }
    const nextMembers = draft.members.map((member) => ({
      ...member,
      key: normalizeMemberKey(member.key || member.name),
      name: member.name.trim() || member.key,
      active: true
    }));
    const memberKeys = nextMembers.map((member) => member.key).filter(Boolean);
    if (new Set(memberKeys).size !== memberKeys.length) {
      setNotice({ key: "admin.notice.memberKeysUnique" });
      return;
    }
    const oldKey = selectedGroup.key;
    const nextGroup: TopicGroup = {
      ...selectedGroup,
      key: nextKey,
      name: draft.name.trim() || nextKey,
      pic: draft.pic.trim() || "Unassigned",
      memberCount: nextMembers.length,
      members: nextMembers,
      description: draft.description.trim(),
      mergeTargetKey: selectedGroup.level === "L1" ? undefined : normalizeTopicGroupKey(draft.mergeTargetKey) || selectedGroup.parentKey
    };

    setGroups((current) =>
      current.map((group) => {
        if (group.id === selectedGroup.id) return nextGroup;
        return {
          ...group,
          parentKey: group.parentKey === oldKey ? nextKey : group.parentKey,
          mergeTargetKey: group.mergeTargetKey === oldKey ? nextKey : group.mergeTargetKey
        };
      })
    );
    setSelectedKey(nextKey);
    setNotice({ key: "admin.notice.saved" });
  }

  function updateDraftMember(index: number, patch: Partial<TopicMember>) {
    setDraft((current) => ({
      ...current,
      members: current.members.map((member, memberIndex) =>
        memberIndex === index ? { ...member, ...patch } : member
      )
    }));
  }

  function addDraftMember() {
    setDraft((current) => ({
      ...current,
      members: [
        ...current.members,
        {
          id: `mem-${Date.now()}`,
          key: "new-member",
          name: "New member",
          role: "Member",
          active: true
        }
      ]
    }));
    setNotice({ key: "admin.notice.memberAdded" });
  }

  function removeDraftMember(index: number) {
    setDraft((current) => ({
      ...current,
      members: current.members.filter((_, memberIndex) => memberIndex !== index)
    }));
    setNotice({ key: "admin.notice.memberRemoved" });
  }

  function deleteTopicGroup() {
    if (!selectedGroup) return;
    if (children.length > 0) {
      setNotice({ key: "admin.notice.deleteChildrenFirst" });
      return;
    }
    const remaining = groups.filter((group) => group.id !== selectedGroup.id);
    const fallback = parentGroup ?? remaining[0];
    setGroups(remaining);
    setSelectedKey(fallback?.key ?? "");
    setNotice({ key: "admin.notice.deleted", values: { key: selectedGroup.key } });
  }

  function toggleTopicGroup(key: string) {
    setExpandedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <section className="topic-admin" aria-label={t("admin.aria")}>
      <div className="topic-group-layout">
        <aside className="topic-tree-panel">
          <div className="topic-panel-head">
            <div>
              <p className="eyebrow">{t("admin.routing.eyebrow")}</p>
              <h2>{t("admin.topicGroup.title")}</h2>
            </div>
            <button className="small-action-button" onClick={addRootTopic} type="button">
              <Plus size={15} />
              {t("admin.addRoot")}
            </button>
          </div>

          <label className="topic-search">
            <Search size={15} />
            <input
              aria-label={t("admin.search.aria")}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("admin.search.placeholder")}
              value={query}
            />
          </label>

          <div className="topic-tree" role="tree" aria-label={t("admin.tree.aria")}>
            {rootGroups.map((group) => (
              <TopicTreeNode
                depth={0}
                expandedKeys={expandedKeys}
                group={group}
                groups={groups}
                key={group.id}
                onSelect={setSelectedKey}
                onToggle={toggleTopicGroup}
                query={query}
                selectedKey={selectedKey}
                t={t}
              />
            ))}
          </div>
        </aside>

        <section className="topic-settings-panel">
          {selectedGroup ? (
            <>
              <div className="topic-settings-head">
                <div>
                  <p className="eyebrow">{t("admin.settingsEyebrow", { level: selectedGroup.level })}</p>
                  <h2>{selectedGroup.name}</h2>
                </div>
              </div>

              <div className="topic-toolbar">
                <button className="secondary-button" disabled={!canInsertChild} onClick={insertChildTopic} type="button">
                  <Plus size={15} />
                  {t("admin.insertChild")}
                </button>
                <button className="secondary-button" onClick={saveTopicGroup} type="button">
                  <Save size={15} />
                  {t("admin.save")}
                </button>
                <button className="danger-button" onClick={deleteTopicGroup} type="button">
                  <Trash2 size={15} />
                  {t("admin.delete")}
                </button>
              </div>

              <div className="topic-notice">{t(notice.key, notice.values)}</div>

              <div className="topic-form-grid">
                <label>
                  <span>{t("admin.form.topicIdKey")}</span>
                  <input value={draft.key} onChange={(event) => setDraft({ ...draft, key: event.target.value })} />
                </label>
                <label>
                  <span>{t("admin.form.name")}</span>
                  <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
                </label>
                <label>
                  <span>{t("admin.form.level")}</span>
                  <input readOnly value={selectedGroup.level} />
                </label>
                <label>
                  <span>{t("admin.form.parent")}</span>
                  <input readOnly value={parentGroup?.key ?? t("admin.form.root")} />
                </label>
                <label>
                  <span>{t("admin.form.mergeTarget")}</span>
                  <input
                    disabled={selectedGroup.level === "L1"}
                    value={draft.mergeTargetKey}
                    onChange={(event) => setDraft({ ...draft, mergeTargetKey: event.target.value })}
                  />
                </label>
                <label>
                  <span>{t("admin.form.picOwner")}</span>
                  <input value={draft.pic} onChange={(event) => setDraft({ ...draft, pic: event.target.value })} />
                </label>
                <label className="topic-description-field">
                  <span>{t("admin.form.description")}</span>
                  <textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
                </label>
              </div>

              <section className="member-key-section">
                <div className="member-key-head">
                  <div>
                    <h3>{t("admin.members.title")}</h3>
                    <p>{t("admin.members.description")}</p>
                  </div>
                  <button className="secondary-button" onClick={addDraftMember} type="button">
                    <Plus size={15} />
                    {t("admin.members.add")}
                  </button>
                </div>
                <div className="member-key-table" aria-label={t("admin.members.table.aria")}>
                  <div className="member-key-row member-key-header">
                    <span>{t("admin.members.member")}</span>
                    <span>{t("admin.members.memberKey")}</span>
                    <span>{t("admin.members.role")}</span>
                    <span>{t("admin.members.pushRoute")}</span>
                    <span>{t("admin.members.action")}</span>
                  </div>
                  {draft.members.map((member, index) => (
                    <div className="member-key-row" key={member.id}>
                      <input
                        aria-label={t("admin.memberName.aria")}
                        value={member.name}
                        onChange={(event) => updateDraftMember(index, { name: event.target.value })}
                      />
                      <input
                        aria-label={t("admin.memberKey.aria")}
                        value={member.key}
                        onChange={(event) => updateDraftMember(index, { key: event.target.value })}
                      />
                      <select
                        aria-label={t("admin.memberRole.aria")}
                        value={member.role}
                        onChange={(event) =>
                          updateDraftMember(index, { role: event.target.value as TopicMember["role"] })
                        }
                      >
                        <option value="PIC">PIC</option>
                        <option value="Member">{t("admin.members.member")}</option>
                      </select>
                      <code>{normalizeTopicGroupKey(draft.key)}/{normalizeMemberKey(member.key || member.name)}</code>
                      <button
                        aria-label={t("admin.removeMember.aria", { name: member.name })}
                        className="icon-danger-button"
                        onClick={() => removeDraftMember(index)}
                        type="button"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <div className="empty-state">{t("empty.noTopicGroupSelected")}</div>
          )}
        </section>
      </div>
    </section>
  );
}

function TopicTreeNode({
  depth,
  expandedKeys,
  group,
  groups,
  onSelect,
  onToggle,
  query,
  selectedKey,
  t
}: {
  depth: number;
  expandedKeys: Set<string>;
  group: TopicGroup;
  groups: TopicGroup[];
  onSelect: (key: string) => void;
  onToggle: (key: string) => void;
  query: string;
  selectedKey: string;
  t: TFunction;
}) {
  const children = sortTopicGroups(groups.filter((candidate) => candidate.parentKey === group.key));
  const visibleChildren = children.filter((child) => topicSubtreeMatches(child, groups, query));
  const searching = query.trim().length > 0;
  const isExpanded = searching || expandedKeys.has(group.key);
  const hasChildren = children.length > 0;
  if (!topicSubtreeMatches(group, groups, query)) return null;

  return (
    <div className="topic-tree-node" role="treeitem" aria-expanded={hasChildren ? isExpanded : undefined}>
      <div className={`topic-tree-row ${selectedKey === group.key ? "selected" : ""}`} style={{ paddingLeft: 6 + depth * 18 }}>
        <button
          aria-label={t(isExpanded ? "admin.disclosure.collapse" : "admin.disclosure.expand", {
            name: group.name
          })}
          className="topic-disclosure"
          disabled={!hasChildren}
          onClick={() => onToggle(group.key)}
          type="button"
        >
          {hasChildren ? isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} /> : null}
        </button>
        <button className="topic-tree-select" onClick={() => onSelect(group.key)} type="button">
          <span className="topic-level">{group.level}</span>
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
              t={t}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function toTopicGroupDraft(group: TopicGroup): TopicGroupDraft {
  return {
    key: group.key,
    name: group.name,
    pic: group.pic,
    members: group.members.map((member) => ({ ...member })),
    description: group.description,
    mergeTargetKey: group.mergeTargetKey ?? ""
  };
}

/* v8 ignore next -- seedTopicGroups is non-empty; this is retained as a defensive fallback. */
function emptyTopicGroupDraft(): TopicGroupDraft {
  return {
    key: "",
    name: "",
    pic: "",
    members: [],
    description: "",
    mergeTargetKey: ""
  };
}

function createTopicGroup(groups: TopicGroup[], parent?: TopicGroup): TopicGroup {
  const level = parent ? nextTopicLevel(parent.level) ?? "L3" : "L1";
  const key = makeUniqueTopicGroupKey(groups, parent ? `${parent.key}.new-topic` : "new-topic");
  return {
    id: `tg-${key.replace(/[^a-z0-9]+/gi, "-")}`,
    key,
    name: "New Topic",
    level,
    parentKey: parent?.key,
    pic: parent?.pic ?? "Unassigned",
    memberCount: 0,
    members: [],
    description: "",
    mergeTargetKey: parent?.key,
    weeklyStatus: { pushed: 0, missing: 0, late: 0, needsFeedback: 0 }
  };
}

function nextTopicLevel(level: TopicLevel): TopicLevel | undefined {
  return topicLevelOrder[topicLevelOrder.indexOf(level) + 1];
}

function makeUniqueTopicGroupKey(groups: TopicGroup[], baseKey: string): string {
  const base = normalizeTopicGroupKey(baseKey) || "new-topic";
  const existing = new Set(groups.map((group) => group.key));
  if (!existing.has(base)) return base;
  let suffix = 2;
  while (existing.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

function normalizeTopicGroupKey(key: string): string {
  return key
    .trim()
    .replace(/\s+/g, ".")
    .replace(/[^a-zA-Z0-9._-]/g, "")
    .replace(/\.+/g, ".")
    .replace(/^\./, "")
    .replace(/\.$/, "")
    .toLowerCase();
}

function normalizeMemberKey(key: string): string {
  return key
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-/, "")
    .replace(/-$/, "")
    .toLowerCase();
}

function sortTopicGroups(groups: TopicGroup[]): TopicGroup[] {
  return [...groups].sort((a, b) => a.key.localeCompare(b.key));
}

function topicKeysWithChildren(groups: TopicGroup[]): Set<string> {
  return new Set(groups.filter((group) => groups.some((candidate) => candidate.parentKey === group.key)).map((group) => group.key));
}

function topicAncestorKeys(group: TopicGroup, groups: TopicGroup[]): string[] {
  const ancestors: string[] = [];
  let parentKey = group.parentKey;
  while (parentKey) {
    ancestors.push(parentKey);
    parentKey = groups.find((candidate) => candidate.key === parentKey)?.parentKey;
  }
  return ancestors;
}

function topicGroupBreadcrumb(group: TopicGroup, groups: TopicGroup[]): string[] {
  const ancestors = topicAncestorKeys(group, groups)
    .map((key) => groups.find((candidate) => candidate.key === key)?.name ?? key)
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
    .filter((candidate) => candidate.parentKey === group.key)
    .some((child) => topicSubtreeMatches(child, groups, query));
}

function StatusPill({
  label,
  value,
  tone
}: {
  label: string;
  value: number;
  tone: "green" | "red" | "amber" | "blue";
}) {
  return (
    <span className={`summary-pill ${tone}`}>
      <strong>{value}</strong>
      {label}
    </span>
  );
}

function QueueItem({
  item,
  selected,
  onSelect,
  t
}: {
  item: ReviewItem;
  selected: boolean;
  onSelect: () => void;
  t: TFunction;
}) {
  const Icon = getItemIcon(item);
  return (
    <button className={`queue-item ${selected ? "selected" : ""}`} onClick={onSelect} type="button">
      <span className="queue-icon">
        <Icon size={16} />
      </span>
      <span className="queue-content">
        <span className="queue-title">{item.title}</span>
        <span className="queue-subtitle">
          {item.contributor} · {item.project} · {item.topicGroupKey}
        </span>
        <span className="queue-tags">
          <span className={`status-chip ${item.status}`}>{t(statusLabelKeys[item.status])}</span>
          <span>{item.evidenceQuality}</span>
        </span>
      </span>
      {item.status === "rejected" ? <XCircle size={16} /> : <Archive size={16} />}
    </button>
  );
}

function ChildSynthesisCard({ group, t }: { group: TopicGroup; t: TFunction }) {
  const target = group.mergeTargetKey ?? t("child.parentTopicGroup");
  return (
    <article className="child-synthesis-card" aria-label={t("child.aria")}>
      <div>
        <strong>{group.name}</strong>
        <code>{group.key}</code>
      </div>
      <p>{t("child.description", { target })}</p>
      <div className="queue-tags">
        <span>{group.level}</span>
        <span>{group.pic}</span>
        <span>{t("child.pushed", { count: group.weeklyStatus.pushed })}</span>
      </div>
    </article>
  );
}

function InfoBlock({
  label,
  value,
  icon
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="info-block">
      <span>
        {icon}
        {label}
      </span>
      <strong>{value}</strong>
    </div>
  );
}
