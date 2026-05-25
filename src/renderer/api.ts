import type {
  BrainConfigResponse,
  BrainAgentRecord,
  BrainAgentRunRecord,
  BrainPromptCompilePlan,
  BrainPromptConfig,
  BrainPromptKey,
  BrainProvider,
  BrainRuntimeRecord,
  BrainSoulRecord,
  BrainSkillManifest,
  BrainTestResult,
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
  SuggestionScanResponse,
  SeaTalkLaterIntegrationPatch,
  SeaTalkLaterIntegrationPublicConfig,
  SeaTalkLaterIntegrationStatus,
  SeaTalkLaterSyncResult,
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
  WeeklyTemplate,
  WeeklyTemplateImportInput,
  WeeklyTemplateInput
} from "./types";

type BrainProviderConfigPatchInput = {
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
    apiBasePromise = resolveApiBase();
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

export async function loadProductSettings(): Promise<ProductSettings> {
  return apiGet("/settings/product");
}

export async function updateProductSettings(input: ProductSettingsPatch): Promise<ProductSettings> {
  return apiSend("/settings/product", "PATCH", input);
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

export async function loadBrainPrompts(): Promise<Record<BrainPromptKey, BrainPromptConfig>> {
  const response = await apiGet<{ prompts: Record<BrainPromptKey, BrainPromptConfig> }>("/brain/prompts");
  return response.prompts;
}

export async function updateBrainPrompt(key: BrainPromptKey, prompt: string): Promise<Record<BrainPromptKey, BrainPromptConfig>> {
  const response = await apiSend<{ prompts: Record<BrainPromptKey, BrainPromptConfig> }>("/brain/prompts", "PATCH", { [key]: prompt });
  return response.prompts;
}

export async function loadBrainPromptPacks(): Promise<{
  souls: BrainSoulRecord[];
  prompts: Record<BrainPromptKey, BrainPromptConfig>;
}> {
  return apiGet("/brain/prompt-packs");
}

export async function loadBrainRuntimes(): Promise<BrainRuntimeRecord[]> {
  return apiGet("/brain/runtimes");
}

export async function scanBrainRuntimes(): Promise<BrainRuntimeRecord[]> {
  return apiSend("/brain/runtimes/scan", "POST", {});
}

export async function testBrainRuntime(id: string): Promise<BrainRuntimeRecord> {
  return apiSend(`/brain/runtimes/${encodeURIComponent(id)}/test`, "POST", {});
}

export async function loadBrainAgents(): Promise<BrainAgentRecord[]> {
  return apiGet("/brain/agents");
}

export type BrainAgentInput = {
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
};

export async function createBrainAgent(input: BrainAgentInput): Promise<BrainAgentRecord> {
  return apiSend("/brain/agents", "POST", input);
}

export async function updateBrainAgent(id: string, input: BrainAgentInput): Promise<BrainAgentRecord> {
  return apiSend(`/brain/agents/${encodeURIComponent(id)}`, "PATCH", input);
}

export async function compileBrainAgentPreview(
  id: string,
  input: { runtime_id?: string; model_id?: string; skill_ids?: string[]; instructions?: string } = {}
): Promise<BrainPromptCompilePlan> {
  return apiSend(`/brain/agents/${encodeURIComponent(id)}/compile-preview`, "POST", input);
}

export async function loadBrainSkills(): Promise<BrainSkillManifest[]> {
  return apiGet("/brain/skills");
}

export async function loadBrainAgentRuns(input: { agent_id?: string; runtime_id?: string } = {}): Promise<BrainAgentRunRecord[]> {
  return apiGet(`/brain/agent-runs${buildQuery(input)}`);
}

export async function testBrain(provider: BrainProvider): Promise<BrainTestResult> {
  return apiSend("/brain/test", "POST", { provider, dry_run: true });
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

export async function createThread(input: ThreadInput): Promise<Thread> {
  return apiSend("/threads", "POST", input);
}

export async function updateThread(id: string, patch: Partial<ThreadInput>): Promise<Thread> {
  return apiSend(`/threads/${id}`, "PATCH", patch);
}

export async function compileThread(id: string): Promise<Thread> {
  return apiSend(`/threads/${id}/compile`, "POST", {});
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

export async function createWeeklyDraft(input: {
  weekStart?: string;
  knowledgeFrom?: string;
  knowledgeTo?: string;
  projects?: string[];
  topics?: string[];
  template_id?: string;
}): Promise<WeeklyReport> {
  return apiSend("/reports/weekly", "POST", input);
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

async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`${await getApiBase()}${path}`);
  return readResponse(response);
}

function buildQuery(values: Record<string, unknown>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const next = query.toString();
  return next ? `?${next}` : "";
}

async function apiSend<T>(path: string, method: "POST" | "PATCH", body: unknown): Promise<T> {
  const response = await fetch(`${await getApiBase()}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json"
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
  if (poa?.getApiBase) {
    return poa.getApiBase();
  }
  if (poa?.apiBase) {
    return poa.apiBase;
  }
  return "http://127.0.0.1:37621";
}
