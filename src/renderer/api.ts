import type {
  ActionRun,
  ActionRunFilters,
  BrainAgentProfilesResponse,
  BrainConfigResponse,
  BrainRunsResponse,
  BrainRuntimeCatalogResponse,
  BrainSkillsResponse,
  BrainPromptConfig,
  BrainPromptKey,
  BrainProvider,
  BrainTestResult,
  BrainVisionProvider,
  BrainVisionTestResult,
  ArchiveObjectType,
  ArchiveRecord,
  ArchiveRecordFilters,
  ArchiveRequest,
  ArchiveResult,
  CaptureCenterSummary,
  CaptureEventInput,
  CaptureEventResult,
  ClipboardJudgeInput,
  ClipboardJudgeResponse,
  ChatRequest,
  ChatResponse,
  EntryFilters,
  ImageLeadInput,
  InboundMessage,
  InboundMessageFilters,
  InboundMessageInput,
  InboundRouteInput,
  InboundRouteResult,
  Lead,
  LeadFilters,
  LeadInput,
  MemoryEntry,
  Metric,
  MetricAccessKey,
  MetricAccessKeyFilters,
  MetricAccessKeyInput,
  MetricListResponse,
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
  MetricValueUpdateInput,
  MergePortalPairAcceptResult,
  MergePortalPairPreviewResult,
  ObsidianIntegrationPatch,
  ObsidianIntegrationPublicConfig,
  ObsidianIntegrationStatus,
  ObsidianSyncResult,
  PetNotification,
  Project,
  ProductSettings,
  ProductSettingsPatch,
  ProjectAccessToken,
  ProjectAccessTokenCreated,
  ProjectAccessTokenInput,
  ProjectInput,
  ProjectTopicKey,
  ProjectTopicKeyInput,
  ProjectTopicKeyPatch,
  QQBotIntegrationPatch,
  QQBotIntegrationPublicConfig,
  QQBotIntegrationStatus,
  QQBotIntegrationTestResult,
  QQBotPairingCode,
  QQBotRelaySyncResult,
  SuggestionScanResponse,
  SeaTalkGroupSyncResult,
  SeaTalkLaterIntegrationPatch,
  SeaTalkLaterIntegrationPublicConfig,
  SeaTalkLaterIntegrationStatus,
  SeaTalkLaterSyncResult,
  SeaTalkSubscription,
  SeaTalkSubscriptionInput,
  SeaTalkSubscriptionKind,
  SeaTalkSubscriptionPatch,
  TaskJob,
  TaskJobFilters,
  TaskJobInput,
  TelegramIntegrationPatch,
  TelegramIntegrationPublicConfig,
  TelegramIntegrationStatus,
  TelegramIntegrationTestResult,
  TelegramPairingCode,
  TelegramSyncResult,
  Thread,
  ThreadFilters,
  ThreadInput,
  Whiteboard,
  WhiteboardExport,
  WhiteboardFilters,
  WhiteboardInput,
  WhiteboardPatch,
  TopicSummary,
  WeeklyReport,
  WeeklyReportExport,
  WeeklyReportFilters,
  WeeklyReportPatch,
  WeeklyDraftInput,
  WeeklyTemplate,
  WeeklyTemplateImportInput,
  WeeklyTemplateInput
} from "./types";
import type { TopicReportHighlightInput, TopicReportHighlightResponse } from "../shared/topic-report-composer";

type BrainProviderConfigPatchInput = {
  base_url?: string;
  api_key?: string;
  model?: string;
  temperature?: number;
  max_tokens?: number;
  enabled?: boolean;
};

type BrainVisionProviderConfigPatchInput = {
  base_url?: string;
  api_key?: string;
  model?: string;
  temperature?: number;
  max_tokens?: number;
  enabled?: boolean;
};

let apiBasePromise: Promise<string> | undefined;

export function getApiBase(): Promise<string> {
  if (!apiBasePromise) {
    apiBasePromise = resolveApiBase().catch((error) => {
      apiBasePromise = undefined;
      throw error;
    });
  }
  return apiBasePromise;
}

export async function loadEntries(filters: EntryFilters = {}): Promise<MemoryEntry[]> {
  return apiGet(`/entries${buildQuery({ limit: 250, ...filters })}`);
}

export async function loadLeads(filters: LeadFilters = {}): Promise<Lead[]> {
  return apiGet(`/leads${buildQuery({ limit: 250, ...filters })}`);
}

export async function loadInboundMessages(filters: InboundMessageFilters = {}): Promise<InboundMessage[]> {
  return apiGet(`/inbound/messages${buildQuery({ limit: 50, ...filters })}`);
}

export async function createInboundMessage(input: InboundMessageInput): Promise<InboundMessage> {
  return apiSend("/inbound/messages", "POST", input);
}

export async function routeInboundMessage(id: string, input: InboundRouteInput = {}): Promise<InboundRouteResult> {
  return apiSend(`/inbound/messages/${id}/route`, "POST", input);
}

export async function loadThreads(filters: ThreadFilters | Thread["type"] = {}): Promise<Thread[]> {
  const normalized = typeof filters === "string" ? { type: filters } : filters;
  return apiGet(`/threads${buildQuery({ limit: 250, ...normalized })}`);
}

export async function loadProjects(): Promise<Project[]> {
  return apiGet("/projects");
}

export async function loadMetricOrganization(): Promise<MetricOrganization> {
  return apiGet("/metrics/organization");
}

export async function loadMetrics(filters: MetricFilters = {}, actorEmail?: string): Promise<Metric[]> {
  return apiGet(`/metrics${buildQuery({ limit: 1000, ...filters })}`, metricActorHeaders(actorEmail));
}

export async function createMetric(input: MetricInput, actorEmail?: string): Promise<Metric> {
  return apiSend("/metrics", "POST", input, metricActorHeaders(actorEmail ?? input.actor_email));
}

export async function updateMetric(id: string, patch: MetricPatch, actorEmail?: string): Promise<Metric> {
  return apiSend(`/metrics/${id}`, "PATCH", patch, metricActorHeaders(actorEmail ?? patch.actor_email));
}

export async function deleteMetric(id: string, actorEmail?: string): Promise<Metric> {
  return apiDelete(`/metrics/${id}`, metricActorHeaders(actorEmail));
}

export async function updateMetricValue(id: string, input: MetricValueUpdateInput, actorEmail?: string): Promise<Metric> {
  return apiSend(`/metrics/${id}/value`, "POST", input, metricActorHeaders(actorEmail ?? input.actor_email));
}

export async function loadMetricUpdates(id: string, actorEmail?: string): Promise<MetricUpdate[]> {
  return apiGet(`/metrics/${id}/updates`, metricActorHeaders(actorEmail));
}

export async function loadMetricAuditLog(actorEmail?: string, limit = 200): Promise<MetricUpdate[]> {
  return apiGet(`/metric-audit-log${buildQuery({ limit })}`, metricActorHeaders(actorEmail));
}

export async function loadMetricSets(filters: MetricSetFilters = {}, actorEmail?: string): Promise<MetricSet[]> {
  return apiGet(`/metric-sets${buildQuery({ ...filters })}`, metricActorHeaders(actorEmail));
}

export async function createMetricSet(input: MetricSetInput, actorEmail?: string): Promise<MetricSet> {
  return apiSend("/metric-sets", "POST", input, metricActorHeaders(actorEmail ?? input.actor_email));
}

export async function updateMetricSet(id: string, patch: MetricSetPatch, actorEmail?: string): Promise<MetricSet> {
  return apiSend(`/metric-sets/${id}`, "PATCH", patch, metricActorHeaders(actorEmail ?? patch.actor_email));
}

export async function deleteMetricSet(id: string, actorEmail?: string): Promise<MetricSet> {
  return apiDelete(`/metric-sets/${id}`, metricActorHeaders(actorEmail));
}

export async function loadMetricSetTree(id: string, actorEmail?: string): Promise<MetricSetTree> {
  return apiGet(`/metric-sets/${id}/tree`, metricActorHeaders(actorEmail));
}

export async function saveMetricSetItems(id: string, items: MetricSetItemInput[], actorEmail?: string): Promise<MetricSetTree> {
  return apiSend(`/metric-sets/${id}/items`, "PUT", { items, actor_email: actorEmail }, metricActorHeaders(actorEmail));
}

export async function loadMetricAccessKeys(filters: MetricAccessKeyFilters = {}): Promise<MetricAccessKey[]> {
  return apiGet(`/metric-access-keys${buildQuery({ ...filters })}`);
}

export async function createMetricAccessKey(input: MetricAccessKeyInput): Promise<MetricAccessKey> {
  return apiSend("/metric-access-keys", "POST", input);
}

export async function revokeMetricAccessKey(id: string): Promise<MetricAccessKey> {
  return apiSend(`/metric-access-keys/${id}/revoke`, "POST", {});
}

export async function loadProjectTopicKeys(projectId: string): Promise<ProjectTopicKey[]> {
  return apiGet(`/projects/${projectId}/topic-keys`);
}

export async function createProjectTopicKey(projectId: string, input: ProjectTopicKeyInput): Promise<ProjectTopicKey> {
  return apiSend(`/projects/${projectId}/topic-keys`, "POST", input);
}

export async function updateProjectTopicKey(projectId: string, keyId: string, patch: ProjectTopicKeyPatch): Promise<ProjectTopicKey> {
  return apiSend(`/projects/${projectId}/topic-keys/${keyId}`, "PATCH", patch);
}

export async function deleteProjectTopicKey(projectId: string, keyId: string): Promise<void> {
  const response = await fetch(`${await getApiBase()}/projects/${projectId}/topic-keys/${keyId}`, {
    method: "DELETE"
  });
  if (!response.ok) {
    await readResponse(response);
  }
}

export async function loadWhiteboards(filters: WhiteboardFilters = {}): Promise<Whiteboard[]> {
  return apiGet(`/whiteboards${buildQuery({ limit: 100, ...filters })}`);
}

export async function loadWhiteboard(id: string): Promise<Whiteboard> {
  return apiGet(`/whiteboards/${id}`);
}

export async function createWhiteboard(input: WhiteboardInput = {}): Promise<Whiteboard> {
  return apiSend("/whiteboards", "POST", input);
}

export async function updateWhiteboard(id: string, patch: WhiteboardPatch): Promise<Whiteboard> {
  return apiSend(`/whiteboards/${id}`, "PATCH", patch);
}

export async function deleteWhiteboard(id: string): Promise<void> {
  const response = await fetch(`${await getApiBase()}/whiteboards/${id}`, {
    method: "DELETE"
  });
  if (!response.ok) {
    await readResponse(response);
  }
}

export async function exportWhiteboard(id: string): Promise<WhiteboardExport> {
  return apiGet(`/whiteboards/${id}/export`);
}

export async function loadTopics(): Promise<TopicSummary[]> {
  return apiGet("/topics");
}

export async function loadBrainConfig(): Promise<BrainConfigResponse> {
  return apiGet("/brain/config");
}

export async function loadBrainRuntimes(): Promise<BrainRuntimeCatalogResponse> {
  return apiGet("/brain/runtimes");
}

export async function loadBrainAgents(): Promise<BrainAgentProfilesResponse> {
  return apiGet("/brain/agents");
}

export async function loadBrainSkills(): Promise<BrainSkillsResponse> {
  return apiGet("/brain/skills");
}

export async function loadBrainRuns(filters: ActionRunFilters = {}): Promise<BrainRunsResponse> {
  return apiGet(`/brain/runs${buildQuery({ ...filters })}`);
}

export async function loadBrainRun(id: string): Promise<ActionRun> {
  return apiGet(`/brain/runs/${id}`);
}

export async function loadProductSettings(): Promise<ProductSettings> {
  return apiGet("/settings/product");
}

export async function updateProductSettings(input: ProductSettingsPatch): Promise<ProductSettings> {
  return apiSend("/settings/product", "PATCH", input);
}

export async function loadPetNotifications(input: { after?: string; limit?: number } = {}): Promise<PetNotification[]> {
  return apiGet(`/pet/notifications${buildQuery({ limit: 10, ...input })}`);
}

export async function markPetNotification(id: string, status: "shown" | "dismissed" | "opened"): Promise<PetNotification> {
  return apiSend(`/pet/notifications/${id}`, "PATCH", { status });
}

export async function loadArchiveRecords(filters: ArchiveRecordFilters = {}): Promise<ArchiveRecord[]> {
  return apiGet(`/archive/records${buildQuery({ limit: 100, ...filters })}`);
}

export async function archiveObject(input: ArchiveRequest): Promise<ArchiveResult> {
  return apiSend("/archive", "POST", input);
}

export async function archiveTypedObject(objectType: ArchiveObjectType, objectId: string, input: { reason?: string } = {}): Promise<ArchiveResult> {
  return apiSend(`/${archiveRouteSegment(objectType)}/${objectId}/archive`, "POST", input);
}

export async function updateBrainConfig(
  provider: BrainProvider,
  input: BrainProviderConfigPatchInput
): Promise<BrainConfigResponse> {
  return apiSend("/brain/config", "PATCH", { provider, ...input });
}

export async function updateBrainConfigs(
  providers: Partial<Record<BrainProvider, BrainProviderConfigPatchInput>>
): Promise<BrainConfigResponse> {
  return apiSend("/brain/config", "PATCH", { providers });
}

export async function updateBrainVisionConfig(
  provider: BrainVisionProvider,
  input: BrainVisionProviderConfigPatchInput
): Promise<BrainConfigResponse> {
  return apiSend("/brain/vision-config", "PATCH", { provider, ...input });
}

export async function updateBrainVisionConfigs(
  providers: Partial<Record<BrainVisionProvider, BrainVisionProviderConfigPatchInput>>
): Promise<BrainConfigResponse> {
  return apiSend("/brain/vision-config", "PATCH", { providers });
}

export async function loadBrainPrompts(): Promise<Record<BrainPromptKey, BrainPromptConfig>> {
  const response = await apiGet<{ prompts: Record<BrainPromptKey, BrainPromptConfig> }>("/brain/prompts");
  return response.prompts;
}

export async function updateBrainPrompt(key: BrainPromptKey, prompt: string): Promise<Record<BrainPromptKey, BrainPromptConfig>> {
  const response = await apiSend<{ prompts: Record<BrainPromptKey, BrainPromptConfig> }>("/brain/prompts", "PATCH", { [key]: prompt });
  return response.prompts;
}

export async function testBrain(provider: BrainProvider): Promise<BrainTestResult> {
  return apiSend("/brain/test", "POST", { provider, dry_run: true });
}

export async function testBrainVision(provider: BrainVisionProvider): Promise<BrainVisionTestResult> {
  return apiSend("/brain/vision-test", "POST", { provider, dry_run: true });
}

export async function sendChatMessage(input: ChatRequest): Promise<ChatResponse> {
  return apiSend("/chat", "POST", input);
}

export async function scanSuggestions(input: { force?: boolean } = {}): Promise<SuggestionScanResponse> {
  return apiSend("/suggestions/scan", "POST", input);
}

export async function loadTelegramConfig(): Promise<TelegramIntegrationPublicConfig> {
  return apiGet("/integrations/telegram/config");
}

export async function updateTelegramConfig(input: TelegramIntegrationPatch): Promise<TelegramIntegrationPublicConfig> {
  return apiSend("/integrations/telegram/config", "PATCH", input);
}

export async function loadTelegramStatus(): Promise<TelegramIntegrationStatus> {
  return apiGet("/integrations/telegram/status");
}

export async function testTelegramConfig(botToken?: string): Promise<TelegramIntegrationTestResult> {
  return apiSend("/integrations/telegram/test", "POST", botToken ? { bot_token: botToken } : {});
}

export async function createTelegramPairingCode(): Promise<TelegramPairingCode> {
  return apiSend("/integrations/telegram/pairing-code", "POST", {});
}

export async function syncTelegramNow(): Promise<TelegramSyncResult> {
  return apiSend("/integrations/telegram/sync", "POST", {});
}

export async function loadQQBotConfig(): Promise<QQBotIntegrationPublicConfig> {
  return apiGet("/integrations/qq-bot/config");
}

export async function updateQQBotConfig(input: QQBotIntegrationPatch): Promise<QQBotIntegrationPublicConfig> {
  return apiSend("/integrations/qq-bot/config", "PATCH", input);
}

export async function loadQQBotStatus(): Promise<QQBotIntegrationStatus> {
  return apiGet("/integrations/qq-bot/status");
}

export async function testQQBotConfig(appId?: string, appSecret?: string): Promise<QQBotIntegrationTestResult> {
  return apiSend("/integrations/qq-bot/test", "POST", appId || appSecret ? { app_id: appId, app_secret: appSecret } : {});
}

export async function createQQBotPairingCode(): Promise<QQBotPairingCode> {
  return apiSend("/integrations/qq-bot/pairing-code", "POST", {});
}

export async function syncQQBotRelayNow(): Promise<QQBotRelaySyncResult> {
  return apiSend("/integrations/qq-bot/relay/sync", "POST", {});
}

export async function loadSeaTalkLaterConfig(): Promise<SeaTalkLaterIntegrationPublicConfig> {
  return apiGet("/integrations/seatalk-later/config");
}

export async function updateSeaTalkLaterConfig(input: SeaTalkLaterIntegrationPatch): Promise<SeaTalkLaterIntegrationPublicConfig> {
  return apiSend("/integrations/seatalk-later/config", "PATCH", input);
}

export async function loadSeaTalkLaterStatus(): Promise<SeaTalkLaterIntegrationStatus> {
  return apiGet("/integrations/seatalk-later/status");
}

export async function syncSeaTalkLaterNow(includeExisting?: boolean): Promise<SeaTalkLaterSyncResult> {
  return apiSend("/integrations/seatalk-later/sync", "POST", includeExisting === undefined ? {} : { include_existing: includeExisting });
}

export async function loadSeaTalkSubscriptions(kind?: SeaTalkSubscriptionKind): Promise<SeaTalkSubscription[]> {
  return apiGet(`/integrations/seatalk/subscriptions${buildQuery({ kind })}`);
}

export async function createSeaTalkSubscription(input: SeaTalkSubscriptionInput): Promise<SeaTalkSubscription> {
  return apiSend("/integrations/seatalk/subscriptions", "POST", input);
}

export async function updateSeaTalkSubscription(id: string, input: SeaTalkSubscriptionPatch): Promise<SeaTalkSubscription> {
  return apiSend(`/integrations/seatalk/subscriptions/${id}`, "PATCH", input);
}

export async function deleteSeaTalkSubscription(id: string): Promise<void> {
  const response = await fetch(`${await getApiBase()}/integrations/seatalk/subscriptions/${id}`, {
    method: "DELETE"
  });
  if (!response.ok) {
    await readResponse(response);
  }
}

export async function syncSeaTalkGroupNow(subscriptionId: string): Promise<SeaTalkGroupSyncResult> {
  return apiSend(`/integrations/seatalk/subscriptions/${subscriptionId}/sync`, "POST", {});
}

export async function previewMergePortalPair(routeKey: string): Promise<MergePortalPairPreviewResult> {
  return apiSend("/integrations/merge-portal/pair/preview", "POST", { route_key: routeKey });
}

export async function acceptMergePortalPair(routeKey: string): Promise<MergePortalPairAcceptResult> {
  return apiSend("/integrations/merge-portal/pair/accept", "POST", { route_key: routeKey });
}

export async function loadMergePortalMetricsList(input: { accesskey: string; product_line_key?: string }): Promise<MetricListResponse> {
  return apiGet(`/integrations/merge-portal/metrics_list${buildQuery(input)}`);
}

export async function loadObsidianConfig(): Promise<ObsidianIntegrationPublicConfig> {
  return apiGet("/integrations/obsidian/config");
}

export async function updateObsidianConfig(input: ObsidianIntegrationPatch): Promise<ObsidianIntegrationPublicConfig> {
  return apiSend("/integrations/obsidian/config", "PATCH", input);
}

export async function loadObsidianStatus(): Promise<ObsidianIntegrationStatus> {
  return apiGet("/integrations/obsidian/status");
}

export async function syncObsidianNow(includeExisting?: boolean): Promise<ObsidianSyncResult> {
  return apiSend("/integrations/obsidian/sync", "POST", includeExisting === undefined ? {} : { include_existing: includeExisting });
}

export async function loadTaskJobs(filters: TaskJobFilters = {}): Promise<TaskJob[]> {
  return apiGet(`/tasks${buildQuery({ limit: 100, ...filters })}`);
}

export async function createTaskJob(input: TaskJobInput & { run_now?: boolean }): Promise<TaskJob> {
  return apiSend("/tasks", "POST", input);
}

export async function runTaskJob(id: string): Promise<TaskJob> {
  return apiSend(`/tasks/${id}/run`, "POST", {});
}

export async function cancelTaskJob(id: string): Promise<TaskJob> {
  return apiSend(`/tasks/${id}/cancel`, "POST", {});
}

export async function loadCaptureCenterSummary(): Promise<CaptureCenterSummary> {
  return apiGet("/capture/sources");
}

export async function createCaptureEvent(input: CaptureEventInput): Promise<CaptureEventResult> {
  return apiSend("/capture/events", "POST", input);
}

export async function captureEntry(input: {
  content: string;
  source?: string;
  project?: string | null;
  topics?: string[];
  type?: string;
  status?: string;
}): Promise<MemoryEntry> {
  return apiSend("/entries", "POST", input);
}

export async function captureLead(input: {
  content: string;
  source?: string;
  occurred_at?: string;
  project?: string | null;
  topics?: string[];
  type?: string;
  status?: string;
}): Promise<Lead> {
  return apiSend("/capture", "POST", input);
}

export async function updateEntry(id: string, patch: Partial<MemoryEntry>): Promise<MemoryEntry> {
  return apiSend(`/entries/${id}`, "PATCH", patch);
}

export async function createLead(input: LeadInput): Promise<Lead> {
  return apiSend("/leads", "POST", input);
}

export async function importDocxDocument(input: { filename: string; content_base64: string }): Promise<{ lead: Lead }> {
  return apiSend("/document-import/docx", "POST", input);
}

export async function createImageLead(input: ImageLeadInput): Promise<Lead> {
  return apiSend("/leads/image", "POST", input);
}

export async function judgeClipboard(input: ClipboardJudgeInput): Promise<ClipboardJudgeResponse> {
  return apiSend("/brain/clipboard-judge", "POST", input);
}

export async function updateLead(id: string, patch: Partial<Lead>): Promise<Lead> {
  return apiSend(`/leads/${id}`, "PATCH", patch);
}

export async function processLead(id: string): Promise<{ lead: Lead; threads: Thread[]; entries: MemoryEntry[] }> {
  return apiSend(`/leads/${id}/process`, "POST", {});
}

export async function confirmDocumentProposalAsLead(parentLeadId: string, proposalId: string): Promise<{ lead: Lead }> {
  return apiSend(`/leads/${parentLeadId}/document-proposals/${proposalId}/confirm-lead`, "POST", {});
}

export async function updateDocumentProposal(
  parentLeadId: string,
  proposalId: string,
  patch: { title?: string; summary?: string; suggested_target_type?: string; suggested_topic_id?: string; reason?: string }
): Promise<{ lead: Lead }> {
  return apiSend(`/leads/${parentLeadId}/document-proposals/${proposalId}`, "PATCH", patch);
}

export async function ignoreDocumentProposal(parentLeadId: string, proposalId: string): Promise<{ lead: Lead }> {
  return apiSend(`/leads/${parentLeadId}/document-proposals/${proposalId}/ignore`, "POST", {});
}

export async function compileDocumentProposal(parentLeadId: string, proposalId: string): Promise<{ parent: Lead; lead: Lead; threads: Thread[]; entries: MemoryEntry[] }> {
  return apiSend(`/leads/${parentLeadId}/document-proposals/${proposalId}/compile-artifact`, "POST", {});
}

export async function createThread(input: ThreadInput): Promise<Thread> {
  return apiSend("/threads", "POST", input);
}

export async function updateThread(id: string, patch: Partial<ThreadInput>): Promise<Thread> {
  return apiSend(`/threads/${id}`, "PATCH", patch);
}

export async function compileThread(id: string): Promise<Thread> {
  return apiSend(`/threads/${id}/compile`, "POST", {});
}

export async function recordCompileFeedback(input: {
  object_type: "lead" | "thread";
  object_id: string;
  event_type: "mark_wrong" | "recompile_as" | "field_edit" | "warning_dismissed";
  from_type?: Thread["type"];
  to_type?: Thread["type"];
  instruction?: string;
  field_key?: string;
  before?: string;
  after?: string;
}): Promise<Lead | Thread> {
  return apiSend("/compile-feedback", "POST", input);
}

export async function createThreadConversionDraft(
  id: string,
  input: { target_type: Thread["type"]; instruction?: string }
): Promise<ThreadInput> {
  return apiSend(`/threads/${id}/conversion-draft`, "POST", input);
}

export async function createProject(input: ProjectInput): Promise<Project> {
  return apiSend("/projects", "POST", input);
}

export async function updateProject(id: string, patch: Partial<ProjectInput>): Promise<Project> {
  return apiSend(`/projects/${id}`, "PATCH", patch);
}

export async function deleteProject(id: string): Promise<void> {
  const response = await fetch(`${await getApiBase()}/projects/${id}`, {
    method: "DELETE"
  });
  if (!response.ok) {
    await readResponse(response);
  }
}

export async function createWeeklyDraft(input: WeeklyDraftInput): Promise<WeeklyReport> {
  return apiSend("/reports/weekly", "POST", input);
}

export async function highlightTopicReportSignals(topicName: string, input: TopicReportHighlightInput): Promise<TopicReportHighlightResponse> {
  return apiSend(`/topics/${encodeURIComponent(topicName)}/report-highlight`, "POST", input);
}

export async function loadWeeklyTemplates(status = "active"): Promise<WeeklyTemplate[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiGet(`/weekly/templates${query}`);
}

export async function createWeeklyTemplate(input: WeeklyTemplateInput): Promise<WeeklyTemplate> {
  return apiSend("/weekly/templates", "POST", input);
}

export async function importWeeklyTemplate(
  input: WeeklyTemplateImportInput & { content_base64?: string }
): Promise<WeeklyTemplate> {
  return apiSend("/weekly/templates/import", "POST", input);
}

export async function updateWeeklyTemplate(id: string, patch: Partial<WeeklyTemplateInput>): Promise<WeeklyTemplate> {
  return apiSend(`/weekly/templates/${id}`, "PATCH", patch);
}

export async function loadWeeklyReports(filters: WeeklyReportFilters = {}): Promise<WeeklyReport[]> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return apiGet(`/weekly/reports${suffix}`);
}

export async function loadWeeklyReport(id: string): Promise<WeeklyReport> {
  return apiGet(`/weekly/reports/${id}`);
}

export async function updateWeeklyReport(id: string, patch: WeeklyReportPatch): Promise<WeeklyReport> {
  return apiSend(`/weekly/reports/${id}`, "PATCH", patch);
}

export async function importWeeklyReport(input: {
  format: "markdown" | "docx";
  filename?: string;
  content?: string;
  content_base64?: string;
  extracted_text?: string;
  weekStart?: string;
  projects?: string[];
  topics?: string[];
  template_id?: string;
  status?: "draft" | "ready";
}): Promise<WeeklyReport> {
  return apiSend("/weekly/reports/import", "POST", input);
}

export async function reviewWeeklyReport(id: string): Promise<WeeklyReport> {
  return apiSend(`/weekly/reports/${id}/review`, "POST", {});
}

export async function exportWeeklyReport(id: string, format: "markdown" | "docx"): Promise<WeeklyReportExport> {
  return apiGet(`/weekly/reports/${id}/export?format=${encodeURIComponent(format)}`);
}

export async function exportProjectWeeklyReports(
  projectId: string,
  filters: { weekStart?: string; knowledgeFrom?: string; knowledgeTo?: string } = {}
): Promise<WeeklyReportExport> {
  return apiGet(`/projects/${projectId}/reports/weekly/export${buildQuery({ format: "markdown", ...filters })}`);
}

export async function loadProjectAccessTokens(projectId: string): Promise<ProjectAccessToken[]> {
  return apiGet(`/projects/${projectId}/access-tokens`);
}

export async function createProjectAccessToken(
  projectId: string,
  input: ProjectAccessTokenInput
): Promise<ProjectAccessTokenCreated> {
  return apiSend(`/projects/${projectId}/access-tokens`, "POST", input);
}

export async function revokeProjectAccessToken(projectId: string, tokenId: string): Promise<ProjectAccessToken> {
  return apiSend(`/projects/${projectId}/access-tokens/${tokenId}/revoke`, "POST", {});
}

function archiveRouteSegment(objectType: ArchiveObjectType): string {
  if (objectType === "entry") return "entries";
  if (objectType === "lead") return "leads";
  if (objectType === "thread") return "threads";
  if (objectType === "whiteboard") return "whiteboards";
  return "weekly/reports";
}

async function apiGet<T>(path: string, headers?: HeadersInit): Promise<T> {
  const response = await fetch(`${await getApiBase()}${path}`, { headers });
  return readResponse(response);
}

async function apiDelete<T>(path: string, headers?: HeadersInit): Promise<T> {
  const response = await fetch(`${await getApiBase()}${path}`, { method: "DELETE", headers });
  return readResponse(response);
}

function metricActorHeaders(actorEmail?: string): HeadersInit | undefined {
  const normalized = actorEmail?.trim();
  return normalized ? { "x-metric-actor-email": normalized } : undefined;
}

function buildQuery(values: object): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const next = query.toString();
  return next ? `?${next}` : "";
}

async function apiSend<T>(path: string, method: "POST" | "PATCH" | "PUT", body: unknown, headers?: HeadersInit): Promise<T> {
  const response = await fetch(`${await getApiBase()}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...headers
    },
    body: JSON.stringify(body)
  });
  return readResponse(response);
}

async function readResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await response.json().catch(() => undefined);
    throw new Error(error?.error ?? `Request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

async function resolveApiBase(): Promise<string> {
  const poa = window.poa;
  if (poa?.ensureCoreReady) {
    return poa.ensureCoreReady();
  }
  if (poa?.getApiBase) {
    return poa.getApiBase();
  }
  if (poa?.apiBase) {
    return poa.apiBase;
  }
  const viteApiBase = import.meta.env.VITE_SPA_API_BASE;
  if (viteApiBase) {
    return viteApiBase;
  }
  return "http://127.0.0.1:37621";
}
