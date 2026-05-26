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
  testBrainVision: vi.fn(),
  updateBrainConfigs: vi.fn(),
  updateBrainVisionConfigs: vi.fn(),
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
        skill_ids: ["source-normalize", "document-parse", "document-split"],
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
      },
      {
        id: "document-parse",
        name: "Document Parse Skill",
        summary: "Parses offline documents into structured text packets.",
        source: "factory",
        version: "1.0.0",
        required_capabilities: ["filesystem", "local_only"],
        used_by_agent_ids: ["inbox-compile-agent"]
      },
      {
        id: "document-split",
        name: "Document Split Skill",
        summary: "Splits parsed text into work asset proposals.",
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
    },
    vision_providers: {
      siliconflow: {
        provider: "siliconflow",
        base_url: "https://api.siliconflow.cn/v1",
        api_key: "",
        configured: false,
        model: "Qwen/Qwen3.6-35B-A3B",
        temperature: 0,
        max_tokens: 5000,
        enabled: false
      },
      custom: { provider: "custom", base_url: "", api_key: "", configured: false, model: "", temperature: 0, max_tokens: 5000, enabled: false }
    }
  });
  api.loadBrainPrompts.mockResolvedValue({
    lead_triage: { key: "lead_triage", label: "Lead triage", prompt: "triage", default_prompt: "triage", updated_at: "2026-05-26T00:00:00.000Z" }
  });
  api.loadProductSettings.mockResolvedValue({
    auto_compile_new_leads: false,
    archive_vault_path: "",
    merge_portal_origin: "http://127.0.0.1:5174",
    pet_enabled: false,
    pet_persona: "assistant_boy",
    pet_capture_bubble_auto_dismiss_ms: 4000,
    pet_future_reminders_enabled: true,
    pet_future_reminder_frequency: "daily"
  });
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
    expect(within(detail).getByText("Document Parse Skill")).toBeTruthy();
    expect(within(detail).getByText("Document Split Skill")).toBeTruthy();
    expect(within(detail).getByText("Open with...")).toBeTruthy();
    expect(within(detail).queryByText("stage JSON")).toBeNull();
  });

  it("shows Skill Detail with local-file editing actions", async () => {
    const user = userEvent.setup();
    render(<BrainWorkspace t={createTranslator("en")} />);

    await user.click(await screen.findByRole("button", { name: "Skills" }));
    const skillCard = await screen.findByText("Source normalize");

    expect(skillCard).toBeTruthy();
    expect(screen.getByText("Document Parse Skill")).toBeTruthy();
    expect(screen.getByText("filesystem")).toBeTruthy();
    expect(screen.getByText("local only")).toBeTruthy();
    expect(screen.getAllByText("inbox-compile-agent").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Open with..." }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Reveal folder" }).length).toBeGreaterThan(0);
  });

  it("keeps Model API Provider configuration reachable without making it the Brain default", async () => {
    const user = userEvent.setup();
    render(<BrainWorkspace t={createTranslator("en")} />);

    await user.click(await screen.findByRole("button", { name: "Model API" }));

    const modelSection = screen.getByRole("heading", { name: "Model API Provider" }).closest("section");
    expect(modelSection).not.toBeNull();
    expect(within(modelSection as HTMLElement).getByRole("button", { name: /Save config/i })).toBeTruthy();
  });

  it("saves Vision API Provider config separately from the Model API Provider", async () => {
    api.updateBrainVisionConfigs.mockResolvedValueOnce({
      providers: {
        openai: { provider: "openai", base_url: "https://api.openai.test/v1", api_key: "sk-t...test", configured: true, model: "gpt-test", temperature: 0.2, max_tokens: 1200, enabled: true },
        deepseek: { provider: "deepseek", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false },
        glm: { provider: "glm", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false },
        custom: { provider: "custom", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false }
      },
      vision_providers: {
        siliconflow: {
          provider: "siliconflow",
          base_url: "https://vision.test/v1",
          api_key: "visi...-key",
          configured: true,
          model: "Qwen/Qwen3.6-35B-A3B",
          temperature: 0,
          max_tokens: 5000,
          enabled: true
        },
        custom: { provider: "custom", base_url: "", api_key: "", configured: false, model: "", temperature: 0, max_tokens: 5000, enabled: false }
      }
    });
    const user = userEvent.setup();
    render(<BrainWorkspace t={createTranslator("en")} />);

    await user.click(await screen.findByRole("button", { name: "Model API" }));
    const visionSection = screen.getByRole("heading", { name: "Vision API Provider" }).closest("section");
    expect(visionSection).not.toBeNull();

    await user.clear(within(visionSection as HTMLElement).getByLabelText("Base URL"));
    await user.type(within(visionSection as HTMLElement).getByLabelText("Base URL"), "https://vision.test/v1");
    await user.type(within(visionSection as HTMLElement).getByLabelText("API Key"), "vision-key");
    await user.click(within(visionSection as HTMLElement).getByRole("button", { name: /Save config/i }));

    expect(api.updateBrainVisionConfigs).toHaveBeenCalledWith({
      siliconflow: expect.objectContaining({
        base_url: "https://vision.test/v1",
        api_key: "vision-key",
        enabled: true
      }),
      custom: { enabled: false }
    });
    expect(api.updateBrainConfigs).not.toHaveBeenCalled();
  });

  it("shows failed Run recovery and collapsed advanced diagnostics", async () => {
    api.loadBrainRuns.mockResolvedValueOnce({
      runs: [
        {
          id: "run-failed",
          created_at: "2026-05-26T00:00:00.000Z",
          updated_at: "2026-05-26T00:00:01.000Z",
          action_key: "lead.compile",
          target_ref: "lead:tg_418",
          agent_id: "inbox-compile-agent",
          runtime_id: "codex-cli",
          skill_ids: ["source-normalize", "modality-understand"],
          status: "failed",
          execution_mode: "inline",
          trigger_source: "manual",
          input_summary: "Telegram image lead",
          compact_trace: ["Normalize: Telegram photo lead", "Understand: blocked by missing vision"],
          advanced_diagnostics: { prompt_fingerprint: "abc123", stderr: "vision unavailable" },
          error: "missing_vision_runtime"
        }
      ]
    });
    const user = userEvent.setup();
    render(<BrainWorkspace t={createTranslator("en")} />);

    await user.click(await screen.findByRole("button", { name: "Runs" }));

    const runDetail = await screen.findByRole("region", { name: "Run detail" });
    expect(within(runDetail).getByRole("heading", { name: "lead.compile" })).toBeTruthy();
    expect(within(runDetail).getByText("missing_vision_runtime")).toBeTruthy();
    expect(within(runDetail).getByRole("button", { name: "Retry with compatible runtime" })).toBeTruthy();
    expect(screen.queryByText("abc123")).toBeNull();
    await user.click(within(runDetail).getByRole("button", { name: "Advanced diagnostics" }));
    expect(screen.getByText(/abc123/)).toBeTruthy();
  });
});
