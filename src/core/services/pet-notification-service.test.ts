import { describe, expect, it } from "vitest";
import { MemoryStore } from "../db";
import { PetNotificationService } from "./pet-notification-service";

describe("Pet product settings", () => {
  it("defaults Pet to disabled with Assistant Boy persona and auto-dismiss capture bubbles", () => {
    const store = new MemoryStore(":memory:");

    expect(store.getProductSettings()).toMatchObject({
      auto_compile_new_leads: false,
      archive_vault_path: "",
      pet_enabled: false,
      pet_persona: "assistant_boy",
      pet_capture_bubble_auto_dismiss_ms: 4000,
      pet_future_reminders_enabled: true,
      pet_future_reminder_frequency: "daily"
    });
  });
});

describe("PetNotificationService", () => {
  it("queues capture success notifications with default auto-dismiss", () => {
    const store = new MemoryStore(":memory:");
    const service = new PetNotificationService(store);

    const notification = service.enqueue({
      kind: "capture_success",
      source: "codex",
      title: "Saved to Inbox",
      body: "Codex note accepted by SPA.",
      target_kind: "lead",
      target_id: "lead-1"
    });

    expect(notification).toMatchObject({
      kind: "capture_success",
      source: "codex",
      title: "Saved to Inbox",
      target_kind: "lead",
      target_id: "lead-1",
      status: "queued",
      auto_dismiss_ms: 4000
    });
  });

  it("dedupes active notification keys", () => {
    const store = new MemoryStore(":memory:");
    const service = new PetNotificationService(store);

    const first = service.enqueue({
      kind: "capture_success",
      source: "seatalk",
      title: "Saved to Inbox",
      dedupe_key: "capture:seatalk:message-1"
    });
    const second = service.enqueue({
      kind: "capture_success",
      source: "seatalk",
      title: "Saved to Inbox",
      dedupe_key: "capture:seatalk:message-1"
    });

    expect(second.id).toBe(first.id);
    expect(service.listQueued({ limit: 10 })).toHaveLength(1);
  });

  it("marks notifications opened and removes them from queued list", () => {
    const store = new MemoryStore(":memory:");
    const service = new PetNotificationService(store);
    const notification = service.enqueue({ kind: "feature_reminder", source: "system", title: "AI Compile is ready" });

    service.mark(notification.id, "opened");

    expect(service.listQueued({ limit: 10 })).toHaveLength(0);
    expect(store.getPetNotification(notification.id)?.status).toBe("opened");
  });
});

describe("capture success notification content", () => {
  it("creates source-specific capture confirmation copy", () => {
    const store = new MemoryStore(":memory:");
    const service = new PetNotificationService(store);

    const notification = service.enqueueCaptureSuccess({
      source: "codex",
      leadId: "lead-123",
      sourceLabel: "Codex",
      destination: "Inbox"
    });

    expect(notification).toMatchObject({
      kind: "capture_success",
      source: "codex",
      title: "Saved to Inbox",
      body: "Codex sent a new Lead to SPA Inbox.",
      target_kind: "lead",
      target_id: "lead-123",
      dedupe_key: "capture:codex:lead-123"
    });
  });
});
