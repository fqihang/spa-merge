import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import { BrainWorkspace } from "./brain-workspace";

const api = vi.hoisted(() => ({
  loadBrainAgents: vi.fn(),
  loadBrainConfig: vi.fn(),
  loadBrainPrompts: vi.fn(),
  loadBrainRuntimes: vi.fn(),
  loadBrainRuns: vi.fn(),
  loadBrainSkills: vi.fn(),
  loadProductSettings: vi.fn(),
  testBrain: vi.fn(),
  updateBrainConfigs: vi.fn(),
  updateBrainPrompt: vi.fn(),
  updateProductSettings: vi.fn()
}));

vi.mock("../../api", () => api);

function mockBrainApi() {
  api.loadBrainRuntimes.mockResolvedValue({
    runtimes: [
      {
        id: "codex-cli",
        name: "Codex CLI",
        kind: "local_agent",
        status: "detected",
        recommended: true,
        source: "safe_cli_detection",
        capabilities: ["chat", "structured_output", "filesystem", "coding"],
        assigned_agent_ids: ["spa-default-agent", "inbox-compile-agent", "topic-report-editor-agent"],
        detail: "Recommended default local agent runtime."
      }
    ]
  });
  api.loadBrainAgents.mockResolvedValue({
    agents: [
      {
        id: "inbox-compile-agent",
        name: "Inbox Compile Agent",
        summary: "Converts raw leads.",
        default_runtime_id: "codex-cli",
        fallback_runtime_id: "model-api-provider",
        trigger_summary: "Run Triage.",
        output_summary: "One primary artifact.",
        skill_ids: ["source-normalize"],
        advanced_entrypoints: ["view_prompt", "open_with", "reveal_folder"]
      }
    ]
  });
  api.loadBrainSkills.mockResolvedValue({
    skills: [
      {
        id: "source-normalize",
        name: "Source normalize",
        summary: "Preserves provenance.",
        source: "factory",
        version: "1.0.0",
        required_capabilities: ["chat", "structured_output"],
        used_by_agent_ids: ["inbox-compile-agent"]
      }
    ]
  });
  api.loadBrainRuns.mockResolvedValue({ runs: [] });
  api.loadBrainConfig.mockResolvedValue({
    providers: {
      openai: { provider: "openai", base_url: "https://api.openai.test/v1", api_key: "sk-t...test", configured: true, model: "gpt-test", temperature: 0.2, max_tokens: 1200, enabled: true },
      deepseek: { provider: "deepseek", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false },
      glm: { provider: "glm", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false },
      custom: { provider: "custom", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false }
    }
  });
  api.loadBrainPrompts.mockResolvedValue({
    lead_triage: { key: "lead_triage", label: "Lead triage", prompt: "triage", default_prompt: "triage", updated_at: "2026-05-26T00:00:00.000Z" }
  });
  api.loadProductSettings.mockResolvedValue({ auto_compile_new_leads: false, archive_vault_path: "" });
}

describe("BrainWorkspace", () => {
  beforeEach(() => {
    mockBrainApi();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows Brain V0 surfaces and recommended Codex runtime", async () => {
    render(<BrainWorkspace t={createTranslator("en")} />);

    expect(await screen.findByRole("button", { name: "Runtimes" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Agents" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Skills" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Runs" })).toBeTruthy();
    expect(await screen.findByText("Codex CLI")).toBeTruthy();
    expect(screen.getByText("Recommended")).toBeTruthy();
  });

  it("keeps Agent Profile lightweight and exposes advanced file actions", async () => {
    const user = userEvent.setup();
    render(<BrainWorkspace t={createTranslator("en")} />);

    await user.click(await screen.findByRole("button", { name: "Agents" }));
    const detail = await screen.findByLabelText("Agent detail");

    expect(within(detail).getByText("Inbox Compile Agent")).toBeTruthy();
    expect(within(detail).getByText("Open with...")).toBeTruthy();
    expect(within(detail).queryByText("stage JSON")).toBeNull();
  });

  it("shows Skill Detail with local-file editing actions", async () => {
    const user = userEvent.setup();
    render(<BrainWorkspace t={createTranslator("en")} />);

    await user.click(await screen.findByRole("button", { name: "Skills" }));
    const skillCard = await screen.findByText("Source normalize");

    expect(skillCard).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open with..." })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reveal folder" })).toBeTruthy();
  });

  it("keeps Model API Provider configuration reachable without making it the Brain default", async () => {
    const user = userEvent.setup();
    render(<BrainWorkspace t={createTranslator("en")} />);

    await user.click(await screen.findByRole("button", { name: "Model API" }));

    expect(screen.getByText("Model API Provider")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Save config/i })).toBeTruthy();
  });
});
