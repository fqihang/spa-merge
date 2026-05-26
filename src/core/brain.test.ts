import { afterEach, describe, expect, it, vi } from "vitest";
import type { BrainLlmProviderConfig } from "../shared/types";
import { defaultBrainProviderConfigs, defaultBrainPrompts, defaultBrainVisionProviderConfigs, maskApiKey, runOpenAICompatibleChatCompletion } from "./brain";

function config(overrides: Partial<BrainLlmProviderConfig> = {}): BrainLlmProviderConfig {
  return {
    provider: "custom",
    base_url: "https://llm.example/v1/",
    api_key: "sk-test-key",
    model: "test-model",
    temperature: 0.3,
    max_tokens: 99,
    enabled: true,
    ...overrides
  };
}

describe("brain defaults and OpenAI-compatible adapter", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("masks API keys for empty, short, and long values", () => {
    expect(maskApiKey("")).toBe("");
    expect(maskApiKey("  abc123  ")).toBe("****");
    expect(maskApiKey("sk-abcdefghijkl")).toBe("sk-a...ijkl");
  });

  it("defines provider and prompt defaults for supported Brain behavior", () => {
    expect(defaultBrainProviderConfigs.openai.base_url).toBe("https://api.openai.com/v1");
    expect(defaultBrainProviderConfigs.custom.model).toBe("");
    expect(defaultBrainPrompts.chat_assistant.prompt).toContain("本地知识");
    expect(defaultBrainPrompts.suggestion_scan.prompt).toContain("最多选择 3 条");
  });

  it("defines independent Vision Provider defaults for SiliconFlow Qwen models", () => {
    expect(defaultBrainVisionProviderConfigs.siliconflow).toMatchObject({
      provider: "siliconflow",
      base_url: "https://api.siliconflow.cn/v1",
      model: "Qwen/Qwen3.6-35B-A3B",
      temperature: 0,
      max_tokens: 5000,
      enabled: false
    });
    expect(defaultBrainVisionProviderConfigs.custom.model).toBe("");
    expect(defaultBrainPrompts.vision_understanding.prompt).toContain("spa_vision_understanding.v1");
  });

  it("validates provider configuration before sending requests", async () => {
    await expect(runOpenAICompatibleChatCompletion(config({ base_url: " " }), [])).rejects.toThrow("base_url");
    await expect(runOpenAICompatibleChatCompletion(config({ api_key: " " }), [])).rejects.toThrow("api_key");
    await expect(runOpenAICompatibleChatCompletion(config({ model: " " }), [])).rejects.toThrow("model");
  });

  it("sends OpenAI-compatible chat completion requests and reads assistant content", async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify({ id: "chat-1", model: "returned-model", choices: [{ message: { content: "hello" } }] }))
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await runOpenAICompatibleChatCompletion(
      config(),
      [{ role: "user", content: "Hi" }],
      { timeoutMs: 1000 }
    );

    expect(fetchMock).toHaveBeenCalledOnce();
    const firstCall = fetchMock.mock.calls[0] as [string | URL | Request, RequestInit];
    expect(firstCall[0]).toBe("https://llm.example/v1/chat/completions");
    expect(JSON.parse(firstCall[1].body as string)).toMatchObject({
      model: "test-model",
      temperature: 0.3,
      max_tokens: 99
    });
    expect(result).toMatchObject({ id: "chat-1", model: "returned-model", content: "hello" });
  });

  it("can request JSON object output with a per-call max token budget and provider extra body", async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(
        JSON.stringify({
          id: "chat-json",
          model: "returned-model",
          choices: [{ finish_reason: "stop", message: { content: "{\"ok\":true}" } }],
          usage: { completion_tokens: 12, completion_tokens_details: { reasoning_tokens: 3 } }
        })
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await runOpenAICompatibleChatCompletion(
      config({ max_tokens: 99 }),
      [{ role: "user", content: "Return JSON" }],
      { responseFormat: "json_object", maxTokens: 2048, extraBody: { enable_thinking: false } }
    );

    const firstCall = fetchMock.mock.calls[0] as [string | URL | Request, RequestInit];
    expect(JSON.parse(firstCall[1].body as string)).toMatchObject({
      max_tokens: 2048,
      response_format: { type: "json_object" },
      enable_thinking: false
    });
    expect(result).toMatchObject({
      content: "{\"ok\":true}",
      finish_reason: "stop",
      usage: { completion_tokens: 12 }
    });
  });

  it("falls back to configured model and legacy text choices when response fields are absent", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ choices: [{ text: "legacy" }] }))));

    await expect(runOpenAICompatibleChatCompletion(config(), [])).resolves.toMatchObject({
      model: "test-model",
      content: "legacy"
    });
  });

  it("returns empty raw data for non-json success responses", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("not json")));

    await expect(runOpenAICompatibleChatCompletion(config(), [])).resolves.toMatchObject({
      model: "test-model",
      content: "",
      raw: {}
    });
  });

  it("uses provider error messages when requests fail", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: { message: "bad key" } }), { status: 401 }))
    );

    await expect(runOpenAICompatibleChatCompletion(config(), [])).rejects.toThrow("bad key");
  });

  it("uses HTTP status when error payload has no provider message", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));

    await expect(runOpenAICompatibleChatCompletion(config(), [])).rejects.toThrow("OpenAI-compatible request failed: 500");
  });

  it("handles malformed choices and malformed provider errors conservatively", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ choices: [{}] }))));
    await expect(runOpenAICompatibleChatCompletion(config(), [])).resolves.toMatchObject({ content: "" });

    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: [] }), { status: 418 })));
    await expect(runOpenAICompatibleChatCompletion(config(), [])).rejects.toThrow("OpenAI-compatible request failed: 418");
  });

  it("propagates parent abort signals to the outgoing request", async () => {
    const parent = new AbortController();
    let requestSignal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            requestSignal = init?.signal as AbortSignal;
            requestSignal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
            parent.abort();
          })
      )
    );

    await expect(runOpenAICompatibleChatCompletion(config(), [], { signal: parent.signal })).rejects.toThrow("aborted");
    expect(requestSignal?.aborted).toBe(true);
  });
});
