import type {
  BrainAgentProfile,
  BrainRuntime,
  BrainRuntimeCapability,
  BrainRuntimeCatalogResponse,
  BrainSkillManifest
} from "./types";

export interface BrainRuntimeCatalogInput {
  codexDetected: boolean;
  claudeCodeDetected: boolean;
  modelProviderConfigured: boolean;
  modelProviderName: string;
  model: string;
  provider?: BrainRuntime["provider"];
  visionProviderConfigured: boolean;
  visionProviderName: string;
  visionModel: string;
  visionProvider?: BrainRuntime["provider"];
  checkedAt?: string;
}

export const builtInBrainAgentProfiles: BrainAgentProfile[] = [
  {
    id: "spa-default-agent",
    name: "SPA Default Agent",
    summary: "General assistant for chat, lightweight thinking, and default product actions.",
    default_runtime_id: "codex-cli",
    fallback_runtime_id: "model-api-provider",
    trigger_summary: "Manual chat and lightweight product actions.",
    output_summary: "Assistant reply, suggested next action, or product action result.",
    skill_ids: ["skill-test"],
    advanced_entrypoints: ["view_prompt", "open_with", "reveal_folder"]
  },
  {
    id: "inbox-compile-agent",
    name: "Inbox Compile Agent",
    summary: "Converts raw leads into follow-up, badcase, goodcase, idea, or verification artifacts.",
    default_runtime_id: "codex-cli",
    fallback_runtime_id: "model-api-provider",
    trigger_summary: "Run Triage or optional auto compile.",
    output_summary: "One primary artifact while the source Lead remains traceable.",
    skill_ids: ["source-normalize", "modality-understand", "document-parse", "document-split", "route-transform", "materialize-trace"],
    advanced_entrypoints: ["view_prompt", "open_with", "reveal_folder"]
  },
  {
    id: "topic-report-editor-agent",
    name: "Topic Report Editor Agent",
    summary: "Drafts topic reports from selected signals and report focus notes.",
    default_runtime_id: "codex-cli",
    fallback_runtime_id: "model-api-provider",
    trigger_summary: "Topic AI Highlight, report draft generation, and AI rewrite.",
    output_summary: "Editable report draft with human approval before push.",
    skill_ids: ["topic-ai-highlight", "topic-report-draft"],
    advanced_entrypoints: ["view_prompt", "open_with", "reveal_folder"]
  }
];

export const builtInBrainSkillManifests: BrainSkillManifest[] = [
  {
    id: "source-normalize",
    name: "Source normalize",
    summary: "Preserves provenance and normalizes SeaTalk, Telegram, Clipboard, Agent, and Merge Portal source semantics.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["inbox-compile-agent"]
  },
  {
    id: "modality-understand",
    name: "Modality understand",
    summary: "Understands text directly and requires vision for image or screenshot leads.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "vision", "structured_output"],
    used_by_agent_ids: ["inbox-compile-agent"],
    common_failure: "Image leads stay retryable when the selected runtime lacks confirmed vision capability."
  },
  {
    id: "route-transform",
    name: "Route + transform",
    summary: "Chooses a target artifact and converts source content into that target's lean structure.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["inbox-compile-agent"]
  },
  {
    id: "materialize-trace",
    name: "Materialize + trace",
    summary: "Creates the artifact, preserves source refs, and records correction-friendly trace.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["inbox-compile-agent"]
  },
  {
    id: "document-parse",
    name: "Document Parse Skill",
    summary: "Parses offline documents into structured text packets without making business judgments.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["filesystem", "local_only"],
    used_by_agent_ids: ["inbox-compile-agent"]
  },
  {
    id: "document-split",
    name: "Document Split Skill",
    summary: "Splits parsed document text into Topic-aware work asset proposals for Inbox review.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["inbox-compile-agent"]
  },
  {
    id: "topic-ai-highlight",
    name: "Topic AI Highlight",
    summary: "Manually ranks and annotates recent Topic signals without auto-selecting or mutating them.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["topic-report-editor-agent"]
  },
  {
    id: "topic-report-draft",
    name: "Topic report draft",
    summary: "Combines selected signals, focus notes, and templates into an editable report draft.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["topic-report-editor-agent"]
  },
  {
    id: "skill-test",
    name: "Skill test",
    summary: "Runs golden examples and captures prompt-quality diagnostics for a selected Skill.",
    source: "factory",
    version: "1.0.0",
    required_capabilities: ["chat", "structured_output"],
    used_by_agent_ids: ["spa-default-agent"]
  }
];

const localAgentCapabilities: BrainRuntimeCapability[] = ["chat", "structured_output", "filesystem", "coding", "local_only"];

export function buildBrainRuntimeCatalog(input: BrainRuntimeCatalogInput): BrainRuntime[] {
  const checkedAt = input.checkedAt ?? new Date().toISOString();
  return [
    {
      id: "codex-cli",
      name: "Codex CLI",
      kind: "local_agent",
      status: input.codexDetected ? "detected" : "not_detected",
      recommended: input.codexDetected,
      source: "safe_cli_detection",
      capabilities: localAgentCapabilities,
      assigned_agent_ids: ["spa-default-agent", "inbox-compile-agent", "topic-report-editor-agent"],
      detail: input.codexDetected
        ? "Recommended default local agent runtime when paired."
        : "Install or pair Codex CLI to use it as the default local agent runtime.",
      last_checked_at: checkedAt
    },
    {
      id: "claude-code-cli",
      name: "Claude Code CLI",
      kind: "local_agent",
      status: input.claudeCodeDetected ? "detected" : "not_detected",
      recommended: !input.codexDetected && input.claudeCodeDetected,
      source: "safe_cli_detection",
      capabilities: localAgentCapabilities,
      assigned_agent_ids: ["spa-default-agent", "inbox-compile-agent", "topic-report-editor-agent"],
      detail: "Explicit local-agent alternative for users who prefer Claude Code.",
      last_checked_at: checkedAt
    },
    {
      id: "model-api-provider",
      name: "Model API Provider",
      kind: "model_api",
      status: input.modelProviderConfigured ? "ready" : "needs_setup",
      recommended: !input.codexDetected && !input.claudeCodeDetected && input.modelProviderConfigured,
      source: "provider_config",
      provider: input.provider,
      model: input.model,
      capabilities: ["chat", "structured_output"],
      assigned_agent_ids: ["spa-default-agent", "inbox-compile-agent", "topic-report-editor-agent"],
      detail: `${input.modelProviderName} provider fallback for lighter inline AI actions.`,
      last_checked_at: checkedAt
    },
    {
      id: "vision-api-provider",
      name: "Vision API Provider",
      kind: "model_api",
      status: input.visionProviderConfigured ? "ready" : "needs_setup",
      recommended: false,
      source: "provider_config",
      provider: input.visionProvider,
      model: input.visionModel,
      capabilities: ["vision", "structured_output"],
      assigned_agent_ids: ["inbox-compile-agent"],
      detail: `${input.visionProviderName} provider for image and screenshot understanding before text compile.`,
      last_checked_at: checkedAt
    }
  ];
}

export function selectRecommendedBrainRuntime(runtimes: BrainRuntime[]): BrainRuntime | undefined {
  return runtimes.find((runtime) => runtime.recommended) ?? runtimes.find((runtime) => runtime.status === "ready" || runtime.status === "detected");
}

export function buildBrainRuntimeCatalogResponse(input: BrainRuntimeCatalogInput): BrainRuntimeCatalogResponse {
  return { runtimes: buildBrainRuntimeCatalog(input) };
}
