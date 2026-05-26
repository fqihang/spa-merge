import type {
  PetFutureReminderFrequency,
  PetNotificationAction,
  PetNotificationKind,
  PetNotificationSource,
  PetPersona
} from "./pet";

export const entryTypes = [
  "progress",
  "risk",
  "idea",
  "evidence",
  "badcase",
  "goodcase",
  "decision",
  "todo",
  "gap",
  "note"
] as const;

export const entryStatuses = [
  "raw",
  "triaged",
  "confirmed",
  "used",
  "archived"
] as const;

export const projectKinds = ["project", "topic", "area"] as const;

export const projectTopicKeyKinds = ["project", "topic"] as const;

export const projectTopicKeyMatchTypes = ["contains", "exact"] as const;

export const leadStatuses = ["inbox", "triaged", "threaded", "merged", "materialized", "archived"] as const;

export const threadTypes = ["follow_up", "badcase", "goodcase", "idea", "verification", "gap"] as const;

export const leadCompileTargetTypes = ["lead", "follow_up", "badcase", "goodcase", "idea", "verification"] as const;

export const threadStatuses = ["open", "in_review", "merged", "archived"] as const;

export const compileFeedbackEventTypes = ["mark_wrong", "recompile_as", "field_edit", "warning_dismissed"] as const;

export const weeklyReportStatuses = ["draft", "ready"] as const;

export const weeklyTemplateStatuses = ["active", "archived"] as const;

export const weeklyTemplateSourceTypes = ["manual", "markdown", "docx"] as const;

export const weeklyTemplateParseStatuses = ["parsed", "needs_ai_parse", "failed"] as const;

export const weeklyImportFormats = ["markdown", "docx"] as const;

export const projectAccessTokenScopes = ["knowledge:read", "weekly:read"] as const;

export const whiteboardStatuses = ["active", "archived"] as const;

export const archiveObjectTypes = ["lead", "thread", "entry", "whiteboard", "weekly_report"] as const;

export const whiteboardCardTypes = ["text", "source_ref", "knowledge_ref", "lead_ref", "thread_ref", "report_ref", "question"] as const;

export const inboundRouteModes = ["chat", "capture", "command_only", "agent_action"] as const;

export const captureInputModes = ["push_api", "pull_scan", "digest_item", "attach_back"] as const;

export const inboundMessageStatuses = ["received", "routed", "ignored", "failed"] as const;

export const inboundRouteOutcomes = [
  "lead_created",
  "chat_replied",
  "command_handled",
  "ignored",
  "failed",
  "agent_action_requested"
] as const;

export const taskJobStatuses = ["queued", "running", "succeeded", "failed", "cancelled"] as const;

export const taskTriggerSources = ["manual", "schedule", "retry", "startup", "connector_event"] as const;

export const metricValueTypes = ["number", "percent", "string", "compact_number", "currency"] as const;

export const metricStatuses = ["active", "deprecated", "archived"] as const;

export const metricSetStatuses = ["active", "archived"] as const;

export const metricSetItemLevels = ["L1", "L2", "L3"] as const;

export const metricUpdateTypes = ["definition", "value", "permission", "hierarchy", "status", "metadata"] as const;

export const metricUpdateSources = ["ui", "api", "mcp", "agent", "import", "system"] as const;

export const metricAccessKeyScopes = ["metric:read", "metric:write", "metric_set:read", "metric_set:write", "org:read"] as const;

export const seaTalkSubscriptionKinds = ["group", "bot"] as const;

export const seaTalkSubscriptionCaptureModes = ["all_messages", "mentions", "pinned", "keywords"] as const;

export const proactiveSuggestionKinds = ["follow_up", "knowledge_gap", "report_review", "tool", "knowledge_map", "merge_candidate"] as const;

export const proactiveSuggestionApprovals = ["local", "approval_required", "external_approval"] as const;

export const proactiveSuggestionConfidences = ["high", "medium", "low"] as const;

export type EntryType = (typeof entryTypes)[number];
export type EntryStatus = (typeof entryStatuses)[number];
export type ProjectKind = (typeof projectKinds)[number];
export type ProjectTopicKeyKind = (typeof projectTopicKeyKinds)[number];
export type ProjectTopicKeyMatchType = (typeof projectTopicKeyMatchTypes)[number];
export type LeadStatus = (typeof leadStatuses)[number];
export type ThreadType = (typeof threadTypes)[number];
export type LeadCompileTargetType = (typeof leadCompileTargetTypes)[number];
export type ThreadStatus = (typeof threadStatuses)[number];
export type CompileFeedbackEventType = (typeof compileFeedbackEventTypes)[number];
export type WeeklyReportStatus = (typeof weeklyReportStatuses)[number];
export type WeeklyTemplateStatus = (typeof weeklyTemplateStatuses)[number];
export type WeeklyTemplateSourceType = (typeof weeklyTemplateSourceTypes)[number];
export type WeeklyTemplateParseStatus = (typeof weeklyTemplateParseStatuses)[number];
export type WeeklyImportFormat = (typeof weeklyImportFormats)[number];
export type ProjectAccessTokenScope = (typeof projectAccessTokenScopes)[number];
export type WhiteboardStatus = (typeof whiteboardStatuses)[number];
export type ArchiveObjectType = (typeof archiveObjectTypes)[number];
export type WhiteboardCardType = (typeof whiteboardCardTypes)[number];
export type InboundRouteMode = (typeof inboundRouteModes)[number];
export type CaptureInputMode = (typeof captureInputModes)[number];
export type InboundMessageStatus = (typeof inboundMessageStatuses)[number];
export type InboundRouteOutcome = (typeof inboundRouteOutcomes)[number];
export type TaskJobStatus = (typeof taskJobStatuses)[number];
export type TaskTriggerSource = (typeof taskTriggerSources)[number];
export type MetricValueType = (typeof metricValueTypes)[number];
export type MetricStatus = (typeof metricStatuses)[number];
export type MetricSetStatus = (typeof metricSetStatuses)[number];
export type MetricSetItemLevel = (typeof metricSetItemLevels)[number];
export type MetricUpdateType = (typeof metricUpdateTypes)[number];
export type MetricUpdateSource = (typeof metricUpdateSources)[number];
export type MetricAccessKeyScope = (typeof metricAccessKeyScopes)[number];
export type SeaTalkSubscriptionKind = (typeof seaTalkSubscriptionKinds)[number];
export type SeaTalkSubscriptionCaptureMode = (typeof seaTalkSubscriptionCaptureModes)[number];
export type ProactiveSuggestionKind = (typeof proactiveSuggestionKinds)[number];
export type ProactiveSuggestionApproval = (typeof proactiveSuggestionApprovals)[number];
export type ProactiveSuggestionConfidence = (typeof proactiveSuggestionConfidences)[number];

export type ProactiveSuggestionTarget =
  | { kind: "lead"; id: string }
  | { kind: "thread"; id: string; threadType: ThreadType }
  | { kind: "project"; id: string; name: string }
  | { kind: "whiteboard" }
  | { kind: "agent"; tab: "chat" | "brain" | "rules" | "integrations" | "agent-api" | "suggestions" | "agent" };

export interface ProactiveSuggestion {
  id: string;
  kind: ProactiveSuggestionKind;
  title: string;
  summary: string;
  evidence: string[];
  prompt: string;
  confidence: ProactiveSuggestionConfidence;
  approval: ProactiveSuggestionApproval;
  target: ProactiveSuggestionTarget;
}

export interface SuggestionScanResponse {
  suggestions: ProactiveSuggestion[];
  scanned_at: string;
  source: "llm" | "local_prefilter";
  provider?: BrainProvider;
  model?: string;
  reason?: string;
}

export interface MetricProductLine {
  key: string;
  name: string;
  super_admin_email: string;
  created_at: string;
  updated_at: string;
}

export interface MetricDomain {
  id: string;
  product_line_key: string;
  key: string;
  name: string;
  pic_email: string;
  created_at: string;
  updated_at: string;
}

export interface MetricOrganization {
  product_lines: MetricProductLine[];
  domains: MetricDomain[];
}

export interface Metric {
  id: string;
  product_line_key: string;
  key: string;
  name: string;
  definition_text: string;
  definition_sql: string;
  value_type: MetricValueType;
  unit: string;
  currency_code: string;
  current_value: string;
  current_value_raw: string;
  current_value_as_of: string;
  domains: string[];
  read_acl: string[];
  write_acl: string[];
  status: MetricStatus;
  created_by: string;
  created_at: string;
  updated_by: string;
  updated_at: string;
}

export interface MetricInput {
  product_line_key: string;
  key: string;
  name: string;
  definition_text?: string;
  definition_sql?: string;
  value_type?: MetricValueType;
  unit?: string;
  currency_code?: string;
  current_value?: string;
  current_value_raw?: string;
  current_value_as_of?: string;
  domains?: string[];
  read_acl?: string[];
  write_acl?: string[];
  status?: MetricStatus;
  actor_email?: string;
  actor_key_fingerprint?: string;
  reason?: string;
  source?: MetricUpdateSource;
}

export type MetricPatch = Partial<Omit<MetricInput, "product_line_key" | "actor_email" | "reason">> & {
  actor_email?: string;
  actor_key_fingerprint?: string;
  reason?: string;
  source?: MetricUpdateSource;
};

export interface MetricValueUpdateInput {
  current_value: string;
  current_value_raw?: string;
  current_value_as_of?: string;
  actor_email?: string;
  actor_key_fingerprint?: string;
  reason?: string;
  source?: MetricUpdateSource;
}

export interface MetricFilters {
  product_line_key?: string;
  domain?: string;
  status?: MetricStatus;
  q?: string;
  limit?: number;
}

export interface MetricUpdate {
  id: string;
  metric_id: string;
  update_type: MetricUpdateType;
  actor_email: string;
  actor_key_fingerprint: string;
  changed_at: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  reason: string;
  source: MetricUpdateSource;
}

export interface MetricSet {
  id: string;
  product_line_key: string;
  key: string;
  name: string;
  description: string;
  admin_emails: string[];
  status: MetricSetStatus;
  created_by: string;
  created_at: string;
  updated_by: string;
  updated_at: string;
}

export interface MetricSetInput {
  product_line_key: string;
  key: string;
  name: string;
  description?: string;
  admin_emails?: string[];
  status?: MetricSetStatus;
  actor_email?: string;
}

export type MetricSetPatch = Partial<Omit<MetricSetInput, "product_line_key" | "actor_email">> & {
  actor_email?: string;
};

export interface MetricSetFilters {
  product_line_key?: string;
  status?: MetricSetStatus;
}

export interface MetricSetItem {
  id: string;
  metric_set_id: string;
  metric_id: string;
  level: MetricSetItemLevel;
  parent_metric_id: string;
  sort_order: number;
  display_name_override: string;
  rollup_note: string;
  created_at: string;
  updated_at: string;
  metric?: Metric;
}

export interface MetricSetItemInput {
  id?: string;
  metric_id: string;
  level: MetricSetItemLevel;
  parent_metric_id?: string;
  sort_order?: number;
  display_name_override?: string;
  rollup_note?: string;
}

export interface MetricSetTree {
  metric_set: MetricSet;
  items: MetricSetItem[];
  metrics: Metric[];
}

export interface MetricAccessKey {
  id: string;
  email: string;
  name: string;
  public_key: string;
  fingerprint: string;
  scopes: MetricAccessKeyScope[];
  created_at: string;
  last_used_at: string;
  revoked_at: string;
  expires_at: string;
}

export interface MetricAccessPrincipal {
  email: string;
  fingerprint: string;
  key_id: string;
  scopes: MetricAccessKeyScope[];
}

export interface MetricListPrincipal {
  email: string;
  key_fingerprint: string;
  scopes: MetricAccessKeyScope[];
}

export interface MetricListTreeNode {
  level: MetricSetItemLevel;
  metric_id: string;
  key: string;
  name: string;
  current_value: string;
  current_value_as_of?: string;
  value_type: MetricValueType;
  domains: string[];
  writable_by_principal: boolean;
  children: MetricListTreeNode[];
}

export interface MetricListItem {
  id: string;
  key: string;
  name: string;
  product_line_key: string;
  value_type: MetricValueType;
  current_value: string;
  current_value_as_of?: string;
  updated_at?: string;
  definition_text?: string;
  last_update_reason?: string;
  detail_target: { product_line_key: string; metric_id: string };
  domains: string[];
  owner_emails: string[];
  readable_by_principal: boolean;
  writable_by_principal: boolean;
  metric_sets: Array<{ id: string; name: string; level: MetricSetItemLevel; path: string[] }>;
}

export interface MetricListResponse {
  principal: MetricListPrincipal;
  metrics: MetricListItem[];
  metric_set_trees: Array<{ id: string; name: string; nodes: MetricListTreeNode[] }>;
  warnings: string[];
}

export interface MetricAccessKeyInput {
  email: string;
  name: string;
  public_key: string;
  scopes?: MetricAccessKeyScope[];
  expires_at?: string;
}

export interface MetricAccessKeyFilters {
  email?: string;
  include_revoked?: boolean;
}

export interface CaptureInput {
  content: string;
  source?: string;
  occurred_at?: string;
  project?: string | null;
  topics?: string[];
  type?: EntryType;
  status?: EntryStatus;
}

export interface MemoryEntry {
  id: string;
  created_at: string;
  updated_at: string;
  occurred_at: string;
  source: string;
  raw_content: string;
  summary: string;
  project: string;
  type: EntryType;
  status: EntryStatus;
  confidence: number;
  topics: string[];
}

export interface Project {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  description: string;
  kind: ProjectKind;
  status: "active" | "paused" | "archived";
}

export interface ProductSettings {
  auto_compile_new_leads: boolean;
  archive_vault_path: string;
  merge_portal_origin: string;
  pet_enabled: boolean;
  pet_persona: PetPersona;
  pet_capture_bubble_auto_dismiss_ms: number;
  pet_future_reminders_enabled: boolean;
  pet_future_reminder_frequency: PetFutureReminderFrequency;
}

export type ProductSettingsPatch = Partial<ProductSettings>;

export interface PetNotification {
  id: string;
  created_at: string;
  updated_at: string;
  kind: PetNotificationKind;
  source: PetNotificationSource;
  title: string;
  body: string;
  target_kind: "lead" | "thread" | "project" | "agent" | "settings" | "none";
  target_id: string;
  action: PetNotificationAction;
  status: "queued" | "shown" | "dismissed" | "opened";
  auto_dismiss_ms: number;
  dedupe_key: string;
  metadata: Record<string, unknown>;
}

export interface PetNotificationInput {
  kind: PetNotificationKind;
  source: PetNotificationSource;
  title: string;
  body?: string;
  target_kind?: PetNotification["target_kind"];
  target_id?: string;
  action?: PetNotificationAction;
  auto_dismiss_ms?: number;
  dedupe_key?: string;
  metadata?: Record<string, unknown>;
}

export interface ArchiveRequest {
  object_type: ArchiveObjectType;
  object_id: string;
  reason?: string;
  vault_path?: string;
}

export interface ArchiveRecord {
  id: string;
  created_at: string;
  object_type: ArchiveObjectType;
  object_id: string;
  title: string;
  summary: string;
  archive_path: string;
  relative_path: string;
  assets_dir?: string;
  asset_count: number;
  reason?: string;
}

export interface ArchiveRecordFilters {
  object_type?: ArchiveObjectType;
  object_id?: string;
  q?: string;
  limit?: number;
}

export interface ArchiveResult {
  record: ArchiveRecord;
  markdown: string;
  asset_paths: string[];
  skipped_assets: string[];
}

export interface ProjectInput {
  name: string;
  description?: string;
  kind?: ProjectKind;
  status?: Project["status"];
}

export interface ProjectTopicKey {
  id: string;
  project_id: string;
  project_name: string;
  created_at: string;
  updated_at: string;
  key: string;
  label: string;
  kind: ProjectTopicKeyKind;
  match_type: ProjectTopicKeyMatchType;
  enabled: boolean;
  merge_trigger: boolean;
  merge_target_key?: string;
  push_route_key?: string;
  portal_topic_meta?: MergePortalTopicMeta;
}

export interface ProjectTopicKeyInput {
  key: string;
  label?: string;
  kind?: ProjectTopicKeyKind;
  match_type?: ProjectTopicKeyMatchType;
  enabled?: boolean;
  merge_trigger?: boolean;
  merge_target_key?: string;
  push_route_key?: string;
  portal_topic_meta?: MergePortalTopicMeta;
}

export type ProjectTopicKeyPatch = Partial<ProjectTopicKeyInput>;

export interface MergePortalReportTemplateBinding {
  source: "topic_template_family" | "legacy_pic_output_only" | "missing_role_template" | "missing_pic_output";
  family_updated_at?: string;
  ai_merge_skill_id?: string;
  pic_output_template_markdown?: string;
  pic_merge_prompt?: string;
  member_role_template_key?: string;
  member_role_template_label?: string;
  member_role_template_markdown?: string;
  warnings: string[];
}

export interface MergePortalTopicMeta {
  route_key: string;
  topic_group_key: string;
  member_key: string;
  contributor_key?: string;
  topic_id?: string;
  topic_name: string;
  level?: "L1" | "L2" | "L3";
  parent_key?: string;
  merge_target_key?: string;
  pic?: string;
  member_name?: string;
  contributor_name?: string;
  member_role?: "PIC" | "Member" | "pic" | "member" | "subtopic";
  contributor_role?: "pic" | "member" | "subtopic";
  member_active?: boolean;
  contributor_active?: boolean;
  member_count?: number;
  contributor_count?: number;
  cadence?: string;
  description?: string;
  report_template_binding?: MergePortalReportTemplateBinding;
  source: "portal_api";
}

export interface MergePortalPairPreviewResult {
  route_key: string;
  topic_meta: MergePortalTopicMeta;
  existing_project?: Project;
  existing_topic_key?: ProjectTopicKey;
  local_topic_action: "create_topic" | "reuse_topic";
  local_route_action: "create_route_key" | "update_route_key" | "reuse_route_key";
}

export interface MergePortalPairAcceptResult {
  route_key: string;
  topic_meta: MergePortalTopicMeta;
  project: Project;
  topic_key: ProjectTopicKey;
  created_project: boolean;
  created_topic_key: boolean;
}

export interface KnowledgeTag {
  name: string;
  created_at: string;
  updated_at: string;
  description: string;
  source: "configured" | "free";
}

export interface LeadInput {
  content: string;
  source?: string;
  summary?: string;
  status?: LeadStatus;
  knowledge_tags?: string[];
  classification_tags?: string[];
  project?: string | null;
  topics?: string[];
  meta?: Record<string, unknown>;
}

export interface ImageLeadInput {
  image_url?: string;
  file_path?: string;
  content_base64?: string;
  filename?: string;
  caption?: string;
  summary?: string;
  source?: string;
  project?: string | null;
  topics?: string[];
  knowledge_tags?: string[];
  classification_tags?: string[];
  meta?: Record<string, unknown>;
}

export interface LeadImageAsset {
  kind: "image";
  stored_filename: string;
  relative_path: string;
  path: string;
  mime_type: string;
  byte_size: number;
  sha256: string;
  original_url?: string;
  original_filename?: string;
  captured_at: string;
}

export interface Lead {
  id: string;
  created_at: string;
  updated_at: string;
  source: string;
  raw_content: string;
  summary: string;
  status: LeadStatus;
  meta: Record<string, unknown>;
  knowledge_tags: string[];
  classification_tags: string[];
}

export const documentImportSourceTypes = ["docx", "pdf", "markdown", "html", "google_doc_export"] as const;
export const documentImportParseStatuses = ["pending", "parsed", "failed"] as const;
export const documentImportSplitStatuses = ["not_started", "ready", "failed"] as const;
export const documentSplitProposalStates = ["proposed", "confirmed_lead", "materialized_artifact", "ignored", "superseded"] as const;

export type DocumentImportSourceType = (typeof documentImportSourceTypes)[number];
export type DocumentImportParseStatus = (typeof documentImportParseStatuses)[number];
export type DocumentImportSplitStatus = (typeof documentImportSplitStatuses)[number];
export type DocumentSplitProposalState = (typeof documentSplitProposalStates)[number];

export interface DocumentImportMetadata {
  source_type: DocumentImportSourceType;
  filename: string;
  imported_at: string;
  parse_skill_id: BrainSkillManifestId;
  split_skill_id?: BrainSkillManifestId;
  parse_status: DocumentImportParseStatus;
  split_status: DocumentImportSplitStatus;
  parser_adapter: string;
  warnings: string[];
}

export interface DocumentTextBlock {
  block_id: string;
  kind: "heading" | "paragraph" | "table" | "list" | "unknown";
  text: string;
  heading_level?: number;
  source_position?: string;
}

export interface DocumentTextPacket {
  document_id: string;
  title: string;
  source_type: DocumentImportSourceType;
  blocks: DocumentTextBlock[];
  warnings: string[];
}

export interface DocumentSplitProposal {
  id: string;
  parent_lead_id: string;
  title: string;
  summary: string;
  suggested_target_type: LeadCompileTargetType | "report_source_only";
  suggested_topic_id?: string;
  confidence: number;
  reason: string;
  source_block_ids: string[];
  user_edited: boolean;
  state: DocumentSplitProposalState;
  created_object_ref?: { type: "lead" | "artifact"; id: string };
}

export interface DocumentImportLeadMeta {
  document_import: DocumentImportMetadata;
  document_text_packet?: DocumentTextPacket;
  split_proposals?: DocumentSplitProposal[];
}

export interface LeadFilters {
  status?: LeadStatus;
  source?: string;
  project?: string;
  q?: string;
  limit?: number;
}

export interface InboundAttachment {
  kind?: string;
  filename?: string;
  mime_type?: string;
  url?: string;
  local_path?: string;
  meta?: Record<string, unknown>;
}

export interface InboundMessage {
  id: string;
  created_at: string;
  updated_at: string;
  received_at: string;
  source_type: string;
  source_id?: string;
  sender?: string;
  route_mode: InboundRouteMode;
  body: string;
  attachments: InboundAttachment[];
  raw_payload: Record<string, unknown>;
  dedupe_key?: string;
  status: InboundMessageStatus;
  route_outcome?: InboundRouteOutcome;
  result_kind?: string;
  result_id?: string;
  error?: string;
}

export interface InboundMessageInput {
  received_at?: string;
  source_type: string;
  source_id?: string;
  sender?: string;
  route_mode?: InboundRouteMode;
  body?: string;
  attachments?: InboundAttachment[];
  raw_payload?: Record<string, unknown>;
  dedupe_key?: string;
  status?: InboundMessageStatus;
}

export interface InboundMessageFilters {
  source_type?: string;
  status?: InboundMessageStatus;
  route_mode?: InboundRouteMode;
  q?: string;
  limit?: number;
}

export interface InboundRouteInput {
  route_mode?: InboundRouteMode;
  project?: string | null;
  topics?: string[];
}

export interface InboundRouteResult {
  inbound: InboundMessage;
  lead?: Lead;
}

export interface CaptureSourceRef {
  provider: string;
  workspace_id?: string;
  conversation_id?: string;
  conversation_name?: string;
  sender_id?: string;
  sender_name?: string;
  message_id?: string;
  timestamp?: string;
  url?: string;
  local_path?: string;
  raw_ids?: Record<string, string>;
}

export interface CaptureRouteRequest extends InboundRouteInput {
  requested_target_type?: LeadCompileTargetType;
  auto_compile?: boolean;
  review_policy?: "inbox_first" | "auto_route" | "digest_review";
}

export interface CaptureEventInput {
  source_type: string;
  source_id?: string;
  input_mode?: CaptureInputMode;
  source_ref?: CaptureSourceRef;
  received_at?: string;
  sender?: string;
  body?: string;
  attachments?: InboundAttachment[];
  raw_payload?: Record<string, unknown>;
  dedupe_key?: string;
  route?: CaptureRouteRequest;
}

export interface CaptureEventResult {
  inbound: InboundMessage;
  lead?: Lead;
  created: boolean;
  routed: boolean;
}

export type CaptureSourceId = "agent" | "seatalk" | "clipboard" | "merge_portal" | "telegram";
export type CaptureSourceInputMode = "push_first" | "pull_scan" | "mixed";
export type CaptureSourceStatus = "ready" | "setup" | "disabled" | "warning" | "error";

export interface CaptureSourceSummary {
  id: CaptureSourceId;
  name: string;
  roadmap_order: number;
  input_mode: CaptureSourceInputMode;
  default_route: "inbox_first" | "digest_first" | "attach_back";
  auto_compile: boolean;
  status: CaptureSourceStatus;
  enabled: boolean;
  configured: boolean;
  last_run_at?: string;
  last_success_at?: string;
  last_error?: string;
  last_warning?: string;
  recent_created_count?: number;
}

export interface CaptureCenterSummary {
  sources: CaptureSourceSummary[];
  recent_runs: TaskJob[];
}

export interface TaskJob {
  id: string;
  created_at: string;
  updated_at: string;
  type: string;
  status: TaskJobStatus;
  priority: number;
  trigger_source: TaskTriggerSource;
  payload: Record<string, unknown>;
  progress: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: string;
  run_after?: string;
  started_at?: string;
  completed_at?: string;
  attempts: number;
  max_attempts: number;
}

export interface TaskJobInput {
  type: string;
  trigger_source?: TaskTriggerSource;
  payload?: Record<string, unknown>;
  priority?: number;
  run_after?: string;
  max_attempts?: number;
}

export interface TaskJobPatch {
  status?: TaskJobStatus;
  progress?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: string;
  run_after?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  attempts?: number;
}

export interface TaskJobFilters {
  type?: string;
  status?: TaskJobStatus;
  limit?: number;
}

export interface ThreadInput {
  lead_id?: string;
  type: ThreadType;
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

export interface Thread {
  id: string;
  created_at: string;
  updated_at: string;
  lead_id?: string;
  type: ThreadType;
  title: string;
  description: string;
  problem: string;
  question: string;
  answer: string;
  status: ThreadStatus;
  meta: Record<string, unknown>;
  knowledge_tags: string[];
  classification_tags: string[];
}

export interface CompileFeedbackEvent {
  id: string;
  created_at: string;
  object_type: "lead" | "thread";
  object_id: string;
  event_type: CompileFeedbackEventType;
  from_type?: ThreadType;
  to_type?: ThreadType;
  instruction?: string;
  field_key?: string;
  before?: string;
  after?: string;
  source: "user";
}

export interface ThreadFilters {
  type?: ThreadType;
  status?: ThreadStatus;
  lead_id?: string;
  project?: string;
  q?: string;
  limit?: number;
}

export interface EntryFilters {
  project?: string | null;
  topic?: string;
  type?: EntryType;
  status?: EntryStatus;
  q?: string;
  from?: string;
  to?: string;
  occurred_from?: string;
  occurred_to?: string;
  limit?: number;
}

export interface TopicReportComposerTrace {
  selected_signal_ids?: string[];
  focus_notes_push_signal?: boolean;
  ai_highlight_run_id?: string;
  ai_highlight_source?: "llm" | "fallback";
  submit_checks?: Array<{ code: string; level: "warning" | "blocking"; message: string }>;
}

export interface PortalMemberReportTemplateInput {
  role_key: string;
  label: string;
  markdown: string;
  source: "topic_template_family" | "legacy_pic_output_only";
}

export interface WeeklyDraftInput {
  weekStart?: string;
  knowledgeFrom?: string;
  knowledgeTo?: string;
  projects?: string[];
  topics?: string[];
  template_id?: string;
  source_thread_ids?: string[];
  focus_notes?: string;
  focus_notes_push_signal?: boolean;
  composer_trace?: TopicReportComposerTrace;
  portalMemberTemplate?: PortalMemberReportTemplateInput;
}

export interface WeeklyDraft {
  id?: string;
  week_start: string;
  week_end: string;
  title: string;
  draft_markdown: string;
  status: WeeklyReportStatus;
  source_entry_ids: string[];
  source_thread_ids: string[];
  focus_notes: string;
  focus_notes_push_signal: boolean;
  composer_trace: TopicReportComposerTrace;
}

export interface WeeklyTemplateSection {
  id: string;
  title: string;
  kind: string;
  prompt: string;
  required: boolean;
  entry_types?: EntryType[];
}

export interface WeeklyTemplateSpaFormat {
  format_version: 1;
  title: string;
  sections: WeeklyTemplateSection[];
}

export interface WeeklyTemplate {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  description: string;
  source_type: WeeklyTemplateSourceType;
  source_filename?: string;
  raw_content: string;
  spa_format: WeeklyTemplateSpaFormat;
  parse_status: WeeklyTemplateParseStatus;
  parse_notes: string;
  status: WeeklyTemplateStatus;
}

export interface WeeklyTemplateInput {
  name: string;
  description?: string;
  source_type?: WeeklyTemplateSourceType;
  source_filename?: string;
  raw_content?: string;
  spa_format?: WeeklyTemplateSpaFormat;
  parse_status?: WeeklyTemplateParseStatus;
  parse_notes?: string;
  status?: WeeklyTemplateStatus;
}

export interface WeeklyTemplateImportInput {
  name?: string;
  description?: string;
  source_type: Exclude<WeeklyTemplateSourceType, "manual">;
  filename?: string;
  content?: string;
  extracted_text?: string;
  ai_parsed_format?: WeeklyTemplateSpaFormat;
}

export interface WeeklyReport extends WeeklyDraft {
  id: string;
  created_at: string;
  updated_at: string;
  template_id?: string;
  project_names: string[];
  topic_names: string[];
  knowledge_from: string;
  knowledge_to: string;
  content_markdown: string;
  ai_review_markdown: string;
  human_notes: string;
}

export interface WeeklyReportFilters {
  weekStart?: string;
  status?: WeeklyReportStatus;
  project?: string;
  template_id?: string;
  knowledgeFrom?: string;
  knowledgeTo?: string;
  limit?: number;
}

export interface WeeklyReportPatch {
  title?: string;
  status?: WeeklyReportStatus;
  draft_markdown?: string;
  content_markdown?: string;
  ai_review_markdown?: string;
  human_notes?: string;
}

export interface WeeklyReportImportInput {
  format: WeeklyImportFormat;
  filename?: string;
  content?: string;
  extracted_text?: string;
  weekStart?: string;
  projects?: string[];
  topics?: string[];
  template_id?: string;
  status?: WeeklyReportStatus;
}

export interface WeeklyReportExport {
  filename: string;
  mime_type: string;
  content: string;
  encoding?: "utf8" | "base64";
  report_count?: number;
}

export interface ProjectAccessToken {
  id: string;
  created_at: string;
  updated_at: string;
  project_id: string;
  project_name: string;
  name: string;
  token_prefix: string;
  scopes: ProjectAccessTokenScope[];
  expires_at?: string;
  last_used_at?: string;
  revoked_at?: string;
}

export interface ProjectAccessTokenInput {
  name?: string;
  scopes?: ProjectAccessTokenScope[];
  expires_at?: string;
}

export interface ProjectAccessTokenCreated {
  access_token: ProjectAccessToken;
  token: string;
}

export interface ProjectAccessGrant {
  project_id: string;
  project_name: string;
  scopes: ProjectAccessTokenScope[];
}

export interface WhiteboardSourceRef {
  kind: string;
  id: string;
  title: string;
  excerpt: string;
  project?: string;
  module?: string;
  ref_type?: string;
}

export interface WhiteboardCard {
  id: string;
  type: WhiteboardCardType;
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  content: string;
  color?: string;
  source?: WhiteboardSourceRef;
  generated?: boolean;
  reviewed?: boolean;
  meta?: Record<string, unknown>;
}

export interface WhiteboardConnection {
  id: string;
  from_card_id: string;
  to_card_id: string;
  label: string;
  color?: string;
  directed: boolean;
}

export interface WhiteboardGroup {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
}

export interface WhiteboardViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface WhiteboardCanvas {
  cards: WhiteboardCard[];
  connections: WhiteboardConnection[];
  groups: WhiteboardGroup[];
  viewport: WhiteboardViewport;
}

export interface Whiteboard {
  id: string;
  created_at: string;
  updated_at: string;
  title: string;
  description: string;
  folder_path: string;
  project: string;
  status: WhiteboardStatus;
  canvas: WhiteboardCanvas;
}

export interface WhiteboardInput {
  title?: string;
  description?: string;
  folder_path?: string;
  project?: string | null;
  status?: WhiteboardStatus;
  canvas?: WhiteboardCanvas;
}

export interface WhiteboardPatch {
  title?: string;
  description?: string;
  folder_path?: string;
  project?: string | null;
  status?: WhiteboardStatus;
  canvas?: WhiteboardCanvas;
}

export interface WhiteboardFilters {
  folder_path?: string;
  project?: string;
  status?: WhiteboardStatus;
  q?: string;
  limit?: number;
}

export interface WhiteboardExport {
  filename: string;
  mime_type: string;
  content: string;
  encoding?: "utf8";
}

export interface TelegramPairedChat {
  chat_id: string;
  chat_type: string;
  user_id?: string;
  username?: string;
  display_name?: string;
  paired_at: string;
  last_seen_at?: string;
  enabled: boolean;
}

export interface TelegramIntegrationConfig {
  enabled: boolean;
  bot_token: string;
  bot_id?: number;
  bot_username?: string;
  bot_first_name?: string;
  poll_interval_ms: number;
  long_poll_timeout_sec: number;
  auto_ack: boolean;
  last_update_id?: number;
  last_sync_at?: string;
  last_received_at?: string;
  last_error?: string;
  webhook_url?: string;
  paired_chats: TelegramPairedChat[];
}

export interface TelegramIntegrationPublicConfig extends Omit<TelegramIntegrationConfig, "bot_token"> {
  bot_token: string;
  configured: boolean;
}

export interface TelegramIntegrationPatch {
  enabled?: boolean;
  bot_token?: string;
  poll_interval_ms?: number;
  long_poll_timeout_sec?: number;
  auto_ack?: boolean;
}

export interface TelegramIntegrationStatus {
  enabled: boolean;
  configured: boolean;
  running: boolean;
  polling: boolean;
  bot_username?: string;
  paired_chat_count: number;
  last_update_id?: number;
  last_sync_at?: string;
  last_received_at?: string;
  last_error?: string;
  webhook_url?: string;
}

export interface TelegramBotIdentity {
  id: number;
  username?: string;
  first_name?: string;
}

export interface TelegramIntegrationTestResult {
  ok: boolean;
  configured: boolean;
  bot?: TelegramBotIdentity;
  webhook_url?: string;
  webhook_conflict?: boolean;
  error?: string;
}

export interface TelegramPairingCode {
  code: string;
  expires_at: string;
}

export interface TelegramSyncResult {
  ok: boolean;
  updates_seen: number;
  leads_created: number;
  paired_chats: number;
  last_update_id?: number;
  webhook_cleared?: boolean;
  skipped?: boolean;
  warning?: string;
  duration_ms?: number;
  error?: string;
}

export interface QQBotPairedConversation {
  conversation_id: string;
  conversation_type: string;
  guild_id?: string;
  channel_id?: string;
  group_id?: string;
  user_id?: string;
  display_name?: string;
  paired_at: string;
  last_seen_at?: string;
  enabled: boolean;
}

export type QQBotIntegrationMode = "team_relay" | "developer_bot";

export interface QQBotIntegrationConfig {
  enabled: boolean;
  mode: QQBotIntegrationMode;
  app_id: string;
  app_secret: string;
  event_secret: string;
  relay_base_url: string;
  relay_route_key: string;
  relay_pull_secret: string;
  relay_poll_interval_ms: number;
  sandbox: boolean;
  auto_ack: boolean;
  require_pairing: boolean;
  last_token_expires_at?: string;
  last_event_at?: string;
  last_relay_sync_at?: string;
  last_relay_error?: string;
  last_error?: string;
  paired_conversations: QQBotPairedConversation[];
}

export interface QQBotIntegrationPublicConfig extends Omit<QQBotIntegrationConfig, "app_secret" | "event_secret" | "relay_pull_secret"> {
  app_secret: string;
  event_secret: string;
  relay_pull_secret: string;
  configured: boolean;
  relay_configured: boolean;
  developer_configured: boolean;
}

export interface QQBotIntegrationPatch {
  enabled?: boolean;
  mode?: QQBotIntegrationMode;
  app_id?: string;
  app_secret?: string;
  event_secret?: string;
  relay_base_url?: string;
  relay_route_key?: string;
  relay_pull_secret?: string;
  relay_poll_interval_ms?: number;
  sandbox?: boolean;
  auto_ack?: boolean;
  require_pairing?: boolean;
}

export interface QQBotIntegrationStatus {
  enabled: boolean;
  configured: boolean;
  running: boolean;
  mode: QQBotIntegrationMode;
  sandbox: boolean;
  app_id?: string;
  relay_base_url?: string;
  relay_route_key?: string;
  paired_conversation_count: number;
  last_token_expires_at?: string;
  last_event_at?: string;
  last_relay_sync_at?: string;
  last_relay_error?: string;
  last_error?: string;
}

export interface QQBotIntegrationTestResult {
  ok: boolean;
  configured: boolean;
  expires_in?: number;
  token_expires_at?: string;
  error?: string;
}

export interface QQBotPairingCode {
  code: string;
  expires_at: string;
}

export interface QQBotEventIntakeResult {
  ok: boolean;
  event_type?: string;
  message_id?: string;
  conversation_id?: string;
  route_outcome?: InboundRouteOutcome;
  lead?: Lead;
  paired?: boolean;
  error?: string;
}

export interface QQBotRelaySyncResult {
  ok: boolean;
  events_seen: number;
  leads_created: number;
  acked: number;
  duration_ms?: number;
  skipped?: boolean;
  warning?: string;
  error?: string;
}

export interface SeaTalkLaterIntegrationConfig {
  enabled: boolean;
  seatalk_dir: string;
  seatalk_app: string;
  chrome_path: string;
  sqlite_helper_path: string;
  poll_interval_ms: number;
  import_existing: boolean;
  allow_ref_only_leads: boolean;
  self_chat_enabled: boolean;
  self_chat_conversation_id?: string;
  self_chat_conversation_name?: string;
  self_chat_user_id?: string;
  self_chat_user_email?: string;
  self_chat_last_event_at?: string;
  self_chat_last_error?: string;
  initialized_at?: string;
  last_sync_at?: string;
  last_success_at?: string;
  last_error?: string;
  last_warning?: string;
  last_duration_ms?: number;
  last_refs_count?: number;
  last_created_count?: number;
  consecutive_failures: number;
  last_source_fingerprint?: string;
}

export interface SeaTalkLaterIntegrationPublicConfig extends SeaTalkLaterIntegrationConfig {
  configured: boolean;
}

export interface SeaTalkLaterIntegrationPatch {
  enabled?: boolean;
  seatalk_dir?: string;
  seatalk_app?: string;
  chrome_path?: string;
  sqlite_helper_path?: string;
  poll_interval_ms?: number;
  import_existing?: boolean;
  allow_ref_only_leads?: boolean;
  self_chat_enabled?: boolean;
  self_chat_conversation_id?: string;
  self_chat_conversation_name?: string;
  self_chat_user_id?: string;
  self_chat_user_email?: string;
}

export interface SeaTalkLaterIntegrationStatus {
  enabled: boolean;
  configured: boolean;
  running: boolean;
  polling: boolean;
  detected: boolean;
  self_chat_enabled: boolean;
  self_chat_configured: boolean;
  self_chat_conversation_id?: string;
  self_chat_conversation_name?: string;
  self_chat_user_id?: string;
  self_chat_user_email?: string;
  self_chat_last_event_at?: string;
  self_chat_last_error?: string;
  source_path?: string;
  helper_detected: boolean;
  seatalk_app_detected: boolean;
  chrome_detected: boolean;
  poll_interval_ms: number;
  initialized_at?: string;
  last_sync_at?: string;
  last_success_at?: string;
  last_error?: string;
  last_warning?: string;
  last_duration_ms?: number;
  last_refs_count?: number;
  last_created_count?: number;
  consecutive_failures: number;
  stale: boolean;
}

export interface SeaTalkLaterSyncResult {
  ok: boolean;
  refs_seen: number;
  leads_created: number;
  leads_updated?: number;
  skipped: number;
  duration_ms: number;
  seeded?: boolean;
  warning?: string;
  error?: string;
}

export interface SeaTalkGroupReadPlan {
  kind: "group_delta";
  subscription_id: string;
  group_id: string;
  group_name?: string;
  workspace_id?: string;
  since?: string;
  limit: number;
  columns: string[];
  trigger_source: TaskTriggerSource;
}

export interface SeaTalkGroupSyncResult {
  ok: boolean;
  read_plan: SeaTalkGroupReadPlan;
  digest_run_id?: string;
  messages_seen: number;
  digest_items_created: number;
  leads_created: number;
  skipped?: boolean;
  warning?: string;
  error?: string;
}

export interface SeaTalkSubscription {
  id: string;
  created_at: string;
  updated_at: string;
  kind: SeaTalkSubscriptionKind;
  enabled: boolean;
  name: string;
  workspace_id?: string;
  conversation_id?: string;
  conversation_name?: string;
  bot_id?: string;
  bot_name?: string;
  secret?: string;
  route_mode: InboundRouteMode;
  capture_mode: SeaTalkSubscriptionCaptureMode;
  keywords: string[];
  project?: string;
  topics: string[];
  last_event_at?: string;
  last_error?: string;
}

export interface SeaTalkSubscriptionInput {
  kind: SeaTalkSubscriptionKind;
  enabled?: boolean;
  name?: string;
  workspace_id?: string;
  conversation_id?: string;
  conversation_name?: string;
  bot_id?: string;
  bot_name?: string;
  secret?: string;
  route_mode?: InboundRouteMode;
  capture_mode?: SeaTalkSubscriptionCaptureMode;
  keywords?: string[];
  project?: string;
  topics?: string[];
}

export type SeaTalkSubscriptionPatch = Partial<Omit<SeaTalkSubscriptionInput, "kind">>;

export interface SeaTalkMessageIntakeResult {
  ok: boolean;
  subscription?: SeaTalkSubscription;
  inbound?: InboundMessage;
  lead?: Lead;
  created?: boolean;
  routed?: boolean;
  skipped?: boolean;
  route_outcome?: InboundRouteOutcome;
  error?: string;
}

export interface ObsidianIntegrationConfig {
  enabled: boolean;
  vault_path: string;
  poll_interval_ms: number;
  import_existing: boolean;
  initialized_at?: string;
  last_sync_at?: string;
  last_success_at?: string;
  last_error?: string;
  last_warning?: string;
  last_duration_ms?: number;
  last_files_seen?: number;
  last_created_count?: number;
  last_skipped_count?: number;
  consecutive_failures: number;
  last_scan_cursor?: string;
}

export interface ObsidianIntegrationPublicConfig extends ObsidianIntegrationConfig {
  configured: boolean;
}

export interface ObsidianIntegrationPatch {
  enabled?: boolean;
  vault_path?: string;
  poll_interval_ms?: number;
  import_existing?: boolean;
}

export interface ObsidianIntegrationStatus {
  enabled: boolean;
  configured: boolean;
  running: boolean;
  polling: boolean;
  detected: boolean;
  vault_path?: string;
  poll_interval_ms: number;
  initialized_at?: string;
  last_sync_at?: string;
  last_success_at?: string;
  last_error?: string;
  last_warning?: string;
  last_duration_ms?: number;
  last_files_seen?: number;
  last_created_count?: number;
  last_skipped_count?: number;
  consecutive_failures: number;
  stale: boolean;
}

export interface ObsidianSyncResult {
  ok: boolean;
  files_seen: number;
  leads_created: number;
  skipped: number;
  duration_ms: number;
  seeded?: boolean;
  warning?: string;
  error?: string;
}

export const brainProviderTypes = ["openai", "deepseek", "glm", "custom"] as const;
export const brainVisionProviderTypes = ["siliconflow", "custom"] as const;

export const brainPromptKeys = [
  "chat_assistant",
  "lead_triage",
  "clipboard_judge",
  "lead_distribution_compile",
  "vision_understanding",
  "thread_proposal",
  "gap_question",
  "follow_up_compile",
  "badcase_compile",
  "goodcase_compile",
  "idea_compile",
  "verification_compile",
  "weekly_draft",
  "merge_knowledge",
  "suggestion_scan"
] as const;

export const brainRuntimeKinds = ["local_agent", "model_api"] as const;

export const brainRuntimeStatuses = ["ready", "detected", "not_detected", "needs_setup", "error"] as const;

export const brainRuntimeCapabilities = [
  "chat",
  "structured_output",
  "vision",
  "filesystem",
  "coding",
  "browser",
  "mcp",
  "long_context",
  "local_only"
] as const;

export const brainAgentProfileIds = ["spa-default-agent", "inbox-compile-agent", "topic-report-editor-agent"] as const;

export const brainSkillManifestIds = [
  "source-normalize",
  "modality-understand",
  "route-transform",
  "materialize-trace",
  "document-parse",
  "document-split",
  "topic-report-draft",
  "topic-ai-highlight",
  "skill-test"
] as const;

export const actionRunStatuses = ["idle", "starting", "running", "succeeded", "failed", "cancelled", "stale"] as const;

export const actionRunExecutionModes = ["inline", "task"] as const;

export type BrainProvider = (typeof brainProviderTypes)[number];
export type BrainVisionProvider = (typeof brainVisionProviderTypes)[number];
export type BrainPromptKey = (typeof brainPromptKeys)[number];
export type BrainRuntimeKind = (typeof brainRuntimeKinds)[number];
export type BrainRuntimeStatus = (typeof brainRuntimeStatuses)[number];
export type BrainRuntimeCapability = (typeof brainRuntimeCapabilities)[number];
export type BrainAgentProfileId = (typeof brainAgentProfileIds)[number];
export type BrainSkillManifestId = (typeof brainSkillManifestIds)[number];
export type ActionRunStatus = (typeof actionRunStatuses)[number];
export type ActionRunExecutionMode = (typeof actionRunExecutionModes)[number];

export interface BrainLlmProviderConfig {
  provider: BrainProvider;
  base_url: string;
  api_key: string;
  model: string;
  temperature: number;
  max_tokens: number;
  enabled: boolean;
}

export interface BrainLlmProviderPublicConfig extends Omit<BrainLlmProviderConfig, "api_key"> {
  api_key: string;
  configured: boolean;
}

export type BrainLlmProviderPatch = Partial<Omit<BrainLlmProviderConfig, "provider">>;

export interface BrainConfigResponse {
  providers: Record<BrainProvider, BrainLlmProviderPublicConfig>;
  vision_providers: Record<BrainVisionProvider, BrainVisionProviderPublicConfig>;
}

export interface BrainVisionProviderConfig {
  provider: BrainVisionProvider;
  base_url: string;
  api_key: string;
  model: string;
  temperature: number;
  max_tokens: number;
  enabled: boolean;
}

export interface BrainVisionProviderPublicConfig extends Omit<BrainVisionProviderConfig, "api_key"> {
  api_key: string;
  configured: boolean;
}

export type BrainVisionProviderPatch = Partial<Omit<BrainVisionProviderConfig, "provider">>;

export interface BrainPromptConfig {
  key: BrainPromptKey;
  label: string;
  prompt: string;
  default_prompt: string;
  updated_at: string;
}

export type BrainPromptPatch = Partial<Record<BrainPromptKey, string>>;

export interface BrainPromptsResponse {
  prompts: Record<BrainPromptKey, BrainPromptConfig>;
}

export interface BrainTestInput {
  provider?: BrainProvider;
  prompt_key?: BrainPromptKey;
  message?: string;
  dry_run?: boolean;
}

export interface BrainTestResult {
  provider: BrainProvider;
  configured: boolean;
  ok: boolean;
  model: string;
  base_url: string;
  prompt_key?: BrainPromptKey;
  dry_run: boolean;
  reason?: string;
  response_text?: string;
  error?: string;
}

export interface BrainVisionTestInput {
  provider?: BrainVisionProvider;
  dry_run?: boolean;
}

export interface BrainVisionTestResult {
  provider: BrainVisionProvider;
  configured: boolean;
  ok: boolean;
  model: string;
  base_url: string;
  dry_run: boolean;
  reason?: string;
  response_text?: string;
  error?: string;
}

export interface BrainRuntime {
  id: "codex-cli" | "claude-code-cli" | "model-api-provider" | string;
  name: string;
  kind: BrainRuntimeKind;
  status: BrainRuntimeStatus;
  recommended: boolean;
  source: "safe_cli_detection" | "provider_config" | "manual";
  model?: string;
  provider?: BrainProvider | BrainVisionProvider;
  capabilities: BrainRuntimeCapability[];
  assigned_agent_ids: BrainAgentProfileId[];
  detail: string;
  last_checked_at?: string;
  warning?: string;
}

export interface BrainAgentProfile {
  id: BrainAgentProfileId;
  name: string;
  summary: string;
  default_runtime_id: BrainRuntime["id"];
  fallback_runtime_id?: BrainRuntime["id"];
  trigger_summary: string;
  output_summary: string;
  skill_ids: BrainSkillManifestId[];
  advanced_entrypoints: Array<"view_prompt" | "open_with" | "reveal_folder">;
}

export interface BrainSkillManifest {
  id: BrainSkillManifestId;
  name: string;
  summary: string;
  source: "factory" | "cloud" | "local";
  version: string;
  required_capabilities: BrainRuntimeCapability[];
  used_by_agent_ids: BrainAgentProfileId[];
  local_path?: string;
  common_failure?: string;
}

export interface ActionRun {
  id: string;
  created_at: string;
  updated_at: string;
  action_key: string;
  target_ref: string;
  agent_id: BrainAgentProfileId;
  runtime_id: BrainRuntime["id"];
  skill_ids: BrainSkillManifestId[];
  status: ActionRunStatus;
  execution_mode: ActionRunExecutionMode;
  trigger_source: "manual" | "schedule" | "connector_event" | "retry" | "system";
  task_job_id?: string;
  started_at?: string;
  completed_at?: string;
  result_ref?: string;
  input_summary?: string;
  compact_trace: string[];
  advanced_diagnostics: Record<string, unknown>;
  error?: string;
}

export interface ActionRunInput {
  action_key: string;
  target_ref: string;
  agent_id: BrainAgentProfileId;
  runtime_id: BrainRuntime["id"];
  skill_ids?: BrainSkillManifestId[];
  execution_mode?: ActionRunExecutionMode;
  trigger_source?: ActionRun["trigger_source"];
  task_job_id?: string;
  input_summary?: string;
  compact_trace?: string[];
  advanced_diagnostics?: Record<string, unknown>;
}

export interface ActionRunPatch {
  status?: ActionRunStatus;
  runtime_id?: BrainRuntime["id"];
  task_job_id?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  result_ref?: string | null;
  compact_trace?: string[];
  advanced_diagnostics?: Record<string, unknown>;
  error?: string | null;
}

export interface ActionRunFilters {
  action_key?: string;
  target_ref?: string;
  agent_id?: BrainAgentProfileId;
  runtime_id?: BrainRuntime["id"];
  status?: ActionRunStatus;
  limit?: number;
}

export interface BrainRuntimeCatalogResponse {
  runtimes: BrainRuntime[];
}

export interface BrainAgentProfilesResponse {
  agents: BrainAgentProfile[];
}

export interface BrainSkillsResponse {
  skills: BrainSkillManifest[];
}

export interface BrainRunsResponse {
  runs: ActionRun[];
}

export type ClipboardJudgeKind = "text" | "link" | "image" | "document";

export interface ClipboardJudgeInput {
  kind: ClipboardJudgeKind;
  text?: string;
  preview?: string;
  data_url?: string;
  mime_type?: string;
  filename?: string;
  path?: string;
  requested_target_type?: LeadCompileTargetType;
}

export interface ClipboardJudgeResponse {
  title: string;
  summary: string;
  knowledge_tags: string[];
  classification_tags: string[];
  confidence: "high" | "medium" | "low";
  source: "llm" | "fallback";
  requested_target_type?: LeadCompileTargetType;
  provider?: BrainProvider;
  model?: string;
  reason?: string;
  raw_response?: string;
}

export const chatModes = ["ask", "search", "summarize", "discover"] as const;

export type ChatMode = (typeof chatModes)[number];
export type ChatMessageRole = "user" | "assistant";

export interface ChatMessageInput {
  role: ChatMessageRole;
  content: string;
}

export interface ChatRequest {
  message: string;
  mode?: ChatMode;
  messages?: ChatMessageInput[];
}

export interface ChatKnowledgeSource {
  id: string;
  kind: "lead" | "thread" | "memory" | "weekly_report";
  title: string;
  excerpt: string;
  created_at: string;
  updated_at: string;
  type?: string;
  status?: string;
  project?: string;
  source?: string;
  tags: string[];
}

export interface ChatResponse {
  reply: string;
  provider: BrainProvider;
  model: string;
  mode: ChatMode;
  context: {
    from: string;
    to: string;
    source_count: number;
    sources: ChatKnowledgeSource[];
  };
}

// ─── MergeProposal ────────────────────────────────────────────────────────────
// Bridge object between local SPA and the Merge Portal group layer.
// Created locally after human review; pushed to portal only after explicit approval.

export const mergeProposalStatuses = [
  "draft",
  "pending_approval",
  "approved",
  "rejected",
  "pushed",
  "awaiting_feedback"
] as const;

export const mergeProposalRedactionStates = [
  "unreviewed",
  "clean",
  "has_private_fields"
] as const;

export const mergeProposalSourceKinds = [
  "lead",
  "thread",
  "memory",
  "weekly_report"
] as const;

export type MergeProposalStatus = (typeof mergeProposalStatuses)[number];
export type MergeProposalRedactionState = (typeof mergeProposalRedactionStates)[number];
export type MergeProposalSourceKind = (typeof mergeProposalSourceKinds)[number];

export interface MergeProposal {
  id: string;
  created_at: string;
  updated_at: string;
  // Source artifact
  source_kind: MergeProposalSourceKind;
  source_id: string;
  source_title: string;
  source_excerpt: string;
  // Project / topic routing
  project_id?: string;
  project_name?: string;
  // topic_key matches a ProjectTopicKey.key; push_route_key is the portal-side destination
  topic_key?: string;
  push_route_key?: string;
  // Sharable content
  title: string;
  summary: string;
  evidence: string[];
  // Redaction
  redaction_state: MergeProposalRedactionState;
  hidden_fields: string[];
  visible_preview: string;
  // Lifecycle
  status: MergeProposalStatus;
  approved_at?: string;
  rejected_at?: string;
  rejection_reason?: string;
  // Portal sync
  portal_merge_request_id?: string;
  pushed_at?: string;
  // Feedback pull cursor — enables incremental feedback sync from portal
  feedback_cursor?: string;
  last_feedback_at?: string;
}

export interface MergeProposalInput {
  source_kind: MergeProposalSourceKind;
  source_id: string;
  title?: string;
  summary?: string;
  evidence?: string[];
  project_id?: string;
  project_name?: string;
  topic_key?: string;
  push_route_key?: string;
  status?: MergeProposalStatus;
}

export type MergeProposalPatch = Partial<
  Pick<
    MergeProposal,
    | "title"
    | "summary"
    | "evidence"
    | "status"
    | "redaction_state"
    | "hidden_fields"
    | "visible_preview"
    | "topic_key"
    | "push_route_key"
    | "portal_merge_request_id"
    | "pushed_at"
    | "feedback_cursor"
    | "last_feedback_at"
    | "approved_at"
    | "rejected_at"
    | "rejection_reason"
  >
>;

export interface MergeProposalFilters {
  source_kind?: MergeProposalSourceKind;
  source_id?: string;
  project_id?: string;
  topic_key?: string;
  push_route_key?: string;
  status?: MergeProposalStatus;
  limit?: number;
}

// ─── ProvenanceLink ───────────────────────────────────────────────────────────
// Generic substrate connecting any two artifacts with a typed relationship.
// Used by reports, suggestions, merge proposals, and future trace panels.

export const provenanceLinkRelations = [
  "created_from",
  "summarized_from",
  "supports",
  "contradicts",
  "selected_for_report",
  "reviewed_by_human",
  "proposed_for_merge",
  "generated_by_pipeline"
] as const;

export const provenanceNodeKinds = [
  "lead",
  "thread",
  "memory",
  "weekly_report",
  "merge_proposal",
  "pipeline_run"
] as const;

export type ProvenanceLinkRelation = (typeof provenanceLinkRelations)[number];
export type ProvenanceNodeKind = (typeof provenanceNodeKinds)[number];

export interface ProvenanceLink {
  id: string;
  created_at: string;
  // Source node
  from_kind: ProvenanceNodeKind;
  from_id: string;
  // Target node
  to_kind: ProvenanceNodeKind;
  to_id: string;
  // Relationship type
  relation: ProvenanceLinkRelation;
  // Optional metadata (e.g. section key for report selections)
  meta?: Record<string, unknown>;
}

export interface ProvenanceLinkInput {
  from_kind: ProvenanceNodeKind;
  from_id: string;
  to_kind: ProvenanceNodeKind;
  to_id: string;
  relation: ProvenanceLinkRelation;
  meta?: Record<string, unknown>;
}

export interface ProvenanceLinkFilters {
  from_kind?: ProvenanceNodeKind;
  from_id?: string;
  to_kind?: ProvenanceNodeKind;
  to_id?: string;
  relation?: ProvenanceLinkRelation;
  limit?: number;
}

export * from "./brain-agent-runtime";
