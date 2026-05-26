import type { MemoryStore } from "../db";
import type { PetNotification, PetNotificationInput } from "../../shared/types";

export class PetNotificationService {
  constructor(private readonly store: MemoryStore) {}

  enqueue(input: PetNotificationInput): PetNotification {
    return this.store.createPetNotification(input);
  }

  enqueueCaptureSuccess(input: {
    source: PetNotificationInput["source"];
    leadId: string;
    sourceLabel: string;
    destination?: string;
  }): PetNotification {
    const destination = input.destination ?? "Inbox";
    return this.enqueue({
      kind: "capture_success",
      source: input.source,
      title: `Saved to ${destination}`,
      body: `${input.sourceLabel} sent a new Lead to SPA ${destination}.`,
      target_kind: "lead",
      target_id: input.leadId,
      action: "open",
      dedupe_key: `capture:${input.source}:${input.leadId}`
    });
  }

  listQueued(input: { after?: string; limit?: number } = {}): PetNotification[] {
    return this.store.listPetNotifications({ status: "queued", ...input });
  }

  mark(id: string, status: Extract<PetNotification["status"], "shown" | "dismissed" | "opened">): PetNotification {
    return this.store.markPetNotification(id, status);
  }
}
