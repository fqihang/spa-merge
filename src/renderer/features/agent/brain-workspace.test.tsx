import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import { BrainWorkspace } from "./brain-workspace";

const api = vi.hoisted(() => ({
  loadBrainAgents: vi.fn(),
  loadBrainRuntimes: vi.fn(),
  loadBrainRuns: vi.fn(),
  loadBrainSkills: vi.fn()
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
});
