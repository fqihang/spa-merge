# Brain Vision Provider Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an independent SiliconFlow/Qwen Vision API Provider so image Leads are visually understood before the active text Brain provider compiles artifacts.

**Architecture:** Keep the existing `Model API Provider` as the text/reasoning provider. Add a separate persisted Vision Provider config, a focused vision-understanding service that produces a local structured packet, and update `AiCompileService` so image Leads run `vision -> text compile` while text Leads continue on the current path.

**Tech Stack:** TypeScript, Express, SQLite via `better-sqlite3`, Vitest, React Testing Library, OpenAI-compatible `/chat/completions`.

---

## File Structure

- Modify `src/shared/types.ts`
  - Add `BrainVisionProvider`, config/public config/test result types, and `vision_understanding` prompt key.
  - Allow Brain runtime `provider` metadata to name text or vision providers.
- Modify `src/core/brain.ts`
  - Add default SiliconFlow/custom Vision Provider configs.
  - Add `vision_understanding` default prompt.
  - Extend OpenAI-compatible request options for JSON output, per-call token budget, and SiliconFlow `enable_thinking: false`.
- Modify `src/core/db.ts`
  - Add `brain_vision_providers` table.
  - Add read/update methods for vision provider config.
  - Include `vision_providers` in `getBrainConfig()`.
- Modify `src/core/server.ts`
  - Add Zod schemas and routes for `PATCH /brain/vision-config` and `POST /brain/vision-test`.
  - Keep `/brain/config` backward-compatible by adding, not replacing, fields.
- Modify `src/core/brain-agent-registry.ts` and `src/shared/brain-agent.ts`
  - Show a `Vision API Provider` runtime when configured, with `vision` and `structured_output` capabilities.
- Create `src/core/services/lead-image-data.ts`
  - Share image Lead detection, local image data URL building, and image asset description helpers.
- Create `src/core/services/vision-understanding-service.ts`
  - Select the configured Vision Provider.
  - Call SiliconFlow/Qwen through OpenAI-compatible chat completions.
  - Parse and normalize a `spa_vision_understanding.v1` packet.
- Modify `src/core/services/ai-compile-service.ts`
  - Use the new shared image helpers.
  - For image Leads, run vision first and pass the structured packet as text evidence to the current text provider.
  - Keep missing/failing vision retryable on the Lead.
- Modify `src/renderer/api.ts`, `src/renderer/types.ts`, `src/renderer/app-constants.ts`, and `src/renderer/features/agent/brain-workspace.tsx`
  - Add Vision Provider API helpers and UI state.
  - Render a separate `Vision API Provider` settings section under the existing `Model API Provider`.
- Modify `src/renderer/features/agent/brain-workspace.test.tsx`
  - Cover the separate Vision Provider UI and save behavior.
- Modify tests:
  - `src/core/brain.test.ts`
  - `src/core/brain-agent-api.test.ts`
  - `src/core/services/ai-compile-service.test.ts`
- Modify docs after implementation:
  - `prd/change-log.md`

## Task 1: Shared Contracts And Defaults

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/core/brain.ts`
- Modify: `src/renderer/app-constants.ts`
- Test: `src/core/brain.test.ts`

- [ ] **Step 1: Write failing tests for Vision Provider defaults and SiliconFlow request shape**

Add these assertions to `src/core/brain.test.ts` inside `describe("brain defaults and OpenAI-compatible adapter", () => { ... })`:

```ts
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

it("supports JSON output, per-call token budget, and provider extra body", async () => {
  const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
    new Response(JSON.stringify({ id: "vision-json", model: "returned-model", choices: [{ message: { content: "{\"ok\":true}" } }] }))
  );
  vi.stubGlobal("fetch", fetchMock);

  await runOpenAICompatibleChatCompletion(config({ max_tokens: 99 }), [{ role: "user", content: "Return JSON" }], {
    maxTokens: 5000,
    responseFormat: "json_object",
    extraBody: { enable_thinking: false }
  });

  const firstCall = fetchMock.mock.calls[0] as [string | URL | Request, RequestInit];
  expect(JSON.parse(firstCall[1].body as string)).toMatchObject({
    max_tokens: 5000,
    response_format: { type: "json_object" },
    enable_thinking: false
  });
});
```

Update the import at the top of `src/core/brain.test.ts`:

```ts
import { defaultBrainProviderConfigs, defaultBrainPrompts, defaultBrainVisionProviderConfigs, maskApiKey, runOpenAICompatibleChatCompletion } from "./brain";
```

- [ ] **Step 2: Run the focused failing test**

Run:

```bash
npm run test -- src/core/brain.test.ts
```

Expected: FAIL because `defaultBrainVisionProviderConfigs`, `vision_understanding`, and the new request options do not exist yet.

- [ ] **Step 3: Add shared Vision Provider types**

In `src/shared/types.ts`, replace:

```ts
export const brainProviderTypes = ["openai", "deepseek", "glm", "custom"] as const;
```

with:

```ts
export const brainProviderTypes = ["openai", "deepseek", "glm", "custom"] as const;
export const brainVisionProviderTypes = ["siliconflow", "custom"] as const;
```

In `brainPromptKeys`, insert `"vision_understanding"` after `"lead_distribution_compile"`:

```ts
  "lead_distribution_compile",
  "vision_understanding",
  "thread_proposal",
```

After `export type BrainProvider = (typeof brainProviderTypes)[number];`, add:

```ts
export type BrainVisionProvider = (typeof brainVisionProviderTypes)[number];
```

After `BrainLlmProviderPatch`, add:

```ts
export interface BrainVisionProviderConfig {
  provider: BrainVisionProvider;
  base_url: string;
  api_key: string;
  model: string;
  temperature: number;
  max_tokens: number;
  enabled: boolean;
}

export interface BrainVisionProviderPublicConfig extends Omit<BrainVisionProviderConfig, "api_key"> {
  api_key: string;
  configured: boolean;
}

export type BrainVisionProviderPatch = Partial<Omit<BrainVisionProviderConfig, "provider">>;
```

Replace `BrainConfigResponse` with:

```ts
export interface BrainConfigResponse {
  providers: Record<BrainProvider, BrainLlmProviderPublicConfig>;
  vision_providers: Record<BrainVisionProvider, BrainVisionProviderPublicConfig>;
}
```

Replace `BrainTestInput` and `BrainTestResult` with:

```ts
export interface BrainTestInput {
  provider?: BrainProvider;
  prompt_key?: BrainPromptKey;
  message?: string;
  dry_run?: boolean;
}

export interface BrainTestResult {
  provider: BrainProvider;
  configured: boolean;
  ok: boolean;
  model: string;
  base_url: string;
  prompt_key?: BrainPromptKey;
  dry_run: boolean;
  reason?: string;
  response_text?: string;
  error?: string;
}

export interface BrainVisionTestInput {
  provider?: BrainVisionProvider;
  dry_run?: boolean;
}

export interface BrainVisionTestResult {
  provider: BrainVisionProvider;
  configured: boolean;
  ok: boolean;
  model: string;
  base_url: string;
  dry_run: boolean;
  reason?: string;
  response_text?: string;
  error?: string;
}
```

Change `BrainRuntime.provider` to:

```ts
  provider?: BrainProvider | BrainVisionProvider;
```

- [ ] **Step 4: Add default Vision Provider config and prompt**

In `src/core/brain.ts`, update the type import:

```ts
  BrainVisionProvider,
  BrainVisionProviderConfig
```

Add this after `defaultBrainProviderConfigs`:

```ts
export const defaultBrainVisionProviderConfigs: Record<BrainVisionProvider, BrainVisionProviderConfig> = {
  siliconflow: {
    provider: "siliconflow",
    base_url: "https://api.siliconflow.cn/v1",
    api_key: "",
    model: "Qwen/Qwen3.6-35B-A3B",
    temperature: 0,
    max_tokens: 5000,
    enabled: false
  },
  custom: {
    provider: "custom",
    base_url: "",
    api_key: "",
    model: "",
    temperature: 0,
    max_tokens: 5000,
    enabled: false
  }
};
```

Add this prompt entry after `lead_distribution_compile`:

```ts
  vision_understanding: {
    label: "Vision understanding",
    prompt: [
      "You are SPA's image understanding skill for work-memory capture.",
      "Read the image or screenshot as primary evidence. Ignore capture placeholders such as Captured photo, Captured image, Clipboard screenshot, or Image lead as content.",
      "Return exactly one valid JSON object and no markdown.",
      "Output schema: {\"schema_version\":\"spa_vision_understanding.v1\",\"source_modality\":\"image\",\"visual_description\":\"\",\"ocr_text\":[\"\"],\"ui_or_scene_type\":\"\",\"visible_entities\":[\"\"],\"visible_evidence\":[\"\"],\"work_relevance\":\"\",\"uncertainty\":[\"\"],\"recommended_target_hint\":\"follow_up|badcase|goodcase|idea|verification|null\"}.",
      "visual_description must only describe visible content. ocr_text must contain exact readable text only. Put uncertain readings into uncertainty.",
      "Separate visible facts from work interpretation. Do not guess private identities or unsupported business facts."
    ].join(\"\\n\")
  },
```

- [ ] **Step 5: Extend OpenAI-compatible request options**

Replace `OpenAICompatibleChatResult` and `OpenAICompatibleChatOptions` in `src/core/brain.ts` with:

```ts
export interface OpenAICompatibleChatResult {
  id?: string;
  model: string;
  content: string;
  raw: Record<string, unknown>;
  finish_reason?: string;
  usage?: Record<string, unknown>;
}

export interface OpenAICompatibleChatOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  maxTokens?: number;
  responseFormat?: "json_object";
  extraBody?: Record<string, unknown>;
}
```

Inside `runOpenAICompatibleChatCompletion`, replace the current `body: JSON.stringify({ ... })` block with:

```ts
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: config.temperature,
        max_tokens: options.maxTokens ?? config.max_tokens,
        ...(options.responseFormat ? { response_format: { type: options.responseFormat } } : {}),
        ...(options.extraBody ?? {})
      }),
```

Replace the return object with:

```ts
      id: typeof data.id === "string" ? data.id : undefined,
      model: typeof data.model === "string" ? data.model : config.model,
      content: readAssistantContent(data),
      raw: data,
      finish_reason: readFinishReason(data),
      usage: readUsage(data)
```

Add these helper functions before `readAssistantContent`:

```ts
function readFinishReason(data: Record<string, unknown>): string | undefined {
  const choices = data.choices;
  if (!Array.isArray(choices)) return undefined;
  const first = choices[0] as { finish_reason?: unknown } | undefined;
  return typeof first?.finish_reason === "string" ? first.finish_reason : undefined;
}

function readUsage(data: Record<string, unknown>): Record<string, unknown> | undefined {
  const usage = data.usage;
  return usage && typeof usage === "object" && !Array.isArray(usage) ? (usage as Record<string, unknown>) : undefined;
}
```

- [ ] **Step 6: Add Vision Provider label**

In `src/renderer/app-constants.ts`, import `BrainVisionProvider` and add:

```ts
export const brainVisionProviderLabels: Record<BrainVisionProvider, string> = {
  siliconflow: "SiliconFlow",
  custom: "Custom vision"
};
```

- [ ] **Step 7: Run focused test**

Run:

```bash
npm run test -- src/core/brain.test.ts
```

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/shared/types.ts src/core/brain.ts src/core/brain.test.ts src/renderer/app-constants.ts
git commit -m "feat: add brain vision provider contracts"
```

## Task 2: Persist Vision Provider Config And API

**Files:**
- Modify: `src/core/db.ts`
- Modify: `src/core/server.ts`
- Modify: `src/core/brain-agent-registry.ts`
- Modify: `src/shared/brain-agent.ts`
- Test: `src/core/brain-agent-api.test.ts`

- [ ] **Step 1: Write failing API tests**

Add these imports to `src/core/brain-agent-api.test.ts`:

```ts
import type { BrainConfigResponse, BrainVisionTestResult } from "../shared/types";
```

Add this test inside `describe("Brain agent API", () => { ... })`:

```ts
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
```

- [ ] **Step 2: Run the focused failing test**

Run:

```bash
npm run test -- src/core/brain-agent-api.test.ts
```

Expected: FAIL because the DB methods and API routes are not implemented.

- [ ] **Step 3: Add DB table, readers, and update method**

In `src/core/db.ts`, update imports from `../shared/types` to include:

```ts
  BrainVisionProvider,
  BrainVisionProviderConfig,
  BrainVisionProviderPatch,
```

Update the import from `"../shared/types"` near `brainProviderTypes` to include:

```ts
  brainVisionProviderTypes,
```

Add this row type after `BrainProviderRow`:

```ts
type BrainVisionProviderRow = Omit<BrainVisionProviderConfig, "enabled"> & {
  enabled: 0 | 1;
  created_at: string;
  updated_at: string;
};
```

Change `getBrainConfig()` to:

```ts
  getBrainConfig(): BrainConfigResponse {
    return {
      providers: this.readBrainProviders(true),
      vision_providers: this.readBrainVisionProviders(true)
    };
  }
```

Add this method after `updateBrainConfig`:

```ts
  updateBrainVisionConfig(patches: Partial<Record<BrainVisionProvider, BrainVisionProviderPatch>>): BrainConfigResponse {
    const now = new Date().toISOString();
    const save = this.db.prepare(
      `INSERT INTO brain_vision_providers (
        provider, base_url, api_key, model, temperature, max_tokens, enabled, created_at, updated_at
      ) VALUES (
        @provider, @base_url, @api_key, @model, @temperature, @max_tokens, @enabled, @created_at, @updated_at
      )
      ON CONFLICT(provider) DO UPDATE SET
        base_url = excluded.base_url,
        api_key = excluded.api_key,
        model = excluded.model,
        temperature = excluded.temperature,
        max_tokens = excluded.max_tokens,
        enabled = excluded.enabled,
        updated_at = excluded.updated_at`
    );

    const transaction = this.db.transaction(() => {
      for (const provider of brainVisionProviderTypes) {
        const patch = patches[provider];
        if (!patch) continue;

        const existing = this.getBrainVisionProviderConfig(provider);
        const next: BrainVisionProviderConfig = {
          provider,
          base_url: patch.base_url === undefined ? existing.base_url : patch.base_url.trim(),
          api_key: normalizeBrainApiKeyPatch(patch.api_key, existing.api_key),
          model: patch.model === undefined ? existing.model : patch.model.trim(),
          temperature: patch.temperature ?? existing.temperature,
          max_tokens: patch.max_tokens ?? existing.max_tokens,
          enabled: patch.enabled ?? existing.enabled
        };

        save.run({
          ...next,
          enabled: next.enabled ? 1 : 0,
          created_at: now,
          updated_at: now
        });
      }
    });

    transaction();
    return this.getBrainConfig();
  }

  getBrainVisionProviderConfig(provider: BrainVisionProvider): BrainVisionProviderConfig {
    const row = this.db.prepare("SELECT * FROM brain_vision_providers WHERE provider = ?").get(provider) as BrainVisionProviderRow | undefined;
    return row ? hydrateBrainVisionProvider(row) : { ...defaultBrainVisionProviderConfigs[provider] };
  }
```

Add this table creation after `brain_llm_providers`:

```sql
      CREATE TABLE IF NOT EXISTS brain_vision_providers (
        provider TEXT PRIMARY KEY,
        base_url TEXT NOT NULL DEFAULT '',
        api_key TEXT NOT NULL DEFAULT '',
        model TEXT NOT NULL DEFAULT '',
        temperature REAL NOT NULL DEFAULT 0,
        max_tokens INTEGER NOT NULL DEFAULT 5000,
        enabled INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
```

Add this reader after `readBrainProviders`:

```ts
  private readBrainVisionProviders(maskSecrets: true): BrainConfigResponse["vision_providers"];
  private readBrainVisionProviders(maskSecrets: false): Record<BrainVisionProvider, BrainVisionProviderConfig>;
  private readBrainVisionProviders(maskSecrets: boolean): BrainConfigResponse["vision_providers"] | Record<BrainVisionProvider, BrainVisionProviderConfig> {
    const rows = this.db.prepare("SELECT * FROM brain_vision_providers").all() as BrainVisionProviderRow[];
    const byProvider = new Map(rows.map((row) => [row.provider, row]));
    const providers = {} as BrainConfigResponse["vision_providers"] | Record<BrainVisionProvider, BrainVisionProviderConfig>;

    for (const provider of brainVisionProviderTypes) {
      const row = byProvider.get(provider);
      const config = row ? hydrateBrainVisionProvider(row) : defaultBrainVisionProviderConfigs[provider];
      providers[provider] = maskSecrets
        ? {
            ...config,
            api_key: maskApiKey(config.api_key),
            configured: Boolean(config.api_key.trim())
          }
        : config;
    }

    return providers;
  }
```

In `seedBrainDefaults`, add a prepared insert for `brain_vision_providers` and run it inside the transaction:

```ts
    const insertVisionProvider = this.db.prepare(
      `INSERT OR IGNORE INTO brain_vision_providers (
        provider, base_url, api_key, model, temperature, max_tokens, enabled, created_at, updated_at
      ) VALUES (
        @provider, @base_url, @api_key, @model, @temperature, @max_tokens, @enabled, @created_at, @updated_at
      )`
    );
```

```ts
      for (const provider of brainVisionProviderTypes) {
        const config = defaultBrainVisionProviderConfigs[provider];
        insertVisionProvider.run({
          ...config,
          enabled: config.enabled ? 1 : 0,
          created_at: now,
          updated_at: now
        });
      }
```

Add this hydrator near `hydrateBrainProvider`:

```ts
function hydrateBrainVisionProvider(row: BrainVisionProviderRow): BrainVisionProviderConfig {
  return {
    provider: row.provider,
    base_url: row.base_url,
    api_key: row.api_key,
    model: row.model,
    temperature: row.temperature,
    max_tokens: row.max_tokens,
    enabled: Boolean(row.enabled)
  };
}
```

- [ ] **Step 4: Add server schemas and routes**

In `src/core/server.ts`, import:

```ts
  BrainVisionProvider,
  BrainVisionProviderPatch,
```

Add `brainVisionProviderTypes` to the shared constants import.

Add this schema near the existing Brain config schemas:

```ts
const brainVisionProviderPatchValueSchema = z
  .object({
    base_url: z.string().optional(),
    api_key: z.string().optional(),
    model: z.string().optional(),
    temperature: z.number().optional(),
    max_tokens: z.number().int().positive().optional(),
    enabled: z.boolean().optional()
  })
  .strict();

const brainVisionProviderPatchMapSchema = z
  .object({
    siliconflow: brainVisionProviderPatchValueSchema.optional(),
    custom: brainVisionProviderPatchValueSchema.optional()
  })
  .strict();

const brainVisionConfigPatchSchema = z.union([
  brainVisionProviderPatchMapSchema,
  z.object({ providers: brainVisionProviderPatchMapSchema }).strict()
]);

const brainVisionTestSchema = z
  .object({
    provider: z.enum(brainVisionProviderTypes).optional(),
    dry_run: z.boolean().optional()
  })
  .strict()
  .optional();
```

Add routes after `/brain/config`:

```ts
  app.patch("/brain/vision-config", (request, response, next) => {
    try {
      const input = brainVisionConfigPatchSchema.parse(request.body);
      response.json(store.updateBrainVisionConfig(normalizeBrainVisionConfigPatch(input)));
    } catch (error) {
      next(error);
    }
  });

  app.post("/brain/vision-test", async (request, response, next) => {
    try {
      const input = brainVisionTestSchema.parse(request.body) ?? {};
      const publicConfig = store.getBrainConfig();
      const provider =
        input.provider ??
        brainVisionProviderTypes.find((item) => publicConfig.vision_providers[item].enabled) ??
        "siliconflow";
      const config = store.getBrainVisionProviderConfig(provider);
      const dryRun = input.dry_run ?? true;
      const baseResult = {
        provider,
        model: config.model,
        base_url: config.base_url,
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

      response.json({ ...baseResult, configured: true, ok: true, reason: "live_vision_test_not_run_without_fixture" });
    } catch (error) {
      next(error);
    }
  });
```

Add this helper near `normalizeBrainConfigPatch`:

```ts
function normalizeBrainVisionConfigPatch(
  input: z.infer<typeof brainVisionConfigPatchSchema>
): Partial<Record<BrainVisionProvider, BrainVisionProviderPatch>> {
  return "providers" in input ? input.providers : input;
}
```

- [ ] **Step 5: Add Vision runtime catalog entry**

In `src/shared/brain-agent.ts`, update `BrainRuntimeCatalogInput`:

```ts
  visionProviderConfigured: boolean;
  visionProviderName: string;
  visionModel: string;
  visionProvider?: BrainRuntime["provider"];
```

Add this runtime object after `model-api-provider`:

```ts
    {
      id: "vision-api-provider",
      name: "Vision API Provider",
      kind: "model_api",
      status: input.visionProviderConfigured ? "ready" : "needs_setup",
      recommended: false,
      source: "provider_config",
      provider: input.visionProvider,
      model: input.visionModel,
      capabilities: ["vision", "structured_output"],
      assigned_agent_ids: ["inbox-compile-agent"],
      detail: `${input.visionProviderName} provider for image and screenshot understanding before text compile.`,
      last_checked_at: checkedAt
    }
```

In `src/core/brain-agent-registry.ts`, compute the configured vision provider and pass it into `buildBrainRuntimeCatalog`:

```ts
  const activeVisionProvider = Object.values(config.vision_providers).find((provider) => provider.enabled && provider.configured);
```

```ts
      visionProviderConfigured: Boolean(activeVisionProvider),
      visionProviderName: activeVisionProvider?.provider ?? "Vision API",
      visionModel: activeVisionProvider?.model ?? "",
      visionProvider: activeVisionProvider?.provider
```

- [ ] **Step 6: Run API tests**

Run:

```bash
npm run test -- src/core/brain-agent-api.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/shared/types.ts src/core/db.ts src/core/server.ts src/core/brain-agent-registry.ts src/shared/brain-agent.ts src/core/brain-agent-api.test.ts
git commit -m "feat: persist brain vision provider config"
```

## Task 3: Vision Understanding Service

**Files:**
- Create: `src/core/services/lead-image-data.ts`
- Create: `src/core/services/vision-understanding-service.ts`
- Test: `src/core/services/ai-compile-service.test.ts`

- [ ] **Step 1: Write failing tests for SiliconFlow vision request and missing provider**

Add this helper to `src/core/services/ai-compile-service.test.ts`:

```ts
function siliconFlowResponse(content: unknown): Response {
  return new Response(
    JSON.stringify({
      id: "vision-test",
      model: "Qwen/Qwen3.6-35B-A3B",
      choices: [{ finish_reason: "stop", message: { content: JSON.stringify(content) } }],
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 }
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" }
    }
  );
}

function imageLead(store: MemoryStore, dir: string) {
  const imagePath = path.join(dir, "telegram-photo.png");
  fs.writeFileSync(imagePath, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=", "base64"));
  return store.createLead({
    source: "im:telegram",
    content: "Captured photo from telegram",
    summary: "Captured photo from telegram",
    meta: {
      modality: "image",
      asset: {
        kind: "image",
        stored_filename: "telegram-photo.png",
        relative_path: "2026/05/26/telegram-photo.png",
        path: imagePath,
        mime_type: "image/png",
        byte_size: fs.statSync(imagePath).size,
        sha256: "test",
        original_filename: "telegram-photo.png",
        captured_at: "2026-05-26T00:00:00.000Z"
      }
    }
  });
}
```

Add this test to `describe("AiCompileService image lead distribution", () => { ... })`:

```ts
it("uses SiliconFlow Vision Provider before text compile for image leads", async () => {
  const { dir, store } = makeStore();
  try {
    store.updateBrainVisionConfig({
      siliconflow: {
        base_url: "https://vision.test/v1",
        api_key: "vision-key",
        model: "Qwen/Qwen3.6-35B-A3B",
        enabled: true
      }
    });
    store.updateBrainConfig({
      deepseek: {
        base_url: "https://text.test/v1",
        api_key: "text-key",
        model: "deepseek-chat",
        enabled: true
      }
    });

    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      if (body.model === "Qwen/Qwen3.6-35B-A3B") {
        return siliconFlowResponse({
          schema_version: "spa_vision_understanding.v1",
          source_modality: "image",
          visual_description: "Screenshot shows a payment error modal.",
          ocr_text: ["Payment failed"],
          ui_or_scene_type: "mobile app screenshot",
          visible_entities: ["error modal", "payment button"],
          visible_evidence: ["The modal title reads Payment failed."],
          work_relevance: "This is a negative payment UX case.",
          uncertainty: [],
          recommended_target_hint: "badcase"
        });
      }
      return openAIResponse({
        target_type: "badcase",
        title: "Payment failed modal",
        description: "Screenshot shows a payment error modal.",
        problem: "The payment flow blocks the user.",
        question: "",
        answer: "Investigate payment failure copy and retry path.",
        knowledge_tags: ["payment", "badcase"],
        classification_tags: [],
        reason: "Vision packet shows a negative payment case."
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const lead = imageLead(store, dir);
    const updated = await new AiCompileService(store).prepareLeadDistributionCompile(lead.id);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const visionBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://vision.test/v1/chat/completions");
    expect(visionBody).toMatchObject({
      model: "Qwen/Qwen3.6-35B-A3B",
      enable_thinking: false,
      response_format: { type: "json_object" }
    });
    expect(visionBody.messages[1].content[0]).toMatchObject({ type: "image_url" });

    const textBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(fetchMock.mock.calls[1]?.[0]).toBe("https://text.test/v1/chat/completions");
    expect(JSON.stringify(textBody.messages)).toContain("spa_vision_understanding.v1");
    expect(JSON.stringify(textBody.messages)).not.toContain("\"image_url\"");

    expect(updated?.meta.vision_understanding).toMatchObject({
      provider: "siliconflow",
      model: "Qwen/Qwen3.6-35B-A3B",
      visual_description: "Screenshot shows a payment error modal."
    });
    expect(updated?.meta.lead_distribution_compile).toMatchObject({
      provider: "deepseek",
      model: "vision-test",
      target_type: "badcase"
    });
  } finally {
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

it("keeps image Leads retryable when Vision Provider is missing", async () => {
  const { dir, store } = makeStore();
  try {
    store.updateBrainConfig({
      deepseek: {
        base_url: "https://text.test/v1",
        api_key: "text-key",
        model: "deepseek-chat",
        enabled: true
      }
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const lead = imageLead(store, dir);
    const updated = await new AiCompileService(store).prepareLeadDistributionCompile(lead.id);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(updated?.status).toBe("inbox");
    expect(updated?.meta.compile_failed).toMatchObject({
      retryable: true,
      stage: "understand",
      reason: "missing_vision_provider"
    });
  } finally {
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
```

- [ ] **Step 2: Run the focused failing test**

Run:

```bash
npm run test -- src/core/services/ai-compile-service.test.ts
```

Expected: FAIL because image compile still sends the image to the active text provider directly.

- [ ] **Step 3: Create shared Lead image helper**

Create `src/core/services/lead-image-data.ts`:

```ts
import fs from "node:fs";
import type { Lead } from "../../shared/types";

export function isImageLead(lead?: Lead): boolean {
  return readLeadAsset(lead)?.kind === "image" || lead?.meta.modality === "image";
}

export function readLeadAsset(lead?: Lead): Record<string, unknown> | undefined {
  const asset = lead?.meta.asset;
  return asset && typeof asset === "object" && !Array.isArray(asset) ? (asset as Record<string, unknown>) : undefined;
}

export function readLeadImageDataUrl(lead: Lead): string | undefined {
  const asset = readLeadAsset(lead);
  if (!asset || asset.kind !== "image" || typeof asset.path !== "string") return undefined;
  const mimeType = typeof asset.mime_type === "string" ? asset.mime_type : "image/png";
  try {
    const bytes = fs.readFileSync(asset.path);
    return `data:${mimeType};base64,${bytes.toString("base64")}`;
  } catch {
    return undefined;
  }
}

export function describeLeadAssetForPrompt(lead: Lead): string {
  const asset = readLeadAsset(lead);
  if (!asset) return "none";
  const filename =
    typeof asset.original_filename === "string"
      ? asset.original_filename
      : typeof asset.stored_filename === "string"
        ? asset.stored_filename
        : "";
  const mimeType = typeof asset.mime_type === "string" ? asset.mime_type : "unknown";
  const byteSize = typeof asset.byte_size === "number" ? `${asset.byte_size} bytes` : "unknown size";
  return `${filename || "image"} (${mimeType}, ${byteSize})`;
}
```

- [ ] **Step 4: Create VisionUnderstandingService**

Create `src/core/services/vision-understanding-service.ts`:

```ts
import type { BrainVisionProvider, Lead } from "../../shared/types";
import { brainVisionProviderTypes } from "../../shared/types";
import { runOpenAICompatibleChatCompletion } from "../brain";
import type { MemoryStore } from "../db";
import { readLeadImageDataUrl, describeLeadAssetForPrompt } from "./lead-image-data";

export interface VisionUnderstandingPacket {
  schema_version: "spa_vision_understanding.v1";
  source_modality: "image";
  visual_description: string;
  ocr_text: string[];
  ui_or_scene_type: string;
  visible_entities: string[];
  visible_evidence: string[];
  work_relevance: string;
  uncertainty: string[];
  recommended_target_hint: "follow_up" | "badcase" | "goodcase" | "idea" | "verification" | null;
}

export interface VisionUnderstandingSuccess extends VisionUnderstandingPacket {
  source: "llm";
  provider: BrainVisionProvider;
  model: string;
  raw_response: string;
  generated_at: string;
}

export type VisionUnderstandingResult =
  | { ok: true; understanding: VisionUnderstandingSuccess }
  | { ok: false; reason: "missing_vision_provider" | "missing_image_asset" | "invalid_vision_json" | "vision_provider_failed"; provider?: BrainVisionProvider; model?: string; error?: string };

export class VisionUnderstandingService {
  constructor(private readonly store: MemoryStore) {}

  async understandLeadImage(lead: Lead): Promise<VisionUnderstandingResult> {
    const imageDataUrl = readLeadImageDataUrl(lead);
    if (!imageDataUrl) {
      return { ok: false, reason: "missing_image_asset" };
    }

    const selected = this.selectVisionProvider();
    if (!selected.configured) {
      return { ok: false, reason: "missing_vision_provider", provider: selected.provider, error: selected.reason };
    }

    const config = this.store.getBrainVisionProviderConfig(selected.provider);
    try {
      const prompts = this.store.getBrainPrompts();
      const result = await runOpenAICompatibleChatCompletion(
        config,
        [
          { role: "system", content: prompts.prompts.vision_understanding.prompt },
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: imageDataUrl } },
              { type: "text", text: buildVisionUserPrompt(lead) }
            ]
          }
        ],
        {
          timeoutMs: 140_000,
          maxTokens: config.max_tokens,
          responseFormat: "json_object",
          extraBody: config.provider === "siliconflow" ? { enable_thinking: false } : undefined
        }
      );

      const packet = parseVisionPacket(result.content);
      if (!packet) {
        return { ok: false, reason: "invalid_vision_json", provider: config.provider, model: result.model, error: result.content.slice(0, 600) };
      }

      return {
        ok: true,
        understanding: {
          ...packet,
          source: "llm",
          provider: config.provider,
          model: result.model,
          raw_response: result.content,
          generated_at: new Date().toISOString()
        }
      };
    } catch (error) {
      return {
        ok: false,
        reason: "vision_provider_failed",
        provider: config.provider,
        model: config.model,
        error: error instanceof Error ? error.message : "vision_provider_failed"
      };
    }
  }

  private selectVisionProvider(): { provider: BrainVisionProvider; configured: boolean; reason?: string } {
    const publicConfig = this.store.getBrainConfig();
    const provider =
      brainVisionProviderTypes.find((item) => publicConfig.vision_providers[item].enabled) ??
      brainVisionProviderTypes.find((item) => publicConfig.vision_providers[item].configured) ??
      "siliconflow";
    const config = this.store.getBrainVisionProviderConfig(provider);
    if (!config.enabled) return { provider, configured: false, reason: "provider_disabled" };
    if (!config.api_key.trim()) return { provider, configured: false, reason: "missing_api_key" };
    if (!config.base_url.trim()) return { provider, configured: false, reason: "missing_base_url" };
    if (!config.model.trim()) return { provider, configured: false, reason: "missing_model" };
    return { provider, configured: true };
  }
}

function buildVisionUserPrompt(lead: Lead): string {
  return [
    "Analyze this exact image for SPA work-memory capture.",
    `source: ${lead.source}`,
    `summary: ${lead.summary}`,
    `raw_content: ${lead.raw_content}`,
    `image_asset: ${describeLeadAssetForPrompt(lead)}`,
    "Return only the JSON object described by the system prompt."
  ].join("\n");
}

function parseVisionPacket(content: string): VisionUnderstandingPacket | undefined {
  const jsonText = extractFirstJsonObject(content);
  if (!jsonText) return undefined;
  try {
    const value = JSON.parse(jsonText) as Record<string, unknown>;
    if (value.schema_version !== "spa_vision_understanding.v1") return undefined;
    return {
      schema_version: "spa_vision_understanding.v1",
      source_modality: "image",
      visual_description: readString(value.visual_description, 4000),
      ocr_text: readStringArray(value.ocr_text, 40, 400),
      ui_or_scene_type: readString(value.ui_or_scene_type, 120),
      visible_entities: readStringArray(value.visible_entities, 30, 120),
      visible_evidence: readStringArray(value.visible_evidence, 20, 400),
      work_relevance: readString(value.work_relevance, 2000),
      uncertainty: readStringArray(value.uncertainty, 20, 300),
      recommended_target_hint: readTargetHint(value.recommended_target_hint)
    };
  } catch {
    return undefined;
  }
}

function extractFirstJsonObject(content: string): string | undefined {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start === -1 || end <= start) return undefined;
  return content.slice(start, end + 1);
}

function readString(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length <= maxLength ? normalized : `${normalized.slice(0, maxLength - 3)}...`;
}

function readStringArray(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => readString(item, maxLength)).filter(Boolean).slice(0, maxItems);
}

function readTargetHint(value: unknown): VisionUnderstandingPacket["recommended_target_hint"] {
  return value === "follow_up" || value === "badcase" || value === "goodcase" || value === "idea" || value === "verification" ? value : null;
}
```

- [ ] **Step 5: Run focused test to confirm service still is not wired**

Run:

```bash
npm run test -- src/core/services/ai-compile-service.test.ts
```

Expected: still FAIL because `AiCompileService` has not been changed to call `VisionUnderstandingService`.

- [ ] **Step 6: Commit helper and service**

```bash
git add src/core/services/lead-image-data.ts src/core/services/vision-understanding-service.ts src/core/services/ai-compile-service.test.ts
git commit -m "feat: add vision understanding service"
```

## Task 4: Wire Image Compile Through Vision Then Text

**Files:**
- Modify: `src/core/services/ai-compile-service.ts`
- Test: `src/core/services/ai-compile-service.test.ts`

- [ ] **Step 1: Import the new service and helpers**

In `src/core/services/ai-compile-service.ts`, remove the direct `fs` import and add:

```ts
import { isImageLead, readLeadImageDataUrl, describeLeadAssetForPrompt, readLeadAsset } from "./lead-image-data";
import { VisionUnderstandingService, type VisionUnderstandingSuccess } from "./vision-understanding-service";
```

- [ ] **Step 2: Add a helper to build retryable understand failures**

Add this private method inside `AiCompileService` before `selectChatProvider`:

```ts
  private async prepareVisionUnderstandingIfNeeded(lead: Lead, actionRunId: string, actionRuns: ActionRunService): Promise<Lead | undefined> {
    if (!isImageLead(lead)) return lead;
    const existing = readVisionUnderstanding(lead);
    if (existing) return lead;

    const vision = await new VisionUnderstandingService(this.store).understandLeadImage(lead);
    if (!vision.ok) {
      actionRuns.fail(actionRunId, vision.reason, {
        compact_trace: ["Normalize: lead source preserved", "Understand: image understanding unavailable", "Result: kept as retryable Lead"],
        advanced_diagnostics: {
          stage: "understand",
          provider: vision.provider,
          model: vision.model,
          error: vision.error
        }
      });
      return this.store.updateLead(lead.id, {
        meta: {
          ...lead.meta,
          compile_failed: buildCompileFailure("understand", vision.reason, {
            provider: vision.provider,
            model: vision.model,
            error: vision.error
          })
        }
      });
    }

    return this.store.updateLead(lead.id, {
      meta: {
        ...lead.meta,
        vision_understanding: vision.understanding
      }
    });
  }
```

Add this helper function near `readMetaObject`:

```ts
function readVisionUnderstanding(lead: Lead): VisionUnderstandingSuccess | undefined {
  const value = readMetaObject(lead.meta, "vision_understanding");
  return value?.schema_version === "spa_vision_understanding.v1" ? (value as unknown as VisionUnderstandingSuccess) : undefined;
}
```

- [ ] **Step 3: Call vision before selecting the text provider**

Inside `prepareLeadDistributionCompile`, after `actionRun` is created and before `const selected = this.selectChatProvider();`, insert:

```ts
    const leadWithVision = await this.prepareVisionUnderstandingIfNeeded(lead, actionRun.id, actionRuns);
    if (!leadWithVision || readMetaObject(leadWithVision.meta, "compile_failed")?.stage === "understand") {
      return leadWithVision;
    }
```

Then replace subsequent uses of `lead` in the text compile path with `leadWithVision` for:

- `this.buildLeadDistributionCompileUserMessage(lead)`
- `normalizeLeadDistributionCompile(lead, compile)`
- `this.store.updateLead(lead.id, ...)`
- logging `lead_id`
- result refs

The user message line should become:

```ts
          this.buildLeadDistributionCompileUserMessage(leadWithVision)
```

- [ ] **Step 4: Replace direct image payload in lead distribution prompt**

In `buildLeadDistributionCompileUserMessage`, change:

```ts
    const imageDataUrl = readLeadImageDataUrl(lead);
```

to:

```ts
    const visionUnderstanding = readVisionUnderstanding(lead);
    const imageDataUrl = readLeadImageDataUrl(lead);
```

Replace the existing `imageInstruction` block with:

```ts
    const imageInstruction = isImageLead(lead)
      ? [
          "image_lead_instruction:",
          "- 这是图片/截图 Lead；图片本身是一手证据，视觉理解阶段已经先读图。",
          "- 不要把 Captured photo from telegram、Captured image、Clipboard screenshot、Image lead 这类占位文本当成内容描述。",
          "- 使用 vision_understanding_json 作为图片内容证据，再决定 target_type。",
          "- 如果图片显示问题/错误/异常，优先 badcase；显示成功路径/正向结果，优先 goodcase；显示改进想法/方案，优先 idea；只是待处理资料/知识点/普通 todo，优先 follow_up；如果已经能提炼出关键结论、证据判断或汇报 finding，使用 verification（产品语义为 Insight）。"
        ].join("\n")
      : "";
```

Add this line in the `text` array after `image_asset`:

```ts
      `vision_understanding_json: ${visionUnderstanding ? JSON.stringify(visionUnderstanding) : "none"}`,
```

Replace the final image-content return branch with:

```ts
    return { role: "user", content: text };
```

This makes lead distribution compile text-only after the vision packet exists.

- [ ] **Step 5: Remove duplicate private image helpers**

Delete private copies of these functions from `src/core/services/ai-compile-service.ts` because they now come from `lead-image-data.ts`:

```ts
function isImageLead(lead?: Lead): boolean
function readLeadAsset(lead?: Lead): Record<string, unknown> | undefined
function readLeadImageDataUrl(lead: Lead): string | undefined
function describeLeadAssetForPrompt(lead: Lead): string
```

- [ ] **Step 6: Run focused tests**

Run:

```bash
npm run test -- src/core/services/ai-compile-service.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/core/services/ai-compile-service.ts src/core/services/ai-compile-service.test.ts
git commit -m "feat: route image compile through vision provider"
```

## Task 5: Renderer Vision Provider Settings

**Files:**
- Modify: `src/renderer/types.ts`
- Modify: `src/renderer/api.ts`
- Modify: `src/renderer/features/agent/brain-workspace.tsx`
- Test: `src/renderer/features/agent/brain-workspace.test.tsx`

- [ ] **Step 1: Write failing UI test**

In `mockBrainApi()` in `src/renderer/features/agent/brain-workspace.test.tsx`, add `vision_providers` to the `loadBrainConfig` mock:

```ts
      vision_providers: {
        siliconflow: { provider: "siliconflow", base_url: "https://api.siliconflow.cn/v1", api_key: "", configured: false, model: "Qwen/Qwen3.6-35B-A3B", temperature: 0, max_tokens: 5000, enabled: false },
        custom: { provider: "custom", base_url: "", api_key: "", configured: false, model: "", temperature: 0, max_tokens: 5000, enabled: false }
      }
```

Add `testBrainVision` and `updateBrainVisionConfigs` to the hoisted mock:

```ts
  testBrainVision: vi.fn(),
  updateBrainVisionConfigs: vi.fn(),
```

Add this test:

```ts
it("saves Vision API Provider without replacing the active text provider", async () => {
  const user = userEvent.setup();
  api.updateBrainVisionConfigs.mockResolvedValueOnce({
    providers: {
      openai: { provider: "openai", base_url: "https://api.openai.test/v1", api_key: "sk-t...test", configured: true, model: "gpt-test", temperature: 0.2, max_tokens: 1200, enabled: true },
      deepseek: { provider: "deepseek", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false },
      glm: { provider: "glm", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false },
      custom: { provider: "custom", base_url: "", api_key: "", configured: false, model: "", temperature: 0.2, max_tokens: 1200, enabled: false }
    },
    vision_providers: {
      siliconflow: { provider: "siliconflow", base_url: "https://api.siliconflow.cn/v1", api_key: "visi...-key", configured: true, model: "Qwen/Qwen3.6-35B-A3B", temperature: 0, max_tokens: 5000, enabled: true },
      custom: { provider: "custom", base_url: "", api_key: "", configured: false, model: "", temperature: 0, max_tokens: 5000, enabled: false }
    }
  });

  render(<BrainWorkspace t={createTranslator("en")} />);
  await user.click(await screen.findByRole("button", { name: "Model API" }));

  expect(screen.getByText("Vision API Provider")).toBeTruthy();
  await user.type(screen.getByLabelText("Vision API Key"), "vision-key");
  await user.click(screen.getByRole("button", { name: /Save vision config/i }));

  expect(api.updateBrainVisionConfigs).toHaveBeenCalledWith({
    siliconflow: expect.objectContaining({
      base_url: "https://api.siliconflow.cn/v1",
      model: "Qwen/Qwen3.6-35B-A3B",
      enabled: true,
      api_key: "vision-key"
    })
  });
  expect(api.updateBrainConfigs).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Run failing UI test**

Run:

```bash
npm run test -- src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: FAIL because renderer API helpers and UI fields do not exist.

- [ ] **Step 3: Add renderer API helpers**

In `src/renderer/api.ts`, import `BrainVisionProvider` and `BrainVisionTestResult`.

Add:

```ts
export async function updateBrainVisionConfigs(
  providers: Partial<Record<BrainVisionProvider, BrainProviderConfigPatchInput>>
): Promise<BrainConfigResponse> {
  return apiSend("/brain/vision-config", "PATCH", { providers });
}

export async function testBrainVision(provider: BrainVisionProvider): Promise<BrainVisionTestResult> {
  return apiSend("/brain/vision-test", "POST", { provider, dry_run: true });
}
```

- [ ] **Step 4: Update BrainWorkspace imports and state**

In `src/renderer/features/agent/brain-workspace.tsx`, import:

```ts
  testBrainVision,
  updateBrainVisionConfigs,
```

Import `brainVisionProviderLabels` from `../../app-constants`.

Import `brainVisionProviderTypes` from `../../../shared/types`.

Import `BrainVisionProvider` in the type import block.

Add state inside `ModelProviderConfig`:

```ts
  const [visionProvider, setVisionProvider] = useState<BrainVisionProvider>("siliconflow");
  const [visionApiKeyInput, setVisionApiKeyInput] = useState("");
  const [visionApiKeyEditing, setVisionApiKeyEditing] = useState(false);
```

After setting `provider` on load, add:

```ts
        const activeVision =
          brainVisionProviderTypes.find((item) => nextConfig.vision_providers[item].enabled) ??
          brainVisionProviderTypes.find((item) => nextConfig.vision_providers[item].configured) ??
          "siliconflow";
        setVisionProvider(activeVision);
        setVisionApiKeyInput("");
        setVisionApiKeyEditing(false);
```

Add:

```ts
  const visionProviderConfig = config?.vision_providers[visionProvider];
```

Add patch and save helpers:

```ts
  function patchVisionProviderConfig(patch: Partial<BrainLlmProviderPublicConfig>) {
    setConfig((current) => {
      const currentProviderConfig = current?.vision_providers[visionProvider];
      if (!current || !currentProviderConfig) return current;

      return {
        ...current,
        vision_providers: {
          ...current.vision_providers,
          [visionProvider]: {
            ...currentProviderConfig,
            ...patch
          }
        }
      };
    });
  }

  function changeVisionApiKeyInput(value: string) {
    const maskedApiKey = visionProviderConfig?.api_key ?? "";
    setVisionApiKeyEditing(true);

    if (maskedApiKey && value.startsWith(maskedApiKey)) {
      setVisionApiKeyInput(value.slice(maskedApiKey.length));
      return;
    }
    if (maskedApiKey && maskedApiKey.startsWith(value)) {
      setVisionApiKeyInput("");
      return;
    }
    setVisionApiKeyInput(value);
  }

  async function saveVisionConfig() {
    const currentProviderConfig = config?.vision_providers[visionProvider];
    if (!config || !currentProviderConfig) return;
    setSaving(true);
    setMessage(undefined);
    try {
      const providerPatch = {
        base_url: currentProviderConfig.base_url,
        model: currentProviderConfig.model,
        temperature: currentProviderConfig.temperature,
        max_tokens: currentProviderConfig.max_tokens,
        enabled: true,
        ...(visionApiKeyEditing && visionApiKeyInput.trim() ? { api_key: visionApiKeyInput } : {})
      };
      const updated = await updateBrainVisionConfigs({ [visionProvider]: providerPatch });
      setConfig(updated);
      setVisionApiKeyInput("");
      setVisionApiKeyEditing(false);
      setMessage(`${brainVisionProviderLabels[visionProvider]} vision config saved.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Vision config save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function runVisionTest() {
    setSaving(true);
    setMessage(undefined);
    try {
      const result = await testBrainVision(visionProvider);
      setMessage(result.ok ? "Vision provider is configured." : `Vision provider is not ready: ${result.reason ?? result.error ?? "unknown"}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Vision test failed.");
    } finally {
      setSaving(false);
    }
  }
```

- [ ] **Step 5: Render Vision Provider section**

After the existing `Model API Provider` section, add:

```tsx
      <section className="brain-section">
        <div className="brain-section-head">
          <div>
            <span className="type-pill type-gap">Vision</span>
            <h2>Vision API Provider</h2>
          </div>
          <div className="detail-actions">
            <button className="mini-button" disabled={saving} type="button" onClick={() => void runVisionTest()}>
              <BrainCircuit size={16} />
              <span>{t("common.test")}</span>
            </button>
            <button className="primary-button" disabled={saving} type="button" onClick={() => void saveVisionConfig()}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              <span>Save vision config</span>
            </button>
          </div>
        </div>

        <div className="field-grid model-config-grid">
          <label>
            <span>{t("common.provider")}</span>
            <select
              value={visionProvider}
              onChange={(event) => {
                setVisionProvider(event.target.value as BrainVisionProvider);
                setVisionApiKeyInput("");
                setVisionApiKeyEditing(false);
              }}
            >
              {brainVisionProviderTypes.map((item) => (
                <option key={item} value={item}>
                  {brainVisionProviderLabels[item]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{t("common.baseUrl")}</span>
            <input value={visionProviderConfig.base_url} onChange={(event) => patchVisionProviderConfig({ base_url: event.target.value })} />
          </label>
          <label>
            <span>{t("common.model")}</span>
            <input value={visionProviderConfig.model} onChange={(event) => patchVisionProviderConfig({ model: event.target.value })} />
          </label>
          <label>
            <span>Vision API Key</span>
            <input
              aria-label="Vision API Key"
              type="password"
              value={visionApiKeyEditing ? visionApiKeyInput : visionProviderConfig.api_key}
              onChange={(event) => changeVisionApiKeyInput(event.target.value)}
            />
          </label>
          <label>
            <span>{t("common.maxTokens")}</span>
            <input
              type="number"
              min={256}
              value={visionProviderConfig.max_tokens}
              onChange={(event) => patchVisionProviderConfig({ max_tokens: Number(event.target.value) })}
            />
          </label>
        </div>
      </section>
```

If the component currently checks `!config || !providerConfig || !productSettings`, change it to:

```ts
  if (!config || !providerConfig || !visionProviderConfig || !productSettings) {
```

- [ ] **Step 6: Run UI test**

Run:

```bash
npm run test -- src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/renderer/types.ts src/renderer/api.ts src/renderer/app-constants.ts src/renderer/features/agent/brain-workspace.tsx src/renderer/features/agent/brain-workspace.test.tsx
git commit -m "feat: add vision provider settings"
```

## Task 6: Documentation, PRD, And Acceptance Notes

**Files:**
- Modify: `docs/superpowers/specs/2026-05-26-brain-vision-provider-design.md`
- Modify: `prd/change-log.md`
- Create: `test-plans/2026-05-26-brain-vision-provider-cases.md`

- [ ] **Step 1: Add acceptance cases document**

Create `test-plans/2026-05-26-brain-vision-provider-cases.md`:

```md
# Brain Vision Provider Acceptance Cases

## SPA-VISION-001: Configure SiliconFlow Without Replacing Text Provider

1. Open Brain > Model API.
2. Save a text provider such as DeepSeek or OpenAI as active.
3. Save Vision API Provider as SiliconFlow with base URL `https://api.siliconflow.cn/v1` and model `Qwen/Qwen3.6-35B-A3B`.
4. Reload the Brain settings page.

Expected:

- The text provider remains active.
- SiliconFlow vision provider remains configured.
- The two save actions do not disable each other.

## SPA-VISION-002: Image Lead Uses Vision Then Text Compile

1. Create an image Lead with a local image asset.
2. Configure SiliconFlow Vision Provider.
3. Configure a text provider.
4. Run AI Compile.

Expected:

- The first model request goes to the Vision Provider and includes `image_url`.
- The second model request goes to the text provider and includes `spa_vision_understanding.v1` as text evidence.
- The final artifact stores both `vision_understanding` and `lead_distribution_compile` diagnostics.

## SPA-VISION-003: Missing Vision Provider Keeps Lead Retryable

1. Create an image Lead with a local image asset.
2. Configure only a text provider.
3. Run AI Compile.

Expected:

- No text provider call is made for the image placeholder.
- The Lead remains in Inbox.
- `compile_failed.stage` is `understand`.
- `compile_failed.reason` is `missing_vision_provider`.

## SPA-VISION-004: Text Leads Do Not Call Vision Provider

1. Configure both Vision Provider and text provider.
2. Create a text-only Lead.
3. Run AI Compile.

Expected:

- The text provider is called directly.
- Vision Provider is not called.
```

- [ ] **Step 2: Add implementation completion note**

In `prd/change-log.md`, add a new 2026-05-26 bullet directly under the existing Vision Provider decision bullet:

```md
- Implemented the Brain Vision Provider V0 foundation: SiliconFlow/Qwen vision config is separate from the active text Model API Provider, image Leads produce a local `spa_vision_understanding.v1` packet before downstream text compile, and missing vision config keeps image Leads retryable with `missing_vision_provider` diagnostics.
```

- [ ] **Step 3: Run doc diff check**

Run:

```bash
git diff --check -- docs/superpowers/specs/2026-05-26-brain-vision-provider-design.md prd/change-log.md test-plans/2026-05-26-brain-vision-provider-cases.md
```

Expected: no output.

- [ ] **Step 4: Commit**

```bash
git add docs/superpowers/specs/2026-05-26-brain-vision-provider-design.md prd/requirements.md prd/brain-prompts.md prd/change-log.md test-plans/2026-05-26-brain-vision-provider-cases.md
git commit -m "docs: specify brain vision provider"
```

## Task 7: Full Verification

**Files:**
- Read: `package.json`
- No code changes unless a verification failure points to a specific file changed in earlier tasks.

- [ ] **Step 1: Run focused test set**

Run:

```bash
npm run test -- src/core/brain.test.ts src/core/brain-agent-api.test.ts src/core/services/ai-compile-service.test.ts src/renderer/features/agent/brain-workspace.test.tsx
```

Expected: PASS.

- [ ] **Step 2: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 3: Run shell architecture guard**

Run:

```bash
npm run shell:guard
```

Expected: PASS. This confirms the work did not touch legacy Electron shell boundaries.

- [ ] **Step 4: Check git status**

Run:

```bash
git status --short --branch
```

Expected:

- Current branch is still the intended working branch.
- Only expected files from this plan are modified, or the working tree is clean after commits.
- Pre-existing unrelated files, if any, are not reverted.

## Self-Review

Spec coverage:

- Independent Vision Provider: Tasks 1, 2, and 5.
- SiliconFlow/Qwen defaults: Tasks 1 and 2.
- OpenAI-compatible request with `image_url`, `enable_thinking: false`, and JSON output: Tasks 1 and 3.
- Two-stage image compile: Tasks 3 and 4.
- Text Leads skip Vision Provider: Task 6 acceptance case plus Task 4 behavior.
- Missing/failing vision remains retryable: Tasks 3 and 4.
- Settings UX: Task 5.
- Runtime capability visibility: Task 2.
- PRD/test documentation: Task 6.

Placeholder scan:

- This plan contains no `TBD`, `TODO`, or "similar to" steps.
- Each new type, method, helper, and route referenced by later tasks is introduced in an earlier task.

Type consistency:

- Provider type names are `BrainProvider` for text and `BrainVisionProvider` for vision.
- Public config field is `vision_providers`.
- Vision packet field is `vision_understanding`.
- Failure reason is `missing_vision_provider`.
