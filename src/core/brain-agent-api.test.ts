import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type {
  BrainAgentProfilesResponse,
  BrainConfigResponse,
  BrainRunsResponse,
  BrainRuntimeCatalogResponse,
  BrainSkillsResponse,
  BrainVisionTestResult
} from "../shared/types";
import { MemoryStore } from "./db";
import { createServer } from "./server";

async function withBrainApi(run: (context: { baseUrl: string; store: MemoryStore }) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-brain-api-test-"));
  const store = new MemoryStore(path.join(dir, "spa.sqlite"));
  const { app } = createServer(store);
  const server = await new Promise<Server>((resolve) => {
    const nextServer = app.listen(0, "127.0.0.1", () => resolve(nextServer));
  });
  const address = server.address() as AddressInfo;
  try {
    await run({ baseUrl: `http://127.0.0.1:${address.port}`, store });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function readJson<T>(response: Response): Promise<T> {
  return response.json() as Promise<T>;
}

describe("Brain agent API", () => {
  afterEach(() => {
    delete process.env.SPA_CODEX_CLI_PATH;
    delete process.env.SPA_CLAUDE_CODE_CLI_PATH;
  });

  it("returns runtime catalog with Model API fallback and no Local SPA Core", async () => {
    await withBrainApi(async ({ baseUrl, store }) => {
      store.updateBrainConfig({
        openai: { base_url: "https://brain.test/v1", api_key: "key", model: "gpt-5", enabled: true }
      });

      const body = await readJson<BrainRuntimeCatalogResponse>(await fetch(`${baseUrl}/brain/runtimes`));

      expect(body.runtimes.map((runtime) => runtime.id)).toContain("model-api-provider");
      expect(body.runtimes.some((runtime) => runtime.name.includes("SPA Core"))).toBe(false);
    });
  });

  it("persists Vision Provider config separately from the active text provider", async () => {
    await withBrainApi(async ({ baseUrl, store }) => {
      store.updateBrainConfig({
        openai: { base_url: "https://text.test/v1", api_key: "text-key", model: "text-model", enabled: true }
      });

      const saveResponse = await fetch(`${baseUrl}/brain/vision-config`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          providers: {
            siliconflow: {
              base_url: "https://vision.test/v1",
              api_key: "vision-key",
              model: "Qwen/Qwen3.6-35B-A3B",
              temperature: 0,
              max_tokens: 5000,
              enabled: true
            }
          }
        })
      });
      expect(saveResponse.ok).toBe(true);

      const config = await readJson<BrainConfigResponse>(await fetch(`${baseUrl}/brain/config`));
      expect(config.providers.openai).toMatchObject({ enabled: true, model: "text-model" });
      expect(config.vision_providers.siliconflow).toMatchObject({
        enabled: true,
        configured: true,
        base_url: "https://vision.test/v1",
        api_key: "visi...-key",
        model: "Qwen/Qwen3.6-35B-A3B"
      });
    });
  });

  it("dry-runs Vision Provider health without touching the text provider", async () => {
    await withBrainApi(async ({ baseUrl, store }) => {
      store.updateBrainConfig({
        openai: { base_url: "https://text.test/v1", api_key: "text-key", model: "text-model", enabled: true }
      });
      store.updateBrainVisionConfig({
        siliconflow: {
          base_url: "https://vision.test/v1",
          api_key: "vision-key",
          model: "Qwen/Qwen3.6-35B-A3B",
          enabled: true
        }
      });

      const result = await readJson<BrainVisionTestResult>(
        await fetch(`${baseUrl}/brain/vision-test`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ provider: "siliconflow", dry_run: true })
        })
      );

      expect(result).toMatchObject({
        provider: "siliconflow",
        configured: true,
        ok: true,
        model: "Qwen/Qwen3.6-35B-A3B",
        dry_run: true,
        reason: "dry_run"
      });
      expect(store.getBrainProviderConfig("openai").model).toBe("text-model");
    });
  });

  it("shows Vision API Provider as a separate runtime when configured", async () => {
    await withBrainApi(async ({ baseUrl, store }) => {
      store.updateBrainVisionConfig({
        siliconflow: {
          base_url: "https://vision.test/v1",
          api_key: "vision-key",
          model: "Qwen/Qwen3.6-35B-A3B",
          enabled: true
        }
      });

      const body = await readJson<BrainRuntimeCatalogResponse>(await fetch(`${baseUrl}/brain/runtimes`));
      const visionRuntime = body.runtimes.find((runtime) => runtime.id === "vision-api-provider");

      expect(visionRuntime).toMatchObject({
        name: "Vision API Provider",
        kind: "model_api",
        status: "ready",
        provider: "siliconflow",
        model: "Qwen/Qwen3.6-35B-A3B"
      });
      expect(visionRuntime?.capabilities).toEqual(expect.arrayContaining(["vision", "structured_output"]));
    });
  });

  it("returns built-in agents and skills", async () => {
    await withBrainApi(async ({ baseUrl }) => {
      const agents = await readJson<BrainAgentProfilesResponse>(await fetch(`${baseUrl}/brain/agents`));
      const skills = await readJson<BrainSkillsResponse>(await fetch(`${baseUrl}/brain/skills`));

      expect(agents.agents.map((agent) => agent.id)).toEqual(["spa-default-agent", "inbox-compile-agent", "topic-report-editor-agent"]);
      expect(skills.skills.some((skill) => skill.id === "modality-understand")).toBe(true);
      expect(skills.skills.some((skill) => skill.id === "document-parse" && skill.name === "Document Parse Skill")).toBe(true);
      expect(skills.skills.some((skill) => skill.id === "document-split" && skill.name === "Document Split Skill")).toBe(true);
    });
  });

  it("returns recent ActionRuns", async () => {
    await withBrainApi(async ({ baseUrl, store }) => {
      store.createActionRun({
        action_key: "lead.compile",
        target_ref: "lead:one",
        agent_id: "inbox-compile-agent",
        runtime_id: "codex-cli",
        skill_ids: ["source-normalize"]
      });

      const body = await readJson<BrainRunsResponse>(await fetch(`${baseUrl}/brain/runs?action_key=lead.compile`));

      expect(body.runs).toHaveLength(1);
      expect(body.runs[0]?.target_ref).toBe("lead:one");
    });
  });

  it("records ActionRun for topic AI highlight", async () => {
    await withBrainApi(async ({ baseUrl, store }) => {
      store.createThread({
        type: "idea",
        title: "Metrics admin launch",
        description: "Metrics admin workbench shipped.",
        classification_tags: ["Metrics"],
        knowledge_tags: []
      });

      const response = await fetch(`${baseUrl}/topics/${encodeURIComponent("Metrics")}/report-highlight`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ signal_ids: [] })
      });
      expect(response.ok).toBe(true);

      const runs = store.listActionRuns({ action_key: "topic.ai_highlight", target_ref: "topic:Metrics" });
      expect(runs[0]).toMatchObject({
        agent_id: "topic-report-editor-agent",
        status: "succeeded"
      });
    });
  });
});
