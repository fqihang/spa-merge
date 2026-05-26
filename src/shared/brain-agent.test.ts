import { describe, expect, it } from "vitest";
import {
  builtInBrainAgentProfiles,
  builtInBrainSkillManifests,
  buildBrainRuntimeCatalog,
  selectRecommendedBrainRuntime
} from "./brain-agent";

describe("brain agent registry", () => {
  it("orders Codex CLI before Claude Code CLI before Model API Provider", () => {
    const runtimes = buildBrainRuntimeCatalog({
      codexDetected: true,
      claudeCodeDetected: true,
      modelProviderConfigured: true,
      modelProviderName: "OpenAI",
      model: "gpt-5",
      visionProviderConfigured: true,
      visionProviderName: "SiliconFlow",
      visionModel: "Qwen/Qwen3.6-35B-A3B"
    });

    expect(runtimes.map((runtime) => runtime.id)).toEqual(["codex-cli", "claude-code-cli", "model-api-provider", "vision-api-provider"]);
    expect(selectRecommendedBrainRuntime(runtimes)?.id).toBe("codex-cli");
  });

  it("does not expose Local SPA Core as a user-facing runtime", () => {
    const runtimes = buildBrainRuntimeCatalog({
      codexDetected: false,
      claudeCodeDetected: false,
      modelProviderConfigured: true,
      modelProviderName: "Custom",
      model: "local-model",
      visionProviderConfigured: false,
      visionProviderName: "SiliconFlow",
      visionModel: "Qwen/Qwen3.6-35B-A3B"
    });

    expect(runtimes.some((runtime) => runtime.name.includes("SPA Core"))).toBe(false);
    expect(selectRecommendedBrainRuntime(runtimes)?.id).toBe("model-api-provider");
  });

  it("ships the three built-in Agent Profiles", () => {
    expect(builtInBrainAgentProfiles.map((agent) => agent.id)).toEqual([
      "spa-default-agent",
      "inbox-compile-agent",
      "topic-report-editor-agent"
    ]);
  });

  it("ships skill manifests for the compile and topic report workflows", () => {
    expect(builtInBrainSkillManifests.map((skill) => skill.id)).toEqual(
      expect.arrayContaining([
        "source-normalize",
        "modality-understand",
        "route-transform",
        "materialize-trace",
        "document-parse",
        "document-split",
        "topic-report-draft"
      ])
    );
  });

  it("wires document import skills into the Inbox Compile Agent skill set", () => {
    const inboxAgent = builtInBrainAgentProfiles.find((agent) => agent.id === "inbox-compile-agent");

    expect(inboxAgent?.skill_ids).toEqual(
      expect.arrayContaining(["source-normalize", "document-parse", "document-split", "route-transform", "materialize-trace"])
    );
  });
});
