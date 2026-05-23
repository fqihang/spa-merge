import { Loader2, Save, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { Translator } from "../../i18n";
import type { Project, ThreadInput } from "../../types";
import { threadTypeLabel } from "../../utils/display";
import type { ArtifactCreateDraft } from "./artifact-harness";
import { getArtifactModuleByType, validateArtifactInput, type ArtifactFieldDefinition } from "./artifact-modules";
import { ArtifactTracePanel, SystemDetails } from "./trace-panel";

export function ArtifactCreateSurface({
  draft,
  projects,
  disabled,
  onCancel,
  onSubmit,
  t
}: {
  draft: ArtifactCreateDraft;
  projects: Project[];
  disabled: boolean;
  onCancel: () => void;
  onSubmit: (draft: ArtifactCreateDraft) => Promise<void>;
  t: Translator;
}) {
  return (
    <section className="detail-pane detail-page thread-create-page">
      <ArtifactCreateForm draft={draft} projects={projects} disabled={disabled} onCancel={onCancel} onSubmit={onSubmit} t={t} />
    </section>
  );
}

export function ArtifactCreateModal({
  draft,
  projects,
  disabled,
  onCancel,
  onSubmit,
  t
}: {
  draft: ArtifactCreateDraft;
  projects: Project[];
  disabled: boolean;
  onCancel: () => void;
  onSubmit: (draft: ArtifactCreateDraft) => Promise<void>;
  t: Translator;
}) {
  return (
    <div className="artifact-modal-overlay" role="presentation">
      <section className="artifact-modal" role="dialog" aria-modal="true" aria-label={`Create ${threadTypeLabel(draft.input.type, t)}`}>
        <ArtifactCreateForm draft={draft} projects={projects} disabled={disabled} onCancel={onCancel} onSubmit={onSubmit} t={t} />
      </section>
    </div>
  );
}

function ArtifactCreateForm({
  draft,
  projects,
  disabled,
  onCancel,
  onSubmit,
  t
}: {
  draft: ArtifactCreateDraft;
  projects: Project[];
  disabled: boolean;
  onCancel: () => void;
  onSubmit: (draft: ArtifactCreateDraft) => Promise<void>;
  t: Translator;
}) {
  const [input, setInput] = useState<ThreadInput>(draft.input);
  const module = getArtifactModuleByType(input.type);
  const selectedTopic = input.classification_tags?.find((tag) => projects.some((project) => project.name === tag)) ?? "";
  const validationMessage = validateArtifactInput(input, { selectedTopic });

  useEffect(() => {
    setInput(draft.input);
  }, [draft]);

  function patch(patchInput: Partial<ThreadInput>) {
    setInput((current) => ({ ...current, ...patchInput }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (validationMessage) return;
    await onSubmit({
      ...draft,
      input: {
        ...input,
        title: input.title?.trim() || `Untitled ${threadTypeLabel(input.type, t)}`,
        knowledge_tags: input.knowledge_tags?.length ? input.knowledge_tags : [input.type]
      }
    });
  }

  return (
    <form className="detail-form artifact-create-form" onSubmit={submit}>
      <div className="detail-head">
        <div>
          <span className={`type-pill type-${input.type}`}>{threadTypeLabel(input.type, t)}</span>
          <h2>{draft.mode === "modal" ? "Correct into new artifact" : `${t("common.new")} ${threadTypeLabel(input.type, t)}`}</h2>
          {draft.correctionInstruction ? <p className="form-helper">{draft.correctionInstruction}</p> : null}
        </div>
        <div className="detail-head-actions">
          <button className="mini-button" disabled={disabled} type="button" onClick={onCancel}>
            <X size={15} />
            <span>{t("common.ignore")}</span>
          </button>
          <button className="primary-button" disabled={disabled || Boolean(validationMessage)} type="submit">
            {disabled ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            <span>{t("common.save")}</span>
          </button>
        </div>
      </div>

      <label className="full-field">
        <span>{t("common.title")}</span>
        <input value={input.title ?? ""} onChange={(event) => patch({ title: event.target.value })} />
      </label>
      <label className="full-field">
        <span>Topic</span>
        <select value={selectedTopic} onChange={(event) => patch({ classification_tags: event.target.value ? [event.target.value] : [] })}>
          <option value="">Unassigned</option>
          {projects.map((project) => (
            <option value={project.name} key={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </label>
      {validationMessage ? <div className="info-banner">{validationMessage}</div> : null}
      {module.createFields.map((field) => (
        <ArtifactField field={field} input={input} onPatch={patch} key={field.key} />
      ))}

      {draft.sourceLead || draft.sourceThread ? (
        <SystemDetails title="Correction Source">
          <ArtifactTracePanel
            title="Correction Source"
            rows={[
              { label: "From type", value: draft.sourceThread?.type },
              { label: "Source lead", value: draft.sourceLead?.id ?? draft.sourceThread?.lead_id },
              { label: "Instruction", value: draft.correctionInstruction }
            ]}
            sourceExcerpt={draft.sourceLead?.raw_content ?? draft.sourceThread?.description}
          />
        </SystemDetails>
      ) : null}
    </form>
  );
}

function ArtifactField({
  field,
  input,
  onPatch
}: {
  field: ArtifactFieldDefinition;
  input: ThreadInput;
  onPatch: (patchInput: Partial<ThreadInput>) => void;
}) {
  const value = input[field.key] ?? "";
  return (
    <label className={field.grow ? "full-field grow" : "full-field"}>
      <span>{field.label}</span>
      {field.control === "textarea" ? (
        <textarea value={value} onChange={(event) => onPatch({ [field.key]: event.target.value })} />
      ) : (
        <input value={value} onChange={(event) => onPatch({ [field.key]: event.target.value })} />
      )}
    </label>
  );
}
