import os from "node:os";
import path from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MemoryStore } from "./db";

describe("product settings", () => {
  let tempDir: string;
  let store: MemoryStore;

  beforeEach(() => {
    tempDir = mkdtempSync(path.join(os.tmpdir(), "spa-product-settings-"));
    store = new MemoryStore(path.join(tempDir, "spa.db"));
  });

  afterEach(() => {
    store.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("defaults Merge Portal to the local development host", () => {
    expect(store.getProductSettings()).toMatchObject({
      merge_portal_origin: "http://127.0.0.1:5174"
    });
  });

  it("persists a launch Merge Portal origin from Settings", () => {
    const updated = store.updateProductSettings({
      merge_portal_origin: "merge-portal.example.com"
    } as Partial<ReturnType<MemoryStore["getProductSettings"]>>);

    expect(updated.merge_portal_origin).toBe("https://merge-portal.example.com");
    expect(store.getProductSettings().merge_portal_origin).toBe("https://merge-portal.example.com");
  });
});
