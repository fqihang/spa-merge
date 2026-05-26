import { Archive, BrainCircuit, Loader2, Save, Tags } from "lucide-react";
import { useEffect, useState } from "react";
import { leadStatuses } from "../../../shared/types";
import { ArtifactTracePanel, LeadImagePreview, SystemDetails } from "../artifacts";
import { deriveActionRunButtonState } from "../agent/use-action-run-state";
import type { Translator } from "../../i18n";
import type { ActionRun, Lead, MemoryEntry, Thread } from "../../types";
import { formatFullDate, leadStatusLabel } from "../../utils/display";
import { evidenceEntryMatchesLead, inferLeadArtifactReason } from "../../utils/lead-utils";

export function LeadPanel({
  lead,
  threads,
  entries,
  disabled,
  onSave,
  onArchive,
  onProcess,
  actionRun,
  apiBase,
  t
}: {
  lead: Lead;
  threads: Thread[];
  entries: MemoryEntry[];
  disabled: boolean;
  onSave: (lead: Lead) => Promise<void>;
  onArchive: (lead: Lead) => Promise<void>;
  onProcess: (lead: Lead) => Promise<void>;
  actionRun?: ActionRun;
  apiBase: string;
  t: Translator;
}) {
  const [draft, setDraft] = useState(lead);

  useEffect(() => {
    setDraft(lead);
  }, [lead]);

  const activeThreads = threads.filter((thread) => thread.status !== "archived");
  const evidenceEntries = entries.filter((entry) => evidenceEntryMatchesLead(entry, draft));
  const artifactReason = inferLeadArtifactReason(draft, activeThreads, evidenceEntries);
  const runTriageState = deriveActionRunButtonState(actionRun, t("common.runTriage"));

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
          <span className="type-pill type-note">{t("common.lead")}</span>
          <h2>{draft.summary || t("common.untitledLead")}</h2>
        </div>
        <div className="detail-actions">
          <button className="mini-button" disabled={disabled || runTriageState.disabled} type="button" onClick={() => void onProcess(draft)}>
            {runTriageState.spinning ? <Loader2 size={16} className="spin" /> : <BrainCircuit size={16} />}
            <span>{runTriageState.label}</span>
          </button>
          <button className="primary-button" disabled={disabled} type="submit">
            {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            <span>{t("common.save")}</span>
          </button>
        </div>
      </div>

      <div className="pipeline-strip">
        <div>
          <span>{t("common.lead")}</span>
          <strong>{leadStatusLabel(draft.status, t)}</strong>
        </div>
        <div>
          <span>{t("common.agent")}</span>
          <strong>{draft.status === "inbox" ? t("status.ready") : t("status.reviewed")}</strong>
        </div>
        <div>
          <span>{t("common.artifact")}</span>
          <strong>{draft.status === "threaded" || draft.status === "merged" ? t("status.proposed") : t("common.pending")}</strong>
        </div>
      </div>

      <LeadImagePreview apiBase={apiBase} lead={draft} mode="detail" />

      <div className="action-grid">
        <button className="mini-button" disabled={disabled || runTriageState.disabled} type="button" onClick={() => void onProcess(draft)}>
          {runTriageState.spinning ? <Loader2 size={16} className="spin" /> : <Tags size={16} />}
          <span>{runTriageState.label}</span>
        </button>
        <button className="mini-button" disabled={disabled} type="button" onClick={() => void onArchive(draft)}>
          <Archive size={16} />
          <span>{t("common.archiveLead")}</span>
        </button>
      </div>

      <div className="field-grid">
        <label>
          <span>{t("common.source")}</span>
          <input value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} />
        </label>
        <label>
          <span>{t("common.status")}</span>
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as Lead["status"] })}>
            {leadStatuses.map((status) => (
              <option value={status} key={status}>
                {leadStatusLabel(status, t)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {draft.meta?.compile_failed && typeof draft.meta.compile_failed === "object" ? (
        <div className="info-banner warning">Compile did not complete. This Lead stays in Inbox and can be retried.</div>
      ) : null}

      <label className="full-field">
        <span>{t("common.summary")}</span>
        <input value={draft.summary} onChange={(event) => setDraft({ ...draft, summary: event.target.value })} />
      </label>

      <label className="full-field grow">
        <span>{t("common.rawLead")}</span>
        <textarea value={draft.raw_content} onChange={(event) => setDraft({ ...draft, raw_content: event.target.value })} />
      </label>

      <div className="detail-meta">
        <span>{t("common.created", { date: formatFullDate(draft.created_at) })}</span>
      </div>

      <SystemDetails title={t("common.trace")}>
        <ArtifactTracePanel
          title={t("common.trace")}
          rows={[
            { label: t("common.source"), value: draft.source },
            { label: t("common.sourceLead"), value: draft.id },
            { label: t("common.sourceFields"), value: `raw_content, summary, source, status, knowledge_tags, classification_tags` },
            {
              label: t("trace.artifactOutcome"),
              value:
                activeThreads.length > 0
                  ? `${activeThreads.length} active thread proposal(s)`
                  : evidenceEntries.length > 0
                    ? `${evidenceEntries.length} note artifact(s)`
                    : artifactReason
            }
          ]}
          chips={[
            { label: t("common.knowledgeLower"), values: draft.knowledge_tags },
            { label: t("common.classificationTagsLower"), values: draft.classification_tags }
          ]}
          t={t}
        />
      </SystemDetails>
    </form>
  );
}
