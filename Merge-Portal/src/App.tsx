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

const statusLabels: Record<ReviewStatus, string> = {
  not_pushed: "Not pushed",
  pushed: "Pushed",
  late: "Late",
  needs_feedback: "Needs feedback",
  accepted: "Accepted",
  new: "New",
  rejected: "Rejected"
};

const decisionLabels: Record<Decision, string> = {
  accept: "Accept",
  request_evidence: "Request evidence",
  request_clarification: "Request clarification",
  suggest_rewrite: "Suggest rewrite",
  suggest_redaction: "Suggest redaction",
  convert_to_action: "Convert to action",
  assign_contract: "Assign contract",
  reject: "Reject",
  archive: "Archive"
};

const decisionOutput: Record<Decision, string> = {
  accept: "TopicGroupWeeklySynthesis section or GroupArtifact",
  request_evidence: "MergeFeedback",
  request_clarification: "MergeFeedback",
  suggest_rewrite: "MergeFeedback",
  suggest_redaction: "MergeFeedback",
  convert_to_action: "ActionProposal",
  assign_contract: "GroupContract",
  reject: "Rejected decision record",
  archive: "Archived decision record"
};

const sectionStateLabels: Record<TemplateSectionState, string> = {
  ready: "Ready",
  weak: "Weak evidence",
  missing: "Missing",
  conflict: "Conflict",
  accepted: "Accepted"
};

const feedbackDefaults: Partial<Record<Decision, string>> = {
  request_evidence:
    "Please add source evidence, screenshot, metric impact, or a concrete example before this can be merged.",
  request_clarification:
    "Please clarify the user impact, affected project, and why this should be handled at group level.",
  suggest_rewrite:
    "Please rewrite this for a group audience with clear context, evidence, and expected next step.",
  suggest_redaction:
    "Please remove or mask private details before this becomes group-visible.",
  reject:
    "Rejecting for now because this is out of scope, duplicate, or not actionable enough for group handling."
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

type Surface = "desk" | "feedback" | "outcomes" | "admin";
type SourceGroup = "weekly" | "signals" | "attention" | "child";

const surfaceTitle: Record<Surface, string> = {
  desk: "PIC Synthesis Desk",
  feedback: "Feedback Tracking",
  outcomes: "Outcomes",
  admin: "Admin Settings"
};

const sourceGroupLabels: Record<SourceGroup, string> = {
  weekly: "Weekly pushes",
  signals: "Signals",
  attention: "Missing / late",
  child: "Child syntheses"
};

const sourceGroupDescriptions: Record<SourceGroup, string> = {
  weekly: "Member weekly reports for the selected Topic Group and week.",
  signals: "Badcases & Ideas routed into this Topic Group as default-shared source signals.",
  attention: "Weak, missing, late, or feedback-blocked sources.",
  child: "Accepted child Topic Group syntheses for upward roll-up."
};

const feedbackStatusLabels: Record<FeedbackEventStatus, string> = {
  pending_pull: "Pending SPA pull",
  pulled: "Pulled to SPA",
  compiled: "Compiled by SPA",
  archived: "Archived"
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
  if (sourceGroup === "attention") return itemHasAttentionNeed(item);
  return false;
}

function getItemIcon(item: ReviewItem) {
  if (item.type === "weekly_report") return FileText;
  if (item.type === "badcase") return ShieldCheck;
  if (item.type === "idea") return Lightbulb;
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

export function App() {
  const [surface, setSurface] = useState<Surface>("desk");
  const [sourceGroup, setSourceGroup] = useState<SourceGroup>("weekly");
  const [selectedTopicKey, setSelectedTopicKey] = useState("growth.checkout");
  const [selectedId, setSelectedId] = useState("wr-001");
  const [decision, setDecision] = useState<Decision>("request_evidence");
  const [feedbackText, setFeedbackText] = useState(feedbackDefaults.request_evidence ?? "");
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
    const nextSection =
      selectedItem?.weeklySections?.find((section) =>
        ["weak", "missing", "conflict"].includes(section.state)
      ) ?? selectedItem?.weeklySections?.[0];
    if (nextSection) {
      setSelectedSectionKey(nextSection.key);
      if (["weak", "missing", "conflict"].includes(nextSection.state)) {
        setDecision("request_evidence");
        setFeedbackText(nextSection.feedbackPrompt);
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
      weekly: reviewItems.filter((item) => sourceGroupMatchesItem(item, "weekly", scopedTopicKeys)).length,
      signals: reviewItems.filter((item) => sourceGroupMatchesItem(item, "signals", scopedTopicKeys)).length,
      attention: reviewItems.filter((item) => sourceGroupMatchesItem(item, "attention", scopedTopicKeys)).length,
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
    setFeedbackText(feedbackDefaults[nextDecision] ?? "");
  }

  function chooseTemplateSection(section: WeeklyTemplateSection) {
    setSelectedSectionKey(section.key);
    if (["weak", "missing", "conflict"].includes(section.state)) {
      setDecision("request_evidence");
      setFeedbackText(section.feedbackPrompt);
    } else {
      setDecision("accept");
      setFeedbackText("");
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

  return (
    <main className="app-shell">
      <header className="scope-bar">
        <div>
          <p className="eyebrow">Merge Portal V0</p>
          <h1>{surfaceTitle[surface]}</h1>
        </div>
        <div className="scope-controls" aria-label="Current review scope">
          <label className="topic-scope-control">
            <span>Topic Group</span>
            <select
              aria-label="Topic Group scope"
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
          <span>Project: All active</span>
          <span>Week: 2026-W20</span>
        </div>
        {surface !== "admin" && (
          <div className="push-summary" aria-label="Weekly push summary">
            <StatusPill label="Pushed" value={weeklySummary.pushed} tone="green" />
            <StatusPill label="Missing" value={weeklySummary.missing} tone="red" />
            <StatusPill label="Late" value={weeklySummary.late} tone="amber" />
            <StatusPill label="Feedback" value={weeklySummary.needsFeedback} tone="blue" />
          </div>
        )}
        <button
          aria-label="Open Admin settings"
          className={`settings-entry ${surface === "admin" ? "active" : ""}`}
          onClick={() => chooseSurface("admin")}
          title="Admin settings"
          type="button"
        >
          <Settings size={18} />
        </button>
      </header>

      <nav className="secondary-lens-bar" aria-label="Secondary lenses">
        <button
          className={surface === "desk" ? "active primary" : "primary"}
          onClick={() => chooseSurface("desk")}
          type="button"
        >
          <FileText size={16} />
          PIC Synthesis Desk
        </button>
        <span>Secondary lenses</span>
        <button
          className={surface === "feedback" ? "active" : ""}
          onClick={() => chooseSurface("feedback")}
          type="button"
        >
          <MessageSquareText size={16} />
          Feedback
        </button>
        <button
          className={surface === "outcomes" ? "active" : ""}
          onClick={() => chooseSurface("outcomes")}
          type="button"
        >
          <CheckCircle2 size={16} />
          Outcomes
        </button>
      </nav>

      {surface === "admin" ? (
        <TopicGroupAdmin initialSelectedKey={selectedTopicKey} />
      ) : surface === "feedback" ? (
        <FeedbackTrackingSurface
          events={scopedFeedbackEvents}
          onOpenTarget={openFeedbackTarget}
          topicKey={selectedTopicKey}
        />
      ) : surface === "outcomes" ? (
        <ThinSurface
          eyebrow="Outcomes lens"
          title="Accepted synthesis outcomes"
          description="Track accepted sections, group artifacts, action proposals, and group contracts after the PIC synthesis decision."
          items={[
            "Draft release-readiness action from checkout stability synthesis.",
            "Create group contract for ranking data owner confirmation.",
            "Review whether refund-risk badcase becomes a reusable conclusion."
          ]}
        />
      ) : (
        <section className="workbench desk" aria-label="PIC Synthesis Desk">
        <aside className="queue-panel">
          <div className="source-panel-head">
            <p className="eyebrow">Source Rail</p>
            <h2>{sourceGroupLabels[sourceGroup]}</h2>
            <p>{sourceGroupDescriptions[sourceGroup]}</p>
          </div>

          <div className="source-group-switcher" aria-label="Source groups">
            {(Object.keys(sourceGroupLabels) as SourceGroup[]).map((key) => (
              <button
                className={sourceGroup === key ? "active" : ""}
                key={key}
                onClick={() => chooseSourceGroup(key)}
                type="button"
              >
                <span>{sourceGroupLabels[key]}</span>
                <strong>{sourceCounts[key]}</strong>
              </button>
            ))}
          </div>

          <div className="queue-meta">
            <span>{sourceGroup === "child" ? childTopicGroups.length : deskItems.length} items</span>
            <span>{selectedTopicKey}</span>
          </div>

          <div className="queue-list">
            {sourceGroup === "child" ? (
              childTopicGroups.length > 0 ? (
                childTopicGroups.map((group) => (
                  <ChildSynthesisCard group={group} key={group.id} />
                ))
              ) : (
                <div className="empty-state compact">No child syntheses in this scope yet</div>
              )
            ) : deskItems.length > 0 ? (
              deskItems.map((item) => (
                <QueueItem
                  item={item}
                  key={item.id}
                  selected={item.id === selectedItem?.id}
                  onSelect={() => setSelectedId(item.id)}
                />
              ))
            ) : (
              <div className="empty-state compact">No source items in this scope</div>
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
                />
              )}
              <div className="review-header">
                <div>
                  <p className="eyebrow">{selectedItem.type.replace(/_/g, " ")}</p>
                  <h2>{selectedItem.title}</h2>
                </div>
                <span className={`status-chip ${selectedItem.status}`}>
                  {statusLabels[selectedItem.status]}
                </span>
              </div>

              <div className="summary-band">
                <p>{selectedItem.summary}</p>
              </div>

              <div className="review-grid">
                <InfoBlock label="Contributor" value={selectedItem.contributor} icon={<UserRound size={15} />} />
                <InfoBlock label="Project" value={selectedItem.project} icon={<ClipboardList size={15} />} />
                <InfoBlock
                  label="Topic Group"
                  value={selectedItem.topicGroupKey}
                  icon={<GitMerge size={15} />}
                />
                <InfoBlock
                  label="Confidence"
                  value={selectedItem.confidence}
                  icon={<ShieldCheck size={15} />}
                />
                <InfoBlock
                  label="Evidence"
                  value={selectedItem.evidenceQuality}
                  icon={<FileText size={15} />}
                />
              </div>

              <div className="tab-strip" aria-label="Review detail tabs">
                <button type="button" className="active">Summary</button>
                <button type="button">Template</button>
                <button type="button">Evidence</button>
                <button type="button">Redaction</button>
                <button type="button">History</button>
              </div>

              {selectedItem.weeklySections && (
                <WeeklyTemplateCoverage
                  sections={selectedItem.weeklySections}
                  selectedKey={selectedSection?.key}
                  topicGroupKey={selectedItem.topicGroupKey}
                  week={selectedItem.week ?? "Selected week"}
                  onSelect={chooseTemplateSection}
                />
              )}

              <SignalCommentThread
                comments={selectedComments}
                events={selectedFeedbackEvents}
                item={selectedItem}
                selectedSection={selectedSection}
              />

              <section className="detail-section">
                <h3>Why it matters</h3>
                <p>{selectedItem.whyItMatters}</p>
                <div className="chip-row detail-chips">
                  <span>{selectedItem.topicGroupPath}</span>
                  <span>Key: {selectedItem.topicGroupKey}</span>
                </div>
              </section>

              <section className="detail-section two-column">
                <div>
                  <h3>Provenance</h3>
                  <div className="chip-row">
                    <span>{selectedItem.source.type}</span>
                    <span>{selectedItem.source.id}</span>
                    <span>{selectedItem.source.path}</span>
                  </div>
                </div>
                <div>
                  <h3>Redaction preview</h3>
                  <p className="preview-text">{selectedItem.visiblePreview}</p>
                  <div className="chip-row">
                    <span>{selectedItem.redactionState}</span>
                    {selectedItem.hiddenFields.map((field) => (
                      <span key={field}>Hidden: {field}</span>
                    ))}
                    {selectedItem.hiddenFields.length === 0 && <span>No hidden fields</span>}
                  </div>
                </div>
              </section>

              <section className="detail-section">
                <h3>Review history</h3>
                <ul className="history-list">
                  {selectedItem.history.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>
              </section>
            </section>

            <aside className="decision-rail">
              <div className="rail-header">
                <p className="eyebrow">Context rail</p>
                <h2>{selectedItem.type === "weekly_report" ? "Section decision" : "Signal decision"}</h2>
              </div>

              <div className="decision-grid" aria-label="Decision chips">
                {(Object.keys(decisionLabels) as Decision[]).map((key) => (
                  <button
                    className={decision === key ? "selected" : ""}
                    key={key}
                    onClick={() => chooseDecision(key)}
                    type="button"
                  >
                    {decisionLabels[key]}
                  </button>
                ))}
              </div>

              <section className="outcome-preview">
                <h3>Outcome preview</h3>
                <p>{decisionOutput[decision]}</p>
              </section>

              <SyncContractCard
                events={selectedFeedbackEvents}
                item={selectedItem}
                selectedSection={selectedSection}
              />

              {selectedSection && selectedItem?.type === "weekly_report" && (
                <section className="section-feedback-card">
                  <h3>Section-specific feedback</h3>
                  <div className="section-feedback-meta">
                    <span className={`section-state ${selectedSection.state}`}>
                      {sectionStateLabels[selectedSection.state]}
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
                      <h3>Signal comment feedback</h3>
                      <small>Feedback composer</small>
                    </div>
                  </div>
                  <div className="feedback-target">
                    Target:{" "}
                    {selectedSection && selectedItem.type === "weekly_report"
                      ? `${selectedSection.label} · ${selectedSection.direction}`
                      : selectedItem.title}
                  </div>
                  <textarea
                    aria-label="Feedback message"
                    value={feedbackText}
                    onChange={(event) => setFeedbackText(event.target.value)}
                  />
                  <div className="routing-grid">
                    <span>Signal comment</span>
                    <span>FeedbackEvent</span>
                    <span>GET /feedbacks</span>
                    <span>Compile or archive</span>
                  </div>
                </section>
              )}

              <button className="send-button" type="button">
                {decision === "accept" ? <CheckCircle2 size={17} /> : <Send size={17} />}
                {decisionNeedsFeedback(decision) ? "Create signal comment" : `Confirm ${decisionLabels[decision]}`}
              </button>
            </aside>
          </>
        ) : (
          <>
            <section className="review-panel">
              <div className="empty-state">No source item is routed to this Topic Group yet.</div>
            </section>
            <aside className="decision-rail">
              <div className="rail-header">
                <p className="eyebrow">Context rail</p>
                <h2>No selection</h2>
              </div>
              <section className="outcome-preview">
                <h3>Outcome preview</h3>
                <p>Select a weekly section or signal to decide feedback, action, or merge output.</p>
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
  sourceCount
}: {
  group: TopicGroup;
  summary: { pushed: number; missing: number; late: number; needsFeedback: number };
  sourceCount: number;
}) {
  return (
    <section className="synthesis-overview" aria-label="TopicGroupWeeklySynthesis output preview">
      <div>
        <p className="eyebrow">Synthesis Canvas</p>
        <h2>{group.key} · 2026-W20</h2>
        <p>
          Produce one template-aligned TopicGroupWeeklySynthesis from member pushes and accepted
          child signals.
        </p>
      </div>
      <div className="synthesis-output-card">
        <span>Draft output</span>
        <strong>TopicGroupWeeklySynthesis</strong>
        <small>
          {sourceCount} source items · {summary.pushed} pushed · {summary.needsFeedback} need feedback
        </small>
      </div>
    </section>
  );
}

function ThinSurface({
  eyebrow,
  title,
  description,
  items
}: {
  eyebrow: string;
  title: string;
  description: string;
  items: string[];
}) {
  return (
    <section className="thin-surface">
      <div className="thin-surface-head">
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="thin-surface-list">
        {items.map((item) => (
          <div className="thin-surface-item" key={item}>
            <CheckCircle2 size={16} />
            <span>{item}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function FeedbackTrackingSurface({
  events,
  onOpenTarget,
  topicKey
}: {
  events: FeedbackEvent[];
  onOpenTarget: (event: FeedbackEvent) => void;
  topicKey: string;
}) {
  const pending = events.filter((event) => event.status === "pending_pull").length;
  const compiled = events.filter((event) => event.status === "compiled" || event.status === "archived").length;

  return (
    <section className="feedback-tracking thin-surface" aria-label="Feedback tracking lens">
      <div className="thin-surface-head">
        <p className="eyebrow">Feedback tracking lens</p>
        <h2>Pull feedback events</h2>
        <p>
          This surface tracks unresolved feedback by Topic Group. Creation still happens as a
          comment on the source signal or weekly section.
        </p>
      </div>

      <div className="feedback-metrics" aria-label="Feedback pull status">
        <StatusPill label="Pending pull" value={pending} tone="amber" />
        <StatusPill label="Compiled/archived" value={compiled} tone="green" />
        <span className="feedback-scope">{topicKey}</span>
      </div>

      <div className="feedback-event-list">
        {events.map((event) => (
          <article className="feedback-event-card" key={event.id}>
            <div className="feedback-event-head">
              <div>
                <strong>{event.authorName}</strong>
                <span>
                  {event.authorRole} · {event.topicGroupKey} · {event.createdAt}
                </span>
              </div>
              <em className={`feedback-status ${event.status}`}>
                {feedbackStatusLabels[event.status]}
              </em>
            </div>
            <p>{event.commentBody}</p>
            {event.compileOutcome && (
              <div className="compile-outcome">
                <span>LLM compile outcome</span>
                {event.compileOutcome}
              </div>
            )}
            <div className="feedback-event-meta">
              <code>{event.pushRouteKey}</code>
              <code>{event.targetLocalSignalId}</code>
              <code>{event.cursor}</code>
            </div>
            <button className="secondary-button" onClick={() => onOpenTarget(event)} type="button">
              Open source signal
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function SignalCommentThread({
  comments,
  events,
  item,
  selectedSection
}: {
  comments: SignalComment[];
  events: FeedbackEvent[];
  item: ReviewItem;
  selectedSection?: WeeklyTemplateSection;
}) {
  const selectedSectionComments = comments.filter(
    (comment) => !comment.targetSectionKey || comment.targetSectionKey === selectedSection?.key
  );
  const visibleComments = selectedSectionComments.length > 0 ? selectedSectionComments : comments;

  return (
    <section className="signal-comments detail-section" aria-label="Signal comments">
      <div className="signal-comments-head">
        <div>
          <h3>Signal comments</h3>
          <p>
            Feedback is created on the source signal. Pullable comments become FeedbackEvent
            records for SPA.
          </p>
        </div>
        <span>{events.length} feedback events</span>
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
                <span>{comment.visibility.replace(/_/g, " ")}</span>
                {comment.requestedNextStep && <span>{comment.requestedNextStep}</span>}
                <span>{comment.emitsFeedbackEvent ? "Emits FeedbackEvent" : "PIC note only"}</span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state compact">
          No comments yet for {item.title}. Add feedback from the context rail.
        </div>
      )}
    </section>
  );
}

function SyncContractCard({
  events,
  item,
  selectedSection
}: {
  events: FeedbackEvent[];
  item: ReviewItem;
  selectedSection?: WeeklyTemplateSection;
}) {
  const nextCursor = events[0]?.cursor ?? "cursor-next";
  return (
    <section className="sync-contract-card">
      <h3>SPA push / pull contract</h3>
      <div className="sync-contract-grid">
        <span>
          <strong>POST /merge-requests</strong>
          {item.pushRouteKey}
        </span>
        <span>
          <strong>GET /feedbacks</strong>
          since {nextCursor}
        </span>
        <span>
          <strong>Target local signal</strong>
          {item.targetLocalSignalId}
        </span>
        <span>
          <strong>Portal source</strong>
          {item.portalMergeRequestId}
        </span>
      </div>
      <p>
        {selectedSection
          ? `Selected section feedback will attach to ${selectedSection.label}.`
          : "Signal feedback will attach under the original SPA thread."}
      </p>
    </section>
  );
}

function WeeklyTemplateCoverage({
  sections,
  selectedKey,
  topicGroupKey,
  week,
  onSelect
}: {
  sections: WeeklyTemplateSection[];
  selectedKey?: string;
  topicGroupKey: string;
  week: string;
  onSelect: (section: WeeklyTemplateSection) => void;
}) {
  const stateCounts = sections.reduce<Record<TemplateSectionState, number>>(
    (counts, section) => ({
      ...counts,
      [section.state]: counts[section.state] + 1
    }),
    { ready: 0, weak: 0, missing: 0, conflict: 0, accepted: 0 }
  );

  return (
    <section className="template-coverage detail-section" aria-label="Weekly Template Coverage">
      <div className="template-coverage-head">
        <div>
          <h3>Weekly Template Coverage</h3>
          <p>
            TopicGroupWeeklySynthesis preview for {topicGroupKey} · {week}
          </p>
        </div>
        <div className="coverage-state-summary" aria-label="Template section states">
          {(Object.keys(stateCounts) as TemplateSectionState[]).map((state) => (
            <span className={`section-state ${state}`} key={state}>
              {sectionStateLabels[state]} {stateCounts[state]}
            </span>
          ))}
        </div>
      </div>

      <div className="coverage-table" role="table" aria-label="Template section coverage matrix">
        <div className="coverage-row coverage-header" role="row">
          <span>Template section</span>
          <span>Direction</span>
          <span>Status</span>
          <span>Source</span>
          <span>Merge output</span>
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
                {sectionStateLabels[section.state]}
              </em>
              <small>Evidence: {section.evidence}</small>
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

function TopicGroupAdmin({ initialSelectedKey }: { initialSelectedKey?: string }) {
  const [groups, setGroups] = useState<TopicGroup[]>(seedTopicGroups);
  const [selectedKey, setSelectedKey] = useState(initialSelectedKey ?? seedTopicGroups[0]?.key ?? "");
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => topicKeysWithChildren(seedTopicGroups));
  const [query, setQuery] = useState("");
  const selectedGroup = groups.find((group) => group.key === selectedKey) ?? groups[0];
  const [draft, setDraft] = useState<TopicGroupDraft>(() =>
    selectedGroup ? toTopicGroupDraft(selectedGroup) : emptyTopicGroupDraft()
  );
  const [notice, setNotice] = useState("Ready");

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
    setNotice("Added L1 Topic Group");
  }

  function insertChildTopic() {
    if (!selectedGroup) return;
    const level = nextTopicLevel(selectedGroup.level);
    if (!level) {
      setNotice("L3 cannot have child Topic Groups");
      return;
    }
    const group = createTopicGroup(groups, selectedGroup);
    setGroups((current) => [...current, group]);
    setSelectedKey(group.key);
    setExpandedKeys((current) => new Set([...current, selectedGroup.key]));
    setNotice(`Inserted ${level} under ${selectedGroup.key}`);
  }

  function saveTopicGroup() {
    if (!selectedGroup) return;
    const nextKey = normalizeTopicGroupKey(draft.key);
    if (!nextKey) {
      setNotice("Key is required");
      return;
    }
    if (groups.some((group) => group.id !== selectedGroup.id && group.key === nextKey)) {
      setNotice("Key must be unique");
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
      setNotice("Member keys must be unique inside this Topic Group");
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
    setNotice("Saved Topic Group settings");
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
    setNotice("Added member key row");
  }

  function removeDraftMember(index: number) {
    setDraft((current) => ({
      ...current,
      members: current.members.filter((_, memberIndex) => memberIndex !== index)
    }));
    setNotice("Removed member key row");
  }

  function deleteTopicGroup() {
    if (!selectedGroup) return;
    if (children.length > 0) {
      setNotice("Delete child Topic Groups first");
      return;
    }
    const remaining = groups.filter((group) => group.id !== selectedGroup.id);
    const fallback = parentGroup ?? remaining[0];
    setGroups(remaining);
    setSelectedKey(fallback?.key ?? "");
    setNotice(`Deleted ${selectedGroup.key}`);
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
    <section className="topic-admin" aria-label="Topic Group">
      <div className="topic-group-layout">
        <aside className="topic-tree-panel">
          <div className="topic-panel-head">
            <div>
              <p className="eyebrow">Routing tree</p>
              <h2>Topic Group</h2>
            </div>
            <button className="small-action-button" onClick={addRootTopic} type="button">
              <Plus size={15} />
              L1
            </button>
          </div>

          <label className="topic-search">
            <Search size={15} />
            <input
              aria-label="Search topic groups"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search group key or owner"
              value={query}
            />
          </label>

          <div className="topic-tree" role="tree" aria-label="Topic Group tree">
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
              />
            ))}
          </div>
        </aside>

        <section className="topic-settings-panel">
          {selectedGroup ? (
            <>
              <div className="topic-settings-head">
                <div>
                  <p className="eyebrow">{selectedGroup.level} settings</p>
                  <h2>{selectedGroup.name}</h2>
                </div>
              </div>

              <div className="topic-toolbar">
                <button className="secondary-button" disabled={!canInsertChild} onClick={insertChildTopic} type="button">
                  <Plus size={15} />
                  Insert Child
                </button>
                <button className="secondary-button" onClick={saveTopicGroup} type="button">
                  <Save size={15} />
                  Save
                </button>
                <button className="danger-button" onClick={deleteTopicGroup} type="button">
                  <Trash2 size={15} />
                  Delete
                </button>
              </div>

              <div className="topic-notice">{notice}</div>

              <div className="topic-form-grid">
                <label>
                  <span>Topic ID key</span>
                  <input value={draft.key} onChange={(event) => setDraft({ ...draft, key: event.target.value })} />
                </label>
                <label>
                  <span>Name</span>
                  <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
                </label>
                <label>
                  <span>Level</span>
                  <input readOnly value={selectedGroup.level} />
                </label>
                <label>
                  <span>Parent</span>
                  <input readOnly value={parentGroup?.key ?? "Root"} />
                </label>
                <label>
                  <span>Merge up target</span>
                  <input
                    disabled={selectedGroup.level === "L1"}
                    value={draft.mergeTargetKey}
                    onChange={(event) => setDraft({ ...draft, mergeTargetKey: event.target.value })}
                  />
                </label>
                <label>
                  <span>PIC owner</span>
                  <input value={draft.pic} onChange={(event) => setDraft({ ...draft, pic: event.target.value })} />
                </label>
                <label className="topic-description-field">
                  <span>Description</span>
                  <textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
                </label>
              </div>

              <section className="member-key-section">
                <div className="member-key-head">
                  <div>
                    <h3>Member push keys</h3>
                    <p>
                      Each member gets a stable key. Incoming pushes can resolve both Topic Group and member from the push route.
                    </p>
                  </div>
                  <button className="secondary-button" onClick={addDraftMember} type="button">
                    <Plus size={15} />
                    Add member
                  </button>
                </div>
                <div className="member-key-table" aria-label="Member push key settings">
                  <div className="member-key-row member-key-header">
                    <span>Member</span>
                    <span>Member key</span>
                    <span>Role</span>
                    <span>Push route</span>
                    <span>Action</span>
                  </div>
                  {draft.members.map((member, index) => (
                    <div className="member-key-row" key={member.id}>
                      <input
                        aria-label="Member name"
                        value={member.name}
                        onChange={(event) => updateDraftMember(index, { name: event.target.value })}
                      />
                      <input
                        aria-label="Member key"
                        value={member.key}
                        onChange={(event) => updateDraftMember(index, { key: event.target.value })}
                      />
                      <select
                        aria-label="Member role"
                        value={member.role}
                        onChange={(event) =>
                          updateDraftMember(index, { role: event.target.value as TopicMember["role"] })
                        }
                      >
                        <option value="PIC">PIC</option>
                        <option value="Member">Member</option>
                      </select>
                      <code>{normalizeTopicGroupKey(draft.key)}/{normalizeMemberKey(member.key || member.name)}</code>
                      <button
                        aria-label={`Remove ${member.name}`}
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
            <div className="empty-state">No Topic Group selected</div>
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
  selectedKey
}: {
  depth: number;
  expandedKeys: Set<string>;
  group: TopicGroup;
  groups: TopicGroup[];
  onSelect: (key: string) => void;
  onToggle: (key: string) => void;
  query: string;
  selectedKey: string;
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
          aria-label={`${isExpanded ? "Collapse" : "Expand"} ${group.name}`}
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
  onSelect
}: {
  item: ReviewItem;
  selected: boolean;
  onSelect: () => void;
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
          <span className={`status-chip ${item.status}`}>{statusLabels[item.status]}</span>
          <span>{item.evidenceQuality}</span>
        </span>
      </span>
      {item.status === "rejected" ? <XCircle size={16} /> : <Archive size={16} />}
    </button>
  );
}

function ChildSynthesisCard({ group }: { group: TopicGroup }) {
  return (
    <article className="child-synthesis-card" aria-label="Child Topic Group synthesis">
      <div>
        <strong>{group.name}</strong>
        <code>{group.key}</code>
      </div>
      <p>
        Child synthesis source for roll-up into {group.mergeTargetKey ?? "parent Topic Group"}.
      </p>
      <div className="queue-tags">
        <span>{group.level}</span>
        <span>{group.pic}</span>
        <span>{group.weeklyStatus.pushed} pushed</span>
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
