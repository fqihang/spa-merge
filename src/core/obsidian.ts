import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { ObsidianIntegrationStatus, ObsidianSyncResult } from "../shared/types";
import { MemoryStore } from "./db";
import { coreLogger, timedFields } from "./diagnostics";
import { CaptureIngestionService } from "./services/capture-ingestion-service";

const CONNECTOR_VERSION = "obsidian-v1";
const MAX_FILES_PER_SYNC = 100;
const MAX_MARKDOWN_CHARS = 20_000;

interface MarkdownFileCandidate {
  absolutePath: string;
  relativePath: string;
  mtimeMs: number;
}

export class ObsidianIntegrationWorker {
  private running = false;
  private polling = false;
  private timer: NodeJS.Timeout | undefined;
  private readonly capture: CaptureIngestionService;

  constructor(
    private readonly store: MemoryStore,
    options: { capture?: CaptureIngestionService } = {}
  ) {
    this.capture = options.capture ?? new CaptureIngestionService(store);
  }

  refresh(): void {
    const config = this.store.getObsidianIntegrationInternalConfig();
    if (config.enabled && config.vault_path.trim()) {
      this.start();
    } else {
      this.stop();
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    coreLogger.info("integration.obsidian", "worker.start", {});
    this.schedule(0);
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    coreLogger.info("integration.obsidian", "worker.stop", {});
  }

  getStatus(): ObsidianIntegrationStatus {
    const config = this.store.getObsidianIntegrationConfig();
    const lastSuccessMs = config.last_success_at ? Date.parse(config.last_success_at) : 0;
    return {
      enabled: config.enabled,
      configured: config.configured,
      running: this.running,
      polling: this.polling,
      detected: isReadableDirectory(config.vault_path),
      vault_path: config.vault_path || undefined,
      poll_interval_ms: config.poll_interval_ms,
      initialized_at: config.initialized_at,
      last_sync_at: config.last_sync_at,
      last_success_at: config.last_success_at,
      last_error: config.last_error,
      last_warning: config.last_warning,
      last_duration_ms: config.last_duration_ms,
      last_files_seen: config.last_files_seen,
      last_created_count: config.last_created_count,
      last_skipped_count: config.last_skipped_count,
      consecutive_failures: config.consecutive_failures,
      stale: Boolean(config.enabled && lastSuccessMs && Date.now() - lastSuccessMs > 24 * 60 * 60_000)
    };
  }

  async syncOnce(options: { force?: boolean; includeExisting?: boolean } = {}): Promise<ObsidianSyncResult> {
    if (this.polling) {
      return {
        ok: false,
        files_seen: 0,
        leads_created: 0,
        skipped: 0,
        duration_ms: 0,
        warning: "obsidian_sync_already_running",
        error: "obsidian_sync_already_running"
      };
    }

    const config = this.store.getObsidianIntegrationInternalConfig();
    const vaultPath = expandHomePath(config.vault_path);
    const includeExisting = options.includeExisting ?? config.import_existing;
    const startedAt = Date.now();
    const now = new Date().toISOString();
    coreLogger.info("integration.obsidian", "sync.start", {
      force: options.force === true,
      include_existing: includeExisting,
      enabled: config.enabled
    });

    try {
      this.polling = true;
      if (!isReadableDirectory(vaultPath)) {
        throw new Error(`obsidian_vault_not_found:${vaultPath}`);
      }

      const allFiles = walkMarkdownFiles(vaultPath);
      const maxCursor = maxMtimeCursor(allFiles);
      if (!config.initialized_at && !includeExisting) {
        const durationMs = Date.now() - startedAt;
        this.store.updateObsidianSyncState({
          initialized_at: now,
          last_sync_at: now,
          last_success_at: now,
          last_error: undefined,
          last_warning: allFiles.length > MAX_FILES_PER_SYNC ? "seeded_existing_files" : undefined,
          last_duration_ms: durationMs,
          last_files_seen: allFiles.length,
          last_created_count: 0,
          last_skipped_count: allFiles.length,
          consecutive_failures: 0,
          last_scan_cursor: maxCursor
        });
        return {
          ok: true,
          files_seen: allFiles.length,
          leads_created: 0,
          skipped: allFiles.length,
          duration_ms: durationMs,
          seeded: true,
          warning: "seeded_existing_files"
        };
      }

      const previousCursor = Number(config.last_scan_cursor ?? 0);
      const candidates = allFiles
        .filter((file) => file.mtimeMs > previousCursor)
        .sort((a, b) => a.mtimeMs - b.mtimeMs)
        .slice(0, MAX_FILES_PER_SYNC);
      let leadsCreated = 0;
      let skipped = allFiles.length - candidates.length;

      for (const file of candidates) {
        const result = await this.captureMarkdownFile(vaultPath, file);
        if (result) {
          leadsCreated += 1;
        } else {
          skipped += 1;
        }
      }

      const nextCursor = maxMtimeCursor(candidates.length > 0 ? candidates : allFiles) || config.last_scan_cursor;
      const durationMs = Date.now() - startedAt;
      const warning = allFiles.length > MAX_FILES_PER_SYNC && candidates.length === MAX_FILES_PER_SYNC ? "obsidian_sync_limited" : undefined;
      this.store.updateObsidianSyncState({
        initialized_at: config.initialized_at ?? now,
        last_sync_at: now,
        last_success_at: now,
        last_error: undefined,
        last_warning: warning,
        last_duration_ms: durationMs,
        last_files_seen: allFiles.length,
        last_created_count: leadsCreated,
        last_skipped_count: skipped,
        consecutive_failures: 0,
        last_scan_cursor: nextCursor
      });
      const syncResult = {
        ok: true,
        files_seen: allFiles.length,
        leads_created: leadsCreated,
        skipped,
        duration_ms: durationMs,
        warning
      };
      coreLogger.info("integration.obsidian", "sync.complete", syncResult);
      return syncResult;
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      const message = error instanceof Error ? error.message : String(error);
      this.store.updateObsidianSyncState({
        last_sync_at: now,
        last_error: message,
        last_warning: undefined,
        last_duration_ms: durationMs,
        consecutive_failures: config.consecutive_failures + 1
      });
      coreLogger.error("integration.obsidian", "sync.failed", timedFields(startedAt, {}), error);
      return {
        ok: false,
        files_seen: 0,
        leads_created: 0,
        skipped: 0,
        duration_ms: durationMs,
        error: message
      };
    } finally {
      this.polling = false;
    }
  }

  private async captureMarkdownFile(vaultPath: string, file: MarkdownFileCandidate): Promise<boolean> {
    const markdown = fs.readFileSync(file.absolutePath, "utf8");
    const contentHash = hashText(markdown);
    const dedupeKey = ["obsidian", "note", hashText(vaultPath).slice(0, 12), hashText(file.relativePath).slice(0, 12), contentHash].join(":");
    const title = inferMarkdownTitle(markdown, file.relativePath);
    const receivedAt = new Date(file.mtimeMs).toISOString();
    const truncated = markdown.length > MAX_MARKDOWN_CHARS;
    const body = [
      `Obsidian note: ${title}`,
      `Path: ${file.relativePath}`,
      `Modified: ${receivedAt}`,
      "",
      "---",
      "",
      truncated ? `${markdown.slice(0, MAX_MARKDOWN_CHARS)}\n\n[Truncated by SPA Obsidian V0 import]` : markdown
    ].join("\n");

    const result = await this.capture.ingestEvent({
      source_type: "obsidian",
      source_id: file.relativePath,
      sender: path.basename(vaultPath),
      received_at: receivedAt,
      body,
      attachments: [
        {
          kind: "markdown",
          filename: path.basename(file.absolutePath),
          mime_type: "text/markdown",
          local_path: file.absolutePath,
          meta: {
            relative_path: file.relativePath,
            vault_path: vaultPath,
            content_sha256: contentHash
          }
        }
      ],
      dedupe_key: dedupeKey,
      source_ref: {
        provider: "obsidian",
        workspace_id: path.basename(vaultPath),
        local_path: file.absolutePath,
        timestamp: receivedAt,
        raw_ids: {
          relative_path: file.relativePath,
          content_sha256: contentHash
        }
      },
      raw_payload: {
        connector_version: CONNECTOR_VERSION,
        title,
        vault_path: vaultPath,
        relative_path: file.relativePath,
        absolute_path: file.absolutePath,
        modified_at: receivedAt,
        content_sha256: contentHash,
        truncated
      },
      route: {
        route_mode: "capture"
      }
    });

    return Boolean(result.created && result.lead);
  }

  private schedule(delayMs: number): void {
    if (!this.running) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.syncOnce().finally(() => {
        const config = this.store.getObsidianIntegrationInternalConfig();
        this.schedule(config.poll_interval_ms);
      });
    }, delayMs);
  }
}

function walkMarkdownFiles(vaultPath: string): MarkdownFileCandidate[] {
  const files: MarkdownFileCandidate[] = [];
  const stack = [vaultPath];
  while (stack.length > 0) {
    const current = stack.pop() as string;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      const absolutePath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(absolutePath);
        continue;
      }
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".md")) continue;
      const stat = fs.statSync(absolutePath);
      files.push({
        absolutePath,
        relativePath: path.relative(vaultPath, absolutePath),
        mtimeMs: Math.floor(stat.mtimeMs)
      });
    }
  }
  return files;
}

function maxMtimeCursor(files: MarkdownFileCandidate[]): string | undefined {
  if (files.length === 0) return undefined;
  return String(Math.max(...files.map((file) => file.mtimeMs)));
}

function inferMarkdownTitle(markdown: string, relativePath: string): string {
  const heading = markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.startsWith("# "));
  if (heading) return heading.replace(/^#+\s*/, "").trim().slice(0, 120);
  return path.basename(relativePath, path.extname(relativePath)).slice(0, 120);
}

function hashText(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function expandHomePath(value: string): string {
  if (value === "~") return process.env.HOME ?? value;
  if (value.startsWith("~/")) return path.join(process.env.HOME ?? "", value.slice(2));
  return value;
}

function isReadableDirectory(value: string): boolean {
  if (!value.trim()) return false;
  try {
    return fs.statSync(expandHomePath(value)).isDirectory();
  } catch {
    return false;
  }
}
