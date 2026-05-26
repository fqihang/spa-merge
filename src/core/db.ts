import Database from "better-sqlite3";
import JSZip from "jszip";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
  ActionRun,
  ActionRunFilters,
  ActionRunInput,
  ActionRunPatch,
  BrainConfigResponse,
  BrainLlmProviderConfig,
  BrainLlmProviderPatch,
  BrainPromptConfig,
  BrainPromptKey,
  BrainPromptPatch,
  BrainPromptsResponse,
  BrainProvider,
  BrainVisionProvider,
  BrainVisionProviderConfig,
  BrainVisionProviderPatch,
  ArchiveObjectType,
  ArchiveRecord,
  ArchiveRecordFilters,
  CaptureInput,
  EntryFilters,
  EntryStatus,
  EntryType,
  InboundAttachment,
  InboundMessage,
  InboundMessageFilters,
  InboundMessageInput,
  InboundMessageStatus,
  InboundRouteInput,
  InboundRouteMode,
  InboundRouteOutcome,
  InboundRouteResult,
  Lead,
  LeadFilters,
  LeadInput,
  LeadStatus,
  MemoryEntry,
  Metric,
  MetricAccessKey,
  MetricAccessKeyFilters,
  MetricAccessKeyInput,
  MetricAccessPrincipal,
  MetricFilters,
  MetricInput,
  MetricOrganization,
  MetricPatch,
  MetricSet,
  MetricSetFilters,
  MetricSetInput,
  MetricSetItemInput,
  MetricSetPatch,
  MetricSetTree,
  MetricUpdate,
  MetricUpdateSource,
  MetricValueUpdateInput,
  ObsidianIntegrationConfig,
  ObsidianIntegrationPatch,
  ObsidianIntegrationPublicConfig,
  Project,
  ProjectAccessGrant,
  ProjectAccessToken,
  ProjectAccessTokenCreated,
  ProjectAccessTokenInput,
  ProjectAccessTokenScope,
  ProductSettings,
  ProductSettingsPatch,
  PetNotification,
  PetNotificationInput,
  ProjectInput,
  ProjectKind,
  ProjectTopicKey,
  ProjectTopicKeyInput,
  ProjectTopicKeyKind,
  ProjectTopicKeyMatchType,
  ProjectTopicKeyPatch,
  QQBotIntegrationMode,
  QQBotIntegrationConfig,
  QQBotIntegrationPatch,
  QQBotIntegrationPublicConfig,
  QQBotPairedConversation,
  QQBotPairingCode,
  SeaTalkLaterIntegrationConfig,
  SeaTalkLaterIntegrationPatch,
  SeaTalkLaterIntegrationPublicConfig,
  SeaTalkSubscription,
  SeaTalkSubscriptionCaptureMode,
  SeaTalkSubscriptionInput,
  SeaTalkSubscriptionKind,
  SeaTalkSubscriptionPatch,
  TaskJob,
  TaskJobFilters,
  TaskJobInput,
  TaskJobPatch,
  TaskJobStatus,
  TaskTriggerSource,
  TelegramBotIdentity,
  TelegramIntegrationConfig,
  TelegramIntegrationPatch,
  TelegramIntegrationPublicConfig,
  TelegramPairedChat,
  TelegramPairingCode,
  Thread,
  ThreadFilters,
  ThreadInput,
  ThreadStatus,
  ThreadType,
  Whiteboard,
  WhiteboardCard,
  WhiteboardCanvas,
  WhiteboardConnection,
  WhiteboardExport,
  WhiteboardFilters,
  WhiteboardGroup,
  WhiteboardInput,
  WhiteboardPatch,
  WeeklyDraft,
  WeeklyDraftInput,
  WeeklyImportFormat,
  WeeklyReport,
  WeeklyReportExport,
  WeeklyReportFilters,
  WeeklyReportImportInput,
  WeeklyReportPatch,
  WeeklyTemplate,
  WeeklyTemplateImportInput,
  WeeklyTemplateInput,
  WeeklyTemplateSpaFormat
} from "../shared/types";
import {
  builtInBrainProductSkills,
  builtInBrainSouls,
  createDefaultSpaAgent,
  type BrainAgentRecord,
  type BrainAgentRunRecord,
  type BrainPromptCompileLayer,
  type BrainPromptCompilePlan,
  type BrainPromptCompileWarning,
  type BrainSkillManifest,
  type BrainSoulRecord
} from "../shared/brain-agent-runtime";
import { defaultPetSettings, petPersonas } from "../shared/pet";
import {
  brainPromptKeys,
  brainProviderTypes,
  brainVisionProviderTypes,
  inboundMessageStatuses,
  inboundRouteModes,
  leadCompileTargetTypes,
  projectAccessTokenScopes,
  projectTopicKeyKinds,
  projectTopicKeyMatchTypes,
  seaTalkSubscriptionCaptureModes,
  seaTalkSubscriptionKinds,
  taskJobStatuses,
  taskTriggerSources
} from "../shared/types";
import { defaultMergePortalOrigin, normalizeMergePortalOrigin } from "../shared/merge-portal";
import { defaultBrainPrompts, defaultBrainProviderConfigs, defaultBrainVisionProviderConfigs, maskApiKey } from "./brain";
import { classifyEntry, normalizeTopic } from "./classifier";
import { addDays, fromDateInputValue, startOfLocalDay, startOfLocalWeek, toDateInputValue, toIsoBoundary } from "./date";
import { buildWeeklyDraft } from "./reports";
import { createDefaultWeeklyTemplateFormat, normalizeWeeklyTemplateFormat, parseWeeklyTemplateImport } from "./weekly";
import * as helpers from "./db/helpers";
import * as leads from "./db/leads";
import * as metrics from "./db/metrics";
import type { LeadPatch } from "./db/leads";

const LEGACY_INBOX_PROJECT_NAME = "Inbox";
const DEFAULT_SEATALK_DIR = path.join(os.homedir(), "Library/Application Support/SeaTalk");
const DEFAULT_SEATALK_APP = "/Applications/SeaTalk.app";
const DEFAULT_SEATALK_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DEFAULT_SEATALK_SQLITE_HELPER = path.join(
  process.env.SPA_REPO_ROOT || process.cwd(),
  "scripts/seatalk/query-seatalk-sqlite.js"
);
const DEFAULT_OBSIDIAN_POLL_INTERVAL_MS = 5 * 60_000;

type EntryRow = Omit<MemoryEntry, "topics">;
type ThreadRow = Omit<Thread, "lead_id" | "meta" | "knowledge_tags" | "classification_tags"> & {
  lead_id: string | null;
  meta_json: string;
};
type BrainProviderRow = Omit<BrainLlmProviderConfig, "enabled"> & {
  enabled: 0 | 1;
  created_at: string;
  updated_at: string;
};
type BrainVisionProviderRow = Omit<BrainVisionProviderConfig, "enabled"> & {
  enabled: 0 | 1;
  created_at: string;
  updated_at: string;
};
type BrainPromptRow = BrainPromptConfig & {
  created_at: string;
};
interface BrainSoulRow {
  id: string;
  name: string;
  description: string;
  prompt: string;
  source: BrainSoulRecord["source"];
  version: string;
  created_at: string;
  updated_at: string;
}
interface BrainSkillRow {
  id: string;
  name: string;
  kind: BrainSkillManifest["kind"];
  description: string;
  required_capabilities_json: string;
  prompt_function_keys_json: string;
  tools_json: string;
  permissions_json: string;
  approval: BrainSkillManifest["approval"];
  triggers_json: string;
  source: BrainSkillManifest["source"];
  version: string;
}
interface BrainAgentRow {
  id: string;
  name: string;
  description: string;
  icon: string;
  visibility: BrainAgentRecord["visibility"];
  runtime_id: string;
  model_id: string | null;
  soul_id: string;
  instructions: string;
  skill_ids_json: string;
  context_scope_json: string;
  run_policy_json: string;
  enabled: 0 | 1;
  built_in: 0 | 1;
  created_at: string;
  updated_at: string;
}
interface BrainPromptCompilePlanRow {
  id: string;
  agent_id: string;
  runtime_id: string;
  model_id: string | null;
  layers_json: string;
  warnings_json: string;
  fingerprint: string;
  created_at: string;
}
interface BrainAgentRunRow {
  id: string;
  agent_id: string;
  runtime_id: string;
  model_id: string | null;
  skill_ids_json: string;
  prompt_compile_plan_id: string;
  prompt_fingerprint: string;
  task_job_id: string | null;
  status: BrainAgentRunRecord["status"];
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}
interface ActionRunRow {
  id: string;
  created_at: string;
  updated_at: string;
  action_key: string;
  target_ref: string;
  agent_id: ActionRun["agent_id"];
  runtime_id: string;
  skill_ids_json: string;
  status: ActionRun["status"];
  execution_mode: ActionRun["execution_mode"];
  trigger_source: ActionRun["trigger_source"];
  task_job_id: string | null;
  started_at: string | null;
  completed_at: string | null;
  result_ref: string | null;
  input_summary: string;
  compact_trace_json: string;
  advanced_diagnostics_json: string;
  error: string | null;
}
type WeeklyTemplateRow = Omit<WeeklyTemplate, "source_filename" | "spa_format"> & {
  source_filename: string | null;
  spa_format_json: string;
};
type WeeklyReportRow = Omit<
  WeeklyReport,
  "template_id" | "project_names" | "topic_names" | "source_entry_ids" | "content_markdown"
> & {
  template_id: string | null;
  project_names: string;
  topic_names: string;
  source_entry_ids: string;
  content_markdown: string;
};
type ProjectAccessTokenRow = Omit<
  ProjectAccessToken,
  "project_name" | "scopes" | "expires_at" | "last_used_at" | "revoked_at"
> & {
  project_name: string;
  token_hash: string;
  scopes_json: string;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
};
type WhiteboardRow = Omit<Whiteboard, "canvas"> & {
  canvas_json: string;
};
type TelegramConfigRow = {
  id: string;
  created_at: string;
  updated_at: string;
  enabled: 0 | 1;
  bot_token: string;
  bot_id: number | null;
  bot_username: string | null;
  bot_first_name: string | null;
  poll_interval_ms: number;
  long_poll_timeout_sec: number;
  auto_ack: 0 | 1;
  last_update_id: number | null;
  last_sync_at: string | null;
  last_received_at: string | null;
  last_error: string | null;
  webhook_url: string | null;
};
type TelegramPairedChatRow = Omit<TelegramPairedChat, "enabled" | "user_id" | "username" | "display_name" | "last_seen_at"> & {
  user_id: string | null;
  username: string | null;
  display_name: string | null;
  last_seen_at: string | null;
  enabled: 0 | 1;
};
type QQBotConfigRow = {
  id: string;
  created_at: string;
  updated_at: string;
  enabled: 0 | 1;
  mode: QQBotIntegrationMode | null;
  app_id: string;
  app_secret: string;
  event_secret: string;
  relay_base_url: string | null;
  relay_route_key: string | null;
  relay_pull_secret: string | null;
  relay_poll_interval_ms: number | null;
  sandbox: 0 | 1;
  auto_ack: 0 | 1;
  require_pairing: 0 | 1;
  last_token_expires_at: string | null;
  last_event_at: string | null;
  last_relay_sync_at: string | null;
  last_relay_error: string | null;
  last_error: string | null;
};
type QQBotPairedConversationRow = Omit<
  QQBotPairedConversation,
  "enabled" | "guild_id" | "channel_id" | "group_id" | "user_id" | "display_name" | "last_seen_at"
> & {
  guild_id: string | null;
  channel_id: string | null;
  group_id: string | null;
  user_id: string | null;
  display_name: string | null;
  last_seen_at: string | null;
  enabled: 0 | 1;
};
type ConnectorRuntimeLockRow = {
  key: string;
  owner_id: string;
  acquired_at: string;
  expires_at: string;
  metadata_json: string;
};
type SeaTalkLaterConfigRow = {
  id: string;
  created_at: string;
  updated_at: string;
  enabled: 0 | 1;
  seatalk_dir: string;
  seatalk_app: string;
  chrome_path: string;
  sqlite_helper_path: string;
  poll_interval_ms: number;
  import_existing: 0 | 1;
  allow_ref_only_leads: 0 | 1;
  self_chat_enabled: 0 | 1;
  self_chat_conversation_id: string | null;
  self_chat_conversation_name: string | null;
  self_chat_user_id: string | null;
  self_chat_user_email: string | null;
  self_chat_last_event_at: string | null;
  self_chat_last_error: string | null;
  initialized_at: string | null;
  last_sync_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  last_warning: string | null;
  last_duration_ms: number | null;
  last_refs_count: number | null;
  last_created_count: number | null;
  consecutive_failures: number;
  last_source_fingerprint: string | null;
};
type ObsidianConfigRow = {
  id: string;
  created_at: string;
  updated_at: string;
  enabled: 0 | 1;
  vault_path: string;
  poll_interval_ms: number;
  import_existing: 0 | 1;
  initialized_at: string | null;
  last_sync_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  last_warning: string | null;
  last_duration_ms: number | null;
  last_files_seen: number | null;
  last_created_count: number | null;
  last_skipped_count: number | null;
  consecutive_failures: number;
  last_scan_cursor: string | null;
};
type SeaTalkLaterItemRow = {
  dedupe_key: string;
  created_at: string;
  updated_at: string;
  user_id: string | null;
  chat_type: string | null;
  chat_id: string | null;
  message_id: string | null;
  later_version: string | null;
  sequence: string | null;
  lead_id: string | null;
  status: string;
  first_seen_at: string;
  last_seen_at: string;
};
type SeaTalkSubscriptionRow = Omit<
  SeaTalkSubscription,
  "enabled" | "workspace_id" | "conversation_id" | "conversation_name" | "bot_id" | "bot_name" | "secret" | "keywords" | "project" | "topics" | "last_event_at" | "last_error"
> & {
  enabled: 0 | 1;
  workspace_id: string | null;
  conversation_id: string | null;
  conversation_name: string | null;
  bot_id: string | null;
  bot_name: string | null;
  secret: string | null;
  keywords_json: string;
  project: string | null;
  topics_json: string;
  last_event_at: string | null;
  last_error: string | null;
};
type TaskJobRow = Omit<TaskJob, "payload" | "progress" | "result" | "error" | "run_after" | "started_at" | "completed_at"> & {
  payload_json: string;
  progress_json: string;
  result_json: string | null;
  error: string | null;
  run_after: string | null;
  started_at: string | null;
  completed_at: string | null;
};
type ArchiveRecordRow = Omit<ArchiveRecord, "assets_dir" | "reason"> & {
  assets_dir: string | null;
  reason: string | null;
};
type PetNotificationRow = Omit<PetNotification, "metadata"> & {
  metadata_json: string;
};

interface SeaTalkLaterStoredItem {
  dedupe_key: string;
  lead_id?: string;
  status: string;
  first_seen_at: string;
  last_seen_at: string;
}

interface EntryPatch {
  raw_content?: string;
  summary?: string;
  project?: string | null;
  occurred_at?: string;
  type?: EntryType;
  status?: EntryStatus;
  source?: string;
  topics?: string[];
}


interface ThreadPatch {
  title?: string;
  description?: string;
  problem?: string;
  question?: string;
  answer?: string;
  status?: ThreadStatus;
  knowledge_tags?: string[];
  classification_tags?: string[];
  meta?: Record<string, unknown>;
}


export class MemoryStore {
  private readonly db: Database.Database;

  constructor(dbPath = resolveDbPath()) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.migrate();
  }

  close(): void {
    this.db.close();
  }

  capture(input: CaptureInput): Lead {
    if (!input.content?.trim()) {
      throw new Error("content is required");
    }

    const now = new Date().toISOString();
    const occurredAt = normalizeOccurredAt(input.occurred_at, now);
    const classification = classifyEntry(input);
    const existingTopics = this.filterExistingTopics(classification.topics);
    return this.createLead({
      content: input.content,
      source: input.source ?? "manual",
      summary: classification.summary,
      status: "inbox",
      knowledge_tags: buildKnowledgeTags(classification.type, existingTopics),
      classification_tags: buildClassificationTags(classification.project, existingTopics),
      project: classification.project,
      topics: existingTopics,
      meta: {
        capture_type: classification.type,
        occurred_at: occurredAt,
        entry_status: classification.status,
        confidence: classification.confidence,
        capture_default: "lead"
      }
    });
  }

  createEntry(input: CaptureInput): MemoryEntry {
    if (!input.content?.trim()) {
      throw new Error("content is required");
    }

    const now = new Date().toISOString();
    const occurredAt = normalizeOccurredAt(input.occurred_at, now);
    const id = randomUUID();
    const classification = classifyEntry(input);
    const entry: MemoryEntry = {
      id,
      created_at: now,
      updated_at: now,
      occurred_at: occurredAt,
      source: input.source?.trim() || "manual",
      raw_content: input.content.trim(),
      summary: classification.summary,
      project: this.resolveExistingProjectName(classification.project),
      type: classification.type,
      status: classification.status,
      confidence: classification.confidence,
      topics: this.filterExistingTopics(classification.topics)
    };

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO entries (
            id, created_at, updated_at, occurred_at, source, raw_content, summary, project, type, status, confidence
          ) VALUES (
            @id, @created_at, @updated_at, @occurred_at, @source, @raw_content, @summary, @project, @type, @status, @confidence
          )`
        )
        .run(entry);
      this.replaceTopics(entry.id, entry.topics);
      this.saveFts(entry);
    });

    transaction();
    return entry;
  }

  createLead(input: LeadInput): Lead {
    return leads.createLead(this.db, input);
  }

  createInboundMessage(input: InboundMessageInput): InboundMessage {
    return leads.createInboundMessage(this.db, input);
  }

  listInboundMessages(filters: InboundMessageFilters = {}): InboundMessage[] {
    return leads.listInboundMessages(this.db, filters);
  }

  getInboundMessage(id: string): InboundMessage | undefined {
    return leads.getInboundMessage(this.db, id);
  }

  getInboundMessageByDedupeKey(dedupeKey: string): InboundMessage | undefined {
    return leads.getInboundMessageByDedupeKey(this.db, dedupeKey);
  }

  routeInboundMessage(id: string, input: InboundRouteInput = {}): InboundRouteResult {
    return leads.routeInboundMessage(this.db, id, input);
  }

  updateInboundRouteState(
    id: string,
    patch: {
      status: InboundMessageStatus;
      route_outcome?: InboundRouteOutcome;
      result_kind?: string;
      result_id?: string;
      error?: string;
    }
  ): InboundMessage {
    return leads.updateInboundRouteState(this.db, id, patch);
  }

  createTaskJob(input: TaskJobInput): TaskJob {
    const type = input.type.trim();
    if (!type) {
      throw new Error("task job type is required");
    }
    const now = new Date().toISOString();
    const job: TaskJob = {
      id: randomUUID(),
      created_at: now,
      updated_at: now,
      type,
      status: "queued",
      priority: clampInteger(input.priority ?? 0, -100, 100),
      trigger_source: normalizeTaskTriggerSource(input.trigger_source),
      payload: input.payload ?? {},
      progress: {},
      run_after: normalizeOptionalIso(input.run_after),
      attempts: 0,
      max_attempts: clampInteger(input.max_attempts ?? 1, 1, 10)
    };

    this.db
      .prepare(
        `INSERT INTO task_jobs (
          id, created_at, updated_at, type, status, priority, trigger_source,
          payload_json, progress_json, result_json, error, run_after, started_at,
          completed_at, attempts, max_attempts
        ) VALUES (
          @id, @created_at, @updated_at, @type, @status, @priority, @trigger_source,
          @payload_json, @progress_json, NULL, NULL, @run_after, NULL,
          NULL, @attempts, @max_attempts
        )`
      )
      .run({
        ...job,
        payload_json: JSON.stringify(job.payload),
        progress_json: JSON.stringify(job.progress),
        run_after: job.run_after ?? null
      });

    return this.getTaskJob(job.id) as TaskJob;
  }

  getTaskJob(id: string): TaskJob | undefined {
    const row = this.db.prepare("SELECT * FROM task_jobs WHERE id = ?").get(id) as TaskJobRow | undefined;
    return row ? hydrateTaskJob(row) : undefined;
  }

  listTaskJobs(filters: TaskJobFilters = {}): TaskJob[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = {
      limit: Math.min(Math.max(filters.limit ?? 100, 1), 500)
    };

    if (filters.type?.trim()) {
      clauses.push("type = @type");
      params.type = filters.type.trim();
    }
    if (filters.status) {
      clauses.push("status = @status");
      params.status = normalizeTaskJobStatus(filters.status);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.db
      .prepare(`SELECT * FROM task_jobs ${where} ORDER BY priority DESC, created_at DESC LIMIT @limit`)
      .all(params) as TaskJobRow[];
    return rows.map(hydrateTaskJob);
  }

  updateTaskJob(id: string, patch: TaskJobPatch): TaskJob {
    const existing = this.getTaskJob(id);
    if (!existing) {
      throw new Error(`task job not found: ${id}`);
    }
    const next: TaskJob = {
      ...existing,
      updated_at: new Date().toISOString(),
      status: patch.status ? normalizeTaskJobStatus(patch.status) : existing.status,
      progress: patch.progress ?? existing.progress,
      result: patch.result ?? existing.result,
      error: patch.error === undefined ? existing.error : patch.error || undefined,
      run_after: patch.run_after === undefined ? existing.run_after : normalizeOptionalIso(patch.run_after ?? undefined),
      started_at: patch.started_at === undefined ? existing.started_at : normalizeOptionalIso(patch.started_at ?? undefined),
      completed_at: patch.completed_at === undefined ? existing.completed_at : normalizeOptionalIso(patch.completed_at ?? undefined),
      attempts: patch.attempts === undefined ? existing.attempts : clampInteger(patch.attempts, 0, 1000)
    };

    this.db
      .prepare(
        `UPDATE task_jobs
          SET updated_at = @updated_at,
              status = @status,
              progress_json = @progress_json,
              result_json = @result_json,
              error = @error,
              run_after = @run_after,
              started_at = @started_at,
              completed_at = @completed_at,
              attempts = @attempts
          WHERE id = @id`
      )
      .run({
        id,
        updated_at: next.updated_at,
        status: next.status,
        progress_json: JSON.stringify(next.progress),
        result_json: next.result ? JSON.stringify(next.result) : null,
        error: next.error ?? null,
        run_after: next.run_after ?? null,
        started_at: next.started_at ?? null,
        completed_at: next.completed_at ?? null,
        attempts: next.attempts
      });

    return this.getTaskJob(id) as TaskJob;
  }

  createActionRun(input: ActionRunInput): ActionRun {
    const now = new Date().toISOString();
    const run: ActionRun = {
      id: randomUUID(),
      created_at: now,
      updated_at: now,
      action_key: input.action_key,
      target_ref: input.target_ref,
      agent_id: input.agent_id,
      runtime_id: input.runtime_id,
      skill_ids: input.skill_ids ?? [],
      status: "idle",
      execution_mode: input.execution_mode ?? "inline",
      trigger_source: input.trigger_source ?? "manual",
      task_job_id: input.task_job_id,
      input_summary: input.input_summary ?? "",
      compact_trace: input.compact_trace ?? [],
      advanced_diagnostics: input.advanced_diagnostics ?? {}
    };

    this.db
      .prepare(
        `INSERT INTO action_runs (
          id, created_at, updated_at, action_key, target_ref, agent_id, runtime_id,
          skill_ids_json, status, execution_mode, trigger_source, task_job_id,
          started_at, completed_at, result_ref, input_summary, compact_trace_json,
          advanced_diagnostics_json, error
        ) VALUES (
          @id, @created_at, @updated_at, @action_key, @target_ref, @agent_id, @runtime_id,
          @skill_ids_json, @status, @execution_mode, @trigger_source, @task_job_id,
          NULL, NULL, NULL, @input_summary, @compact_trace_json,
          @advanced_diagnostics_json, NULL
        )`
      )
      .run({
        ...run,
        skill_ids_json: JSON.stringify(run.skill_ids),
        task_job_id: run.task_job_id ?? null,
        compact_trace_json: JSON.stringify(run.compact_trace),
        advanced_diagnostics_json: JSON.stringify(run.advanced_diagnostics)
      });

    return this.getActionRun(run.id) as ActionRun;
  }

  getActionRun(id: string): ActionRun | undefined {
    const row = this.db.prepare("SELECT * FROM action_runs WHERE id = ?").get(id) as ActionRunRow | undefined;
    return row ? hydrateActionRun(row) : undefined;
  }

  listActionRuns(filters: ActionRunFilters = {}): ActionRun[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = {
      limit: Math.min(Math.max(filters.limit ?? 100, 1), 500)
    };

    if (filters.action_key) {
      clauses.push("action_key = @action_key");
      params.action_key = filters.action_key;
    }
    if (filters.target_ref) {
      clauses.push("target_ref = @target_ref");
      params.target_ref = filters.target_ref;
    }
    if (filters.agent_id) {
      clauses.push("agent_id = @agent_id");
      params.agent_id = filters.agent_id;
    }
    if (filters.runtime_id) {
      clauses.push("runtime_id = @runtime_id");
      params.runtime_id = filters.runtime_id;
    }
    if (filters.status) {
      clauses.push("status = @status");
      params.status = filters.status;
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.db
      .prepare(`SELECT * FROM action_runs ${where} ORDER BY created_at DESC LIMIT @limit`)
      .all(params) as ActionRunRow[];
    return rows.map(hydrateActionRun);
  }

  updateActionRun(id: string, patch: ActionRunPatch): ActionRun {
    const existing = this.getActionRun(id);
    if (!existing) {
      throw new Error(`action run not found: ${id}`);
    }
    const next: ActionRun = {
      ...existing,
      updated_at: new Date().toISOString(),
      status: patch.status ?? existing.status,
      runtime_id: patch.runtime_id ?? existing.runtime_id,
      task_job_id: patch.task_job_id === undefined ? existing.task_job_id : patch.task_job_id ?? undefined,
      started_at: patch.started_at === undefined ? existing.started_at : patch.started_at ?? undefined,
      completed_at: patch.completed_at === undefined ? existing.completed_at : patch.completed_at ?? undefined,
      result_ref: patch.result_ref === undefined ? existing.result_ref : patch.result_ref ?? undefined,
      compact_trace: patch.compact_trace ?? existing.compact_trace,
      advanced_diagnostics: patch.advanced_diagnostics ?? existing.advanced_diagnostics,
      error: patch.error === undefined ? existing.error : patch.error ?? undefined
    };

    this.db
      .prepare(
        `UPDATE action_runs
          SET updated_at = @updated_at,
              status = @status,
              runtime_id = @runtime_id,
              task_job_id = @task_job_id,
              started_at = @started_at,
              completed_at = @completed_at,
              result_ref = @result_ref,
              compact_trace_json = @compact_trace_json,
              advanced_diagnostics_json = @advanced_diagnostics_json,
              error = @error
          WHERE id = @id`
      )
      .run({
        id,
        updated_at: next.updated_at,
        status: next.status,
        runtime_id: next.runtime_id,
        task_job_id: next.task_job_id ?? null,
        started_at: next.started_at ?? null,
        completed_at: next.completed_at ?? null,
        result_ref: next.result_ref ?? null,
        compact_trace_json: JSON.stringify(next.compact_trace),
        advanced_diagnostics_json: JSON.stringify(next.advanced_diagnostics),
        error: next.error ?? null
      });

    return this.getActionRun(id) as ActionRun;
  }

  createPetNotification(input: PetNotificationInput): PetNotification {
    const now = new Date().toISOString();
    const settings = this.getProductSettings();
    const notification: PetNotification = {
      id: `pet-${randomUUID()}`,
      created_at: now,
      updated_at: now,
      kind: input.kind,
      source: input.source,
      title: input.title.trim().slice(0, 120),
      body: (input.body ?? "").trim().slice(0, 500),
      target_kind: input.target_kind ?? "none",
      target_id: input.target_id ?? "",
      action: input.action ?? "open",
      status: "queued",
      auto_dismiss_ms: clampInteger(
        input.auto_dismiss_ms ?? settings.pet_capture_bubble_auto_dismiss_ms,
        1500,
        15_000
      ),
      dedupe_key: input.dedupe_key ?? "",
      metadata: input.metadata ?? {}
    };

    if (notification.dedupe_key) {
      const existing = this.db
        .prepare("SELECT * FROM pet_notifications WHERE dedupe_key = ? AND status IN ('queued', 'shown') LIMIT 1")
        .get(notification.dedupe_key) as PetNotificationRow | undefined;
      if (existing) return mapPetNotificationRow(existing);
    }

    this.db
      .prepare(
        `INSERT INTO pet_notifications (
          id, created_at, updated_at, kind, source, title, body, target_kind, target_id,
          action, status, auto_dismiss_ms, dedupe_key, metadata_json
        ) VALUES (
          @id, @created_at, @updated_at, @kind, @source, @title, @body, @target_kind, @target_id,
          @action, @status, @auto_dismiss_ms, @dedupe_key, @metadata_json
        )`
      )
      .run({ ...notification, metadata_json: JSON.stringify(notification.metadata) });

    return notification;
  }

  listPetNotifications(input: { status?: PetNotification["status"]; after?: string; limit?: number } = {}): PetNotification[] {
    const where: string[] = [];
    const params: Record<string, unknown> = { limit: Math.min(50, Math.max(1, input.limit ?? 10)) };

    if (input.status) {
      where.push("status = @status");
      params.status = input.status;
    }
    if (input.after) {
      where.push("created_at > @after");
      params.after = input.after;
    }

    const sqlWhere = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const rows = this.db
      .prepare(`SELECT * FROM pet_notifications ${sqlWhere} ORDER BY created_at ASC LIMIT @limit`)
      .all(params) as PetNotificationRow[];
    return rows.map(mapPetNotificationRow);
  }

  getPetNotification(id: string): PetNotification | undefined {
    const row = this.db.prepare("SELECT * FROM pet_notifications WHERE id = ?").get(id) as PetNotificationRow | undefined;
    return row ? mapPetNotificationRow(row) : undefined;
  }

  markPetNotification(id: string, status: PetNotification["status"]): PetNotification {
    const now = new Date().toISOString();
    this.db.prepare("UPDATE pet_notifications SET status = ?, updated_at = ? WHERE id = ?").run(status, now, id);
    const notification = this.getPetNotification(id);
    if (!notification) throw new Error(`Pet notification not found: ${id}`);
    return notification;
  }

  createArchiveRecord(input: Omit<ArchiveRecord, "id" | "created_at"> & { created_at?: string }): ArchiveRecord {
    const now = input.created_at ?? new Date().toISOString();
    const record: ArchiveRecord = {
      id: randomUUID(),
      created_at: now,
      object_type: input.object_type,
      object_id: input.object_id,
      title: input.title,
      summary: input.summary,
      archive_path: input.archive_path,
      relative_path: input.relative_path,
      assets_dir: input.assets_dir,
      asset_count: input.asset_count,
      reason: input.reason
    };

    this.db
      .prepare(
        `INSERT INTO archive_records (
          id, created_at, object_type, object_id, title, summary,
          archive_path, relative_path, assets_dir, asset_count, reason
        ) VALUES (
          @id, @created_at, @object_type, @object_id, @title, @summary,
          @archive_path, @relative_path, @assets_dir, @asset_count, @reason
        )`
      )
      .run({
        ...record,
        assets_dir: record.assets_dir ?? null,
        reason: record.reason ?? null
      });

    return record;
  }

  listArchiveRecords(filters: ArchiveRecordFilters = {}): ArchiveRecord[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = {
      limit: Math.min(Math.max(filters.limit ?? 100, 1), 500)
    };

    if (filters.object_type) {
      clauses.push("object_type = @object_type");
      params.object_type = filters.object_type;
    }
    if (filters.object_id?.trim()) {
      clauses.push("object_id = @object_id");
      params.object_id = filters.object_id.trim();
    }
    if (filters.q?.trim()) {
      clauses.push("(title LIKE @q OR summary LIKE @q OR reason LIKE @q OR relative_path LIKE @q)");
      params.q = `%${filters.q.trim()}%`;
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.db
      .prepare(`SELECT * FROM archive_records ${where} ORDER BY created_at DESC LIMIT @limit`)
      .all(params) as ArchiveRecordRow[];
    return rows.map(hydrateArchiveRecord);
  }

  listLeads(filters: LeadFilters = {}): Lead[] {
    return leads.listLeads(this.db, filters);
  }

  updateLead(id: string, patch: LeadPatch): Lead {
    return leads.updateLead(this.db, id, patch);
  }

  processLead(id: string): { lead: Lead; threads: Thread[]; entries: MemoryEntry[] } {
    const lead = this.getLead(id);
    if (!lead) {
      throw new Error(`lead not found: ${id}`);
    }

    const existingThreads = this.listThreads({ lead_id: lead.id, limit: 100 }).filter((thread) => thread.status !== "archived");
    const existingTypes = new Set(existingThreads.map((thread) => thread.type));
    const proposals = inferThreadProposals(lead).filter((proposal) => !existingTypes.has(proposal.type));
    const createdThreads = proposals.map((proposal) =>
      this.createThread({
        lead_id: lead.id,
        type: proposal.type,
        title: proposal.title,
        description: proposal.description ?? lead.raw_content,
        problem: proposal.problem,
        question: proposal.question,
        answer: proposal.answer,
        knowledge_tags: normalizeTagList([...lead.knowledge_tags, proposal.type]),
        classification_tags: lead.classification_tags,
        meta: {
          generated_from: "lead_process",
          proposal_reason: proposal.reason
        }
      })
    );

    const threads = [...existingThreads, ...createdThreads];
    const evidenceEntries = threads.length === 0 ? this.materializeDefaultEvidenceForLead(lead) : [];
    const updatedLead = this.updateLead(lead.id, {
      status: threads.length > 0 ? "threaded" : evidenceEntries.length > 0 ? "merged" : "triaged",
      knowledge_tags: normalizeTagList([
        ...lead.knowledge_tags,
        ...proposals.map((proposal) => proposal.type),
        ...(evidenceEntries.length > 0 ? ["evidence"] : [])
      ])
    });
    return { lead: updatedLead, threads, entries: evidenceEntries };
  }

  getLead(id: string): Lead | undefined {
    return leads.getLead(this.db, id);
  }

  createThread(input: ThreadInput): Thread {
    const now = new Date().toISOString();
    const id = randomUUID();
    const sourceLead = input.lead_id ? this.getLead(input.lead_id) : undefined;
    const classificationTags = this.filterExistingProjectNames(input.classification_tags ?? sourceLead?.classification_tags ?? []);
    const thread: Thread = {
      id,
      created_at: now,
      updated_at: now,
      lead_id: input.lead_id,
      type: input.type,
      title: input.title?.trim() || sourceLead?.summary || `${input.type} thread`,
      description: input.description?.trim() || sourceLead?.raw_content || "",
      problem: input.problem?.trim() || "",
      question: input.question?.trim() || "",
      answer: input.answer?.trim() || "",
      status: input.status ?? "open",
      meta: input.meta ?? {},
      knowledge_tags: normalizeTagList(input.knowledge_tags ?? sourceLead?.knowledge_tags ?? []),
      classification_tags: classificationTags
    };

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO threads (
              id, created_at, updated_at, lead_id, type, title, description, problem, question, answer, status, meta_json
            ) VALUES (
              @id, @created_at, @updated_at, @lead_id, @type, @title, @description, @problem, @question, @answer, @status, @meta_json
            )`
        )
        .run({ ...thread, lead_id: thread.lead_id ?? null, meta_json: JSON.stringify(thread.meta) });
      this.replaceThreadKnowledgeTags(thread.id, thread.knowledge_tags);
      this.replaceThreadClassificationTags(thread.id, thread.classification_tags);
    });

    transaction();
    return thread;
  }

  listThreads(filters: ThreadFilters = {}): Thread[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = {
      limit: Math.min(Math.max(filters.limit ?? 100, 1), 500)
    };

    if (filters.type) {
      clauses.push("type = @type");
      params.type = filters.type;
    }
    if (filters.status) {
      clauses.push("status = @status");
      params.status = filters.status;
    }
    if (filters.lead_id) {
      clauses.push("lead_id = @lead_id");
      params.lead_id = filters.lead_id;
    }
    const project = normalizeProjectAssignment(filters.project);
    if (project) {
      clauses.push(`EXISTS (
        SELECT 1
        FROM thread_project_tags tpt
        JOIN projects p ON p.id = tpt.project_id
        WHERE tpt.thread_id = threads.id
          AND p.name = @project
          AND lower(trim(p.name)) != 'inbox'
      )`);
      params.project = project;
    }
    if (filters.q) {
      clauses.push("(title LIKE @q OR description LIKE @q OR problem LIKE @q OR question LIKE @q OR answer LIKE @q)");
      params.q = `%${filters.q}%`;
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.db.prepare(`SELECT * FROM threads ${where} ORDER BY updated_at DESC LIMIT @limit`).all(params) as ThreadRow[];
    return rows.map((row) => this.hydrateThread(row));
  }

  updateThread(id: string, patch: ThreadPatch): Thread {
    const existing = this.getThread(id);
    if (!existing) {
      throw new Error(`thread not found: ${id}`);
    }

    const updated: Thread = {
      ...existing,
      updated_at: new Date().toISOString(),
      title: patch.title?.trim() || existing.title,
      description: patch.description?.trim() ?? existing.description,
      problem: patch.problem?.trim() ?? existing.problem,
      question: patch.question?.trim() ?? existing.question,
      answer: patch.answer?.trim() ?? existing.answer,
      status: patch.status ?? existing.status,
      meta: patch.meta ?? existing.meta,
      knowledge_tags: patch.knowledge_tags ? normalizeTagList(patch.knowledge_tags) : existing.knowledge_tags,
      classification_tags: patch.classification_tags ? this.filterExistingProjectNames(patch.classification_tags) : existing.classification_tags
    };
    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `UPDATE threads
            SET updated_at = @updated_at,
                title = @title,
                description = @description,
                problem = @problem,
                question = @question,
                answer = @answer,
                status = @status,
                meta_json = @meta_json
            WHERE id = @id`
        )
        .run({ ...updated, meta_json: JSON.stringify(updated.meta) });
      this.replaceThreadKnowledgeTags(updated.id, updated.knowledge_tags);
      this.replaceThreadClassificationTags(updated.id, updated.classification_tags);
    });

    transaction();
    return updated;
  }

  getThread(id: string): Thread | undefined {
    const row = this.db.prepare("SELECT * FROM threads WHERE id = ?").get(id) as ThreadRow | undefined;
    return row ? this.hydrateThread(row) : undefined;
  }

  listEntries(filters: EntryFilters = {}): MemoryEntry[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = {
      limit: Math.min(Math.max(filters.limit ?? 100, 1), 500)
    };

    if (filters.project !== undefined) {
      const project = normalizeProjectAssignment(filters.project);
      if (project) {
        clauses.push("e.project = @project");
        params.project = project;
      } else {
        clauses.push("(e.project = '' OR e.project IS NULL OR lower(trim(e.project)) = 'inbox')");
      }
    }
    if (filters.type) {
      clauses.push("e.type = @type");
      params.type = filters.type;
    }
    if (filters.status) {
      clauses.push("e.status = @status");
      params.status = filters.status;
    }
    if (filters.topic) {
      clauses.push("EXISTS (SELECT 1 FROM entry_topics et WHERE et.entry_id = e.id AND et.topic = @topic)");
      params.topic = filters.topic;
    }
    if (filters.from) {
      clauses.push("e.created_at >= @from");
      params.from = filters.from;
    }
    if (filters.to) {
      clauses.push("e.created_at <= @to");
      params.to = filters.to;
    }
    if (filters.occurred_from) {
      clauses.push("COALESCE(e.occurred_at, e.created_at) >= @occurred_from");
      params.occurred_from = filters.occurred_from;
    }
    if (filters.occurred_to) {
      clauses.push("COALESCE(e.occurred_at, e.created_at) <= @occurred_to");
      params.occurred_to = filters.occurred_to;
    }
    if (filters.q) {
      clauses.push("(e.raw_content LIKE @q OR e.summary LIKE @q OR e.project LIKE @q)");
      params.q = `%${filters.q}%`;
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.db
      .prepare(`SELECT e.* FROM entries e ${where} ORDER BY e.created_at DESC LIMIT @limit`)
      .all(params) as EntryRow[];

    return rows.map((row) => this.hydrate(row));
  }

  updateEntry(id: string, patch: EntryPatch): MemoryEntry {
    const existing = this.getEntry(id);
    if (!existing) {
      throw new Error(`entry not found: ${id}`);
    }

    const updated: MemoryEntry = {
      ...existing,
      updated_at: new Date().toISOString(),
      occurred_at: normalizeOccurredAt(patch.occurred_at, existing.occurred_at),
      source: patch.source?.trim() || existing.source,
      raw_content: patch.raw_content?.trim() || existing.raw_content,
      summary: patch.summary?.trim() || existing.summary,
      project: patch.project === undefined ? existing.project : this.resolveExistingProjectName(patch.project),
      type: patch.type ?? existing.type,
      status: patch.status ?? existing.status,
      topics: patch.topics === undefined ? existing.topics : this.filterExistingTopics(patch.topics)
    };

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `UPDATE entries
            SET updated_at = @updated_at,
                occurred_at = @occurred_at,
                source = @source,
                raw_content = @raw_content,
                summary = @summary,
                project = @project,
                type = @type,
                status = @status
            WHERE id = @id`
        )
        .run(updated);
      this.replaceTopics(updated.id, updated.topics);
      this.saveFts(updated);
    });

    transaction();
    return updated;
  }

  listProjects(): Project[] {
    return this.db
      .prepare(
        `SELECT
            p.id,
            p.created_at,
            p.updated_at,
            p.name,
            p.description,
            p.kind,
            p.status
          FROM projects p
          WHERE lower(trim(p.name)) != 'inbox'
          ORDER BY p.updated_at DESC`
      )
      .all() as Project[];
  }

  createProject(input: ProjectInput): Project {
    const name = normalizeProjectName(input.name);
    if (!name) {
      throw new Error("project name is required");
    }
    if (isLegacyInboxProjectName(name)) {
      throw new Error("Inbox is a feature surface, not a project");
    }
    if (this.getProjectByName(name)) {
      throw new Error(`project already exists: ${name}`);
    }

    const now = new Date().toISOString();
    const id = randomUUID();

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO projects (id, created_at, updated_at, name, description, kind, status)
            VALUES (@id, @created_at, @updated_at, @name, @description, @kind, @status)`
        )
        .run({
          id,
          created_at: now,
          updated_at: now,
          name,
          description: input.description?.trim() ?? "",
          kind: input.kind ?? "project",
          status: input.status ?? "active"
        });
      this.ensureConfiguredTopic(name);
    });

    transaction();

    return this.getProject(id) as Project;
  }

  updateProject(id: string, patch: Partial<ProjectInput>): Project {
    const existing = this.getProject(id);
    if (!existing) {
      throw new Error(`project not found: ${id}`);
    }

    const nextName = patch.name === undefined ? existing.name : normalizeProjectName(patch.name);
    if (!nextName) {
      throw new Error("project name is required");
    }
    if (isLegacyInboxProjectName(nextName)) {
      throw new Error("Inbox is a feature surface, not a project");
    }
    const duplicate = this.getProjectByName(nextName);
    if (duplicate && duplicate.id !== id) {
      throw new Error(`project already exists: ${nextName}`);
    }

    const updated = {
      id,
      updated_at: new Date().toISOString(),
      name: nextName,
      description: patch.description?.trim() ?? existing.description,
      kind: patch.kind ?? existing.kind,
      status: patch.status ?? existing.status
    };

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `UPDATE projects
            SET updated_at = @updated_at,
                name = @name,
                description = @description,
                kind = @kind,
                status = @status
            WHERE id = @id`
        )
        .run(updated);

      if (existing.name !== nextName) {
        this.db.prepare("UPDATE entries SET project = ?, updated_at = ? WHERE project = ?").run(nextName, updated.updated_at, existing.name);
        this.renameConfiguredTopic(existing.name, nextName);
        this.rebuildFtsForProject(nextName);
      } else {
        this.ensureConfiguredTopic(nextName);
      }
    });

    transaction();
    return this.getProject(id) as Project;
  }

  listProjectTopicKeys(projectId?: string): ProjectTopicKey[] {
    return helpers.listProjectTopicKeys(this.db, projectId);
  }

  createProjectTopicKey(projectId: string, input: ProjectTopicKeyInput): ProjectTopicKey {
    const project = this.getProject(projectId);
    if (!project) throw new Error(`project not found: ${projectId}`);
    const normalizedKey = normalizeProjectTopicKey(input.key);
    if (!normalizedKey) throw new Error("project/topic key is required");

    const now = new Date().toISOString();
    const record: Omit<ProjectTopicKey, "project_name"> = {
      id: randomUUID(),
      project_id: project.id,
      created_at: now,
      updated_at: now,
      key: normalizedKey,
      label: input.label?.trim() || normalizedKey,
      kind: normalizeProjectTopicKeyKind(input.kind),
      match_type: normalizeProjectTopicKeyMatchType(input.match_type),
      enabled: input.enabled ?? true,
      merge_trigger: input.merge_trigger ?? false,
      merge_target_key: input.merge_target_key?.trim() || undefined,
      push_route_key: normalizePushRouteKey(input.push_route_key),
      portal_topic_meta: input.portal_topic_meta
    };

    this.db
      .prepare(
        `INSERT INTO project_topic_keys (
          id, project_id, created_at, updated_at, key, label, kind, match_type, enabled, merge_trigger, merge_target_key, push_route_key, portal_topic_meta_json
        ) VALUES (
          @id, @project_id, @created_at, @updated_at, @key, @label, @kind, @match_type, @enabled, @merge_trigger, @merge_target_key, @push_route_key, @portal_topic_meta_json
        )`
      )
      .run({
        ...record,
        enabled: record.enabled ? 1 : 0,
        merge_trigger: record.merge_trigger ? 1 : 0,
        merge_target_key: record.merge_target_key ?? null,
        push_route_key: record.push_route_key ?? null,
        portal_topic_meta_json: record.portal_topic_meta ? JSON.stringify(record.portal_topic_meta) : null
      });

    return this.listProjectTopicKeys(project.id).find((item) => item.id === record.id) as ProjectTopicKey;
  }

  updateProjectTopicKey(projectId: string, keyId: string, patch: ProjectTopicKeyPatch): ProjectTopicKey {
    const existing = this.listProjectTopicKeys(projectId).find((item) => item.id === keyId);
    if (!existing) throw new Error(`project/topic key not found: ${keyId}`);
    const nextKey = patch.key === undefined ? existing.key : normalizeProjectTopicKey(patch.key);
    if (!nextKey) throw new Error("project/topic key is required");

    const updated: ProjectTopicKey = {
      ...existing,
      updated_at: new Date().toISOString(),
      key: nextKey,
      label: patch.label === undefined ? existing.label : patch.label.trim() || nextKey,
      kind: normalizeProjectTopicKeyKind(patch.kind ?? existing.kind),
      match_type: normalizeProjectTopicKeyMatchType(patch.match_type ?? existing.match_type),
      enabled: patch.enabled ?? existing.enabled,
      merge_trigger: patch.merge_trigger ?? existing.merge_trigger,
      merge_target_key: patch.merge_target_key === undefined ? existing.merge_target_key : patch.merge_target_key.trim() || undefined,
      push_route_key: patch.push_route_key === undefined ? existing.push_route_key : normalizePushRouteKey(patch.push_route_key),
      portal_topic_meta: patch.portal_topic_meta === undefined ? existing.portal_topic_meta : patch.portal_topic_meta
    };

    this.db
      .prepare(
        `UPDATE project_topic_keys
          SET updated_at = @updated_at,
              key = @key,
              label = @label,
              kind = @kind,
              match_type = @match_type,
              enabled = @enabled,
              merge_trigger = @merge_trigger,
              merge_target_key = @merge_target_key,
              push_route_key = @push_route_key,
              portal_topic_meta_json = @portal_topic_meta_json
          WHERE id = @id AND project_id = @project_id`
      )
      .run({
        ...updated,
        enabled: updated.enabled ? 1 : 0,
        merge_trigger: updated.merge_trigger ? 1 : 0,
        merge_target_key: updated.merge_target_key ?? null,
        push_route_key: updated.push_route_key ?? null,
        portal_topic_meta_json: updated.portal_topic_meta ? JSON.stringify(updated.portal_topic_meta) : null
      });

    return this.listProjectTopicKeys(projectId).find((item) => item.id === keyId) as ProjectTopicKey;
  }

  deleteProjectTopicKey(projectId: string, keyId: string): void {
    this.db.prepare("DELETE FROM project_topic_keys WHERE id = ? AND project_id = ?").run(keyId, projectId);
  }

  deleteProject(id: string): void {
    const existing = this.getProject(id);
    if (!existing) {
      throw new Error(`project not found: ${id}`);
    }

    const now = new Date().toISOString();
    const transaction = this.db.transaction(() => {
      this.db.prepare("UPDATE entries SET project = '', updated_at = ? WHERE project = ?").run(now, existing.name);
      this.db.prepare("DELETE FROM projects WHERE id = ?").run(id);
      this.deleteConfiguredTopic(existing.name);
      this.rebuildFtsForProject("");
    });

    transaction();
  }

  getProject(id: string): Project | undefined {
    return this.listProjects().find((project) => project.id === id);
  }

  getProjectByName(name: string): Project | undefined {
    const normalized = normalizeProjectName(name);
    return this.listProjects().find((project) => project.name === normalized);
  }

  getMetricOrganization(): MetricOrganization {
    return metrics.listMetricOrganization(this.db);
  }

  listMetrics(filters: MetricFilters = {}): Metric[] {
    return metrics.listMetrics(this.db, filters);
  }

  getMetric(id: string): Metric | undefined {
    return metrics.getMetric(this.db, id);
  }

  createMetric(input: MetricInput): Metric {
    return metrics.createMetric(this.db, input);
  }

  updateMetric(id: string, patch: MetricPatch): Metric {
    return metrics.updateMetric(this.db, id, patch);
  }

  updateMetricValue(id: string, input: MetricValueUpdateInput): Metric {
    return metrics.updateMetricValue(this.db, id, input);
  }

  archiveMetric(
    id: string,
    actorEmail?: string,
    reason?: string,
    actorKeyFingerprint?: string,
    source?: MetricUpdateSource
  ): Metric {
    return metrics.archiveMetric(this.db, id, actorEmail, reason, actorKeyFingerprint, source);
  }

  listMetricUpdates(metricId: string): MetricUpdate[] {
    return metrics.listMetricUpdates(this.db, metricId);
  }

  listMetricAuditLog(limit?: number): MetricUpdate[] {
    return metrics.listMetricAuditLog(this.db, limit);
  }

  listMetricSets(filters: MetricSetFilters = {}): MetricSet[] {
    return metrics.listMetricSets(this.db, filters);
  }

  getMetricSetTree(id: string): MetricSetTree | undefined {
    return metrics.getMetricSetTree(this.db, id);
  }

  createMetricSet(input: MetricSetInput): MetricSet {
    return metrics.createMetricSet(this.db, input);
  }

  updateMetricSet(id: string, patch: MetricSetPatch): MetricSet {
    return metrics.updateMetricSet(this.db, id, patch);
  }

  archiveMetricSet(id: string, actorEmail?: string, actorKeyFingerprint?: string, source?: MetricUpdateSource): MetricSet {
    return metrics.archiveMetricSet(this.db, id, actorEmail, actorKeyFingerprint, source);
  }

  saveMetricSetItems(
    metricSetId: string,
    items: MetricSetItemInput[],
    actorEmail?: string,
    actorKeyFingerprint?: string,
    source?: MetricUpdateSource
  ): MetricSetTree {
    return metrics.saveMetricSetItems(this.db, metricSetId, items, actorEmail, actorKeyFingerprint, source);
  }

  listMetricAccessKeys(filters: MetricAccessKeyFilters = {}): MetricAccessKey[] {
    return metrics.listMetricAccessKeys(this.db, filters);
  }

  createMetricAccessKey(input: MetricAccessKeyInput): MetricAccessKey {
    return metrics.createMetricAccessKey(this.db, input);
  }

  revokeMetricAccessKey(id: string): MetricAccessKey {
    return metrics.revokeMetricAccessKey(this.db, id);
  }

  resolveMetricAccessPrincipal(credential: string): MetricAccessPrincipal {
    return metrics.resolveMetricAccessPrincipal(this.db, credential);
  }

  listWhiteboards(filters: WhiteboardFilters = {}): Whiteboard[] {
    const conditions: string[] = [];
    const params: Record<string, unknown> = {
      limit: Math.min(Math.max(filters.limit ?? 100, 1), 500),
      status: filters.status ?? "active"
    };

    conditions.push("status = @status");

    if (filters.project?.trim()) {
      conditions.push("project = @project");
      params.project = filters.project.trim();
    }

    if (filters.folder_path?.trim()) {
      conditions.push("folder_path = @folder_path");
      params.folder_path = normalizeWhiteboardFolder(filters.folder_path);
    }

    if (filters.q?.trim()) {
      conditions.push(
        "(lower(title) LIKE @q OR lower(description) LIKE @q OR lower(folder_path) LIKE @q OR lower(project) LIKE @q OR lower(canvas_json) LIKE @q)"
      );
      params.q = `%${filters.q.trim().toLocaleLowerCase()}%`;
    }

    const rows = this.db
      .prepare(
        `SELECT *
          FROM whiteboards
          WHERE ${conditions.join(" AND ")}
          ORDER BY updated_at DESC
          LIMIT @limit`
      )
      .all(params) as WhiteboardRow[];

    return rows.map(hydrateWhiteboard);
  }

  createWhiteboard(input: WhiteboardInput = {}): Whiteboard {
    const now = new Date().toISOString();
    const id = randomUUID();
    const title = input.title?.trim() || "Untitled whiteboard";
    const board: WhiteboardRow = {
      id,
      created_at: now,
      updated_at: now,
      title,
      description: input.description?.trim() ?? "",
      folder_path: normalizeWhiteboardFolder(input.folder_path),
      project: input.project?.trim() ?? "",
      status: input.status ?? "active",
      canvas_json: JSON.stringify(normalizeWhiteboardCanvas(input.canvas))
    };

    this.db
      .prepare(
        `INSERT INTO whiteboards (id, created_at, updated_at, title, description, folder_path, project, status, canvas_json)
          VALUES (@id, @created_at, @updated_at, @title, @description, @folder_path, @project, @status, @canvas_json)`
      )
      .run(board);

    return hydrateWhiteboard(board);
  }

  getWhiteboard(id: string): Whiteboard | undefined {
    const row = this.db.prepare("SELECT * FROM whiteboards WHERE id = ?").get(id) as WhiteboardRow | undefined;
    return row ? hydrateWhiteboard(row) : undefined;
  }

  updateWhiteboard(id: string, patch: WhiteboardPatch): Whiteboard {
    const existing = this.getWhiteboard(id);
    if (!existing) {
      throw new Error(`whiteboard not found: ${id}`);
    }

    const updated: WhiteboardRow = {
      id,
      created_at: existing.created_at,
      updated_at: new Date().toISOString(),
      title: patch.title === undefined ? existing.title : patch.title.trim() || "Untitled whiteboard",
      description: patch.description === undefined ? existing.description : patch.description.trim(),
      folder_path: patch.folder_path === undefined ? existing.folder_path : normalizeWhiteboardFolder(patch.folder_path),
      project: patch.project === undefined ? existing.project : patch.project?.trim() ?? "",
      status: patch.status ?? existing.status,
      canvas_json: JSON.stringify(normalizeWhiteboardCanvas(patch.canvas ?? existing.canvas))
    };

    this.db
      .prepare(
        `UPDATE whiteboards
          SET updated_at = @updated_at,
              title = @title,
              description = @description,
              folder_path = @folder_path,
              project = @project,
              status = @status,
              canvas_json = @canvas_json
          WHERE id = @id`
      )
      .run(updated);

    return hydrateWhiteboard(updated);
  }

  deleteWhiteboard(id: string): void {
    const result = this.db.prepare("DELETE FROM whiteboards WHERE id = ?").run(id);
    if (result.changes === 0) {
      throw new Error(`whiteboard not found: ${id}`);
    }
  }

  exportWhiteboard(id: string): WhiteboardExport {
    const board = this.getWhiteboard(id);
    if (!board) {
      throw new Error(`whiteboard not found: ${id}`);
    }

    const nodes = board.canvas.cards.map((card) => ({
      id: card.id,
      type: "text",
      x: Math.round(card.x),
      y: Math.round(card.y),
      width: Math.round(card.width),
      height: Math.round(card.height),
      text: [card.title, card.content].filter(Boolean).join("\n\n"),
      color: card.color,
      data: {
        spa_type: card.type,
        source: card.source,
        generated: card.generated ?? false,
        reviewed: card.reviewed ?? false,
        meta: card.meta ?? {}
      }
    }));
    const edges = board.canvas.connections.map((connection) => ({
      id: connection.id,
      fromNode: connection.from_card_id,
      toNode: connection.to_card_id,
      label: connection.label,
      color: connection.color,
      data: {
        directed: connection.directed
      }
    }));

    return {
      filename: `${slugify(board.title || "whiteboard")}.canvas`,
      mime_type: "application/json",
      encoding: "utf8",
      content: JSON.stringify(
        {
          nodes,
          edges,
          groups: board.canvas.groups,
          data: {
            spa_whiteboard_id: board.id,
            title: board.title,
            description: board.description,
            folder_path: board.folder_path,
            project: board.project,
            exported_at: new Date().toISOString()
          }
        },
        null,
        2
      )
    };
  }

  listTopics(): Array<{ name: string; count: number }> {
    return this.db
      .prepare(
        `SELECT topic AS name, COUNT(*) AS count
          FROM entry_topics
          GROUP BY topic
          ORDER BY count DESC, topic ASC`
      )
      .all() as Array<{ name: string; count: number }>;
  }

  createWeeklyDraft(input: WeeklyDraftInput): WeeklyReport {
    const weekStart = fromDateInputValue(input.weekStart);
    const weekEnd = addDays(weekStart, 6);
    const knowledgeFromDate = fromDateInputValue(input.knowledgeFrom ?? input.weekStart);
    const knowledgeToDate = input.knowledgeTo ? fromDateInputValue(input.knowledgeTo) : weekEnd;
    const entries = this.listEntries({
      occurred_from: toIsoBoundary(knowledgeFromDate),
      occurred_to: toIsoBoundary(addDays(knowledgeToDate, 1)),
      limit: 500
    }).filter((entry) => {
      const projectMatch = !input.projects?.length || input.projects.includes(entry.project);
      const topicMatch = !input.topics?.length || input.topics.some((topic) => entry.topics.includes(topic));
      return projectMatch && topicMatch;
    });

    const template = input.template_id ? this.getWeeklyTemplate(input.template_id) : undefined;
    const draft = buildWeeklyDraft(input, entries, template);
    const id = randomUUID();
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO weekly_reports (
          id, created_at, updated_at, template_id, week_start, week_end, title, draft_markdown, status,
          project_names, topic_names, knowledge_from, knowledge_to, source_entry_ids, content_markdown,
          ai_review_markdown, human_notes
        ) VALUES (
          @id, @created_at, @updated_at, @template_id, @week_start, @week_end, @title, @draft_markdown, @status,
          @project_names, @topic_names, @knowledge_from, @knowledge_to, @source_entry_ids, @content_markdown,
          @ai_review_markdown, @human_notes
        )`
      )
      .run({
        ...draft,
        id,
        created_at: now,
        updated_at: now,
        template_id: input.template_id ?? null,
        project_names: JSON.stringify(input.projects ?? []),
        topic_names: JSON.stringify(input.topics ?? []),
        knowledge_from: toDateInputValue(knowledgeFromDate),
        knowledge_to: toDateInputValue(knowledgeToDate),
        source_entry_ids: JSON.stringify(draft.source_entry_ids),
        content_markdown: draft.draft_markdown,
        ai_review_markdown: "",
        human_notes: ""
      });

    return this.getWeeklyReport(id) as WeeklyReport;
  }

  listWeeklyTemplates(status?: WeeklyTemplate["status"]): WeeklyTemplate[] {
    const rows = status
      ? (this.db.prepare("SELECT * FROM weekly_templates WHERE status = ? ORDER BY updated_at DESC").all(status) as WeeklyTemplateRow[])
      : (this.db.prepare("SELECT * FROM weekly_templates ORDER BY status ASC, updated_at DESC").all() as WeeklyTemplateRow[]);
    return rows.map(hydrateWeeklyTemplate);
  }

  getWeeklyTemplate(id: string): WeeklyTemplate | undefined {
    const row = this.db.prepare("SELECT * FROM weekly_templates WHERE id = ?").get(id) as WeeklyTemplateRow | undefined;
    return row ? hydrateWeeklyTemplate(row) : undefined;
  }

  createWeeklyTemplate(input: WeeklyTemplateInput): WeeklyTemplate {
    const now = new Date().toISOString();
    const id = randomUUID();
    const name = input.name.trim();
    if (!name) throw new Error("template name is required");
    const spaFormat = input.spa_format
      ? normalizeWeeklyTemplateFormat(input.spa_format, name)
      : createDefaultWeeklyTemplateFormat(name);

    this.db
      .prepare(
        `INSERT INTO weekly_templates (
          id, created_at, updated_at, name, description, source_type, source_filename, raw_content,
          spa_format_json, parse_status, parse_notes, status
        ) VALUES (
          @id, @created_at, @updated_at, @name, @description, @source_type, @source_filename, @raw_content,
          @spa_format_json, @parse_status, @parse_notes, @status
        )`
      )
      .run({
        id,
        created_at: now,
        updated_at: now,
        name,
        description: input.description?.trim() ?? "",
        source_type: input.source_type ?? "manual",
        source_filename: input.source_filename ?? null,
        raw_content: input.raw_content ?? "",
        spa_format_json: JSON.stringify(spaFormat),
        parse_status: input.parse_status ?? "parsed",
        parse_notes: input.parse_notes ?? "",
        status: input.status ?? "active"
      });

    return this.getWeeklyTemplate(id) as WeeklyTemplate;
  }

  importWeeklyTemplate(input: WeeklyTemplateImportInput): WeeklyTemplate {
    const parsed = parseWeeklyTemplateImport(input);
    return this.createWeeklyTemplate({
      name: parsed.name,
      description: parsed.description,
      source_type: input.source_type,
      source_filename: parsed.source_filename,
      raw_content: parsed.raw_content,
      spa_format: parsed.spa_format,
      parse_status: parsed.parse_status,
      parse_notes: parsed.parse_notes,
      status: "active"
    });
  }

  updateWeeklyTemplate(id: string, patch: Partial<WeeklyTemplateInput>): WeeklyTemplate {
    const existing = this.getWeeklyTemplate(id);
    if (!existing) throw new Error(`weekly template not found: ${id}`);

    const name = patch.name?.trim() || existing.name;
    const spaFormat = patch.spa_format
      ? normalizeWeeklyTemplateFormat(patch.spa_format, name)
      : existing.spa_format;
    const updated = {
      id,
      updated_at: new Date().toISOString(),
      name,
      description: patch.description?.trim() ?? existing.description,
      source_type: patch.source_type ?? existing.source_type,
      source_filename: patch.source_filename ?? existing.source_filename ?? null,
      raw_content: patch.raw_content ?? existing.raw_content,
      spa_format_json: JSON.stringify(spaFormat),
      parse_status: patch.parse_status ?? existing.parse_status,
      parse_notes: patch.parse_notes ?? existing.parse_notes,
      status: patch.status ?? existing.status
    };

    this.db
      .prepare(
        `UPDATE weekly_templates
          SET updated_at = @updated_at,
              name = @name,
              description = @description,
              source_type = @source_type,
              source_filename = @source_filename,
              raw_content = @raw_content,
              spa_format_json = @spa_format_json,
              parse_status = @parse_status,
              parse_notes = @parse_notes,
              status = @status
          WHERE id = @id`
      )
      .run(updated);

    return this.getWeeklyTemplate(id) as WeeklyTemplate;
  }

  listWeeklyReports(filters: WeeklyReportFilters = {}): WeeklyReport[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = {
      limit: Math.min(Math.max(filters.limit ?? 100, 1), 500)
    };

    if (filters.weekStart) {
      clauses.push("week_start = @weekStart");
      params.weekStart = filters.weekStart;
    }
    if (filters.status) {
      clauses.push("status = @status");
      params.status = filters.status;
    }
    if (filters.template_id) {
      clauses.push("template_id = @template_id");
      params.template_id = filters.template_id;
    }
    const project = normalizeProjectAssignment(filters.project);
    if (project) {
      clauses.push(`EXISTS (
        SELECT 1
        FROM json_each(weekly_reports.project_names)
        WHERE json_each.value = @project
      )`);
      params.project = project;
    }
    if (filters.knowledgeFrom) {
      clauses.push("knowledge_to >= @knowledgeFrom");
      params.knowledgeFrom = filters.knowledgeFrom;
    }
    if (filters.knowledgeTo) {
      clauses.push("knowledge_from <= @knowledgeTo");
      params.knowledgeTo = filters.knowledgeTo;
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = this.db
      .prepare(`SELECT * FROM weekly_reports ${where} ORDER BY week_start DESC, updated_at DESC LIMIT @limit`)
      .all(params) as WeeklyReportRow[];
    return rows.map(hydrateWeeklyReport);
  }

  getWeeklyReport(id: string): WeeklyReport | undefined {
    const row = this.db.prepare("SELECT * FROM weekly_reports WHERE id = ?").get(id) as WeeklyReportRow | undefined;
    return row ? hydrateWeeklyReport(row) : undefined;
  }

  updateWeeklyReport(id: string, patch: WeeklyReportPatch): WeeklyReport {
    const existing = this.getWeeklyReport(id);
    if (!existing) throw new Error(`weekly report not found: ${id}`);

    const updated: WeeklyReport = {
      ...existing,
      updated_at: new Date().toISOString(),
      title: patch.title?.trim() || existing.title,
      status: patch.status ?? existing.status,
      draft_markdown: patch.draft_markdown ?? existing.draft_markdown,
      content_markdown: patch.content_markdown ?? patch.draft_markdown ?? existing.content_markdown,
      ai_review_markdown: patch.ai_review_markdown ?? existing.ai_review_markdown,
      human_notes: patch.human_notes ?? existing.human_notes
    };

    this.db
      .prepare(
        `UPDATE weekly_reports
          SET updated_at = @updated_at,
              title = @title,
              status = @status,
              draft_markdown = @draft_markdown,
              content_markdown = @content_markdown,
              ai_review_markdown = @ai_review_markdown,
              human_notes = @human_notes
          WHERE id = @id`
      )
      .run(updated);

    return this.getWeeklyReport(id) as WeeklyReport;
  }

  importWeeklyReport(input: WeeklyReportImportInput): WeeklyReport {
    const now = new Date().toISOString();
    const weekStartDate = fromDateInputValue(input.weekStart) || startOfLocalWeek();
    const weekStart = toDateInputValue(weekStartDate);
    const weekEnd = toDateInputValue(addDays(weekStartDate, 6));
    const title = input.filename?.replace(/\.[^.]+$/, "").trim() || `Imported weekly ${weekStart}`;
    const content = (input.content ?? input.extracted_text ?? "").trim();
    if (!content) throw new Error("weekly report import content is required");
    const id = randomUUID();

    this.db
      .prepare(
        `INSERT INTO weekly_reports (
          id, created_at, updated_at, template_id, week_start, week_end, title, draft_markdown, status,
          project_names, topic_names, knowledge_from, knowledge_to, source_entry_ids, content_markdown,
          ai_review_markdown, human_notes
        ) VALUES (
          @id, @created_at, @updated_at, @template_id, @week_start, @week_end, @title, @draft_markdown, @status,
          @project_names, @topic_names, @week_start, @week_end, '[]', @content_markdown, '', @human_notes
        )`
      )
      .run({
        id,
        created_at: now,
        updated_at: now,
        template_id: input.template_id ?? null,
        week_start: weekStart,
        week_end: weekEnd,
        title,
        draft_markdown: content,
        status: input.status ?? "draft",
        project_names: JSON.stringify(input.projects ?? []),
        topic_names: JSON.stringify(input.topics ?? []),
        content_markdown: content,
        human_notes: `Imported from ${input.filename ?? input.format}.`
      });

    return this.getWeeklyReport(id) as WeeklyReport;
  }

  reviewWeeklyReport(id: string): WeeklyReport {
    const report = this.getWeeklyReport(id);
    if (!report) throw new Error(`weekly report not found: ${id}`);
    const review = buildWeeklyReview(report);
    return this.updateWeeklyReport(id, { ai_review_markdown: review });
  }

  async exportWeeklyReport(id: string, format: WeeklyImportFormat): Promise<WeeklyReportExport> {
    const report = this.getWeeklyReport(id);
    if (!report) throw new Error(`weekly report not found: ${id}`);
    const content = report.content_markdown || report.draft_markdown;
    const baseName = slugify(report.title || `weekly-${report.week_start}`);

    if (format === "docx") {
      return {
        filename: `${baseName}.docx`,
        mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        content: await createDocxBase64(report.title, content),
        encoding: "base64"
      };
    }

    return {
      filename: `${baseName}.md`,
      mime_type: "text/markdown;charset=utf-8",
      content,
      encoding: "utf8"
    };
  }

  async exportProjectWeeklyReports(
    projectId: string,
    options: { format?: WeeklyImportFormat; weekStart?: string; knowledgeFrom?: string; knowledgeTo?: string } = {}
  ): Promise<WeeklyReportExport> {
    const project = this.getProject(projectId);
    if (!project) throw new Error(`project not found: ${projectId}`);
    if ((options.format ?? "markdown") !== "markdown") {
      throw new Error("project weekly export currently supports markdown only");
    }

    const reports = this.listWeeklyReports({
      project: project.name,
      weekStart: options.weekStart,
      knowledgeFrom: options.knowledgeFrom,
      knowledgeTo: options.knowledgeTo,
      limit: 500
    });
    const content = buildProjectWeeklyMarkdownExport(project.name, reports);
    const suffix = options.weekStart ? options.weekStart : toDateInputValue(startOfLocalDay(new Date()));

    return {
      filename: `${slugify(project.name)}-weekly-${suffix}.md`,
      mime_type: "text/markdown;charset=utf-8",
      content,
      encoding: "utf8",
      report_count: reports.length
    };
  }

  listProjectAccessTokens(projectId: string): ProjectAccessToken[] {
    const rows = this.db
      .prepare(
        `SELECT pat.*, p.name AS project_name
          FROM project_access_tokens pat
          JOIN projects p ON p.id = pat.project_id
          WHERE pat.project_id = ?
          ORDER BY pat.created_at DESC`
      )
      .all(projectId) as ProjectAccessTokenRow[];
    return rows.map(hydrateProjectAccessToken);
  }

  createProjectAccessToken(projectId: string, input: ProjectAccessTokenInput = {}): ProjectAccessTokenCreated {
    const project = this.getProject(projectId);
    if (!project) throw new Error(`project not found: ${projectId}`);
    const now = new Date().toISOString();
    const token = `spa_${randomBytes(32).toString("hex")}`;
    const scopes = normalizeProjectAccessScopes(input.scopes);
    const accessToken: ProjectAccessToken = {
      id: randomUUID(),
      created_at: now,
      updated_at: now,
      project_id: project.id,
      project_name: project.name,
      name: input.name?.trim() || "Project access token",
      token_prefix: token.slice(0, 12),
      scopes,
      expires_at: input.expires_at?.trim() || undefined
    };

    this.db
      .prepare(
        `INSERT INTO project_access_tokens (
          id, created_at, updated_at, project_id, name, token_hash, token_prefix, scopes_json,
          expires_at, last_used_at, revoked_at
        ) VALUES (
          @id, @created_at, @updated_at, @project_id, @name, @token_hash, @token_prefix, @scopes_json,
          @expires_at, NULL, NULL
        )`
      )
      .run({
        ...accessToken,
        token_hash: hashToken(token),
        scopes_json: JSON.stringify(scopes),
        expires_at: accessToken.expires_at ?? null
      });

    return {
      access_token: accessToken,
      token
    };
  }

  revokeProjectAccessToken(projectId: string, tokenId: string): ProjectAccessToken {
    const token = this.listProjectAccessTokens(projectId).find((item) => item.id === tokenId);
    if (!token) throw new Error(`project access token not found: ${tokenId}`);
    this.db
      .prepare("UPDATE project_access_tokens SET revoked_at = ?, updated_at = ? WHERE id = ? AND project_id = ?")
      .run(new Date().toISOString(), new Date().toISOString(), tokenId, projectId);
    return this.listProjectAccessTokens(projectId).find((item) => item.id === tokenId) as ProjectAccessToken;
  }

  getTelegramIntegrationConfig(): TelegramIntegrationPublicConfig {
    const config = this.getTelegramIntegrationInternalConfig();
    return {
      ...config,
      bot_token: maskApiKey(config.bot_token),
      configured: Boolean(config.bot_token.trim())
    };
  }

  getTelegramIntegrationInternalConfig(): TelegramIntegrationConfig {
    const row = this.db.prepare("SELECT * FROM telegram_config WHERE id = 'default'").get() as TelegramConfigRow | undefined;
    return hydrateTelegramConfig(row, this.listTelegramPairedChats());
  }

  updateTelegramIntegrationConfig(patch: TelegramIntegrationPatch): TelegramIntegrationPublicConfig {
    const existing = this.getTelegramIntegrationInternalConfig();
    const now = new Date().toISOString();
    const nextToken = normalizeSecretPatch(patch.bot_token, existing.bot_token);
    const tokenChanged = nextToken !== existing.bot_token;
    const next: TelegramIntegrationConfig = {
      ...existing,
      enabled: patch.enabled ?? existing.enabled,
      bot_token: nextToken,
      bot_id: tokenChanged ? undefined : existing.bot_id,
      bot_username: tokenChanged ? undefined : existing.bot_username,
      bot_first_name: tokenChanged ? undefined : existing.bot_first_name,
      poll_interval_ms: clampInteger(patch.poll_interval_ms ?? existing.poll_interval_ms, 60_000, 60 * 60_000),
      long_poll_timeout_sec: clampInteger(patch.long_poll_timeout_sec ?? existing.long_poll_timeout_sec, 1, 50),
      auto_ack: patch.auto_ack ?? existing.auto_ack,
      last_error: tokenChanged ? undefined : existing.last_error,
      webhook_url: tokenChanged ? undefined : existing.webhook_url
    };

    this.saveTelegramConfig(next, now);
    return this.getTelegramIntegrationConfig();
  }

  setTelegramBotIdentity(identity: TelegramBotIdentity, webhookUrl?: string): TelegramIntegrationPublicConfig {
    const config = this.getTelegramIntegrationInternalConfig();
    this.saveTelegramConfig(
      {
        ...config,
        bot_id: identity.id,
        bot_username: identity.username,
        bot_first_name: identity.first_name,
        webhook_url: webhookUrl?.trim() || undefined,
        last_error: undefined
      },
      new Date().toISOString()
    );
    return this.getTelegramIntegrationConfig();
  }

  updateTelegramSyncState(patch: {
    last_update_id?: number;
    last_sync_at?: string;
    last_received_at?: string;
    last_error?: string;
    webhook_url?: string | null;
  }): TelegramIntegrationPublicConfig {
    const config = this.getTelegramIntegrationInternalConfig();
    this.saveTelegramConfig(
      {
        ...config,
        last_update_id: patch.last_update_id ?? config.last_update_id,
        last_sync_at: patch.last_sync_at ?? config.last_sync_at,
        last_received_at: patch.last_received_at ?? config.last_received_at,
        last_error: patch.last_error,
        webhook_url: patch.webhook_url === null ? undefined : patch.webhook_url ?? config.webhook_url
      },
      new Date().toISOString()
    );
    return this.getTelegramIntegrationConfig();
  }

  acquireConnectorRuntimeLock(
    key: string,
    ownerId: string,
    ttlMs: number,
    metadata: Record<string, unknown> = {}
  ): boolean {
    const now = new Date();
    const nowIso = now.toISOString();
    const expiresAt = new Date(now.getTime() + ttlMs).toISOString();
    const transaction = this.db.transaction(() => {
      const existing = this.db
        .prepare("SELECT * FROM connector_runtime_locks WHERE key = ?")
        .get(key) as ConnectorRuntimeLockRow | undefined;
      if (existing && existing.owner_id !== ownerId && Date.parse(existing.expires_at) > now.getTime()) {
        return false;
      }
      this.db
        .prepare(
          `INSERT INTO connector_runtime_locks (key, owner_id, acquired_at, expires_at, metadata_json)
           VALUES (@key, @owner_id, @acquired_at, @expires_at, @metadata_json)
           ON CONFLICT(key) DO UPDATE SET
             owner_id = excluded.owner_id,
             acquired_at = excluded.acquired_at,
             expires_at = excluded.expires_at,
             metadata_json = excluded.metadata_json`
        )
        .run({
          key,
          owner_id: ownerId,
          acquired_at: nowIso,
          expires_at: expiresAt,
          metadata_json: JSON.stringify(metadata)
        });
      return true;
    });
    return transaction() as boolean;
  }

  refreshConnectorRuntimeLock(key: string, ownerId: string, ttlMs: number): boolean {
    const now = new Date();
    const result = this.db
      .prepare("UPDATE connector_runtime_locks SET expires_at = ? WHERE key = ? AND owner_id = ?")
      .run(new Date(now.getTime() + ttlMs).toISOString(), key, ownerId);
    return result.changes > 0;
  }

  releaseConnectorRuntimeLock(key: string, ownerId: string): void {
    this.db.prepare("DELETE FROM connector_runtime_locks WHERE key = ? AND owner_id = ?").run(key, ownerId);
  }

  createTelegramPairingCode(ttlMs = 10 * 60 * 1000): TelegramPairingCode {
    const now = new Date();
    const code = randomBytes(3).toString("hex").toUpperCase();
    const pairing: TelegramPairingCode = {
      code,
      expires_at: new Date(now.getTime() + ttlMs).toISOString()
    };
    this.db
      .prepare(
        `INSERT INTO telegram_pairing_codes (code, created_at, expires_at, used_at)
          VALUES (@code, @created_at, @expires_at, NULL)`
      )
      .run({ ...pairing, created_at: now.toISOString() });
    return pairing;
  }

  consumeTelegramPairingCode(code: string): boolean {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return false;
    const now = new Date().toISOString();
    const row = this.db
      .prepare("SELECT code FROM telegram_pairing_codes WHERE code = ? AND used_at IS NULL AND expires_at > ?")
      .get(normalized, now) as { code: string } | undefined;
    if (!row) return false;
    this.db.prepare("UPDATE telegram_pairing_codes SET used_at = ? WHERE code = ?").run(now, normalized);
    return true;
  }

  pairTelegramChat(input: {
    chat_id: string;
    chat_type: string;
    user_id?: string;
    username?: string;
    display_name?: string;
  }): TelegramPairedChat {
    const now = new Date().toISOString();
    const chat: TelegramPairedChat = {
      chat_id: input.chat_id,
      chat_type: input.chat_type,
      user_id: input.user_id,
      username: input.username,
      display_name: input.display_name,
      paired_at: now,
      last_seen_at: now,
      enabled: true
    };
    this.db
      .prepare(
        `INSERT INTO telegram_paired_chats (
          chat_id, chat_type, user_id, username, display_name, paired_at, last_seen_at, enabled
        ) VALUES (
          @chat_id, @chat_type, @user_id, @username, @display_name, @paired_at, @last_seen_at, @enabled
        )
        ON CONFLICT(chat_id) DO UPDATE SET
          chat_type = excluded.chat_type,
          user_id = excluded.user_id,
          username = excluded.username,
          display_name = excluded.display_name,
          last_seen_at = excluded.last_seen_at,
          enabled = excluded.enabled`
      )
      .run({
        ...chat,
        user_id: chat.user_id ?? null,
        username: chat.username ?? null,
        display_name: chat.display_name ?? null,
        last_seen_at: chat.last_seen_at ?? null,
        enabled: chat.enabled ? 1 : 0
      });
    return chat;
  }

  listTelegramPairedChats(): TelegramPairedChat[] {
    const rows = this.db.prepare("SELECT * FROM telegram_paired_chats ORDER BY paired_at DESC").all() as TelegramPairedChatRow[];
    return rows.map(hydrateTelegramPairedChat);
  }

  isTelegramChatAllowed(chatId: string): boolean {
    const row = this.db
      .prepare("SELECT chat_id FROM telegram_paired_chats WHERE chat_id = ? AND enabled = 1")
      .get(chatId) as { chat_id: string } | undefined;
    return Boolean(row);
  }

  hasProcessedTelegramMessage(updateId: number, chatId?: string, messageId?: number): boolean {
    const row = this.db
      .prepare(
        `SELECT update_id FROM telegram_processed_updates
          WHERE update_id = @update_id
            OR (@chat_id IS NOT NULL AND @message_id IS NOT NULL AND chat_id = @chat_id AND message_id = @message_id)
          LIMIT 1`
      )
      .get({
        update_id: updateId,
        chat_id: chatId ?? null,
        message_id: messageId ?? null
      }) as { update_id: number } | undefined;
    return Boolean(row);
  }

  recordTelegramProcessedMessage(input: {
    update_id: number;
    chat_id?: string;
    message_id?: number;
    lead_id?: string;
  }): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO telegram_processed_updates (
          update_id, chat_id, message_id, lead_id, processed_at
        ) VALUES (
          @update_id, @chat_id, @message_id, @lead_id, @processed_at
        )`
      )
      .run({
        update_id: input.update_id,
        chat_id: input.chat_id ?? null,
        message_id: input.message_id ?? null,
        lead_id: input.lead_id ?? null,
        processed_at: new Date().toISOString()
      });
  }

  getQQBotIntegrationConfig(): QQBotIntegrationPublicConfig {
    const config = this.getQQBotIntegrationInternalConfig();
    return {
      ...config,
      app_secret: maskApiKey(config.app_secret),
      event_secret: maskApiKey(config.event_secret),
      relay_pull_secret: maskApiKey(config.relay_pull_secret),
      configured:
        config.mode === "team_relay"
          ? Boolean(config.relay_base_url.trim() && config.relay_route_key.trim())
          : Boolean(config.app_id.trim() && config.app_secret.trim()),
      relay_configured: Boolean(config.relay_base_url.trim() && config.relay_route_key.trim()),
      developer_configured: Boolean(config.app_id.trim() && config.app_secret.trim())
    };
  }

  getQQBotIntegrationInternalConfig(): QQBotIntegrationConfig {
    const row = this.db.prepare("SELECT * FROM qq_bot_config WHERE id = 'default'").get() as QQBotConfigRow | undefined;
    return hydrateQQBotConfig(row, this.listQQBotPairedConversations());
  }

  updateQQBotIntegrationConfig(patch: QQBotIntegrationPatch): QQBotIntegrationPublicConfig {
    const existing = this.getQQBotIntegrationInternalConfig();
    const now = new Date().toISOString();
    const nextAppId = patch.app_id !== undefined ? patch.app_id.trim() : existing.app_id;
    const nextSecret = normalizeSecretPatch(patch.app_secret, existing.app_secret);
    const nextEventSecret = normalizeSecretPatch(patch.event_secret, existing.event_secret);
    const nextRelayPullSecret = normalizeSecretPatch(patch.relay_pull_secret, existing.relay_pull_secret);
    const credentialChanged = nextAppId !== existing.app_id || nextSecret !== existing.app_secret;
    const next: QQBotIntegrationConfig = {
      ...existing,
      enabled: patch.enabled ?? existing.enabled,
      mode: patch.mode ?? existing.mode,
      app_id: nextAppId,
      app_secret: nextSecret,
      event_secret: nextEventSecret,
      relay_base_url: patch.relay_base_url !== undefined ? patch.relay_base_url.trim() : existing.relay_base_url,
      relay_route_key: patch.relay_route_key !== undefined ? patch.relay_route_key.trim() : existing.relay_route_key,
      relay_pull_secret: nextRelayPullSecret,
      relay_poll_interval_ms: clampInteger(patch.relay_poll_interval_ms ?? existing.relay_poll_interval_ms, 60_000, 60 * 60_000),
      sandbox: patch.sandbox ?? existing.sandbox,
      auto_ack: patch.auto_ack ?? existing.auto_ack,
      require_pairing: patch.require_pairing ?? existing.require_pairing,
      last_token_expires_at: credentialChanged ? undefined : existing.last_token_expires_at,
      last_error: credentialChanged ? undefined : existing.last_error
    };

    this.saveQQBotConfig(next, now);
    return this.getQQBotIntegrationConfig();
  }

  updateQQBotRuntimeState(patch: {
    last_token_expires_at?: string;
    last_event_at?: string;
    last_relay_sync_at?: string;
    last_relay_error?: string;
    last_error?: string;
  }): QQBotIntegrationPublicConfig {
    const config = this.getQQBotIntegrationInternalConfig();
    this.saveQQBotConfig(
      {
        ...config,
        last_token_expires_at: patch.last_token_expires_at ?? config.last_token_expires_at,
        last_event_at: patch.last_event_at ?? config.last_event_at,
        last_relay_sync_at: patch.last_relay_sync_at ?? config.last_relay_sync_at,
        last_relay_error: patch.last_relay_error,
        last_error: patch.last_error
      },
      new Date().toISOString()
    );
    return this.getQQBotIntegrationConfig();
  }

  createQQBotPairingCode(ttlMs = 10 * 60 * 1000): QQBotPairingCode {
    const now = new Date();
    const code = randomBytes(3).toString("hex").toUpperCase();
    const pairing: QQBotPairingCode = {
      code,
      expires_at: new Date(now.getTime() + ttlMs).toISOString()
    };
    this.db
      .prepare(
        `INSERT INTO qq_bot_pairing_codes (code, created_at, expires_at, used_at)
          VALUES (@code, @created_at, @expires_at, NULL)`
      )
      .run({ ...pairing, created_at: now.toISOString() });
    return pairing;
  }

  consumeQQBotPairingCode(code: string): boolean {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return false;
    const now = new Date().toISOString();
    const row = this.db
      .prepare("SELECT code FROM qq_bot_pairing_codes WHERE code = ? AND used_at IS NULL AND expires_at > ?")
      .get(normalized, now) as { code: string } | undefined;
    if (!row) return false;
    this.db.prepare("UPDATE qq_bot_pairing_codes SET used_at = ? WHERE code = ?").run(now, normalized);
    return true;
  }

  pairQQBotConversation(input: {
    conversation_id: string;
    conversation_type: string;
    guild_id?: string;
    channel_id?: string;
    group_id?: string;
    user_id?: string;
    display_name?: string;
  }): QQBotPairedConversation {
    const now = new Date().toISOString();
    const conversation: QQBotPairedConversation = {
      conversation_id: input.conversation_id,
      conversation_type: input.conversation_type,
      guild_id: input.guild_id,
      channel_id: input.channel_id,
      group_id: input.group_id,
      user_id: input.user_id,
      display_name: input.display_name,
      paired_at: now,
      last_seen_at: now,
      enabled: true
    };
    this.db
      .prepare(
        `INSERT INTO qq_bot_paired_conversations (
          conversation_id, conversation_type, guild_id, channel_id, group_id, user_id,
          display_name, paired_at, last_seen_at, enabled
        ) VALUES (
          @conversation_id, @conversation_type, @guild_id, @channel_id, @group_id, @user_id,
          @display_name, @paired_at, @last_seen_at, @enabled
        )
        ON CONFLICT(conversation_id) DO UPDATE SET
          conversation_type = excluded.conversation_type,
          guild_id = excluded.guild_id,
          channel_id = excluded.channel_id,
          group_id = excluded.group_id,
          user_id = excluded.user_id,
          display_name = excluded.display_name,
          last_seen_at = excluded.last_seen_at,
          enabled = excluded.enabled`
      )
      .run({
        ...conversation,
        guild_id: conversation.guild_id ?? null,
        channel_id: conversation.channel_id ?? null,
        group_id: conversation.group_id ?? null,
        user_id: conversation.user_id ?? null,
        display_name: conversation.display_name ?? null,
        last_seen_at: conversation.last_seen_at ?? null,
        enabled: conversation.enabled ? 1 : 0
      });
    return conversation;
  }

  listQQBotPairedConversations(): QQBotPairedConversation[] {
    const rows = this.db
      .prepare("SELECT * FROM qq_bot_paired_conversations ORDER BY paired_at DESC")
      .all() as QQBotPairedConversationRow[];
    return rows.map(hydrateQQBotPairedConversation);
  }

  isQQBotConversationAllowed(conversationId: string): boolean {
    const row = this.db
      .prepare("SELECT conversation_id FROM qq_bot_paired_conversations WHERE conversation_id = ? AND enabled = 1")
      .get(conversationId) as { conversation_id: string } | undefined;
    return Boolean(row);
  }

  hasProcessedQQBotEvent(eventId: string, conversationId?: string, messageId?: string): boolean {
    const row = this.db
      .prepare(
        `SELECT event_id FROM qq_bot_processed_events
          WHERE event_id = @event_id
            OR (@conversation_id IS NOT NULL AND @message_id IS NOT NULL AND conversation_id = @conversation_id AND message_id = @message_id)
          LIMIT 1`
      )
      .get({
        event_id: eventId,
        conversation_id: conversationId ?? null,
        message_id: messageId ?? null
      }) as { event_id: string } | undefined;
    return Boolean(row);
  }

  recordQQBotProcessedEvent(input: {
    event_id: string;
    conversation_id?: string;
    message_id?: string;
    lead_id?: string;
  }): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO qq_bot_processed_events (
          event_id, conversation_id, message_id, lead_id, processed_at
        ) VALUES (
          @event_id, @conversation_id, @message_id, @lead_id, @processed_at
        )`
      )
      .run({
        event_id: input.event_id,
        conversation_id: input.conversation_id ?? null,
        message_id: input.message_id ?? null,
        lead_id: input.lead_id ?? null,
        processed_at: new Date().toISOString()
      });
  }

  getSeaTalkLaterIntegrationConfig(): SeaTalkLaterIntegrationPublicConfig {
    const config = this.getSeaTalkLaterIntegrationInternalConfig();
    return {
      ...config,
      configured: Boolean(
        config.seatalk_dir.trim() &&
          config.chrome_path.trim() &&
          fs.existsSync(path.join(expandHomePath(config.seatalk_dir), "IndexedDB/https_web.haiserve.com_0.indexeddb.leveldb")) &&
          fs.existsSync(expandHomePath(config.chrome_path))
      )
    };
  }

  getSeaTalkLaterIntegrationInternalConfig(): SeaTalkLaterIntegrationConfig {
    const row = this.db.prepare("SELECT * FROM seatalk_later_config WHERE id = 'default'").get() as SeaTalkLaterConfigRow | undefined;
    return hydrateSeaTalkLaterConfig(row);
  }

  updateSeaTalkLaterIntegrationConfig(patch: SeaTalkLaterIntegrationPatch): SeaTalkLaterIntegrationPublicConfig {
    const existing = this.getSeaTalkLaterIntegrationInternalConfig();
    const next: SeaTalkLaterIntegrationConfig = {
      ...existing,
      enabled: patch.enabled ?? existing.enabled,
      seatalk_dir: normalizePathPatch(patch.seatalk_dir, existing.seatalk_dir),
      seatalk_app: normalizePathPatch(patch.seatalk_app, existing.seatalk_app),
      chrome_path: normalizePathPatch(patch.chrome_path, existing.chrome_path),
      sqlite_helper_path: normalizePathPatch(patch.sqlite_helper_path, existing.sqlite_helper_path),
      poll_interval_ms: clampInteger(patch.poll_interval_ms ?? existing.poll_interval_ms, 15 * 60_000, 24 * 60 * 60_000),
      import_existing: patch.import_existing ?? existing.import_existing,
      allow_ref_only_leads: patch.allow_ref_only_leads ?? existing.allow_ref_only_leads,
      self_chat_enabled: patch.self_chat_enabled ?? existing.self_chat_enabled,
      self_chat_conversation_id: normalizeOptionalStringPatch(patch.self_chat_conversation_id, existing.self_chat_conversation_id),
      self_chat_conversation_name: normalizeOptionalStringPatch(patch.self_chat_conversation_name, existing.self_chat_conversation_name),
      self_chat_user_id: normalizeOptionalStringPatch(patch.self_chat_user_id, existing.self_chat_user_id),
      self_chat_user_email: normalizeOptionalStringPatch(patch.self_chat_user_email, existing.self_chat_user_email)
    };

    this.saveSeaTalkLaterConfig(next, new Date().toISOString());
    return this.getSeaTalkLaterIntegrationConfig();
  }

  updateSeaTalkLaterSyncState(patch: {
    initialized_at?: string;
    last_sync_at?: string;
    last_success_at?: string;
    last_error?: string;
    last_warning?: string;
    last_duration_ms?: number;
    last_refs_count?: number;
    last_created_count?: number;
    consecutive_failures?: number;
    last_source_fingerprint?: string;
  }): SeaTalkLaterIntegrationPublicConfig {
    const config = this.getSeaTalkLaterIntegrationInternalConfig();
    this.saveSeaTalkLaterConfig(
      {
        ...config,
        initialized_at: patch.initialized_at ?? config.initialized_at,
        last_sync_at: patch.last_sync_at ?? config.last_sync_at,
        last_success_at: patch.last_success_at ?? config.last_success_at,
        last_error: patch.last_error,
        last_warning: patch.last_warning,
        last_duration_ms: patch.last_duration_ms ?? config.last_duration_ms,
        last_refs_count: patch.last_refs_count ?? config.last_refs_count,
        last_created_count: patch.last_created_count ?? config.last_created_count,
        consecutive_failures: patch.consecutive_failures ?? config.consecutive_failures,
        last_source_fingerprint: patch.last_source_fingerprint ?? config.last_source_fingerprint
      },
      new Date().toISOString()
    );
    return this.getSeaTalkLaterIntegrationConfig();
  }

  recordSeaTalkSelfChatEvent(patch: { last_event_at?: string; last_error?: string }): SeaTalkLaterIntegrationPublicConfig {
    const config = this.getSeaTalkLaterIntegrationInternalConfig();
    this.saveSeaTalkLaterConfig(
      {
        ...config,
        self_chat_last_event_at: patch.last_event_at ?? config.self_chat_last_event_at,
        self_chat_last_error: patch.last_error
      },
      new Date().toISOString()
    );
    return this.getSeaTalkLaterIntegrationConfig();
  }

  getObsidianIntegrationConfig(): ObsidianIntegrationPublicConfig {
    const config = this.getObsidianIntegrationInternalConfig();
    const vaultPath = expandHomePath(config.vault_path);
    return {
      ...config,
      vault_path: vaultPath,
      configured: Boolean(vaultPath.trim() && fs.existsSync(vaultPath) && fs.statSync(vaultPath).isDirectory())
    };
  }

  getObsidianIntegrationInternalConfig(): ObsidianIntegrationConfig {
    const row = this.db.prepare("SELECT * FROM obsidian_config WHERE id = 'default'").get() as ObsidianConfigRow | undefined;
    return hydrateObsidianConfig(row);
  }

  updateObsidianIntegrationConfig(patch: ObsidianIntegrationPatch): ObsidianIntegrationPublicConfig {
    const existing = this.getObsidianIntegrationInternalConfig();
    const nextVaultPath = normalizePathPatch(patch.vault_path, existing.vault_path);
    const vaultChanged = nextVaultPath !== existing.vault_path;
    const importExistingTurnedOn = patch.import_existing === true && !existing.import_existing;
    const next: ObsidianIntegrationConfig = {
      ...existing,
      enabled: patch.enabled ?? existing.enabled,
      vault_path: nextVaultPath,
      poll_interval_ms: clampInteger(patch.poll_interval_ms ?? existing.poll_interval_ms, 60_000, 24 * 60 * 60_000),
      import_existing: patch.import_existing ?? existing.import_existing,
      initialized_at: vaultChanged || importExistingTurnedOn ? undefined : existing.initialized_at,
      last_scan_cursor: vaultChanged || importExistingTurnedOn ? undefined : existing.last_scan_cursor,
      last_error: vaultChanged ? undefined : existing.last_error,
      last_warning: vaultChanged || importExistingTurnedOn ? undefined : existing.last_warning
    };

    this.saveObsidianConfig(next, new Date().toISOString());
    return this.getObsidianIntegrationConfig();
  }

  updateObsidianSyncState(patch: {
    initialized_at?: string;
    last_sync_at?: string;
    last_success_at?: string;
    last_error?: string;
    last_warning?: string;
    last_duration_ms?: number;
    last_files_seen?: number;
    last_created_count?: number;
    last_skipped_count?: number;
    consecutive_failures?: number;
    last_scan_cursor?: string;
  }): ObsidianIntegrationPublicConfig {
    const config = this.getObsidianIntegrationInternalConfig();
    this.saveObsidianConfig(
      {
        ...config,
        initialized_at: patch.initialized_at ?? config.initialized_at,
        last_sync_at: patch.last_sync_at ?? config.last_sync_at,
        last_success_at: patch.last_success_at ?? config.last_success_at,
        last_error: patch.last_error,
        last_warning: patch.last_warning,
        last_duration_ms: patch.last_duration_ms ?? config.last_duration_ms,
        last_files_seen: patch.last_files_seen ?? config.last_files_seen,
        last_created_count: patch.last_created_count ?? config.last_created_count,
        last_skipped_count: patch.last_skipped_count ?? config.last_skipped_count,
        consecutive_failures: patch.consecutive_failures ?? config.consecutive_failures,
        last_scan_cursor: patch.last_scan_cursor ?? config.last_scan_cursor
      },
      new Date().toISOString()
    );
    return this.getObsidianIntegrationConfig();
  }

  getSeaTalkLaterItem(dedupeKey: string): SeaTalkLaterStoredItem | undefined {
    const row = this.db.prepare("SELECT * FROM seatalk_later_items WHERE dedupe_key = ?").get(dedupeKey) as SeaTalkLaterItemRow | undefined;
    if (!row) return undefined;
    return {
      dedupe_key: row.dedupe_key,
      lead_id: row.lead_id ?? undefined,
      status: row.status,
      first_seen_at: row.first_seen_at,
      last_seen_at: row.last_seen_at
    };
  }

  upsertSeaTalkLaterItem(input: {
    dedupe_key: string;
    user_id?: string;
    chat_type?: string;
    chat_id?: string;
    message_id?: string;
    later_version?: string;
    sequence?: string;
    lead_id?: string;
    status: string;
  }): SeaTalkLaterStoredItem {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO seatalk_later_items (
          dedupe_key, created_at, updated_at, user_id, chat_type, chat_id, message_id,
          later_version, sequence, lead_id, status, first_seen_at, last_seen_at
        ) VALUES (
          @dedupe_key, @created_at, @updated_at, @user_id, @chat_type, @chat_id, @message_id,
          @later_version, @sequence, @lead_id, @status, @first_seen_at, @last_seen_at
        )
        ON CONFLICT(dedupe_key) DO UPDATE SET
          updated_at = excluded.updated_at,
          user_id = COALESCE(excluded.user_id, seatalk_later_items.user_id),
          chat_type = COALESCE(excluded.chat_type, seatalk_later_items.chat_type),
          chat_id = COALESCE(excluded.chat_id, seatalk_later_items.chat_id),
          message_id = COALESCE(excluded.message_id, seatalk_later_items.message_id),
          later_version = COALESCE(excluded.later_version, seatalk_later_items.later_version),
          sequence = COALESCE(excluded.sequence, seatalk_later_items.sequence),
          lead_id = COALESCE(excluded.lead_id, seatalk_later_items.lead_id),
          status = excluded.status,
          last_seen_at = excluded.last_seen_at`
      )
      .run({
        ...input,
        created_at: now,
        updated_at: now,
        user_id: input.user_id ?? null,
        chat_type: input.chat_type ?? null,
        chat_id: input.chat_id ?? null,
        message_id: input.message_id ?? null,
        later_version: input.later_version ?? null,
        sequence: input.sequence ?? null,
        lead_id: input.lead_id ?? null,
        first_seen_at: now,
        last_seen_at: now
    });
    return this.getSeaTalkLaterItem(input.dedupe_key) as SeaTalkLaterStoredItem;
  }

  listSeaTalkSubscriptions(kind?: SeaTalkSubscriptionKind): SeaTalkSubscription[] {
    const normalizedKind = kind ? normalizeSeaTalkSubscriptionKind(kind) : undefined;
    const rows = normalizedKind
      ? (this.db
          .prepare("SELECT * FROM seatalk_subscriptions WHERE kind = ? ORDER BY updated_at DESC, created_at DESC")
          .all(normalizedKind) as SeaTalkSubscriptionRow[])
      : (this.db.prepare("SELECT * FROM seatalk_subscriptions ORDER BY updated_at DESC, created_at DESC").all() as SeaTalkSubscriptionRow[]);
    return rows.map(hydrateSeaTalkSubscription);
  }

  getSeaTalkSubscription(id: string): SeaTalkSubscription | undefined {
    const row = this.db.prepare("SELECT * FROM seatalk_subscriptions WHERE id = ?").get(id) as SeaTalkSubscriptionRow | undefined;
    return row ? hydrateSeaTalkSubscription(row) : undefined;
  }

  createSeaTalkSubscription(input: SeaTalkSubscriptionInput): SeaTalkSubscription {
    const now = new Date().toISOString();
    const subscription = normalizeSeaTalkSubscriptionInput(input, now);
    this.db
      .prepare(
        `INSERT INTO seatalk_subscriptions (
          id, created_at, updated_at, kind, enabled, name, workspace_id, conversation_id,
          conversation_name, bot_id, bot_name, secret, route_mode, capture_mode,
          keywords_json, project, topics_json, last_event_at, last_error
        ) VALUES (
          @id, @created_at, @updated_at, @kind, @enabled, @name, @workspace_id, @conversation_id,
          @conversation_name, @bot_id, @bot_name, @secret, @route_mode, @capture_mode,
          @keywords_json, @project, @topics_json, @last_event_at, @last_error
        )`
      )
      .run(serializeSeaTalkSubscription(subscription));
    return this.getSeaTalkSubscription(subscription.id) as SeaTalkSubscription;
  }

  updateSeaTalkSubscription(id: string, patch: SeaTalkSubscriptionPatch): SeaTalkSubscription {
    const existing = this.getSeaTalkSubscription(id);
    if (!existing) {
      throw new Error(`seatalk subscription not found: ${id}`);
    }
    const now = new Date().toISOString();
    const next: SeaTalkSubscription = {
      ...existing,
      updated_at: now,
      enabled: patch.enabled ?? existing.enabled,
      name: normalizeOptionalStringPatch(patch.name, existing.name) ?? existing.name,
      workspace_id: normalizeOptionalStringPatch(patch.workspace_id, existing.workspace_id),
      conversation_id: normalizeOptionalStringPatch(patch.conversation_id, existing.conversation_id),
      conversation_name: normalizeOptionalStringPatch(patch.conversation_name, existing.conversation_name),
      bot_id: normalizeOptionalStringPatch(patch.bot_id, existing.bot_id),
      bot_name: normalizeOptionalStringPatch(patch.bot_name, existing.bot_name),
      secret: normalizeOptionalStringPatch(patch.secret, existing.secret),
      route_mode: normalizeInboundRouteModeValue(patch.route_mode ?? existing.route_mode),
      capture_mode: normalizeSeaTalkSubscriptionCaptureMode(patch.capture_mode ?? existing.capture_mode),
      keywords: patch.keywords === undefined ? existing.keywords : normalizeStringList(patch.keywords),
      project: normalizeOptionalStringPatch(patch.project, existing.project),
      topics: patch.topics === undefined ? existing.topics : normalizeStringList(patch.topics)
    };
    this.saveSeaTalkSubscription(next);
    return this.getSeaTalkSubscription(id) as SeaTalkSubscription;
  }

  deleteSeaTalkSubscription(id: string): boolean {
    const result = this.db.prepare("DELETE FROM seatalk_subscriptions WHERE id = ?").run(id);
    return result.changes > 0;
  }

  recordSeaTalkSubscriptionEvent(id: string, patch: { last_event_at?: string; last_error?: string }): SeaTalkSubscription | undefined {
    const existing = this.getSeaTalkSubscription(id);
    if (!existing) return undefined;
    const next: SeaTalkSubscription = {
      ...existing,
      updated_at: new Date().toISOString(),
      last_event_at: patch.last_event_at ?? existing.last_event_at,
      last_error: patch.last_error
    };
    this.saveSeaTalkSubscription(next);
    return this.getSeaTalkSubscription(id);
  }

  listBrainSouls(): BrainSoulRecord[] {
    return (this.db.prepare("SELECT * FROM brain_souls ORDER BY source, name").all() as BrainSoulRow[]).map(hydrateBrainSoul);
  }

  listBrainSkills(): BrainSkillManifest[] {
    return (this.db.prepare("SELECT * FROM brain_skills ORDER BY kind, name").all() as BrainSkillRow[]).map(hydrateBrainSkill);
  }

  listBrainAgents(): BrainAgentRecord[] {
    return (this.db.prepare("SELECT * FROM brain_agents ORDER BY built_in DESC, updated_at DESC").all() as BrainAgentRow[]).map(
      hydrateBrainAgent
    );
  }

  getBrainAgent(id: string): BrainAgentRecord | undefined {
    const row = this.db.prepare("SELECT * FROM brain_agents WHERE id = ?").get(id) as BrainAgentRow | undefined;
    return row ? hydrateBrainAgent(row) : undefined;
  }

  saveBrainAgent(input: {
    id?: string;
    name: string;
    description?: string;
    icon?: string;
    runtime_id: string;
    model_id?: string;
    soul_id: string;
    instructions: string;
    skill_ids: string[];
    context_scope: BrainAgentRecord["contextScope"];
    run_policy: BrainAgentRecord["runPolicy"];
    enabled: boolean;
  }): BrainAgentRecord {
    const now = new Date().toISOString();
    const agent: BrainAgentRecord = {
      id: input.id ?? randomUUID(),
      name: input.name.trim(),
      description: input.description?.trim(),
      icon: input.icon?.trim(),
      visibility: "personal",
      runtimeId: input.runtime_id,
      modelId: input.model_id,
      soulId: input.soul_id,
      instructions: input.instructions,
      skillIds: input.skill_ids,
      contextScope: input.context_scope,
      runPolicy: input.run_policy,
      enabled: input.enabled,
      builtIn: false,
      createdAt: now,
      updatedAt: now
    };
    this.insertBrainAgent(agent);
    return agent;
  }

  saveBrainPromptCompilePlan(input: {
    agent_id: string;
    runtime_id: string;
    model_id?: string;
    layers: BrainPromptCompileLayer[];
    warnings: BrainPromptCompileWarning[];
    fingerprint: string;
  }): BrainPromptCompilePlan {
    const plan: BrainPromptCompilePlan = {
      id: randomUUID(),
      agentId: input.agent_id,
      runtimeId: input.runtime_id,
      modelId: input.model_id,
      layers: input.layers,
      warnings: input.warnings,
      fingerprint: input.fingerprint,
      createdAt: new Date().toISOString()
    };
    this.db
      .prepare(
        `INSERT INTO brain_prompt_compile_plans (id, agent_id, runtime_id, model_id, layers_json, warnings_json, fingerprint, created_at)
         VALUES (@id, @agent_id, @runtime_id, @model_id, @layers_json, @warnings_json, @fingerprint, @created_at)`
      )
      .run({
        id: plan.id,
        agent_id: plan.agentId,
        runtime_id: plan.runtimeId,
        model_id: plan.modelId ?? null,
        layers_json: JSON.stringify(plan.layers),
        warnings_json: JSON.stringify(plan.warnings),
        fingerprint: plan.fingerprint,
        created_at: plan.createdAt
      });
    return plan;
  }

  listBrainPromptCompilePlans(filters: { agent_id?: string } = {}): BrainPromptCompilePlan[] {
    const rows = filters.agent_id
      ? (this.db
          .prepare("SELECT * FROM brain_prompt_compile_plans WHERE agent_id = ? ORDER BY created_at DESC")
          .all(filters.agent_id) as BrainPromptCompilePlanRow[])
      : (this.db.prepare("SELECT * FROM brain_prompt_compile_plans ORDER BY created_at DESC").all() as BrainPromptCompilePlanRow[]);
    return rows.map(hydrateBrainPromptCompilePlan);
  }

  createBrainAgentRun(input: {
    agent_id: string;
    runtime_id: string;
    model_id?: string;
    skill_ids: string[];
    prompt_compile_plan_id: string;
    prompt_fingerprint: string;
    task_job_id?: string;
    status: BrainAgentRunRecord["status"];
    error_code?: string;
    error_message?: string;
  }): BrainAgentRunRecord {
    const now = new Date().toISOString();
    const run: BrainAgentRunRecord = {
      id: randomUUID(),
      agentId: input.agent_id,
      runtimeId: input.runtime_id,
      modelId: input.model_id,
      skillIds: input.skill_ids,
      promptCompilePlanId: input.prompt_compile_plan_id,
      promptFingerprint: input.prompt_fingerprint,
      taskJobId: input.task_job_id,
      status: input.status,
      errorCode: input.error_code,
      errorMessage: input.error_message,
      createdAt: now,
      updatedAt: now
    };
    this.db
      .prepare(
        `INSERT INTO brain_agent_runs (
          id, agent_id, runtime_id, model_id, skill_ids_json, prompt_compile_plan_id,
          prompt_fingerprint, task_job_id, status, error_code, error_message, created_at, updated_at
        ) VALUES (
          @id, @agent_id, @runtime_id, @model_id, @skill_ids_json, @prompt_compile_plan_id,
          @prompt_fingerprint, @task_job_id, @status, @error_code, @error_message, @created_at, @updated_at
        )`
      )
      .run({
        id: run.id,
        agent_id: run.agentId,
        runtime_id: run.runtimeId,
        model_id: run.modelId ?? null,
        skill_ids_json: JSON.stringify(run.skillIds),
        prompt_compile_plan_id: run.promptCompilePlanId,
        prompt_fingerprint: run.promptFingerprint,
        task_job_id: run.taskJobId ?? null,
        status: run.status,
        error_code: run.errorCode ?? null,
        error_message: run.errorMessage ?? null,
        created_at: run.createdAt,
        updated_at: run.updatedAt
      });
    return run;
  }

  listBrainAgentRuns(filters: { agent_id?: string; runtime_id?: string } = {}): BrainAgentRunRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM brain_agent_runs
         WHERE (@agent_id IS NULL OR agent_id = @agent_id)
           AND (@runtime_id IS NULL OR runtime_id = @runtime_id)
         ORDER BY created_at DESC`
      )
      .all({ agent_id: filters.agent_id ?? null, runtime_id: filters.runtime_id ?? null }) as BrainAgentRunRow[];
    return rows.map(hydrateBrainAgentRun);
  }

  getBrainConfig(): BrainConfigResponse {
    return {
      providers: this.readBrainProviders(true),
      vision_providers: this.readBrainVisionProviders(true)
    };
  }

  updateBrainConfig(patches: Partial<Record<BrainProvider, BrainLlmProviderPatch>>): BrainConfigResponse {
    const now = new Date().toISOString();
    const save = this.db.prepare(
      `INSERT INTO brain_llm_providers (
        provider, base_url, api_key, model, temperature, max_tokens, enabled, created_at, updated_at
      ) VALUES (
        @provider, @base_url, @api_key, @model, @temperature, @max_tokens, @enabled, @created_at, @updated_at
      )
      ON CONFLICT(provider) DO UPDATE SET
        base_url = excluded.base_url,
        api_key = excluded.api_key,
        model = excluded.model,
        temperature = excluded.temperature,
        max_tokens = excluded.max_tokens,
        enabled = excluded.enabled,
        updated_at = excluded.updated_at`
    );

    const transaction = this.db.transaction(() => {
      for (const provider of brainProviderTypes) {
        const patch = patches[provider];
        if (!patch) continue;

        const existing = this.getBrainProviderConfig(provider);
        const next: BrainLlmProviderConfig = {
          provider,
          base_url: patch.base_url === undefined ? existing.base_url : patch.base_url.trim(),
          api_key: normalizeBrainApiKeyPatch(patch.api_key, existing.api_key),
          model: patch.model === undefined ? existing.model : patch.model.trim(),
          temperature: patch.temperature ?? existing.temperature,
          max_tokens: patch.max_tokens ?? existing.max_tokens,
          enabled: patch.enabled ?? existing.enabled
        };

        save.run({
          ...next,
          enabled: next.enabled ? 1 : 0,
          created_at: now,
          updated_at: now
        });
      }
    });

    transaction();
    return this.getBrainConfig();
  }

  getBrainProviderConfig(provider: BrainProvider): BrainLlmProviderConfig {
    const row = this.db.prepare("SELECT * FROM brain_llm_providers WHERE provider = ?").get(provider) as BrainProviderRow | undefined;
    return row ? hydrateBrainProvider(row) : { ...defaultBrainProviderConfigs[provider] };
  }

  updateBrainVisionConfig(patches: Partial<Record<BrainVisionProvider, BrainVisionProviderPatch>>): BrainConfigResponse {
    const now = new Date().toISOString();
    const save = this.db.prepare(
      `INSERT INTO brain_vision_providers (
        provider, base_url, api_key, model, temperature, max_tokens, enabled, created_at, updated_at
      ) VALUES (
        @provider, @base_url, @api_key, @model, @temperature, @max_tokens, @enabled, @created_at, @updated_at
      )
      ON CONFLICT(provider) DO UPDATE SET
        base_url = excluded.base_url,
        api_key = excluded.api_key,
        model = excluded.model,
        temperature = excluded.temperature,
        max_tokens = excluded.max_tokens,
        enabled = excluded.enabled,
        updated_at = excluded.updated_at`
    );

    const transaction = this.db.transaction(() => {
      for (const provider of brainVisionProviderTypes) {
        const patch = patches[provider];
        if (!patch) continue;

        const existing = this.getBrainVisionProviderConfig(provider);
        const next: BrainVisionProviderConfig = {
          provider,
          base_url: patch.base_url === undefined ? existing.base_url : patch.base_url.trim(),
          api_key: normalizeBrainApiKeyPatch(patch.api_key, existing.api_key),
          model: patch.model === undefined ? existing.model : patch.model.trim(),
          temperature: patch.temperature ?? existing.temperature,
          max_tokens: patch.max_tokens ?? existing.max_tokens,
          enabled: patch.enabled ?? existing.enabled
        };

        save.run({
          ...next,
          enabled: next.enabled ? 1 : 0,
          created_at: now,
          updated_at: now
        });
      }
    });

    transaction();
    return this.getBrainConfig();
  }

  getBrainVisionProviderConfig(provider: BrainVisionProvider): BrainVisionProviderConfig {
    const row = this.db.prepare("SELECT * FROM brain_vision_providers WHERE provider = ?").get(provider) as BrainVisionProviderRow | undefined;
    return row ? hydrateBrainVisionProvider(row) : { ...defaultBrainVisionProviderConfigs[provider] };
  }

  getBrainPrompts(): BrainPromptsResponse {
    const rows = this.db.prepare("SELECT * FROM brain_prompts").all() as BrainPromptRow[];
    const byKey = new Map(rows.map((row) => [row.key, row]));
    const prompts = {} as Record<BrainPromptKey, BrainPromptConfig>;

    for (const key of brainPromptKeys) {
      const row = byKey.get(key);
      const defaults = defaultBrainPrompts[key];
      prompts[key] = row
        ? hydrateBrainPrompt(row)
        : {
            key,
            label: defaults.label,
            prompt: defaults.prompt,
            default_prompt: defaults.prompt,
            updated_at: new Date(0).toISOString()
          };
    }

    return { prompts };
  }

  updateBrainPrompts(patches: BrainPromptPatch): BrainPromptsResponse {
    const now = new Date().toISOString();
    const save = this.db.prepare(
      `INSERT INTO brain_prompts (key, label, prompt, default_prompt, created_at, updated_at)
        VALUES (@key, @label, @prompt, @default_prompt, @created_at, @updated_at)
        ON CONFLICT(key) DO UPDATE SET
          prompt = excluded.prompt,
          updated_at = excluded.updated_at`
    );

    const transaction = this.db.transaction(() => {
      for (const key of brainPromptKeys) {
        const prompt = patches[key];
        if (prompt === undefined) continue;

        const defaults = defaultBrainPrompts[key];
        save.run({
          key,
          label: defaults.label,
          prompt,
          default_prompt: defaults.prompt,
          created_at: now,
          updated_at: now
        });
      }
    });

    transaction();
    return this.getBrainPrompts();
  }

  getEntry(id: string): MemoryEntry | undefined {
    const row = this.db.prepare("SELECT * FROM entries WHERE id = ?").get(id) as EntryRow | undefined;
    return row ? this.hydrate(row) : undefined;
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS entries (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        occurred_at TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'manual',
        raw_content TEXT NOT NULL,
        summary TEXT NOT NULL,
        project TEXT NOT NULL DEFAULT '',
        type TEXT NOT NULL DEFAULT 'note',
        status TEXT NOT NULL DEFAULT 'raw',
        confidence REAL NOT NULL DEFAULT 0.4
      );

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        name TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'project',
        status TEXT NOT NULL DEFAULT 'active'
      );

      CREATE TABLE IF NOT EXISTS project_topic_keys (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        key TEXT NOT NULL,
        label TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'project',
        match_type TEXT NOT NULL DEFAULT 'contains',
        enabled INTEGER NOT NULL DEFAULT 1,
        merge_trigger INTEGER NOT NULL DEFAULT 0,
        merge_target_key TEXT,
        push_route_key TEXT,
        portal_topic_meta_json TEXT,
        UNIQUE(project_id, key)
      );

      CREATE TABLE IF NOT EXISTS metric_product_lines (
        key TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        super_admin_email TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS metric_domains (
        id TEXT PRIMARY KEY,
        product_line_key TEXT NOT NULL,
        key TEXT NOT NULL,
        name TEXT NOT NULL,
        pic_email TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(product_line_key, key)
      );

      CREATE TABLE IF NOT EXISTS metrics (
        id TEXT PRIMARY KEY,
        product_line_key TEXT NOT NULL,
        key TEXT NOT NULL,
        name TEXT NOT NULL,
        definition_text TEXT NOT NULL DEFAULT '',
        definition_sql TEXT NOT NULL DEFAULT '',
        value_type TEXT NOT NULL DEFAULT 'number',
        unit TEXT NOT NULL DEFAULT '',
        currency_code TEXT NOT NULL DEFAULT '',
        current_value TEXT NOT NULL DEFAULT '',
        current_value_raw TEXT NOT NULL DEFAULT '',
        current_value_as_of TEXT NOT NULL DEFAULT '',
        domains_json TEXT NOT NULL DEFAULT '[]',
        read_acl_json TEXT NOT NULL DEFAULT '[]',
        write_acl_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'active',
        created_by TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_by TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL,
        UNIQUE(product_line_key, key)
      );

      CREATE TABLE IF NOT EXISTS metric_updates (
        id TEXT PRIMARY KEY,
        metric_id TEXT NOT NULL REFERENCES metrics(id) ON DELETE CASCADE,
        update_type TEXT NOT NULL,
        actor_email TEXT NOT NULL DEFAULT '',
        actor_key_fingerprint TEXT NOT NULL DEFAULT '',
        changed_at TEXT NOT NULL,
        before_json TEXT NOT NULL DEFAULT '{}',
        after_json TEXT NOT NULL DEFAULT '{}',
        reason TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'ui'
      );

      CREATE TABLE IF NOT EXISTS metric_sets (
        id TEXT PRIMARY KEY,
        product_line_key TEXT NOT NULL,
        key TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        admin_emails_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'active',
        created_by TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_by TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL,
        UNIQUE(product_line_key, key)
      );

      CREATE TABLE IF NOT EXISTS metric_set_items (
        id TEXT PRIMARY KEY,
        metric_set_id TEXT NOT NULL REFERENCES metric_sets(id) ON DELETE CASCADE,
        metric_id TEXT NOT NULL REFERENCES metrics(id) ON DELETE CASCADE,
        level TEXT NOT NULL,
        parent_metric_id TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 0,
        display_name_override TEXT NOT NULL DEFAULT '',
        rollup_note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(metric_set_id, metric_id)
      );

      CREATE TABLE IF NOT EXISTS metric_access_keys (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        name TEXT NOT NULL,
        public_key TEXT NOT NULL,
        fingerprint TEXT NOT NULL UNIQUE,
        scopes_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        last_used_at TEXT NOT NULL DEFAULT '',
        revoked_at TEXT NOT NULL DEFAULT '',
        expires_at TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS store_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS knowledge_tags (
        name TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'free'
      );

      CREATE TABLE IF NOT EXISTS leads (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'manual',
        raw_content TEXT NOT NULL,
        summary TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'inbox',
        meta_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS inbound_messages (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        received_at TEXT NOT NULL,
        source_type TEXT NOT NULL,
        source_id TEXT,
        sender TEXT,
        route_mode TEXT NOT NULL DEFAULT 'capture',
        body TEXT NOT NULL DEFAULT '',
        attachments_json TEXT NOT NULL DEFAULT '[]',
        raw_payload_json TEXT NOT NULL DEFAULT '{}',
        dedupe_key TEXT,
        status TEXT NOT NULL DEFAULT 'received',
        route_outcome TEXT,
        result_kind TEXT,
        result_id TEXT,
        error TEXT
      );

      CREATE TABLE IF NOT EXISTS lead_knowledge_tags (
        lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
        tag TEXT NOT NULL REFERENCES knowledge_tags(name) ON DELETE CASCADE,
        PRIMARY KEY (lead_id, tag)
      );

      CREATE TABLE IF NOT EXISTS lead_project_tags (
        lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        PRIMARY KEY (lead_id, project_id)
      );

      CREATE TABLE IF NOT EXISTS threads (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        lead_id TEXT REFERENCES leads(id) ON DELETE SET NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        problem TEXT NOT NULL DEFAULT '',
        question TEXT NOT NULL DEFAULT '',
        answer TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        meta_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS thread_knowledge_tags (
        thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
        tag TEXT NOT NULL REFERENCES knowledge_tags(name) ON DELETE CASCADE,
        PRIMARY KEY (thread_id, tag)
      );

      CREATE TABLE IF NOT EXISTS thread_project_tags (
        thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        PRIMARY KEY (thread_id, project_id)
      );

      CREATE TABLE IF NOT EXISTS topics (
        name TEXT PRIMARY KEY
      );

      CREATE TABLE IF NOT EXISTS entry_topics (
        entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
        topic TEXT NOT NULL REFERENCES topics(name) ON DELETE CASCADE,
        PRIMARY KEY (entry_id, topic)
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS entries_fts USING fts5(
        id UNINDEXED,
        raw_content,
        summary,
        project,
        topics,
        tokenize = 'unicode61'
      );

      CREATE TABLE IF NOT EXISTS weekly_templates (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        source_type TEXT NOT NULL DEFAULT 'manual',
        source_filename TEXT,
        raw_content TEXT NOT NULL DEFAULT '',
        spa_format_json TEXT NOT NULL DEFAULT '{}',
        parse_status TEXT NOT NULL DEFAULT 'parsed',
        parse_notes TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active'
      );

      CREATE TABLE IF NOT EXISTS weekly_reports (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        template_id TEXT REFERENCES weekly_templates(id) ON DELETE SET NULL,
        week_start TEXT NOT NULL,
        week_end TEXT NOT NULL,
        title TEXT NOT NULL,
        draft_markdown TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        project_names TEXT NOT NULL DEFAULT '[]',
        topic_names TEXT NOT NULL DEFAULT '[]',
        knowledge_from TEXT NOT NULL DEFAULT '',
        knowledge_to TEXT NOT NULL DEFAULT '',
        source_entry_ids TEXT NOT NULL DEFAULT '[]',
        content_markdown TEXT NOT NULL DEFAULT '',
        ai_review_markdown TEXT NOT NULL DEFAULT '',
        human_notes TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS brain_llm_providers (
        provider TEXT PRIMARY KEY,
        base_url TEXT NOT NULL DEFAULT '',
        api_key TEXT NOT NULL DEFAULT '',
        model TEXT NOT NULL DEFAULT '',
        temperature REAL NOT NULL DEFAULT 0.2,
        max_tokens INTEGER NOT NULL DEFAULT 1200,
        enabled INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_vision_providers (
        provider TEXT PRIMARY KEY,
        base_url TEXT NOT NULL DEFAULT '',
        api_key TEXT NOT NULL DEFAULT '',
        model TEXT NOT NULL DEFAULT '',
        temperature REAL NOT NULL DEFAULT 0,
        max_tokens INTEGER NOT NULL DEFAULT 5000,
        enabled INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_prompts (
        key TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        prompt TEXT NOT NULL,
        default_prompt TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_souls (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        prompt TEXT NOT NULL,
        source TEXT NOT NULL,
        version TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_skills (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        required_capabilities_json TEXT NOT NULL DEFAULT '[]',
        prompt_function_keys_json TEXT NOT NULL DEFAULT '[]',
        tools_json TEXT NOT NULL DEFAULT '[]',
        permissions_json TEXT NOT NULL DEFAULT '[]',
        approval TEXT NOT NULL,
        triggers_json TEXT NOT NULL DEFAULT '[]',
        source TEXT NOT NULL,
        version TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_agents (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT '',
        visibility TEXT NOT NULL,
        runtime_id TEXT NOT NULL,
        model_id TEXT,
        soul_id TEXT NOT NULL,
        instructions TEXT NOT NULL DEFAULT '',
        skill_ids_json TEXT NOT NULL DEFAULT '[]',
        context_scope_json TEXT NOT NULL DEFAULT '{}',
        run_policy_json TEXT NOT NULL DEFAULT '{}',
        enabled INTEGER NOT NULL DEFAULT 1,
        built_in INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_prompt_compile_plans (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL,
        runtime_id TEXT NOT NULL,
        model_id TEXT,
        layers_json TEXT NOT NULL DEFAULT '[]',
        warnings_json TEXT NOT NULL DEFAULT '[]',
        fingerprint TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brain_agent_runs (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL,
        runtime_id TEXT NOT NULL,
        model_id TEXT,
        skill_ids_json TEXT NOT NULL DEFAULT '[]',
        prompt_compile_plan_id TEXT NOT NULL,
        prompt_fingerprint TEXT NOT NULL,
        task_job_id TEXT,
        status TEXT NOT NULL,
        error_code TEXT,
        error_message TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS project_access_tokens (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        token_prefix TEXT NOT NULL,
        scopes_json TEXT NOT NULL DEFAULT '[]',
        expires_at TEXT,
        last_used_at TEXT,
        revoked_at TEXT
      );

      CREATE TABLE IF NOT EXISTS whiteboards (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        folder_path TEXT NOT NULL DEFAULT 'Myworks',
        project TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active',
        canvas_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS telegram_config (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 0,
        bot_token TEXT NOT NULL DEFAULT '',
        bot_id INTEGER,
        bot_username TEXT,
        bot_first_name TEXT,
        poll_interval_ms INTEGER NOT NULL DEFAULT 60000,
        long_poll_timeout_sec INTEGER NOT NULL DEFAULT 25,
        auto_ack INTEGER NOT NULL DEFAULT 1,
        last_update_id INTEGER,
        last_sync_at TEXT,
        last_received_at TEXT,
        last_error TEXT,
        webhook_url TEXT
      );

      CREATE TABLE IF NOT EXISTS telegram_paired_chats (
        chat_id TEXT PRIMARY KEY,
        chat_type TEXT NOT NULL,
        user_id TEXT,
        username TEXT,
        display_name TEXT,
        paired_at TEXT NOT NULL,
        last_seen_at TEXT,
        enabled INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS telegram_pairing_codes (
        code TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        used_at TEXT
      );

      CREATE TABLE IF NOT EXISTS telegram_processed_updates (
        update_id INTEGER PRIMARY KEY,
        chat_id TEXT,
        message_id INTEGER,
        lead_id TEXT REFERENCES leads(id) ON DELETE SET NULL,
        processed_at TEXT NOT NULL,
        UNIQUE(chat_id, message_id)
      );

      CREATE TABLE IF NOT EXISTS qq_bot_config (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 0,
        mode TEXT NOT NULL DEFAULT 'team_relay',
        app_id TEXT NOT NULL DEFAULT '',
        app_secret TEXT NOT NULL DEFAULT '',
        event_secret TEXT NOT NULL DEFAULT '',
        relay_base_url TEXT NOT NULL DEFAULT '',
        relay_route_key TEXT NOT NULL DEFAULT '',
        relay_pull_secret TEXT NOT NULL DEFAULT '',
        relay_poll_interval_ms INTEGER NOT NULL DEFAULT 60000,
        sandbox INTEGER NOT NULL DEFAULT 1,
        auto_ack INTEGER NOT NULL DEFAULT 1,
        require_pairing INTEGER NOT NULL DEFAULT 1,
        last_token_expires_at TEXT,
        last_event_at TEXT,
        last_relay_sync_at TEXT,
        last_relay_error TEXT,
        last_error TEXT
      );

      CREATE TABLE IF NOT EXISTS qq_bot_paired_conversations (
        conversation_id TEXT PRIMARY KEY,
        conversation_type TEXT NOT NULL,
        guild_id TEXT,
        channel_id TEXT,
        group_id TEXT,
        user_id TEXT,
        display_name TEXT,
        paired_at TEXT NOT NULL,
        last_seen_at TEXT,
        enabled INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS qq_bot_pairing_codes (
        code TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        used_at TEXT
      );

      CREATE TABLE IF NOT EXISTS qq_bot_processed_events (
        event_id TEXT PRIMARY KEY,
        conversation_id TEXT,
        message_id TEXT,
        lead_id TEXT REFERENCES leads(id) ON DELETE SET NULL,
        processed_at TEXT NOT NULL,
        UNIQUE(conversation_id, message_id)
      );

      CREATE TABLE IF NOT EXISTS connector_runtime_locks (
        key TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        acquired_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        metadata_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS seatalk_later_config (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 0,
        seatalk_dir TEXT NOT NULL DEFAULT '',
        seatalk_app TEXT NOT NULL DEFAULT '',
        chrome_path TEXT NOT NULL DEFAULT '',
        sqlite_helper_path TEXT NOT NULL DEFAULT '',
        poll_interval_ms INTEGER NOT NULL DEFAULT 3600000,
        import_existing INTEGER NOT NULL DEFAULT 0,
        allow_ref_only_leads INTEGER NOT NULL DEFAULT 0,
        self_chat_enabled INTEGER NOT NULL DEFAULT 0,
        self_chat_conversation_id TEXT,
        self_chat_conversation_name TEXT,
        self_chat_user_id TEXT,
        self_chat_user_email TEXT,
        self_chat_last_event_at TEXT,
        self_chat_last_error TEXT,
        initialized_at TEXT,
        last_sync_at TEXT,
        last_success_at TEXT,
        last_error TEXT,
        last_warning TEXT,
        last_duration_ms INTEGER,
        last_refs_count INTEGER,
        last_created_count INTEGER,
        consecutive_failures INTEGER NOT NULL DEFAULT 0,
        last_source_fingerprint TEXT
      );

      CREATE TABLE IF NOT EXISTS seatalk_later_items (
        dedupe_key TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        user_id TEXT,
        chat_type TEXT,
        chat_id TEXT,
        message_id TEXT,
        later_version TEXT,
        sequence TEXT,
        lead_id TEXT REFERENCES leads(id) ON DELETE SET NULL,
        status TEXT NOT NULL,
        first_seen_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS seatalk_subscriptions (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        kind TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        name TEXT NOT NULL DEFAULT '',
        workspace_id TEXT,
        conversation_id TEXT,
        conversation_name TEXT,
        bot_id TEXT,
        bot_name TEXT,
        secret TEXT,
        route_mode TEXT NOT NULL DEFAULT 'capture',
        capture_mode TEXT NOT NULL DEFAULT 'all_messages',
        keywords_json TEXT NOT NULL DEFAULT '[]',
        project TEXT,
        topics_json TEXT NOT NULL DEFAULT '[]',
        last_event_at TEXT,
        last_error TEXT
      );

      CREATE TABLE IF NOT EXISTS obsidian_config (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 0,
        vault_path TEXT NOT NULL DEFAULT '',
        poll_interval_ms INTEGER NOT NULL DEFAULT 300000,
        import_existing INTEGER NOT NULL DEFAULT 0,
        initialized_at TEXT,
        last_sync_at TEXT,
        last_success_at TEXT,
        last_error TEXT,
        last_warning TEXT,
        last_duration_ms INTEGER,
        last_files_seen INTEGER,
        last_created_count INTEGER,
        last_skipped_count INTEGER,
        consecutive_failures INTEGER NOT NULL DEFAULT 0,
        last_scan_cursor TEXT
      );

      CREATE TABLE IF NOT EXISTS task_jobs (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        type TEXT NOT NULL,
        status TEXT NOT NULL,
        priority INTEGER NOT NULL DEFAULT 0,
        trigger_source TEXT NOT NULL DEFAULT 'manual',
        payload_json TEXT NOT NULL DEFAULT '{}',
        progress_json TEXT NOT NULL DEFAULT '{}',
        result_json TEXT,
        error TEXT,
        run_after TEXT,
        started_at TEXT,
        completed_at TEXT,
        attempts INTEGER NOT NULL DEFAULT 0,
        max_attempts INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS action_runs (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        action_key TEXT NOT NULL,
        target_ref TEXT NOT NULL,
        agent_id TEXT NOT NULL,
        runtime_id TEXT NOT NULL,
        skill_ids_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL,
        execution_mode TEXT NOT NULL DEFAULT 'inline',
        trigger_source TEXT NOT NULL DEFAULT 'manual',
        task_job_id TEXT,
        started_at TEXT,
        completed_at TEXT,
        result_ref TEXT,
        input_summary TEXT NOT NULL DEFAULT '',
        compact_trace_json TEXT NOT NULL DEFAULT '[]',
        advanced_diagnostics_json TEXT NOT NULL DEFAULT '{}',
        error TEXT
      );

      CREATE TABLE IF NOT EXISTS pet_notifications (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        kind TEXT NOT NULL,
        source TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        target_kind TEXT NOT NULL DEFAULT 'none',
        target_id TEXT NOT NULL DEFAULT '',
        action TEXT NOT NULL DEFAULT 'open',
        status TEXT NOT NULL DEFAULT 'queued',
        auto_dismiss_ms INTEGER NOT NULL DEFAULT 4000,
        dedupe_key TEXT NOT NULL DEFAULT '',
        metadata_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS archive_records (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        object_type TEXT NOT NULL,
        object_id TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        archive_path TEXT NOT NULL,
        relative_path TEXT NOT NULL,
        assets_dir TEXT,
        asset_count INTEGER NOT NULL DEFAULT 0,
        reason TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_entries_created_at ON entries(created_at);
      CREATE INDEX IF NOT EXISTS idx_entries_project ON entries(project);
      CREATE INDEX IF NOT EXISTS idx_entries_status ON entries(status);
      CREATE INDEX IF NOT EXISTS idx_entries_type ON entries(type);
      CREATE INDEX IF NOT EXISTS idx_projects_name ON projects(name);
      CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
      CREATE INDEX IF NOT EXISTS idx_project_topic_keys_project ON project_topic_keys(project_id);
      CREATE INDEX IF NOT EXISTS idx_project_topic_keys_key ON project_topic_keys(key);
      CREATE INDEX IF NOT EXISTS idx_project_topic_keys_enabled ON project_topic_keys(enabled);
      CREATE INDEX IF NOT EXISTS idx_metric_domains_product_line ON metric_domains(product_line_key);
      CREATE INDEX IF NOT EXISTS idx_metrics_product_line ON metrics(product_line_key);
      CREATE INDEX IF NOT EXISTS idx_metrics_key ON metrics(key);
      CREATE INDEX IF NOT EXISTS idx_metrics_status ON metrics(status);
      CREATE INDEX IF NOT EXISTS idx_metric_updates_metric ON metric_updates(metric_id, changed_at);
      CREATE INDEX IF NOT EXISTS idx_metric_sets_product_line ON metric_sets(product_line_key);
      CREATE INDEX IF NOT EXISTS idx_metric_sets_status ON metric_sets(status);
      CREATE INDEX IF NOT EXISTS idx_metric_set_items_set ON metric_set_items(metric_set_id, sort_order);
      CREATE INDEX IF NOT EXISTS idx_metric_access_keys_email ON metric_access_keys(email);
      CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
      CREATE INDEX IF NOT EXISTS idx_leads_source ON leads(source);
      CREATE INDEX IF NOT EXISTS idx_inbound_messages_received_at ON inbound_messages(received_at);
      CREATE INDEX IF NOT EXISTS idx_inbound_messages_source_type ON inbound_messages(source_type);
      CREATE INDEX IF NOT EXISTS idx_inbound_messages_status ON inbound_messages(status);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_inbound_messages_dedupe ON inbound_messages(dedupe_key)
        WHERE dedupe_key IS NOT NULL AND dedupe_key != '';
      CREATE INDEX IF NOT EXISTS idx_threads_type ON threads(type);
      CREATE INDEX IF NOT EXISTS idx_threads_status ON threads(status);
    `);

    this.ensureColumn("projects", "kind", "TEXT NOT NULL DEFAULT 'project'");
    this.ensureColumn("entries", "occurred_at", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("weekly_reports", "template_id", "TEXT");
    this.ensureColumn("weekly_reports", "project_names", "TEXT NOT NULL DEFAULT '[]'");
    this.ensureColumn("weekly_reports", "topic_names", "TEXT NOT NULL DEFAULT '[]'");
    this.ensureColumn("weekly_reports", "knowledge_from", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("weekly_reports", "knowledge_to", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("weekly_reports", "content_markdown", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("weekly_reports", "ai_review_markdown", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("weekly_reports", "human_notes", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("project_topic_keys", "push_route_key", "TEXT");
    this.ensureColumn("project_topic_keys", "portal_topic_meta_json", "TEXT");
    this.ensureColumn("whiteboards", "folder_path", "TEXT NOT NULL DEFAULT 'Myworks'");
    this.ensureColumn("seatalk_later_config", "self_chat_enabled", "INTEGER NOT NULL DEFAULT 0");
    this.ensureColumn("seatalk_later_config", "self_chat_conversation_id", "TEXT");
    this.ensureColumn("seatalk_later_config", "self_chat_conversation_name", "TEXT");
    this.ensureColumn("seatalk_later_config", "self_chat_user_id", "TEXT");
    this.ensureColumn("seatalk_later_config", "self_chat_user_email", "TEXT");
    this.ensureColumn("seatalk_later_config", "self_chat_last_event_at", "TEXT");
    this.ensureColumn("seatalk_later_config", "self_chat_last_error", "TEXT");
    this.backfillWeeklyReportColumns();
    this.backfillEntryOccurredAt();
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_weekly_templates_status ON weekly_templates(status);
      CREATE INDEX IF NOT EXISTS idx_weekly_reports_week_start ON weekly_reports(week_start);
      CREATE INDEX IF NOT EXISTS idx_weekly_reports_status ON weekly_reports(status);
      CREATE INDEX IF NOT EXISTS idx_project_access_tokens_project ON project_access_tokens(project_id);
      CREATE INDEX IF NOT EXISTS idx_project_access_tokens_hash ON project_access_tokens(token_hash);
      CREATE INDEX IF NOT EXISTS idx_whiteboards_status ON whiteboards(status);
      CREATE INDEX IF NOT EXISTS idx_whiteboards_folder_path ON whiteboards(folder_path);
      CREATE INDEX IF NOT EXISTS idx_whiteboards_project ON whiteboards(project);
      CREATE INDEX IF NOT EXISTS idx_whiteboards_updated_at ON whiteboards(updated_at);
      CREATE INDEX IF NOT EXISTS idx_telegram_paired_chats_enabled ON telegram_paired_chats(enabled);
      CREATE INDEX IF NOT EXISTS idx_telegram_processed_updates_message ON telegram_processed_updates(chat_id, message_id);
      CREATE INDEX IF NOT EXISTS idx_qq_bot_paired_conversations_enabled ON qq_bot_paired_conversations(enabled);
      CREATE INDEX IF NOT EXISTS idx_qq_bot_processed_events_message ON qq_bot_processed_events(conversation_id, message_id);
      CREATE INDEX IF NOT EXISTS idx_seatalk_later_items_status ON seatalk_later_items(status);
      CREATE INDEX IF NOT EXISTS idx_seatalk_later_items_lead ON seatalk_later_items(lead_id);
      CREATE INDEX IF NOT EXISTS idx_seatalk_subscriptions_kind ON seatalk_subscriptions(kind);
      CREATE INDEX IF NOT EXISTS idx_seatalk_subscriptions_enabled ON seatalk_subscriptions(enabled);
      CREATE INDEX IF NOT EXISTS idx_seatalk_subscriptions_conversation ON seatalk_subscriptions(conversation_id);
      CREATE INDEX IF NOT EXISTS idx_seatalk_subscriptions_bot ON seatalk_subscriptions(bot_id);
      CREATE INDEX IF NOT EXISTS idx_task_jobs_status ON task_jobs(status);
      CREATE INDEX IF NOT EXISTS idx_task_jobs_type ON task_jobs(type);
      CREATE INDEX IF NOT EXISTS idx_task_jobs_run_after ON task_jobs(run_after);
      CREATE INDEX IF NOT EXISTS idx_task_jobs_created_at ON task_jobs(created_at);
      CREATE INDEX IF NOT EXISTS idx_action_runs_action_target ON action_runs(action_key, target_ref);
      CREATE INDEX IF NOT EXISTS idx_action_runs_status ON action_runs(status);
      CREATE INDEX IF NOT EXISTS idx_action_runs_created_at ON action_runs(created_at);
      CREATE INDEX IF NOT EXISTS idx_brain_agents_updated_at ON brain_agents(updated_at);
      CREATE INDEX IF NOT EXISTS idx_brain_prompt_compile_plans_agent ON brain_prompt_compile_plans(agent_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_brain_agent_runs_agent ON brain_agent_runs(agent_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_brain_agent_runs_runtime ON brain_agent_runs(runtime_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_pet_notifications_status_created ON pet_notifications(status, created_at);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_pet_notifications_active_dedupe
        ON pet_notifications(dedupe_key)
        WHERE dedupe_key <> '' AND status IN ('queued', 'shown');
      CREATE INDEX IF NOT EXISTS idx_archive_records_created_at ON archive_records(created_at);
      CREATE INDEX IF NOT EXISTS idx_archive_records_object ON archive_records(object_type, object_id);
    `);
    this.db.exec("CREATE INDEX IF NOT EXISTS idx_projects_kind ON projects(kind)");
    this.ensureQQBotConfigColumns();
    this.migrateLegacyInboxProjectOnce();
    this.seedProjectsFromEntries();
    this.seedTopicsFromProjects();
    this.seedConfiguredKnowledgeTags();
    this.seedWeeklyDefaultTemplate();
    this.seedBrainDefaults();
    this.ensureBrainBuiltIns();
  }

  private ensureBrainBuiltIns(): void {
    const now = new Date().toISOString();
    const saveSoul = this.db.prepare(
      `INSERT INTO brain_souls (id, name, description, prompt, source, version, created_at, updated_at)
       VALUES (@id, @name, @description, @prompt, @source, @version, @created_at, @updated_at)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         description = excluded.description,
         prompt = excluded.prompt,
         source = excluded.source,
         version = excluded.version,
         updated_at = excluded.updated_at`
    );
    const saveSkill = this.db.prepare(
      `INSERT INTO brain_skills (
        id, name, kind, description, required_capabilities_json, prompt_function_keys_json,
        tools_json, permissions_json, approval, triggers_json, source, version
      ) VALUES (
        @id, @name, @kind, @description, @required_capabilities_json, @prompt_function_keys_json,
        @tools_json, @permissions_json, @approval, @triggers_json, @source, @version
      )
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        kind = excluded.kind,
        description = excluded.description,
        required_capabilities_json = excluded.required_capabilities_json,
        prompt_function_keys_json = excluded.prompt_function_keys_json,
        tools_json = excluded.tools_json,
        permissions_json = excluded.permissions_json,
        approval = excluded.approval,
        triggers_json = excluded.triggers_json,
        source = excluded.source,
        version = excluded.version`
    );

    for (const soul of builtInBrainSouls) {
      saveSoul.run({ ...soul, created_at: soul.createdAt, updated_at: now });
    }
    for (const skill of builtInBrainProductSkills) {
      saveSkill.run({
        ...skill,
        required_capabilities_json: JSON.stringify(skill.requiredCapabilities),
        prompt_function_keys_json: JSON.stringify(skill.promptFunctionKeys),
        tools_json: JSON.stringify(skill.tools),
        permissions_json: JSON.stringify(skill.permissions),
        triggers_json: JSON.stringify(skill.triggers)
      });
    }
    if (!this.db.prepare("SELECT id FROM brain_agents WHERE id = ?").get("agent.spa-default")) {
      this.insertBrainAgent(createDefaultSpaAgent("runtime.spa-local", "model.default", now));
    }
  }

  private insertBrainAgent(agent: BrainAgentRecord): void {
    this.db
      .prepare(
        `INSERT INTO brain_agents (
          id, name, description, icon, visibility, runtime_id, model_id, soul_id, instructions,
          skill_ids_json, context_scope_json, run_policy_json, enabled, built_in, created_at, updated_at
        ) VALUES (
          @id, @name, @description, @icon, @visibility, @runtime_id, @model_id, @soul_id, @instructions,
          @skill_ids_json, @context_scope_json, @run_policy_json, @enabled, @built_in, @created_at, @updated_at
        )
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          description = excluded.description,
          icon = excluded.icon,
          runtime_id = excluded.runtime_id,
          model_id = excluded.model_id,
          soul_id = excluded.soul_id,
          instructions = excluded.instructions,
          skill_ids_json = excluded.skill_ids_json,
          context_scope_json = excluded.context_scope_json,
          run_policy_json = excluded.run_policy_json,
          enabled = excluded.enabled,
          updated_at = excluded.updated_at`
      )
      .run({
        id: agent.id,
        name: agent.name,
        description: agent.description ?? "",
        icon: agent.icon ?? "",
        visibility: agent.visibility,
        runtime_id: agent.runtimeId,
        model_id: agent.modelId ?? null,
        soul_id: agent.soulId,
        instructions: agent.instructions,
        skill_ids_json: JSON.stringify(agent.skillIds),
        context_scope_json: JSON.stringify(agent.contextScope),
        run_policy_json: JSON.stringify(agent.runPolicy),
        enabled: agent.enabled ? 1 : 0,
        built_in: agent.builtIn ? 1 : 0,
        created_at: agent.createdAt,
        updated_at: agent.updatedAt
      });
  }

  private readBrainProviders(maskSecrets: true): BrainConfigResponse["providers"];
  private readBrainProviders(maskSecrets: false): Record<BrainProvider, BrainLlmProviderConfig>;
  private readBrainProviders(maskSecrets: boolean): BrainConfigResponse["providers"] | Record<BrainProvider, BrainLlmProviderConfig> {
    const rows = this.db.prepare("SELECT * FROM brain_llm_providers").all() as BrainProviderRow[];
    const byProvider = new Map(rows.map((row) => [row.provider, row]));
    const providers = {} as BrainConfigResponse["providers"] | Record<BrainProvider, BrainLlmProviderConfig>;

    for (const provider of brainProviderTypes) {
      const row = byProvider.get(provider);
      const config = row ? hydrateBrainProvider(row) : defaultBrainProviderConfigs[provider];
      providers[provider] = maskSecrets
        ? {
            ...config,
            api_key: maskApiKey(config.api_key),
            configured: Boolean(config.api_key.trim())
          }
        : config;
    }

    return providers;
  }

  private readBrainVisionProviders(maskSecrets: true): BrainConfigResponse["vision_providers"];
  private readBrainVisionProviders(maskSecrets: false): Record<BrainVisionProvider, BrainVisionProviderConfig>;
  private readBrainVisionProviders(
    maskSecrets: boolean
  ): BrainConfigResponse["vision_providers"] | Record<BrainVisionProvider, BrainVisionProviderConfig> {
    const rows = this.db.prepare("SELECT * FROM brain_vision_providers").all() as BrainVisionProviderRow[];
    const byProvider = new Map(rows.map((row) => [row.provider, row]));
    const providers = {} as BrainConfigResponse["vision_providers"] | Record<BrainVisionProvider, BrainVisionProviderConfig>;

    for (const provider of brainVisionProviderTypes) {
      const row = byProvider.get(provider);
      const config = row ? hydrateBrainVisionProvider(row) : defaultBrainVisionProviderConfigs[provider];
      providers[provider] = maskSecrets
        ? {
            ...config,
            api_key: maskApiKey(config.api_key),
            configured: Boolean(config.api_key.trim())
          }
        : config;
    }

    return providers;
  }

  private saveTelegramConfig(config: TelegramIntegrationConfig, updatedAt: string): void {
    const createdAt = this.db
      .prepare("SELECT created_at FROM telegram_config WHERE id = 'default'")
      .get() as { created_at: string } | undefined;
    this.db
      .prepare(
        `INSERT INTO telegram_config (
          id, created_at, updated_at, enabled, bot_token, bot_id, bot_username, bot_first_name,
          poll_interval_ms, long_poll_timeout_sec, auto_ack, last_update_id, last_sync_at,
          last_received_at, last_error, webhook_url
        ) VALUES (
          'default', @created_at, @updated_at, @enabled, @bot_token, @bot_id, @bot_username, @bot_first_name,
          @poll_interval_ms, @long_poll_timeout_sec, @auto_ack, @last_update_id, @last_sync_at,
          @last_received_at, @last_error, @webhook_url
        )
        ON CONFLICT(id) DO UPDATE SET
          updated_at = excluded.updated_at,
          enabled = excluded.enabled,
          bot_token = excluded.bot_token,
          bot_id = excluded.bot_id,
          bot_username = excluded.bot_username,
          bot_first_name = excluded.bot_first_name,
          poll_interval_ms = excluded.poll_interval_ms,
          long_poll_timeout_sec = excluded.long_poll_timeout_sec,
          auto_ack = excluded.auto_ack,
          last_update_id = excluded.last_update_id,
          last_sync_at = excluded.last_sync_at,
          last_received_at = excluded.last_received_at,
          last_error = excluded.last_error,
          webhook_url = excluded.webhook_url`
      )
      .run({
        created_at: createdAt?.created_at ?? updatedAt,
        updated_at: updatedAt,
        enabled: config.enabled ? 1 : 0,
        bot_token: config.bot_token,
        bot_id: config.bot_id ?? null,
        bot_username: config.bot_username ?? null,
        bot_first_name: config.bot_first_name ?? null,
        poll_interval_ms: config.poll_interval_ms,
        long_poll_timeout_sec: config.long_poll_timeout_sec,
        auto_ack: config.auto_ack ? 1 : 0,
        last_update_id: config.last_update_id ?? null,
        last_sync_at: config.last_sync_at ?? null,
        last_received_at: config.last_received_at ?? null,
        last_error: config.last_error ?? null,
        webhook_url: config.webhook_url ?? null
      });
  }

  private saveQQBotConfig(config: QQBotIntegrationConfig, updatedAt: string): void {
    const createdAt = this.db
      .prepare("SELECT created_at FROM qq_bot_config WHERE id = 'default'")
      .get() as { created_at: string } | undefined;
    this.db
      .prepare(
        `INSERT INTO qq_bot_config (
          id, created_at, updated_at, enabled, mode, app_id, app_secret, event_secret,
          relay_base_url, relay_route_key, relay_pull_secret, relay_poll_interval_ms,
          sandbox, auto_ack, require_pairing, last_token_expires_at, last_event_at,
          last_relay_sync_at, last_relay_error, last_error
        ) VALUES (
          'default', @created_at, @updated_at, @enabled, @mode, @app_id, @app_secret, @event_secret,
          @relay_base_url, @relay_route_key, @relay_pull_secret, @relay_poll_interval_ms,
          @sandbox, @auto_ack, @require_pairing, @last_token_expires_at, @last_event_at,
          @last_relay_sync_at, @last_relay_error, @last_error
        )
        ON CONFLICT(id) DO UPDATE SET
          updated_at = excluded.updated_at,
          enabled = excluded.enabled,
          mode = excluded.mode,
          app_id = excluded.app_id,
          app_secret = excluded.app_secret,
          event_secret = excluded.event_secret,
          relay_base_url = excluded.relay_base_url,
          relay_route_key = excluded.relay_route_key,
          relay_pull_secret = excluded.relay_pull_secret,
          relay_poll_interval_ms = excluded.relay_poll_interval_ms,
          sandbox = excluded.sandbox,
          auto_ack = excluded.auto_ack,
          require_pairing = excluded.require_pairing,
          last_token_expires_at = excluded.last_token_expires_at,
          last_event_at = excluded.last_event_at,
          last_relay_sync_at = excluded.last_relay_sync_at,
          last_relay_error = excluded.last_relay_error,
          last_error = excluded.last_error`
      )
      .run({
        created_at: createdAt?.created_at ?? updatedAt,
        updated_at: updatedAt,
        enabled: config.enabled ? 1 : 0,
        mode: config.mode,
        app_id: config.app_id,
        app_secret: config.app_secret,
        event_secret: config.event_secret,
        relay_base_url: config.relay_base_url,
        relay_route_key: config.relay_route_key,
        relay_pull_secret: config.relay_pull_secret,
        relay_poll_interval_ms: config.relay_poll_interval_ms,
        sandbox: config.sandbox ? 1 : 0,
        auto_ack: config.auto_ack ? 1 : 0,
        require_pairing: config.require_pairing ? 1 : 0,
        last_token_expires_at: config.last_token_expires_at ?? null,
        last_event_at: config.last_event_at ?? null,
        last_relay_sync_at: config.last_relay_sync_at ?? null,
        last_relay_error: config.last_relay_error ?? null,
        last_error: config.last_error ?? null
      });
  }

  private saveSeaTalkLaterConfig(config: SeaTalkLaterIntegrationConfig, updatedAt: string): void {
    const createdAt = this.db
      .prepare("SELECT created_at FROM seatalk_later_config WHERE id = 'default'")
      .get() as { created_at: string } | undefined;
    this.db
      .prepare(
        `INSERT INTO seatalk_later_config (
          id, created_at, updated_at, enabled, seatalk_dir, seatalk_app, chrome_path,
          sqlite_helper_path, poll_interval_ms, import_existing, allow_ref_only_leads,
          self_chat_enabled, self_chat_conversation_id, self_chat_conversation_name,
          self_chat_user_id, self_chat_user_email, self_chat_last_event_at, self_chat_last_error,
          initialized_at, last_sync_at, last_success_at, last_error, last_warning,
          last_duration_ms, last_refs_count, last_created_count, consecutive_failures,
          last_source_fingerprint
        ) VALUES (
          'default', @created_at, @updated_at, @enabled, @seatalk_dir, @seatalk_app, @chrome_path,
          @sqlite_helper_path, @poll_interval_ms, @import_existing, @allow_ref_only_leads,
          @self_chat_enabled, @self_chat_conversation_id, @self_chat_conversation_name,
          @self_chat_user_id, @self_chat_user_email, @self_chat_last_event_at, @self_chat_last_error,
          @initialized_at, @last_sync_at, @last_success_at, @last_error, @last_warning,
          @last_duration_ms, @last_refs_count, @last_created_count, @consecutive_failures,
          @last_source_fingerprint
        )
        ON CONFLICT(id) DO UPDATE SET
          updated_at = excluded.updated_at,
          enabled = excluded.enabled,
          seatalk_dir = excluded.seatalk_dir,
          seatalk_app = excluded.seatalk_app,
          chrome_path = excluded.chrome_path,
          sqlite_helper_path = excluded.sqlite_helper_path,
          poll_interval_ms = excluded.poll_interval_ms,
          import_existing = excluded.import_existing,
          allow_ref_only_leads = excluded.allow_ref_only_leads,
          self_chat_enabled = excluded.self_chat_enabled,
          self_chat_conversation_id = excluded.self_chat_conversation_id,
          self_chat_conversation_name = excluded.self_chat_conversation_name,
          self_chat_user_id = excluded.self_chat_user_id,
          self_chat_user_email = excluded.self_chat_user_email,
          self_chat_last_event_at = excluded.self_chat_last_event_at,
          self_chat_last_error = excluded.self_chat_last_error,
          initialized_at = excluded.initialized_at,
          last_sync_at = excluded.last_sync_at,
          last_success_at = excluded.last_success_at,
          last_error = excluded.last_error,
          last_warning = excluded.last_warning,
          last_duration_ms = excluded.last_duration_ms,
          last_refs_count = excluded.last_refs_count,
          last_created_count = excluded.last_created_count,
          consecutive_failures = excluded.consecutive_failures,
          last_source_fingerprint = excluded.last_source_fingerprint`
      )
      .run({
        created_at: createdAt?.created_at ?? updatedAt,
        updated_at: updatedAt,
        enabled: config.enabled ? 1 : 0,
        seatalk_dir: config.seatalk_dir,
        seatalk_app: config.seatalk_app,
        chrome_path: config.chrome_path,
        sqlite_helper_path: config.sqlite_helper_path,
        poll_interval_ms: config.poll_interval_ms,
        import_existing: config.import_existing ? 1 : 0,
        allow_ref_only_leads: config.allow_ref_only_leads ? 1 : 0,
        self_chat_enabled: config.self_chat_enabled ? 1 : 0,
        self_chat_conversation_id: config.self_chat_conversation_id ?? null,
        self_chat_conversation_name: config.self_chat_conversation_name ?? null,
        self_chat_user_id: config.self_chat_user_id ?? null,
        self_chat_user_email: config.self_chat_user_email ?? null,
        self_chat_last_event_at: config.self_chat_last_event_at ?? null,
        self_chat_last_error: config.self_chat_last_error ?? null,
        initialized_at: config.initialized_at ?? null,
        last_sync_at: config.last_sync_at ?? null,
        last_success_at: config.last_success_at ?? null,
        last_error: config.last_error ?? null,
        last_warning: config.last_warning ?? null,
        last_duration_ms: config.last_duration_ms ?? null,
        last_refs_count: config.last_refs_count ?? null,
        last_created_count: config.last_created_count ?? null,
        consecutive_failures: config.consecutive_failures,
        last_source_fingerprint: config.last_source_fingerprint ?? null
      });
  }

  private saveSeaTalkSubscription(subscription: SeaTalkSubscription): void {
    this.db
      .prepare(
        `UPDATE seatalk_subscriptions
          SET updated_at = @updated_at,
              enabled = @enabled,
              name = @name,
              workspace_id = @workspace_id,
              conversation_id = @conversation_id,
              conversation_name = @conversation_name,
              bot_id = @bot_id,
              bot_name = @bot_name,
              secret = @secret,
              route_mode = @route_mode,
              capture_mode = @capture_mode,
              keywords_json = @keywords_json,
              project = @project,
              topics_json = @topics_json,
              last_event_at = @last_event_at,
              last_error = @last_error
        WHERE id = @id`
      )
      .run(serializeSeaTalkSubscription(subscription));
  }

  private saveObsidianConfig(config: ObsidianIntegrationConfig, updatedAt: string): void {
    const createdAt = this.db
      .prepare("SELECT created_at FROM obsidian_config WHERE id = 'default'")
      .get() as { created_at: string } | undefined;
    this.db
      .prepare(
        `INSERT INTO obsidian_config (
          id, created_at, updated_at, enabled, vault_path, poll_interval_ms, import_existing,
          initialized_at, last_sync_at, last_success_at, last_error, last_warning,
          last_duration_ms, last_files_seen, last_created_count, last_skipped_count,
          consecutive_failures, last_scan_cursor
        ) VALUES (
          'default', @created_at, @updated_at, @enabled, @vault_path, @poll_interval_ms, @import_existing,
          @initialized_at, @last_sync_at, @last_success_at, @last_error, @last_warning,
          @last_duration_ms, @last_files_seen, @last_created_count, @last_skipped_count,
          @consecutive_failures, @last_scan_cursor
        )
        ON CONFLICT(id) DO UPDATE SET
          updated_at = excluded.updated_at,
          enabled = excluded.enabled,
          vault_path = excluded.vault_path,
          poll_interval_ms = excluded.poll_interval_ms,
          import_existing = excluded.import_existing,
          initialized_at = excluded.initialized_at,
          last_sync_at = excluded.last_sync_at,
          last_success_at = excluded.last_success_at,
          last_error = excluded.last_error,
          last_warning = excluded.last_warning,
          last_duration_ms = excluded.last_duration_ms,
          last_files_seen = excluded.last_files_seen,
          last_created_count = excluded.last_created_count,
          last_skipped_count = excluded.last_skipped_count,
          consecutive_failures = excluded.consecutive_failures,
          last_scan_cursor = excluded.last_scan_cursor`
      )
      .run({
        created_at: createdAt?.created_at ?? updatedAt,
        updated_at: updatedAt,
        enabled: config.enabled ? 1 : 0,
        vault_path: config.vault_path,
        poll_interval_ms: config.poll_interval_ms,
        import_existing: config.import_existing ? 1 : 0,
        initialized_at: config.initialized_at ?? null,
        last_sync_at: config.last_sync_at ?? null,
        last_success_at: config.last_success_at ?? null,
        last_error: config.last_error ?? null,
        last_warning: config.last_warning ?? null,
        last_duration_ms: config.last_duration_ms ?? null,
        last_files_seen: config.last_files_seen ?? null,
        last_created_count: config.last_created_count ?? null,
        last_skipped_count: config.last_skipped_count ?? null,
        consecutive_failures: config.consecutive_failures,
        last_scan_cursor: config.last_scan_cursor ?? null
      });
  }

  private replaceTopics(entryId: string, topics: string[]): void {
    this.db.prepare("DELETE FROM entry_topics WHERE entry_id = ?").run(entryId);

    const insertEntryTopic = this.db.prepare("INSERT OR IGNORE INTO entry_topics (entry_id, topic) VALUES (?, ?)");

    for (const topic of this.filterExistingTopics(topics)) {
      insertEntryTopic.run(entryId, topic);
    }
  }


  private replaceThreadKnowledgeTags(threadId: string, tags: string[]): void {
    this.db.prepare("DELETE FROM thread_knowledge_tags WHERE thread_id = ?").run(threadId);
    const insert = this.db.prepare("INSERT OR IGNORE INTO thread_knowledge_tags (thread_id, tag) VALUES (?, ?)");
    for (const tag of tags) {
      this.ensureKnowledgeTag(tag, "free");
      insert.run(threadId, tag);
    }
  }

  private replaceThreadClassificationTags(threadId: string, tags: string[]): void {
    this.db.prepare("DELETE FROM thread_project_tags WHERE thread_id = ?").run(threadId);
    const insert = this.db.prepare("INSERT OR IGNORE INTO thread_project_tags (thread_id, project_id) VALUES (?, ?)");
    for (const tag of this.filterExistingProjectNames(tags)) {
      const project = this.getExistingProjectByName(tag);
      if (project) insert.run(threadId, project.id);
    }
  }

  private saveFts(entry: MemoryEntry): void {
    this.db.prepare("DELETE FROM entries_fts WHERE id = ?").run(entry.id);
    this.db
      .prepare("INSERT INTO entries_fts (id, raw_content, summary, project, topics) VALUES (?, ?, ?, ?, ?)")
      .run(entry.id, entry.raw_content, entry.summary, normalizeProjectAssignment(entry.project), entry.topics.join(" "));
  }

  private rebuildFtsForProject(project: string): void {
    const entries = this.listEntries({ project, limit: 500 });
    for (const entry of entries) {
      this.saveFts(entry);
    }
  }


  private hydrateThread(row: ThreadRow): Thread {
    const knowledgeTags = this.db
      .prepare("SELECT tag FROM thread_knowledge_tags WHERE thread_id = ? ORDER BY tag ASC")
      .all(row.id) as Array<{ tag: string }>;
    const classificationTags = this.db
      .prepare(
        `SELECT p.name
          FROM thread_project_tags tpt
          JOIN projects p ON p.id = tpt.project_id
          WHERE tpt.thread_id = ? AND lower(trim(p.name)) != 'inbox'
          ORDER BY p.name ASC`
      )
      .all(row.id) as Array<{ name: string }>;

    const { meta_json, lead_id, ...rest } = row;
    return {
      ...rest,
      lead_id: lead_id ?? undefined,
      meta: parseJsonObject(meta_json),
      knowledge_tags: knowledgeTags.map((tag) => tag.tag),
      classification_tags: classificationTags.map((tag) => tag.name)
    };
  }

  private hydrate(row: EntryRow): MemoryEntry {
    const topics = this.db
      .prepare("SELECT topic FROM entry_topics WHERE entry_id = ? ORDER BY topic ASC")
      .all(row.id) as Array<{ topic: string }>;
    return {
      ...row,
      project: normalizeProjectAssignment(row.project),
      topics: topics.map((topic) => topic.topic)
    };
  }

  private inferProjectTopicKeyHints(content: string): helpers.ProjectTopicKeyHints {
    return helpers.inferProjectTopicKeyHints(this.db, content);
  }

  private materializeDefaultEvidenceForLead(lead: Lead): MemoryEntry[] {
    const existingRows = this.db
      .prepare(
        `SELECT *
          FROM entries
          WHERE type = 'evidence'
            AND source = @source
            AND raw_content = @raw_content
          ORDER BY created_at DESC
          LIMIT 10`
      )
      .all({ source: lead.source, raw_content: lead.raw_content }) as EntryRow[];
    const existingEntries = existingRows.map((row) => this.hydrate(row));
    if (existingEntries.length > 0) {
      return existingEntries;
    }

    const now = new Date().toISOString();
    const entry: MemoryEntry = {
      id: randomUUID(),
      created_at: now,
      updated_at: now,
      occurred_at: readStringMeta(lead.meta, "occurred_at") ?? lead.created_at,
      source: lead.source,
      raw_content: lead.raw_content,
      summary: lead.summary || summarizeLead(lead.raw_content),
      project: this.resolveExistingProjectName(readStringMeta(lead.meta, "project")),
      type: "evidence",
      status: "confirmed",
      confidence: 0.58,
      topics: this.filterExistingTopics(buildEvidenceTopics(lead))
    };

    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO entries (
            id, created_at, updated_at, occurred_at, source, raw_content, summary, project, type, status, confidence
          ) VALUES (
            @id, @created_at, @updated_at, @occurred_at, @source, @raw_content, @summary, @project, @type, @status, @confidence
          )`
        )
        .run(entry);
      this.replaceTopics(entry.id, entry.topics);
      this.saveFts(entry);
    });
    transaction();

    return [entry];
  }

  private getExistingProjectByName(name: string | null | undefined): { id: string; name: string } | undefined {
    const normalized = normalizeProjectAssignment(name);
    if (!normalized) return undefined;
    return this.db.prepare("SELECT id, name FROM projects WHERE lower(name) = lower(?)").get(normalized) as { id: string; name: string } | undefined;
  }

  private resolveExistingProjectName(name: string | null | undefined): string {
    return this.getExistingProjectByName(name)?.name ?? "";
  }

  private filterExistingProjectNames(names: string[]): string[] {
    const existing = new Map<string, string>();
    for (const name of normalizeClassificationTags(names)) {
      const project = this.getExistingProjectByName(name);
      if (project) existing.set(project.name.toLocaleLowerCase(), project.name);
    }
    return [...existing.values()].slice(0, 24);
  }

  private ensureConfiguredTopic(name: string | null | undefined): void {
    const normalized = normalizeProjectAssignment(name);
    if (!normalized) return;
    this.db.prepare("INSERT OR IGNORE INTO topics (name) VALUES (?)").run(normalized);
  }

  private renameConfiguredTopic(oldName: string, nextName: string): void {
    const oldTopic = normalizeProjectAssignment(oldName);
    const nextTopic = normalizeProjectAssignment(nextName);
    if (!oldTopic || !nextTopic) return;

    this.ensureConfiguredTopic(nextTopic);
    this.db
      .prepare(
        `INSERT OR IGNORE INTO entry_topics (entry_id, topic)
          SELECT entry_id, ? FROM entry_topics WHERE topic = ?`
      )
      .run(nextTopic, oldTopic);
    this.db.prepare("DELETE FROM topics WHERE name = ?").run(oldTopic);
  }

  private deleteConfiguredTopic(name: string): void {
    const normalized = normalizeProjectAssignment(name);
    if (!normalized) return;
    this.db.prepare("DELETE FROM topics WHERE name = ?").run(normalized);
  }

  private filterExistingTopics(topics: string[]): string[] {
    const existing = new Map<string, string>();
    for (const topic of topics.map(normalizeTopic).filter(Boolean)) {
      const row = this.db.prepare("SELECT name FROM topics WHERE lower(name) = lower(?)").get(topic) as { name: string } | undefined;
      if (row) existing.set(row.name.toLocaleLowerCase(), row.name);
    }
    return [...existing.values()].slice(0, 12);
  }

  private ensureProject(name: string, kind: ProjectKind = "project"): string | undefined {
    return helpers.ensureProject(this.db, name, kind);
  }

  private ensureKnowledgeTag(name: string, source: "configured" | "free" = "free", description = ""): void {
    helpers.ensureKnowledgeTag(this.db, name, source, description);
  }

  private seedProjectsFromEntries(): void {
    const rows = this.db
      .prepare("SELECT DISTINCT project FROM entries WHERE project IS NOT NULL AND project != '' AND lower(trim(project)) != 'inbox'")
      .all() as Array<{ project: string }>;
    const transaction = this.db.transaction(() => {
      for (const row of rows) {
        this.ensureProject(row.project);
      }
    });
    transaction();
  }

  private seedTopicsFromProjects(): void {
    const rows = this.db
      .prepare("SELECT name FROM projects WHERE lower(trim(name)) != 'inbox'")
      .all() as Array<{ name: string }>;
    const transaction = this.db.transaction(() => {
      for (const row of rows) {
        this.ensureConfiguredTopic(row.name);
      }
    });
    transaction();
  }

  private seedConfiguredKnowledgeTags(): void {
    const configured: Array<[string, string]> = [
      ["progress", "Work progress, delivery, rollout, or measurable result."],
      ["risk", "Potential blocker, dependency, concern, or operational risk."],
      ["idea", "A proposal, product thought, improvement idea, or opportunity."],
      ["evidence", "Neutral note: captured source material, reference, webpage, screenshot, document, observation, or proof point."],
      ["gap", "Incomplete information, clarification need, or knowledge gap."],
      ["badcase", "Badcase: failure example, regression, incident, pain point, or lesson source."],
      ["goodcase", "Goodcase: successful example, reusable pattern, proof point, or positive signal."],
      ["decision", "A decision, alignment, conclusion, or chosen direction."],
      ["todo", "A follow-up action or next planned step."],
      ["note", "General contextual information."]
    ];
    for (const [name, description] of configured) {
      this.ensureKnowledgeTag(name, "configured", description);
    }
  }

  private seedWeeklyDefaultTemplate(): void {
    const row = this.db.prepare("SELECT id FROM weekly_templates WHERE name = ?").get("SPA Default Weekly") as
      | { id: string }
      | undefined;
    if (row) return;

    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO weekly_templates (
          id, created_at, updated_at, name, description, source_type, source_filename, raw_content,
          spa_format_json, parse_status, parse_notes, status
        ) VALUES (
          @id, @created_at, @updated_at, @name, @description, 'manual', NULL, '',
          @spa_format_json, 'parsed', @parse_notes, 'active'
        )`
      )
      .run({
        id: randomUUID(),
        created_at: now,
        updated_at: now,
        name: "SPA Default Weekly",
        description: "Default SPA weekly template with highlights, project progress, risks, and next plan.",
        spa_format_json: JSON.stringify(createDefaultWeeklyTemplateFormat("SPA Default Weekly")),
        parse_notes: "Seeded default template."
      });
  }

  private seedBrainDefaults(): void {
    const now = new Date().toISOString();
    const insertProvider = this.db.prepare(
      `INSERT OR IGNORE INTO brain_llm_providers (
        provider, base_url, api_key, model, temperature, max_tokens, enabled, created_at, updated_at
      ) VALUES (
        @provider, @base_url, @api_key, @model, @temperature, @max_tokens, @enabled, @created_at, @updated_at
      )`
    );
    const insertVisionProvider = this.db.prepare(
      `INSERT OR IGNORE INTO brain_vision_providers (
        provider, base_url, api_key, model, temperature, max_tokens, enabled, created_at, updated_at
      ) VALUES (
        @provider, @base_url, @api_key, @model, @temperature, @max_tokens, @enabled, @created_at, @updated_at
      )`
    );
    const insertPrompt = this.db.prepare(
      `INSERT OR IGNORE INTO brain_prompts (key, label, prompt, default_prompt, created_at, updated_at)
        VALUES (@key, @label, @prompt, @default_prompt, @created_at, @updated_at)`
    );

    const transaction = this.db.transaction(() => {
      for (const provider of brainProviderTypes) {
        const config = defaultBrainProviderConfigs[provider];
        insertProvider.run({
          ...config,
          enabled: config.enabled ? 1 : 0,
          created_at: now,
          updated_at: now
        });
      }

      for (const provider of brainVisionProviderTypes) {
        const config = defaultBrainVisionProviderConfigs[provider];
        insertVisionProvider.run({
          ...config,
          enabled: config.enabled ? 1 : 0,
          created_at: now,
          updated_at: now
        });
      }

      for (const key of brainPromptKeys) {
        const defaults = defaultBrainPrompts[key];
        insertPrompt.run({
          key,
          label: defaults.label,
          prompt: defaults.prompt,
          default_prompt: defaults.prompt,
          created_at: now,
          updated_at: now
        });
      }
    });

    transaction();
  }

  private ensureColumn(table: string, column: string, definition: string): void {
    const columns = this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!columns.some((item) => item.name === column)) {
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }

  private ensureQQBotConfigColumns(): void {
    this.ensureColumn("qq_bot_config", "mode", "TEXT NOT NULL DEFAULT 'team_relay'");
    this.ensureColumn("qq_bot_config", "relay_base_url", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("qq_bot_config", "relay_route_key", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("qq_bot_config", "relay_pull_secret", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("qq_bot_config", "relay_poll_interval_ms", "INTEGER NOT NULL DEFAULT 60000");
    this.ensureColumn("qq_bot_config", "last_relay_sync_at", "TEXT");
    this.ensureColumn("qq_bot_config", "last_relay_error", "TEXT");
  }

  private backfillEntryOccurredAt(): void {
    this.db.prepare("UPDATE entries SET occurred_at = created_at WHERE occurred_at = ''").run();
  }

  private backfillWeeklyReportColumns(): void {
    this.db.prepare("UPDATE weekly_reports SET knowledge_from = week_start WHERE knowledge_from = ''").run();
    this.db.prepare("UPDATE weekly_reports SET knowledge_to = week_end WHERE knowledge_to = ''").run();
    this.db.prepare("UPDATE weekly_reports SET content_markdown = draft_markdown WHERE content_markdown = ''").run();
  }

  private migrateLegacyInboxProjectOnce(): void {
    if (this.readStoreMeta("legacy_inbox_project_migrated") === "1") return;

    this.clearLegacyInboxEntryAssignments();
    this.removeLegacyInboxProject();
    this.writeStoreMeta("legacy_inbox_project_migrated", "1");
  }

  private clearLegacyInboxEntryAssignments(): void {
    const rows = this.db
      .prepare("SELECT id FROM entries WHERE lower(trim(project)) = 'inbox'")
      .all() as Array<{ id: string }>;
    if (rows.length === 0) return;

    const now = new Date().toISOString();
    const transaction = this.db.transaction(() => {
      this.db.prepare("UPDATE entries SET project = '', updated_at = ? WHERE lower(trim(project)) = 'inbox'").run(now);
      for (const row of rows) {
        const entry = this.getEntry(row.id);
        if (entry) this.saveFts(entry);
      }
    });

    transaction();
  }

  private removeLegacyInboxProject(): void {
    this.db.prepare("DELETE FROM projects WHERE lower(trim(name)) = 'inbox'").run();
  }

  getProductSettings(): ProductSettings {
    const raw = this.readStoreMeta("product_settings");
    if (!raw) {
      return {
        auto_compile_new_leads: false,
        archive_vault_path: "",
        merge_portal_origin: defaultMergePortalOrigin,
        ...defaultPetSettings
      };
    }
    try {
      const value = JSON.parse(raw) as Partial<ProductSettings>;
      const persona = petPersonas.includes(value.pet_persona as ProductSettings["pet_persona"])
        ? (value.pet_persona as ProductSettings["pet_persona"])
        : defaultPetSettings.pet_persona;
      return {
        auto_compile_new_leads: Boolean(value.auto_compile_new_leads),
        archive_vault_path: typeof value.archive_vault_path === "string" ? expandHomePath(value.archive_vault_path) : "",
        merge_portal_origin:
          typeof value.merge_portal_origin === "string" ? normalizeMergePortalOrigin(value.merge_portal_origin) : defaultMergePortalOrigin,
        pet_enabled: typeof value.pet_enabled === "boolean" ? value.pet_enabled : defaultPetSettings.pet_enabled,
        pet_persona: persona,
        pet_capture_bubble_auto_dismiss_ms:
          typeof value.pet_capture_bubble_auto_dismiss_ms === "number" && value.pet_capture_bubble_auto_dismiss_ms >= 1500
            ? Math.min(15_000, Math.round(value.pet_capture_bubble_auto_dismiss_ms))
            : defaultPetSettings.pet_capture_bubble_auto_dismiss_ms,
        pet_future_reminders_enabled:
          typeof value.pet_future_reminders_enabled === "boolean"
            ? value.pet_future_reminders_enabled
            : defaultPetSettings.pet_future_reminders_enabled,
        pet_future_reminder_frequency:
          value.pet_future_reminder_frequency === "startup_only" || value.pet_future_reminder_frequency === "off"
            ? value.pet_future_reminder_frequency
            : defaultPetSettings.pet_future_reminder_frequency
      };
    } catch {
      return {
        auto_compile_new_leads: false,
        archive_vault_path: "",
        merge_portal_origin: defaultMergePortalOrigin,
        ...defaultPetSettings
      };
    }
  }

  updateProductSettings(patch: ProductSettingsPatch): ProductSettings {
    const existing = this.getProductSettings();
    const next: ProductSettings = {
      ...existing,
      auto_compile_new_leads: patch.auto_compile_new_leads ?? existing.auto_compile_new_leads,
      archive_vault_path: patch.archive_vault_path === undefined ? existing.archive_vault_path : expandHomePath(patch.archive_vault_path),
      merge_portal_origin: patch.merge_portal_origin === undefined ? existing.merge_portal_origin : normalizeMergePortalOrigin(patch.merge_portal_origin),
      pet_enabled: patch.pet_enabled ?? existing.pet_enabled,
      pet_persona: patch.pet_persona ?? existing.pet_persona,
      pet_capture_bubble_auto_dismiss_ms:
        patch.pet_capture_bubble_auto_dismiss_ms === undefined
          ? existing.pet_capture_bubble_auto_dismiss_ms
          : Math.min(15_000, Math.max(1500, Math.round(patch.pet_capture_bubble_auto_dismiss_ms))),
      pet_future_reminders_enabled: patch.pet_future_reminders_enabled ?? existing.pet_future_reminders_enabled,
      pet_future_reminder_frequency: patch.pet_future_reminder_frequency ?? existing.pet_future_reminder_frequency
    };
    this.writeStoreMeta("product_settings", JSON.stringify(next));
    return next;
  }

  private readStoreMeta(key: string): string | undefined {
    const row = this.db.prepare("SELECT value FROM store_meta WHERE key = ?").get(key) as { value: string } | undefined;
    return row?.value;
  }

  private writeStoreMeta(key: string, value: string): void {
    this.db.prepare("INSERT OR REPLACE INTO store_meta (key, value) VALUES (?, ?)").run(key, value);
  }
}

function normalizeProjectName(name: string | null | undefined): string {
  return name?.trim().replace(/\s+/g, " ").slice(0, 80) ?? "";
}

function normalizeProjectAssignment(name: string | null | undefined): string {
  const normalized = normalizeProjectName(name);
  return normalized && !isLegacyInboxProjectName(normalized) ? normalized : "";
}

function isLegacyInboxProjectName(name: string): boolean {
  return normalizeProjectName(name).toLocaleLowerCase() === LEGACY_INBOX_PROJECT_NAME.toLocaleLowerCase();
}

function normalizeOccurredAt(value: string | undefined, fallback: string): string {
  return value?.trim() || fallback;
}

function normalizeTag(name: string): string {
  return name.trim().replace(/^#/, "").replace(/\s+/g, " ").slice(0, 64);
}

function normalizeTagList(tags: string[]): string[] {
  const normalized = new Map<string, string>();
  for (const tag of tags) {
    const value = normalizeTag(tag);
    if (value) normalized.set(value.toLocaleLowerCase(), value);
  }
  return [...normalized.values()].slice(0, 24);
}

function normalizeClassificationTags(tags: string[]): string[] {
  return normalizeTagList(tags.filter((tag) => !isLegacyInboxProjectName(tag)));
}

function buildKnowledgeTags(type: EntryType, topics: string[]): string[] {
  return normalizeTagList([type, ...topics.filter((topic) => !isClassificationLike(topic))]);
}

function buildClassificationTags(project: string | null | undefined, topics: string[]): string[] {
  return normalizeClassificationTags([project ?? "", ...topics]);
}

function isClassificationLike(topic: string): boolean {
  return /项目|project|topic|方向|产品|系统|平台/i.test(topic);
}

function parseJsonObject(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function parseJsonArray(value: string): unknown[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseStringArray(value: string): string[] {
  return parseJsonArray(value)
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

function hydrateWhiteboard(row: WhiteboardRow): Whiteboard {
  const { canvas_json, ...rest } = row;
  return {
    ...rest,
    folder_path: normalizeWhiteboardFolder(rest.folder_path),
    canvas: normalizeWhiteboardCanvas(parseJsonObject(canvas_json))
  };
}

function normalizeWhiteboardFolder(value?: string): string {
  const normalized = (value ?? "Myworks")
    .split("/")
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join("/");
  return normalized || "Myworks";
}

function normalizeWhiteboardCanvas(value?: WhiteboardCanvas | Record<string, unknown>): WhiteboardCanvas {
  const input = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const cards = Array.isArray(input.cards) ? input.cards.map(normalizeWhiteboardCard).filter(Boolean) : [];
  const connections = Array.isArray(input.connections)
    ? input.connections.map(normalizeWhiteboardConnection).filter(Boolean)
    : [];
  const groups = Array.isArray(input.groups) ? input.groups.map(normalizeWhiteboardGroup).filter(Boolean) : [];
  const viewportInput = input.viewport && typeof input.viewport === "object" && !Array.isArray(input.viewport)
    ? (input.viewport as Record<string, unknown>)
    : {};

  return {
    cards: cards as WhiteboardCard[],
    connections: connections as WhiteboardConnection[],
    groups: groups as WhiteboardGroup[],
    viewport: {
      x: normalizeNumber(viewportInput.x, 0),
      y: normalizeNumber(viewportInput.y, 0),
      zoom: clamp(normalizeNumber(viewportInput.zoom, 1), 0.35, 1.8)
    }
  };
}

function normalizeWhiteboardCard(value: unknown): WhiteboardCard | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const input = value as Record<string, unknown>;
  const id = normalizeString(input.id) || randomUUID();
  const type = normalizeWhiteboardCardType(input.type);
  const source = normalizeWhiteboardSource(input.source);
  return {
    id,
    type,
    x: normalizeNumber(input.x, 0),
    y: normalizeNumber(input.y, 0),
    width: clamp(normalizeNumber(input.width, 280), 180, 720),
    height: clamp(normalizeNumber(input.height, 180), 120, 620),
    title: normalizeString(input.title) || source?.title || "Untitled card",
    content: normalizeString(input.content) || source?.excerpt || "",
    color: normalizeString(input.color) || undefined,
    source,
    generated: typeof input.generated === "boolean" ? input.generated : false,
    reviewed: typeof input.reviewed === "boolean" ? input.reviewed : false,
    meta: input.meta && typeof input.meta === "object" && !Array.isArray(input.meta) ? (input.meta as Record<string, unknown>) : {}
  };
}

function normalizeWhiteboardConnection(value: unknown): WhiteboardConnection | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const input = value as Record<string, unknown>;
  const from = normalizeString(input.from_card_id);
  const to = normalizeString(input.to_card_id);
  if (!from || !to) return undefined;
  return {
    id: normalizeString(input.id) || randomUUID(),
    from_card_id: from,
    to_card_id: to,
    label: normalizeString(input.label),
    color: normalizeString(input.color) || undefined,
    directed: typeof input.directed === "boolean" ? input.directed : true
  };
}

function normalizeWhiteboardGroup(value: unknown): WhiteboardGroup | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const input = value as Record<string, unknown>;
  return {
    id: normalizeString(input.id) || randomUUID(),
    title: normalizeString(input.title) || "Group",
    x: normalizeNumber(input.x, 0),
    y: normalizeNumber(input.y, 0),
    width: clamp(normalizeNumber(input.width, 640), 240, 1600),
    height: clamp(normalizeNumber(input.height, 420), 180, 1200),
    color: normalizeString(input.color) || undefined
  };
}

function normalizeWhiteboardSource(value: unknown): Whiteboard["canvas"]["cards"][number]["source"] | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const input = value as Record<string, unknown>;
  const kind = normalizeString(input.kind);
  if (!kind) return undefined;
  const id = normalizeString(input.id);
  if (!id) return undefined;
  return {
    kind,
    id,
    title: normalizeString(input.title) || "Source",
    excerpt: normalizeString(input.excerpt),
    project: normalizeString(input.project) || undefined,
    module: normalizeString(input.module) || undefined,
    ref_type: normalizeString(input.ref_type) || undefined
  };
}

function normalizeWhiteboardCardType(value: unknown): WhiteboardCard["type"] {
  return value === "source_ref" ||
    value === "knowledge_ref" ||
    value === "lead_ref" ||
    value === "thread_ref" ||
    value === "report_ref" ||
    value === "question"
    ? value
    : "text";
}

function normalizeString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function hydrateWeeklyTemplate(row: WeeklyTemplateRow): WeeklyTemplate {
  const { source_filename, spa_format_json, ...rest } = row;
  const parsedFormat = parseJsonObject(spa_format_json) as unknown as WeeklyTemplateSpaFormat;
  return {
    ...rest,
    source_filename: source_filename ?? undefined,
    spa_format: normalizeWeeklyTemplateFormat(parsedFormat, row.name)
  };
}

function hydrateWeeklyReport(row: WeeklyReportRow): WeeklyReport {
  const { template_id, project_names, topic_names, source_entry_ids, ...rest } = row;
  return {
    ...rest,
    template_id: template_id ?? undefined,
    project_names: parseStringArray(project_names),
    topic_names: parseStringArray(topic_names),
    source_entry_ids: parseStringArray(source_entry_ids),
    content_markdown: row.content_markdown || row.draft_markdown,
    ai_review_markdown: row.ai_review_markdown ?? "",
    human_notes: row.human_notes ?? ""
  };
}

function buildWeeklyReview(report: WeeklyReport): string {
  const content = (report.content_markdown || report.draft_markdown).trim();
  const suggestions: string[] = [];
  const unresolved = /待补充|暂无|待生成|TODO|TBD/i.test(content);

  if (content.length < 260) {
    suggestions.push("周报内容偏短，建议补充关键结果、影响范围和可验证的数据。");
  }
  if (unresolved) {
    suggestions.push("仍有占位或未完成表达，标记 ready 前建议逐项处理。");
  }
  if (report.project_names.length === 0) {
    suggestions.push("当前周报没有绑定 project，后续按项目授权访问时会难以定位归属。");
  }
  if (!/下周|next|计划|todo|follow/i.test(content)) {
    suggestions.push("建议补充下周计划或明确 follow-up，让周报成为 pipeline 的下一步输入。");
  }
  if (!/风险|阻塞|risk|block|decision|决策/i.test(content)) {
    suggestions.push("建议确认是否存在风险、阻塞或需要协同/决策的事项。");
  }
  if (!/数据|指标|影响|结果|增长|留存|转化|完成|上线|交付/i.test(content)) {
    suggestions.push("建议把描述从事件推进到结果表达，例如影响了哪个指标、范围或用户群。");
  }

  const score = Math.max(1, 6 - suggestions.length);
  const lines = [
    `# Review: ${report.title}`,
    "",
    `结论：当前可读性评分 ${score}/5。AI 只提供修改建议，是否编辑或标记 ready 由人类决定。`,
    "",
    "## 建议",
    ...(suggestions.length > 0 ? suggestions.map((item) => `- ${item}`) : ["- 结构完整，可以进入人工精修或标记 ready。"]),
    "",
    "## 检查点",
    `- 周期：${report.week_start} - ${report.week_end}`,
    `- 素材窗口：${report.knowledge_from || report.week_start} - ${report.knowledge_to || report.week_end}`,
    `- Project：${report.project_names.length > 0 ? report.project_names.join(", ") : "未选择"}`,
    `- 来源素材数：${report.source_entry_ids.length}`
  ];
  return `${lines.join("\n")}\n`;
}

function buildProjectWeeklyMarkdownExport(projectName: string, reports: WeeklyReport[]): string {
  const lines = [
    `# ${projectName} Weekly Reports`,
    "",
    `Exported at: ${new Date().toISOString()}`,
    `Report count: ${reports.length}`,
    ""
  ];

  if (reports.length === 0) {
    lines.push("No weekly reports matched this project export.");
    return `${lines.join("\n")}\n`;
  }

  for (const report of reports) {
    lines.push("---", "");
    lines.push(`## ${report.title}`);
    lines.push("");
    lines.push(`- Week: ${report.week_start} - ${report.week_end}`);
    lines.push(`- Status: ${report.status}`);
    lines.push(`- Knowledge window: ${report.knowledge_from || report.week_start} - ${report.knowledge_to || report.week_end}`);
    lines.push(`- Source entries: ${report.source_entry_ids.length}`);
    if (report.topic_names.length > 0) lines.push(`- Topics: ${report.topic_names.join(", ")}`);
    lines.push("");
    lines.push((report.content_markdown || report.draft_markdown).trim() || "_Empty report content._");
    if (report.ai_review_markdown.trim()) {
      lines.push("", "### AI Review", "", report.ai_review_markdown.trim());
    }
    if (report.human_notes.trim()) {
      lines.push("", "### Human Notes", "", report.human_notes.trim());
    }
    lines.push("");
  }

  return `${lines.join("\n").replace(/\n{4,}/g, "\n\n\n").trim()}\n`;
}

async function createDocxBase64(title: string, markdown: string): Promise<string> {
  const zip = new JSZip();
  zip.file("[Content_Types].xml", docxContentTypesXml());
  zip.folder("_rels")?.file(".rels", docxRelsXml());
  zip.folder("word")?.file("document.xml", markdownDocumentXml(title, markdown));
  zip.folder("word")?.folder("_rels")?.file("document.xml.rels", emptyRelsXml());
  const buffer = await zip.generateAsync({ type: "nodebuffer" });
  return Buffer.from(buffer).toString("base64");
}

function markdownDocumentXml(title: string, markdown: string): string {
  const lines = [title ? `# ${title}` : "", ...markdown.split(/\r?\n/)].filter((line, index) => index === 0 || line.trim() !== title.trim());
  const paragraphs = lines.slice(0, 1200).map(markdownLineToParagraph).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs}
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`;
}

function markdownLineToParagraph(line: string): string {
  const trimmed = line.trim();
  if (!trimmed) return "<w:p/>";

  const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
  const bullet = trimmed.match(/^[-*]\s+(.+)$/);
  const text = heading?.[2] ?? (bullet ? `• ${bullet[1]}` : trimmed.replace(/\*\*(.*?)\*\*/g, "$1"));
  const size = heading ? (heading[1].length === 1 ? 32 : heading[1].length === 2 ? 26 : 22) : 21;
  const bold = heading ? "<w:b/>" : "";
  return `<w:p><w:r><w:rPr>${bold}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

function docxContentTypesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;
}

function docxRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
}

function emptyRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function slugify(value: string): string {
  const slug = value
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return slug || "weekly";
}

function normalizeProjectAccessScopes(scopes?: Array<ProjectAccessTokenScope | string>): ProjectAccessTokenScope[] {
  const valid = new Set<ProjectAccessTokenScope>(projectAccessTokenScopes);
  const normalized = new Set<ProjectAccessTokenScope>();
  for (const scope of scopes ?? ["knowledge:read", "weekly:read"]) {
    if (valid.has(scope as ProjectAccessTokenScope)) normalized.add(scope as ProjectAccessTokenScope);
  }
  return normalized.size > 0 ? [...normalized] : ["knowledge:read", "weekly:read"];
}

function normalizeProjectTopicKey(key: string): string {
  return key.trim().replace(/\s+/g, " ").slice(0, 96);
}

function normalizeProjectTopicKeyKind(kind?: string): ProjectTopicKeyKind {
  return projectTopicKeyKinds.includes(kind as ProjectTopicKeyKind) ? (kind as ProjectTopicKeyKind) : "project";
}

function normalizeProjectTopicKeyMatchType(matchType?: string): ProjectTopicKeyMatchType {
  return projectTopicKeyMatchTypes.includes(matchType as ProjectTopicKeyMatchType)
    ? (matchType as ProjectTopicKeyMatchType)
    : "contains";
}

function normalizePushRouteKey(route?: string): string | undefined {
  return route?.trim() || undefined;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hydrateProjectAccessToken(row: ProjectAccessTokenRow): ProjectAccessToken {
  const { token_hash: _tokenHash, scopes_json, expires_at, last_used_at, revoked_at, ...rest } = row;
  return {
    ...rest,
    scopes: normalizeProjectAccessScopes(parseStringArray(scopes_json)),
    expires_at: expires_at ?? undefined,
    last_used_at: last_used_at ?? undefined,
    revoked_at: revoked_at ?? undefined
  };
}

function hydrateBrainProvider(row: BrainProviderRow): BrainLlmProviderConfig {
  return {
    provider: row.provider,
    base_url: row.base_url,
    api_key: row.api_key,
    model: row.model,
    temperature: Number(row.temperature),
    max_tokens: Number(row.max_tokens),
    enabled: Boolean(row.enabled)
  };
}

function hydrateBrainSoul(row: BrainSoulRow): BrainSoulRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    prompt: row.prompt,
    source: row.source,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function hydrateBrainSkill(row: BrainSkillRow): BrainSkillManifest {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    description: row.description,
    requiredCapabilities: readJson(row.required_capabilities_json, []),
    promptFunctionKeys: readJson(row.prompt_function_keys_json, []),
    tools: readJson(row.tools_json, []),
    permissions: readJson(row.permissions_json, []),
    approval: row.approval,
    triggers: readJson(row.triggers_json, []),
    source: row.source,
    version: row.version
  };
}

function hydrateBrainAgent(row: BrainAgentRow): BrainAgentRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description || undefined,
    icon: row.icon || undefined,
    visibility: row.visibility,
    runtimeId: row.runtime_id,
    modelId: row.model_id ?? undefined,
    soulId: row.soul_id,
    instructions: row.instructions,
    skillIds: readJson(row.skill_ids_json, []),
    contextScope: readJson(row.context_scope_json, { inbox: "none", topics: "none", metrics: "none", reports: "none", connectors: [] }),
    runPolicy: readJson(row.run_policy_json, { approval: "before_write", logging: "standard" }),
    enabled: Boolean(row.enabled),
    builtIn: Boolean(row.built_in),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function hydrateBrainPromptCompilePlan(row: BrainPromptCompilePlanRow): BrainPromptCompilePlan {
  return {
    id: row.id,
    agentId: row.agent_id,
    runtimeId: row.runtime_id,
    modelId: row.model_id ?? undefined,
    layers: readJson(row.layers_json, []),
    warnings: readJson(row.warnings_json, []),
    fingerprint: row.fingerprint,
    createdAt: row.created_at
  };
}

function hydrateBrainAgentRun(row: BrainAgentRunRow): BrainAgentRunRecord {
  return {
    id: row.id,
    agentId: row.agent_id,
    runtimeId: row.runtime_id,
    modelId: row.model_id ?? undefined,
    skillIds: readJson(row.skill_ids_json, []),
    promptCompilePlanId: row.prompt_compile_plan_id,
    promptFingerprint: row.prompt_fingerprint,
    taskJobId: row.task_job_id ?? undefined,
    status: row.status,
    errorCode: row.error_code ?? undefined,
    errorMessage: row.error_message ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function hydrateBrainVisionProvider(row: BrainVisionProviderRow): BrainVisionProviderConfig {
  return {
    provider: row.provider,
    base_url: row.base_url,
    api_key: row.api_key,
    model: row.model,
    temperature: Number(row.temperature),
    max_tokens: Number(row.max_tokens),
    enabled: Boolean(row.enabled)
  };
}

function hydrateActionRun(row: ActionRunRow): ActionRun {
  return {
    id: row.id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    action_key: row.action_key,
    target_ref: row.target_ref,
    agent_id: row.agent_id,
    runtime_id: row.runtime_id,
    skill_ids: parseJsonArray(row.skill_ids_json) as ActionRun["skill_ids"],
    status: row.status,
    execution_mode: row.execution_mode,
    trigger_source: row.trigger_source,
    task_job_id: row.task_job_id ?? undefined,
    started_at: row.started_at ?? undefined,
    completed_at: row.completed_at ?? undefined,
    result_ref: row.result_ref ?? undefined,
    input_summary: row.input_summary,
    compact_trace: parseJsonArray(row.compact_trace_json) as string[],
    advanced_diagnostics: parseJsonObject(row.advanced_diagnostics_json),
    error: row.error ?? undefined
  };
}

function readJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function normalizeBrainApiKeyPatch(input: string | undefined, existingApiKey: string): string {
  return normalizeSecretPatch(input, existingApiKey);
}

function normalizeSecretPatch(input: string | undefined, existingSecret: string): string {
  const value = input?.trim();
  if (!value || value === maskApiKey(existingSecret)) {
    return existingSecret;
  }
  return value;
}

function normalizePathPatch(input: string | undefined, existingPath: string): string {
  const value = input?.trim();
  return value === undefined ? existingPath : expandHomePath(value);
}

function expandHomePath(value: string): string {
  if (value === "~") return os.homedir();
  if (value.startsWith("~/")) return path.join(os.homedir(), value.slice(2));
  return value;
}

function clampInteger(value: number, min: number, max: number): number {
  const normalized = Number.isFinite(value) ? Math.trunc(value) : min;
  return Math.min(Math.max(normalized, min), max);
}

function hydrateTaskJob(row: TaskJobRow): TaskJob {
  const { payload_json, progress_json, result_json, error, run_after, started_at, completed_at, ...rest } = row;
  return {
    ...rest,
    status: normalizeTaskJobStatus(row.status),
    trigger_source: normalizeTaskTriggerSource(row.trigger_source),
    priority: clampInteger(row.priority, -100, 100),
    payload: parseJsonObject(payload_json),
    progress: parseJsonObject(progress_json),
    result: result_json ? parseJsonObject(result_json) : undefined,
    error: error ?? undefined,
    run_after: run_after ?? undefined,
    started_at: started_at ?? undefined,
    completed_at: completed_at ?? undefined,
    attempts: clampInteger(row.attempts, 0, 1000),
    max_attempts: clampInteger(row.max_attempts, 1, 10)
  };
}

function mapPetNotificationRow(row: PetNotificationRow): PetNotification {
  return {
    id: row.id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    kind: row.kind,
    source: row.source,
    title: row.title,
    body: row.body,
    target_kind: row.target_kind,
    target_id: row.target_id,
    action: row.action,
    status: row.status,
    auto_dismiss_ms: clampInteger(row.auto_dismiss_ms, 1500, 15_000),
    dedupe_key: row.dedupe_key,
    metadata: parseJsonObject(row.metadata_json)
  };
}

function hydrateArchiveRecord(row: ArchiveRecordRow): ArchiveRecord {
  return {
    ...row,
    object_type: row.object_type as ArchiveObjectType,
    assets_dir: row.assets_dir ?? undefined,
    reason: row.reason ?? undefined
  };
}

function normalizeTaskJobStatus(value?: string): TaskJobStatus {
  return taskJobStatuses.includes(value as TaskJobStatus) ? (value as TaskJobStatus) : "queued";
}

function normalizeTaskTriggerSource(value?: string): TaskTriggerSource {
  return taskTriggerSources.includes(value as TaskTriggerSource) ? (value as TaskTriggerSource) : "manual";
}

function normalizeOptionalIso(value?: string): string | undefined {
  const normalized = value?.trim();
  return normalized || undefined;
}

function hydrateSeaTalkSubscription(row: SeaTalkSubscriptionRow): SeaTalkSubscription {
  return {
    ...row,
    kind: normalizeSeaTalkSubscriptionKind(row.kind),
    enabled: Boolean(row.enabled),
    workspace_id: row.workspace_id ?? undefined,
    conversation_id: row.conversation_id ?? undefined,
    conversation_name: row.conversation_name ?? undefined,
    bot_id: row.bot_id ?? undefined,
    bot_name: row.bot_name ?? undefined,
    secret: row.secret ?? undefined,
    route_mode: normalizeInboundRouteModeValue(row.route_mode),
    capture_mode: normalizeSeaTalkSubscriptionCaptureMode(row.capture_mode),
    keywords: parseStringArray(row.keywords_json),
    project: row.project ?? undefined,
    topics: parseStringArray(row.topics_json),
    last_event_at: row.last_event_at ?? undefined,
    last_error: row.last_error ?? undefined
  };
}

function normalizeSeaTalkSubscriptionInput(input: SeaTalkSubscriptionInput, now: string): SeaTalkSubscription {
  const kind = normalizeSeaTalkSubscriptionKind(input.kind);
  const name =
    normalizeOptionalString(input.name) ||
    normalizeOptionalString(input.conversation_name) ||
    normalizeOptionalString(input.bot_name) ||
    normalizeOptionalString(input.conversation_id) ||
    normalizeOptionalString(input.bot_id) ||
    (kind === "group" ? "SeaTalk Group" : "SeaTalk Bot");
  return {
    id: randomUUID(),
    created_at: now,
    updated_at: now,
    kind,
    enabled: input.enabled ?? true,
    name,
    workspace_id: normalizeOptionalString(input.workspace_id),
    conversation_id: normalizeOptionalString(input.conversation_id),
    conversation_name: normalizeOptionalString(input.conversation_name),
    bot_id: normalizeOptionalString(input.bot_id),
    bot_name: normalizeOptionalString(input.bot_name),
    secret: normalizeOptionalString(input.secret),
    route_mode: normalizeInboundRouteModeValue(input.route_mode),
    capture_mode: normalizeSeaTalkSubscriptionCaptureMode(input.capture_mode),
    keywords: normalizeStringList(input.keywords),
    project: normalizeOptionalString(input.project),
    topics: normalizeStringList(input.topics)
  };
}

function serializeSeaTalkSubscription(subscription: SeaTalkSubscription): Record<string, unknown> {
  return {
    ...subscription,
    enabled: subscription.enabled ? 1 : 0,
    workspace_id: subscription.workspace_id ?? null,
    conversation_id: subscription.conversation_id ?? null,
    conversation_name: subscription.conversation_name ?? null,
    bot_id: subscription.bot_id ?? null,
    bot_name: subscription.bot_name ?? null,
    secret: subscription.secret ?? null,
    keywords_json: JSON.stringify(subscription.keywords),
    project: subscription.project ?? null,
    topics_json: JSON.stringify(subscription.topics),
    last_event_at: subscription.last_event_at ?? null,
    last_error: subscription.last_error ?? null
  };
}

function normalizeSeaTalkSubscriptionKind(value?: string): SeaTalkSubscriptionKind {
  return seaTalkSubscriptionKinds.includes(value as SeaTalkSubscriptionKind) ? (value as SeaTalkSubscriptionKind) : "group";
}

function normalizeSeaTalkSubscriptionCaptureMode(value?: string): SeaTalkSubscriptionCaptureMode {
  return seaTalkSubscriptionCaptureModes.includes(value as SeaTalkSubscriptionCaptureMode)
    ? (value as SeaTalkSubscriptionCaptureMode)
    : "all_messages";
}

function normalizeInboundRouteModeValue(value?: string): InboundRouteMode {
  return inboundRouteModes.includes(value as InboundRouteMode) ? (value as InboundRouteMode) : "capture";
}

function normalizeOptionalString(value?: string): string | undefined {
  const normalized = value?.trim();
  return normalized || undefined;
}

function normalizeOptionalStringPatch(input: string | undefined, existing: string | undefined): string | undefined {
  return input === undefined ? existing : normalizeOptionalString(input);
}

function normalizeStringList(values?: string[]): string[] {
  const normalized = new Set<string>();
  for (const value of values ?? []) {
    const item = value.trim();
    if (item) normalized.add(item);
  }
  return [...normalized];
}

function hydrateSeaTalkLaterConfig(row: SeaTalkLaterConfigRow | undefined): SeaTalkLaterIntegrationConfig {
  return {
    enabled: Boolean(row?.enabled),
    seatalk_dir: row?.seatalk_dir || DEFAULT_SEATALK_DIR,
    seatalk_app: row?.seatalk_app || DEFAULT_SEATALK_APP,
    chrome_path: row?.chrome_path || DEFAULT_SEATALK_CHROME,
    sqlite_helper_path: row?.sqlite_helper_path || DEFAULT_SEATALK_SQLITE_HELPER,
    poll_interval_ms: clampInteger(row?.poll_interval_ms ?? 60 * 60_000, 15 * 60_000, 24 * 60 * 60_000),
    import_existing: row?.import_existing === undefined ? false : Boolean(row.import_existing),
    allow_ref_only_leads: row?.allow_ref_only_leads === undefined ? false : Boolean(row.allow_ref_only_leads),
    self_chat_enabled: row?.self_chat_enabled === undefined ? false : Boolean(row.self_chat_enabled),
    self_chat_conversation_id: row?.self_chat_conversation_id ?? undefined,
    self_chat_conversation_name: row?.self_chat_conversation_name ?? undefined,
    self_chat_user_id: row?.self_chat_user_id ?? undefined,
    self_chat_user_email: row?.self_chat_user_email ?? undefined,
    self_chat_last_event_at: row?.self_chat_last_event_at ?? undefined,
    self_chat_last_error: row?.self_chat_last_error ?? undefined,
    initialized_at: row?.initialized_at ?? undefined,
    last_sync_at: row?.last_sync_at ?? undefined,
    last_success_at: row?.last_success_at ?? undefined,
    last_error: row?.last_error ?? undefined,
    last_warning: row?.last_warning ?? undefined,
    last_duration_ms: row?.last_duration_ms ?? undefined,
    last_refs_count: row?.last_refs_count ?? undefined,
    last_created_count: row?.last_created_count ?? undefined,
    consecutive_failures: row?.consecutive_failures ?? 0,
    last_source_fingerprint: row?.last_source_fingerprint ?? undefined
  };
}

function hydrateObsidianConfig(row: ObsidianConfigRow | undefined): ObsidianIntegrationConfig {
  return {
    enabled: Boolean(row?.enabled),
    vault_path: row?.vault_path || "",
    poll_interval_ms: clampInteger(row?.poll_interval_ms ?? DEFAULT_OBSIDIAN_POLL_INTERVAL_MS, 60_000, 24 * 60 * 60_000),
    import_existing: row?.import_existing === undefined ? false : Boolean(row.import_existing),
    initialized_at: row?.initialized_at ?? undefined,
    last_sync_at: row?.last_sync_at ?? undefined,
    last_success_at: row?.last_success_at ?? undefined,
    last_error: row?.last_error ?? undefined,
    last_warning: row?.last_warning ?? undefined,
    last_duration_ms: row?.last_duration_ms ?? undefined,
    last_files_seen: row?.last_files_seen ?? undefined,
    last_created_count: row?.last_created_count ?? undefined,
    last_skipped_count: row?.last_skipped_count ?? undefined,
    consecutive_failures: row?.consecutive_failures ?? 0,
    last_scan_cursor: row?.last_scan_cursor ?? undefined
  };
}

function hydrateTelegramConfig(row: TelegramConfigRow | undefined, pairedChats: TelegramPairedChat[]): TelegramIntegrationConfig {
  return {
    enabled: Boolean(row?.enabled),
    bot_token: row?.bot_token ?? "",
    bot_id: row?.bot_id ?? undefined,
    bot_username: row?.bot_username ?? undefined,
    bot_first_name: row?.bot_first_name ?? undefined,
    poll_interval_ms: clampInteger(row?.poll_interval_ms ?? 60_000, 60_000, 60 * 60_000),
    long_poll_timeout_sec: clampInteger(row?.long_poll_timeout_sec ?? 25, 1, 50),
    auto_ack: row?.auto_ack === undefined ? true : Boolean(row.auto_ack),
    last_update_id: row?.last_update_id ?? undefined,
    last_sync_at: row?.last_sync_at ?? undefined,
    last_received_at: row?.last_received_at ?? undefined,
    last_error: row?.last_error ?? undefined,
    webhook_url: row?.webhook_url ?? undefined,
    paired_chats: pairedChats
  };
}

function hydrateTelegramPairedChat(row: TelegramPairedChatRow): TelegramPairedChat {
  return {
    chat_id: row.chat_id,
    chat_type: row.chat_type,
    user_id: row.user_id ?? undefined,
    username: row.username ?? undefined,
    display_name: row.display_name ?? undefined,
    paired_at: row.paired_at,
    last_seen_at: row.last_seen_at ?? undefined,
    enabled: Boolean(row.enabled)
  };
}

function hydrateQQBotConfig(row: QQBotConfigRow | undefined, pairedConversations: QQBotPairedConversation[]): QQBotIntegrationConfig {
  return {
    enabled: Boolean(row?.enabled),
    mode: row?.mode === "developer_bot" ? "developer_bot" : "team_relay",
    app_id: row?.app_id ?? "",
    app_secret: row?.app_secret ?? "",
    event_secret: row?.event_secret ?? "",
    relay_base_url: row?.relay_base_url ?? "",
    relay_route_key: row?.relay_route_key ?? "",
    relay_pull_secret: row?.relay_pull_secret ?? "",
    relay_poll_interval_ms: clampInteger(row?.relay_poll_interval_ms ?? 60_000, 60_000, 60 * 60_000),
    sandbox: row?.sandbox === undefined ? true : Boolean(row.sandbox),
    auto_ack: row?.auto_ack === undefined ? true : Boolean(row.auto_ack),
    require_pairing: row?.require_pairing === undefined ? true : Boolean(row.require_pairing),
    last_token_expires_at: row?.last_token_expires_at ?? undefined,
    last_event_at: row?.last_event_at ?? undefined,
    last_relay_sync_at: row?.last_relay_sync_at ?? undefined,
    last_relay_error: row?.last_relay_error ?? undefined,
    last_error: row?.last_error ?? undefined,
    paired_conversations: pairedConversations
  };
}

function hydrateQQBotPairedConversation(row: QQBotPairedConversationRow): QQBotPairedConversation {
  return {
    conversation_id: row.conversation_id,
    conversation_type: row.conversation_type,
    guild_id: row.guild_id ?? undefined,
    channel_id: row.channel_id ?? undefined,
    group_id: row.group_id ?? undefined,
    user_id: row.user_id ?? undefined,
    display_name: row.display_name ?? undefined,
    paired_at: row.paired_at,
    last_seen_at: row.last_seen_at ?? undefined,
    enabled: Boolean(row.enabled)
  };
}

function hydrateBrainPrompt(row: BrainPromptRow): BrainPromptConfig {
  return {
    key: row.key,
    label: row.label,
    prompt: row.prompt,
    default_prompt: row.default_prompt,
    updated_at: row.updated_at
  };
}

interface ThreadProposal {
  type: ThreadType;
  title: string;
  description?: string;
  problem: string;
  question: string;
  answer?: string;
  reason: string;
}

function inferThreadProposals(lead: Lead): ThreadProposal[] {
  const content = lead.raw_content.trim();
  const tagSet = new Set(lead.knowledge_tags.map((tag) => tag.toLocaleLowerCase()));
  const proposals: ThreadProposal[] = [];
  const requestedTargetType = readRequestedTargetType(lead.meta);
  const distributionCompile = readLeadDistributionCompile(lead.meta);

  if (requestedTargetType && requestedTargetType !== "lead") {
    const targetType = requestedTargetType;
    return [
      {
        type: targetType,
        title: distributionCompile?.title || lead.summary || summarizeLead(content),
        description: distributionCompile?.description || content,
        problem:
          distributionCompile?.problem ??
          (targetType === "follow_up" ? "" : targetType === "verification" ? inferInsightText(content) : inferProblemText(content)),
        question:
          distributionCompile?.question ??
          (targetType === "verification" ? inferInsightBasisQuestionText(content) : targetType === "follow_up" ? inferQuestionText(content) : ""),
        answer: distributionCompile?.answer,
        reason: "lead_requested_target_type"
      }
    ];
  }

  const looksLikeGap =
    tagSet.has("gap") ||
    /gap|知识缺口|不清楚|待确认|需要澄清|unknown|open question|\?|？|是否|如何|怎么|为什么|有没有|能不能/i.test(content);
  const looksLikeBadcase =
    tagSet.has("badcase") ||
    /badcase|bad case|失败|故障|问题|投诉|卡住|异常|错误|bug|回退|负向|痛点|不符合预期|事故|失败案例/i.test(content);
  const looksLikeGoodcase =
    tagSet.has("goodcase") ||
    /goodcase|good case|成功|正向|有效|复用|增长|改善|提升|亮点|最佳实践|值得推广|成功案例/i.test(content);
  const looksLikeInsight =
    tagSet.has("verification") ||
    tagSet.has("insight") ||
    /insight|key finding|finding|结论|洞察|发现|判断|可见|说明|表明|意味着|汇报|report angle|verification|验证|实验|experiment|hypothesis|假设|指标|成功标准|AB|A\/B|测试方案|验证条件/i.test(content);
  const looksLikeIdea =
    tagSet.has("idea") ||
    /idea|想法|灵感|可以尝试|建议|proposal|maybe|我觉得|应该|不应该|不需要|没必要|可以优化|优化|影响.*(?:留存|转化|体验)|用户.*(?:留存|体验)/i.test(
      content
    );

  if (looksLikeInsight) {
    proposals.push({
      type: "verification",
      title: lead.summary || summarizeLead(content),
      description: content,
      problem: inferInsightText(content),
      question: inferInsightBasisQuestionText(content),
      reason: "lead_matches_insight_signal"
    });
  }

  if (looksLikeBadcase) {
    proposals.push({
      type: "badcase",
      title: lead.summary || summarizeLead(content),
      description: content,
      problem: inferProblemText(content),
      question: "",
      reason: "lead_matches_badcase_signal"
    });
  }

  if (looksLikeGoodcase) {
    proposals.push({
      type: "goodcase",
      title: lead.summary || summarizeLead(content),
      description: content,
      problem: inferProblemText(content),
      question: "",
      reason: "lead_matches_goodcase_signal"
    });
  }

  if (looksLikeIdea) {
    proposals.push({
      type: "idea",
      title: lead.summary || summarizeLead(content),
      description: content,
      problem: inferProblemText(content),
      question: "",
      reason: "lead_matches_idea_signal"
    });
  }

  if (looksLikeGap && proposals.length === 0) {
    proposals.push({
      type: "follow_up",
      title: lead.summary || summarizeLead(content),
      description: content,
      problem: "",
      question: inferQuestionText(content),
      reason: "lead_gap_signal_as_follow_up"
    });
  }

  return proposals.length > 0
    ? proposals
    : [
        {
          type: "follow_up",
          title: lead.summary || summarizeLead(content),
          description: content,
          problem: "",
          question: inferQuestionText(content),
          reason: "lead_fallback_follow_up"
        }
      ];
}

function readRequestedTargetType(meta: Record<string, unknown>): ThreadType | "lead" | undefined {
  const value = meta.requested_target_type;
  if (typeof value !== "string") return undefined;
  if (!leadCompileTargetTypes.includes(value as (typeof leadCompileTargetTypes)[number])) return undefined;
  if (value === "lead") return "lead";
  return value as ThreadType;
}

function readLeadDistributionCompile(meta: Record<string, unknown>):
  | {
      title?: string;
      description?: string;
      visual_description?: string;
      business_meaning?: string;
      problem?: string;
      question?: string;
      answer?: string;
    }
  | undefined {
  const value = meta.lead_distribution_compile;
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const visualDescription = readCompileString(record.visual_description);
  const businessMeaning = readCompileString(record.business_meaning);
  return {
    title: readCompileString(record.title),
    description: readCompileString(record.description) ?? visualDescription ?? businessMeaning,
    visual_description: visualDescription,
    business_meaning: businessMeaning,
    problem: readCompileString(record.problem),
    question: readCompileString(record.question),
    answer: readCompileString(record.answer)
  };
}

function readCompileString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function summarizeLead(content: string): string {
  const firstLine = content.split("\n").find((line) => line.trim().length > 0)?.trim() ?? "";
  return firstLine.length <= 96 ? firstLine : `${firstLine.slice(0, 94)}...`;
}

function inferProblemText(content: string): string {
  const firstSentence = content.split(/[。.!?\n]/).map((item) => item.trim()).find(Boolean);
  return firstSentence ? `围绕「${firstSentence.slice(0, 80)}」形成可推进的方案。` : "";
}

function inferQuestionText(content: string): string {
  if (content.includes("?") || content.includes("？")) {
    return content.split(/\n/).find((line) => /[?？]/.test(line))?.trim() ?? "这里需要补充哪些关键信息？";
  }
  return "这里需要 human 补充哪些事实、边界或决策信息？";
}

function inferInsightText(content: string): string {
  const firstSentence = content.split(/[。.!?\n]/).map((item) => item.trim()).find(Boolean);
  return firstSentence ? `关键结论：${firstSentence.slice(0, 120)}` : "";
}

function inferInsightBasisQuestionText(content: string): string {
  const topicHint = content.match(/topic[:：]\s*([^\n,，]+)/i)?.[1]?.trim();
  return topicHint
    ? `围绕 ${topicHint}，这个结论的依据、影响和汇报角度是什么？`
    : "这个结论的依据、影响和适合写进汇报的角度是什么？";
}

function buildEvidenceTopics(lead: Lead): string[] {
  return normalizeTagList(["evidence", ...lead.knowledge_tags, ...lead.classification_tags]).filter(
    (tag) => tag.toLocaleLowerCase() !== "note"
  );
}

function readStringMeta(meta: Record<string, unknown>, key: string): string | undefined {
  const value = meta[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}

export function resolveDbPath(): string {
  if (process.env.SPA_DB_PATH || process.env.POA_DB_PATH) {
    return process.env.SPA_DB_PATH || process.env.POA_DB_PATH || "";
  }
  if (process.env.SPA_DATA_DIR?.trim()) {
    return path.join(process.env.SPA_DATA_DIR.trim(), "memory.sqlite");
  }

  return path.join(os.homedir(), "Library", "Application Support", "SPA", "memory.sqlite");
}
