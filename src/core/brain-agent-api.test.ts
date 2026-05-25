import fs from "node:fs";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { BrainAgentRecord, BrainPromptCompilePlan, BrainRuntimeRecord, BrainSkillManifest } from "../shared/types";
import { MemoryStore } from "./db";
import { createServer } from "./server";

async function withBrainApi(run: (context: { baseUrl: string; store: MemoryStore }) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-brain-agent-api-test-"));
  const store = new MemoryStore(path.join(dir, "spa.sqlite"));
  const { app } = createServer(store);
  const server = await new Promise<Server>((resolve) => {
    const nextServer = app.listen(0, "127.0.0.1", () => resolve(nextServer));
  });
  const address = server.address() as AddressInfo;
  try {
    await run({ baseUrl: `http://127.0.0.1:${address.port}`, store });
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function readJson<T>(response: Response): Promise<T> {
  return response.json() as Promise<T>;
}

describe("Brain agent APIs", () => {
  it("returns runtimes, agents, and skills", async () => {
    await withBrainApi(async ({ baseUrl }) => {
      const runtimesResponse = await fetch(`${baseUrl}/brain/runtimes`);
      const agentsResponse = await fetch(`${baseUrl}/brain/agents`);
      const skillsResponse = await fetch(`${baseUrl}/brain/skills`);

      const runtimes = await readJson<BrainRuntimeRecord[]>(runtimesResponse);
      const agents = await readJson<BrainAgentRecord[]>(agentsResponse);
      const skills = await readJson<BrainSkillManifest[]>(skillsResponse);

      expect(runtimesResponse.status).toBe(200);
      expect(runtimes.map((runtime) => runtime.id)).toContain("runtime.spa-local");
      expect(agents.map((agent) => agent.id)).toContain("agent.spa-default");
      expect(skills.map((skill) => skill.id)).toContain("skill.ai_compile");
    });
  });

  it("creates a personal agent and returns a compile preview with warnings", async () => {
    await withBrainApi(async ({ baseUrl }) => {
      const createResponse = await fetch(`${baseUrl}/brain/agents`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Metrics Agent",
          runtime_id: "runtime.spa-local",
          model_id: "model.default",
          soul_id: "soul.spa-default",
          instructions: "Read and update selected metrics after approval.",
          skill_ids: ["skill.metrics_sync"],
          context_scope: { inbox: "none", topics: "none", metrics: "read_write", reports: "none", connectors: [] },
          run_policy: { approval: "before_write", logging: "standard" },
          enabled: true
        })
      });
      const agent = await readJson<BrainAgentRecord>(createResponse);
      expect(createResponse.status).toBe(201);
      expect(agent.name).toBe("Metrics Agent");

      const previewResponse = await fetch(`${baseUrl}/brain/agents/${agent.id}/compile-preview`, { method: "POST" });
      const preview = await readJson<BrainPromptCompilePlan>(previewResponse);
      expect(previewResponse.status).toBe(200);
      expect(preview.layers.map((layer) => layer.kind)).toContain("soul");
      expect(preview.fingerprint).toMatch(/^sha256:/);
    });
  });
});
