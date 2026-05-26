import { FileUp, Loader2, Plus } from "lucide-react";
import { useState, type FormEvent, type RefObject } from "react";
import { extractMergePortalRouteKeyFromPaste } from "../../../shared/merge-portal";
import type { Translator } from "../../i18n";

export interface LeadCaptureFormState {
  content: string;
  knowledgeTags: string;
  classificationTags: string;
  source: string;
}

export function LeadCreatePage({
  refElement,
  disabled,
  onMergePortalRoutePaste,
  onDocxImport,
  onSubmit,
  t
}: {
  refElement: RefObject<HTMLTextAreaElement | null>;
  disabled: boolean;
  onMergePortalRoutePaste?: (routeKey: string) => void;
  onDocxImport?: (file: File | undefined) => Promise<void>;
  onSubmit: (input: LeadCaptureFormState) => Promise<void>;
  t: Translator;
}) {
  return (
    <section className="lead-create-page">
      <LeadCaptureForm
        refElement={refElement}
        disabled={disabled}
        onMergePortalRoutePaste={onMergePortalRoutePaste}
        onDocxImport={onDocxImport}
        onSubmit={onSubmit}
        t={t}
      />
    </section>
  );
}

function LeadCaptureForm({
  refElement,
  disabled,
  onMergePortalRoutePaste,
  onDocxImport,
  onSubmit,
  t
}: {
  refElement: RefObject<HTMLTextAreaElement | null>;
  disabled: boolean;
  onMergePortalRoutePaste?: (routeKey: string) => void;
  onDocxImport?: (file: File | undefined) => Promise<void>;
  onSubmit: (input: LeadCaptureFormState) => Promise<void>;
  t: Translator;
}) {
  const [form, setForm] = useState<LeadCaptureFormState>({
    content: "",
    knowledgeTags: "",
    classificationTags: "",
    source: "manual"
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.content.trim()) return;
    await onSubmit(form);
    setForm((current) => ({ ...current, content: "", knowledgeTags: "", classificationTags: "" }));
    refElement.current?.focus();
  }

  return (
    <form className="capture-form" onSubmit={submit}>
      <div className="capture-head">
        <div>
          <span className="type-pill type-note">{t("common.newLead")}</span>
          <strong>{t("common.lead")}</strong>
        </div>
        <p>{"Lead -> Pipeline/Agent -> Artifact"}</p>
      </div>
      <textarea
        ref={refElement}
        value={form.content}
        onChange={(event) => setForm({ ...form, content: event.target.value })}
        onPaste={(event) => {
          const routeKey = extractMergePortalRouteKeyFromPaste(event.clipboardData.getData("text/plain"));
          if (!routeKey || !onMergePortalRoutePaste) return;
          event.preventDefault();
          onMergePortalRoutePaste(routeKey);
        }}
        placeholder={t("common.capturePlaceholder")}
      />
      <div className="capture-controls">
        <input value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })} placeholder={t("common.source")} />
        <input
          value={form.classificationTags}
          onChange={(event) => setForm({ ...form, classificationTags: event.target.value })}
          placeholder={t("common.projectTopicSuggestions")}
        />
        <input value={form.knowledgeTags} onChange={(event) => setForm({ ...form, knowledgeTags: event.target.value })} placeholder={t("common.artifactTags")} />
        <label className="mini-button import-docx-button">
          <FileUp size={16} />
          <span>Import DOCX</span>
          <input
            aria-label="Import DOCX"
            className="file-input-hidden"
            disabled={disabled || !onDocxImport}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              void onDocxImport?.(file);
              event.currentTarget.value = "";
            }}
          />
        </label>
        <button className="primary-button" disabled={disabled || !form.content.trim()} type="submit">
          {disabled ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
          <span>{t("common.saveToInbox")}</span>
        </button>
      </div>
    </form>
  );
}
