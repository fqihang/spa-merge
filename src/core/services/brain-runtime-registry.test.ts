import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MemoryStore } from "../db";
import { BrainRuntimeRegistry } from "./brain-runtime-registry";

function makeStore(): { dir: string; store: MemoryStore } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-brain-runtime-test-"));
  return { dir, store: new MemoryStore(path.join(dir, "spa.sqlite")) };
}

describe("BrainRuntimeRegistry", () => {
  it("exposes SPA local runtime and configured provider runtime", async () => {
    const { dir, store } = makeStore();
    try {
      store.updateBrainConfig({
        openai: { base_url: "https://api.openai.com/v1", model: "gpt-5-mini", api_key: "sk-test", enabled: true }
      });
      const registry = new BrainRuntimeRegistry(store, {
        now: () => "2026-05-25T00:00:00.000Z",
        runCommand: async () => ({ ok: false, stdout: "", stderr: "", code: 127 }),
        appExists: () => false
      });
      const runtimes = await registry.scan();
      expect(runtimes.map((runtime) => runtime.id)).toEqual(expect.arrayContaining(["runtime.spa-local", "runtime.provider.openai"]));
      expect(runtimes.find((runtime) => runtime.id === "runtime.provider.openai")).toMatchObject({
        health: "online",
        provider: "openai"
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("marks CLI runtime online when the command responds", async () => {
    const { dir, store } = makeStore();
    try {
      const registry = new BrainRuntimeRegistry(store, {
        now: () => "2026-05-25T00:00:00.000Z",
        runCommand: async (command) => ({ ok: command === "claude", stdout: "1.2.3", stderr: "", code: command === "claude" ? 0 : 127 }),
        appExists: () => false
      });
      const runtimes = await registry.scan();
      expect(runtimes.find((runtime) => runtime.id === "runtime.desktop.claude")).toMatchObject({
        health: "online",
        version: "1.2.3",
        detectionSource: "cli"
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("marks app-only runtime as not configured", async () => {
    const { dir, store } = makeStore();
    try {
      const registry = new BrainRuntimeRegistry(store, {
        now: () => "2026-05-25T00:00:00.000Z",
        runCommand: async () => ({ ok: false, stdout: "", stderr: "", code: 127 }),
        appExists: (name) => name === "Cursor"
      });
      const runtimes = await registry.scan();
      expect(runtimes.find((runtime) => runtime.id === "runtime.desktop.cursor")).toMatchObject({
        health: "not_configured",
        errorCode: "cli_not_found"
      });
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
