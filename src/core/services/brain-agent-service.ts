import { createHash } from "node:crypto";
import type {
  BrainPromptCompileLayer,
  BrainPromptCompilePlan,
  BrainPromptCompileWarning,
  BrainRuntimeRecord,
  BrainSkillManifest
} from "../../shared/types";
import type { MemoryStore } from "../db";

export interface BrainAgentServiceDeps {
  runtimeProvider: () => BrainRuntimeRecord[];
  now?: () => string;
}

export class BrainAgentService {
  private readonly now: () => string;

  constructor(private readonly store: MemoryStore, private readonly deps: BrainAgentServiceDeps) {
    this.now = deps.now ?? (() => new Date().toISOString());
  }

  compilePreview(
    agentId: string,
    overrides: { runtimeId?: string; modelId?: string; skillIds?: string[]; instructions?: string } = {}
  ): BrainPromptCompilePlan {
    const agent = this.store.getBrainAgent(agentId);
    if (!agent) throw new Error(`Brain agent not found: ${agentId}`);

    const runtimeId = overrides.runtimeId ?? agent.runtimeId;
    const runtime = this.resolveRuntimes().find((item) => item.id === runtimeId);
    if (!runtime) throw new Error(`Brain runtime not found: ${runtimeId}`);

    const soul = this.store.listBrainSouls().find((item) => item.id === agent.soulId);
    if (!soul) throw new Error(`Brain Soul not found: ${agent.soulId}`);

    const selectedSkillIds = overrides.skillIds ?? agent.skillIds;
    const skills = this.store.listBrainSkills().filter((skill) => selectedSkillIds.includes(skill.id));
    const warnings = validateSkillCompatibility(runtime, skills);
    const modelId = overrides.modelId ?? agent.modelId;
    const layers: BrainPromptCompileLayer[] = [
      {
        kind: "product_guardrail",
        sourceId: "brain.guardrails.v1",
        textPreview: "Preserve source truth, separate evidence from inference, and respect local-first privacy.",
        version: "2026-05-25"
      },
      { kind: "soul", sourceId: soul.id, textPreview: soul.prompt, version: soul.version },
      { kind: "instruction", sourceId: agent.id, textPreview: overrides.instructions ?? agent.instructions },
      ...skills.map((skill) => ({
        kind: "skill" as const,
        sourceId: skill.id,
        textPreview: `${skill.name}: ${skill.description}`,
        version: skill.version
      })),
      {
        kind: "runtime_constraint",
        sourceId: runtime.id,
        textPreview: `Runtime capabilities: ${runtime.capabilities.join(", ") || "none"}.`,
        version: runtime.version
      },
      {
        kind: "output_contract",
        sourceId: "brain.output-contract.v1",
        textPreview:
          "Return concise, source-backed output using the selected skill's schema and warnings when context is insufficient.",
        version: "2026-05-25"
      }
    ];
    const fingerprint = fingerprintPlan({ agentId: agent.id, runtimeId: runtime.id, modelId, layers, warnings });

    return this.store.saveBrainPromptCompilePlan({
      agent_id: agent.id,
      runtime_id: runtime.id,
      model_id: modelId,
      layers,
      warnings,
      fingerprint
    });
  }

  private resolveRuntimes(): BrainRuntimeRecord[] {
    const runtimes = this.deps.runtimeProvider();
    return runtimes.some((runtime) => runtime.id === "runtime.spa-local") ? runtimes : [createDefaultSpaRuntime(this.now()), ...runtimes];
  }
}

function validateSkillCompatibility(runtime: BrainRuntimeRecord, skills: BrainSkillManifest[]): BrainPromptCompileWarning[] {
  const warnings: BrainPromptCompileWarning[] = [];
  for (const skill of skills) {
    for (const capability of skill.requiredCapabilities) {
      if (!runtime.capabilities.includes(capability)) {
        warnings.push({
          code: `missing_runtime_capability:${capability}`,
          message: `${skill.name} requires runtime capability ${capability}.`,
          blocking: true
        });
      }
    }
  }
  return warnings;
}

function fingerprintPlan(value: unknown): string {
  return `sha256:${createHash("sha256").update(JSON.stringify(value)).digest("hex")}`;
}

function createDefaultSpaRuntime(now: string): BrainRuntimeRecord {
  return {
    id: "runtime.spa-local",
    kind: "spa_local",
    name: "SPA Local Runtime",
    hostId: "local",
    detectionSource: "wails",
    health: "online",
    capabilities: ["chat", "structured_output", "tool_calling", "mcp", "background_tasks", "local_only"],
    models: [{ id: "model.default", displayName: "Default Brain Provider", providerModelId: "default", default: true }],
    workload: { activeRuns: 0, status: "idle" },
    actions: ["test", "view_logs", "rescan"],
    lastCheckedAt: now
  };
}
