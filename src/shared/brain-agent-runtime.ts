import type { BrainPromptKey, BrainProvider } from "./types";

export const brainRuntimeCapabilities = [
  "chat",
  "vision",
  "tool_calling",
  "structured_output",
  "streaming",
  "filesystem",
  "browser",
  "coding",
  "mcp",
  "long_context",
  "background_tasks",
  "local_only"
] as const;

export type BrainRuntimeCapability = (typeof brainRuntimeCapabilities)[number];

export function isRuntimeCapability(value: string): value is BrainRuntimeCapability {
  return (brainRuntimeCapabilities as readonly string[]).includes(value);
}

export type BrainRuntimeKind = "spa_local" | "brain_provider" | "desktop_agent" | "mcp_runtime";
export type BrainRuntimeProvider = BrainProvider | "claude" | "codex" | "cursor";
export type BrainRuntimeDetectionSource = "config" | "wails" | "cli" | "app" | "manifest" | "manual";
export type BrainRuntimeHealth = "online" | "offline" | "degraded" | "not_configured" | "error";
export type BrainRuntimeAction = "test" | "view_logs" | "rescan" | "enable" | "disable" | "restart" | "stop";

export interface BrainRuntimeModel {
  id: string;
  displayName: string;
  providerModelId: string;
  default?: boolean;
  contextWindow?: number;
  capabilities?: BrainRuntimeCapability[];
}

export interface BrainRuntimeRecord {
  id: string;
  kind: BrainRuntimeKind;
  name: string;
  provider?: BrainRuntimeProvider;
  hostId: string;
  detectionSource: BrainRuntimeDetectionSource;
  health: BrainRuntimeHealth;
  capabilities: BrainRuntimeCapability[];
  models: BrainRuntimeModel[];
  version?: string;
  workload?: { activeRuns: number; status: "idle" | "busy" | "unknown" };
  actions: BrainRuntimeAction[];
  lastCheckedAt: string;
  errorCode?: string;
  errorMessage?: string;
}

export type BrainAgentVisibility = "personal";

export interface BrainAgentContextScope {
  inbox: "none" | "read";
  topics: "none" | "read";
  metrics: "none" | "read" | "read_write";
  reports: "none" | "read" | "read_write";
  connectors: Array<{ connectorId: string; mode: "none" | "read" }>;
}

export interface BrainAgentRunPolicy {
  approval: "none" | "before_external_action" | "before_write" | "always";
  maxRuntimeSeconds?: number;
  logging: "minimal" | "standard" | "debug";
}

export interface BrainAgentRecord {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  visibility: BrainAgentVisibility;
  runtimeId: string;
  modelId?: string;
  soulId: string;
  instructions: string;
  skillIds: string[];
  contextScope: BrainAgentContextScope;
  runPolicy: BrainAgentRunPolicy;
  enabled: boolean;
  builtIn?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BrainSoulRecord {
  id: string;
  name: string;
  description: string;
  prompt: string;
  source: "built_in" | "local_custom" | "workspace";
  version: string;
  createdAt: string;
  updatedAt: string;
}

export interface BrainSkillPermission {
  resource: "inbox" | "topic" | "metric" | "report" | "connector" | "filesystem" | "browser";
  access: "read" | "write" | "execute";
}

export type BrainSkillTrigger =
  | "manual"
  | "capture_event"
  | "schedule"
  | "connector_event"
  | "api"
  | "mcp"
  | "chat_command";

export interface BrainSkillManifest {
  id: string;
  name: string;
  kind: "product_skill" | "prompt_function";
  description: string;
  requiredCapabilities: BrainRuntimeCapability[];
  promptFunctionKeys: BrainPromptKey[];
  tools: string[];
  permissions: BrainSkillPermission[];
  approval: BrainAgentRunPolicy["approval"];
  triggers: BrainSkillTrigger[];
  source: "built_in" | "local_custom" | "workspace";
  version: string;
}

export interface BrainPromptCompileLayer {
  kind: "product_guardrail" | "soul" | "instruction" | "skill" | "runtime_constraint" | "context" | "output_contract";
  sourceId: string;
  textPreview: string;
  version?: string;
}

export interface BrainPromptCompileWarning {
  code: string;
  message: string;
  blocking: boolean;
}

export interface BrainPromptCompilePlan {
  id: string;
  agentId: string;
  runtimeId: string;
  modelId?: string;
  layers: BrainPromptCompileLayer[];
  warnings: BrainPromptCompileWarning[];
  fingerprint: string;
  createdAt: string;
}

export interface BrainAgentRunRecord {
  id: string;
  agentId: string;
  runtimeId: string;
  modelId?: string;
  skillIds: string[];
  promptCompilePlanId: string;
  promptFingerprint: string;
  taskJobId?: string;
  status: "queued" | "running" | "succeeded" | "failed" | "canceled";
  errorCode?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export const builtInBrainSouls: BrainSoulRecord[] = [
  {
    id: "soul.spa-default",
    name: "SPA Default Soul",
    description: "Local-first personal work intelligence assistant grounded in user-owned knowledge.",
    prompt:
      "You are SPA, a local-first personal work intelligence assistant. Preserve source truth, separate evidence from inference, respect configured privacy boundaries, and help turn captured work signals into reviewable knowledge.",
    source: "built_in",
    version: "2026-05-25",
    createdAt: "2026-05-25T00:00:00.000Z",
    updatedAt: "2026-05-25T00:00:00.000Z"
  }
];

export const builtInBrainProductSkills: BrainSkillManifest[] = [
  {
    id: "skill.ai_compile",
    name: "AI Compile",
    kind: "product_skill",
    description: "Turn raw Leads into reviewable follow-up, badcase, goodcase, idea, or insight artifacts.",
    requiredCapabilities: ["chat", "structured_output"],
    promptFunctionKeys: [
      "lead_triage",
      "lead_distribution_compile",
      "follow_up_compile",
      "badcase_compile",
      "goodcase_compile",
      "idea_compile",
      "verification_compile"
    ],
    tools: ["spa.leads", "spa.threads"],
    permissions: [
      { resource: "inbox", access: "read" },
      { resource: "inbox", access: "write" }
    ],
    approval: "before_write",
    triggers: ["manual", "capture_event", "api", "mcp"],
    source: "built_in",
    version: "2026-05-25"
  },
  {
    id: "skill.capture",
    name: "Capture",
    kind: "product_skill",
    description: "Accept explicit capture events and preserve provenance before optional AI Compile.",
    requiredCapabilities: ["chat"],
    promptFunctionKeys: ["clipboard_judge", "lead_triage"],
    tools: ["spa.capture", "spa.leads"],
    permissions: [{ resource: "inbox", access: "write" }],
    approval: "none",
    triggers: ["capture_event", "api", "mcp"],
    source: "built_in",
    version: "2026-05-25"
  },
  {
    id: "skill.topic_prep",
    name: "Topic Prep",
    kind: "product_skill",
    description: "Prepare Topic-ready signals and report material without creating Topics automatically.",
    requiredCapabilities: ["chat", "structured_output"],
    promptFunctionKeys: ["lead_distribution_compile", "merge_knowledge"],
    tools: ["spa.topics", "spa.merge_portal"],
    permissions: [{ resource: "topic", access: "read" }],
    approval: "before_external_action",
    triggers: ["manual", "api", "mcp"],
    source: "built_in",
    version: "2026-05-25"
  },
  {
    id: "skill.metrics_sync",
    name: "Metrics Sync",
    kind: "product_skill",
    description: "Read or update Metrics through the permission-checked Metrics APIs.",
    requiredCapabilities: ["tool_calling"],
    promptFunctionKeys: [],
    tools: ["metrics_query", "metric_set_read", "metric_value_update"],
    permissions: [
      { resource: "metric", access: "read" },
      { resource: "metric", access: "write" }
    ],
    approval: "before_write",
    triggers: ["manual", "api", "mcp"],
    source: "built_in",
    version: "2026-05-25"
  },
  {
    id: "skill.report_draft",
    name: "Report Draft",
    kind: "product_skill",
    description: "Draft reports from selected local evidence and Topic context.",
    requiredCapabilities: ["chat", "structured_output"],
    promptFunctionKeys: ["weekly_draft"],
    tools: ["spa.reports"],
    permissions: [
      { resource: "report", access: "read" },
      { resource: "report", access: "write" }
    ],
    approval: "before_write",
    triggers: ["manual", "schedule"],
    source: "built_in",
    version: "2026-05-25"
  },
  {
    id: "skill.spa_session_capture",
    name: "SPA Session Capture",
    kind: "product_skill",
    description: "Let coding agents explicitly send selected session points into SPA Inbox.",
    requiredCapabilities: ["mcp"],
    promptFunctionKeys: ["lead_triage"],
    tools: ["capture_lead", "capture_memory"],
    permissions: [{ resource: "inbox", access: "write" }],
    approval: "none",
    triggers: ["mcp", "api"],
    source: "built_in",
    version: "2026-05-25"
  }
];

export function createDefaultSpaAgent(
  runtimeId: string,
  modelId?: string,
  now = "2026-05-25T00:00:00.000Z"
): BrainAgentRecord {
  return {
    id: "agent.spa-default",
    name: "SPA Agent",
    description: "Default local-first personal assistant for capture, compile, review, and report workflows.",
    icon: "brain",
    visibility: "personal",
    runtimeId,
    modelId,
    soulId: "soul.spa-default",
    instructions:
      "Use SPA's configured local knowledge, prompts, and product rules to help the user compile and review work signals.",
    skillIds: ["skill.ai_compile", "skill.capture", "skill.topic_prep", "skill.report_draft"],
    contextScope: {
      inbox: "read",
      topics: "read",
      metrics: "read",
      reports: "read_write",
      connectors: []
    },
    runPolicy: {
      approval: "before_write",
      maxRuntimeSeconds: 120,
      logging: "standard"
    },
    enabled: true,
    builtIn: true,
    createdAt: now,
    updatedAt: now
  };
}
