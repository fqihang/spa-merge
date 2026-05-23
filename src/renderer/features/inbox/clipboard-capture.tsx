import { Loader2, Plus, X } from "lucide-react";
import { useState } from "react";
import { judgeClipboard } from "../../api";
import type { Translator } from "../../i18n";
import type { ClipboardJudgeResponse, LeadCompileTargetType } from "../../types";

const leadTargetOptions: Array<{ value: LeadCompileTargetType; label: string }> = [
  { value: "lead", label: "Lead" },
  { value: "follow_up", label: "Follow-up" },
  { value: "badcase", label: "Badcase" },
  { value: "goodcase", label: "Goodcase" },
  { value: "idea", label: "Idea" },
  { value: "verification", label: "Verification" }
];

export function clipboardDismissedKey(signature: string): string {
  return `spa.clipboard.dismissed.${signature}`;
}

export function clipboardCaptureSource(kind: ClipboardCaptureCandidate["kind"]): string {
  return `clipboard:${kind}`;
}

export function clipboardCaptureTags(kind: ClipboardCaptureCandidate["kind"]): string[] {
  return ["clipboard", kind];
}

export function mergeClipboardTags(primary: string[] = [], fallback: string[] = []): string[] {
  return [...new Set([...primary, ...fallback].map((tag) => tag.trim()).filter(Boolean))];
}

export function clipboardCaptureContent(candidate: ClipboardCaptureCandidate): string {
  if (candidate.kind === "document") {
    return candidate.text || `Local document reference\nName: ${candidate.filename ?? "Untitled document"}\nPath: ${candidate.path ?? ""}`.trim();
  }
  return candidate.kind === "image" ? candidate.preview : candidate.text;
}

export function clipboardJudgeMeta(judge: ClipboardJudgeResponse): Record<string, unknown> {
  return {
    source: judge.source,
    confidence: judge.confidence,
    provider: judge.provider,
    model: judge.model,
    requested_target_type: judge.requested_target_type,
    reason: judge.reason
  };
}

export async function safeJudgeClipboard(
  candidate: ClipboardCaptureCandidate,
  requestedTargetType: LeadCompileTargetType = "lead"
): Promise<ClipboardJudgeResponse> {
  const fallbackTitle = candidate.kind === "image" ? "Clipboard screenshot" : summarizeClipboardTitle(clipboardCaptureContent(candidate));
  const fallback: ClipboardJudgeResponse = {
    title: fallbackTitle,
    summary: candidate.preview || fallbackTitle,
    knowledge_tags: clipboardCaptureTags(candidate.kind),
    classification_tags: [],
    confidence: "medium",
    source: "fallback",
    requested_target_type: requestedTargetType,
    reason: "Local fallback used when clipboard judge is unavailable."
  };

  try {
    return await judgeClipboard({
      kind: candidate.kind,
      text: candidate.kind === "image" ? undefined : candidate.text,
      preview: candidate.preview,
      data_url: candidate.kind === "image" ? candidate.dataUrl : undefined,
      mime_type: candidate.kind === "image" ? candidate.mimeType : undefined,
      filename: candidate.kind === "document" ? candidate.filename : undefined,
      path: candidate.kind === "document" ? candidate.path : undefined,
      requested_target_type: requestedTargetType
    });
  } catch {
    return fallback;
  }
}

function summarizeClipboardTitle(content: string): string {
  const firstLine = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);
  if (!firstLine) return "Clipboard note";
  return firstLine.length > 72 ? `${firstLine.slice(0, 69)}...` : firstLine;
}

export function ClipboardCapturePrompt({
  candidate,
  disabled,
  onAccept,
  onDismiss,
  t
}: {
  candidate: ClipboardCaptureCandidate;
  disabled: boolean;
  onAccept: (targetType: LeadCompileTargetType) => void;
  onDismiss: () => void;
  t: Translator;
}) {
  const [targetType, setTargetType] = useState<LeadCompileTargetType>("lead");
  const title =
    candidate.kind === "image"
      ? t("clipboard.imageTitle")
      : candidate.kind === "link"
        ? t("clipboard.linkTitle")
        : candidate.kind === "document"
          ? t("clipboard.documentTitle")
          : t("clipboard.textTitle");
  const description =
    candidate.kind === "image"
      ? t("clipboard.imageDescription", { width: candidate.width, height: candidate.height })
      : candidate.kind === "link"
        ? t("clipboard.linkDescription")
        : candidate.kind === "document"
          ? t("clipboard.documentDescription")
          : t("clipboard.textDescription");

  return (
    <div className="clipboard-modal-overlay" role="presentation">
      <section className="clipboard-prompt" role="dialog" aria-modal="true" aria-label={t("clipboard.dialogLabel")}>
        <div className="clipboard-prompt-body">
          <div className="clipboard-prompt-copy">
            <span className="type-pill type-note">{t("common.clipboard")}</span>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          <div className="clipboard-preview">
            {candidate.kind === "image" ? (
              <img src={candidate.dataUrl} alt={t("clipboard.previewAlt")} />
            ) : candidate.kind === "link" ? (
              <a href={candidate.text} target="_blank" rel="noreferrer">
                {candidate.preview}
              </a>
            ) : candidate.kind === "document" ? (
              <p>{candidate.preview}</p>
            ) : (
              <p>{candidate.preview}</p>
            )}
          </div>
        </div>
        <div className="clipboard-prompt-actions">
          <label className="clipboard-target-select">
            <span>Target</span>
            <select value={targetType} onChange={(event) => setTargetType(event.target.value as LeadCompileTargetType)}>
              {leadTargetOptions.map((option) => (
                <option value={option.value} key={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button className="mini-button" type="button" onClick={onDismiss}>
            <X size={15} />
            <span>{t("common.ignore")}</span>
          </button>
          <button className="primary-button" disabled={disabled} type="button" onClick={() => onAccept(targetType)}>
            {disabled ? <Loader2 size={15} className="spin" /> : <Plus size={15} />}
            <span>{t("common.saveToInbox")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
