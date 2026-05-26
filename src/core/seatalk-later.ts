import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
  CaptureEventInput,
  Lead,
  SeaTalkLaterIntegrationConfig,
  SeaTalkLaterIntegrationStatus,
  SeaTalkLaterSyncResult
} from "../shared/types";
import { MemoryStore, resolveDbPath } from "./db";
import { coreLogger, timedFields } from "./diagnostics";
import { CaptureIngestionService } from "./services/capture-ingestion-service";

const CONNECTOR_VERSION = "seatalk-later-v1";
const SEATALK_IDB_RELATIVE_PATH = "IndexedDB/https_web.haiserve.com_0.indexeddb.leveldb";
const SEATALK_WEB_ORIGIN = "https://web.haiserve.com/";
const DISCOVERY_TIMEOUT_MS = 45_000;
const SQLITE_HELPER_TIMEOUT_MS = 45_000;
const MAX_LEADS_PER_SYNC = 50;
const WARN_DURATION_MS = 30_000;
const CRITICAL_DURATION_MS = 90_000;
const WARN_PROFILE_BYTES = 500 * 1024 * 1024;
const ENABLE_EXPERIMENTAL_SEATALK_APP_HELPER = process.env.SPA_ENABLE_EXPERIMENTAL_SEATALK_APP_HELPER === "1";

interface SeaTalkLaterRef {
  userid?: string | number;
  laterVersion?: string | number;
  ct?: number;
  cid?: string | number;
  s?: string | number;
  mid?: string | number;
  rmi?: string | number;
  seq?: string | number;
}

interface SeaTalkLaterDiscovery {
  refs: SeaTalkLaterRef[];
  groupMap: Record<string, string>;
  userMap: Record<string, string>;
  userId?: string;
  sourcePath: string;
  sourceFingerprint: string;
  sourceBytes: number;
}

interface SeaTalkMessageRow {
  sid?: string;
  mid?: string | number;
  senderId?: string | number;
  type?: string | number;
  ts?: number;
  text?: string;
  quoteText?: string;
  rootText?: string;
  links?: string[];
}

interface SeaTalkMessageDetail {
  ref: SeaTalkLaterRef;
  row?: SeaTalkMessageRow;
  found?: boolean;
}

export interface SeaTalkLaterPayload {
  event: "seatalk.later.added";
  detectedAt: string;
  later: {
    chatType: "group" | "buddy";
    chatId: string;
    messageId: string;
    rootMessageId?: string;
    sequence?: string;
    version?: string;
    userId?: string;
  };
  chat: {
    id: string;
    type: "group" | "buddy";
    name: string;
  };
  sender: {
    id?: string;
    name: string;
  };
  message: {
    id?: string;
    type?: string;
    sentAt?: string;
    text?: string;
    quoteText?: string;
    rootText?: string;
    links: string[];
  } | null;
  source: {
    app: "SeaTalk";
    feature: "Later";
    localOnlyRead: true;
    connectorVersion: string;
  };
}

interface SeaTalkLaterIntegrationWorkerOptions {
  runSyncJob?: (options: { force?: boolean; includeExisting?: boolean }) => Promise<SeaTalkLaterSyncResult>;
  capture?: CaptureIngestionService;
}

interface CdpTarget {
  type?: string;
  webSocketDebuggerUrl?: string;
}

interface CdpResponse {
  id?: number;
  result?: unknown;
  error?: { message?: string };
  exceptionDetails?: unknown;
}

export class SeaTalkLaterIntegrationWorker {
  private running = false;
  private polling = false;
  private loopPromise: Promise<void> | undefined;
  private readonly capture: CaptureIngestionService;

  constructor(
    private readonly store: MemoryStore,
    private readonly options: SeaTalkLaterIntegrationWorkerOptions = {}
  ) {
    this.capture = options.capture ?? new CaptureIngestionService(store);
  }

  refresh(): void {
    const config = this.store.getSeaTalkLaterIntegrationInternalConfig();
    if (config.enabled) {
      this.start();
    } else {
      this.stop();
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    coreLogger.info("integration.seatalk_later", "worker.start", {});
    this.loopPromise = this.loop();
  }

  stop(): void {
    this.running = false;
    coreLogger.info("integration.seatalk_later", "worker.stop", {});
  }

  getStatus(): SeaTalkLaterIntegrationStatus {
    const config = this.store.getSeaTalkLaterIntegrationConfig();
    const sourcePath = getIndexedDbSourcePath(config);
    const helperPath = expandHomePath(config.sqlite_helper_path.trim());
    const chromePath = expandHomePath(config.chrome_path);
    const helperDetected = Boolean(ENABLE_EXPERIMENTAL_SEATALK_APP_HELPER && helperPath && fs.existsSync(helperPath));
    const seatalkAppDetected = Boolean(config.seatalk_app.trim() && fs.existsSync(getSeaTalkBinaryPath(config.seatalk_app)));
    const chromeDetected = Boolean(chromePath && fs.existsSync(chromePath));
    const lastSuccessMs = config.last_success_at ? Date.parse(config.last_success_at) : 0;
    return {
      enabled: config.enabled,
      configured: config.configured,
      running: this.running,
      polling: this.polling,
      detected: fs.existsSync(sourcePath),
      self_chat_enabled: config.self_chat_enabled,
      self_chat_configured: Boolean(config.self_chat_enabled && config.self_chat_conversation_id?.trim()),
      self_chat_conversation_id: config.self_chat_conversation_id,
      self_chat_conversation_name: config.self_chat_conversation_name,
      self_chat_user_id: config.self_chat_user_id,
      self_chat_user_email: config.self_chat_user_email,
      self_chat_last_event_at: config.self_chat_last_event_at,
      self_chat_last_error: config.self_chat_last_error,
      source_path: sourcePath,
      helper_detected: helperDetected,
      seatalk_app_detected: seatalkAppDetected,
      chrome_detected: chromeDetected,
      poll_interval_ms: config.poll_interval_ms,
      initialized_at: config.initialized_at,
      last_sync_at: config.last_sync_at,
      last_success_at: config.last_success_at,
      last_error: config.last_error,
      last_warning: config.last_warning,
      last_duration_ms: config.last_duration_ms,
      last_refs_count: config.last_refs_count,
      last_created_count: config.last_created_count,
      consecutive_failures: config.consecutive_failures,
      stale: Boolean(config.enabled && lastSuccessMs && Date.now() - lastSuccessMs > 24 * 60 * 60_000)
    };
  }

  async syncOnce(options: { force?: boolean; includeExisting?: boolean } = {}): Promise<SeaTalkLaterSyncResult> {
    if (this.polling) {
      return {
        ok: false,
        refs_seen: 0,
        leads_created: 0,
        skipped: 0,
        duration_ms: 0,
        warning: "seatalk_later_sync_already_running",
        error: "seatalk_later_sync_already_running"
      };
    }

    const config = this.store.getSeaTalkLaterIntegrationInternalConfig();
    const includeExisting = options.includeExisting ?? config.import_existing;
    const startedAt = Date.now();
    const now = new Date().toISOString();
    coreLogger.info("integration.seatalk_later", "sync.start", {
      force: options.force === true,
      include_existing: includeExisting,
      enabled: config.enabled
    });

    try {
      this.polling = true;
      const sourcePath = getIndexedDbSourcePath(config);
      if (!fs.existsSync(sourcePath)) {
        throw new Error(`seatalk_indexeddb_not_found:${sourcePath}`);
      }
      const chromePath = expandHomePath(config.chrome_path);
      if (!fs.existsSync(chromePath)) {
        throw new Error(`chrome_not_found:${chromePath}`);
      }

      const sourceSnapshot = fingerprintDirectory(sourcePath);
      if (!options.force && config.initialized_at && config.last_source_fingerprint === sourceSnapshot.fingerprint) {
        const durationMs = Date.now() - startedAt;
        this.store.updateSeaTalkLaterSyncState({
          last_sync_at: now,
          last_success_at: now,
          last_error: undefined,
          last_warning: sourceSnapshot.bytes > WARN_PROFILE_BYTES ? "seatalk_indexeddb_profile_large" : undefined,
          last_duration_ms: durationMs,
          last_refs_count: config.last_refs_count ?? 0,
          last_created_count: 0,
          consecutive_failures: 0,
          last_source_fingerprint: sourceSnapshot.fingerprint
        });
        const result = {
          ok: true,
          refs_seen: config.last_refs_count ?? 0,
          leads_created: 0,
          skipped: config.last_refs_count ?? 0,
          duration_ms: durationMs,
          warning: "unchanged_source"
        };
        coreLogger.info("integration.seatalk_later", "sync.complete", {
          refs_seen: result.refs_seen,
          leads_created: result.leads_created,
          skipped: result.skipped,
          duration_ms: result.duration_ms,
          warning: result.warning
        });
        return result;
      }

      const discovery = await withTimeout(readSeaTalkIndexedDb(config, sourceSnapshot), DISCOVERY_TIMEOUT_MS, "seatalk_later_discovery_timeout");
      const refs = discovery.refs
        .filter((ref) => Boolean(ref.mid && ref.cid))
        .sort((a, b) => Number(a.seq ?? 0) - Number(b.seq ?? 0));
      const userId = toText(configureUserId(discovery, refs));
      if (!userId) throw new Error("seatalk_later_user_id_not_found");

      if (!config.initialized_at && !includeExisting) {
        for (const ref of refs) {
          this.store.upsertSeaTalkLaterItem({
            ...refToStoredItem(ref),
            dedupe_key: buildDedupeKey(ref, userId),
            status: "seeded"
          });
        }
        const durationMs = Date.now() - startedAt;
        const warning = combineWarnings([
          discovery.sourceBytes > WARN_PROFILE_BYTES ? "seatalk_indexeddb_profile_large" : undefined,
          durationMs > WARN_DURATION_MS ? "seatalk_later_sync_slow" : undefined
        ]);
        this.store.updateSeaTalkLaterSyncState({
          initialized_at: now,
          last_sync_at: now,
          last_success_at: now,
          last_error: undefined,
          last_warning: warning,
          last_duration_ms: durationMs,
          last_refs_count: refs.length,
          last_created_count: 0,
          consecutive_failures: 0,
          last_source_fingerprint: discovery.sourceFingerprint
        });
        const result = {
          ok: true,
          refs_seen: refs.length,
          leads_created: 0,
          skipped: refs.length,
          duration_ms: durationMs,
          seeded: true,
          warning
        };
        coreLogger.info("integration.seatalk_later", "sync.complete", {
          refs_seen: result.refs_seen,
          leads_created: result.leads_created,
          skipped: result.skipped,
          duration_ms: result.duration_ms,
          seeded: result.seeded === true,
          warning: result.warning
        });
        return result;
      }

      const targetRefs = refs.filter((ref) => {
        const dedupeKey = buildDedupeKey(ref, userId);
        const existing = this.store.getSeaTalkLaterItem(dedupeKey);
        if (!existing) return true;
        if (includeExisting) return true;
        return existing.status !== "routed";
      });
      const cappedRefs = targetRefs.slice(0, MAX_LEADS_PER_SYNC);
      const overflow = Math.max(targetRefs.length - cappedRefs.length, 0);
      const details = await hydrateSeaTalkLaterDetails(config, cappedRefs, userId);
      let leadsCreated = 0;
      let leadsUpdated = 0;

      for (const detail of details) {
        const dedupeKey = buildDedupeKey(detail.ref, userId);
        const payload = toPayload(detail, discovery);
        const result = await this.routePayload(dedupeKey, payload);
        if (result.created) leadsCreated += 1;
        if (result.updated) leadsUpdated += 1;
        this.store.upsertSeaTalkLaterItem({
          ...refToStoredItem(detail.ref),
          dedupe_key: dedupeKey,
          lead_id: result.lead?.id,
          status: result.lead ? "routed" : "discovered"
        });
      }

      for (const ref of targetRefs.slice(cappedRefs.length)) {
        this.store.upsertSeaTalkLaterItem({
          ...refToStoredItem(ref),
          dedupe_key: buildDedupeKey(ref, userId),
          status: "deferred"
        });
      }

      const durationMs = Date.now() - startedAt;
      const warning = combineWarnings([
        discovery.sourceBytes > WARN_PROFILE_BYTES ? "seatalk_indexeddb_profile_large" : undefined,
        overflow > 0 ? `seatalk_later_batch_capped:${MAX_LEADS_PER_SYNC}` : undefined,
        details.some((detail) => !detail.found) ? "seatalk_later_ref_only_items" : undefined,
        durationMs > WARN_DURATION_MS ? "seatalk_later_sync_slow" : undefined,
        durationMs > CRITICAL_DURATION_MS ? "seatalk_later_sync_critical_slow" : undefined
      ]);
      this.store.updateSeaTalkLaterSyncState({
        initialized_at: config.initialized_at ?? now,
        last_sync_at: now,
        last_success_at: now,
        last_error: undefined,
        last_warning: warning,
        last_duration_ms: durationMs,
        last_refs_count: refs.length,
        last_created_count: leadsCreated,
        consecutive_failures: 0,
        last_source_fingerprint: discovery.sourceFingerprint
      });

      const result = {
        ok: true,
        refs_seen: refs.length,
        leads_created: leadsCreated,
        leads_updated: leadsUpdated,
        skipped: Math.max(refs.length - leadsCreated - leadsUpdated, 0),
        duration_ms: durationMs,
        warning
      };
      coreLogger.info("integration.seatalk_later", "sync.complete", {
        refs_seen: result.refs_seen,
        leads_created: result.leads_created,
        leads_updated: result.leads_updated,
        skipped: result.skipped,
        duration_ms: result.duration_ms,
        warning: result.warning
      });
      return result;
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      const message = normalizeError(error);
      this.store.updateSeaTalkLaterSyncState({
        last_sync_at: now,
        last_error: message,
        last_warning: durationMs > WARN_DURATION_MS ? "seatalk_later_sync_slow" : undefined,
        last_duration_ms: durationMs,
        last_created_count: 0,
        consecutive_failures: config.consecutive_failures + 1
      });
      const result = {
        ok: false,
        refs_seen: 0,
        leads_created: 0,
        skipped: 0,
        duration_ms: durationMs,
        error: message
      };
      coreLogger.error(
        "integration.seatalk_later",
        "sync.failed",
        timedFields(startedAt, {
          error_message: message,
          consecutive_failures: config.consecutive_failures + 1
        }),
        error
      );
      return result;
    } finally {
      this.polling = false;
    }
  }

  private async loop(): Promise<void> {
    while (this.running) {
      const config = this.store.getSeaTalkLaterIntegrationInternalConfig();
      if (!config.enabled) {
        this.stop();
        break;
      }

      const result = await (this.options.runSyncJob?.({ force: false, includeExisting: config.import_existing }) ?? this.syncOnce());
      const nextConfig = this.store.getSeaTalkLaterIntegrationInternalConfig();
      const failureBackoff = Math.min(
        config.poll_interval_ms * Math.pow(2, Math.min(nextConfig.consecutive_failures, 4)),
        6 * 60 * 60_000
      );
      await sleep(result.ok ? config.poll_interval_ms : failureBackoff);
    }
  }

  private async routePayload(dedupeKey: string, payload: SeaTalkLaterPayload): Promise<{ lead?: Lead; created: boolean; updated: boolean }> {
    const existing = this.store.getInboundMessageByDedupeKey(dedupeKey);
    const result = await this.capture.ingestEvent(buildSeaTalkLaterCaptureEvent(dedupeKey, payload));

    if (existing && result.lead && payload.message) {
      const nextRawContent = formatLeadBody(payload);
      const shouldHydrateLead =
        isRefOnlyLead(result.lead) ||
        result.lead.raw_content !== nextRawContent ||
        !(result.lead.meta as { message?: unknown } | null | undefined)?.message;
      if (!shouldHydrateLead) return { lead: result.lead, created: false, updated: false };
      const lead = this.store.updateLead(result.lead.id, {
        raw_content: nextRawContent,
        summary: summarizeSeaTalkLaterLead(payload),
        meta: {
          ...result.lead.meta,
          ...payload,
          inbound_raw_payload: payload
        }
      });
      return { lead, created: false, updated: true };
    }
    return { lead: result.lead, created: Boolean(result.created && result.lead), updated: false };
  }
}

export function buildSeaTalkLaterCaptureEvent(dedupeKey: string, payload: SeaTalkLaterPayload): CaptureEventInput {
  return {
    received_at: payload.message?.sentAt ?? payload.detectedAt,
    source_type: "im:seatalk",
    source_id: payload.later.messageId,
    sender: payload.sender.name,
    body: formatLeadBody(payload),
    raw_payload: {
      ...(payload as unknown as Record<string, unknown>),
      source_kind: "seatalk_later",
      warnings: payload.message ? [] : ["seatalk_later_ref_only_body"]
    },
    dedupe_key: dedupeKey,
    source_ref: {
      provider: "seatalk",
      conversation_id: payload.chat.id,
      conversation_name: payload.chat.name,
      sender_id: payload.sender.id,
      sender_name: payload.sender.name,
      message_id: payload.later.messageId,
      timestamp: payload.message?.sentAt ?? payload.detectedAt,
      raw_ids: {
        chat_type: payload.later.chatType,
        root_message_id: payload.later.rootMessageId ?? "",
        sequence: payload.later.sequence ?? "",
        later_version: payload.later.version ?? ""
      }
    },
    route: { route_mode: "capture" }
  };
}

function getIndexedDbSourcePath(config: Pick<SeaTalkLaterIntegrationConfig, "seatalk_dir">): string {
  return path.join(expandHomePath(config.seatalk_dir), SEATALK_IDB_RELATIVE_PATH);
}

function getSeaTalkBinaryPath(seatalkApp: string): string {
  return path.join(expandHomePath(seatalkApp), "Contents/MacOS/SeaTalk");
}

function configureUserId(discovery: SeaTalkLaterDiscovery, refs: SeaTalkLaterRef[]): string | number | undefined {
  return discovery.userId ?? refs.find((ref) => ref.userid)?.userid;
}

async function readSeaTalkIndexedDb(
  config: SeaTalkLaterIntegrationConfig,
  sourceSnapshot: { fingerprint: string; bytes: number }
): Promise<SeaTalkLaterDiscovery> {
  const sourcePath = getIndexedDbSourcePath(config);
  const runtimeDir = getRuntimeDir();
  const profile = path.join(runtimeDir, "chrome-profile");
  const dest = path.join(profile, "Default", SEATALK_IDB_RELATIVE_PATH);
  fs.rmSync(profile, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(sourcePath, dest, { recursive: true });

  const port = 11_000 + Math.floor(Math.random() * 2_000);
  const chrome = spawn(
    expandHomePath(config.chrome_path),
    [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      "--profile-directory=Default",
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--disable-sync",
      "--disable-javascript",
      SEATALK_WEB_ORIGIN
    ],
    { stdio: ["ignore", "ignore", "pipe"] }
  );
  let stderr = "";
  chrome.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });

  try {
    const targets = await waitJson<CdpTarget[]>(`http://127.0.0.1:${port}/json`, chrome.pid);
    const target = targets.find((item) => item.type === "page" && item.webSocketDebuggerUrl) ?? targets.find((item) => item.webSocketDebuggerUrl);
    if (!target?.webSocketDebuggerUrl) throw new Error(`chrome_devtools_target_not_found:${stderr.slice(0, 500)}`);
    const client = await makeCdpClient(target.webSocketDebuggerUrl);
    try {
      await client.send("Runtime.enable");
      await sleep(3_000);
      const evalResult = await client.send("Runtime.evaluate", {
        expression: buildIndexedDbReadExpression(),
        awaitPromise: true,
        returnByValue: true,
        timeout: 30_000
      });
      const response = evalResult as { result?: { value?: unknown }; exceptionDetails?: unknown };
      if (response.exceptionDetails) throw new Error(`indexeddb_eval_failed:${JSON.stringify(response.exceptionDetails).slice(0, 1000)}`);
      const value = normalizeDiscoveryValue(response.result?.value);
      return {
        ...value,
        sourcePath,
        sourceFingerprint: sourceSnapshot.fingerprint,
        sourceBytes: sourceSnapshot.bytes
      };
    } finally {
      client.close();
    }
  } finally {
    chrome.kill("SIGTERM");
    await sleep(300);
  }
}

function buildIndexedDbReadExpression(): string {
  return `(async () => {
    function p(req) { return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error || new Error('IndexedDB error')); }); }
    function containsId(obj, id) { return JSON.stringify(obj).includes(String(id)); }
    const laterDb = await p(indexedDB.open('com.seatalkweb.LaterMessages'));
    const tx = laterDb.transaction('laterMessages', 'readonly');
    const laterRows = await p(tx.objectStore('laterMessages').getAll());
    laterDb.close();
    const refs = laterRows.flatMap((row) => (row.lm || []).map((item) => ({ ...item, userid: row.userid, laterVersion: row.nv })));
    const userId = refs.find((item) => item.userid)?.userid || laterRows.find((row) => row.userid)?.userid;
    const groupIds = Array.from(new Set(refs.filter((item) => item.ct === 1).map((item) => item.cid)));
    const userIds = Array.from(new Set(refs.flatMap((item) => [item.userid, item.s, item.ct === 0 ? item.cid : null]).filter(Boolean)));
    const groupMap = {};
    const contactDb = await p(indexedDB.open('contacts'));
    if (contactDb.objectStoreNames.contains('group-info')) {
      const ctx = contactDb.transaction('group-info', 'readonly');
      const allGroups = await p(ctx.objectStore('group-info').getAll());
      for (const gid of groupIds) {
        const hit = allGroups.find((row) => row?.group?.id === gid || containsId(row, gid));
        if (hit?.group?.name) groupMap[String(gid)] = hit.group.name;
      }
    }
    contactDb.close();
    const userMap = {};
    const peopleDb = await p(indexedDB.open('com.seatalkweb.Contacts'));
    if (peopleDb.objectStoreNames.contains('userInfo2')) {
      const utx = peopleDb.transaction('userInfo2', 'readonly');
      const store = utx.objectStore('userInfo2');
      for (const uid of userIds) {
        let row = await p(store.get(uid));
        if (!row) row = await p(store.get(String(uid)));
        if (row?.name) userMap[String(uid)] = row.name;
      }
    }
    peopleDb.close();
    return { refs, groupMap, userMap, userId };
  })()`;
}

async function hydrateSeaTalkLaterDetails(
  config: SeaTalkLaterIntegrationConfig,
  refs: SeaTalkLaterRef[],
  userId: string
): Promise<SeaTalkMessageDetail[]> {
  if (refs.length === 0) return [];
  if (!ENABLE_EXPERIMENTAL_SEATALK_APP_HELPER) {
    if (config.allow_ref_only_leads) return refs.map((ref) => ({ ref, found: false }));
    throw new Error("seatalk_sqlite_helper_disabled_to_protect_session");
  }

  const helperPath = expandHomePath(config.sqlite_helper_path.trim());
  const seatalkBin = getSeaTalkBinaryPath(config.seatalk_app);
  const helperReady = Boolean(helperPath && fs.existsSync(helperPath) && fs.existsSync(seatalkBin));

  if (!helperReady) {
    if (config.allow_ref_only_leads) {
      return refs.map((ref) => ({ ref, found: false }));
    }
    const missing = !helperPath || !fs.existsSync(helperPath) ? `sqlite_helper_not_found:${helperPath || "empty"}` : `seatalk_binary_not_found:${seatalkBin}`;
    throw new Error(missing);
  }

  const runtimeDir = getRuntimeDir();
  fs.mkdirSync(runtimeDir, { recursive: true });
  const refsFile = path.join(runtimeDir, "pending-refs.json");
  const outFile = path.join(runtimeDir, "message-details.json");
  fs.writeFileSync(refsFile, JSON.stringify(refs, null, 2), "utf8");

  await runSeaTalkSqliteHelper(seatalkBin, helperPath, refsFile, outFile, config.seatalk_dir, userId);

  const parsed = JSON.parse(fs.readFileSync(outFile, "utf8")) as { messages?: SeaTalkMessageDetail[] };
  const details = Array.isArray(parsed.messages) ? parsed.messages : [];
  const byDedupe = new Map(details.map((detail) => [buildDedupeKey(detail.ref, userId), detail]));
  const completeDetails = refs.map((ref) => byDedupe.get(buildDedupeKey(ref, userId)) ?? { ref, found: false });
  if (!config.allow_ref_only_leads && completeDetails.some((detail) => !detail.found)) {
    throw new Error("seatalk_later_message_hydration_incomplete");
  }
  return completeDetails;
}

function runSeaTalkSqliteHelper(
  seatalkBin: string,
  helperPath: string,
  refsFile: string,
  outFile: string,
  seatalkDir: string,
  userId: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(seatalkBin, [helperPath, refsFile, outFile, expandHomePath(seatalkDir), userId], {
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: "1",
        NODE_PATH: path.join(path.dirname(helperPath), "vendor/node_modules")
      },
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill("SIGTERM");
      reject(new Error("seatalk_sqlite_helper_timeout"));
    }, SQLITE_HELPER_TIMEOUT_MS);
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (error) reject(error);
      else resolve();
    };
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => finish(error));
    child.on("exit", (code) => {
      if (code !== 0) {
        finish(new Error(`seatalk_sqlite_helper_failed:${code}:${(stderr || stdout).slice(0, 1000)}`));
        return;
      }
      finish();
    });
  });
}

function toPayload(detail: SeaTalkMessageDetail, discovery: SeaTalkLaterDiscovery): SeaTalkLaterPayload {
  const ref = detail.ref;
  const row = detail.row;
  const chatType = ref.ct === 1 ? "group" : "buddy";
  const chatId = toText(ref.cid);
  const senderId = toText(ref.s ?? row?.senderId);
  const chatName = chatType === "group" ? discovery.groupMap[chatId] : discovery.userMap[chatId];
  const senderName = discovery.userMap[senderId] || senderId;
  return {
    event: "seatalk.later.added",
    detectedAt: new Date().toISOString(),
    later: {
      chatType,
      chatId,
      messageId: toText(ref.mid),
      rootMessageId: toText(ref.rmi) || undefined,
      sequence: toText(ref.seq) || undefined,
      version: toText(ref.laterVersion) || undefined,
      userId: toText(ref.userid) || discovery.userId
    },
    chat: {
      id: toText(row?.sid) || `${chatType}-${chatId}`,
      type: chatType,
      name: chatName || `${chatType}-${chatId}`
    },
    sender: {
      id: senderId || undefined,
      name: senderName || "Unknown sender"
    },
    message: detail.found
      ? {
          id: toText(row?.mid) || toText(ref.mid),
          type: toText(row?.type) || undefined,
          sentAt: row?.ts ? new Date(row.ts * 1000).toISOString() : undefined,
          text: truncate(row?.text, 4_000),
          quoteText: truncate(row?.quoteText, 2_000),
          rootText: truncate(row?.rootText, 2_000),
          links: Array.isArray(row?.links) ? row.links : []
        }
      : null,
    source: {
      app: "SeaTalk",
      feature: "Later",
      localOnlyRead: true,
      connectorVersion: CONNECTOR_VERSION
    }
  };
}

function formatLeadBody(payload: SeaTalkLaterPayload): string {
  const heading = `[SeaTalk Later] ${payload.chat.name}${payload.sender.name ? ` / ${payload.sender.name}` : ""}`;
  if (!payload.message) {
    return [
      heading,
      "",
      "This Later item was detected locally, but message text was not hydrated yet.",
      "Configure the SeaTalk SQLite helper path to import full message content."
    ].join("\n");
  }
  const parts = [payload.message.text];
  if (payload.message.quoteText) parts.push(`Quote: ${payload.message.quoteText}`);
  if (payload.message.rootText) parts.push(`Thread: ${payload.message.rootText}`);
  if (payload.message.links.length > 0) parts.push(`Links: ${payload.message.links.join(", ")}`);
  return [heading, "", ...parts.filter(Boolean)].join("\n");
}

function summarizeSeaTalkLaterLead(payload: SeaTalkLaterPayload): string {
  const text = payload.message?.text?.replace(/\s+/g, " ").trim();
  const suffix = text ? `: ${text}` : "";
  return truncate(`[SeaTalk Later] ${payload.chat.name}${suffix}`, 180) ?? `[SeaTalk Later] ${payload.chat.name}`;
}

function isRefOnlyLead(lead: Lead): boolean {
  return lead.raw_content.includes("message text was not hydrated yet");
}

function buildDedupeKey(ref: SeaTalkLaterRef, fallbackUserId: string): string {
  const userId = toText(ref.userid) || fallbackUserId;
  const chatType = ref.ct === 1 ? "group" : "buddy";
  return [
    "seatalk-later",
    userId,
    chatType,
    toText(ref.cid),
    toText(ref.mid),
    toText(ref.laterVersion)
  ]
    .map((part) => part || "unknown")
    .join(":");
}

function refToStoredItem(ref: SeaTalkLaterRef): {
  user_id?: string;
  chat_type?: string;
  chat_id?: string;
  message_id?: string;
  later_version?: string;
  sequence?: string;
} {
  return {
    user_id: toText(ref.userid) || undefined,
    chat_type: ref.ct === 1 ? "group" : "buddy",
    chat_id: toText(ref.cid) || undefined,
    message_id: toText(ref.mid) || undefined,
    later_version: toText(ref.laterVersion) || undefined,
    sequence: toText(ref.seq) || undefined
  };
}

function normalizeDiscoveryValue(value: unknown): Omit<SeaTalkLaterDiscovery, "sourcePath" | "sourceFingerprint" | "sourceBytes"> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { refs: [], groupMap: {}, userMap: {} };
  }
  const source = value as Record<string, unknown>;
  return {
    refs: Array.isArray(source.refs) ? (source.refs as SeaTalkLaterRef[]) : [],
    groupMap: normalizeStringMap(source.groupMap),
    userMap: normalizeStringMap(source.userMap),
    userId: toText(source.userId) || undefined
  };
}

function normalizeStringMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).flatMap(([key, item]) => {
      const text = toText(item);
      return text ? [[key, text]] : [];
    })
  );
}

function fingerprintDirectory(directory: string): { fingerprint: string; bytes: number } {
  const hash = createHash("sha256");
  let bytes = 0;
  const stack = [directory];
  while (stack.length > 0) {
    const current = stack.pop() as string;
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
        continue;
      }
      if (!entry.isFile()) continue;
      const stat = fs.statSync(fullPath);
      bytes += stat.size;
      hash.update(path.relative(directory, fullPath));
      hash.update(String(stat.size));
      hash.update(String(Math.trunc(stat.mtimeMs)));
    }
  }
  return { fingerprint: hash.digest("hex"), bytes };
}

async function waitJson<T>(url: string, chromePid?: number): Promise<T> {
  const deadline = Date.now() + 10_000;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return (await response.json()) as T;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    if (chromePid && !isProcessAlive(chromePid)) break;
    await sleep(150);
  }
  throw new Error(`chrome_devtools_unavailable:${normalizeError(lastError)}`);
}

function makeCdpClient(webSocketUrl: string): Promise<{ send(method: string, params?: Record<string, unknown>): Promise<unknown>; close(): void }> {
  if (typeof WebSocket === "undefined") {
    return Promise.reject(new Error("node_websocket_unavailable"));
  }
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(webSocketUrl);
    let nextId = 0;
    const pending = new Map<number, { resolve(value: unknown): void; reject(error: Error): void }>();
    ws.addEventListener("open", () => {
      resolve({
        send(method: string, params: Record<string, unknown> = {}) {
          const id = ++nextId;
          ws.send(JSON.stringify({ id, method, params }));
          return new Promise((innerResolve, innerReject) => {
            pending.set(id, { resolve: innerResolve, reject: innerReject });
          });
        },
        close() {
          ws.close();
        }
      });
    });
    ws.addEventListener("message", (event) => {
      const data = parseCdpMessage(event.data);
      if (!data?.id) return;
      const request = pending.get(data.id);
      if (!request) return;
      pending.delete(data.id);
      if (data.error) {
        request.reject(new Error(data.error.message || "cdp_error"));
        return;
      }
      request.resolve(data.result ?? {});
    });
    ws.addEventListener("error", () => reject(new Error("chrome_devtools_websocket_error")));
  });
}

function parseCdpMessage(data: unknown): CdpResponse | undefined {
  try {
    if (typeof data === "string") return JSON.parse(data) as CdpResponse;
    if (data instanceof ArrayBuffer) return JSON.parse(Buffer.from(data).toString("utf8")) as CdpResponse;
    return JSON.parse(String(data)) as CdpResponse;
  } catch {
    return undefined;
  }
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function getRuntimeDir(): string {
  return path.join(path.dirname(resolveDbPath()), "seatalk-later-runtime");
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timeout: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timeout = setTimeout(() => reject(new Error(label)), timeoutMs);
      })
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function combineWarnings(warnings: Array<string | undefined>): string | undefined {
  const compact = warnings.filter(Boolean) as string[];
  return compact.length > 0 ? compact.join(",") : undefined;
}

function normalizeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function toText(value: unknown): string {
  return value === undefined || value === null ? "" : String(value).trim();
}

function expandHomePath(value: string): string {
  if (value === "~") return os.homedir();
  if (value.startsWith("~/")) return path.join(os.homedir(), value.slice(2));
  return value;
}

function truncate(value: unknown, max: number): string | undefined {
  const text = toText(value);
  if (!text) return undefined;
  return text.length > max ? `${text.slice(0, Math.max(max - 1, 0))}...` : text;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
