import { Archive, Loader2, Save, Sparkles, Wand2 } from "lucide-react";
import { useEffect, useState } from "react";
import { buildLeanArtifactFromThread, buildThreadInputFromLeanArtifact } from "../../../shared/lean-artifacts";
import { threadStatuses } from "../../../shared/types";
import type { Lead, Project, Thread, ThreadType } from "../../types";
import { threadTypeLabel } from "../../utils/display";
import { getLeadImageAsset, readStringMeta } from "../../utils/lead-utils";
import { getArtifactModuleByType, type ArtifactFieldDefinition } from "./artifact-modules";
import { LeadImagePreview } from "./lead-image-preview";
import { ArtifactTracePanel, SystemDetails } from "./trace-panel";

export function ThreadPanel({
  thread,
  sourceLead,
  projects,
  apiBase,
  disabled,
  onSave,
  onArchive,
  onCompile,
  onRecordCompileFeedback,
  onOpenCorrectionCreate
}: {
  thread: Thread;
  sourceLead?: Lead;
  projects: Project[];
  apiBase: string;
  disabled: boolean;
  onSave: (thread: Thread) => Promise<void>;
  onArchive: (thread: Thread) => Promise<void>;
  onCompile: (thread: Thread) => Promise<Thread>;
  onRecordCompileFeedback: (input: {
    object_type: "thread";
    object_id: string;
    event_type: "mark_wrong" | "recompile_as";
    from_type?: ThreadType;
    to_type?: ThreadType;
    instruction?: string;
  }) => Promise<void>;
  onOpenCorrectionCreate: (thread: Thread, targetType: ThreadType, instruction: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState(thread);
  const [compiling, setCompiling] = useState(false);
  const [correctionTargetType, setCorrectionTargetType] = useState<ThreadType>(thread.type === "idea" ? "badcase" : "idea");
  const [correctionInstruction, setCorrectionInstruction] = useState("");

  useEffect(() => {
    setDraft(thread);
    setCorrectionTargetType(getArtifactModuleByType(thread.type).defaultCorrectionTarget);
  }, [thread]);

  const module = getArtifactModuleByType(draft.type);
  const leanCard = buildLeanArtifactFromThread(draft);
  const displayType = draft.type === "gap" ? "follow_up" : draft.type;
  const currentTopic = draft.classification_tags.find((tag) => projects.some((project) => project.name === tag)) ?? "";
  const sourceIsImage = Boolean(sourceLead && getLeadImageAsset(sourceLead));
  const sourceText = sourceLead?.raw_content || draft.description;
  const compileSections = module.compileSections(draft.meta);
  const validationMessage = module.validate(draft, { selectedTopic: currentTopic });

  async function runCompile() {
    setCompiling(true);
    try {
      const updated = await onCompile(draft);
      setDraft(updated);
    } finally {
      setCompiling(false);
    }
  }

  async function openCorrectionCreate() {
    const instruction = correctionInstruction.trim() || `Please correct this ${draft.type} into ${correctionTargetType}.`;
    await onRecordCompileFeedback({
      object_type: "thread",
      object_id: draft.id,
      event_type: "recompile_as",
      from_type: draft.type,
      to_type: correctionTargetType,
      instruction
    });
    await onOpenCorrectionCreate(draft, correctionTargetType, instruction);
  }

  return (
    <form
      className="detail-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (validationMessage) return;
        void onSave(draft);
      }}
    >
      <div className="detail-head">
        <div>
          <span className={`type-pill type-${displayType}`}>{threadTypeLabel(draft.type)}</span>
          <textarea
            className="thread-title-control"
            aria-label="Title"
            value={draft.title}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
          />
          <div className="thread-topic-line">
            <span>Topic</span>
            <select
              value={currentTopic}
              onChange={(event) => setDraft({ ...draft, classification_tags: event.target.value ? [event.target.value] : [] })}
            >
              <option value="">Unassigned</option>
              {projects.map((project) => (
                <option value={project.name} key={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="detail-head-actions">
          <select
            className={`thread-status-control status-${draft.status}`}
            aria-label="Status"
            value={draft.status}
            onChange={(event) => setDraft({ ...draft, status: event.target.value as Thread["status"] })}
          >
            {threadStatuses.map((status) => (
              <option value={status} key={status}>
                {status}
              </option>
            ))}
          </select>
          <button className="primary-button" disabled={disabled || Boolean(validationMessage)} type="submit">
            {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            <span>Save</span>
          </button>
          <button className="mini-button" disabled={disabled} type="button" onClick={() => void onArchive(draft)}>
            <Archive size={16} />
            <span>Archive</span>
          </button>
        </div>
      </div>
      {validationMessage ? <div className="info-banner">{validationMessage}</div> : null}

      <section className="idea-source-card">
        <div className="section-head-row">
          <div>
            <span className="type-pill type-note">Source</span>
            <h3>Description</h3>
          </div>
        </div>
        {sourceIsImage && sourceLead ? (
          <LeadImagePreview apiBase={apiBase} lead={sourceLead} mode="detail" />
        ) : (
          <div className="source-text-block">{sourceText}</div>
        )}
      </section>

      <section className="assistant-note-card">
        <div className="section-head-row">
          <div>
            <span className={`type-pill type-${displayType}`}>Assistant note</span>
            <h3>{leanCard.title}</h3>
          </div>
        </div>
        <div className="assistant-note-sections">
          {leanCard.sections.map((section) => (
            <label className="assistant-note-section" key={section.key}>
              <span>{section.label}</span>
              <textarea
                value={section.value}
                onChange={(event) => {
                  const nextCard = {
                    ...leanCard,
                    sections: leanCard.sections.map((candidate) =>
                      candidate.key === section.key ? { ...candidate, value: event.target.value } : candidate
                    )
                  };
                  const nextInput = buildThreadInputFromLeanArtifact(nextCard, draft.lead_id);
                  setDraft({
                    ...draft,
                    description: nextInput.description ?? draft.description,
                    problem: nextInput.problem ?? draft.problem,
                    question: nextInput.question ?? draft.question,
                    answer: nextInput.answer ?? draft.answer,
                    meta: {
                      ...draft.meta,
                      lean_artifact: nextCard
                    }
                  });
                }}
              />
            </label>
          ))}
        </div>
      </section>

      {module.supportsCompile ? (
        <section className="idea-compile-card">
          <div className="section-head-row">
            <div>
              <span className={`type-pill type-${displayType}`}>SPA Compile</span>
              <h3>{threadTypeLabel(draft.type)} compile</h3>
            </div>
            <button className="mini-button" disabled={disabled || compiling} type="button" onClick={() => void runCompile()}>
              {compiling ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
              <span>{compileSections.length ? "Recompile" : "Run compile"}</span>
            </button>
          </div>
          {compileSections.length ? (
            <div className="idea-compile-grid">
              {compileSections.map((section) => (
                <CompileSection title={section.title} content={section.content} key={section.title} />
              ))}
            </div>
          ) : (
            <div className="compact-empty">{module.emptyCompileMessage}</div>
          )}
        </section>
      ) : null}

      <SystemDetails title="Artifact Trace">
        <ArtifactTracePanel
          title="Artifact Trace"
          rows={[
            { label: "Source", value: sourceLead?.source ?? readStringMeta(draft.meta, "generated_from") ?? "manual" },
            { label: "Source lead", value: draft.lead_id ?? "manual thread" },
            { label: "Source fields", value: draft.lead_id ? "lead.raw_content, lead.summary, lead.tags" : "manual title, description, problem/question" },
            { label: "Proposal reason", value: readStringMeta(draft.meta, "proposal_reason") ?? (draft.lead_id ? "existing_thread" : "manual") }
          ]}
          chips={[
            { label: "knowledge", values: draft.knowledge_tags },
            { label: "classification", values: draft.classification_tags },
            { label: "source lead tags", values: sourceLead ? [...sourceLead.knowledge_tags, ...sourceLead.classification_tags] : [] }
          ]}
          sourceExcerpt={sourceLead?.raw_content}
        />
      </SystemDetails>

      <section className="artifact-correction-card">
        <div className="section-head-row">
          <div>
            <span className="type-pill type-verification">Human correction</span>
            <h3>Correct type with AI assist</h3>
          </div>
        </div>
        <div className="artifact-correction-controls">
          <select value={correctionTargetType} onChange={(event) => setCorrectionTargetType(event.target.value as ThreadType)}>
            {module.correctionTargets.map((type) => (
              <option value={type} key={type}>
                {threadTypeLabel(type)}
              </option>
            ))}
          </select>
          <input value={correctionInstruction} onChange={(event) => setCorrectionInstruction(event.target.value)} placeholder="Tell SPA how this should be corrected" />
          <button className="mini-button" disabled={disabled || correctionTargetType === draft.type} type="button" onClick={() => void openCorrectionCreate()}>
            <Wand2 size={15} />
            <span>Create draft</span>
          </button>
          <button
            className="mini-button"
            disabled={disabled}
            type="button"
            onClick={() =>
              void onRecordCompileFeedback({
                object_type: "thread",
                object_id: draft.id,
                event_type: "mark_wrong",
                from_type: draft.type,
                instruction: correctionInstruction.trim() || "User marked the compile result as wrong."
              })
            }
          >
            <span>Mark wrong</span>
          </button>
          {module.canSuggestInsight ? (
            <button
              className="mini-button"
              disabled={disabled || !currentTopic}
              type="button"
              onClick={() =>
                void onOpenCorrectionCreate(
                  draft,
                  "verification",
                  `Please turn this ${draft.type} into an Insight for Topic "${currentTopic}". Extract the compact finding and reason.`
                )
              }
            >
              <Sparkles size={15} />
              <span>Suggest insight</span>
            </button>
          ) : null}
        </div>
        {module.canSuggestInsight && !currentTopic ? <p className="form-helper">Assign a Topic before asking SPA to extract a scoped insight.</p> : null}
      </section>
    </form>
  );
}

function CompileSection({ title, content }: { title: string; content: string }) {
  if (!content.trim()) return null;
  return (
    <div className="compile-section">
      <span>{title}</span>
      <p>{content}</p>
    </div>
  );
}

function ArtifactField({
  field,
  draft,
  onChange
}: {
  field: ArtifactFieldDefinition;
  draft: Thread;
  onChange: (value: string) => void;
}) {
  const value = draft[field.key] ?? "";
  return (
    <label className={field.grow ? "full-field grow" : "full-field"}>
      <span>{field.label}</span>
      {field.control === "textarea" ? (
        <textarea value={value} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </label>
  );
}
