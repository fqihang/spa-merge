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
});
