import type { Lead, MemoryEntry, Thread } from "../../shared/types";
import { truncateText } from "./display";

// ─── Project / tag matching ────────────────────────────────────────────────────

export function tagsMatchProject(tags: string[], projectName: string): boolean {
  const normalizedProject = projectName.trim().toLocaleLowerCase();
  return tags.some((tag) => tag.trim().toLocaleLowerCase() === normalizedProject);
}

export function metaMatchesProject(meta: Record<string, unknown>, projectName: string): boolean {
  const normalizedProject = projectName.trim().toLocaleLowerCase();
  const values = [meta.project, meta.project_name, meta.projectName, meta.topic].filter(
    (value): value is string => typeof value === "string"
  );
  return values.some((value) => value.trim().toLocaleLowerCase() === normalizedProject);
}

export function leadMatchesProject(lead: Lead, projectName: string): boolean {
  return tagsMatchProject(lead.classification_tags, projectName) || metaMatchesProject(lead.meta, projectName);
}

// ─── Entry type checks ─────────────────────────────────────────────────────────

export function isEvidenceEntry(entry: MemoryEntry): boolean {
  return entry.type === "evidence" || entry.type === "badcase" || entry.type === "goodcase";
}

export function evidenceEntryMatchesLead(entry: MemoryEntry, lead: Lead): boolean {
  return isEvidenceEntry(entry) && entry.source === lead.source && entry.raw_content === lead.raw_content;
}

// ─── Lead display ──────────────────────────────────────────────────────────────

export function leadRowPreview(lead: Lead): string {
  return truncateText((lead.raw_content || lead.summary || lead.source).replace(/\s+/g, " "), 180);
}

export function leadSenderLabel(lead: Lead): string {
  const metaSender =
    readLeadMetaString(lead.meta, "sender") ||
    readLeadMetaString(lead.meta, "source_sender") ||
    readLeadMetaString(lead.meta, "author");
  if (metaSender) return truncateText(metaSender, 28);

  const source = lead.source.trim();
  const normalized = source.toLocaleLowerCase();
  if (normalized.startsWith("clipboard:")) return "Clipboard";
  if (normalized.includes("seatalk")) return "SeaTalk";
  if (normalized.includes("telegram")) return "Telegram";
  if (normalized.includes("qq-bot") || normalized === "im:qq") return "QQ";
  if (normalized.includes("codex")) return "Codex";
  if (normalized.startsWith("chrome-extension")) return "Chrome";
  if (normalized.includes("macos")) return "Mac";
  if (normalized.includes("agent-api") || normalized.includes("agent_api")) return "Agent API";
  if (normalized.includes("mcp")) return "MCP";
  if (normalized === "manual") return "Me";
  if (normalized.startsWith("im:")) return titleCaseSource(source.slice(3));
  if (normalized.startsWith("webhook:")) return "Webhook";
  return truncateText(titleCaseSource(source), 28);
}

export function leadSourceKind(lead: Lead): string {
  const normalized = lead.source.trim().toLocaleLowerCase();
  if (normalized.startsWith("clipboard:")) return "clipboard";
  if (normalized.includes("seatalk") || normalized.includes("qq-bot") || normalized.startsWith("im:")) return "im";
  if (normalized.includes("codex")) return "codex";
  if (normalized.startsWith("chrome-extension")) return "browser";
  if (normalized.includes("macos") || normalized.includes("file")) return "file";
  if (normalized.includes("agent")) return "agent";
  if (normalized === "manual") return "manual";
  return "other";
}

export function readLeadMetaString(meta: Record<string, unknown>, key: string): string | undefined {
  const value = meta[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

// ─── Lead image asset ──────────────────────────────────────────────────────────

export function getLeadImageAsset(lead: Lead): { relativePath: string; label: string; byteSize?: number } | undefined {
  const asset = lead.meta.asset;
  if (!asset || typeof asset !== "object" || Array.isArray(asset)) return undefined;
  const record = asset as Record<string, unknown>;
  if (record.kind !== "image" || typeof record.relative_path !== "string") return undefined;

  const originalFilename = typeof record.original_filename === "string" ? record.original_filename : undefined;
  const storedFilename = typeof record.stored_filename === "string" ? record.stored_filename : undefined;
  const byteSize = typeof record.byte_size === "number" ? record.byte_size : undefined;
  return {
    relativePath: record.relative_path,
    label: originalFilename || storedFilename || "Image lead",
    byteSize
  };
}

export function getLeadImagePlaceholder(lead: Lead): string | undefined {
  if (getLeadImageAsset(lead)) return undefined;
  const attachments = lead.meta.inbound_attachments ?? lead.meta.attachments;
  if (!Array.isArray(attachments)) return undefined;
  const hasImage = attachments.some((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    const kind = (item as Record<string, unknown>).kind;
    return kind === "photo" || kind === "image";
  });
  return hasImage ? "Image metadata captured, but no local image file is available for this Lead. New Telegram photo captures will show the image." : undefined;
}

export function buildLeadImageUrl(apiBase: string, relativePath: string): string {
  const encoded = relativePath
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `${apiBase}/lead-assets/images/${encoded}`;
}

// ─── Lead artifact inference ───────────────────────────────────────────────────

export function inferLeadArtifactReason(lead: Lead, threads: Thread[], evidenceEntries: MemoryEntry[] = []): string {
  if (threads.length > 0) return `${threads.length} active thread proposal(s) exist for this lead.`;
  if (evidenceEntries.length > 0) return `${evidenceEntries.length} note artifact(s) exist for this lead.`;
  if (lead.status === "inbox") return "Pipeline has not run for this lead yet.";
  if (lead.status === "archived") return "Lead is archived, so no active artifact is expected.";
  const tags = lead.knowledge_tags.map((tag) => tag.toLocaleLowerCase());
  if (!tags.includes("idea") && !tags.includes("follow_up"))
    return "No idea or follow-up signal was detected from current tags/content.";
  return "Pipeline did not create a new artifact, likely because an existing matching thread was absent or the lead needs manual review.";
}

export function clipboardKindTags(kind: string): string[] {
  if (kind === "link") return ["clipboard", "link"];
  if (kind === "document") return ["clipboard", "document reference", "note"];
  if (kind === "image") return ["clipboard", "image", "note"];
  return ["clipboard", "note"];
}

export function readStringMeta(meta: Record<string, unknown>, key: string): string | undefined {
  const value = meta[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}

// ─── Time ──────────────────────────────────────────────────────────────────────

export function hoursSince(value: string): number {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return 0;
  return (Date.now() - time) / (1000 * 60 * 60);
}

// ─── Related evidence grouping ─────────────────────────────────────────────────

export function findRelatedEvidenceGroup(entries: MemoryEntry[]): MemoryEntry[] {
  const evidence = entries.filter((entry) => isEvidenceEntry(entry) && entry.status !== "archived");
  const groups = new Map<string, MemoryEntry[]>();

  for (const entry of evidence) {
    const keys = [
      entry.project ? `project:${entry.project}` : "",
      ...entry.topics.map((topic) => `topic:${topic.toLocaleLowerCase()}`)
    ].filter(Boolean);
    for (const key of keys) {
      const group = groups.get(key) ?? [];
      group.push(entry);
      groups.set(key, group);
    }
  }

  return [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
}

// ─── String helpers ────────────────────────────────────────────────────────────

function titleCaseSource(value: string): string {
  const first = value.split(/[/:]/).find(Boolean) || value;
  return first
    .replace(/[-_]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part.slice(0, 1).toLocaleUpperCase()}${part.slice(1)}`)
    .join(" ");
}
