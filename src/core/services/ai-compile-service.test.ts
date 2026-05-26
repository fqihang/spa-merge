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

function openAIResponse(content: unknown): Response {
  return new Response(
    JSON.stringify({
      id: "chatcmpl-test",
      model: "vision-test",
      choices: [{ message: { content: JSON.stringify(content) } }]
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" }
    }
  );
}

describe("AiCompileService image lead distribution", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("sends local image data to Brain and stores visual understanding for thread creation", async () => {
    const { dir, store } = makeStore();
    try {
      const imagePath = path.join(dir, "telegram-photo.png");
      fs.writeFileSync(imagePath, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=", "base64"));

      store.updateBrainConfig({
        openai: {
          base_url: "https://brain.test/v1",
          api_key: "test-key",
          model: "vision-test",
          enabled: true
        }
      });

      const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
        openAIResponse({
          target_type: "follow_up",
          title: "",
          description: "",
          visual_description: "截图显示一段移动端 IM 对话和两张产品界面照片，用户希望把它保存到 SPA 作为后续处理素材。",
          business_meaning: "这类图片 Lead 需要先被视觉理解，再整理成可 follow up 的待处理资料。",
          problem: "",
          question: "需要确认图片中的产品界面问题或结论是否要沉淀到某个 Topic。",
          answer: "打开图片细看并补充业务上下文。",
          knowledge_tags: ["image", "telegram"],
          classification_tags: [],
          reason: "图片内容更像待处理资料，先进入 follow-up。"
        })
      );
      vi.stubGlobal("fetch", fetchMock);

      const lead = store.createLead({
        source: "im:telegram",
        content: "Captured photo from telegram",
        summary: "Captured photo from telegram",
        meta: {
          modality: "image",
          requested_target_type: "follow_up",
          asset: {
            kind: "image",
            stored_filename: "telegram-photo.png",
            relative_path: "2026/05/23/telegram-photo.png",
            path: imagePath,
            mime_type: "image/png",
            byte_size: fs.statSync(imagePath).size,
            sha256: "test",
            original_filename: "telegram-photo.png",
            captured_at: "2026-05-23T00:00:00.000Z"
          }
        }
      });

      const updated = await new AiCompileService(store).prepareLeadDistributionCompile(lead.id);
      const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
        messages: Array<{ content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }>;
      };
      const userContent = requestBody.messages[1]?.content;

      expect(Array.isArray(userContent)).toBe(true);
      expect(userContent).toEqual(expect.arrayContaining([expect.objectContaining({ type: "image_url" })]));
      expect(JSON.stringify(userContent)).toContain("image_lead_instruction");

      expect(updated?.summary).toContain("截图显示一段移动端 IM 对话");
      expect(updated?.meta.requested_target_type).toBe("follow_up");
      expect(updated?.meta.lead_distribution_compile).toMatchObject({
        visual_description: "截图显示一段移动端 IM 对话和两张产品界面照片，用户希望把它保存到 SPA 作为后续处理素材。",
        description: "截图显示一段移动端 IM 对话和两张产品界面照片，用户希望把它保存到 SPA 作为后续处理素材。"
      });

      const processed = store.processLead(lead.id);
      expect(processed.threads[0]).toMatchObject({
        type: "follow_up",
        description: "截图显示一段移动端 IM 对话和两张产品界面照片，用户希望把它保存到 SPA 作为后续处理素材。"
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

      expect(updated?.meta.requested_target_type).toBe("badcase");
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
        source: "im:telegram",
        content: "Captured photo from telegram",
        summary: "Captured photo from telegram",
        meta: { modality: "image" }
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
