import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryStore } from "./db";
import { TelegramIntegrationWorker } from "./telegram";

function makeTelegramStore(): { dir: string; store: MemoryStore } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-telegram-test-"));
  return { dir, store: new MemoryStore(path.join(dir, "spa.sqlite")) };
}

function telegramResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

function telegramMethod(url: string | URL | Request): string {
  return String(url).split("/").pop() ?? "";
}

describe("TelegramIntegrationWorker webhook conflict recovery", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("clears an active webhook and retries when manual sync opts into recovery", async () => {
    const { dir, store } = makeTelegramStore();
    try {
      store.updateTelegramIntegrationConfig({ bot_token: "123:test-token" });
      store.setTelegramBotIdentity({ id: 123, username: "spa_test_bot" }, "https://hooks.example/telegram");
      const methods: string[] = [];
      let getUpdatesCalls = 0;
      const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const method = telegramMethod(url);
        methods.push(method);
        if (method === "getUpdates") {
          getUpdatesCalls += 1;
          if (getUpdatesCalls === 1) {
            return telegramResponse(
              {
                ok: false,
                error_code: 409,
                description: "Conflict: can't use getUpdates method while webhook is active"
              },
              409
            );
          }
          return telegramResponse({ ok: true, result: [] });
        }
        if (method === "deleteWebhook") {
          expect(JSON.parse(String(init?.body))).toMatchObject({ drop_pending_updates: false });
          return telegramResponse({ ok: true, result: true });
        }
        return telegramResponse({ ok: false, description: `unexpected ${method}` }, 500);
      });
      vi.stubGlobal("fetch", fetchMock);

      const worker = new TelegramIntegrationWorker(store);
      const result = await worker.syncOnce({ clearWebhookOnConflict: true });

      expect(result).toMatchObject({ ok: true, updates_seen: 0, leads_created: 0, webhook_cleared: true });
      expect(methods).toEqual(["getUpdates", "deleteWebhook", "getUpdates"]);
      expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({ timeout: 0 });
      expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body))).toMatchObject({ timeout: 0 });
      expect(store.getTelegramIntegrationConfig()).toMatchObject({
        webhook_url: undefined,
        last_error: undefined
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("does not clear webhook during default background-style sync", async () => {
    const { dir, store } = makeTelegramStore();
    try {
      store.updateTelegramIntegrationConfig({ bot_token: "123:test-token" });
      store.setTelegramBotIdentity({ id: 123, username: "spa_test_bot" }, "https://hooks.example/telegram");
      const methods: string[] = [];
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string | URL | Request) => {
          const method = telegramMethod(url);
          methods.push(method);
          return telegramResponse(
            {
              ok: false,
              error_code: 409,
              description: "Conflict: can't use getUpdates method while webhook is active"
            },
            409
          );
        })
      );

      const worker = new TelegramIntegrationWorker(store);
      const result = await worker.syncOnce();

      expect(result).toMatchObject({ ok: false, error: "telegram_webhook_conflict" });
      expect(methods).toEqual(["getUpdates"]);
      expect(store.getTelegramIntegrationConfig().webhook_url).toBe("https://hooks.example/telegram");
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("preempts an active background long poll before manual sync", async () => {
    const { dir, store } = makeTelegramStore();
    try {
      store.updateTelegramIntegrationConfig({ bot_token: "123:test-token" });
      store.setTelegramBotIdentity({ id: 123, username: "spa_test_bot" });
      let releaseFirstFetch: (() => void) | undefined;
      const firstFetchStarted = new Promise<void>((resolve) => {
        releaseFirstFetch = resolve;
      });
      let getUpdatesCalls = 0;
      vi.stubGlobal(
        "fetch",
        vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
          getUpdatesCalls += 1;
          if (getUpdatesCalls === 1) {
            releaseFirstFetch?.();
            return new Promise<Response>((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () => {
                const error = new Error("The operation was aborted.");
                error.name = "AbortError";
                reject(error);
              });
            });
          }
          return telegramResponse({ ok: true, result: [] });
        })
      );

      const worker = new TelegramIntegrationWorker(store);
      const backgroundSync = worker.syncOnce();
      await firstFetchStarted;
      const manualSync = await worker.syncOnce({ clearWebhookOnConflict: true });
      const backgroundResult = await backgroundSync;

      expect(backgroundResult).toMatchObject({ ok: true, updates_seen: 0, leads_created: 0 });
      expect(manualSync).toMatchObject({ ok: true, updates_seen: 0, leads_created: 0 });
      expect(getUpdatesCalls).toBe(2);
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("retries once when manual sync sees another getUpdates poller", async () => {
    const { dir, store } = makeTelegramStore();
    try {
      store.updateTelegramIntegrationConfig({ bot_token: "123:test-token" });
      store.setTelegramBotIdentity({ id: 123, username: "spa_test_bot" });
      const methods: string[] = [];
      let getUpdatesCalls = 0;
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string | URL | Request) => {
          const method = telegramMethod(url);
          methods.push(method);
          getUpdatesCalls += 1;
          if (getUpdatesCalls === 1) {
            return telegramResponse(
              {
                ok: false,
                error_code: 409,
                description: "Conflict: terminated by other getUpdates request; make sure that only one bot instance is running"
              },
              409
            );
          }
          return telegramResponse({ ok: true, result: [] });
        })
      );

      const worker = new TelegramIntegrationWorker(store);
      const result = await worker.syncOnce({ clearWebhookOnConflict: true });

      expect(result).toMatchObject({ ok: true, updates_seen: 0, leads_created: 0 });
      expect(methods).toEqual(["getUpdates", "getUpdates"]);
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks a second local worker before it creates a Telegram getUpdates conflict", async () => {
    const { dir, store } = makeTelegramStore();
    try {
      store.updateTelegramIntegrationConfig({ bot_token: "123:test-token" });
      store.setTelegramBotIdentity({ id: 123, username: "spa_test_bot" });
      let releaseFirstFetch: (() => void) | undefined;
      const firstFetchStarted = new Promise<void>((resolve) => {
        releaseFirstFetch = resolve;
      });
      let getUpdatesCalls = 0;
      vi.stubGlobal(
        "fetch",
        vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
          getUpdatesCalls += 1;
          releaseFirstFetch?.();
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const error = new Error("The operation was aborted.");
              error.name = "AbortError";
              reject(error);
            });
          });
        })
      );

      const firstWorker = new TelegramIntegrationWorker(store);
      const secondWorker = new TelegramIntegrationWorker(store);
      const firstSync = firstWorker.syncOnce();
      await firstFetchStarted;

      const secondResult = await secondWorker.syncOnce({ clearWebhookOnConflict: true });
      firstWorker.stop();
      const firstResult = await firstSync;

      expect(secondResult).toMatchObject({ ok: false, error: "telegram_local_lock_busy" });
      expect(firstResult).toMatchObject({ ok: true, updates_seen: 0, leads_created: 0 });
      expect(getUpdatesCalls).toBe(1);
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("supports bounded trigger-style sync options for scheduled tasks", async () => {
    const { dir, store } = makeTelegramStore();
    try {
      store.updateTelegramIntegrationConfig({ bot_token: "123:test-token" });
      store.setTelegramBotIdentity({ id: 123, username: "spa_test_bot" });
      let requestBody: Record<string, unknown> | undefined;
      vi.stubGlobal(
        "fetch",
        vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
          requestBody = JSON.parse(String(init?.body));
          return telegramResponse({ ok: true, result: [] });
        })
      );

      const worker = new TelegramIntegrationWorker(store);
      const result = await worker.syncOnce({ fetchTimeoutSec: 0, updateLimit: 25 });

      expect(result).toMatchObject({ ok: true, updates_seen: 0, leads_created: 0 });
      expect(requestBody).toMatchObject({ timeout: 0, limit: 25, allowed_updates: ["message"] });
      expect(result.duration_ms).toBeGreaterThanOrEqual(0);
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("delegates enabled background cycles to the task runner", async () => {
    const { dir, store } = makeTelegramStore();
    vi.useFakeTimers();
    try {
      store.updateTelegramIntegrationConfig({ enabled: true, bot_token: "123:test-token" });
      const runSyncJob = vi.fn(async () => ({
        ok: true,
        updates_seen: 0,
        leads_created: 0,
        paired_chats: 0
      }));

      const worker = new TelegramIntegrationWorker(store, { runSyncJob });
      worker.refresh();

      expect(runSyncJob).toHaveBeenCalledTimes(1);
      expect(runSyncJob).toHaveBeenCalledWith({
        clearWebhookOnConflict: false,
        fetchTimeoutSec: 0,
        updateLimit: 25
      });
      worker.stop();
      vi.clearAllTimers();
    } finally {
      vi.useRealTimers();
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("captures photo-only messages as inbox leads", async () => {
    const { dir, store } = makeTelegramStore();
    const previousAssetDir = process.env.SPA_ASSET_DIR;
    try {
      process.env.SPA_ASSET_DIR = path.join(dir, "assets");
      store.updateTelegramIntegrationConfig({ bot_token: "123:test-token", auto_ack: false });
      store.setTelegramBotIdentity({ id: 123, username: "spa_test_bot" });
      store.pairTelegramChat({
        chat_id: "42",
        chat_type: "private",
        user_id: "42",
        display_name: "Photo Sender"
      });
      const methods: string[] = [];
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string | URL | Request) => {
          const rawUrl = String(url);
          if (rawUrl.includes("/file/bot")) {
            return new Response(Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
              status: 200,
              headers: { "Content-Type": "image/png" }
            });
          }
          const method = telegramMethod(url);
          methods.push(method);
          if (method === "getFile") {
            return telegramResponse({ ok: true, result: { file_id: "large", file_path: "photos/file_7.png", file_size: 4 } });
          }
          return telegramResponse({
            ok: true,
            result: [
              {
                update_id: 99,
                message: {
                  message_id: 7,
                  date: 1_777_000_000,
                  chat: { id: 42, type: "private" },
                  from: { id: 42, first_name: "Photo", last_name: "Sender" },
                  photo: [
                    { file_id: "small", width: 90, height: 90, file_size: 10 },
                    { file_id: "large", width: 900, height: 900, file_size: 100 }
                  ]
                }
              }
            ]
          });
        }
        )
      );

      const worker = new TelegramIntegrationWorker(store);
      const result = await worker.syncOnce({ clearWebhookOnConflict: true });
      const lead = store.listLeads({ source: "im:telegram", limit: 1 })[0];

      expect(result).toMatchObject({ ok: true, updates_seen: 1, leads_created: 1, last_update_id: 99 });
      expect(lead).toMatchObject({
        source: "im:telegram",
        raw_content: "Captured photo from telegram"
      });
      expect(lead.meta).toMatchObject({
        inbound_attachments: [{ kind: "photo" }],
        modality: "image",
        asset: {
          kind: "image",
          mime_type: "image/png",
          original_filename: "telegram-photo-7.png"
        }
      });
      expect(methods).toEqual(["getUpdates", "getFile"]);
      expect(fs.existsSync((lead.meta.asset as { path: string }).path)).toBe(true);
    } finally {
      if (previousAssetDir === undefined) {
        delete process.env.SPA_ASSET_DIR;
      } else {
        process.env.SPA_ASSET_DIR = previousAssetDir;
      }
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("captures paired private messages even when Telegram payload is not text or known media", async () => {
    const { dir, store } = makeTelegramStore();
    try {
      store.updateTelegramIntegrationConfig({ bot_token: "123:test-token", auto_ack: false });
      store.setTelegramBotIdentity({ id: 123, username: "spa_test_bot" });
      store.pairTelegramChat({
        chat_id: "42",
        chat_type: "private",
        user_id: "42",
        display_name: "Mobile Sender"
      });
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          telegramResponse({
            ok: true,
            result: [
              {
                update_id: 100,
                message: {
                  message_id: 8,
                  date: 1_777_000_100,
                  chat: { id: 42, type: "private" },
                  from: { id: 42, first_name: "Mobile", last_name: "Sender" },
                  contact: { phone_number: "+10000000000", first_name: "Someone" }
                }
              }
            ]
          })
        )
      );

      const worker = new TelegramIntegrationWorker(store);
      const result = await worker.syncOnce({ clearWebhookOnConflict: true });
      const lead = store.listLeads({ source: "im:telegram", limit: 1 })[0];

      expect(result).toMatchObject({ ok: true, updates_seen: 1, leads_created: 1, last_update_id: 100 });
      expect(lead).toMatchObject({
        source: "im:telegram",
        raw_content: "Captured message from telegram"
      });
      expect(lead.meta).toMatchObject({
        inbound_source_type: "telegram",
        inbound_source_id: "100"
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
