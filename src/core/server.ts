import cors from "cors";
import express from "express";
import mammoth from "mammoth";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type {
  BrainLlmProviderPatch,
  BrainPromptKey,
  BrainPromptPatch,
  BrainProvider,
  BrainVisionProvider,
  BrainVisionProviderPatch,
  CaptureEventInput,
  ClipboardJudgeInput,
  ClipboardJudgeResponse,
  ChatKnowledgeSource,
  ChatMessageInput,
  ChatMode,
  Lead,
  MemoryEntry,
  MergePortalPairAcceptResult,
  MergePortalPairPreviewResult,
  MergePortalTopicMeta,
  Metric,
  MetricAccessKeyScope,
  MetricAccessPrincipal,
  MetricInput,
  MetricPatch,
  MetricSet,
  MetricSetInput,
  MetricSetTree,
  MetricSetPatch,
  MetricValueUpdateInput,
  ObsidianIntegrationPatch,
  ObsidianSyncResult,
  PetNotificationInput,
  ProactiveSuggestion,
  ProactiveSuggestionConfidence,
  Project,
  ProjectTopicKey,
  QQBotEventIntakeResult,
  QQBotIntegrationPatch,
  QQBotRelaySyncResult,
  SeaTalkGroupSyncResult,
  SeaTalkLaterIntegrationPatch,
  SeaTalkLaterSyncResult,
  SeaTalkMessageIntakeResult,
  SeaTalkSubscription,
  SeaTalkSubscriptionInput,
  SeaTalkSubscriptionPatch,
  SuggestionScanResponse,
  Thread,
  ThreadType,
  TelegramSyncResult,
  WhiteboardCanvas,
  WeeklyTemplateSpaFormat
} from "../shared/types";
import { runOpenAICompatibleChatCompletion } from "./brain";
import type { OpenAICompatibleChatMessage } from "./brain";
import { MemoryStore, resolveDbPath } from "./db";
import { coreLogger, errorMessage, getDiagnosticRunId, timedFields } from "./diagnostics";
import { captureImageLead, resolveLeadImageDir } from "./lead-assets";
import {
  appendArtifactProposal,
  applyArtifactProposal,
  createArtifactProposal,
  dismissArtifactProposal,
  listArtifactProposals
} from "./services/artifact-proposal-service";
import { fetchMergePortalMetricsList } from "./merge-portal-metrics";
import { resolveMergePortalApiBase } from "./merge-portal-config";
import {
  assertMetricReadAccess,
  assertMetricWriteAccess,
  filterMetricSetTreeForPrincipal,
  includeMetricEmail,
  metricEmailCanRead,
  normalizeMetricEmail
} from "./metrics-permission-policy";
import { ObsidianIntegrationWorker } from "./obsidian";
import { QQBotConnector } from "./qq-bot";
import { SeaTalkConnector } from "./seatalk";
import { SeaTalkLaterIntegrationWorker } from "./seatalk-later";
import { ArchiveService } from "./services/archive-service";
import { ArtifactService } from "./services/artifact-service";
import { ActionRunService } from "./services/action-run-service";
import { buildCaptureCenterSummary } from "./services/capture-center-service";
import { CaptureIngestionService } from "./services/capture-ingestion-service";
import { DocumentImportService } from "./services/document-import-service";
import { PetNotificationService } from "./services/pet-notification-service";
import { runSeaTalkGroupSyncScaffold } from "./services/seatalk-group-tracking";
import { TaskManager } from "./services/task-manager";
import { TelegramIntegrationWorker } from "./telegram";
import {
  applyTopicSignalHighlights,
  buildLatestTopicSignals
} from "../shared/topic-report-composer";
import {
  actionRunStatuses,
  brainAgentProfileIds,
  brainPromptKeys,
  brainProviderTypes,
  brainVisionProviderTypes,
  archiveObjectTypes,
  chatModes,
  compileFeedbackEventTypes,
  captureInputModes,
  entryStatuses,
  entryTypes,
  inboundMessageStatuses,
  inboundRouteModes,
  leadCompileTargetTypes,
  leadStatuses,
  metricAccessKeyScopes,
  metricSetItemLevels,
  metricSetStatuses,
  metricStatuses,
  metricUpdateSources,
  metricValueTypes,
  proactiveSuggestionConfidences,
  projectAccessTokenScopes,
  projectKinds,
  projectTopicKeyKinds,
  projectTopicKeyMatchTypes,
  seaTalkSubscriptionCaptureModes,
  seaTalkSubscriptionKinds,
  whiteboardStatuses,
  weeklyImportFormats,
  weeklyReportStatuses,
  weeklyTemplateParseStatuses,
  weeklyTemplateSourceTypes,
  weeklyTemplateStatuses,
  taskJobStatuses,
  taskTriggerSources,
  threadStatuses,
  threadTypes
} from "../shared/types";
import { petPersonas } from "../shared/pet";
import { buildBrainAgents, buildBrainRuntimes, buildBrainSkills } from "./brain-agent-registry";
import { applyHighlightResponseJson, buildHighlightFallbackRun, formatHighlightPromptInput } from "./topic-report-composer";

const SEATALK_LATER_SYNC_TASK_TYPE = "seatalk.later.sync";
const OBSIDIAN_SYNC_TASK_TYPE = "obsidian.sync";
const TELEGRAM_SYNC_TASK_TYPE = "telegram.sync";
const QQ_BOT_RELAY_SYNC_TASK_TYPE = "qq-bot.relay.sync";
const SEATALK_GROUP_SYNC_TASK_TYPE = "seatalk.group.sync";

class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

const captureSchema = z.object({
  content: z.string().min(1),
  source: z.string().optional(),
  occurred_at: z.string().optional(),
  project: z.string().nullable().optional(),
  topics: z.array(z.string()).optional(),
  type: z.enum(entryTypes).optional(),
  status: z.enum(entryStatuses).optional()
});

const listEntriesSchema = z.object({
  project: z.string().optional(),
  topic: z.string().optional(),
  type: z.enum(entryTypes).optional(),
  status: z.enum(entryStatuses).optional(),
  q: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  occurred_from: z.string().optional(),
  occurred_to: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional()
});

const updateEntrySchema = z.object({
  raw_content: z.string().optional(),
  summary: z.string().optional(),
  source: z.string().optional(),
  project: z.string().nullable().optional(),
  topics: z.array(z.string()).optional(),
  type: z.enum(entryTypes).optional(),
  status: z.enum(entryStatuses).optional()
});

const weeklyDraftSchema = z.object({
  weekStart: z.string().optional(),
  knowledgeFrom: z.string().optional(),
  knowledgeTo: z.string().optional(),
  projects: z.array(z.string()).optional(),
  topics: z.array(z.string()).optional(),
  template_id: z.string().optional(),
  source_thread_ids: z.array(z.string()).max(50).optional(),
  focus_notes: z.string().optional(),
  focus_notes_push_signal: z.boolean().optional(),
  composer_trace: z
    .object({
      selected_signal_ids: z.array(z.string()).optional(),
      focus_notes_push_signal: z.boolean().optional(),
      ai_highlight_run_id: z.string().optional(),
      ai_highlight_source: z.enum(["llm", "fallback"]).optional(),
      submit_checks: z.array(z.object({ code: z.string(), level: z.enum(["warning", "blocking"]), message: z.string() })).optional()
    })
    .optional(),
  portalMemberTemplate: z
    .object({
      role_key: z.string(),
      label: z.string(),
      markdown: z.string(),
      source: z.enum(["topic_template_family", "legacy_pic_output_only"])
    })
    .optional()
});

const topicReportHighlightSchema = z.object({
  signal_ids: z.array(z.string()).max(50),
  previous_report_id: z.string().optional()
});

const weeklyTemplateFormatSchema = z.custom<WeeklyTemplateSpaFormat>(
  (value) => Boolean(value && typeof value === "object" && !Array.isArray(value)),
  "Expected SPA weekly template format object"
);

const weeklyTemplateSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  source_type: z.enum(weeklyTemplateSourceTypes).optional(),
  source_filename: z.string().optional(),
  raw_content: z.string().optional(),
  spa_format: weeklyTemplateFormatSchema.optional(),
  parse_status: z.enum(weeklyTemplateParseStatuses).optional(),
  parse_notes: z.string().optional(),
  status: z.enum(weeklyTemplateStatuses).optional()
});

const weeklyTemplateImportSchema = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
  source_type: z.enum(weeklyTemplateSourceTypes).refine((value) => value !== "manual", "Template import must be markdown or docx"),
  filename: z.string().optional(),
  content: z.string().optional(),
  content_base64: z.string().optional(),
  extracted_text: z.string().optional(),
  ai_parsed_format: weeklyTemplateFormatSchema.optional()
});

const weeklyTemplatePatchSchema = weeklyTemplateSchema.partial();

const weeklyReportFiltersSchema = z.object({
  weekStart: z.string().optional(),
  status: z.enum(weeklyReportStatuses).optional(),
  project: z.string().optional(),
  template_id: z.string().optional(),
  knowledgeFrom: z.string().optional(),
  knowledgeTo: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional()
});

const weeklyReportPatchSchema = z.object({
  title: z.string().optional(),
  status: z.enum(weeklyReportStatuses).optional(),
  draft_markdown: z.string().optional(),
  content_markdown: z.string().optional(),
  ai_review_markdown: z.string().optional(),
  human_notes: z.string().optional()
});

const weeklyReportImportSchema = z.object({
  format: z.enum(weeklyImportFormats),
  filename: z.string().optional(),
  content: z.string().optional(),
  content_base64: z.string().optional(),
  extracted_text: z.string().optional(),
  weekStart: z.string().optional(),
  projects: z.array(z.string()).optional(),
  topics: z.array(z.string()).optional(),
  template_id: z.string().optional(),
  status: z.enum(weeklyReportStatuses).optional()
});

const weeklyReportExportQuerySchema = z.object({
  format: z
    .preprocess((value) => (value === "md" ? "markdown" : value), z.enum(weeklyImportFormats))
    .optional()
    .default("markdown")
});

const projectWeeklyExportQuerySchema = z.object({
  format: z
    .preprocess((value) => (value === "md" ? "markdown" : value), z.enum(weeklyImportFormats))
    .optional()
    .default("markdown"),
  weekStart: z.string().optional(),
  knowledgeFrom: z.string().optional(),
  knowledgeTo: z.string().optional()
});

const projectAccessTokenSchema = z.object({
  name: z.string().optional(),
  scopes: z.array(z.enum(projectAccessTokenScopes)).optional(),
  expires_at: z.string().optional()
});

const projectTopicKeySchema = z
  .object({
    key: z.string().min(1),
    label: z.string().optional(),
    kind: z.enum(projectTopicKeyKinds).optional(),
    match_type: z.enum(projectTopicKeyMatchTypes).optional(),
    enabled: z.boolean().optional(),
    merge_trigger: z.boolean().optional(),
    merge_target_key: z.string().optional(),
    push_route_key: z.string().optional(),
    portal_topic_meta: z.custom<MergePortalTopicMeta>(
      (value) => Boolean(value && typeof value === "object" && !Array.isArray(value)),
      "Expected Merge Portal topic metadata object"
    ).optional()
  })
  .strict();

const projectTopicKeyPatchSchema = projectTopicKeySchema.partial();

const projectStatusSchema = z.enum(["active", "paused", "archived"]);

const createProjectSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  kind: z.enum(projectKinds).optional(),
  status: projectStatusSchema.optional()
});

const updateProjectSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  kind: z.enum(projectKinds).optional(),
  status: projectStatusSchema.optional()
});

const metricFiltersSchema = z.object({
  product_line_key: z.string().optional(),
  domain: z.string().optional(),
  status: z.enum(metricStatuses).optional(),
  q: z.string().optional(),
  limit: z.coerce.number().int().positive().max(1000).optional()
});

const metricSchema = z.object({
  product_line_key: z.string().min(1),
  key: z.string().min(1),
  name: z.string().min(1),
  definition_text: z.string().optional(),
  definition_sql: z.string().optional(),
  value_type: z.enum(metricValueTypes).optional(),
  unit: z.string().optional(),
  currency_code: z.string().optional(),
  current_value: z.string().optional(),
  current_value_raw: z.string().optional(),
  current_value_as_of: z.string().optional(),
  domains: z.array(z.string()).optional(),
  read_acl: z.array(z.string()).optional(),
  write_acl: z.array(z.string()).optional(),
  status: z.enum(metricStatuses).optional(),
  actor_email: z.string().optional(),
  actor_key_fingerprint: z.string().optional(),
  reason: z.string().optional(),
  source: z.enum(metricUpdateSources).optional()
});

const metricPatchSchema = metricSchema.omit({ product_line_key: true }).partial();

const metricValueUpdateSchema = z.object({
  current_value: z.string().min(1),
  current_value_raw: z.string().optional(),
  current_value_as_of: z.string().optional(),
  actor_email: z.string().optional(),
  actor_key_fingerprint: z.string().optional(),
  reason: z.string().optional(),
  source: z.enum(metricUpdateSources).optional()
});

const metricSetFiltersSchema = z.object({
  product_line_key: z.string().optional(),
  status: z.enum(metricSetStatuses).optional()
});

const metricAuditQuerySchema = z.object({
  limit: z.coerce.number().optional()
});

const metricSetSchema = z.object({
  product_line_key: z.string().min(1),
  key: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  admin_emails: z.array(z.string()).optional(),
  status: z.enum(metricSetStatuses).optional(),
  actor_email: z.string().optional()
});

const metricSetPatchSchema = metricSetSchema.omit({ product_line_key: true }).partial();

const metricSetItemSchema = z.object({
  id: z.string().optional(),
  metric_id: z.string().min(1),
  level: z.enum(metricSetItemLevels),
  parent_metric_id: z.string().optional(),
  sort_order: z.coerce.number().int().min(0).optional(),
  display_name_override: z.string().optional(),
  rollup_note: z.string().optional()
});

const metricSetItemsSaveSchema = z.object({
  actor_email: z.string().optional(),
  items: z.array(metricSetItemSchema)
});

const metricAccessKeyFiltersSchema = z.object({
  email: z.string().optional(),
  include_revoked: z.coerce.boolean().optional()
});

const metricAccessKeySchema = z.object({
  email: z.string().min(1),
  name: z.string().min(1),
  public_key: z.string().min(1),
  scopes: z.array(z.enum(metricAccessKeyScopes)).optional(),
  expires_at: z.string().optional()
});

const whiteboardCanvasSchema = z.custom<WhiteboardCanvas>(
  (value) => Boolean(value && typeof value === "object" && !Array.isArray(value)),
  "Expected whiteboard canvas object"
);

const listWhiteboardsSchema = z.object({
  folder_path: z.string().optional(),
  project: z.string().optional(),
  status: z.enum(whiteboardStatuses).optional(),
  q: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional()
});

const createWhiteboardSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  folder_path: z.string().optional(),
  project: z.string().nullable().optional(),
  status: z.enum(whiteboardStatuses).optional(),
  canvas: whiteboardCanvasSchema.optional()
});

const updateWhiteboardSchema = createWhiteboardSchema.partial();

const createLeadSchema = z.object({
  content: z.string().min(1),
  source: z.string().optional(),
  summary: z.string().optional(),
  status: z.enum(leadStatuses).optional(),
  knowledge_tags: z.array(z.string()).optional(),
  classification_tags: z.array(z.string()).optional(),
  project: z.string().nullable().optional(),
  topics: z.array(z.string()).optional(),
  meta: z.record(z.string(), z.unknown()).optional()
});

const documentImportDocxSchema = z.object({
  filename: z.string().min(1),
  content_base64: z.string().min(1)
});

const documentProposalTargetTypeSchema = z.union([z.enum(leadCompileTargetTypes), z.literal("report_source_only")]);

const documentProposalPatchSchema = z.object({
  title: z.string().min(1).optional(),
  summary: z.string().min(1).optional(),
  suggested_target_type: documentProposalTargetTypeSchema.optional(),
  suggested_topic_id: z.string().optional(),
  reason: z.string().optional()
});

const createImageLeadSchema = z
  .object({
    image_url: z.string().min(1).optional(),
    file_path: z.string().min(1).optional(),
    content_base64: z.string().min(1).optional(),
    filename: z.string().optional(),
    caption: z.string().optional(),
    summary: z.string().optional(),
    source: z.string().optional(),
    project: z.string().nullable().optional(),
    topics: z.array(z.string()).optional(),
    knowledge_tags: z.array(z.string()).optional(),
    classification_tags: z.array(z.string()).optional(),
    meta: z.record(z.string(), z.unknown()).optional()
  })
  .refine(
    (value) => [value.image_url, value.file_path, value.content_base64].filter((item) => Boolean(item?.trim())).length === 1,
    "Provide exactly one image_url, file_path, or content_base64."
  );

const listLeadsSchema = z.object({
  status: z.enum(leadStatuses).optional(),
  source: z.string().optional(),
  project: z.string().optional(),
  q: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional()
});

const inboundAttachmentSchema = z
  .object({
    kind: z.string().optional(),
    filename: z.string().optional(),
    mime_type: z.string().optional(),
    url: z.string().optional(),
    local_path: z.string().optional(),
    meta: z.record(z.string(), z.unknown()).optional()
  })
  .strict();

const createInboundMessageSchema = z
  .object({
    received_at: z.string().optional(),
    source_type: z.string().min(1),
    source_id: z.string().optional(),
    sender: z.string().optional(),
    route_mode: z.enum(inboundRouteModes).optional(),
    body: z.string().optional(),
    attachments: z.array(inboundAttachmentSchema).optional(),
    raw_payload: z.record(z.string(), z.unknown()).optional(),
    dedupe_key: z.string().optional(),
    status: z.enum(inboundMessageStatuses).optional()
  })
  .strict();

const captureSourceRefSchema = z
  .object({
    provider: z.string().min(1),
    workspace_id: z.string().optional(),
    conversation_id: z.string().optional(),
    conversation_name: z.string().optional(),
    sender_id: z.string().optional(),
    sender_name: z.string().optional(),
    message_id: z.string().optional(),
    timestamp: z.string().optional(),
    url: z.string().optional(),
    local_path: z.string().optional(),
    raw_ids: z.record(z.string(), z.string()).optional()
  })
  .strict();

const captureRouteSchema = z
  .object({
    route_mode: z.enum(inboundRouteModes).optional(),
    project: z.string().nullable().optional(),
    topics: z.array(z.string()).optional(),
    requested_target_type: z.enum(leadCompileTargetTypes).optional(),
    auto_compile: z.boolean().optional(),
    review_policy: z.enum(["inbox_first", "auto_route", "digest_review"]).optional()
  })
  .strict();

const captureEventSchema = z
  .object({
    source_type: z.string().min(1),
    source_id: z.string().optional(),
    input_mode: z.enum(captureInputModes).optional(),
    source_ref: captureSourceRefSchema.optional(),
    received_at: z.string().optional(),
    sender: z.string().optional(),
    body: z.string().optional(),
    attachments: z.array(inboundAttachmentSchema).optional(),
    raw_payload: z.record(z.string(), z.unknown()).optional(),
    dedupe_key: z.string().optional(),
    route: captureRouteSchema.optional()
  })
  .strict();

const listInboundMessagesSchema = z.object({
  source_type: z.string().optional(),
  status: z.enum(inboundMessageStatuses).optional(),
  route_mode: z.enum(inboundRouteModes).optional(),
  q: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional()
});

const routeInboundMessageSchema = z
  .object({
    route_mode: z.enum(inboundRouteModes).optional(),
    project: z.string().nullable().optional(),
    topics: z.array(z.string()).optional(),
    requested_target_type: z.enum(leadCompileTargetTypes).optional()
  })
  .strict()
  .optional();

const officeImConversationSchema = z
  .object({
    id: z.string().min(1),
    type: z.string().optional(),
    name: z.string().optional(),
    url: z.string().optional(),
    meta: z.record(z.string(), z.unknown()).optional()
  })
  .strict();

const officeImSenderSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    display_name: z.string().optional(),
    username: z.string().optional(),
    email: z.string().optional(),
    avatar_url: z.string().optional(),
    meta: z.record(z.string(), z.unknown()).optional()
  })
  .strict();

const officeImMessageSchema = z
  .object({
    id: z.string().optional(),
    timestamp: z.string().optional(),
    text: z.string().optional(),
    url: z.string().optional(),
    type: z.string().optional(),
    thread_id: z.string().optional(),
    meta: z.record(z.string(), z.unknown()).optional()
  })
  .strict();

const officeImMessageIntakeSchema = z
  .object({
    provider: z.string().min(1),
    workspace_id: z.string().optional(),
    tenant_id: z.string().optional(),
    conversation: officeImConversationSchema.optional(),
    sender: officeImSenderSchema.optional(),
    message: officeImMessageSchema.optional(),
    source_id: z.string().optional(),
    sender_name: z.string().optional(),
    received_at: z.string().optional(),
    body: z.string().optional(),
    attachments: z.array(inboundAttachmentSchema).optional(),
    route_mode: z.enum(inboundRouteModes).optional(),
    auto_route: z.boolean().optional(),
    requested_target_type: z.enum(leadCompileTargetTypes).optional(),
    auto_compile: z.boolean().optional(),
    review_policy: z.enum(["inbox_first", "auto_route", "digest_review"]).optional(),
    project: z.string().nullable().optional(),
    topics: z.array(z.string()).optional(),
    raw_payload: z.record(z.string(), z.unknown()).optional(),
    dedupe_key: z.string().optional()
  })
  .strict()
  .refine(
    (value) => Boolean((value.message?.text ?? value.body ?? "").trim()) || Boolean(value.attachments?.length),
    "Provide message.text, body, or at least one attachment."
  );

const updateLeadSchema = z.object({
  raw_content: z.string().optional(),
  summary: z.string().optional(),
  source: z.string().optional(),
  status: z.enum(leadStatuses).optional(),
  knowledge_tags: z.array(z.string()).optional(),
  classification_tags: z.array(z.string()).optional(),
  meta: z.record(z.string(), z.unknown()).optional()
});

const createThreadSchema = z.object({
  lead_id: z.string().optional(),
  type: z.enum(threadTypes),
  title: z.string().optional(),
  description: z.string().optional(),
  problem: z.string().optional(),
  question: z.string().optional(),
  answer: z.string().optional(),
  status: z.enum(threadStatuses).optional(),
  knowledge_tags: z.array(z.string()).optional(),
  classification_tags: z.array(z.string()).optional(),
  meta: z.record(z.string(), z.unknown()).optional()
});

const listThreadsSchema = z.object({
  type: z.enum(threadTypes).optional(),
  status: z.enum(threadStatuses).optional(),
  lead_id: z.string().optional(),
  project: z.string().optional(),
  q: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional()
});

const updateThreadSchema = createThreadSchema.omit({ lead_id: true, type: true }).partial();

const threadConversionDraftSchema = z
  .object({
    target_type: z.enum(threadTypes),
    instruction: z.string().optional()
  })
  .strict();

const artifactActionKeys = [
  "artifact.clarify_next_move",
  "artifact.extract_lesson",
  "artifact.extract_reusable_pattern",
  "artifact.shape_validation",
  "artifact.use_in_report"
] as const;

const createArtifactProposalSchema = z
  .object({
    action_key: z.enum(artifactActionKeys),
    instruction: z.string().optional()
  })
  .strict();

const updateArtifactProposalSchema = z
  .object({
    status: z.enum(["applied", "dismissed"]),
    comment: z.string().optional()
  })
  .strict();

const compileFeedbackEventSchema = z
  .object({
    object_type: z.enum(["lead", "thread"]),
    object_id: z.string().min(1),
    event_type: z.enum(compileFeedbackEventTypes),
    from_type: z.enum(threadTypes).optional(),
    to_type: z.enum(threadTypes).optional(),
    instruction: z.string().optional(),
    field_key: z.string().optional(),
    before: z.string().optional(),
    after: z.string().optional()
  })
  .strict();

const productSettingsPatchSchema = z
  .object({
    auto_compile_new_leads: z.boolean().optional(),
    archive_vault_path: z.string().optional(),
    merge_portal_origin: z.string().optional(),
    pet_enabled: z.boolean().optional(),
    pet_persona: z.enum(petPersonas).optional(),
    pet_capture_bubble_auto_dismiss_ms: z.number().int().min(1500).max(15000).optional(),
    pet_future_reminders_enabled: z.boolean().optional(),
    pet_future_reminder_frequency: z.enum(["daily", "startup_only", "off"]).optional()
  })
  .strict();

const petNotificationListSchema = z.object({
  after: z.string().optional(),
  limit: z.coerce.number().int().positive().max(50).optional()
});

const petNotificationMarkSchema = z
  .object({
    status: z.enum(["shown", "dismissed", "opened"])
  })
  .strict();

const archiveRequestSchema = z
  .object({
    object_type: z.enum(archiveObjectTypes),
    object_id: z.string().min(1),
    reason: z.string().optional(),
    vault_path: z.string().optional()
  })
  .strict();

const listArchiveRecordsSchema = z.object({
  object_type: z.enum(archiveObjectTypes).optional(),
  object_id: z.string().optional(),
  q: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional()
});

const archiveReasonSchema = z
  .object({
    reason: z.string().optional(),
    vault_path: z.string().optional()
  })
  .strict();

const brainProviderPatchSchema = z
  .object({
    base_url: z.string().optional(),
    api_key: z.string().optional(),
    model: z.string().optional(),
    temperature: z.coerce.number().min(0).max(2).optional(),
    max_tokens: z.coerce.number().int().positive().max(200_000).optional(),
    enabled: z.boolean().optional()
  })
  .strict();

const brainConfigProvidersPatchSchema = z
  .object({
    openai: brainProviderPatchSchema.optional(),
    deepseek: brainProviderPatchSchema.optional(),
    glm: brainProviderPatchSchema.optional(),
    custom: brainProviderPatchSchema.optional()
  })
  .strict();

const brainConfigPatchSchema = z.union([
  brainProviderPatchSchema.extend({ provider: z.enum(brainProviderTypes) }),
  z
    .object({
      providers: brainConfigProvidersPatchSchema
    })
    .strict()
]);

const brainVisionProviderPatchSchema = z
  .object({
    base_url: z.string().optional(),
    api_key: z.string().optional(),
    model: z.string().optional(),
    temperature: z.coerce.number().min(0).max(2).optional(),
    max_tokens: z.coerce.number().int().positive().max(200_000).optional(),
    enabled: z.boolean().optional()
  })
  .strict();

const brainVisionConfigProvidersPatchSchema = z
  .object({
    siliconflow: brainVisionProviderPatchSchema.optional(),
    custom: brainVisionProviderPatchSchema.optional()
  })
  .strict();

const brainVisionConfigPatchSchema = z.union([
  brainVisionProviderPatchSchema.extend({ provider: z.enum(brainVisionProviderTypes) }),
  z
    .object({
      providers: brainVisionConfigProvidersPatchSchema
    })
    .strict()
]);

const brainPromptPatchValueSchema = z.union([
  z.string().min(1),
  z
    .object({
      prompt: z.string().min(1)
    })
    .strict()
]);

const brainPromptMapPatchSchema = z
  .object({
    chat_assistant: brainPromptPatchValueSchema.optional(),
    lead_triage: brainPromptPatchValueSchema.optional(),
    clipboard_judge: brainPromptPatchValueSchema.optional(),
    lead_distribution_compile: brainPromptPatchValueSchema.optional(),
    vision_understanding: brainPromptPatchValueSchema.optional(),
    thread_proposal: brainPromptPatchValueSchema.optional(),
    gap_question: brainPromptPatchValueSchema.optional(),
    follow_up_compile: brainPromptPatchValueSchema.optional(),
    badcase_compile: brainPromptPatchValueSchema.optional(),
    goodcase_compile: brainPromptPatchValueSchema.optional(),
    idea_compile: brainPromptPatchValueSchema.optional(),
    verification_compile: brainPromptPatchValueSchema.optional(),
    weekly_draft: brainPromptPatchValueSchema.optional(),
    merge_knowledge: brainPromptPatchValueSchema.optional(),
    suggestion_scan: brainPromptPatchValueSchema.optional()
  })
  .strict();

const brainPromptsPatchSchema = z.union([
  brainPromptMapPatchSchema,
  z
    .object({
      prompts: brainPromptMapPatchSchema
    })
    .strict()
]);

const brainTestSchema = z
  .object({
    provider: z.enum(brainProviderTypes).optional(),
    prompt_key: z.enum(brainPromptKeys).optional(),
    message: z.string().optional(),
    dry_run: z.boolean().optional()
  })
  .strict()
  .optional();

const brainVisionTestSchema = z
  .object({
    provider: z.enum(brainVisionProviderTypes).optional(),
    dry_run: z.boolean().optional()
  })
  .strict()
  .optional();

const brainRunsQuerySchema = z.object({
  action_key: z.string().optional(),
  target_ref: z.string().optional(),
  agent_id: z.enum(brainAgentProfileIds).optional(),
  runtime_id: z.string().optional(),
  status: z.enum(actionRunStatuses).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional()
});

const clipboardJudgeSchema = z
  .object({
    kind: z.enum(["text", "link", "image", "document"]),
    text: z.string().optional(),
    preview: z.string().optional(),
    data_url: z.string().optional(),
    mime_type: z.string().optional(),
    filename: z.string().optional(),
    path: z.string().optional(),
    requested_target_type: z.enum(leadCompileTargetTypes).optional()
  })
  .strict();

const chatMessageSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(12_000)
  })
  .strict();

const chatRequestSchema = z
  .object({
    message: z.string().min(1).max(12_000),
    mode: z.enum(chatModes).optional().default("ask"),
    messages: z.array(chatMessageSchema).max(20).optional()
  })
  .strict();

const suggestionScanSchema = z
  .object({
    force: z.boolean().optional().default(false)
  })
  .strict()
  .optional();

const telegramConfigPatchSchema = z
  .object({
    enabled: z.boolean().optional(),
    bot_token: z.string().optional(),
    poll_interval_ms: z.coerce.number().int().min(60_000).max(60 * 60_000).optional(),
    long_poll_timeout_sec: z.coerce.number().int().min(1).max(50).optional(),
    auto_ack: z.boolean().optional()
  })
  .strict();

const telegramTestSchema = z
  .object({
    bot_token: z.string().optional()
  })
  .strict()
  .optional();

const telegramSyncSchema = z
  .object({
    update_limit: z.coerce.number().int().min(1).max(100).optional()
  })
  .strict()
  .optional();

const qqBotConfigPatchSchema = z
  .object({
    enabled: z.boolean().optional(),
    mode: z.enum(["team_relay", "developer_bot"]).optional(),
    app_id: z.string().optional(),
    app_secret: z.string().optional(),
    event_secret: z.string().optional(),
    relay_base_url: z.string().optional(),
    relay_route_key: z.string().optional(),
    relay_pull_secret: z.string().optional(),
    relay_poll_interval_ms: z.coerce.number().int().min(60_000).max(60 * 60_000).optional(),
    sandbox: z.boolean().optional(),
    auto_ack: z.boolean().optional(),
    require_pairing: z.boolean().optional()
  })
  .strict();

const qqBotTestSchema = z
  .object({
    app_id: z.string().optional(),
    app_secret: z.string().optional()
  })
  .strict()
  .optional();

const qqBotEventSchema = z.record(z.string(), z.unknown());

const seatalkLaterConfigPatchSchema = z
  .object({
    enabled: z.boolean().optional(),
    seatalk_dir: z.string().optional(),
    seatalk_app: z.string().optional(),
    chrome_path: z.string().optional(),
    sqlite_helper_path: z.string().optional(),
    poll_interval_ms: z.coerce.number().int().min(15 * 60_000).max(24 * 60 * 60_000).optional(),
    import_existing: z.boolean().optional(),
    allow_ref_only_leads: z.boolean().optional(),
    self_chat_enabled: z.boolean().optional(),
    self_chat_conversation_id: z.string().optional(),
    self_chat_conversation_name: z.string().optional(),
    self_chat_user_id: z.string().optional(),
    self_chat_user_email: z.string().optional()
  })
  .strict();

const seatalkLaterSyncSchema = z
  .object({
    include_existing: z.boolean().optional()
  })
  .strict()
  .optional();

const seatalkSubscriptionBaseSchema = z
  .object({
    kind: z.enum(seaTalkSubscriptionKinds),
    enabled: z.boolean().optional(),
    name: z.string().optional(),
    workspace_id: z.string().optional(),
    conversation_id: z.string().optional(),
    conversation_name: z.string().optional(),
    bot_id: z.string().optional(),
    bot_name: z.string().optional(),
    secret: z.string().optional(),
    route_mode: z.enum(inboundRouteModes).optional(),
    capture_mode: z.enum(seaTalkSubscriptionCaptureModes).optional(),
    keywords: z.array(z.string()).optional(),
    project: z.string().optional(),
    topics: z.array(z.string()).optional()
  })
  .strict();

const seatalkSubscriptionSchema = seatalkSubscriptionBaseSchema
  .refine((value) => value.kind !== "group" || Boolean(value.conversation_id?.trim()), "SeaTalk group subscription requires conversation_id.")
  .refine(
    (value) => value.kind !== "bot" || Boolean(value.bot_id?.trim() || value.conversation_id?.trim()),
    "SeaTalk bot subscription requires bot_id or conversation_id."
  );

const seatalkSubscriptionPatchSchema = seatalkSubscriptionBaseSchema.omit({ kind: true }).partial();

const seatalkSubscriptionQuerySchema = z.object({
  kind: z.enum(seaTalkSubscriptionKinds).optional()
});

const seatalkMessageSchema = z
  .object({
    workspace_id: z.string().optional(),
    tenant_id: z.string().optional(),
    conversation: officeImConversationSchema.partial({ id: true }).optional(),
    bot: z
      .object({
        id: z.string().optional(),
        name: z.string().optional(),
        username: z.string().optional(),
        meta: z.record(z.string(), z.unknown()).optional()
      })
      .strict()
      .optional(),
    sender: officeImSenderSchema.optional(),
    message: officeImMessageSchema
      .extend({
        pinned: z.boolean().optional(),
        mentions: z.array(z.string()).optional()
      })
      .optional(),
    source_id: z.string().optional(),
    sender_name: z.string().optional(),
    received_at: z.string().optional(),
    body: z.string().optional(),
    attachments: z.array(inboundAttachmentSchema).optional(),
    route_mode: z.enum(inboundRouteModes).optional(),
    project: z.string().nullable().optional(),
    topics: z.array(z.string()).optional(),
    raw_payload: z.record(z.string(), z.unknown()).optional(),
    dedupe_key: z.string().optional(),
    secret: z.string().optional()
  })
  .strict()
  .refine(
    (value) => Boolean((value.message?.text ?? value.body ?? "").trim()) || Boolean(value.attachments?.length),
    "Provide message.text, body, or at least one attachment."
  );

const mergePortalPairSchema = z
  .object({
    route_key: z.string().min(1)
  })
  .strict();

const mergePortalMetricsListSchema = z
  .object({
    accesskey: z.string().optional(),
    product_line_key: z.string().optional()
  })
  .strict();

function assertTrustedMetricsSigningRequest(request: express.Request): void {
  const origin = request.get("origin");
  if (!origin) return;
  if (isTrustedLocalSpaOrigin(origin)) return;
  throw new HttpError(403, "Merge Portal metric signing is only available to trusted local SPA origins.");
}

export function isTrustedLocalSpaOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === "wails:" && parsed.hostname === "wails.localhost") return true;
    if (trustedMetricsSigningOrigins().has(parsed.origin)) return true;
  } catch {
    return false;
  }
  return false;
}

function trustedMetricsSigningOrigins(): Set<string> {
  return new Set([
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    "http://127.0.0.1:5175",
    "http://localhost:5175",
    ...splitTrustedOrigins(process.env.SPA_TRUSTED_SIGNING_ORIGINS)
  ]);
}

function splitTrustedOrigins(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

const obsidianConfigPatchSchema = z
  .object({
    enabled: z.boolean().optional(),
    vault_path: z.string().optional(),
    poll_interval_ms: z.coerce.number().int().min(60_000).max(24 * 60 * 60_000).optional(),
    import_existing: z.boolean().optional()
  })
  .strict();

const obsidianSyncSchema = z
  .object({
    include_existing: z.boolean().optional()
  })
  .strict()
  .optional();

const listTaskJobsSchema = z.object({
  type: z.string().optional(),
  status: z.enum(taskJobStatuses).optional(),
  limit: z.coerce.number().int().positive().max(500).optional()
});

const createTaskJobSchema = z
  .object({
    type: z.string().min(1),
    trigger_source: z.enum(taskTriggerSources).optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
    priority: z.coerce.number().int().min(-100).max(100).optional(),
    run_after: z.string().optional(),
    max_attempts: z.coerce.number().int().min(1).max(10).optional(),
    run_now: z.boolean().optional()
  })
  .strict();

export function createServer(store = new MemoryStore()) {
  const app = express();
  const artifacts = new ArtifactService(store);
  const archive = new ArchiveService(store);
  const documentImport = new DocumentImportService(store);
  const petNotifications = new PetNotificationService(store);
  const notifyCaptureSuccess = (lead: Lead) => {
    petNotifications.enqueueCaptureSuccess({
      source: normalizePetSource(lead.source),
      leadId: lead.id,
      sourceLabel: displayPetSource(lead.source),
      destination: "Inbox"
    });
  };
  const capture = new CaptureIngestionService(store, artifacts, { onLeadCaptured: notifyCaptureSuccess });
  const tasks = new TaskManager(store);
  const telegram = new TelegramIntegrationWorker(store, {
    processLead: (lead) => artifacts.autoProcessLeadIfEnabled(lead),
    runSyncJob: async (options) => {
      const run = await tasks.runNow<TelegramSyncResult>({
        type: TELEGRAM_SYNC_TASK_TYPE,
        trigger_source: "schedule",
        payload: {
          clear_webhook_on_conflict: options.clearWebhookOnConflict ?? false,
          fetch_timeout_sec: options.fetchTimeoutSec ?? 0,
          update_limit: options.updateLimit ?? 25
        },
        priority: -10,
        max_attempts: 1
      });
      return run.result ?? failedTelegramTaskResult(run.job);
    }
  });
  const qqBot = new QQBotConnector(store, {
    processLead: (lead) => artifacts.autoProcessLeadIfEnabled(lead),
    runRelaySyncJob: async () => {
      const run = await tasks.runNow<QQBotRelaySyncResult>({
        type: QQ_BOT_RELAY_SYNC_TASK_TYPE,
        trigger_source: "schedule",
        payload: {},
        priority: -10,
        max_attempts: 1
      });
      return run.result ?? failedQQRelayTaskResult(run.job);
    }
  });
  const seatalk = new SeaTalkConnector(store, capture);
  const seatalkLater = new SeaTalkLaterIntegrationWorker(store, {
    capture,
    runSyncJob: async (options) => {
      const run = await tasks.runNow<SeaTalkLaterSyncResult>({
        type: SEATALK_LATER_SYNC_TASK_TYPE,
        trigger_source: "schedule",
        payload: {
          force: options.force ?? false,
          include_existing: options.includeExisting ?? false
        }
      });
      return run.result ?? failedSeaTalkTaskResult(run.job);
    }
  });
  const obsidian = new ObsidianIntegrationWorker(store, { capture });
  tasks.register(TELEGRAM_SYNC_TASK_TYPE, async (job) => telegram.syncOnce(readTelegramSyncTaskPayload(job.payload)));
  tasks.register(QQ_BOT_RELAY_SYNC_TASK_TYPE, async () => qqBot.syncRelayOnce());
  tasks.register(SEATALK_LATER_SYNC_TASK_TYPE, async (job) => seatalkLater.syncOnce(readSeaTalkSyncTaskPayload(job.payload)));
  tasks.register(SEATALK_GROUP_SYNC_TASK_TYPE, async (job) => {
    const subscriptionId = typeof job.payload.subscription_id === "string" ? job.payload.subscription_id : "";
    return runSeaTalkGroupSyncScaffold(store, subscriptionId, job.trigger_source);
  });
  tasks.register(OBSIDIAN_SYNC_TASK_TYPE, async (job) => obsidian.syncOnce(readObsidianSyncTaskPayload(job.payload)));

  app.use((request, response, next) => {
    const startedAt = Date.now();
    const requestId = randomUUID();
    response.setHeader("X-SPA-Request-Id", requestId);
    response.locals.requestId = requestId;
    response.on("finish", () => {
      const status = response.statusCode;
      if ((request.path === "/health" || request.path.startsWith("/lead-assets/images")) && status < 400) return;
      coreLogger.log(status >= 500 ? "error" : status >= 400 ? "warn" : "info", "http", "request.complete", {
        request_id: requestId,
        method: request.method,
        path: request.path,
        status,
        duration_ms: Date.now() - startedAt
      });
    });
    next();
  });
  app.use(cors({ origin: true }));
  app.use(express.json({ limit: "15mb" }));
  app.use("/lead-assets/images", express.static(resolveLeadImageDir(), { fallthrough: false }));

  function metricPrincipalForScope(request: express.Request, scope: MetricAccessKeyScope): MetricAccessPrincipal | undefined {
    const credential = readMetricAccessCredential(request);
    if (credential) {
      const principal = store.resolveMetricAccessPrincipal(credential);
      if (!principal.scopes.includes(scope)) {
        throw new HttpError(403, `metric access key missing scope: ${scope}`);
      }
      return principal;
    }
    const actorEmail = readMetricSessionEmail(request);
    if (!actorEmail) return undefined;
    return {
      email: actorEmail,
      fingerprint: "",
      key_id: "ui-session",
      scopes: [...metricAccessKeyScopes]
    };
  }

  function assertMetricSetAdminAccess(metricSet: MetricSet, principal?: MetricAccessPrincipal): void {
    if (!principal) throw new HttpError(403, "metric set admin access denied");
    if (!metricSet.admin_emails.map(normalizeMetricEmail).includes(principal.email)) {
      throw new HttpError(403, `metric set admin denied for ${principal.email}`);
    }
  }

  function assertMetricPrincipal(principal: MetricAccessPrincipal | undefined, message = "metric principal required"): asserts principal is MetricAccessPrincipal {
    if (!principal) throw new HttpError(403, message);
  }

  app.get("/health", (_request, response) => {
    response.json({
      ok: true,
      dbPath: resolveDbPath()
    });
  });

  app.get("/brain/runtimes", (_request, response) => {
    response.json(buildBrainRuntimes(store));
  });

  app.get("/brain/agents", (_request, response) => {
    response.json(buildBrainAgents());
  });

  app.get("/brain/skills", (_request, response) => {
    response.json(buildBrainSkills());
  });

  app.get("/brain/runs", (request, response, next) => {
    try {
      response.json({ runs: store.listActionRuns(brainRunsQuerySchema.parse(request.query)) });
    } catch (error) {
      next(error);
    }
  });

  app.get("/brain/runs/:id", (request, response) => {
    const run = store.getActionRun(request.params.id);
    if (!run) {
      response.status(404).json({ error: `action run not found: ${request.params.id}` });
      return;
    }
    response.json(run);
  });

  app.get("/brain/config", (_request, response) => {
    response.json(store.getBrainConfig());
  });

  app.patch("/brain/config", (request, response, next) => {
    try {
      const input = brainConfigPatchSchema.parse(request.body);
      response.json(store.updateBrainConfig(normalizeBrainConfigPatch(input)));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/brain/vision-config", (request, response, next) => {
    try {
      const input = brainVisionConfigPatchSchema.parse(request.body);
      response.json(store.updateBrainVisionConfig(normalizeBrainVisionConfigPatch(input)));
    } catch (error) {
      next(error);
    }
  });

  app.get("/settings/product", (_request, response) => {
    response.json(store.getProductSettings());
  });

  app.patch("/settings/product", (request, response, next) => {
    try {
      response.json(store.updateProductSettings(productSettingsPatchSchema.parse(request.body)));
    } catch (error) {
      next(error);
    }
  });

  app.get("/pet/notifications", (request, response, next) => {
    try {
      response.json(petNotifications.listQueued(petNotificationListSchema.parse(request.query)));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/pet/notifications/:id", (request, response, next) => {
    try {
      const input = petNotificationMarkSchema.parse(request.body);
      response.json(petNotifications.mark(request.params.id, input.status));
    } catch (error) {
      next(error);
    }
  });

  app.post("/pet/notifications/feature-reminder", (_request, response, next) => {
    try {
      const settings = store.getProductSettings();
      if (!settings.pet_future_reminders_enabled || settings.pet_future_reminder_frequency === "off") {
        response.json({ skipped: true, reason: "future reminders disabled" });
        return;
      }
      response.json(
        petNotifications.enqueue({
          kind: "feature_reminder",
          source: "system",
          title: "AI Compile is ready",
          body: "SPA can turn selected Leads into structured follow-up, case, idea, or insight artifacts.",
          target_kind: "agent",
          target_id: "suggestions",
          action: "open",
          dedupe_key: `feature-reminder:ai-compile:${new Date().toISOString().slice(0, 10)}`
        })
      );
    } catch (error) {
      next(error);
    }
  });

  app.get("/archive/records", (request, response, next) => {
    try {
      response.json(store.listArchiveRecords(listArchiveRecordsSchema.parse(request.query)));
    } catch (error) {
      next(error);
    }
  });

  app.post("/archive", async (request, response, next) => {
    try {
      response.status(201).json(await archive.archiveObject(archiveRequestSchema.parse(request.body)));
    } catch (error) {
      next(error);
    }
  });

  app.get("/brain/prompts", (_request, response) => {
    response.json(store.getBrainPrompts());
  });

  app.patch("/brain/prompts", (request, response, next) => {
    try {
      const input = brainPromptsPatchSchema.parse(request.body);
      response.json(store.updateBrainPrompts(normalizeBrainPromptsPatch(input)));
    } catch (error) {
      next(error);
    }
  });

  app.get("/integrations/telegram/config", (_request, response) => {
    response.json(store.getTelegramIntegrationConfig());
  });

  app.patch("/integrations/telegram/config", (request, response, next) => {
    try {
      const input = telegramConfigPatchSchema.parse(request.body);
      const config = store.updateTelegramIntegrationConfig(input);
      telegram.refresh();
      response.json(config);
    } catch (error) {
      next(error);
    }
  });

  app.get("/integrations/telegram/status", (_request, response) => {
    response.json(telegram.getStatus());
  });

  app.post("/integrations/telegram/test", async (request, response, next) => {
    try {
      const input = telegramTestSchema.parse(request.body) ?? {};
      response.json(await telegram.testConnection(input.bot_token));
    } catch (error) {
      next(error);
    }
  });

  app.post("/integrations/telegram/pairing-code", (_request, response) => {
    response.status(201).json(store.createTelegramPairingCode());
  });

  app.post("/integrations/telegram/sync", async (request, response, next) => {
    try {
      const input = telegramSyncSchema.parse(request.body) ?? {};
      const run = await tasks.runNow<TelegramSyncResult>({
        type: TELEGRAM_SYNC_TASK_TYPE,
        trigger_source: "manual",
        payload: {
          clear_webhook_on_conflict: true,
          fetch_timeout_sec: 0,
          update_limit: input.update_limit ?? 100
        },
        priority: 10,
        max_attempts: 1
      });
      response.json({ ...(run.result ?? failedTelegramTaskResult(run.job)), task: run.job });
    } catch (error) {
      next(error);
    }
  });

  app.get("/integrations/qq-bot/config", (_request, response) => {
    response.json(store.getQQBotIntegrationConfig());
  });

  app.patch("/integrations/qq-bot/config", (request, response, next) => {
    try {
      const input: QQBotIntegrationPatch = qqBotConfigPatchSchema.parse(request.body);
      const config = store.updateQQBotIntegrationConfig(input);
      qqBot.refresh();
      response.json(config);
    } catch (error) {
      next(error);
    }
  });

  app.get("/integrations/qq-bot/status", (_request, response) => {
    response.json(qqBot.getStatus());
  });

  app.post("/integrations/qq-bot/test", async (request, response, next) => {
    try {
      const input = qqBotTestSchema.parse(request.body) ?? {};
      response.json(await qqBot.testConnection(input.app_id, input.app_secret));
    } catch (error) {
      next(error);
    }
  });

  app.post("/integrations/qq-bot/pairing-code", (_request, response) => {
    response.status(201).json(store.createQQBotPairingCode());
  });

  app.post("/integrations/qq-bot/relay/sync", async (_request, response, next) => {
    try {
      const run = await tasks.runNow<QQBotRelaySyncResult>({
        type: QQ_BOT_RELAY_SYNC_TASK_TYPE,
        trigger_source: "manual",
        payload: {},
        priority: 10,
        max_attempts: 1
      });
      response.json({ ...(run.result ?? failedQQRelayTaskResult(run.job)), task: run.job });
    } catch (error) {
      next(error);
    }
  });

  app.post("/integrations/qq-bot/events", async (request, response, next) => {
    try {
      const input = qqBotEventSchema.parse(request.body);
      if (!isQQBotEventSecretValid(store, request)) {
        response.status(401).json({ error: "qq_bot_event_secret_mismatch" });
        return;
      }
      const result: QQBotEventIntakeResult = await qqBot.ingestEvent(input);
      response.status(result.lead ? 201 : 200).json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/integrations/qq-bot/messages", async (request, response, next) => {
    try {
      const input = qqBotEventSchema.parse(request.body);
      if (!isQQBotEventSecretValid(store, request)) {
        response.status(401).json({ error: "qq_bot_event_secret_mismatch" });
        return;
      }
      const result: QQBotEventIntakeResult = await qqBot.ingestEvent(input);
      response.status(result.lead ? 201 : 200).json(result);
    } catch (error) {
      next(error);
    }
  });

  app.get("/integrations/seatalk-later/config", (_request, response) => {
    response.json(store.getSeaTalkLaterIntegrationConfig());
  });

  app.patch("/integrations/seatalk-later/config", (request, response, next) => {
    try {
      const input: SeaTalkLaterIntegrationPatch = seatalkLaterConfigPatchSchema.parse(request.body);
      const config = store.updateSeaTalkLaterIntegrationConfig(input);
      seatalkLater.refresh();
      response.json(config);
    } catch (error) {
      next(error);
    }
  });

  app.get("/integrations/seatalk-later/status", (_request, response) => {
    response.json(seatalkLater.getStatus());
  });

  app.post("/integrations/seatalk-later/sync", async (request, response, next) => {
    try {
      const input = seatalkLaterSyncSchema.parse(request.body) ?? {};
      const run = await tasks.runNow<SeaTalkLaterSyncResult>({
        type: SEATALK_LATER_SYNC_TASK_TYPE,
        trigger_source: "manual",
        payload: {
          force: true,
          include_existing: input.include_existing ?? false
        }
      });
      response.json({ ...(run.result ?? failedSeaTalkTaskResult(run.job)), task: run.job });
    } catch (error) {
      next(error);
    }
  });

  app.get("/integrations/seatalk/subscriptions", (request, response, next) => {
    try {
      const input = seatalkSubscriptionQuerySchema.parse(request.query);
      response.json(store.listSeaTalkSubscriptions(input.kind).map(redactSeaTalkSubscription));
    } catch (error) {
      next(error);
    }
  });

  app.post("/integrations/seatalk/subscriptions", (request, response, next) => {
    try {
      const input: SeaTalkSubscriptionInput = seatalkSubscriptionSchema.parse(request.body);
      response.status(201).json(redactSeaTalkSubscription(store.createSeaTalkSubscription(input)));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/integrations/seatalk/subscriptions/:id", (request, response, next) => {
    try {
      const input: SeaTalkSubscriptionPatch = seatalkSubscriptionPatchSchema.parse(request.body);
      response.json(redactSeaTalkSubscription(store.updateSeaTalkSubscription(request.params.id, input)));
    } catch (error) {
      next(error);
    }
  });

  app.post("/integrations/seatalk/subscriptions/:id/sync", async (request, response, next) => {
    try {
      const run = await tasks.runSingleFlight<SeaTalkGroupSyncResult>(
        {
          type: SEATALK_GROUP_SYNC_TASK_TYPE,
          trigger_source: "manual",
          payload: {
            subscription_id: request.params.id,
            lock_key: "seatalk:reader"
          },
          max_attempts: 1
        },
        "seatalk:reader"
      );
      response.json(run.result ?? run.job.result ?? { ok: false, error: run.job.error ?? "seatalk_group_sync_failed" });
    } catch (error) {
      next(error);
    }
  });

  app.delete("/integrations/seatalk/subscriptions/:id", (request, response, next) => {
    try {
      const deleted = store.deleteSeaTalkSubscription(request.params.id);
      if (!deleted) {
        response.status(404).json({ error: "seatalk_subscription_not_found" });
        return;
      }
      response.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  app.post("/integrations/seatalk/group/messages", async (request, response, next) => {
    try {
      const input = seatalkMessageSchema.parse(request.body);
      const result = await seatalk.ingestGroupMessage(input, readSeaTalkRequestSecret(request));
      writeSeaTalkIntakeResponse(response, result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/integrations/seatalk/self-chat/messages", async (request, response, next) => {
    try {
      const input = seatalkMessageSchema.parse(request.body);
      const result = await seatalk.ingestSelfChatMessage(input);
      writeSeaTalkIntakeResponse(response, result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/integrations/seatalk/bot/messages", async (request, response, next) => {
    try {
      const input = seatalkMessageSchema.parse(request.body);
      const result = await seatalk.ingestBotMessage(input, readSeaTalkRequestSecret(request));
      writeSeaTalkIntakeResponse(response, result);
    } catch (error) {
      next(error);
    }
  });

  app.get("/integrations/merge-portal/metrics_list", async (request, response, next) => {
    try {
      assertTrustedMetricsSigningRequest(request);
      const input = mergePortalMetricsListSchema.parse(request.query);
      response.json(
        await fetchMergePortalMetricsList({
          accesskey: input.accesskey,
          productLineKey: input.product_line_key,
          mergePortalOrigin: store.getProductSettings().merge_portal_origin
        })
      );
    } catch (error) {
      next(error);
    }
  });

  app.post("/integrations/merge-portal/pair/preview", async (request, response, next) => {
    try {
      const input = mergePortalPairSchema.parse(request.body);
      response.json(await previewMergePortalPair(store, input.route_key));
    } catch (error) {
      if (error instanceof Error && !(error instanceof z.ZodError)) {
        response.status(400).json({ error: error.message });
        return;
      }
      next(error);
    }
  });

  app.post("/integrations/merge-portal/pair/accept", async (request, response, next) => {
    try {
      const input = mergePortalPairSchema.parse(request.body);
      response.status(201).json(await acceptMergePortalPair(store, input.route_key));
    } catch (error) {
      if (error instanceof Error && !(error instanceof z.ZodError)) {
        response.status(400).json({ error: error.message });
        return;
      }
      next(error);
    }
  });

  app.get("/integrations/obsidian/config", (_request, response) => {
    response.json(store.getObsidianIntegrationConfig());
  });

  app.patch("/integrations/obsidian/config", (request, response, next) => {
    try {
      const input: ObsidianIntegrationPatch = obsidianConfigPatchSchema.parse(request.body);
      const config = store.updateObsidianIntegrationConfig(input);
      obsidian.refresh();
      response.json(config);
    } catch (error) {
      next(error);
    }
  });

  app.get("/integrations/obsidian/status", (_request, response) => {
    response.json(obsidian.getStatus());
  });

  app.post("/integrations/obsidian/sync", async (request, response, next) => {
    try {
      const input = obsidianSyncSchema.parse(request.body) ?? {};
      const run = await tasks.runNow<ObsidianSyncResult>({
        type: OBSIDIAN_SYNC_TASK_TYPE,
        trigger_source: "manual",
        payload: {
          force: true,
          include_existing: input.include_existing ?? false
        }
      });
      response.json({ ...(run.result ?? failedObsidianTaskResult(run.job)), task: run.job });
    } catch (error) {
      next(error);
    }
  });

  app.get("/tasks", (request, response, next) => {
    try {
      response.json(tasks.list(listTaskJobsSchema.parse(request.query)));
    } catch (error) {
      next(error);
    }
  });

  app.post("/tasks", async (request, response, next) => {
    try {
      const input = createTaskJobSchema.parse(request.body);
      const { run_now: runNow, ...jobInput } = input;
      if (runNow) {
        const run = await tasks.runNow(jobInput);
        response.status(201).json(run.job);
        return;
      }
      response.status(201).json(tasks.enqueue(jobInput));
    } catch (error) {
      next(error);
    }
  });

  app.get("/tasks/:id", (request, response, next) => {
    try {
      const job = tasks.get(request.params.id);
      if (!job) {
        response.status(404).json({ error: "task_not_found" });
        return;
      }
      response.json(job);
    } catch (error) {
      next(error);
    }
  });

  app.post("/tasks/:id/run", async (request, response, next) => {
    try {
      response.json((await tasks.runJob(request.params.id)).job);
    } catch (error) {
      next(error);
    }
  });

  app.post("/tasks/:id/cancel", (request, response, next) => {
    try {
      response.json(tasks.cancel(request.params.id));
    } catch (error) {
      next(error);
    }
  });

  app.get("/capture/sources", (_request, response, next) => {
    try {
      response.json(buildCaptureCenterSummary(store));
    } catch (error) {
      next(error);
    }
  });

  app.post("/brain/test", async (request, response, next) => {
    try {
      const input = brainTestSchema.parse(request.body) ?? {};
      const publicConfig = store.getBrainConfig();
      const provider = input.provider ?? brainProviderTypes.find((item) => publicConfig.providers[item].enabled) ?? "openai";
      const config = store.getBrainProviderConfig(provider);
      const promptKey = input.prompt_key ?? "lead_triage";
      const dryRun = input.dry_run ?? true;
      const baseResult = {
        provider,
        model: config.model,
        base_url: config.base_url,
        prompt_key: promptKey,
        dry_run: dryRun
      };

      if (!config.enabled) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "provider_disabled" });
        return;
      }
      if (!config.api_key.trim()) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "missing_api_key" });
        return;
      }
      if (!config.base_url.trim()) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "missing_base_url" });
        return;
      }
      if (!config.model.trim()) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "missing_model" });
        return;
      }
      if (dryRun) {
        response.json({ ...baseResult, configured: true, ok: true, reason: "dry_run" });
        return;
      }

      const prompts = store.getBrainPrompts();
      const result = await runOpenAICompatibleChatCompletion(
        config,
        [
          { role: "system", content: prompts.prompts[promptKey].prompt },
          { role: "user", content: input.message?.trim() || "请用一句话回复 SPA Brain provider test ok。" }
        ],
        { timeoutMs: 15_000 }
      );
      response.json({ ...baseResult, configured: true, ok: true, response_text: result.content });
    } catch (error) {
      next(error);
    }
  });

  app.post("/brain/vision-test", async (request, response, next) => {
    try {
      const input = brainVisionTestSchema.parse(request.body) ?? {};
      const publicConfig = store.getBrainConfig();
      const provider =
        input.provider ??
        brainVisionProviderTypes.find((item) => publicConfig.vision_providers[item].enabled) ??
        "siliconflow";
      const config = store.getBrainVisionProviderConfig(provider);
      const dryRun = input.dry_run ?? true;
      const baseResult = {
        provider,
        model: config.model,
        base_url: config.base_url,
        dry_run: dryRun
      };

      if (!config.enabled) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "provider_disabled" });
        return;
      }
      if (!config.api_key.trim()) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "missing_api_key" });
        return;
      }
      if (!config.base_url.trim()) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "missing_base_url" });
        return;
      }
      if (!config.model.trim()) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "missing_model" });
        return;
      }
      if (dryRun) {
        response.json({ ...baseResult, configured: true, ok: true, reason: "dry_run" });
        return;
      }

      response.json({ ...baseResult, configured: true, ok: true, reason: "live_vision_test_not_run_without_fixture" });
    } catch (error) {
      next(error);
    }
  });

  app.post("/brain/clipboard-judge", async (request, response, next) => {
    try {
      const input = clipboardJudgeSchema.parse(request.body);
      const selected = selectChatProvider(store);

      if (!selected.configured) {
        response.json(buildClipboardJudgeFallback(input, selected.provider, selected.reason));
        return;
      }

      const config = store.getBrainProviderConfig(selected.provider);
      const prompts = store.getBrainPrompts();

      try {
        const result = await runOpenAICompatibleChatCompletion(
          config,
          [
            { role: "system", content: prompts.prompts.clipboard_judge.prompt },
            buildClipboardJudgeUserMessage(input)
          ],
          { timeoutMs: 18_000 }
        );

        response.json(applyClipboardJudgeResult(input, result.content, config.provider, result.model));
      } catch (judgeError) {
        response.json(
          buildClipboardJudgeFallback(
            input,
            selected.provider,
            judgeError instanceof Error ? judgeError.message : "clipboard_judge_failed"
          )
        );
      }
    } catch (error) {
      next(error);
    }
  });

  app.post("/chat", async (request, response, next) => {
    try {
      const input = chatRequestSchema.parse(request.body);
      const selected = selectChatProvider(store);

      if (!selected.configured) {
        response.status(409).json({
          error: "Brain provider is not configured for chat.",
          reason: selected.reason,
          provider: selected.provider
        });
        return;
      }

      const config = store.getBrainProviderConfig(selected.provider);
      const now = new Date();
      const from = new Date(now);
      from.setDate(from.getDate() - 30);

      const sources = collectChatSources(store, from, now, input.message);
      const prompts = store.getBrainPrompts();
      const result = await runOpenAICompatibleChatCompletion(
        config,
        [
          { role: "system", content: prompts.prompts.chat_assistant.prompt },
          { role: "system", content: formatChatKnowledgeContext(sources, from, now) },
          ...normalizeChatMessages(input.messages ?? []),
          { role: "user", content: formatChatUserMessage(input.message, input.mode) }
        ],
        { timeoutMs: 35_000 }
      );

      response.json({
        reply: result.content,
        provider: config.provider,
        model: result.model,
        mode: input.mode,
        context: {
          from: from.toISOString(),
          to: now.toISOString(),
          source_count: sources.length,
          sources: sources.slice(0, 20).map((source) => ({
            ...source,
            excerpt: truncateForPrompt(source.excerpt, 360)
          }))
        }
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/suggestions/scan", async (request, response, next) => {
    try {
      suggestionScanSchema.parse(request.body);
      const candidates = buildSuggestionCandidates(store);
      const selected = selectChatProvider(store);

      if (!selected.configured || candidates.length === 0) {
        response.json({
          suggestions: candidates.slice(0, 3),
          scanned_at: new Date().toISOString(),
          source: "local_prefilter",
          provider: selected.provider,
          reason: candidates.length === 0 ? "no_candidates" : selected.reason
        } satisfies SuggestionScanResponse);
        return;
      }

      const config = store.getBrainProviderConfig(selected.provider);
      const prompts = store.getBrainPrompts();
      const result = await runOpenAICompatibleChatCompletion(
        config,
        [
          { role: "system", content: prompts.prompts.suggestion_scan.prompt },
          { role: "user", content: formatSuggestionScanInput(candidates) }
        ],
        { timeoutMs: 35_000 }
      );

      response.json({
        suggestions: applySuggestionJudgment(candidates, result.content),
        scanned_at: new Date().toISOString(),
        source: "llm",
        provider: config.provider,
        model: result.model
      } satisfies SuggestionScanResponse);
    } catch (error) {
      next(error);
    }
  });

  app.get("/projects", (_request, response) => {
    response.json(store.listProjects());
  });

  app.get("/metrics/organization", (_request, response, next) => {
    try {
      response.json(store.getMetricOrganization());
    } catch (error) {
      next(error);
    }
  });

  app.get("/metrics", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric:read");
      const metricList = store.listMetrics(metricFiltersSchema.parse(request.query));
      response.json(metricList.filter((metric) => metricEmailCanRead(metric, principal?.email ?? "")));
    } catch (error) {
      next(error);
    }
  });

  app.post("/metrics", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric:write");
      assertMetricPrincipal(principal);
      const input = metricSchema.parse(request.body);
      response.status(201).json(store.createMetric(withMetricCreatePrincipal(input, principal)));
    } catch (error) {
      next(error);
    }
  });

  app.get("/metrics/:id", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric:read");
      const metric = store.getMetric(request.params.id);
      if (!metric) {
        response.status(404).json({ error: `metric not found: ${request.params.id}` });
        return;
      }
      assertMetricReadAccess(metric, principal);
      response.json(metric);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/metrics/:id", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric:write");
      const metric = store.getMetric(request.params.id);
      if (!metric) {
        response.status(404).json({ error: `metric not found: ${request.params.id}` });
        return;
      }
      assertMetricWriteAccess(metric, principal);
      response.json(
        store.updateMetric(
          request.params.id,
          withMetricPrincipal(metricPatchSchema.parse(request.body), principal, metricUpdateSourceForPrincipal(principal))
        )
      );
    } catch (error) {
      next(error);
    }
  });

  app.delete("/metrics/:id", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric:write");
      const metric = store.getMetric(request.params.id);
      if (!metric) {
        response.status(404).json({ error: `metric not found: ${request.params.id}` });
        return;
      }
      assertMetricWriteAccess(metric, principal);
      response.json(
        store.archiveMetric(
          request.params.id,
          principal?.email,
          "Metric deleted from Metrics Management",
          principal?.fingerprint,
          metricUpdateSourceForPrincipal(principal)
        )
      );
    } catch (error) {
      next(error);
    }
  });

  app.post("/metrics/:id/value", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric:write");
      const metric = store.getMetric(request.params.id);
      if (!metric) {
        response.status(404).json({ error: `metric not found: ${request.params.id}` });
        return;
      }
      assertMetricWriteAccess(metric, principal);
      response.json(
        store.updateMetricValue(
          request.params.id,
          withMetricPrincipal(metricValueUpdateSchema.parse(request.body), principal, metricUpdateSourceForPrincipal(principal))
        )
      );
    } catch (error) {
      next(error);
    }
  });

  app.get("/metrics/:id/updates", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric:read");
      const metric = store.getMetric(request.params.id);
      if (!metric) {
        response.status(404).json({ error: `metric not found: ${request.params.id}` });
        return;
      }
      assertMetricReadAccess(metric, principal);
      response.json(store.listMetricUpdates(request.params.id));
    } catch (error) {
      next(error);
    }
  });

  app.get("/metric-audit-log", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric:read");
      const input = metricAuditQuerySchema.parse(request.query);
      const readableMetricIds = new Set(
        store
          .listMetrics({ limit: 1000 })
          .filter((metric) => metricEmailCanRead(metric, principal?.email ?? ""))
          .map((metric) => metric.id)
      );
      response.json(store.listMetricAuditLog(input.limit).filter((entry) => readableMetricIds.has(entry.metric_id)));
    } catch (error) {
      next(error);
    }
  });

  app.get("/metric-sets", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric_set:read");
      const metricSets = store.listMetricSets(metricSetFiltersSchema.parse(request.query));
      response.json(
        metricSets.filter((metricSet) => {
          if (principal && metricSet.admin_emails.map(normalizeMetricEmail).includes(principal.email)) return true;
          const tree = store.getMetricSetTree(metricSet.id);
          return tree?.metrics.some((metric) => metricEmailCanRead(metric, principal?.email ?? "")) ?? false;
        })
      );
    } catch (error) {
      next(error);
    }
  });

  app.post("/metric-sets", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric_set:write");
      assertMetricPrincipal(principal);
      const input = metricSetSchema.parse(request.body);
      response.status(201).json(
        store.createMetricSet(
          principal
            ? { ...input, actor_email: principal.email, admin_emails: includeMetricEmail(input.admin_emails, principal.email) }
            : input
        )
      );
    } catch (error) {
      next(error);
    }
  });

  app.get("/metric-sets/:id/tree", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric_set:read");
      const tree = store.getMetricSetTree(request.params.id);
      if (!tree) {
        response.status(404).json({ error: `metric set not found: ${request.params.id}` });
        return;
      }
      response.json(
        filterMetricSetTreeForPrincipal(
          tree,
          principal ?? { email: "", fingerprint: "", key_id: "anonymous", scopes: [] }
        )
      );
    } catch (error) {
      next(error);
    }
  });

  app.patch("/metric-sets/:id", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric_set:write");
      const tree = store.getMetricSetTree(request.params.id);
      if (!tree) {
        response.status(404).json({ error: `metric set not found: ${request.params.id}` });
        return;
      }
      assertMetricSetAdminAccess(tree.metric_set, principal);
      const input = metricSetPatchSchema.parse(request.body);
      response.json(store.updateMetricSet(request.params.id, principal ? { ...input, actor_email: principal.email } : input));
    } catch (error) {
      next(error);
    }
  });

  app.delete("/metric-sets/:id", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric_set:write");
      const tree = store.getMetricSetTree(request.params.id);
      if (!tree) {
        response.status(404).json({ error: `metric set not found: ${request.params.id}` });
        return;
      }
      assertMetricSetAdminAccess(tree.metric_set, principal);
      response.json(store.archiveMetricSet(request.params.id, principal?.email, principal?.fingerprint, metricUpdateSourceForPrincipal(principal)));
    } catch (error) {
      next(error);
    }
  });

  app.put("/metric-sets/:id/items", (request, response, next) => {
    try {
      const principal = metricPrincipalForScope(request, "metric_set:write");
      const tree = store.getMetricSetTree(request.params.id);
      if (!tree) {
        response.status(404).json({ error: `metric set not found: ${request.params.id}` });
        return;
      }
      assertMetricSetAdminAccess(tree.metric_set, principal);
      const input = metricSetItemsSaveSchema.parse(request.body);
      response.json(
        store.saveMetricSetItems(
          request.params.id,
          input.items,
          principal?.email ?? input.actor_email,
          principal?.fingerprint,
          metricUpdateSourceForPrincipal(principal)
        )
      );
    } catch (error) {
      next(error);
    }
  });

  app.get("/metric-access-keys", (request, response, next) => {
    try {
      response.json(store.listMetricAccessKeys(metricAccessKeyFiltersSchema.parse(request.query)));
    } catch (error) {
      next(error);
    }
  });

  app.post("/metric-access-keys", (request, response, next) => {
    try {
      response.status(201).json(store.createMetricAccessKey(metricAccessKeySchema.parse(request.body)));
    } catch (error) {
      next(error);
    }
  });

  app.post("/metric-access-keys/:id/revoke", (request, response, next) => {
    try {
      response.json(store.revokeMetricAccessKey(request.params.id));
    } catch (error) {
      next(error);
    }
  });

  app.post("/capture", (request, response, next) => {
    try {
      const input = captureSchema.parse(request.body);
      response.status(201).json(store.capture(input));
    } catch (error) {
      next(error);
    }
  });

  app.get("/inbound/messages", (request, response, next) => {
    try {
      const filters = listInboundMessagesSchema.parse(request.query);
      response.json(store.listInboundMessages(filters));
    } catch (error) {
      next(error);
    }
  });

  app.post("/inbound/messages", (request, response, next) => {
    try {
      const input = createInboundMessageSchema.parse(request.body);
      if (isSeaTalkControlledSurface(input.source_type)) {
        response.status(400).json({ error: "seatalk_capture_requires_intentional_source" });
        return;
      }
      response.status(201).json(store.createInboundMessage(input));
    } catch (error) {
      next(error);
    }
  });

  app.post("/capture/events", async (request, response, next) => {
    try {
      const input = captureEventSchema.parse(request.body) as CaptureEventInput;
      if (isSeaTalkControlledSurface(input.source_type)) {
        response.status(400).json({ error: "seatalk_capture_requires_intentional_source" });
        return;
      }
      const result = await capture.ingestEvent(input);
      response.status(result.created ? 201 : 200).json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/inbound/messages/:id/route", async (request, response, next) => {
    try {
      const input = routeInboundMessageSchema.parse(request.body) ?? {};
      const inbound = store.getInboundMessage(request.params.id);
      if (inbound && isSeaTalkControlledSurface(inbound.source_type)) {
        response.status(400).json({ error: "seatalk_capture_requires_intentional_source" });
        return;
      }
      response.json(await capture.routeInboundMessage(request.params.id, input));
    } catch (error) {
      next(error);
    }
  });

  app.post("/integrations/office-im/messages", async (request, response, next) => {
    try {
      const input = officeImMessageIntakeSchema.parse(request.body);
      if (isSeaTalkControlledSurface(input.provider)) {
        response.status(400).json({ error: "seatalk_capture_requires_intentional_source" });
        return;
      }
      const result = await capture.ingestEvent(normalizeOfficeImMessageIntake(input));
      response.status(result.created ? 201 : 200).json(result);
    } catch (error) {
      next(error);
    }
  });

  app.get("/leads", (request, response, next) => {
    try {
      const filters = listLeadsSchema.parse(request.query);
      response.json(store.listLeads(filters));
    } catch (error) {
      next(error);
    }
  });

  app.post("/leads", async (request, response, next) => {
    try {
      const input = createLeadSchema.parse(request.body);
      const lead = store.createLead(input);
      notifyCaptureSuccess(lead);
      response.status(201).json(await artifacts.autoProcessLeadIfEnabled(lead));
    } catch (error) {
      next(error);
    }
  });

  app.post("/leads/image", async (request, response, next) => {
    try {
      const input = createImageLeadSchema.parse(request.body);
      const lead = await captureImageLead(store, input);
      notifyCaptureSuccess(lead);
      response.status(201).json(await artifacts.autoProcessLeadIfEnabled(lead));
    } catch (error) {
      next(error);
    }
  });

  app.post("/document-import/docx", async (request, response, next) => {
    try {
      const input = documentImportDocxSchema.parse(request.body);
      const result = await documentImport.importDocx(input);
      notifyCaptureSuccess(result.lead);
      response.status(201).json(result);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/leads/:id", (request, response, next) => {
    try {
      const patch = updateLeadSchema.parse(request.body);
      response.json(store.updateLead(request.params.id, patch));
    } catch (error) {
      next(error);
    }
  });

  app.post("/leads/:id/document-proposals/:proposalId/confirm-lead", (request, response, next) => {
    try {
      response.status(201).json({ lead: documentImport.confirmProposalAsLead(request.params.id, request.params.proposalId) });
    } catch (error) {
      next(error);
    }
  });

  app.patch("/leads/:id/document-proposals/:proposalId", (request, response, next) => {
    try {
      const patch = documentProposalPatchSchema.parse(request.body);
      response.json({ lead: documentImport.updateProposal(request.params.id, request.params.proposalId, patch) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/leads/:id/document-proposals/:proposalId/ignore", (request, response, next) => {
    try {
      response.json({ lead: documentImport.ignoreProposal(request.params.id, request.params.proposalId) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/leads/:id/document-proposals/:proposalId/compile-artifact", async (request, response, next) => {
    try {
      const childLead = documentImport.createProposalCompileLead(request.params.id, request.params.proposalId);
      const result = await artifacts.processLead(childLead.id);
      const artifactId = result.threads[0]?.id ?? result.entries[0]?.id;
      if (!artifactId) throw new Error("document proposal did not create an artifact");
      const parent = documentImport.markProposalMaterialized(request.params.id, request.params.proposalId, artifactId);
      response.status(201).json({ ...result, parent });
    } catch (error) {
      next(error);
    }
  });

  app.post("/leads/:id/archive", async (request, response, next) => {
    try {
      const input = archiveReasonSchema.parse(request.body);
      response.status(201).json(await archive.archiveObject({ object_type: "lead", object_id: request.params.id, ...input }));
    } catch (error) {
      next(error);
    }
  });

  app.post("/leads/:id/process", async (request, response, next) => {
    try {
      response.json(await artifacts.processLead(request.params.id));
    } catch (error) {
      next(error);
    }
  });

  app.get("/threads", (request, response, next) => {
    try {
      const filters = listThreadsSchema.parse(request.query);
      response.json(store.listThreads(filters));
    } catch (error) {
      next(error);
    }
  });

  app.post("/threads", (request, response, next) => {
    try {
      const input = createThreadSchema.parse(request.body);
      response.status(201).json(store.createThread(input));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/threads/:id", (request, response, next) => {
    try {
      const patch = updateThreadSchema.parse(request.body);
      response.json(store.updateThread(request.params.id, patch));
    } catch (error) {
      next(error);
    }
  });

  app.post("/threads/:id/archive", async (request, response, next) => {
    try {
      const input = archiveReasonSchema.parse(request.body);
      response.status(201).json(await archive.archiveObject({ object_type: "thread", object_id: request.params.id, ...input }));
    } catch (error) {
      next(error);
    }
  });

  app.post("/threads/:id/compile", async (request, response, next) => {
    try {
      response.json(await artifacts.compileArtifact(request.params.id, { updateTitle: true, force: true }));
    } catch (error) {
      next(error);
    }
  });

  app.post("/threads/:id/conversion-draft", async (request, response, next) => {
    try {
      const input = threadConversionDraftSchema.parse(request.body);
      response.json(await artifacts.buildConversionDraft(request.params.id, input.target_type, input.instruction ?? ""));
    } catch (error) {
      next(error);
    }
  });

  app.post("/threads/:id/artifact-proposals", (request, response, next) => {
    try {
      const thread = store.getThread(request.params.id);
      if (!thread) {
        response.status(404).json({ error: "thread_not_found" });
        return;
      }
      const input = createArtifactProposalSchema.parse(request.body);
      const proposal = createArtifactProposal(thread, input);
      const updated = store.updateThread(thread.id, {
        meta: appendArtifactProposal(thread.meta, proposal)
      });
      response.status(201).json({ thread: updated, proposal });
    } catch (error) {
      next(error);
    }
  });

  app.patch("/threads/:id/artifact-proposals/:proposalId", (request, response, next) => {
    try {
      const thread = store.getThread(request.params.id);
      if (!thread) {
        response.status(404).json({ error: "thread_not_found" });
        return;
      }
      const input = updateArtifactProposalSchema.parse(request.body);
      const nextMeta =
        input.status === "applied"
          ? applyArtifactProposal(thread.meta, request.params.proposalId, { comment: input.comment })
          : dismissArtifactProposal(thread.meta, request.params.proposalId);
      const updated = store.updateThread(thread.id, { meta: nextMeta });
      const proposal = listArtifactProposals(updated.meta).find((item) => item.id === request.params.proposalId);
      response.json({ thread: updated, proposal });
    } catch (error) {
      next(error);
    }
  });

  app.post("/compile-feedback", async (request, response, next) => {
    try {
      const input = compileFeedbackEventSchema.parse(request.body);
      const event = {
        id: randomUUID(),
        created_at: new Date().toISOString(),
        ...input,
        source: "user" as const
      };
      if (input.object_type === "thread") {
        const thread = store.getThread(input.object_id);
        if (!thread) {
          response.status(404).json({ error: "thread_not_found" });
          return;
        }
        const existing = Array.isArray(thread.meta.compile_feedback_events) ? thread.meta.compile_feedback_events : [];
        response.json(
          store.updateThread(thread.id, {
            meta: {
              ...thread.meta,
              compile_feedback_events: [...existing, event]
            }
          })
        );
        return;
      }
      const lead = store.getLead(input.object_id);
      if (!lead) {
        response.status(404).json({ error: "lead_not_found" });
        return;
      }
      const existing = Array.isArray(lead.meta.compile_feedback_events) ? lead.meta.compile_feedback_events : [];
      response.json(
        store.updateLead(lead.id, {
          meta: {
            ...lead.meta,
            compile_feedback_events: [...existing, event]
          }
        })
      );
    } catch (error) {
      next(error);
    }
  });

  app.post("/projects", (request, response, next) => {
    try {
      const input = createProjectSchema.parse(request.body);
      response.status(201).json(store.createProject(input));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/projects/:id", (request, response, next) => {
    try {
      const patch = updateProjectSchema.parse(request.body);
      response.json(store.updateProject(request.params.id, patch));
    } catch (error) {
      next(error);
    }
  });

  app.delete("/projects/:id", (request, response, next) => {
    try {
      store.deleteProject(request.params.id);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.get("/whiteboards", (request, response, next) => {
    try {
      const filters = listWhiteboardsSchema.parse(request.query);
      response.json(store.listWhiteboards(filters));
    } catch (error) {
      next(error);
    }
  });

  app.post("/whiteboards", (request, response, next) => {
    try {
      const input = createWhiteboardSchema.parse(request.body);
      response.status(201).json(store.createWhiteboard(input));
    } catch (error) {
      next(error);
    }
  });

  app.get("/whiteboards/:id", (request, response, next) => {
    try {
      const board = store.getWhiteboard(request.params.id);
      if (!board) {
        response.status(404).json({ error: `whiteboard not found: ${request.params.id}` });
        return;
      }
      response.json(board);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/whiteboards/:id", (request, response, next) => {
    try {
      const patch = updateWhiteboardSchema.parse(request.body);
      response.json(store.updateWhiteboard(request.params.id, patch));
    } catch (error) {
      next(error);
    }
  });

  app.post("/whiteboards/:id/archive", async (request, response, next) => {
    try {
      const input = archiveReasonSchema.parse(request.body);
      response.status(201).json(await archive.archiveObject({ object_type: "whiteboard", object_id: request.params.id, ...input }));
    } catch (error) {
      next(error);
    }
  });

  app.delete("/whiteboards/:id", (request, response, next) => {
    try {
      store.deleteWhiteboard(request.params.id);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.get("/whiteboards/:id/export", (request, response, next) => {
    try {
      response.json(store.exportWhiteboard(request.params.id));
    } catch (error) {
      next(error);
    }
  });

  app.get("/projects/:id/access-tokens", (request, response, next) => {
    try {
      response.json(store.listProjectAccessTokens(request.params.id));
    } catch (error) {
      next(error);
    }
  });

  app.post("/projects/:id/access-tokens", (request, response, next) => {
    try {
      const input = projectAccessTokenSchema.parse(request.body);
      response.status(201).json(store.createProjectAccessToken(request.params.id, input));
    } catch (error) {
      next(error);
    }
  });

  app.post("/projects/:id/access-tokens/:tokenId/revoke", (request, response, next) => {
    try {
      response.json(store.revokeProjectAccessToken(request.params.id, request.params.tokenId));
    } catch (error) {
      next(error);
    }
  });

  app.get("/projects/:id/topic-keys", (request, response, next) => {
    try {
      response.json(store.listProjectTopicKeys(request.params.id));
    } catch (error) {
      next(error);
    }
  });

  app.post("/projects/:id/topic-keys", (request, response, next) => {
    try {
      const input = projectTopicKeySchema.parse(request.body);
      response.status(201).json(store.createProjectTopicKey(request.params.id, input));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/projects/:id/topic-keys/:keyId", (request, response, next) => {
    try {
      const patch = projectTopicKeyPatchSchema.parse(request.body);
      response.json(store.updateProjectTopicKey(request.params.id, request.params.keyId, patch));
    } catch (error) {
      next(error);
    }
  });

  app.delete("/projects/:id/topic-keys/:keyId", (request, response, next) => {
    try {
      store.deleteProjectTopicKey(request.params.id, request.params.keyId);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.get("/projects/:id/reports/weekly/export", async (request, response, next) => {
    try {
      const query = projectWeeklyExportQuerySchema.parse(request.query);
      response.json(await store.exportProjectWeeklyReports(request.params.id, query));
    } catch (error) {
      next(error);
    }
  });

  app.get("/topics", (_request, response) => {
    response.json(store.listTopics());
  });

  app.post("/topics/:name/report-highlight", async (request, response, next) => {
    const actionRuns = new ActionRunService(store);
    let actionRunId: string | undefined;
    let selectedSignalCount = 0;
    const topicName = request.params.name;
    try {
      const input = topicReportHighlightSchema.parse(request.body);
      const latestSignals = buildLatestTopicSignals(store.listThreads({ limit: 500 }), topicName);
      const selectedSignals = input.signal_ids.length
        ? latestSignals.filter((signal) => input.signal_ids.includes(signal.id))
        : latestSignals;
      selectedSignalCount = selectedSignals.length;
      const previousReport = input.previous_report_id ? store.getWeeklyReport(input.previous_report_id) : undefined;
      const selected = selectChatProvider(store);
      const actionRun = actionRuns.start({
        action_key: "topic.ai_highlight",
        target_ref: `topic:${topicName}`,
        agent_id: "topic-report-editor-agent",
        runtime_id: "model-api-provider",
        skill_ids: ["topic-ai-highlight"],
        input_summary: `Highlight ${selectedSignals.length} signal(s) for ${topicName}`
      });
      actionRunId = actionRun.id;
      let run = buildHighlightFallbackRun(selectedSignals, selected.reason ?? "provider_not_configured", { provider: selected.provider });

      if (selected.configured && selectedSignals.length > 0) {
        const config = store.getBrainProviderConfig(selected.provider);
        const prompts = store.getBrainPrompts();
        try {
          const result = await runOpenAICompatibleChatCompletion(
            config,
            [
              { role: "system", content: prompts.prompts.weekly_draft.prompt },
              {
                role: "user",
                content: formatHighlightPromptInput({
                  topic_name: topicName,
                  signals: selectedSignals,
                  previous_report_markdown: previousReport?.content_markdown || previousReport?.draft_markdown
                })
              }
            ],
            { timeoutMs: 25_000 }
          );
          run = applyHighlightResponseJson(selectedSignals, result.content, { provider: config.provider, model: result.model });
        } catch (error) {
          run = buildHighlightFallbackRun(selectedSignals, error instanceof Error ? error.message : "highlight_failed", { provider: selected.provider });
        }
      }

      actionRuns.succeed(actionRun.id, {
        result_ref: `topic:${topicName}`,
        compact_trace: [
          `Selected ${selectedSignals.length} signal(s)`,
          run.source === "llm" ? "AI highlight completed" : `Fallback highlight: ${run.reason ?? "provider unavailable"}`
        ],
        advanced_diagnostics: { highlight_run_id: run.run_id, source: run.source, reason: run.reason }
      });
      response.json({
        run,
        signals: applyTopicSignalHighlights(latestSignals, run)
      });
    } catch (error) {
      if (actionRunId) {
        actionRuns.fail(actionRunId, error instanceof Error ? error.message : "topic_ai_highlight_failed", {
          compact_trace: [`Selected ${selectedSignalCount} signal(s)`, "AI highlight failed", "Fallback result returned when available"]
        });
      }
      next(error);
    }
  });

  app.get("/entries", (request, response, next) => {
    try {
      const filters = listEntriesSchema.parse(request.query);
      response.json(store.listEntries(filters));
    } catch (error) {
      next(error);
    }
  });

  app.post("/entries", (request, response, next) => {
    try {
      const input = captureSchema.parse(request.body);
      response.status(201).json(store.createEntry(input));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/entries/:id", (request, response, next) => {
    try {
      const patch = updateEntrySchema.parse(request.body);
      response.json(store.updateEntry(request.params.id, patch));
    } catch (error) {
      next(error);
    }
  });

  app.post("/entries/:id/archive", async (request, response, next) => {
    try {
      const input = archiveReasonSchema.parse(request.body);
      response.status(201).json(await archive.archiveObject({ object_type: "entry", object_id: request.params.id, ...input }));
    } catch (error) {
      next(error);
    }
  });

  app.post("/reports/weekly", (request, response, next) => {
    try {
      const input = weeklyDraftSchema.parse(request.body);
      response.status(201).json(store.createWeeklyDraft(input));
    } catch (error) {
      next(error);
    }
  });

  app.get("/weekly/templates", (request, response, next) => {
    try {
      const query = z.object({ status: z.enum(weeklyTemplateStatuses).optional() }).parse(request.query);
      response.json(store.listWeeklyTemplates(query.status));
    } catch (error) {
      next(error);
    }
  });

  app.post("/weekly/templates", (request, response, next) => {
    try {
      const input = weeklyTemplateSchema.parse(request.body);
      response.status(201).json(store.createWeeklyTemplate(input));
    } catch (error) {
      next(error);
    }
  });

  app.post("/weekly/templates/import", async (request, response, next) => {
    try {
      const input = weeklyTemplateImportSchema.parse(request.body);
      response.status(201).json(store.importWeeklyTemplate(await normalizeTemplateImport(input)));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/weekly/templates/:id", (request, response, next) => {
    try {
      const patch = weeklyTemplatePatchSchema.parse(request.body);
      response.json(store.updateWeeklyTemplate(request.params.id, patch));
    } catch (error) {
      next(error);
    }
  });

  app.get("/weekly/reports", (request, response, next) => {
    try {
      const filters = weeklyReportFiltersSchema.parse(request.query);
      response.json(store.listWeeklyReports(filters));
    } catch (error) {
      next(error);
    }
  });

  app.post("/weekly/reports/import", async (request, response, next) => {
    try {
      const input = weeklyReportImportSchema.parse(request.body);
      response.status(201).json(store.importWeeklyReport(await normalizeReportImport(input)));
    } catch (error) {
      next(error);
    }
  });

  app.get("/weekly/reports/:id", (request, response, next) => {
    try {
      const report = store.getWeeklyReport(request.params.id);
      if (!report) {
        response.status(404).json({ error: `weekly report not found: ${request.params.id}` });
        return;
      }
      response.json(report);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/weekly/reports/:id", (request, response, next) => {
    try {
      const patch = weeklyReportPatchSchema.parse(request.body);
      response.json(store.updateWeeklyReport(request.params.id, patch));
    } catch (error) {
      next(error);
    }
  });

  app.post("/weekly/reports/:id/archive", async (request, response, next) => {
    try {
      const input = archiveReasonSchema.parse(request.body);
      response.status(201).json(await archive.archiveObject({ object_type: "weekly_report", object_id: request.params.id, ...input }));
    } catch (error) {
      next(error);
    }
  });

  app.post("/weekly/reports/:id/review", (request, response, next) => {
    try {
      response.json(store.reviewWeeklyReport(request.params.id));
    } catch (error) {
      next(error);
    }
  });

  app.get("/weekly/reports/:id/export", async (request, response, next) => {
    try {
      const query = weeklyReportExportQuerySchema.parse(request.query);
      response.json(await store.exportWeeklyReport(request.params.id, query.format));
    } catch (error) {
      next(error);
    }
  });

  app.use((error: unknown, request: express.Request, response: express.Response, _next: express.NextFunction) => {
    const errorStatus = typeof (error as { status?: unknown })?.status === "number" ? (error as { status: number }).status : undefined;
    const status = error instanceof z.ZodError ? 400 : error instanceof HttpError ? error.status : errorStatus ?? 500;
    const message = error instanceof Error ? error.message : "Unknown error";
    coreLogger.log(status >= 500 ? "error" : "warn", "http", "request.failed", {
      request_id: typeof response.locals.requestId === "string" ? response.locals.requestId : undefined,
      method: request.method,
      path: request.path,
      status,
      error_message: message
    });
    response.status(status).json({
      error: message,
      details: error instanceof z.ZodError ? error.issues : undefined
    });
  });

  telegram.refresh();
  qqBot.refresh();
  seatalkLater.refresh();
  obsidian.refresh();
  return { app, store, telegram, qqBot, seatalkLater, obsidian, capture, tasks };
}

function readMetricAccessCredential(request: express.Request): string {
  const direct = request.header("x-metric-access-key") ?? request.header("x-metric-key-fingerprint");
  if (direct?.trim()) return direct.trim();
  const authorization = request.header("authorization")?.trim() ?? "";
  if (authorization.toLowerCase().startsWith("metrickey ")) return authorization.slice("metrickey ".length).trim();
  if (authorization.toLowerCase().startsWith("bearer ")) {
    const bearer = authorization.slice("bearer ".length).trim();
    if (bearer.startsWith("SHA256:")) return bearer;
  }
  return "";
}

function readMetricSessionEmail(request: express.Request): string {
  return normalizeMetricEmail(
    request.header("x-metric-actor-email") ??
      request.header("x-spa-actor-email") ??
      request.header("x-user-email") ??
      ""
  );
}

function withMetricPrincipal<T extends MetricInput | MetricPatch | MetricValueUpdateInput>(
  input: T,
  principal?: MetricAccessPrincipal,
  source: "api" | "ui" = "api"
): T {
  if (!principal) return input;
  return {
    ...input,
    actor_email: principal.email,
    actor_key_fingerprint: principal.fingerprint,
    source: input.source ?? source
  };
}

function withMetricCreatePrincipal(input: MetricInput, principal?: MetricAccessPrincipal): MetricInput {
  const next = withMetricPrincipal(input, principal, "api");
  if (!principal) return next;
  return {
    ...next,
    read_acl: includeMetricEmail(next.read_acl, principal.email),
    write_acl: includeMetricEmail(next.write_acl, principal.email)
  };
}

function metricUpdateSourceForPrincipal(principal?: MetricAccessPrincipal): "api" | "ui" {
  return principal?.key_id === "ui-session" ? "ui" : "api";
}

function readSeaTalkSyncTaskPayload(payload: Record<string, unknown>): { force?: boolean; includeExisting?: boolean } {
  return {
    force: payload.force === true,
    includeExisting: payload.include_existing === true || payload.includeExisting === true
  };
}

function readTelegramSyncTaskPayload(payload: Record<string, unknown>): { clearWebhookOnConflict?: boolean; fetchTimeoutSec?: number; updateLimit?: number } {
  return {
    clearWebhookOnConflict: payload.clear_webhook_on_conflict === true || payload.clearWebhookOnConflict === true,
    fetchTimeoutSec: readOptionalNumber(payload.fetch_timeout_sec ?? payload.fetchTimeoutSec),
    updateLimit: readOptionalNumber(payload.update_limit ?? payload.updateLimit)
  };
}

function failedTelegramTaskResult(job: { error?: string }): TelegramSyncResult {
  return {
    ok: false,
    updates_seen: 0,
    leads_created: 0,
    paired_chats: 0,
    duration_ms: 0,
    error: job.error ?? "telegram_sync_task_failed"
  };
}

function failedQQRelayTaskResult(job: { error?: string }): QQBotRelaySyncResult {
  return {
    ok: false,
    events_seen: 0,
    leads_created: 0,
    acked: 0,
    duration_ms: 0,
    error: job.error ?? "qq_bot_relay_sync_task_failed"
  };
}

function failedSeaTalkTaskResult(job: { error?: string }): SeaTalkLaterSyncResult {
  return {
    ok: false,
    refs_seen: 0,
    leads_created: 0,
    skipped: 0,
    duration_ms: 0,
    error: job.error ?? "seatalk_later_task_failed"
  };
}

function readObsidianSyncTaskPayload(payload: Record<string, unknown>): { force?: boolean; includeExisting?: boolean } {
  return {
    force: payload.force === true,
    includeExisting: payload.include_existing === true || payload.includeExisting === true
  };
}

function failedObsidianTaskResult(job: { error?: string }): ObsidianSyncResult {
  return {
    ok: false,
    files_seen: 0,
    leads_created: 0,
    skipped: 0,
    duration_ms: 0,
    error: job.error ?? "obsidian_task_failed"
  };
}

function isQQBotEventSecretValid(store: MemoryStore, request: express.Request): boolean {
  const expected = store.getQQBotIntegrationInternalConfig().event_secret.trim();
  if (!expected) return true;
  const body = request.body && typeof request.body === "object" && !Array.isArray(request.body) ? (request.body as Record<string, unknown>) : {};
  const provided =
    request.header("x-spa-qq-event-secret") ||
    (typeof request.query.secret === "string" ? request.query.secret : undefined) ||
    (typeof body.event_secret === "string" ? body.event_secret : undefined);
  return provided === expected;
}

function readOptionalNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

async function previewMergePortalPair(store: MemoryStore, routeKey: string): Promise<MergePortalPairPreviewResult> {
  const topicMeta = await fetchMergePortalTopicMeta(routeKey, store.getProductSettings().merge_portal_origin);
  const existing = findMergePortalExistingPair(store, topicMeta);
  const routeAction = existing.topicKey
    ? existing.topicKey.push_route_key === topicMeta.route_key && existing.topicKey.key === topicMeta.topic_group_key
      ? "reuse_route_key"
      : "update_route_key"
    : "create_route_key";

  return {
    route_key: topicMeta.route_key,
    topic_meta: topicMeta,
    existing_project: existing.project,
    existing_topic_key: existing.topicKey,
    local_topic_action: existing.project ? "reuse_topic" : "create_topic",
    local_route_action: routeAction
  };
}

async function acceptMergePortalPair(store: MemoryStore, routeKey: string): Promise<MergePortalPairAcceptResult> {
  const preview = await previewMergePortalPair(store, routeKey);
  const topicMeta = preview.topic_meta;
  const createdProject = !preview.existing_project;
  const project =
    preview.existing_project ??
    store.createProject({
      name: topicMeta.topic_name,
      description: topicMeta.description ?? "Paired from Merge Portal route " + topicMeta.route_key + ".",
      kind: "topic",
      status: "active"
    });

  const keyInput = {
    key: topicMeta.topic_group_key,
    label: topicMeta.topic_name,
    kind: "topic" as const,
    match_type: "contains" as const,
    enabled: true,
    merge_trigger: true,
    merge_target_key: topicMeta.merge_target_key ?? topicMeta.parent_key,
    push_route_key: topicMeta.route_key,
    portal_topic_meta: topicMeta
  };

  const topicKey = preview.existing_topic_key
    ? store.updateProjectTopicKey(preview.existing_topic_key.project_id, preview.existing_topic_key.id, keyInput)
    : store.createProjectTopicKey(project.id, keyInput);

  return {
    route_key: topicMeta.route_key,
    topic_meta: topicMeta,
    project,
    topic_key: topicKey,
    created_project: createdProject,
    created_topic_key: !preview.existing_topic_key
  };
}

function findMergePortalExistingPair(
  store: MemoryStore,
  meta: MergePortalTopicMeta
): { project?: Project; topicKey?: ProjectTopicKey } {
  const routeKey = store.listProjectTopicKeys().find((item) => item.push_route_key === meta.route_key);
  if (routeKey) {
    return {
      project: store.getProject(routeKey.project_id),
      topicKey: routeKey
    };
  }

  const project = store.getProjectByName(meta.topic_name) ?? store.getProjectByName(meta.topic_group_key);
  const topicKey = project
    ? store.listProjectTopicKeys(project.id).find((item) => item.key === meta.topic_group_key || item.push_route_key === meta.route_key)
    : undefined;
  return { project, topicKey };
}

async function fetchMergePortalTopicMeta(routeKey: string, mergePortalOrigin?: string): Promise<MergePortalTopicMeta> {
  const baseUrl = mergePortalApiBase(mergePortalOrigin);
  let response: Response;
  try {
    response = await fetch(baseUrl + "/pair/preview", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ route_key: routeKey })
    });
  } catch (error) {
    throw new Error(
      ("Merge Portal API is unavailable at " +
        baseUrl +
        ". Start Merge Portal dev server, update Settings > Integrations > Merge Portal, or set MERGE_PORTAL_API_BASE. " +
        (error instanceof Error ? error.message : "")).trim()
    );
  }

  if (!response.ok) {
    throw new Error(await readMergePortalApiError(response, "Merge Portal pair preview failed with HTTP " + response.status + "."));
  }

  const payload = (await response.json()) as { topic_meta?: MergePortalTopicMeta };
  if (!payload.topic_meta?.route_key || !payload.topic_meta.topic_group_key || !payload.topic_meta.topic_name || !payload.topic_meta.member_key) {
    throw new Error("Merge Portal pair preview returned an invalid topic metadata payload.");
  }
  return { ...payload.topic_meta, source: "portal_api" };
}

function mergePortalApiBase(mergePortalOrigin?: string): string {
  return resolveMergePortalApiBase({ mergePortalOrigin });
}

async function readMergePortalApiError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { error?: unknown };
    return typeof payload.error === "string" && payload.error.trim() ? payload.error : fallback;
  } catch {
    return fallback;
  }
}

function readSeaTalkRequestSecret(request: express.Request): string | undefined {
  return request.header("x-seatalk-secret") ?? request.header("x-spa-seatalk-secret") ?? undefined;
}

function writeSeaTalkIntakeResponse(response: express.Response, result: SeaTalkMessageIntakeResult): void {
  const publicResult = {
    ...result,
    subscription: result.subscription ? redactSeaTalkSubscription(result.subscription) : undefined
  };
  if (!result.ok) {
    const status =
      result.error === "seatalk_subscription_secret_mismatch"
        ? 401
        : result.error === "seatalk_subscription_not_found"
          ? 404
          : 400;
    response.status(status).json(publicResult);
    return;
  }
  response.status(result.lead ? 201 : 200).json(publicResult);
}

function redactSeaTalkSubscription(subscription: SeaTalkSubscription): SeaTalkSubscription {
  return subscription.secret ? { ...subscription, secret: maskSecretValue(subscription.secret) } : subscription;
}

function maskSecretValue(value: string): string {
  return value.length <= 4 ? "****" : `${value.slice(0, 2)}****${value.slice(-2)}`;
}

function normalizeOfficeImMessageIntake(input: z.infer<typeof officeImMessageIntakeSchema>): CaptureEventInput {
  const provider = normalizeOfficeImProvider(input.provider);
  const messageId = input.message?.id?.trim() || input.source_id?.trim();
  const conversationId = input.conversation?.id?.trim();
  const routeMode = input.route_mode ?? "capture";
  const body = normalizeOfficeImBody(input.body ?? input.message?.text ?? "", routeMode);
  const dedupeKey =
    input.dedupe_key?.trim() ||
    (messageId ? ["office-im", provider, conversationId || input.workspace_id?.trim() || input.tenant_id?.trim() || "direct", messageId].join(":") : undefined);
  const sourceId = messageId ?? input.message?.thread_id?.trim() ?? conversationId ?? input.workspace_id?.trim();
  const receivedAt = input.received_at?.trim() || input.message?.timestamp?.trim();
  const reviewPolicy = input.auto_route === false ? "inbox_first" : input.review_policy;

  return {
    source_type: `im:${provider}`,
    source_id: sourceId,
    sender: formatOfficeImSender(input.sender, input.sender_name),
    received_at: receivedAt,
    body,
    attachments: input.attachments ?? [],
    dedupe_key: dedupeKey,
    source_ref: {
      provider,
      workspace_id: input.workspace_id ?? input.tenant_id,
      conversation_id: conversationId,
      conversation_name: input.conversation?.name,
      sender_id: input.sender?.id,
      sender_name: input.sender_name ?? input.sender?.display_name ?? input.sender?.name,
      message_id: messageId,
      timestamp: receivedAt,
      url: input.message?.url ?? input.conversation?.url
    },
    route: {
      route_mode: routeMode,
      project: input.project,
      topics: input.topics,
      requested_target_type: input.requested_target_type,
      auto_compile: input.auto_compile,
      review_policy: reviewPolicy
    },
    raw_payload: {
      provider,
      original_provider: input.provider,
      workspace_id: input.workspace_id,
      tenant_id: input.tenant_id,
      conversation: input.conversation,
      sender: input.sender,
      message: input.message,
      message_url: input.message?.url,
      route_mode: routeMode,
      auto_route: input.auto_route ?? true,
      review_policy: reviewPolicy,
      requested_target_type: input.requested_target_type,
      auto_compile: input.auto_compile,
      project: input.project,
      topics: input.topics,
      office_im_connector_version: "office-im-v1",
      raw_payload: input.raw_payload ?? {}
    }
  };
}

function isSeaTalkControlledSurface(value: string): boolean {
  const normalized = normalizeCommunicationSurface(value);
  return normalized === "seatalk" || normalized.startsWith("seatalk-") || normalized.startsWith("seatalk_");
}

function normalizeCommunicationSurface(value: string): string {
  const normalized = value
    .trim()
    .toLocaleLowerCase()
    .replace(/^inbound:/, "")
    .replace(/^im:/, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized;
}

function normalizeOfficeImProvider(value: string): string {
  const normalized = value
    .trim()
    .toLocaleLowerCase()
    .replace(/^im:/, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "office-im";
}

function normalizeOfficeImBody(value: string, routeMode: z.infer<typeof officeImMessageIntakeSchema>["route_mode"]): string {
  const trimmed = value.trim();
  return routeMode === "capture" ? trimmed.replace(/^\/lead(?:\s+|$)/i, "").trim() : trimmed;
}

function formatOfficeImSender(sender?: z.infer<typeof officeImSenderSchema>, senderName?: string): string | undefined {
  const name = senderName?.trim() || sender?.display_name?.trim() || sender?.name?.trim() || sender?.username?.trim() || sender?.email?.trim() || sender?.id?.trim();
  if (!name) return undefined;
  const id = sender?.id?.trim();
  return id && id !== name ? `${name} (${id})` : name;
}

function normalizeBrainConfigPatch(input: z.infer<typeof brainConfigPatchSchema>): Partial<Record<BrainProvider, BrainLlmProviderPatch>> {
  if ("providers" in input) {
    const patches: Partial<Record<BrainProvider, BrainLlmProviderPatch>> = {};
    for (const provider of brainProviderTypes) {
      const patch = input.providers[provider];
      if (patch) patches[provider] = patch;
    }
    return patches;
  }

  const { provider, ...patch } = input;
  return { [provider]: patch };
}

function normalizeBrainVisionConfigPatch(
  input: z.infer<typeof brainVisionConfigPatchSchema>
): Partial<Record<BrainVisionProvider, BrainVisionProviderPatch>> {
  if ("providers" in input) {
    const patches: Partial<Record<BrainVisionProvider, BrainVisionProviderPatch>> = {};
    for (const provider of brainVisionProviderTypes) {
      const patch = input.providers[provider];
      if (patch) patches[provider] = patch;
    }
    return patches;
  }

  const { provider, ...patch } = input;
  return { [provider]: patch };
}

function normalizeBrainPromptsPatch(input: z.infer<typeof brainPromptsPatchSchema>): BrainPromptPatch {
  const promptMap = "prompts" in input ? input.prompts : input;
  const patches: BrainPromptPatch = {};

  for (const key of brainPromptKeys) {
    const value = promptMap[key];
    if (value === undefined) continue;
    patches[key as BrainPromptKey] = typeof value === "string" ? value : value.prompt;
  }

  return patches;
}

function selectChatProvider(store: MemoryStore): { provider: BrainProvider; configured: boolean; reason?: string } {
  const publicConfig = store.getBrainConfig();
  const provider =
    brainProviderTypes.find((item) => publicConfig.providers[item].enabled) ??
    brainProviderTypes.find((item) => publicConfig.providers[item].configured) ??
    "openai";
  const config = store.getBrainProviderConfig(provider);

  if (!config.api_key.trim()) return { provider, configured: false, reason: "missing_api_key" };
  if (!config.base_url.trim()) return { provider, configured: false, reason: "missing_base_url" };
  if (!config.model.trim()) return { provider, configured: false, reason: "missing_model" };
  return { provider, configured: true };
}

function buildClipboardJudgeUserMessage(input: ClipboardJudgeInput): OpenAICompatibleChatMessage {
  const text = [
    "请判断这份 clipboard 候选内容，生成短标题、知识标签和项目/主题标签。",
    `kind: ${input.kind}`,
    input.mime_type ? `mime_type: ${input.mime_type}` : "",
    input.filename ? `filename: ${input.filename}` : "",
    input.path ? `path: ${input.path}` : "",
    input.requested_target_type ? `requested_target_type: ${input.requested_target_type}` : "",
    input.preview ? `preview: ${truncateForPrompt(input.preview, 600)}` : "",
    input.text ? `text: ${truncateForPrompt(input.text, 1_600)}` : "",
    "只输出 JSON。"
  ]
    .filter(Boolean)
    .join("\n");

  if (input.kind === "image" && input.data_url?.startsWith("data:")) {
    return {
      role: "user",
      content: [
        { type: "text", text },
        { type: "image_url", image_url: { url: input.data_url } }
      ]
    };
  }

  return { role: "user", content: text };
}

function applyClipboardJudgeResult(
  input: ClipboardJudgeInput,
  content: string,
  provider: BrainProvider,
  model: string
): ClipboardJudgeResponse {
  const parsed = parseClipboardJudgeResult(content);
  if (!parsed) {
    return buildClipboardJudgeFallback(input, provider, "invalid_llm_json");
  }

  const coreTitle = sanitizeClipboardJudgeTitle(parsed.title) || fallbackClipboardJudgeCoreTitle(input);
  const summary = typeof parsed.summary === "string" && parsed.summary.trim() ? truncateForPrompt(parsed.summary, 180) : undefined;
  return {
    title: `clipboard:${coreTitle}(from AI)`,
    summary: summary || `clipboard:${coreTitle}(from AI)`,
    knowledge_tags: normalizeClipboardJudgeTags(parsed.knowledge_tags).slice(0, 5),
    classification_tags: normalizeClipboardJudgeTags(parsed.classification_tags).slice(0, 3),
    confidence: normalizeClipboardJudgeConfidence(parsed.confidence),
    source: "llm",
    requested_target_type: input.requested_target_type,
    provider,
    model,
    raw_response: content
  };
}

function parseClipboardJudgeResult(content: string):
  | {
      title?: unknown;
      summary?: unknown;
      knowledge_tags?: unknown;
      classification_tags?: unknown;
      confidence?: unknown;
    }
  | undefined {
  const jsonText = extractFirstJsonObject(content);
  if (!jsonText) return undefined;
  try {
    const value = JSON.parse(jsonText) as unknown;
    return value && typeof value === "object"
      ? (value as {
          title?: unknown;
          summary?: unknown;
          knowledge_tags?: unknown;
          classification_tags?: unknown;
          confidence?: unknown;
        })
      : undefined;
  } catch {
    return undefined;
  }
}

function buildClipboardJudgeFallback(
  input: ClipboardJudgeInput,
  provider?: BrainProvider,
  reason?: string
): ClipboardJudgeResponse {
  const coreTitle = fallbackClipboardJudgeCoreTitle(input);
  return {
    title: `clipboard:${coreTitle}`,
    summary: `clipboard:${coreTitle}`,
    knowledge_tags: fallbackClipboardJudgeTags(input.kind),
    classification_tags: [],
    confidence: "low",
    source: "fallback",
    requested_target_type: input.requested_target_type,
    provider,
    reason
  };
}

function fallbackClipboardJudgeCoreTitle(input: ClipboardJudgeInput): string {
  const candidate = input.preview || input.filename || input.text || input.path || input.kind;
  return sanitizeClipboardJudgeTitle(candidate) || input.kind;
}

function sanitizeClipboardJudgeTitle(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value
    .replace(/^clipboard:/i, "")
    .replace(/\(from ai\)$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return undefined;
  return truncateForPrompt(normalized, 64);
}

function normalizeClipboardJudgeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter(Boolean)
        .map((item) => truncateForPrompt(item, 32))
    )
  ];
}

function normalizeClipboardJudgeConfidence(value: unknown): ClipboardJudgeResponse["confidence"] {
  return value === "high" || value === "medium" || value === "low" ? value : "medium";
}

function fallbackClipboardJudgeTags(kind: ClipboardJudgeInput["kind"]): string[] {
  if (kind === "link") return ["clipboard", "link"];
  if (kind === "document") return ["clipboard", "document reference", "note"];
  if (kind === "image") return ["clipboard", "image", "note"];
  return ["clipboard", "note"];
}

const suggestionTypeLabels: Record<string, string> = {
  progress: "Progress",
  risk: "Risk",
  idea: "Idea",
  evidence: "Note",
  badcase: "Badcase",
  goodcase: "Goodcase",
  decision: "Decision",
  todo: "Todo",
  gap: "Follow-up",
  note: "Note"
};

function buildSuggestionCandidates(store: MemoryStore): ProactiveSuggestion[] {
  const entries = store.listEntries({ limit: 500 });
  const leads = store.listLeads({ limit: 500 });
  const threads = store.listThreads({ limit: 500 });
  const projects = store.listProjects().filter((project) => project.name !== "Inbox");
  const suggestions: ProactiveSuggestion[] = [];

  const openLead = leads.find(
    (lead) =>
      (lead.status === "inbox" || lead.status === "triaged") &&
      lead.raw_content.trim().length > 40 &&
      hoursSinceIso(lead.updated_at || lead.created_at) >= 12
  );
  if (openLead) {
    suggestions.push({
      id: `follow-up-${openLead.id}`,
      kind: "follow_up",
      title: `Process "${openLead.summary || "new lead"}"`,
      summary: "This lead is still waiting for routing. Decide whether it should become a note, an idea, an insight, or a follow-up task.",
      evidence: [
        `Lead status: ${openLead.status}`,
        truncateForPrompt(openLead.raw_content || openLead.summary, 120),
        openLead.knowledge_tags.length ? `Knowledge tags: ${openLead.knowledge_tags.slice(0, 3).join(", ")}` : "No reviewed knowledge tag yet"
      ],
      prompt: `Process this Lead into the right artifact. Preserve source truth, identify whether it is a note, idea, insight, decision, todo, or follow-up, and recommend the next user-visible action:\n\n${openLead.raw_content}`,
      confidence: "high",
      approval: "local",
      target: { kind: "lead", id: openLead.id }
    });
  }

  const activeProject = projects.find((project) => {
    if (project.status !== "active") return false;
    const projectEvidenceCount = entries.filter((entry) => entry.project === project.name && entry.status !== "archived").length;
    const projectLeadCount = leads.filter((lead) => lead.classification_tags.includes(project.name)).length;
    return projectEvidenceCount + projectLeadCount >= 3;
  });
  if (activeProject) {
    const projectEvidence = entries.filter((entry) => entry.project === activeProject.name && entry.status !== "archived").slice(0, 4);
    const activeProjectLeadCount = leads.filter((lead) => lead.classification_tags.includes(activeProject.name)).length;
    suggestions.push({
      id: `report-${activeProject.id}`,
      kind: "report_review",
      title: `Check report readiness for ${activeProject.name}`,
      summary: "A Project workspace should be able to produce a source-backed report. Review whether the recent notes are enough before drafting.",
      evidence:
        projectEvidence.length > 0
          ? projectEvidence.map((entry) => `${suggestionTypeLabels[entry.type]}: ${truncateForPrompt(entry.summary || entry.raw_content, 92)}`)
          : [`${activeProjectLeadCount} lead(s) classified to this topic`, "No recent reviewed notes surfaced in this view"],
      prompt: `Review report readiness for project "${activeProject.name}". Summarize available notes, missing source material, risky claims, and the next best report action.`,
      confidence: projectEvidence.length >= 3 ? "medium" : "low",
      approval: "local",
      target: { kind: "project", id: activeProject.id, name: activeProject.name }
    });
  }

  const evidenceGroup = findRelatedEvidenceGroupForSuggestions(entries);
  if (evidenceGroup.length >= 3) {
    const evidenceEntry = evidenceGroup[0];
    suggestions.push({
      id: `map-${evidenceEntry.id}`,
      kind: "knowledge_map",
      title: "Map a cluster of related notes",
      summary: "Multiple related notes may be easier to reason about spatially with questions and relationships around them.",
      evidence: [
        `${suggestionTypeLabels[evidenceEntry.type]}: ${truncateForPrompt(evidenceEntry.summary || evidenceEntry.raw_content, 110)}`,
        `${evidenceGroup.length} related notes`,
        evidenceEntry.topics.length ? `Topics: ${evidenceEntry.topics.slice(0, 3).join(", ")}` : "No topic tags"
      ],
      prompt: `Create a whiteboard thinking map around these related notes. Include known facts, open questions, relationships, missing context, and recommended next cards:\n\n${evidenceGroup.map((entry) => `- ${entry.summary || entry.raw_content}`).join("\n")}`,
      confidence: "medium",
      approval: "local",
      target: { kind: "whiteboard" }
    });
  }

  const toolSource = ([...leads, ...entries] as Array<Lead | MemoryEntry>).find((item) =>
    [item.summary, item.raw_content].join(" ").match(/code|bug|404|api|开发|编程|报错|实现|测试/i)
  );
  if (toolSource) {
    suggestions.push({
      id: `tool-${toolSource.id}`,
      kind: "tool",
      title: "Delegate technical investigation to Codex",
      summary: "This looks like code inspection, reproduction, or local implementation work, so SPA should package it as a tool prompt instead of only chatting.",
      evidence: [
        truncateForPrompt(toolSource.summary || toolSource.raw_content, 120),
        "Suggested tool: Codex/local code workspace",
        "Requires user approval before invoking external or workspace-changing action"
      ],
      prompt: `Codex task prompt:\n\nInspect the local SPA codebase for the issue described below. Reproduce if possible, make the smallest safe fix, update PRD/change log if the behavior changes, and run typecheck/build.\n\nContext:\n${toolSource.raw_content}`,
      confidence: "medium",
      approval: "approval_required",
      target: { kind: "agent", tab: "chat" }
    });
  }

  const reviewedIdea = threads.find((thread) => {
    if (thread.type !== "idea" || thread.status === "archived") return false;
    const text = [thread.title, thread.description, thread.problem, thread.classification_tags.join(" ")].join(" ").toLocaleLowerCase();
    return /group|merge|share|cloud|portal|pic|团队|协作|共享|合并/.test(text);
  });
  if (reviewedIdea) {
    suggestions.push({
      id: `merge-${reviewedIdea.id}`,
      kind: "merge_candidate",
      title: "Prepare a shareable merge candidate",
      summary: "Some local thinking may later be promoted into a group portal, but it needs privacy review and a clean summary first.",
      evidence: [`Idea: ${reviewedIdea.title}`, "Destination: future group/cloud portal", "External sharing requires explicit approval"],
      prompt: "Prepare this as a possible group merge candidate. Separate private context from shareable facts, list source evidence, open questions, suggested group action, and privacy risks.",
      confidence: "low",
      approval: "external_approval",
      target: { kind: "thread", id: reviewedIdea.id, threadType: reviewedIdea.type }
    });
  }

  return suggestions;
}

function formatSuggestionScanInput(candidates: ProactiveSuggestion[]): string {
  return [
    "请判断以下预筛候选是否真的值得在 Suggestions 页面展示。",
    "只从候选中选择，不要创造新建议。普通碎片、证据弱、没有明确下一步、重复或不值得打扰用户的候选都不要选。",
    "输出严格 JSON。",
    "",
    JSON.stringify(
      candidates.map((candidate) => ({
        id: candidate.id,
        type: candidate.kind,
        title: candidate.title,
        reason: candidate.summary,
        evidence: candidate.evidence,
        target: candidate.target,
        approval: candidate.approval,
        current_confidence: candidate.confidence
      })),
      null,
      2
    )
  ].join("\n");
}

function applySuggestionJudgment(candidates: ProactiveSuggestion[], content: string): ProactiveSuggestion[] {
  const parsed = parseSuggestionJudgment(content);
  if (!parsed) return candidates.slice(0, 3);
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));

  return parsed.selected
    .slice(0, 3)
    .map((item) => {
      const candidate = byId.get(item.id);
      if (!candidate) return undefined;
      return {
        ...candidate,
        title: typeof item.title === "string" && item.title.trim() ? truncateForPrompt(item.title, 120) : candidate.title,
        summary: typeof item.summary === "string" && item.summary.trim() ? truncateForPrompt(item.summary, 260) : candidate.summary,
        confidence: normalizeSuggestionConfidence(item.confidence) ?? candidate.confidence
      };
    })
    .filter((item): item is ProactiveSuggestion => Boolean(item));
}

function parseSuggestionJudgment(content: string): { selected: Array<{ id: string; title?: string; summary?: string; confidence?: unknown }> } | undefined {
  const jsonText = extractFirstJsonObject(content);
  if (!jsonText) return undefined;
  try {
    const value = JSON.parse(jsonText) as unknown;
    if (!value || typeof value !== "object" || !("selected" in value) || !Array.isArray(value.selected)) return undefined;
    return {
      selected: value.selected
        .map((item) => (item && typeof item === "object" && "id" in item && typeof item.id === "string" ? item : undefined))
        .filter((item): item is { id: string; title?: string; summary?: string; confidence?: unknown } => Boolean(item))
    };
  } catch {
    return undefined;
  }
}

function extractFirstJsonObject(content: string): string | undefined {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start === -1 || end <= start) return undefined;
  return content.slice(start, end + 1);
}

function normalizeSuggestionConfidence(value: unknown): ProactiveSuggestionConfidence | undefined {
  return proactiveSuggestionConfidences.includes(value as ProactiveSuggestionConfidence) ? (value as ProactiveSuggestionConfidence) : undefined;
}

function hoursSinceIso(value: string): number {
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return 0;
  return (Date.now() - time) / (1000 * 60 * 60);
}

function findRelatedEvidenceGroupForSuggestions(entries: MemoryEntry[]): MemoryEntry[] {
  const evidence = entries.filter((entry) => ["evidence", "badcase", "goodcase"].includes(entry.type) && entry.status !== "archived");
  const groups = new Map<string, MemoryEntry[]>();

  for (const entry of evidence) {
    const keys = [entry.project ? `project:${entry.project}` : "", ...entry.topics.map((topic) => `topic:${topic.toLocaleLowerCase()}`)].filter(Boolean);
    for (const key of keys) {
      const group = groups.get(key) ?? [];
      group.push(entry);
      groups.set(key, group);
    }
  }

  return [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
}

function collectChatSources(store: MemoryStore, from: Date, to: Date, query: string): ChatKnowledgeSource[] {
  const fromIso = from.toISOString();
  const toIso = to.toISOString();
  const fromTime = from.getTime();
  const toTime = to.getTime();
  const sources: ChatKnowledgeSource[] = [
    ...store.listEntries({ occurred_from: fromIso, occurred_to: toIso, limit: 500 }).map((entry) => ({
      id: entry.id,
      kind: "memory" as const,
      title: entry.summary || summarizeForTitle(entry.raw_content),
      excerpt: entry.raw_content,
      created_at: entry.created_at,
      updated_at: entry.updated_at,
      type: entry.type,
      status: entry.status,
      project: entry.project || undefined,
      source: entry.source,
      tags: entry.topics
    })),
    ...store
      .listLeads({ limit: 500 })
      .filter((lead) => isDateInRange(lead.created_at, fromTime, toTime) || isDateInRange(lead.updated_at, fromTime, toTime))
      .map((lead) => ({
        id: lead.id,
        kind: "lead" as const,
        title: lead.summary || summarizeForTitle(lead.raw_content),
        excerpt: lead.raw_content,
        created_at: lead.created_at,
        updated_at: lead.updated_at,
        status: lead.status,
        source: lead.source,
        tags: [...lead.knowledge_tags, ...lead.classification_tags]
      })),
    ...store
      .listThreads({ limit: 500 })
      .filter((thread) => isDateInRange(thread.created_at, fromTime, toTime) || isDateInRange(thread.updated_at, fromTime, toTime))
      .map((thread) => ({
        id: thread.id,
        kind: "thread" as const,
        title: thread.title,
        excerpt: [thread.description, thread.problem, thread.question, thread.answer].filter(Boolean).join("\n"),
        created_at: thread.created_at,
        updated_at: thread.updated_at,
        type: thread.type,
        status: thread.status,
        tags: [...thread.knowledge_tags, ...thread.classification_tags]
      })),
    ...store
      .listWeeklyReports({ limit: 100 })
      .filter((report) => isDateInRange(report.updated_at, fromTime, toTime) || isDateRangeOverlapping(report.knowledge_from, report.knowledge_to, from, to))
      .map((report) => ({
        id: report.id,
        kind: "weekly_report" as const,
        title: report.title,
        excerpt: report.content_markdown || report.draft_markdown,
        created_at: report.created_at,
        updated_at: report.updated_at,
        type: "weekly",
        status: report.status,
        tags: [...report.project_names, ...report.topic_names]
      }))
  ];

  return sources
    .sort((left, right) => {
      const scoreDelta = scoreSource(right, query) - scoreSource(left, query);
      if (scoreDelta !== 0) return scoreDelta;
      return new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime();
    })
    .slice(0, 160);
}

function formatChatKnowledgeContext(sources: ChatKnowledgeSource[], from: Date, to: Date): string {
  const lines = [
    "本地知识上下文：最近 30 天 SPA 记录。",
    `时间窗口：${from.toISOString()} 到 ${to.toISOString()}。`,
    `可用知识条数：${sources.length}。`,
    "使用规则：优先基于这些本地知识回答；需要推断时标注为推断；缺少证据时说明需要补充。",
    "",
    ...sources.map((source, index) =>
      [
        `[${index + 1}] ${chatSourceKindLabel(source.kind)} | ${source.title}`,
        `id: ${source.id}`,
        `time: ${source.created_at}${source.updated_at !== source.created_at ? ` / updated ${source.updated_at}` : ""}`,
        `meta: ${[source.type, source.status, source.project, source.source].filter(Boolean).join(" · ") || "none"}`,
        `tags: ${source.tags.slice(0, 12).join(", ") || "none"}`,
        `content: ${truncateForPrompt(source.excerpt, 780)}`
      ].join("\n")
    )
  ];
  return truncateForPrompt(lines.join("\n\n"), 32_000);
}

function normalizeChatMessages(messages: ChatMessageInput[]): ChatMessageInput[] {
  return messages
    .slice(-8)
    .map((message) => ({
      role: message.role,
      content: truncateForPrompt(message.content.trim(), 1_600)
    }))
    .filter((message) => message.content.length > 0);
}

function formatChatUserMessage(message: string, mode: ChatMode): string {
  const modeInstructions: Record<ChatMode, string> = {
    ask: "普通问答：结合本地知识直接回答，并在有用时提出下一步。",
    search: "知识搜索：优先找出相关记录、线索、主题和可能的来源。",
    summarize: "知识总结：把相关信息按主题、项目、时间和结论归纳。",
    discover: "知识发现：基于已知事实发现关联、机会、风险和需要追问的问题。"
  };
  return [`当前 chat 能力模式：${modeInstructions[mode]}`, "", "用户消息：", message.trim()].join("\n");
}

function scoreSource(source: ChatKnowledgeSource, query: string): number {
  const haystack = [source.title, source.excerpt, source.type, source.status, source.project, source.source, ...source.tags].join(" ").toLocaleLowerCase();
  return normalizeSearchTerms(query).reduce((score, term) => score + (haystack.includes(term) ? Math.min(term.length, 10) : 0), 0);
}

function normalizeSearchTerms(query: string): string[] {
  const normalized = query
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 1);
  const fullQuery = query.trim().toLocaleLowerCase();
  return [...new Set([...normalized, ...(fullQuery.length > 1 ? [fullQuery.slice(0, 48)] : [])])].slice(0, 24);
}

function isDateInRange(value: string, fromTime: number, toTime: number): boolean {
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time >= fromTime && time <= toTime;
}

function isDateRangeOverlapping(fromValue: string, toValue: string, from: Date, to: Date): boolean {
  const start = new Date(fromValue || from).getTime();
  const end = new Date(toValue || to).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
  return start <= to.getTime() && end >= from.getTime();
}

function chatSourceKindLabel(kind: ChatKnowledgeSource["kind"]): string {
  if (kind === "weekly_report") return "weekly report";
  if (kind === "memory") return "memory";
  return kind;
}

function summarizeForTitle(value: string): string {
  const firstLine = value.split(/\r?\n/).find((line) => line.trim())?.trim() ?? "Untitled";
  return firstLine.length <= 96 ? firstLine : `${firstLine.slice(0, 93)}...`;
}

function normalizePetSource(source: string): PetNotificationInput["source"] {
  const normalized = source.toLowerCase();
  if (normalized.includes("codex")) return "codex";
  if (normalized.includes("claude")) return "claude_code";
  if (normalized.includes("seatalk")) return "seatalk";
  if (normalized.includes("telegram")) return "telegram";
  if (normalized.includes("obsidian")) return "obsidian";
  if (normalized.includes("browser") || normalized.includes("chrome") || normalized.includes("webpage")) return "browser";
  return "api";
}

function displayPetSource(source: string): string {
  const normalized = normalizePetSource(source);
  const labels: Record<PetNotificationInput["source"], string> = {
    codex: "Codex",
    claude_code: "Claude Code",
    seatalk: "SeaTalk",
    telegram: "Telegram",
    obsidian: "Obsidian",
    browser: "Browser",
    api: "API",
    system: "SPA"
  };
  return labels[normalized];
}

function truncateForPrompt(value: string, maxLength: number): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length <= maxLength ? normalized : `${normalized.slice(0, maxLength - 3)}...`;
}

async function normalizeTemplateImport(input: z.infer<typeof weeklyTemplateImportSchema>) {
  const extracted = await extractUploadText(input.source_type, input.content_base64);
  const { content_base64: _contentBase64, ...rest } = input;
  return {
    ...rest,
    source_type: input.source_type as "markdown" | "docx",
    content: input.content ?? (input.source_type === "markdown" ? extracted : undefined),
    extracted_text: input.extracted_text ?? (input.source_type === "docx" ? extracted : undefined)
  };
}

async function normalizeReportImport(input: z.infer<typeof weeklyReportImportSchema>) {
  const extracted = await extractUploadText(input.format, input.content_base64);
  const { content_base64: _contentBase64, ...rest } = input;
  return {
    ...rest,
    content: input.content ?? (input.format === "markdown" ? extracted : undefined),
    extracted_text: input.extracted_text ?? (input.format === "docx" ? extracted : undefined)
  };
}

async function extractUploadText(format: string, contentBase64?: string): Promise<string | undefined> {
  if (!contentBase64) return undefined;
  const buffer = Buffer.from(stripBase64Prefix(contentBase64), "base64");
  if (format === "docx") {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  }
  return buffer.toString("utf8").trim();
}

function stripBase64Prefix(value: string): string {
  return value.includes(",") ? value.slice(value.indexOf(",") + 1) : value;
}

function readArg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

if (path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1] ?? "")) {
  const port = Number(readArg("--port") ?? process.env.SPA_API_PORT ?? process.env.POA_API_PORT ?? 37621);
  const host = process.env.SPA_API_HOST ?? process.env.POA_API_HOST ?? "127.0.0.1";
  const { app, store, telegram, seatalkLater } = createServer();
  const startedAt = Date.now();
  const server = app.listen(port, host, () => {
    console.log(`SPA core listening on http://${host}:${port}`);
    console.log(`SQLite: ${resolveDbPath()}`);
    coreLogger.info("server", "server.start", {
      host,
      port,
      db_path: resolveDbPath(),
      run_id: getDiagnosticRunId(),
      runtime_profile: process.env.SPA_RUNTIME_PROFILE || "local-dev",
      resource_dir: process.env.SPA_RESOURCE_DIR || "",
      data_dir: process.env.SPA_DATA_DIR || "",
      repo_root: process.env.SPA_REPO_ROOT || ""
    });
  });

  const shutdown = () => {
    coreLogger.info("server", "server.shutdown", timedFields(startedAt, { host, port }));
    telegram.stop();
    seatalkLater.stop();
    server.close(() => {
      store.close();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  process.on("uncaughtException", (error) => {
    coreLogger.error("process", "uncaught_exception", { error_message: errorMessage(error) }, error);
    throw error;
  });
  process.on("unhandledRejection", (reason) => {
    coreLogger.error("process", "unhandled_rejection", { error_message: errorMessage(reason) }, reason);
  });
}
