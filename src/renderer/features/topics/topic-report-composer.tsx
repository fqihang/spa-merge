import { Loader2, Wand2 } from "lucide-react";
import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import {
  applyTopicSignalHighlights,
  buildLatestTopicSignals,
  paginateTopicSignals,
  type TopicSignalHighlightRun
} from "../../../shared/topic-report-composer";
import type { Project, Thread, WeeklyDraftInput, WeeklyReport, WeeklyTemplate } from "../../types";
import { formatShortDate } from "../../utils/display";
import { buildTopicReportSubmitChecks, type TopicReportSubmitCheck } from "./topic-report-submit-checks";

export function TopicReportComposer({
  project,
  threads,
  reports,
  reportsLoading,
  templates,
  disabled,
  onGenerateDraft,
  onHighlight,
  onReportsChange: _onReportsChange
}: {
  project: Project;
  threads: Thread[];
  reports: WeeklyReport[];
  reportsLoading: boolean;
  templates: WeeklyTemplate[];
  disabled: boolean;
  onGenerateDraft: (input: WeeklyDraftInput) => Promise<void> | void;
  onHighlight?: (signalIds: string[]) => Promise<TopicSignalHighlightRun | undefined>;
  onReportsChange: Dispatch<SetStateAction<WeeklyReport[]>>;
}) {
  const [page, setPage] = useState(1);
  const [selectedSignalIds, setSelectedSignalIds] = useState<string[]>([]);
  const [focusNotes, setFocusNotes] = useState("");
  const [focusNotesPushSignal, setFocusNotesPushSignal] = useState(false);
  const [highlightRun, setHighlightRun] = useState<TopicSignalHighlightRun | undefined>();
  const [submitChecks, setSubmitChecks] = useState<TopicReportSubmitCheck[]>([]);
  const [busy, setBusy] = useState<"highlight" | "generate" | undefined>();

  const baseSignals = useMemo(() => buildLatestTopicSignals(threads, ""), [threads]);
  const visibleSignals = useMemo(() => (highlightRun ? applyTopicSignalHighlights(baseSignals, highlightRun) : baseSignals), [baseSignals, highlightRun]);
  const signalPage = useMemo(() => paginateTopicSignals(visibleSignals, page), [page, visibleSignals]);
  const selectedTemplate = templates[0];

  useEffect(() => {
    const markedIds = baseSignals.filter((signal) => signal.reuse_intent?.use_in_report).map((signal) => signal.id);
    if (markedIds.length === 0) return;
    setSelectedSignalIds((current) => Array.from(new Set([...current, ...markedIds])));
  }, [baseSignals]);

  function toggleSignal(id: string) {
    setSelectedSignalIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function runHighlight() {
    if (!onHighlight) return;
    setBusy("highlight");
    try {
      setHighlightRun(await onHighlight(baseSignals.map((signal) => signal.id)));
      setPage(1);
    } finally {
      setBusy(undefined);
    }
  }

  async function generateDraft() {
    const checks = buildTopicReportSubmitChecks({
      selected_signal_ids: selectedSignalIds,
      focus_notes: focusNotes,
      focus_notes_push_signal: focusNotesPushSignal,
      has_template: Boolean(selectedTemplate),
      push_requested: false,
      has_push_route: false
    });
    setSubmitChecks(checks);
    if (checks.some((check) => check.level === "blocking")) {
      return;
    }

    setBusy("generate");
    try {
      await onGenerateDraft({
        projects: [project.name],
        template_id: selectedTemplate?.id,
        source_thread_ids: selectedSignalIds,
        focus_notes: focusNotes,
        focus_notes_push_signal: focusNotesPushSignal,
        composer_trace: {
          selected_signal_ids: selectedSignalIds,
          focus_notes_push_signal: focusNotesPushSignal,
          ai_highlight_run_id: highlightRun?.run_id,
          ai_highlight_source: highlightRun?.source,
          submit_checks: checks
        }
      });
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <section className="topic-report-composer">
      <aside className="topic-signal-lane">
        <div className="section-head-row">
          <div>
            <span className="type-pill type-note">Latest 50 Signals</span>
            <h3>
              Page {signalPage.page} / {signalPage.page_count}
            </h3>
          </div>
          <button className="mini-button" disabled={disabled || busy === "highlight" || !onHighlight} type="button" onClick={() => void runHighlight()}>
            {busy === "highlight" ? <Loader2 size={14} className="spin" /> : <Wand2 size={14} />}
            <span>AI highlight</span>
          </button>
        </div>
        <p className="form-helper">Latest {Math.min(baseSignals.length, 50)} signals, sorted by time. Showing 10 per page.</p>
        <div className="topic-signal-list">
          {signalPage.items.map((signal) => (
            <label className="topic-signal-card" key={signal.id}>
              <input checked={selectedSignalIds.includes(signal.id)} type="checkbox" onChange={() => toggleSignal(signal.id)} />
              <span>
                <strong>{signal.title}</strong>
                <small>
                  {signal.type} · {formatShortDate(signal.updated_at)}
                </small>
                {signal.reuse_intent?.use_in_report || signal.reuse_intent?.push_as_signal ? (
                  <span className="topic-signal-badges">
                    {signal.reuse_intent.use_in_report ? <i>Marked for report</i> : null}
                    {signal.reuse_intent.push_as_signal ? <i>Push as signal</i> : null}
                  </span>
                ) : null}
                <em>{signal.summary}</em>
                {signal.highlight_note ? <b>{signal.highlight_note}</b> : null}
              </span>
            </label>
          ))}
          {signalPage.items.length === 0 ? <div className="compact-empty">No signals for this Topic yet.</div> : null}
        </div>
        <div className="topic-signal-pagination">
          <button className="mini-button" disabled={signalPage.page <= 1} type="button" onClick={() => setPage((current) => Math.max(1, current - 1))}>
            Prev
          </button>
          <span>
            {signalPage.items.length} / {signalPage.total}
          </span>
          <button className="mini-button" disabled={signalPage.page >= signalPage.page_count} type="button" onClick={() => setPage((current) => current + 1)}>
            Next
          </button>
        </div>
      </aside>

      <main className="topic-report-editor">
        <label className="report-focus-notes">
          <span>Report focus notes</span>
          <textarea
            aria-label="Report focus notes"
            value={focusNotes}
            onChange={(event) => setFocusNotes(event.target.value)}
            placeholder="Write the points you want this report to express."
          />
        </label>
        <label className="compact-checkbox">
          <input checked={focusNotesPushSignal} type="checkbox" onChange={(event) => setFocusNotesPushSignal(event.target.checked)} />
          <span>Also push this as signal</span>
        </label>
        {submitChecks.length > 0 ? (
          <div className="topic-submit-checks">
            {submitChecks.map((check) => (
              <div className={`topic-submit-check ${check.level}`} key={check.code}>
                <strong>{check.level === "blocking" ? "Blocked" : "Check"}</strong>
                <span>{check.message}</span>
              </div>
            ))}
          </div>
        ) : null}
        <section className="weekly-editor topic-report-draft-editor">
          <div className="section-head-row">
            <div>
              <span className="type-pill type-decision">AI + Human Co-editor</span>
              <h3>Topic report draft</h3>
            </div>
            <button className="primary-button" disabled={disabled || busy === "generate"} type="button" onClick={() => void generateDraft()}>
              {busy === "generate" ? <Loader2 size={16} className="spin" /> : <Wand2 size={16} />}
              <span>Generate draft</span>
            </button>
          </div>
          <div className="compact-empty">
            Generate a draft from selected signals, report focus notes, and the synced member report template.
            <br />
            {reportsLoading ? "Loading previous reports..." : `${reports.length} saved reports available for this Topic.`}
          </div>
        </section>
      </main>
    </section>
  );
}
