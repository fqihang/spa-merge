import type {
  BrainConfigResponse,
  BrainPromptConfig,
  BrainPromptKey,
  BrainProvider,
  BrainTestResult,
  Dashboard,
  Lead,
  LeadInput,
  MemoryEntry,
  Project,
  ProjectInput,
  Thread,
  ThreadInput,
  TopicSummary,
  WeeklyDraft
} from "./types";

let apiBasePromise: Promise<string> | undefined;

export function getApiBase(): Promise<string> {
  if (!apiBasePromise) {
    apiBasePromise = resolveApiBase();
  }
  return apiBasePromise;
}

export async function loadDashboard(): Promise<Dashboard> {
  return apiGet("/dashboard");
}

export async function loadEntries(): Promise<MemoryEntry[]> {
  return apiGet("/entries?limit=250");
}

export async function loadLeads(): Promise<Lead[]> {
  return apiGet("/leads?limit=250");
}

export async function loadThreads(type?: "idea" | "gap"): Promise<Thread[]> {
  const query = type ? `?type=${encodeURIComponent(type)}&limit=250` : "?limit=250";
  return apiGet(`/threads${query}`);
}

export async function loadProjects(): Promise<Project[]> {
  return apiGet("/projects");
}

export async function loadTopics(): Promise<TopicSummary[]> {
  return apiGet("/topics");
}

export async function loadBrainConfig(): Promise<BrainConfigResponse> {
  return apiGet("/brain/config");
}

export async function updateBrainConfig(
  provider: BrainProvider,
  input: {
    base_url?: string;
    api_key?: string;
    model?: string;
    temperature?: number;
    max_tokens?: number;
    enabled?: boolean;
  }
): Promise<BrainConfigResponse> {
  return apiSend("/brain/config", "PATCH", { provider, ...input });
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

export async function captureEntry(input: {
  content: string;
  source?: string;
  project?: string;
  topics?: string[];
  type?: string;
  status?: string;
}): Promise<MemoryEntry> {
  return apiSend("/entries", "POST", input);
}

export async function updateEntry(id: string, patch: Partial<MemoryEntry>): Promise<MemoryEntry> {
  return apiSend(`/entries/${id}`, "PATCH", patch);
}

export async function createLead(input: LeadInput): Promise<Lead> {
  return apiSend("/leads", "POST", input);
}

export async function updateLead(id: string, patch: Partial<Lead>): Promise<Lead> {
  return apiSend(`/leads/${id}`, "PATCH", patch);
}

export async function processLead(id: string): Promise<{ lead: Lead; threads: Thread[] }> {
  return apiSend(`/leads/${id}/process`, "POST", {});
}

export async function createThread(input: ThreadInput): Promise<Thread> {
  return apiSend("/threads", "POST", input);
}

export async function updateThread(id: string, patch: Partial<ThreadInput>): Promise<Thread> {
  return apiSend(`/threads/${id}`, "PATCH", patch);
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
  projects?: string[];
  topics?: string[];
}): Promise<WeeklyDraft> {
  return apiSend("/reports/weekly", "POST", input);
}

async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`${await getApiBase()}${path}`);
  return readResponse(response);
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
