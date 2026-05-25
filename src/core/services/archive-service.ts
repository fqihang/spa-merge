import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
  ArchiveObjectType,
  ArchiveRequest,
  ArchiveResult,
  Lead,
  MemoryEntry,
  Thread,
  WeeklyReport,
  Whiteboard
} from "../../shared/types";
import type { MemoryStore } from "../db";
import { coreLogger, timedFields } from "../diagnostics";

const MAX_INLINE_JSON_CHARS = 12_000;
const MAX_ARCHIVE_ASSET_BYTES = 50 * 1024 * 1024;

interface ArchiveAttachment {
  label: string;
  source_path?: string;
  url?: string;
}

interface ArchiveSidecar {
  filename: string;
  content: string;
}

interface ArchiveDocument {
  object_type: ArchiveObjectType;
  object_id: string;
  title: string;
  summary: string;
  status?: string;
  tags: string[];
  metadata: Record<string, string | number | boolean | undefined>;
  sections: Array<{ title: string; content: string }>;
  attachments: ArchiveAttachment[];
  sidecars: ArchiveSidecar[];
}

interface StoredAsset {
  label: string;
  relative_path: string;
  original?: string;
}

export class ArchiveService {
  constructor(private readonly store: MemoryStore) {}

  async archiveObject(input: ArchiveRequest): Promise<ArchiveResult> {
    const startedAt = Date.now();
    const archivedAt = new Date();
    const vaultPath = resolveVaultPath(input.vault_path ?? this.store.getProductSettings().archive_vault_path);
    if (!vaultPath) {
      throw new Error("Archive vault path is not configured.");
    }

    const document = this.buildDocument(input.object_type, input.object_id);
    const archiveDir = buildArchiveDirectory(vaultPath, archivedAt);
    const assetDir = path.join(archiveDir, "assets", `${document.object_type}_${shortId(document.object_id)}`);
    await fs.promises.mkdir(archiveDir, { recursive: true });
    await fs.promises.mkdir(assetDir, { recursive: true });

    const assetPaths: string[] = [];
    const skippedAssets: string[] = [];
    const storedAssets: StoredAsset[] = [];

    for (const attachment of uniqueAttachments(document.attachments)) {
      if (!attachment.source_path) {
        if (attachment.url) storedAssets.push({ label: attachment.label, relative_path: attachment.url, original: attachment.url });
        continue;
      }
      const copied = await copyAttachment(attachment, assetDir, archiveDir);
      if (copied.skipped) {
        skippedAssets.push(copied.skipped);
      } else if (copied.asset) {
        assetPaths.push(copied.asset.absolute_path);
        storedAssets.push(copied.asset);
      }
    }

    for (const sidecar of document.sidecars) {
      const destination = await uniqueFilePath(path.join(assetDir, sanitizeFileName(sidecar.filename)));
      await fs.promises.writeFile(destination, sidecar.content, "utf8");
      assetPaths.push(destination);
      storedAssets.push({
        label: sidecar.filename,
        relative_path: toPosixPath(path.relative(archiveDir, destination))
      });
    }

    const markdown = renderMarkdown(document, {
      archivedAt,
      reason: input.reason,
      assets: storedAssets,
      skippedAssets
    });
    const markdownPath = await uniqueFilePath(
      path.join(archiveDir, `${formatLocalStamp(archivedAt)}-${document.object_type}-${slugify(document.title)}.md`)
    );
    await fs.promises.writeFile(markdownPath, markdown, "utf8");

    this.markArchived(document.object_type, document.object_id, {
      archivedAt: archivedAt.toISOString(),
      archivePath: markdownPath,
      reason: input.reason
    });

    const record = this.store.createArchiveRecord({
      created_at: archivedAt.toISOString(),
      object_type: document.object_type,
      object_id: document.object_id,
      title: document.title,
      summary: document.summary,
      archive_path: markdownPath,
      relative_path: toPosixPath(path.relative(vaultPath, markdownPath)),
      assets_dir: assetPaths.length > 0 ? assetDir : undefined,
      asset_count: assetPaths.length,
      reason: input.reason
    });

    coreLogger.info(
      "archive",
      "object.archived",
      timedFields(startedAt, {
        object_type: document.object_type,
        object_id: document.object_id,
        archive_path: markdownPath,
        asset_count: assetPaths.length,
        skipped_asset_count: skippedAssets.length
      })
    );

    return {
      record,
      markdown,
      asset_paths: assetPaths,
      skipped_assets: skippedAssets
    };
  }

  private buildDocument(objectType: ArchiveObjectType, objectId: string): ArchiveDocument {
    if (objectType === "lead") return leadDocument(required(this.store.getLead(objectId), "lead", objectId));
    if (objectType === "thread") return threadDocument(required(this.store.getThread(objectId), "thread", objectId));
    if (objectType === "entry") return entryDocument(required(this.store.getEntry(objectId), "entry", objectId));
    if (objectType === "whiteboard") return whiteboardDocument(required(this.store.getWhiteboard(objectId), "whiteboard", objectId), this.store);
    if (objectType === "weekly_report") return weeklyReportDocument(required(this.store.getWeeklyReport(objectId), "weekly report", objectId));
    throw new Error(`unsupported archive object type: ${objectType}`);
  }

  private markArchived(
    objectType: ArchiveObjectType,
    objectId: string,
    archiveMeta: { archivedAt: string; archivePath: string; reason?: string }
  ): void {
    const meta = {
      archived_at: archiveMeta.archivedAt,
      archive_path: archiveMeta.archivePath,
      archive_reason: archiveMeta.reason
    };
    if (objectType === "lead") {
      const lead = required(this.store.getLead(objectId), "lead", objectId);
      this.store.updateLead(objectId, { status: "archived", meta: { ...lead.meta, archive: meta } });
      return;
    }
    if (objectType === "thread") {
      const thread = required(this.store.getThread(objectId), "thread", objectId);
      this.store.updateThread(objectId, { status: "archived", meta: { ...thread.meta, archive: meta } });
      return;
    }
    if (objectType === "entry") {
      this.store.updateEntry(objectId, { status: "archived" });
      return;
    }
    if (objectType === "whiteboard") {
      this.store.updateWhiteboard(objectId, { status: "archived" });
    }
  }
}

function leadDocument(lead: Lead): ArchiveDocument {
  const tags = buildTags("lead", lead.status, lead.source, [...lead.knowledge_tags, ...lead.classification_tags]);
  const metaJson = JSON.stringify(lead.meta, null, 2);
  return {
    object_type: "lead",
    object_id: lead.id,
    title: lead.summary || firstLine(lead.raw_content) || "Untitled Lead",
    summary: lead.summary || firstLine(lead.raw_content),
    status: lead.status,
    tags,
    metadata: {
      source: lead.source,
      created_at: lead.created_at,
      updated_at: lead.updated_at
    },
    sections: [
      { title: "Summary", content: lead.summary },
      { title: "Source Content", content: lead.raw_content },
      { title: "Knowledge Tags", content: lead.knowledge_tags.join(", ") },
      { title: "Classification Tags", content: lead.classification_tags.join(", ") },
      ...(metaJson.length <= MAX_INLINE_JSON_CHARS ? [{ title: "Structured Metadata", content: fenced(metaJson, "json") }] : [])
    ],
    attachments: extractAttachments(lead.meta),
    sidecars: metaJson.length > MAX_INLINE_JSON_CHARS ? [{ filename: "lead-meta.json", content: metaJson }] : []
  };
}

function threadDocument(thread: Thread): ArchiveDocument {
  const tags = buildTags("thread", thread.status, thread.type, [thread.type, ...thread.knowledge_tags, ...thread.classification_tags]);
  const metaJson = JSON.stringify(thread.meta, null, 2);
  return {
    object_type: "thread",
    object_id: thread.id,
    title: thread.title || firstLine(thread.description) || "Untitled Artifact",
    summary: thread.description || thread.problem || thread.question,
    status: thread.status,
    tags,
    metadata: {
      type: thread.type,
      lead_id: thread.lead_id,
      created_at: thread.created_at,
      updated_at: thread.updated_at
    },
    sections: [
      { title: "Description", content: thread.description },
      { title: "Problem", content: thread.problem },
      { title: "Question", content: thread.question },
      { title: "Answer", content: thread.answer },
      { title: "Knowledge Tags", content: thread.knowledge_tags.join(", ") },
      { title: "Classification Tags", content: thread.classification_tags.join(", ") },
      ...(metaJson.length <= MAX_INLINE_JSON_CHARS ? [{ title: "Structured Metadata", content: fenced(metaJson, "json") }] : [])
    ],
    attachments: extractAttachments(thread.meta),
    sidecars: metaJson.length > MAX_INLINE_JSON_CHARS ? [{ filename: "thread-meta.json", content: metaJson }] : []
  };
}

function entryDocument(entry: MemoryEntry): ArchiveDocument {
  return {
    object_type: "entry",
    object_id: entry.id,
    title: entry.summary || firstLine(entry.raw_content) || "Untitled Entry",
    summary: entry.summary || firstLine(entry.raw_content),
    status: entry.status,
    tags: buildTags("entry", entry.status, entry.type, [entry.type, entry.project, ...entry.topics]),
    metadata: {
      type: entry.type,
      source: entry.source,
      project: entry.project,
      occurred_at: entry.occurred_at,
      created_at: entry.created_at,
      updated_at: entry.updated_at,
      confidence: entry.confidence
    },
    sections: [
      { title: "Summary", content: entry.summary },
      { title: "Content", content: entry.raw_content },
      { title: "Topics", content: entry.topics.join(", ") }
    ],
    attachments: [],
    sidecars: []
  };
}

function whiteboardDocument(board: Whiteboard, store: MemoryStore): ArchiveDocument {
  const exported = store.exportWhiteboard(board.id);
  const cardSummary = board.canvas.cards
    .map((card) => `- ${card.title || "Untitled card"}${card.content ? `: ${singleLine(card.content)}` : ""}`)
    .join("\n");
  return {
    object_type: "whiteboard",
    object_id: board.id,
    title: board.title || "Untitled Whiteboard",
    summary: board.description || `${board.canvas.cards.length} cards, ${board.canvas.connections.length} connections`,
    status: board.status,
    tags: buildTags("whiteboard", board.status, board.project, [board.folder_path, board.project]),
    metadata: {
      folder_path: board.folder_path,
      project: board.project,
      created_at: board.created_at,
      updated_at: board.updated_at,
      card_count: board.canvas.cards.length,
      connection_count: board.canvas.connections.length
    },
    sections: [
      { title: "Description", content: board.description },
      { title: "Cards", content: cardSummary },
      { title: "Canvas Export", content: `See the attached ${exported.filename} sidecar for the full canvas JSON.` }
    ],
    attachments: [],
    sidecars: [{ filename: exported.filename, content: exported.content }]
  };
}

function weeklyReportDocument(report: WeeklyReport): ArchiveDocument {
  return {
    object_type: "weekly_report",
    object_id: report.id,
    title: report.title || "Untitled Report",
    summary: `${report.week_start} to ${report.week_end}`,
    status: report.status,
    tags: buildTags("weekly_report", report.status, "report", [...report.project_names, ...report.topic_names]),
    metadata: {
      week_start: report.week_start,
      week_end: report.week_end,
      knowledge_from: report.knowledge_from,
      knowledge_to: report.knowledge_to,
      created_at: report.created_at,
      updated_at: report.updated_at,
      template_id: report.template_id
    },
    sections: [
      { title: "Report", content: report.content_markdown || report.draft_markdown },
      { title: "AI Review", content: report.ai_review_markdown },
      { title: "Human Notes", content: report.human_notes },
      { title: "Projects", content: report.project_names.join(", ") },
      { title: "Topics", content: report.topic_names.join(", ") }
    ],
    attachments: [],
    sidecars: []
  };
}

function renderMarkdown(
  document: ArchiveDocument,
  context: { archivedAt: Date; reason?: string; assets: StoredAsset[]; skippedAssets: string[] }
): string {
  const metadata = Object.entries(document.metadata)
    .filter(([, value]) => value !== undefined && value !== "")
    .map(([key, value]) => `${key}: ${frontmatterScalar(String(value))}`)
    .join("\n");
  const assetsFrontmatter = context.assets.length
    ? `attachments:\n${context.assets.map((asset) => `  - ${frontmatterScalar(asset.relative_path)}`).join("\n")}\n`
    : "";
  const frontmatter = [
    "---",
    `spa_type: ${frontmatterScalar(document.object_type)}`,
    `spa_id: ${frontmatterScalar(document.object_id)}`,
    `archived_at: ${frontmatterScalar(context.archivedAt.toISOString())}`,
    document.status ? `status: ${frontmatterScalar(document.status)}` : "",
    context.reason ? `archive_reason: ${frontmatterScalar(context.reason)}` : "",
    "tags:",
    ...document.tags.map((tag) => `  - ${frontmatterScalar(tag)}`),
    metadata,
    assetsFrontmatter.trimEnd(),
    "---"
  ]
    .filter(Boolean)
    .join("\n");

  const sections = document.sections
    .filter((section) => section.content.trim())
    .map((section) => `## ${section.title}\n\n${section.content.trim()}`)
    .join("\n\n");

  const assetSection = context.assets.length
    ? `## Attachments\n\n${context.assets.map((asset) => assetMarkdown(asset)).join("\n")}`
    : "";
  const skippedSection = context.skippedAssets.length ? `## Skipped Assets\n\n${context.skippedAssets.map((item) => `- ${item}`).join("\n")}` : "";

  return [frontmatter, `# ${document.title}`, sections, assetSection, skippedSection].filter(Boolean).join("\n\n") + "\n";
}

function assetMarkdown(asset: StoredAsset): string {
  if (/^https?:\/\//i.test(asset.relative_path)) return `- [${asset.label}](${asset.relative_path})`;
  if (/\.(png|jpe?g|gif|webp|svg)$/i.test(asset.relative_path)) return `![${asset.label}](${asset.relative_path})`;
  return `- [${asset.label}](${asset.relative_path})`;
}

function buildArchiveDirectory(vaultPath: string, date: Date): string {
  const weekStart = startOfLocalWeek(date);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  return path.join(
    vaultPath,
    String(date.getFullYear()),
    new Intl.DateTimeFormat("en-US", { month: "long" }).format(date),
    `${formatLocalDate(weekStart)}_to_${formatLocalDate(weekEnd)}`
  );
}

function startOfLocalWeek(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const mondayOffset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - mondayOffset);
  return start;
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatLocalStamp(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${formatLocalDate(date)}-${hours}${minutes}`;
}

function resolveVaultPath(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  if (trimmed === "~") return os.homedir();
  if (trimmed.startsWith("~/")) return path.join(os.homedir(), trimmed.slice(2));
  return path.resolve(trimmed);
}

function buildTags(kind: string, status: string, source: string, values: Array<string | undefined>): string[] {
  const tags = new Set<string>([`spa/${kind}`, `status/${sanitizeTag(status)}`]);
  const sourceTag = sanitizeTag(source);
  if (sourceTag) tags.add(`source/${sourceTag}`);
  for (const value of values) {
    const tag = sanitizeTag(value ?? "");
    if (tag) tags.add(tag);
  }
  return [...tags];
}

function sanitizeTag(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase()
    .replace(/^#/, "")
    .replace(/[^\p{L}\p{N}/_-]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function extractAttachments(meta: Record<string, unknown>): ArchiveAttachment[] {
  const attachments: ArchiveAttachment[] = [];
  const addRecord = (value: unknown, fallbackLabel: string) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return;
    const record = value as Record<string, unknown>;
    const sourcePath = readString(record.path) ?? readString(record.local_path) ?? readString(record.file_path);
    const url = readString(record.original_url) ?? readString(record.url);
    const label = readString(record.original_filename) ?? readString(record.filename) ?? readString(record.stored_filename) ?? fallbackLabel;
    if (sourcePath || url) attachments.push({ label, source_path: sourcePath, url });
  };

  addRecord(meta.asset, "asset");
  for (const key of ["attachments", "inbound_attachments"]) {
    const values = meta[key];
    if (Array.isArray(values)) values.forEach((value, index) => addRecord(value, `${key}-${index + 1}`));
  }
  return attachments;
}

async function copyAttachment(
  attachment: ArchiveAttachment,
  assetDir: string,
  markdownDir: string
): Promise<{ asset?: StoredAsset & { absolute_path: string }; skipped?: string }> {
  const sourcePath = attachment.source_path;
  if (!sourcePath) return {};
  try {
    const stats = await fs.promises.stat(sourcePath);
    if (!stats.isFile()) return { skipped: `${attachment.label}: not a file (${sourcePath})` };
    if (stats.size > MAX_ARCHIVE_ASSET_BYTES) {
      return { skipped: `${attachment.label}: skipped ${stats.size} byte asset over ${MAX_ARCHIVE_ASSET_BYTES} byte limit (${sourcePath})` };
    }
    const destination = await uniqueFilePath(path.join(assetDir, sanitizeFileName(path.basename(sourcePath) || attachment.label)));
    await fs.promises.copyFile(sourcePath, destination);
    return {
      asset: {
        label: attachment.label,
        relative_path: toPosixPath(path.relative(markdownDir, destination)),
        original: sourcePath,
        absolute_path: destination
      }
    };
  } catch (error) {
    return { skipped: `${attachment.label}: ${error instanceof Error ? error.message : "copy failed"} (${sourcePath})` };
  }
}

function uniqueAttachments(attachments: ArchiveAttachment[]): ArchiveAttachment[] {
  const seen = new Set<string>();
  return attachments.filter((attachment) => {
    const key = attachment.source_path || attachment.url || attachment.label;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function uniqueFilePath(candidate: string): Promise<string> {
  const parsed = path.parse(candidate);
  let current = candidate;
  let suffix = 2;
  while (await fileExists(current)) {
    current = path.join(parsed.dir, `${parsed.name}-${suffix}${parsed.ext}`);
    suffix += 1;
  }
  return current;
}

async function fileExists(candidate: string): Promise<boolean> {
  try {
    await fs.promises.access(candidate);
    return true;
  } catch {
    return false;
  }
}

function frontmatterScalar(value: string): string {
  return JSON.stringify(value);
}

function fenced(value: string, language: string): string {
  return `\`\`\`${language}\n${value}\n\`\`\``;
}

function firstLine(value: string): string {
  return singleLine(value).slice(0, 120);
}

function singleLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function slugify(value: string): string {
  return sanitizeFileName(
    value
      .trim()
      .toLocaleLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "archive"
  );
}

function sanitizeFileName(value: string): string {
  return value.replace(/[/:\\?%*"<>|]+/g, "-").replace(/\s+/g, "-").replace(/^-+|-+$/g, "") || "archive";
}

function shortId(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12) || "object";
}

function toPosixPath(value: string): string {
  return value.split(path.sep).join("/");
}

function required<T>(value: T | undefined, label: string, id: string): T {
  if (!value) throw new Error(`${label} not found: ${id}`);
  return value;
}
