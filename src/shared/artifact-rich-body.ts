import type { Lead, LeadCompileTargetType, Thread, ThreadType } from "./types";
import { readLeanArtifactFromThread } from "./lean-artifacts";

export type ArtifactRichType = Exclude<LeadCompileTargetType, "lead">;

export type ArtifactRichMediaRole =
  | "evidence_visible"
  | "inspiration_visible"
  | "source_collapsed"
  | "context_collapsed";

export interface ArtifactRichMedia {
  id: string;
  kind: "image" | "file" | "link";
  url?: string;
  filename?: string;
  mime_type?: string;
  byte_size?: number;
  alt?: string;
  role: ArtifactRichMediaRole;
}

export interface ArtifactRichSection {
  id: string;
  title: string;
  body: string;
  tone?: "plain" | "lesson" | "signal" | "question";
}

export interface ArtifactRichBody {
  version: 1;
  type: ArtifactRichType;
  title: string;
  sections: ArtifactRichSection[];
  media: ArtifactRichMedia[];
  topic_names: string[];
  tags: string[];
  reason?: string;
  updated_at: string;
}

export interface ArtifactReuseIntent {
  use_in_report?: boolean;
  push_as_signal?: boolean;
  topic_name?: string;
  note?: string;
  updated_at?: string;
}

export type ArtifactActionKey =
  | "artifact.clarify_next_move"
  | "artifact.extract_lesson"
  | "artifact.extract_reusable_pattern"
  | "artifact.shape_validation"
  | "artifact.use_in_report";

export interface ArtifactPrimaryAction {
  key: ArtifactActionKey;
  label: string;
  helper: string;
}

export type ArtifactProposalStatus = "draft" | "applied" | "dismissed";

export interface ArtifactProposal {
  id: string;
  action_key: ArtifactActionKey;
  status: ArtifactProposalStatus;
  comment: string;
  suggested_body?: ArtifactRichBody;
  instruction?: string;
  created_at: string;
  updated_at: string;
}

const primaryActions: Record<ArtifactRichType, ArtifactPrimaryAction> = {
  follow_up: {
    key: "artifact.clarify_next_move",
    label: "Clarify next move",
    helper: "Turn this loose note into one clear next step."
  },
  badcase: {
    key: "artifact.extract_lesson",
    label: "Extract lesson",
    helper: "Find the reusable failure lesson and likely next action."
  },
  goodcase: {
    key: "artifact.extract_reusable_pattern",
    label: "Extract pattern",
    helper: "Capture what worked so it can be reused."
  },
  idea: {
    key: "artifact.shape_validation",
    label: "Shape validation",
    helper: "Ask AI to shape this into a testable validation direction."
  },
  verification: {
    key: "artifact.use_in_report",
    label: "Use in report",
    helper: "Prepare this validation result as report-ready evidence."
  }
};

export function getArtifactPrimaryAction(type: ArtifactRichType): ArtifactPrimaryAction {
  return primaryActions[type] ?? primaryActions.follow_up;
}

export function readArtifactRichBodyFromThread(thread: Thread): ArtifactRichBody | undefined {
  const candidate = thread.meta.artifact_rich_body;
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return undefined;
  const record = candidate as Partial<ArtifactRichBody>;
  if (record.version !== 1 || !isArtifactRichType(record.type) || !Array.isArray(record.sections)) return undefined;
  return {
    version: 1,
    type: record.type,
    title: typeof record.title === "string" && record.title.trim() ? record.title.trim() : thread.title,
    sections: normalizeSections(record.sections),
    media: normalizeMedia(record.media),
    topic_names: normalizeStringList(record.topic_names),
    tags: normalizeStringList(record.tags),
    reason: typeof record.reason === "string" && record.reason.trim() ? record.reason.trim() : undefined,
    updated_at:
      typeof record.updated_at === "string" && record.updated_at.trim() ? record.updated_at.trim() : thread.updated_at
  };
}

export function buildArtifactRichBodyFromThread(thread: Thread, sourceLead?: Lead | null): ArtifactRichBody {
  const stored = readArtifactRichBodyFromThread(thread);
  if (stored) return stored;

  const lean = readLeanArtifactFromThread(thread);
  const type = normalizeArtifactType(lean?.type ?? thread.type);
  const sections = lean?.sections.length
    ? lean.sections.map((section) => ({
        id: section.key,
        title: section.label || humanizeKey(section.key),
        body: section.value
      }))
    : fallbackSections(thread);

  return {
    version: 1,
    type,
    title: lean?.title || thread.title || "Untitled artifact",
    sections,
    media: buildMediaFromLead(sourceLead, type),
    topic_names: lean?.topic_names.length ? lean.topic_names : thread.classification_tags,
    tags: thread.knowledge_tags,
    reason: lean?.reason,
    updated_at: thread.updated_at
  };
}

export function writeArtifactRichBodyInMeta(
  meta: Thread["meta"] | undefined,
  body: ArtifactRichBody
): Thread["meta"] {
  return {
    ...(meta ?? {}),
    artifact_rich_body: body
  };
}

export function readArtifactReuseIntent(meta: Thread["meta"] | undefined): ArtifactReuseIntent {
  const candidate = meta?.artifact_reuse_intent;
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return {};
  const record = candidate as ArtifactReuseIntent;
  return {
    use_in_report: record.use_in_report === true,
    push_as_signal: record.push_as_signal === true,
    topic_name: typeof record.topic_name === "string" && record.topic_name.trim() ? record.topic_name.trim() : undefined,
    note: typeof record.note === "string" && record.note.trim() ? record.note.trim() : undefined,
    updated_at:
      typeof record.updated_at === "string" && record.updated_at.trim() ? record.updated_at.trim() : undefined
  };
}

export function writeArtifactReuseIntent(
  meta: Thread["meta"] | undefined,
  patch: ArtifactReuseIntent
): Thread["meta"] {
  return {
    ...(meta ?? {}),
    artifact_reuse_intent: {
      ...readArtifactReuseIntent(meta),
      ...patch,
      updated_at: patch.updated_at ?? new Date().toISOString()
    }
  };
}

export function isArtifactRichType(value: unknown): value is ArtifactRichType {
  return (
    value === "follow_up" ||
    value === "badcase" ||
    value === "goodcase" ||
    value === "idea" ||
    value === "verification"
  );
}

function normalizeArtifactType(type: ThreadType | LeadCompileTargetType): ArtifactRichType {
  if (isArtifactRichType(type)) return type;
  return "follow_up";
}

function fallbackSections(thread: Thread): ArtifactRichSection[] {
  return [
    { id: "note", title: "Note", body: thread.description || thread.title },
    { id: "context", title: "Context", body: thread.problem },
    { id: "next_step", title: "Next step", body: thread.answer || thread.question }
  ].filter((section) => section.body.trim().length > 0);
}

function buildMediaFromLead(sourceLead: Lead | null | undefined, type: ArtifactRichType): ArtifactRichMedia[] {
  const asset = readLeadImageAsset(sourceLead);
  if (!asset) return [];
  return [
    {
      id: asset.relativePath,
      kind: "image",
      url: asset.relativePath,
      filename: asset.label,
      mime_type: asset.mimeType,
      byte_size: asset.byteSize,
      alt: asset.label,
      role: type === "badcase" || type === "goodcase" ? "evidence_visible" : "source_collapsed"
    }
  ];
}

function readLeadImageAsset(
  lead: Lead | null | undefined
): { relativePath: string; label: string; mimeType?: string; byteSize?: number } | undefined {
  const asset = lead?.meta.asset;
  if (!asset || typeof asset !== "object" || Array.isArray(asset)) return undefined;
  const record = asset as Record<string, unknown>;
  if (record.kind !== "image" || typeof record.relative_path !== "string" || !record.relative_path.trim()) {
    return undefined;
  }
  const originalFilename = typeof record.original_filename === "string" ? record.original_filename : undefined;
  const storedFilename = typeof record.stored_filename === "string" ? record.stored_filename : undefined;
  return {
    relativePath: record.relative_path,
    label: originalFilename || storedFilename || "Image lead",
    mimeType: typeof record.mime_type === "string" ? record.mime_type : undefined,
    byteSize: typeof record.byte_size === "number" ? record.byte_size : undefined
  };
}

function normalizeSections(value: unknown): ArtifactRichSection[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((item): ArtifactRichSection[] => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return [];
      const record = item as Partial<ArtifactRichSection>;
      if (typeof record.id !== "string" || typeof record.body !== "string") return [];
      const id = record.id.trim();
      const body = record.body.trim();
      if (!id || !body) return [];
      const section: ArtifactRichSection = {
        id,
        title: typeof record.title === "string" && record.title.trim() ? record.title.trim() : humanizeKey(id),
        body
      };
      if (isSectionTone(record.tone)) section.tone = record.tone;
      return [section];
    });
}

function normalizeMedia(value: unknown): ArtifactRichMedia[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((item): ArtifactRichMedia[] => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return [];
      const record = item as Partial<ArtifactRichMedia>;
      if (typeof record.id !== "string" || !isMediaRole(record.role)) return [];
      const media: ArtifactRichMedia = {
        id: record.id,
        kind: record.kind === "file" || record.kind === "link" ? record.kind : "image",
        role: record.role
      };
      if (typeof record.url === "string") media.url = record.url;
      if (typeof record.filename === "string") media.filename = record.filename;
      if (typeof record.mime_type === "string") media.mime_type = record.mime_type;
      if (typeof record.byte_size === "number") media.byte_size = record.byte_size;
      if (typeof record.alt === "string") media.alt = record.alt;
      return [media];
    });
}

function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
}

function isMediaRole(value: unknown): value is ArtifactRichMediaRole {
  return value === "evidence_visible" || value === "inspiration_visible" || value === "source_collapsed" || value === "context_collapsed";
}

function isSectionTone(value: unknown): value is ArtifactRichSection["tone"] {
  return value === "plain" || value === "lesson" || value === "signal" || value === "question";
}

function humanizeKey(key: string): string {
  return key.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
