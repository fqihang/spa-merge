import cors from "cors";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { BrainLlmProviderPatch, BrainPromptKey, BrainPromptPatch, BrainProvider } from "../shared/types";
import { runOpenAICompatibleChatCompletion } from "./brain";
import { MemoryStore, resolveDbPath } from "./db";
import {
  brainPromptKeys,
  brainProviderTypes,
  entryStatuses,
  entryTypes,
  leadStatuses,
  projectKinds,
  threadStatuses,
  threadTypes
} from "../shared/types";

const captureSchema = z.object({
  content: z.string().min(1),
  source: z.string().optional(),
  occurred_at: z.string().optional(),
  project: z.string().optional(),
  topics: z.array(z.string()).optional(),
  type: z.enum(entryTypes).optional(),
  status: z.enum(entryStatuses).optional()
});

const listEntriesSchema = z.object({
  project: z.string().optional(),
  topic: z.string().optional(),
  type: z.enum(entryTypes).optional(),
  status: z.enum(entryStatuses).optional(),
  q: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional()
});

const updateEntrySchema = z.object({
  raw_content: z.string().optional(),
  summary: z.string().optional(),
  source: z.string().optional(),
  project: z.string().optional(),
  topics: z.array(z.string()).optional(),
  type: z.enum(entryTypes).optional(),
  status: z.enum(entryStatuses).optional()
});

const weeklyDraftSchema = z.object({
  weekStart: z.string().optional(),
  projects: z.array(z.string()).optional(),
  topics: z.array(z.string()).optional()
});

const projectStatusSchema = z.enum(["active", "paused", "archived"]);

const createProjectSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  kind: z.enum(projectKinds).optional(),
  status: projectStatusSchema.optional()
});

const updateProjectSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  kind: z.enum(projectKinds).optional(),
  status: projectStatusSchema.optional()
});

const createLeadSchema = z.object({
  content: z.string().min(1),
  source: z.string().optional(),
  summary: z.string().optional(),
  status: z.enum(leadStatuses).optional(),
  knowledge_tags: z.array(z.string()).optional(),
  classification_tags: z.array(z.string()).optional(),
  project: z.string().optional(),
  topics: z.array(z.string()).optional(),
  meta: z.record(z.string(), z.unknown()).optional()
});

const listLeadsSchema = z.object({
  status: z.enum(leadStatuses).optional(),
  source: z.string().optional(),
  q: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional()
});

const updateLeadSchema = z.object({
  raw_content: z.string().optional(),
  summary: z.string().optional(),
  source: z.string().optional(),
  status: z.enum(leadStatuses).optional(),
  knowledge_tags: z.array(z.string()).optional(),
  classification_tags: z.array(z.string()).optional(),
  meta: z.record(z.string(), z.unknown()).optional()
});

const createThreadSchema = z.object({
  lead_id: z.string().optional(),
  type: z.enum(threadTypes),
  title: z.string().optional(),
  description: z.string().optional(),
  problem: z.string().optional(),
  question: z.string().optional(),
  answer: z.string().optional(),
  status: z.enum(threadStatuses).optional(),
  knowledge_tags: z.array(z.string()).optional(),
  classification_tags: z.array(z.string()).optional(),
  meta: z.record(z.string(), z.unknown()).optional()
});

const listThreadsSchema = z.object({
  type: z.enum(threadTypes).optional(),
  status: z.enum(threadStatuses).optional(),
  lead_id: z.string().optional(),
  q: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional()
});

const updateThreadSchema = createThreadSchema.omit({ lead_id: true, type: true }).partial();

const brainProviderPatchSchema = z
  .object({
    base_url: z.string().optional(),
    api_key: z.string().optional(),
    model: z.string().optional(),
    temperature: z.coerce.number().min(0).max(2).optional(),
    max_tokens: z.coerce.number().int().positive().max(200_000).optional(),
    enabled: z.boolean().optional()
  })
  .strict();

const brainConfigProvidersPatchSchema = z
  .object({
    openai: brainProviderPatchSchema.optional(),
    deepseek: brainProviderPatchSchema.optional(),
    glm: brainProviderPatchSchema.optional(),
    custom: brainProviderPatchSchema.optional()
  })
  .strict();

const brainConfigPatchSchema = z.union([
  brainProviderPatchSchema.extend({ provider: z.enum(brainProviderTypes) }),
  z
    .object({
      providers: brainConfigProvidersPatchSchema
    })
    .strict()
]);

const brainPromptPatchValueSchema = z.union([
  z.string().min(1),
  z
    .object({
      prompt: z.string().min(1)
    })
    .strict()
]);

const brainPromptMapPatchSchema = z
  .object({
    lead_triage: brainPromptPatchValueSchema.optional(),
    thread_proposal: brainPromptPatchValueSchema.optional(),
    gap_question: brainPromptPatchValueSchema.optional(),
    weekly_draft: brainPromptPatchValueSchema.optional(),
    merge_knowledge: brainPromptPatchValueSchema.optional()
  })
  .strict();

const brainPromptsPatchSchema = z.union([
  brainPromptMapPatchSchema,
  z
    .object({
      prompts: brainPromptMapPatchSchema
    })
    .strict()
]);

const brainTestSchema = z
  .object({
    provider: z.enum(brainProviderTypes).optional(),
    prompt_key: z.enum(brainPromptKeys).optional(),
    message: z.string().optional(),
    dry_run: z.boolean().optional()
  })
  .strict()
  .optional();

export function createServer(store = new MemoryStore()) {
  const app = express();

  app.use(cors({ origin: true }));
  app.use(express.json({ limit: "3mb" }));

  app.get("/health", (_request, response) => {
    response.json({
      ok: true,
      dbPath: resolveDbPath()
    });
  });

  app.get("/brain/config", (_request, response) => {
    response.json(store.getBrainConfig());
  });

  app.patch("/brain/config", (request, response, next) => {
    try {
      const input = brainConfigPatchSchema.parse(request.body);
      response.json(store.updateBrainConfig(normalizeBrainConfigPatch(input)));
    } catch (error) {
      next(error);
    }
  });

  app.get("/brain/prompts", (_request, response) => {
    response.json(store.getBrainPrompts());
  });

  app.patch("/brain/prompts", (request, response, next) => {
    try {
      const input = brainPromptsPatchSchema.parse(request.body);
      response.json(store.updateBrainPrompts(normalizeBrainPromptsPatch(input)));
    } catch (error) {
      next(error);
    }
  });

  app.post("/brain/test", async (request, response, next) => {
    try {
      const input = brainTestSchema.parse(request.body) ?? {};
      const publicConfig = store.getBrainConfig();
      const provider = input.provider ?? brainProviderTypes.find((item) => publicConfig.providers[item].enabled) ?? "openai";
      const config = store.getBrainProviderConfig(provider);
      const promptKey = input.prompt_key ?? "lead_triage";
      const dryRun = input.dry_run ?? true;
      const baseResult = {
        provider,
        model: config.model,
        base_url: config.base_url,
        prompt_key: promptKey,
        dry_run: dryRun
      };

      if (!config.enabled) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "provider_disabled" });
        return;
      }
      if (!config.api_key.trim()) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "missing_api_key" });
        return;
      }
      if (!config.base_url.trim()) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "missing_base_url" });
        return;
      }
      if (!config.model.trim()) {
        response.json({ ...baseResult, configured: false, ok: false, reason: "missing_model" });
        return;
      }
      if (dryRun) {
        response.json({ ...baseResult, configured: true, ok: true, reason: "dry_run" });
        return;
      }

      const prompts = store.getBrainPrompts();
      const result = await runOpenAICompatibleChatCompletion(
        config,
        [
          { role: "system", content: prompts.prompts[promptKey].prompt },
          { role: "user", content: input.message?.trim() || "请用一句话回复 SPA Brain provider test ok。" }
        ],
        { timeoutMs: 15_000 }
      );
      response.json({ ...baseResult, configured: true, ok: true, response_text: result.content });
    } catch (error) {
      next(error);
    }
  });

  app.get("/dashboard", (_request, response) => {
    response.json(store.getDashboard());
  });

  app.get("/projects", (_request, response) => {
    response.json(store.listProjects());
  });

  app.get("/leads", (request, response, next) => {
    try {
      const filters = listLeadsSchema.parse(request.query);
      response.json(store.listLeads(filters));
    } catch (error) {
      next(error);
    }
  });

  app.post("/leads", (request, response, next) => {
    try {
      const input = createLeadSchema.parse(request.body);
      response.status(201).json(store.createLead(input));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/leads/:id", (request, response, next) => {
    try {
      const patch = updateLeadSchema.parse(request.body);
      response.json(store.updateLead(request.params.id, patch));
    } catch (error) {
      next(error);
    }
  });

  app.post("/leads/:id/process", (request, response, next) => {
    try {
      response.json(store.processLead(request.params.id));
    } catch (error) {
      next(error);
    }
  });

  app.get("/threads", (request, response, next) => {
    try {
      const filters = listThreadsSchema.parse(request.query);
      response.json(store.listThreads(filters));
    } catch (error) {
      next(error);
    }
  });

  app.post("/threads", (request, response, next) => {
    try {
      const input = createThreadSchema.parse(request.body);
      response.status(201).json(store.createThread(input));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/threads/:id", (request, response, next) => {
    try {
      const patch = updateThreadSchema.parse(request.body);
      response.json(store.updateThread(request.params.id, patch));
    } catch (error) {
      next(error);
    }
  });

  app.post("/projects", (request, response, next) => {
    try {
      const input = createProjectSchema.parse(request.body);
      response.status(201).json(store.createProject(input));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/projects/:id", (request, response, next) => {
    try {
      const patch = updateProjectSchema.parse(request.body);
      response.json(store.updateProject(request.params.id, patch));
    } catch (error) {
      next(error);
    }
  });

  app.delete("/projects/:id", (request, response, next) => {
    try {
      store.deleteProject(request.params.id);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.get("/topics", (_request, response) => {
    response.json(store.listTopics());
  });

  app.get("/entries", (request, response, next) => {
    try {
      const filters = listEntriesSchema.parse(request.query);
      response.json(store.listEntries(filters));
    } catch (error) {
      next(error);
    }
  });

  app.post("/entries", (request, response, next) => {
    try {
      const input = captureSchema.parse(request.body);
      response.status(201).json(store.capture(input));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/entries/:id", (request, response, next) => {
    try {
      const patch = updateEntrySchema.parse(request.body);
      response.json(store.updateEntry(request.params.id, patch));
    } catch (error) {
      next(error);
    }
  });

  app.post("/reports/weekly", (request, response, next) => {
    try {
      const input = weeklyDraftSchema.parse(request.body);
      response.status(201).json(store.createWeeklyDraft(input));
    } catch (error) {
      next(error);
    }
  });

  app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
    const status = error instanceof z.ZodError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Unknown error";
    response.status(status).json({
      error: message,
      details: error instanceof z.ZodError ? error.issues : undefined
    });
  });

  return { app, store };
}

function normalizeBrainConfigPatch(input: z.infer<typeof brainConfigPatchSchema>): Partial<Record<BrainProvider, BrainLlmProviderPatch>> {
  if ("providers" in input) {
    const patches: Partial<Record<BrainProvider, BrainLlmProviderPatch>> = {};
    for (const provider of brainProviderTypes) {
      const patch = input.providers[provider];
      if (patch) patches[provider] = patch;
    }
    return patches;
  }

  const { provider, ...patch } = input;
  return { [provider]: patch };
}

function normalizeBrainPromptsPatch(input: z.infer<typeof brainPromptsPatchSchema>): BrainPromptPatch {
  const promptMap = "prompts" in input ? input.prompts : input;
  const patches: BrainPromptPatch = {};

  for (const key of brainPromptKeys) {
    const value = promptMap[key];
    if (value === undefined) continue;
    patches[key as BrainPromptKey] = typeof value === "string" ? value : value.prompt;
  }

  return patches;
}

function readArg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

if (path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1] ?? "")) {
  const port = Number(readArg("--port") ?? process.env.SPA_API_PORT ?? process.env.POA_API_PORT ?? 37621);
  const host = process.env.SPA_API_HOST ?? process.env.POA_API_HOST ?? "127.0.0.1";
  const { app, store } = createServer();
  const server = app.listen(port, host, () => {
    console.log(`SPA core listening on http://${host}:${port}`);
    console.log(`SQLite: ${resolveDbPath()}`);
  });

  const shutdown = () => {
    server.close(() => {
      store.close();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
