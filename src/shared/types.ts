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

export const leadStatuses = ["inbox", "triaged", "threaded", "merged", "archived"] as const;

export const threadTypes = ["follow_up", "badcase", "goodcase", "idea", "verification", "gap"] as const;

export const leadCompileTargetTypes = ["lead", "follow_up", "badcase", "goodcase", "idea", "verification"] as const;

export const threadStatuses = ["open", "in_review", "merged", "archived"] as const;

export const weeklyReportStatuses = ["draft", "ready"] as const;

export const weeklyTemplateStatuses = ["active", "archived"] as const;

export const weeklyTemplateSourceTypes = ["manual", "markdown", "docx"] as const;

export const weeklyTemplateParseStatuses = ["parsed", "needs_ai_parse", "failed"] as const;

export const weeklyImportFormats = ["markdown", "docx"] as const;

export const projectAccessTokenScopes = ["knowledge:read", "weekly:read"] as const;

export const whiteboardStatuses = ["active", "archived"] as const;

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
export type WeeklyReportStatus = (typeof weeklyReportStatuses)[number];
export type WeeklyTemplateStatus = (typeof weeklyTemplateStatuses)[number];
export type WeeklyTemplateSourceType = (typeof weeklyTemplateSourceTypes)[number];
export type WeeklyTemplateParseStatus = (typeof weeklyTemplateParseStatuses)[number];
export type WeeklyImportFormat = (typeof weeklyImportFormats)[number];
export type ProjectAccessTokenScope = (typeof projectAccessTokenScopes)[number];
export type WhiteboardStatus = (typeof whiteboardStatuses)[number];
export type WhiteboardCardType = (typeof whiteboardCardTypes)[number];
export type InboundRouteMode = (typeof inboundRouteModes)[number];
export type CaptureInputMode = (typeof captureInputModes)[number];
export type InboundMessageStatus = (typeof inboundMessageStatuses)[number];
export type InboundRouteOutcome = (typeof inboundRouteOutcomes)[number];
export type TaskJobStatus = (typeof taskJobStatuses)[number];
export type TaskTriggerSource = (typeof taskTriggerSources)[number];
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
}

export type ProductSettingsPatch = Partial<ProductSettings>;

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
}

export type ProjectTopicKeyPatch = Partial<ProjectTopicKeyInput>;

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

export interface WeeklyDraftInput {
  weekStart?: string;
  knowledgeFrom?: string;
  knowledgeTo?: string;
  projects?: string[];
  topics?: string[];
  template_id?: string;
}

export interface WeeklyDraft {
  id?: string;
  week_start: string;
  week_end: string;
  title: string;
  draft_markdown: string;
  status: WeeklyReportStatus;
  source_entry_ids: string[];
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
}

export interface SeaTalkLaterIntegrationStatus {
  enabled: boolean;
  configured: boolean;
  running: boolean;
  polling: boolean;
  detected: boolean;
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

export const brainProviderTypes = ["openai", "deepseek", "glm", "custom"] as const;

export const brainPromptKeys = [
  "chat_assistant",
  "lead_triage",
  "clipboard_judge",
  "lead_distribution_compile",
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

export type BrainProvider = (typeof brainProviderTypes)[number];
export type BrainPromptKey = (typeof brainPromptKeys)[number];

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
}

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
