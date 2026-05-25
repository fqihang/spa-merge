import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "./db";
import { ObsidianIntegrationWorker } from "./obsidian";

const tempRoots: string[] = [];

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

describe("ObsidianIntegrationWorker", () => {
  it("seeds an existing vault without importing old notes by default", async () => {
    const { store, vaultPath, cleanup } = createFixture();
    try {
      fs.writeFileSync(path.join(vaultPath, "existing.md"), "# Existing\n\nOld note", "utf8");
      store.updateObsidianIntegrationConfig({
        enabled: true,
        vault_path: vaultPath,
        import_existing: false
      });

      const worker = new ObsidianIntegrationWorker(store);
      const seeded = await worker.syncOnce();
      expect(seeded.seeded).toBe(true);
      expect(seeded.leads_created).toBe(0);
      expect(store.listLeads({ source: "inbound:obsidian" })).toHaveLength(0);

      const filePath = path.join(vaultPath, "existing.md");
      const future = new Date(Date.now() + 5_000);
      fs.utimesSync(filePath, future, future);
      const imported = await worker.syncOnce();
      expect(imported.leads_created).toBe(1);
      expect(store.listLeads({ source: "inbound:obsidian" })).toHaveLength(1);
    } finally {
      cleanup();
    }
  });

  it("imports existing markdown notes when backfill is explicitly enabled", async () => {
    const { store, vaultPath, cleanup } = createFixture();
    try {
      fs.mkdirSync(path.join(vaultPath, "notes"), { recursive: true });
      fs.writeFileSync(path.join(vaultPath, "notes", "case.md"), "# Case Study\n\nA useful case.", "utf8");
      store.updateObsidianIntegrationConfig({
        enabled: true,
        vault_path: vaultPath,
        import_existing: true
      });

      const worker = new ObsidianIntegrationWorker(store);
      const result = await worker.syncOnce();
      const leads = store.listLeads({ source: "inbound:obsidian" });
      expect(result.ok).toBe(true);
      expect(result.leads_created).toBe(1);
      expect(leads).toHaveLength(1);
      expect(leads[0]?.raw_content).toContain("Path: notes/case.md");
    } finally {
      cleanup();
    }
  });
});

function createFixture(): { store: MemoryStore; vaultPath: string; cleanup: () => void } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "spa-obsidian-"));
  tempRoots.push(root);
  const vaultPath = path.join(root, "vault");
  fs.mkdirSync(vaultPath, { recursive: true });
  const store = new MemoryStore(path.join(root, "memory.sqlite"));
  return {
    store,
    vaultPath,
    cleanup: () => store.close()
  };
}
