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
        max_tokens?: number;
        response_format?: { type?: string };
        messages: Array<{ content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }>;
      };
      const userContent = requestBody.messages[1]?.content;

      expect(requestBody.max_tokens).toBe(2048);
      expect(requestBody.response_format).toEqual({ type: "json_object" });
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

  it("records DeepSeek JSON-mode truncation separately from invalid JSON", async () => {
    const { dir, store } = makeStore();
    try {
      store.updateBrainConfig({
        deepseek: {
          base_url: "https://api.deepseek.test/v1",
          api_key: "test-key",
          model: "deepseek-v4-pro",
          enabled: true
        }
      });

      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          openAIResponse(
            {},
            {
              rawContent: "",
              finishReason: "length",
              usage: {
                completion_tokens: 1200,
                completion_tokens_details: { reasoning_tokens: 1200 }
              }
            }
          )
        )
      );

      const lead = store.createLead({
        source: "manual",
        content: "Run Triage should compile this signal into an idea.",
        summary: "Run Triage DeepSeek probe"
      });

      const updated = await new AiCompileService(store).prepareLeadDistributionCompile(lead.id);

      expect(updated?.meta.lead_distribution_compile).toMatchObject({
        source: "llm",
        provider: "deepseek",
        model: "vision-test",
        reason: "llm_output_truncated",
        finish_reason: "length",
        output_content_length: 0,
        completion_tokens: 1200,
        reasoning_tokens: 1200,
        raw_response: ""
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
