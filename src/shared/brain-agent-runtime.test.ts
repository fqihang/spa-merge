import { describe, expect, it } from "vitest";
import {
  builtInBrainProductSkills,
  brainRuntimeCapabilities,
  createDefaultSpaAgent,
  isRuntimeCapability
} from "./brain-agent-runtime";

describe("brain agent runtime contracts", () => {
  it("defines stable runtime capabilities and rejects unknown values", () => {
    expect(isRuntimeCapability("vision")).toBe(true);
    expect(isRuntimeCapability("private_session_scrape")).toBe(false);
    expect(brainRuntimeCapabilities).toContain("tool_calling");
  });

  it("ships product skills backed by prompt functions", () => {
    const aiCompile = builtInBrainProductSkills.find((skill) => skill.id === "skill.ai_compile");

    expect(aiCompile).toMatchObject({
      kind: "product_skill",
      source: "built_in",
      approval: "before_write"
    });
    expect(aiCompile?.promptFunctionKeys).toEqual(
      expect.arrayContaining(["lead_triage", "lead_distribution_compile", "follow_up_compile", "idea_compile"])
    );
  });

  it("materializes the default SPA Agent using built-in Soul and AI Compile skills", () => {
    const agent = createDefaultSpaAgent("runtime.spa-local", "model.default");

    expect(agent).toMatchObject({
      id: "agent.spa-default",
      builtIn: true,
      visibility: "personal",
      runtimeId: "runtime.spa-local",
      modelId: "model.default",
      soulId: "soul.spa-default"
    });
    expect(agent.skillIds).toEqual(expect.arrayContaining(["skill.ai_compile", "skill.capture"]));
  });
});
