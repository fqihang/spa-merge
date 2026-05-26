import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "../db";
import { ArchiveService } from "./archive-service";

let currentStore: MemoryStore | undefined;
let currentDir: string | undefined;

function makeStore(): MemoryStore {
  currentDir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-archive-test-"));
  currentStore = new MemoryStore(path.join(currentDir, "spa.sqlite"));
  return currentStore;
}

afterEach(() => {
  currentStore?.close();
  if (currentDir) fs.rmSync(currentDir, { recursive: true, force: true });
  currentStore = undefined;
  currentDir = undefined;
});

describe("ArchiveService", () => {
  it("exports a lead to the configured Markdown vault and stores adjacent assets", async () => {
    const store = makeStore();
    const vaultPath = path.join(currentDir as string, "ArchiveVault");
    const assetPath = path.join(currentDir as string, "evidence.txt");
    fs.writeFileSync(assetPath, "source attachment", "utf8");
    store.updateProductSettings({ archive_vault_path: vaultPath });

    const lead = store.createLead({
      content: "Checkout timeout from SeaTalk discussion.",
      source: "im:seatalk",
      summary: "Checkout timeout",
      knowledge_tags: ["badcase"],
      meta: {
        attachments: [{ filename: "evidence.txt", local_path: assetPath }]
      }
    });

    const result = await new ArchiveService(store).archiveObject({ object_type: "lead", object_id: lead.id });

    expect(store.getLead(lead.id)?.status).toBe("archived");
    expect(fs.existsSync(result.record.archive_path)).toBe(true);
    expect(result.record.relative_path).toMatch(/\.md$/);
    expect(result.asset_paths).toHaveLength(1);
    expect(fs.readFileSync(result.asset_paths[0], "utf8")).toBe("source attachment");

    const markdown = fs.readFileSync(result.record.archive_path, "utf8");
    expect(markdown).toContain("spa_type: \"lead\"");
    expect(markdown).toContain("# Checkout timeout");
    expect(markdown).toContain("Checkout timeout from SeaTalk discussion.");
    expect(markdown).toContain("assets/");
  });

  it("requires a vault path before archiving", async () => {
    const store = makeStore();
    const lead = store.createLead({ content: "Needs archive", source: "manual" });

    await expect(new ArchiveService(store).archiveObject({ object_type: "lead", object_id: lead.id })).rejects.toThrow(
      "Archive vault path is not configured."
    );
  });
});
