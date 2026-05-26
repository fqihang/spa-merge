import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import { AgentWorkspace } from "./agent-workspace";

const api = vi.hoisted(() => ({
  acceptMergePortalPair: vi.fn(),
  createQQBotPairingCode: vi.fn(),
  createSeaTalkSubscription: vi.fn(),
  createTelegramPairingCode: vi.fn(),
  deleteSeaTalkSubscription: vi.fn(),
  loadObsidianConfig: vi.fn(),
  loadObsidianStatus: vi.fn(),
  loadProductSettings: vi.fn(),
  loadQQBotConfig: vi.fn(),
  loadQQBotStatus: vi.fn(),
  loadSeaTalkLaterConfig: vi.fn(),
  loadSeaTalkLaterStatus: vi.fn(),
  loadSeaTalkSubscriptions: vi.fn(),
  loadTelegramConfig: vi.fn(),
  loadTelegramStatus: vi.fn(),
  previewMergePortalPair: vi.fn(),
  sendChatMessage: vi.fn(),
  syncObsidianNow: vi.fn(),
  syncQQBotRelayNow: vi.fn(),
  syncSeaTalkGroupNow: vi.fn(),
  syncSeaTalkLaterNow: vi.fn(),
  syncTelegramNow: vi.fn(),
  testQQBotConfig: vi.fn(),
  testTelegramConfig: vi.fn(),
  updateObsidianConfig: vi.fn(),
  updateProductSettings: vi.fn(),
  updateQQBotConfig: vi.fn(),
  updateSeaTalkLaterConfig: vi.fn(),
  updateSeaTalkSubscription: vi.fn(),
  updateTelegramConfig: vi.fn()
}));

vi.mock("../../api", () => api);

function renderIntegrations() {
  return render(
    <AgentWorkspace
      activeTab="integrations"
      entries={[]}
      leads={[]}
      projects={[]}
      suggestions={[]}
      threads={[]}
      onOpenTarget={vi.fn()}
      onSelectTab={vi.fn()}
      t={createTranslator("en")}
    />
  );
}

describe("AgentWorkspace integrations settings", () => {
  beforeEach(() => {
    api.loadObsidianConfig.mockResolvedValue({ enabled: false, vault_path: "", poll_interval_ms: 60_000, import_existing: false, configured: false });
    api.loadObsidianStatus.mockResolvedValue({ detected: false, running: false });
    api.loadTelegramConfig.mockResolvedValue({ enabled: false, bot_token: "", poll_interval_ms: 60_000, long_poll_timeout_sec: 20, auto_ack: false, configured: false });
    api.loadTelegramStatus.mockResolvedValue({ running: false, configured: false });
    api.loadQQBotConfig.mockResolvedValue({
      enabled: false,
      mode: "polling",
      app_id: "",
      app_secret: "",
      event_secret: "",
      relay_base_url: "",
      relay_route_key: "",
      relay_pull_secret: "",
      relay_poll_interval_ms: 60_000,
      sandbox: true,
      auto_ack: false,
      require_pairing: true,
      configured: false,
      relay_configured: false,
      developer_configured: false
    });
    api.loadQQBotStatus.mockResolvedValue({ running: false, configured: false });
    api.loadSeaTalkLaterConfig.mockResolvedValue({ enabled: false, poll_interval_ms: 60_000, auto_ack: false, configured: false });
    api.loadSeaTalkLaterStatus.mockResolvedValue({ running: false, configured: false });
    api.loadSeaTalkSubscriptions.mockResolvedValue([]);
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
    api.updateProductSettings.mockResolvedValue({
      auto_compile_new_leads: false,
      archive_vault_path: "",
      merge_portal_origin: "https://merge-portal.example.com",
      pet_enabled: false,
      pet_persona: "assistant_boy",
      pet_capture_bubble_auto_dismiss_ms: 4000,
      pet_future_reminders_enabled: true,
      pet_future_reminder_frequency: "daily"
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("lets Settings save the Merge Portal origin used by pair and metrics APIs", async () => {
    const user = userEvent.setup();
    renderIntegrations();

    await user.click(await screen.findByRole("button", { name: /Merge Portal/i }));
    const originInput = await screen.findByLabelText("Portal Domain");

    expect((originInput as HTMLInputElement).value).toBe("http://127.0.0.1:5174");

    await user.clear(originInput);
    await user.type(originInput, "merge-portal.example.com");
    await user.click(screen.getByRole("button", { name: /Save Portal Domain/i }));

    await waitFor(() => {
      expect(api.updateProductSettings).toHaveBeenCalledWith({ merge_portal_origin: "merge-portal.example.com" });
    });
    expect(await screen.findByDisplayValue("https://merge-portal.example.com")).toBeTruthy();
  });
});
