import type { CaptureCenterSummary, CaptureSourceSummary } from "../../shared/types";
import type { MemoryStore } from "../db";

export function buildCaptureCenterSummary(store: MemoryStore): CaptureCenterSummary {
  const settings = store.getProductSettings();
  const telegram = store.getTelegramIntegrationConfig();
  const seatalkLater = store.getSeaTalkLaterIntegrationConfig();
  const seatalkGroups = store.listSeaTalkSubscriptions("group");
  const seatalkGroupsEnabled = seatalkGroups.some((group) => group.enabled);
  const seatalkSelfChatReady = Boolean(seatalkLater.self_chat_enabled && seatalkLater.self_chat_conversation_id);
  const seatalkEnabled = seatalkLater.enabled || seatalkGroupsEnabled || seatalkSelfChatReady;
  const seatalkConfigured = Boolean(seatalkLater.seatalk_dir || seatalkGroups.length > 0 || seatalkSelfChatReady);
  const seatalkLastError = seatalkLater.last_error ?? seatalkLater.self_chat_last_error;

  const sources: CaptureSourceSummary[] = [
    {
      id: "agent",
      name: "Agent Capture",
      roadmap_order: 1,
      input_mode: "push_first",
      default_route: "inbox_first",
      auto_compile: settings.auto_compile_new_leads,
      status: "ready",
      enabled: true,
      configured: true
    },
    {
      id: "seatalk",
      name: "SeaTalk",
      roadmap_order: 2,
      input_mode: "mixed",
      default_route: "digest_first",
      auto_compile: settings.auto_compile_new_leads,
      status: seatalkLastError ? "error" : seatalkLater.last_warning ? "warning" : seatalkEnabled ? "ready" : "setup",
      enabled: seatalkEnabled,
      configured: seatalkConfigured,
      last_run_at: seatalkLater.last_sync_at ?? seatalkLater.self_chat_last_event_at,
      last_success_at: seatalkLater.last_success_at ?? seatalkLater.self_chat_last_event_at,
      last_error: seatalkLastError,
      last_warning: seatalkLater.last_warning,
      recent_created_count: seatalkLater.last_created_count
    },
    {
      id: "clipboard",
      name: "Clipboard",
      roadmap_order: 3,
      input_mode: "push_first",
      default_route: "inbox_first",
      auto_compile: settings.auto_compile_new_leads,
      status: "ready",
      enabled: true,
      configured: true
    },
    {
      id: "merge_portal",
      name: "Merge Portal",
      roadmap_order: 4,
      input_mode: "mixed",
      default_route: "attach_back",
      auto_compile: false,
      status: "setup",
      enabled: false,
      configured: false
    },
    {
      id: "telegram",
      name: "Telegram",
      roadmap_order: 5,
      input_mode: "pull_scan",
      default_route: "inbox_first",
      auto_compile: settings.auto_compile_new_leads,
      status: telegram.configured && telegram.enabled ? "ready" : telegram.configured ? "disabled" : "setup",
      enabled: telegram.enabled,
      configured: telegram.configured,
      last_run_at: telegram.last_sync_at,
      last_error: telegram.last_error
    }
  ];

  return {
    sources,
    recent_runs: store.listTaskJobs({ limit: 25 })
  };
}
