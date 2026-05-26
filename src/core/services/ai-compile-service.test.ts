import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryStore } from "../db";
import { AiCompileService } from "./ai-compile-service";

function makeStore(): { dir: string; store: MemoryStore } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-ai-compile-test-"));
  return { dir, store: new MemoryStore(path.join(dir, "spa.sqlite")) };
}

function openAIResponse(
  content: unknown,
  options: { finishReason?: string; usage?: Record<string, unknown>; rawContent?: string } = {}
): Response {
  return new Response(
    JSON.stringify({
      id: "chatcmpl-test",
      model: "vision-test",
      choices: [{ message: { content: options.rawContent ?? JSON.stringify(content) }, finish_reason: options.finishReason ?? "stop" }],
      usage: options.usage
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" }
    }
  );
}

function siliconFlowResponse(content: unknown): Response {
  return new Response(
    JSON.stringify({
      id: "vision-test",
      model: "Qwen/Qwen3.6-35B-A3B",
      choices: [{ finish_reason: "stop", message: { content: JSON.stringify(content) } }],
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 }
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" }
    }
  );
}

function imageLead(store: MemoryStore, dir: string) {
  const imagePath = path.join(dir, "telegram-photo.png");
  fs.writeFileSync(imagePath, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=", "base64"));
  return store.createLead({
    source: "im:telegram",
    content: "Captured photo from telegram",
    summary: "Captured photo from telegram",
    meta: {
      modality: "image",
      asset: {
        kind: "image",
        stored_filename: "telegram-photo.png",
        relative_path: "2026/05/26/telegram-photo.png",
        path: imagePath,
        mime_type: "image/png",
        byte_size: fs.statSync(imagePath).size,
        sha256: "test",
        original_filename: "telegram-photo.png",
        captured_at: "2026-05-26T00:00:00.000Z"
      }
    }
  });
}

describe("AiCompileService image lead distribution", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("uses SiliconFlow Vision Provider before text compile for image leads", async () => {
    const { dir, store } = makeStore();
    try {
      store.updateBrainVisionConfig({
        siliconflow: {
          base_url: "https://vision.test/v1",
          api_key: "vision-key",
          model: "Qwen/Qwen3.6-35B-A3B",
          enabled: true
        }
      });
      store.updateBrainConfig({
        deepseek: {
          base_url: "https://text.test/v1",
          api_key: "text-key",
          model: "deepseek-chat",
          enabled: true
        }
      });

      const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        if (body.model === "Qwen/Qwen3.6-35B-A3B") {
          return siliconFlowResponse({
            schema_version: "spa_vision_understanding.v1",
            source_modality: "image",
            visual_description: "Screenshot shows a payment error modal.",
            ocr_text: ["Payment failed"],
            ui_or_scene_type: "mobile app screenshot",
            visible_entities: ["error modal", "payment button"],
            visible_evidence: ["The modal title reads Payment failed."],
            work_relevance: "This is a negative payment UX case.",
            uncertainty: [],
            recommended_target_hint: "badcase"
          });
        }
        return openAIResponse({
          target_type: "badcase",
          title: "Payment failed modal",
          description: "Screenshot shows a payment error modal.",
          problem: "The payment flow blocks the user.",
          question: "",
          answer: "Investigate payment failure copy and retry path.",
          knowledge_tags: ["payment", "badcase"],
          classification_tags: [],
          reason: "Vision packet shows a negative payment case."
        });
      });
      vi.stubGlobal("fetch", fetchMock);

      const lead = imageLead(store, dir);
      const updated = await new AiCompileService(store).prepareLeadDistributionCompile(lead.id);

      expect(fetchMock).toHaveBeenCalledTimes(2);
      const visionBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
      expect(fetchMock.mock.calls[0]?.[0]).toBe("https://vision.test/v1/chat/completions");
      expect(visionBody).toMatchObject({
        model: "Qwen/Qwen3.6-35B-A3B",
        enable_thinking: false,
        response_format: { type: "json_object" }
      });
      expect(visionBody.messages[1].content[0]).toMatchObject({ type: "image_url" });

      const textBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
      expect(fetchMock.mock.calls[1]?.[0]).toBe("https://text.test/v1/chat/completions");
      expect(JSON.stringify(textBody.messages)).toContain("spa_vision_understanding.v1");
      expect(JSON.stringify(textBody.messages)).not.toContain("\"image_url\"");

      expect(updated?.meta.vision_understanding).toMatchObject({
        provider: "siliconflow",
        model: "Qwen/Qwen3.6-35B-A3B",
        visual_description: "Screenshot shows a payment error modal."
      });
      expect(updated?.meta.lead_distribution_compile).toMatchObject({
        provider: "deepseek",
        model: "vision-test",
        target_type: "badcase"
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps image Leads retryable when Vision Provider is missing", async () => {
    const { dir, store } = makeStore();
    try {
      store.updateBrainConfig({
        deepseek: {
          base_url: "https://text.test/v1",
          api_key: "text-key",
          model: "deepseek-chat",
          enabled: true
        }
      });
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      const lead = imageLead(store, dir);
      const updated = await new AiCompileService(store).prepareLeadDistributionCompile(lead.id);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(updated?.status).toBe("inbox");
      expect(updated?.meta.compile_failed).toMatchObject({
        retryable: true,
        stage: "understand",
        reason: "missing_vision_provider"
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("AiCompileService lean lead distribution", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("stores a lean artifact and compact trace from lead distribution compile", async () => {
    const { dir, store } = makeStore();
    try {
      store.updateBrainConfig({
        openai: {
          base_url: "https://brain.test/v1",
          api_key: "test-key",
          model: "lean-test",
          enabled: true
        }
      });
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          openAIResponse({
            target_type: "badcase",
            title: "Checkout disabled",
            lean_artifact: {
              type: "badcase",
              title: "Checkout disabled",
              sections: [
                { key: "what_happened", label: "What happened", value: "Checkout CTA is disabled in the screenshot." },
                { key: "why_it_matters", label: "Why it matters", value: "The user cannot continue payment." },
                { key: "lesson_or_next_action", label: "Lesson or next action", value: "Check eligibility and error copy." }
              ],
              topic_names: ["Checkout"],
              reason: "Negative product case with clear user impact."
            },
            compile_trace: {
              stages: [
                { stage: "normalize", status: "ok", summary: "Image lead normalized." },
                { stage: "understand", status: "ok", summary: "Screenshot indicates blocked checkout." },
                { stage: "route_transform", status: "ok", summary: "Routed to badcase." },
                { stage: "materialize", status: "ok", summary: "Ready to create one badcase artifact." }
              ]
            },
            knowledge_tags: ["badcase", "checkout"],
            classification_tags: ["Checkout"],
            reason: "Negative case"
          })
        )
      );

      const lead = store.createLead({
        source: "clipboard",
        content: "Screenshot",
        summary: "Screenshot",
        meta: { requested_target_type: "badcase" }
      });

      const updated = await new AiCompileService(store).prepareLeadDistributionCompile(lead.id);
      const requestBody = JSON.parse(String((globalThis.fetch as unknown as { mock: { calls: Array<[unknown, RequestInit]> } }).mock.calls[0]?.[1]?.body));

      expect(updated?.meta.requested_target_type).toBe("badcase");
      expect(requestBody).toMatchObject({
        response_format: { type: "json_object" },
        max_tokens: 2048
      });
      expect(updated?.meta.lead_distribution_compile).toMatchObject({
        source: "llm",
        target_type: "badcase",
        lean_artifact: {
          type: "badcase",
          title: "Checkout disabled"
        },
        compile_trace: {
          version: "inbox-compile-v1",
          stages: expect.arrayContaining([expect.objectContaining({ stage: "normalize", status: "ok" })])
        }
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("records truncated JSON-mode responses as output truncation diagnostics", async () => {
    const { dir, store } = makeStore();
    try {
      store.updateBrainConfig({
        deepseek: {
          base_url: "https://brain.test/v1",
          api_key: "test-key",
          model: "deepseek-v4-pro",
          max_tokens: 1200,
          enabled: true
        }
      });
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          new Response(
            JSON.stringify({
              id: "chatcmpl-truncated",
              model: "deepseek-v4-pro",
              choices: [{ finish_reason: "length", message: { content: "", reasoning_content: "reasoning consumed the budget" } }],
              usage: {
                completion_tokens: 1200,
                completion_tokens_details: { reasoning_tokens: 1200 }
              }
            })
          )
        )
      );

      const lead = store.createLead({
        source: "manual",
        content: "Runtime selection should warn when Codex CLI is unavailable.",
        summary: "Runtime selection should warn"
      });

      const updated = await new AiCompileService(store).prepareLeadDistributionCompile(lead.id);
      const compileFailed = updated?.meta.compile_failed as Record<string, unknown> | undefined;
      const compile = updated?.meta.lead_distribution_compile as Record<string, unknown> | undefined;

      expect(compileFailed).toMatchObject({
        retryable: true,
        stage: "route_transform",
        reason: "llm_output_truncated",
        provider: "deepseek",
        model: "deepseek-v4-pro",
        finish_reason: "length",
        output_content_length: 0,
        reasoning_tokens: 1200
      });
      expect(compile).toMatchObject({
        reason: "llm_output_truncated",
        finish_reason: "length",
        output_content_length: 0,
        reasoning_tokens: 1200
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps provider failures retryable on the lead", async () => {
    const { dir, store } = makeStore();
    try {
      const lead = store.createLead({
        source: "clipboard",
        content: "A lead that needs compile",
        summary: "A lead that needs compile"
      });

      const updated = await new AiCompileService(store).prepareLeadDistributionCompile(lead.id);

      expect(updated?.status).toBe("inbox");
      expect(updated?.meta.compile_failed).toMatchObject({
        retryable: true,
        stage: "route_transform",
        reason: "provider_not_configured"
      });
      expect(updated?.meta.requested_target_type).toBeUndefined();
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("records ActionRun state for lead distribution compile failures", async () => {
    const { dir, store } = makeStore();
    try {
      store.updateBrainConfig({
        openai: {
          base_url: "https://brain.test/v1",
          api_key: "",
          model: "vision-test",
          enabled: true
        }
      });
      const lead = store.createLead({
        source: "manual",
        content: "Runtime selection should warn when Codex CLI is unavailable.",
        summary: "Runtime selection should warn"
      });
      const service = new AiCompileService(store);

      await service.prepareLeadDistributionCompile(lead.id);

      const runs = store.listActionRuns({ action_key: "lead.compile", target_ref: `lead:${lead.id}` });
      expect(runs[0]).toMatchObject({
        agent_id: "inbox-compile-agent",
        status: "failed"
      });
      expect(runs[0]?.compact_trace.join(" ")).toContain("technical failure");
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
