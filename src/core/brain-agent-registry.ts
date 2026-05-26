import { execFileSync } from "node:child_process";
import { accessSync, constants } from "node:fs";
import { buildBrainRuntimeCatalog, builtInBrainAgentProfiles, builtInBrainSkillManifests } from "../shared/brain-agent";
import type { BrainAgentProfilesResponse, BrainRuntimeCatalogResponse, BrainSkillsResponse } from "../shared/types";
import type { MemoryStore } from "./db";

function canRunConfiguredCli(envName: string, executableName: string): boolean {
  const configuredPath = process.env[envName];
  if (configuredPath?.trim()) {
    try {
      accessSync(configuredPath.trim(), constants.X_OK);
      return true;
    } catch {
      return false;
    }
  }

  try {
    execFileSync("which", [executableName], { stdio: "ignore", timeout: 1000 });
    return true;
  } catch {
    return false;
  }
}

export function buildBrainRuntimes(store: MemoryStore): BrainRuntimeCatalogResponse {
  const config = store.getBrainConfig();
  const activeProvider = Object.values(config.providers).find((provider) => provider.enabled && provider.configured);
  const activeVisionProvider = Object.values(config.vision_providers).find((provider) => provider.enabled && provider.configured);
  return {
    runtimes: buildBrainRuntimeCatalog({
      codexDetected: canRunConfiguredCli("SPA_CODEX_CLI_PATH", "codex"),
      claudeCodeDetected: canRunConfiguredCli("SPA_CLAUDE_CODE_CLI_PATH", "claude"),
      modelProviderConfigured: Boolean(activeProvider),
      modelProviderName: activeProvider?.provider ?? "Model API",
      model: activeProvider?.model ?? "",
      provider: activeProvider?.provider,
      visionProviderConfigured: Boolean(activeVisionProvider),
      visionProviderName: activeVisionProvider?.provider ?? "Vision API",
      visionModel: activeVisionProvider?.model ?? "",
      visionProvider: activeVisionProvider?.provider
    })
  };
}

export function buildBrainAgents(): BrainAgentProfilesResponse {
  return { agents: builtInBrainAgentProfiles };
}

export function buildBrainSkills(): BrainSkillsResponse {
  return { skills: builtInBrainSkillManifests };
}
