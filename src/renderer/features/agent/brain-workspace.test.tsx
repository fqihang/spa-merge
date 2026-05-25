import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BrainWorkspace } from "./brain-workspace";

const api = vi.hoisted(() => ({
  compileBrainAgentPreview: vi.fn(),
  loadBrainAgents: vi.fn(),
  loadBrainPromptPacks: vi.fn(),
  loadBrainRuntimes: vi.fn(),
  loadBrainSkills: vi.fn(),
  scanBrainRuntimes: vi.fn(),
  testBrainRuntime: vi.fn(),
  updateBrainAgent: vi.fn()
}));

vi.mock("../../api", () => api);

const now = "2026-05-25T00:00:00.000Z";

describe("BrainWorkspace", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
    api.loadBrainRuntimes.mockResolvedValue([
      {
        id: "runtime.spa-local",
        kind: "spa_local",
        name: "SPA Local Runtime",
        hostId: "local",
        detectionSource: "wails",
        health: "online",
        capabilities: ["chat", "structured_output"],
        models: [{ id: "model.default", displayName: "Default", providerModelId: "default", default: true }],
        actions: ["test", "rescan"],
        lastCheckedAt: now
      }
    ]);
    api.loadBrainAgents.mockResolvedValue([
      {
        id: "agent.spa-default",
        name: "SPA Agent",
        description: "Default assistant",
        visibility: "personal",
        runtimeId: "runtime.spa-local",
        modelId: "model.default",
        soulId: "soul.spa-default",
        instructions: "Default",
        skillIds: ["skill.ai_compile"],
        contextScope: { inbox: "read", topics: "read", metrics: "read", reports: "read_write", connectors: [] },
        runPolicy: { approval: "before_write", logging: "standard" },
        enabled: true,
        builtIn: true,
        createdAt: now,
        updatedAt: now
      }
    ]);
    api.loadBrainSkills.mockResolvedValue([
      {
        id: "skill.ai_compile",
        name: "AI Compile",
        kind: "product_skill",
        description: "Compile Leads",
        requiredCapabilities: ["chat", "structured_output"],
        promptFunctionKeys: ["lead_triage"],
        tools: ["spa.leads"],
        permissions: [{ resource: "inbox", access: "write" }],
        approval: "before_write",
        triggers: ["manual"],
        source: "built_in",
        version: "2026-05-25"
      }
    ]);
    api.loadBrainPromptPacks.mockResolvedValue({
      souls: [
        {
          id: "soul.spa-default",
          name: "SPA Default Soul",
          description: "Local-first personal work intelligence assistant.",
          prompt: "Soul",
          source: "built_in",
          version: "2026-05-25",
          createdAt: now,
          updatedAt: now
        }
      ],
      prompts: {
        lead_triage: { key: "lead_triage", label: "Lead Triage", prompt: "Prompt", updated_at: now }
      }
    });
    api.compileBrainAgentPreview.mockResolvedValue({
      id: "plan-1",
      agentId: "agent.spa-default",
      runtimeId: "runtime.spa-local",
      layers: [{ kind: "soul", sourceId: "soul.spa-default", textPreview: "Soul", version: "2026-05-25" }],
      warnings: [],
      fingerprint: "sha256:test",
      createdAt: now
    });
  });

  it("renders runtimes, agents, skills, and prompt packs tabs", async () => {
    render(<BrainWorkspace />);
    expect(await screen.findByText("SPA Local Runtime")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "Agents" }));
    expect((await screen.findAllByText("SPA Agent")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("SPA Default Soul").length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole("tab", { name: "Skills" }));
    expect(await screen.findByText("AI Compile")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "Prompt Packs" }));
    expect(await screen.findByText("Provider and prompt settings remain available during migration.")).toBeInTheDocument();
  });

  it("opens compile preview for the default SPA Agent", async () => {
    render(<BrainWorkspace />);
    await userEvent.click(await screen.findByRole("tab", { name: "Agents" }));
    await userEvent.click(await screen.findByRole("button", { name: "Compile preview" }));
    await waitFor(() => expect(screen.getByText("sha256:test")).toBeInTheDocument());
  });
});
