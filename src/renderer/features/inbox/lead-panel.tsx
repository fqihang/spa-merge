import { Archive, BrainCircuit, Loader2, Save, Tags } from "lucide-react";
import { useEffect, useState } from "react";
import {
  leadStatuses,
  type DocumentImportMetadata,
  type DocumentSplitProposal
} from "../../../shared/types";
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
  onConfirmDocumentProposalAsLead,
  onUpdateDocumentProposal,
  onIgnoreDocumentProposal,
  onCompileDocumentProposal,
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
  onConfirmDocumentProposalAsLead?: (parentLeadId: string, proposalId: string) => Promise<void>;
  onUpdateDocumentProposal?: (
    parentLeadId: string,
    proposalId: string,
    patch: { title: string; summary: string; suggested_target_type: DocumentSplitProposal["suggested_target_type"] }
  ) => Promise<void>;
  onIgnoreDocumentProposal?: (parentLeadId: string, proposalId: string) => Promise<void>;
  onCompileDocumentProposal?: (parentLeadId: string, proposalId: string) => Promise<void>;
  actionRun?: ActionRun;
  apiBase: string;
  t: Translator;
}) {
  const [draft, setDraft] = useState(lead);
  const [editingProposalId, setEditingProposalId] = useState<string | undefined>();
  const [proposalDraft, setProposalDraft] = useState<{
    title: string;
    summary: string;
    suggested_target_type: DocumentSplitProposal["suggested_target_type"];
  }>({
    title: "",
    summary: "",
    suggested_target_type: "lead"
  });

  useEffect(() => {
    setDraft(lead);
    setEditingProposalId(undefined);
  }, [lead]);

  const activeThreads = threads.filter((thread) => thread.status !== "archived");
  const evidenceEntries = entries.filter((entry) => evidenceEntryMatchesLead(entry, draft));
  const artifactReason = inferLeadArtifactReason(draft, activeThreads, evidenceEntries);
  const runTriageState = deriveActionRunButtonState(actionRun, t("common.runTriage"));
  const documentImport = readDocumentImport(draft.meta);
  const splitProposals = readDocumentSplitProposals(draft.meta);

  function startEditingProposal(proposal: DocumentSplitProposal) {
    setEditingProposalId(proposal.id);
    setProposalDraft({
      title: proposal.title,
      summary: proposal.summary,
      suggested_target_type: proposal.suggested_target_type
    });
  }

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

      {documentImport ? (
        <section className="trace-panel document-split-workbench" aria-label="Document import">
          <div className="section-head-row">
            <div>
              <span className="type-pill type-decision">Document import</span>
              <h3>Document import</h3>
            </div>
          </div>
          <div className="trace-grid">
            <div className="trace-row">
              <span>File</span>
              <strong>{documentImport.filename || "Imported document"}</strong>
            </div>
            <div className="trace-row">
              <span>Parse</span>
              <strong>{documentImport.parse_status}</strong>
            </div>
            <div className="trace-row">
              <span>Split</span>
              <strong>{documentImport.split_status}</strong>
            </div>
            <div className="trace-row">
              <span>Adapter</span>
              <strong>{documentImport.parser_adapter}</strong>
            </div>
          </div>
          <div className="section-head-row">
            <div>
              <h3>Split proposals</h3>
            </div>
          </div>
          <div className="proposal-list">
            {splitProposals.length > 0 ? (
              splitProposals.map((proposal) => (
                <article className="proposal-card" key={proposal.id}>
                  {editingProposalId === proposal.id ? (
                    <div className="proposal-edit-grid">
                      <label>
                        <span>Proposal title</span>
                        <input value={proposalDraft.title} onChange={(event) => setProposalDraft({ ...proposalDraft, title: event.target.value })} />
                      </label>
                      <label>
                        <span>Target type</span>
                        <select
                          value={proposalDraft.suggested_target_type}
                          onChange={(event) =>
                            setProposalDraft({
                              ...proposalDraft,
                              suggested_target_type: event.target.value as DocumentSplitProposal["suggested_target_type"]
                            })
                          }
                        >
                          {documentProposalTargetTypes.map((targetType) => (
                            <option key={targetType} value={targetType}>
                              {targetType}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="full-field">
                        <span>Proposal summary</span>
                        <textarea value={proposalDraft.summary} onChange={(event) => setProposalDraft({ ...proposalDraft, summary: event.target.value })} />
                      </label>
                    </div>
                  ) : (
                    <>
                      <strong>{proposal.title}</strong>
                      <p>{proposal.summary}</p>
                    </>
                  )}
                  <div className="tag-strip">
                    <span>{proposal.suggested_target_type}</span>
                    <span className="muted-tag">{formatConfidence(proposal.confidence)}</span>
                    <span className={`status-dot status-${proposal.state}`}>{proposal.state}</span>
                  </div>
                  <span>{proposal.reason}</span>
                  {proposal.state === "proposed" ? (
                    <div className="proposal-action-row">
                      {editingProposalId === proposal.id ? (
                        <>
                          <button
                            className="mini-button"
                            disabled={disabled || !onUpdateDocumentProposal || !proposalDraft.title.trim() || !proposalDraft.summary.trim()}
                            type="button"
                            onClick={() => {
                              void onUpdateDocumentProposal?.(draft.id, proposal.id, {
                                title: proposalDraft.title.trim(),
                                summary: proposalDraft.summary.trim(),
                                suggested_target_type: proposalDraft.suggested_target_type
                              }).then(() => setEditingProposalId(undefined));
                            }}
                          >
                            <span>Save proposal</span>
                          </button>
                          <button className="mini-button" disabled={disabled} type="button" onClick={() => setEditingProposalId(undefined)}>
                            <span>Cancel</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button className="mini-button" disabled={disabled} type="button" onClick={() => startEditingProposal(proposal)}>
                            <span>Edit proposal</span>
                          </button>
                          <button
                            className="mini-button"
                            disabled={disabled || !onConfirmDocumentProposalAsLead}
                            type="button"
                            onClick={() => void onConfirmDocumentProposalAsLead?.(draft.id, proposal.id)}
                          >
                            <span>Confirm as Lead</span>
                          </button>
                          <button
                            className="mini-button"
                            disabled={disabled || !onCompileDocumentProposal || proposal.suggested_target_type === "lead" || proposal.suggested_target_type === "report_source_only"}
                            type="button"
                            onClick={() => void onCompileDocumentProposal?.(draft.id, proposal.id)}
                          >
                            <span>Compile to artifact</span>
                          </button>
                          <button
                            className="mini-button"
                            disabled={disabled || !onIgnoreDocumentProposal}
                            type="button"
                            onClick={() => void onIgnoreDocumentProposal?.(draft.id, proposal.id)}
                          >
                            <span>Ignore</span>
                          </button>
                        </>
                      )}
                    </div>
                  ) : null}
                </article>
              ))
            ) : (
              <div className="trace-empty">
                <strong>No split proposals yet</strong>
                <span>The document is stored as a parent Lead and can be split again later.</span>
              </div>
            )}
          </div>
        </section>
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

const documentProposalTargetTypes: DocumentSplitProposal["suggested_target_type"][] = [
  "lead",
  "follow_up",
  "badcase",
  "goodcase",
  "idea",
  "verification",
  "report_source_only"
];

function readDocumentImport(meta: Record<string, unknown>): DocumentImportMetadata | undefined {
  const value = meta.document_import;
  if (!isRecord(value)) return undefined;
  return value as unknown as DocumentImportMetadata;
}

function readDocumentSplitProposals(meta: Record<string, unknown>): DocumentSplitProposal[] {
  const value = meta.split_proposals;
  if (!Array.isArray(value)) return [];
  return value.filter(isDocumentSplitProposal);
}

function isDocumentSplitProposal(value: unknown): value is DocumentSplitProposal {
  return isRecord(value) && typeof value.id === "string" && typeof value.title === "string" && typeof value.summary === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function formatConfidence(value: number): string {
  if (!Number.isFinite(value)) return "unknown";
  return `${Math.round(value * 100)}%`;
}
