import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "../db";
import { ArtifactService } from "./artifact-service";
import type { AiCompileService } from "./ai-compile-service";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;

function makeStore(): MemoryStore {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-artifact-service-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  return currentStore;
}

afterEach(() => {
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentStore = undefined;
  currentDir = undefined;
});

describe("ArtifactService.processLead", () => {
  it("materializes one lean artifact and marks the lead materialized", async () => {
    const store = makeStore();
    const lead = store.createLead({
      source: "clipboard",
      content: "Checkout CTA is disabled in a screenshot.",
      summary: "Checkout CTA disabled"
    });
    const ai = {
      prepareLeadDistributionCompile: async () =>
        store.updateLead(lead.id, {
          meta: {
            requested_target_type: "badcase",
            lead_distribution_compile: {
              target_type: "badcase",
              lean_artifact: {
                type: "badcase",
                title: "Checkout CTA disabled",
                sections: [
                  { key: "what_happened", label: "What happened", value: "Checkout CTA is disabled." },
                  { key: "why_it_matters", label: "Why it matters", value: "The user cannot pay." },
                  { key: "lesson_or_next_action", label: "Lesson or next action", value: "Review eligibility state." }
                ],
                topic_names: ["Checkout"],
                reason: "Clear negative case."
              },
              compile_trace: {
                version: "inbox-compile-v1",
                generated_at: "2026-05-25T00:00:00.000Z",
                stages: [{ stage: "route_transform", status: "ok", summary: "badcase" }]
              }
            }
          }
        }),
      compileThreadForType: async (threadId: string) => {
        const thread = store.getThread(threadId);
        if (!thread) throw new Error(`thread not found: ${threadId}`);
        return thread;
      },
      isImageLead: () => false,
      isGenericThreadTitle: () => false
    } as unknown as AiCompileService;

    const result = await new ArtifactService(store, ai).processLead(lead.id);

    expect(result.lead.status).toBe("materialized");
    expect(result.threads).toHaveLength(1);
    expect(result.threads[0]).toMatchObject({
      type: "badcase",
      title: "Checkout CTA disabled",
      description: "Checkout CTA is disabled.",
      problem: "The user cannot pay.",
      answer: "Review eligibility state.",
      meta: {
        lean_artifact: { type: "badcase" },
        compile_trace: { version: "inbox-compile-v1" }
      }
    });
  });

  it("does not create artifacts when lead compile failed technically", async () => {
    const store = makeStore();
    const lead = store.createLead({
      source: "clipboard",
      content: "Needs model",
      summary: "Needs model"
    });
    const ai = {
      prepareLeadDistributionCompile: async () =>
        store.updateLead(lead.id, {
          meta: {
            compile_failed: {
              retryable: true,
              stage: "route_transform",
              reason: "provider_not_configured"
            }
          }
        })
    } as unknown as AiCompileService;

    const result = await new ArtifactService(store, ai).processLead(lead.id);

    expect(result.lead.status).toBe("inbox");
    expect(result.threads).toHaveLength(0);
    expect(store.listThreads({ lead_id: lead.id })).toHaveLength(0);
  });
});
