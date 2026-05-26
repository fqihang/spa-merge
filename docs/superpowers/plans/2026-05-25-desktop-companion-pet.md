# Desktop Companion Pet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build SPA Pet V0: two selectable pixel companion icons with identical behavior, a separate desktop pet surface, auto-dismissing capture-success bubbles, and very low-frequency feature reminder bubbles.

**Architecture:** Add a shared Pet notification contract in core and renderer, persist product settings and notification queue in SQLite, and launch the same Wails binary in a `pet-companion` mode as a small frameless always-on-top helper process. Main SPA owns core startup and settings; the Pet process connects to the existing local API and never starts a second core.

**Tech Stack:** Wails v2 + Go shell, React/Vite/TypeScript renderer, Express TypeScript core, better-sqlite3, Vitest, Go tests.

---

## File Structure

- Create `src/shared/pet.ts`: Pet persona constants, notification schema types, and helper defaults shared by core and renderer.
- Modify `src/shared/types.ts`: Export `PetPersona`, `PetNotification`, `PetNotificationInput`, `PetNotificationAction`, and add Pet fields to `ProductSettings`.
- Create `src/core/services/pet-notification-service.ts`: Queue/list/acknowledge Pet notifications through `MemoryStore`.
- Modify `src/core/db.ts`: Add `pet_notifications` table, indexes, store methods, and Pet setting defaults.
- Modify `src/core/server.ts`: Add product settings schema fields and `/pet/notifications` API routes.
- Modify capture entry points in `src/core/server.ts` and capture service call sites: enqueue capture-success notifications after Inbox Lead creation.
- Create `src/renderer/features/pet/pet-assets.tsx`: Pixel Assistant Boy/Girl icon components.
- Create `src/renderer/features/pet/pet-companion.tsx`: Small Pet desktop surface and bubble UI.
- Create `src/renderer/features/pet/pet-settings.tsx`: Settings panel for enable, persona choice, summon/hide, and refresh.
- Modify `src/renderer/features/agent/agent-workspace.tsx`: Render `PetSettingsPanel` in Brain/Product settings.
- Modify `src/renderer/App.tsx`: Route to `PetCompanionApp` when shell surface is `pet-companion`.
- Modify `src/renderer/shell-bridge.ts` and `src/renderer/env.d.ts`: Add Wails methods for shell surface and Pet visibility controls.
- Modify `wails/app.go`: Add shell mode, Pet helper launch/terminate methods, and Wails bindings.
- Modify `wails/main.go`: Build compact frameless always-on-top app options in Pet companion mode.
- Modify `wails/app_test.go`: Add shell-mode and Pet command tests.
- Create `src/core/services/pet-notification-service.test.ts`: Core queue behavior tests.
- Create `src/renderer/features/pet/pet-companion.test.tsx`: Renderer behavior tests.
- Modify `prd/requirements.md`, `prd/development-plan.md`, and `prd/change-log.md`: Keep requirements aligned if implementation discovers a necessary scope correction.

## Task 1: Shared Pet Types And Product Settings

**Files:**
- Create: `src/shared/pet.ts`
- Modify: `src/shared/types.ts`
- Modify: `src/core/db.ts`
- Modify: `src/core/server.ts`
- Test: `src/core/services/pet-notification-service.test.ts`

- [ ] **Step 1: Write the failing settings/defaults test**

Create `src/core/services/pet-notification-service.test.ts` with this initial test:

```ts
import { describe, expect, it } from "vitest";
import { MemoryStore } from "../db";

describe("Pet product settings", () => {
  it("defaults Pet to disabled with Assistant Boy persona and auto-dismiss capture bubbles", () => {
    const store = new MemoryStore(":memory:");

    expect(store.getProductSettings()).toMatchObject({
      auto_compile_new_leads: false,
      archive_vault_path: "",
      pet_enabled: false,
      pet_persona: "assistant_boy",
      pet_capture_bubble_auto_dismiss_ms: 4000,
      pet_future_reminders_enabled: true,
      pet_future_reminder_frequency: "daily"
    });
  });
});
```

- [ ] **Step 2: Run the failing test**

Run:

```bash
npm run test -- src/core/services/pet-notification-service.test.ts
```

Expected: FAIL because `pet_enabled`, `pet_persona`, and related fields are not defined.

- [ ] **Step 3: Add shared Pet types**

Create `src/shared/pet.ts`:

```ts
export const petPersonas = ["assistant_boy", "assistant_girl"] as const;

export const petNotificationKinds = ["capture_success", "feature_reminder"] as const;

export const petNotificationSources = [
  "codex",
  "claude_code",
  "seatalk",
  "telegram",
  "obsidian",
  "browser",
  "api",
  "system"
] as const;

export const petNotificationActions = ["open", "dismiss"] as const;

export const defaultPetSettings = {
  pet_enabled: false,
  pet_persona: "assistant_boy" as const,
  pet_capture_bubble_auto_dismiss_ms: 4000,
  pet_future_reminders_enabled: true,
  pet_future_reminder_frequency: "daily" as const
};

export type PetPersona = (typeof petPersonas)[number];
export type PetNotificationKind = (typeof petNotificationKinds)[number];
export type PetNotificationSource = (typeof petNotificationSources)[number];
export type PetNotificationAction = (typeof petNotificationActions)[number];
export type PetFutureReminderFrequency = "daily" | "startup_only" | "off";
```

- [ ] **Step 4: Extend exported shared types**

Modify `src/shared/types.ts` imports at the top if needed:

```ts
import type {
  PetFutureReminderFrequency,
  PetNotificationAction,
  PetNotificationKind,
  PetNotificationSource,
  PetPersona
} from "./pet";
```

Replace the existing `ProductSettings` block with:

```ts
export interface ProductSettings {
  auto_compile_new_leads: boolean;
  archive_vault_path: string;
  pet_enabled: boolean;
  pet_persona: PetPersona;
  pet_capture_bubble_auto_dismiss_ms: number;
  pet_future_reminders_enabled: boolean;
  pet_future_reminder_frequency: PetFutureReminderFrequency;
}

export type ProductSettingsPatch = Partial<ProductSettings>;

export interface PetNotification {
  id: string;
  created_at: string;
  updated_at: string;
  kind: PetNotificationKind;
  source: PetNotificationSource;
  title: string;
  body: string;
  target_kind: "lead" | "thread" | "project" | "agent" | "settings" | "none";
  target_id: string;
  action: PetNotificationAction;
  status: "queued" | "shown" | "dismissed" | "opened";
  auto_dismiss_ms: number;
  dedupe_key: string;
  metadata: Record<string, unknown>;
}

export interface PetNotificationInput {
  kind: PetNotificationKind;
  source: PetNotificationSource;
  title: string;
  body?: string;
  target_kind?: PetNotification["target_kind"];
  target_id?: string;
  action?: PetNotificationAction;
  auto_dismiss_ms?: number;
  dedupe_key?: string;
  metadata?: Record<string, unknown>;
}
```

- [ ] **Step 5: Update DB settings defaults**

Modify `src/core/db.ts` imports:

```ts
import { defaultPetSettings, petPersonas } from "../shared/pet";
```

Replace `getProductSettings()` with:

```ts
  getProductSettings(): ProductSettings {
    const raw = this.readStoreMeta("product_settings");
    if (!raw) {
      return { auto_compile_new_leads: false, archive_vault_path: "", ...defaultPetSettings };
    }
    try {
      const value = JSON.parse(raw) as Partial<ProductSettings>;
      const persona = petPersonas.includes(value.pet_persona as ProductSettings["pet_persona"])
        ? (value.pet_persona as ProductSettings["pet_persona"])
        : defaultPetSettings.pet_persona;
      return {
        auto_compile_new_leads: Boolean(value.auto_compile_new_leads),
        archive_vault_path: typeof value.archive_vault_path === "string" ? expandHomePath(value.archive_vault_path) : "",
        pet_enabled: typeof value.pet_enabled === "boolean" ? value.pet_enabled : defaultPetSettings.pet_enabled,
        pet_persona: persona,
        pet_capture_bubble_auto_dismiss_ms:
          typeof value.pet_capture_bubble_auto_dismiss_ms === "number" && value.pet_capture_bubble_auto_dismiss_ms >= 1500
            ? Math.min(15_000, Math.round(value.pet_capture_bubble_auto_dismiss_ms))
            : defaultPetSettings.pet_capture_bubble_auto_dismiss_ms,
        pet_future_reminders_enabled:
          typeof value.pet_future_reminders_enabled === "boolean"
            ? value.pet_future_reminders_enabled
            : defaultPetSettings.pet_future_reminders_enabled,
        pet_future_reminder_frequency:
          value.pet_future_reminder_frequency === "startup_only" || value.pet_future_reminder_frequency === "off"
            ? value.pet_future_reminder_frequency
            : defaultPetSettings.pet_future_reminder_frequency
      };
    } catch {
      return { auto_compile_new_leads: false, archive_vault_path: "", ...defaultPetSettings };
    }
  }
```

Replace `updateProductSettings()` with:

```ts
  updateProductSettings(patch: ProductSettingsPatch): ProductSettings {
    const existing = this.getProductSettings();
    const next: ProductSettings = {
      ...existing,
      auto_compile_new_leads: patch.auto_compile_new_leads ?? existing.auto_compile_new_leads,
      archive_vault_path: patch.archive_vault_path === undefined ? existing.archive_vault_path : expandHomePath(patch.archive_vault_path),
      pet_enabled: patch.pet_enabled ?? existing.pet_enabled,
      pet_persona: patch.pet_persona ?? existing.pet_persona,
      pet_capture_bubble_auto_dismiss_ms:
        patch.pet_capture_bubble_auto_dismiss_ms === undefined
          ? existing.pet_capture_bubble_auto_dismiss_ms
          : Math.min(15_000, Math.max(1500, Math.round(patch.pet_capture_bubble_auto_dismiss_ms))),
      pet_future_reminders_enabled: patch.pet_future_reminders_enabled ?? existing.pet_future_reminders_enabled,
      pet_future_reminder_frequency: patch.pet_future_reminder_frequency ?? existing.pet_future_reminder_frequency
    };
    this.writeStoreMeta("product_settings", JSON.stringify(next));
    return next;
  }
```

- [ ] **Step 6: Update product settings API schema**

Modify `productSettingsPatchSchema` in `src/core/server.ts`:

```ts
const productSettingsPatchSchema = z
  .object({
    auto_compile_new_leads: z.boolean().optional(),
    archive_vault_path: z.string().optional(),
    pet_enabled: z.boolean().optional(),
    pet_persona: z.enum(petPersonas).optional(),
    pet_capture_bubble_auto_dismiss_ms: z.number().int().min(1500).max(15000).optional(),
    pet_future_reminders_enabled: z.boolean().optional(),
    pet_future_reminder_frequency: z.enum(["daily", "startup_only", "off"]).optional()
  })
  .strict();
```

Add this import in `src/core/server.ts`:

```ts
import { petPersonas } from "../shared/pet";
```

- [ ] **Step 7: Run tests**

Run:

```bash
npm run test -- src/core/services/pet-notification-service.test.ts
npm run typecheck
```

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/shared/pet.ts src/shared/types.ts src/core/db.ts src/core/server.ts src/core/services/pet-notification-service.test.ts
git commit -m "feat: add pet settings contract"
```

## Task 2: Pet Notification Queue And API

**Files:**
- Create: `src/core/services/pet-notification-service.ts`
- Modify: `src/core/db.ts`
- Modify: `src/core/server.ts`
- Test: `src/core/services/pet-notification-service.test.ts`

- [ ] **Step 1: Add failing notification queue tests**

Append to `src/core/services/pet-notification-service.test.ts`:

```ts
import { PetNotificationService } from "./pet-notification-service";

describe("PetNotificationService", () => {
  it("queues capture success notifications with default auto-dismiss", () => {
    const store = new MemoryStore(":memory:");
    const service = new PetNotificationService(store);

    const notification = service.enqueue({
      kind: "capture_success",
      source: "codex",
      title: "Saved to Inbox",
      body: "Codex note accepted by SPA.",
      target_kind: "lead",
      target_id: "lead-1"
    });

    expect(notification).toMatchObject({
      kind: "capture_success",
      source: "codex",
      title: "Saved to Inbox",
      target_kind: "lead",
      target_id: "lead-1",
      status: "queued",
      auto_dismiss_ms: 4000
    });
  });

  it("dedupes active notification keys", () => {
    const store = new MemoryStore(":memory:");
    const service = new PetNotificationService(store);

    const first = service.enqueue({
      kind: "capture_success",
      source: "seatalk",
      title: "Saved to Inbox",
      dedupe_key: "capture:seatalk:message-1"
    });
    const second = service.enqueue({
      kind: "capture_success",
      source: "seatalk",
      title: "Saved to Inbox",
      dedupe_key: "capture:seatalk:message-1"
    });

    expect(second.id).toBe(first.id);
    expect(service.listQueued({ limit: 10 })).toHaveLength(1);
  });

  it("marks notifications opened and removes them from queued list", () => {
    const store = new MemoryStore(":memory:");
    const service = new PetNotificationService(store);
    const notification = service.enqueue({ kind: "feature_reminder", source: "system", title: "AI Compile is ready" });

    service.mark(notification.id, "opened");

    expect(service.listQueued({ limit: 10 })).toHaveLength(0);
    expect(store.getPetNotification(notification.id)?.status).toBe("opened");
  });
});
```

- [ ] **Step 2: Run failing tests**

Run:

```bash
npm run test -- src/core/services/pet-notification-service.test.ts
```

Expected: FAIL because `PetNotificationService` and store methods do not exist.

- [ ] **Step 3: Add DB table and store methods**

In `src/core/db.ts`, add the `pet_notifications` table inside `migrate()`:

```ts
      CREATE TABLE IF NOT EXISTS pet_notifications (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        kind TEXT NOT NULL,
        source TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        target_kind TEXT NOT NULL DEFAULT 'none',
        target_id TEXT NOT NULL DEFAULT '',
        action TEXT NOT NULL DEFAULT 'open',
        status TEXT NOT NULL DEFAULT 'queued',
        auto_dismiss_ms INTEGER NOT NULL DEFAULT 4000,
        dedupe_key TEXT NOT NULL DEFAULT '',
        metadata_json TEXT NOT NULL DEFAULT '{}'
      );
```

Add indexes near the other indexes:

```ts
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_pet_notifications_status_created ON pet_notifications(status, created_at);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_pet_notifications_active_dedupe
        ON pet_notifications(dedupe_key)
        WHERE dedupe_key <> '' AND status IN ('queued', 'shown');
    `);
```

Add store methods near product settings methods:

```ts
  createPetNotification(input: PetNotificationInput): PetNotification {
    const now = new Date().toISOString();
    const id = `pet-${crypto.randomUUID()}`;
    const settings = this.getProductSettings();
    const notification: PetNotification = {
      id,
      created_at: now,
      updated_at: now,
      kind: input.kind,
      source: input.source,
      title: input.title.trim().slice(0, 120),
      body: (input.body ?? "").trim().slice(0, 500),
      target_kind: input.target_kind ?? "none",
      target_id: input.target_id ?? "",
      action: input.action ?? "open",
      status: "queued",
      auto_dismiss_ms: input.auto_dismiss_ms ?? settings.pet_capture_bubble_auto_dismiss_ms,
      dedupe_key: input.dedupe_key ?? "",
      metadata: input.metadata ?? {}
    };

    if (notification.dedupe_key) {
      const existing = this.db
        .prepare("SELECT * FROM pet_notifications WHERE dedupe_key = ? AND status IN ('queued', 'shown') LIMIT 1")
        .get(notification.dedupe_key) as PetNotificationRow | undefined;
      if (existing) return mapPetNotificationRow(existing);
    }

    this.db
      .prepare(
        `INSERT INTO pet_notifications (
          id, created_at, updated_at, kind, source, title, body, target_kind, target_id,
          action, status, auto_dismiss_ms, dedupe_key, metadata_json
        ) VALUES (
          @id, @created_at, @updated_at, @kind, @source, @title, @body, @target_kind, @target_id,
          @action, @status, @auto_dismiss_ms, @dedupe_key, @metadata_json
        )`
      )
      .run({ ...notification, metadata_json: JSON.stringify(notification.metadata) });
    return notification;
  }

  listPetNotifications(input: { status?: PetNotification["status"]; after?: string; limit?: number } = {}): PetNotification[] {
    const where: string[] = [];
    const params: Record<string, unknown> = { limit: Math.min(50, Math.max(1, input.limit ?? 10)) };
    if (input.status) {
      where.push("status = @status");
      params.status = input.status;
    }
    if (input.after) {
      where.push("created_at > @after");
      params.after = input.after;
    }
    const sqlWhere = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const rows = this.db
      .prepare(`SELECT * FROM pet_notifications ${sqlWhere} ORDER BY created_at ASC LIMIT @limit`)
      .all(params) as PetNotificationRow[];
    return rows.map(mapPetNotificationRow);
  }

  getPetNotification(id: string): PetNotification | undefined {
    const row = this.db.prepare("SELECT * FROM pet_notifications WHERE id = ?").get(id) as PetNotificationRow | undefined;
    return row ? mapPetNotificationRow(row) : undefined;
  }

  markPetNotification(id: string, status: PetNotification["status"]): PetNotification {
    const now = new Date().toISOString();
    this.db.prepare("UPDATE pet_notifications SET status = ?, updated_at = ? WHERE id = ?").run(status, now, id);
    const notification = this.getPetNotification(id);
    if (!notification) throw new Error(`Pet notification not found: ${id}`);
    return notification;
  }
```

Add row mapper near other mappers:

```ts
type PetNotificationRow = Omit<PetNotification, "metadata"> & { metadata_json: string };

function mapPetNotificationRow(row: PetNotificationRow): PetNotification {
  return {
    id: row.id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    kind: row.kind,
    source: row.source,
    title: row.title,
    body: row.body,
    target_kind: row.target_kind,
    target_id: row.target_id,
    action: row.action,
    status: row.status,
    auto_dismiss_ms: row.auto_dismiss_ms,
    dedupe_key: row.dedupe_key,
    metadata: parseJsonObject(row.metadata_json)
  };
}

function parseJsonObject(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
```

- [ ] **Step 4: Add service wrapper**

Create `src/core/services/pet-notification-service.ts`:

```ts
import type { MemoryStore } from "../db";
import type { PetNotification, PetNotificationInput } from "../../shared/types";

export class PetNotificationService {
  constructor(private readonly store: MemoryStore) {}

  enqueue(input: PetNotificationInput): PetNotification {
    return this.store.createPetNotification(input);
  }

  listQueued(input: { after?: string; limit?: number } = {}): PetNotification[] {
    return this.store.listPetNotifications({ status: "queued", ...input });
  }

  mark(id: string, status: Extract<PetNotification["status"], "shown" | "dismissed" | "opened">): PetNotification {
    return this.store.markPetNotification(id, status);
  }
}
```

- [ ] **Step 5: Add HTTP routes**

In `src/core/server.ts`, instantiate service near other services:

```ts
const petNotifications = new PetNotificationService(store);
```

Add import:

```ts
import { PetNotificationService } from "./services/pet-notification-service";
```

Add schemas:

```ts
const petNotificationListSchema = z.object({
  after: z.string().optional(),
  limit: z.coerce.number().int().positive().max(50).optional()
});

const petNotificationMarkSchema = z
  .object({
    status: z.enum(["shown", "dismissed", "opened"])
  })
  .strict();
```

Add routes:

```ts
  app.get("/pet/notifications", (request, response, next) => {
    try {
      response.json(petNotifications.listQueued(petNotificationListSchema.parse(request.query)));
    } catch (error) {
      next(error);
    }
  });

  app.patch("/pet/notifications/:id", (request, response, next) => {
    try {
      const input = petNotificationMarkSchema.parse(request.body);
      response.json(petNotifications.mark(request.params.id, input.status));
    } catch (error) {
      next(error);
    }
  });
```

- [ ] **Step 6: Run tests**

Run:

```bash
npm run test -- src/core/services/pet-notification-service.test.ts
npm run typecheck
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/core/db.ts src/core/server.ts src/core/services/pet-notification-service.ts src/core/services/pet-notification-service.test.ts
git commit -m "feat: add pet notification queue"
```

## Task 3: Capture Success Notification Emission

**Files:**
- Modify: `src/core/server.ts`
- Modify: `src/core/services/capture-task.test.ts`
- Test: `src/core/services/pet-notification-service.test.ts`

- [ ] **Step 1: Write failing capture notification test**

Append to `src/core/services/pet-notification-service.test.ts`:

```ts
describe("capture success notification content", () => {
  it("creates source-specific capture confirmation copy", () => {
    const store = new MemoryStore(":memory:");
    const service = new PetNotificationService(store);

    const notification = service.enqueueCaptureSuccess({
      source: "codex",
      leadId: "lead-123",
      sourceLabel: "Codex",
      destination: "Inbox"
    });

    expect(notification).toMatchObject({
      kind: "capture_success",
      source: "codex",
      title: "Saved to Inbox",
      body: "Codex sent a new Lead to SPA Inbox.",
      target_kind: "lead",
      target_id: "lead-123",
      dedupe_key: "capture:codex:lead-123"
    });
  });
});
```

- [ ] **Step 2: Run failing test**

Run:

```bash
npm run test -- src/core/services/pet-notification-service.test.ts
```

Expected: FAIL because `enqueueCaptureSuccess()` does not exist.

- [ ] **Step 3: Add capture helper**

Add to `PetNotificationService`:

```ts
  enqueueCaptureSuccess(input: {
    source: PetNotificationInput["source"];
    leadId: string;
    sourceLabel: string;
    destination?: string;
  }): PetNotification {
    const destination = input.destination ?? "Inbox";
    return this.enqueue({
      kind: "capture_success",
      source: input.source,
      title: `Saved to ${destination}`,
      body: `${input.sourceLabel} sent a new Lead to SPA ${destination}.`,
      target_kind: "lead",
      target_id: input.leadId,
      action: "open",
      dedupe_key: `capture:${input.source}:${input.leadId}`
    });
  }
```

- [ ] **Step 4: Emit from Lead creation route**

In `src/core/server.ts`, find the route that creates Leads and, immediately after `const lead = store.createLead(...)`, add:

```ts
      petNotifications.enqueueCaptureSuccess({
        source: normalizePetSource(lead.source),
        leadId: lead.id,
        sourceLabel: displayPetSource(lead.source),
        destination: "Inbox"
      });
```

Add helpers near other server helpers:

```ts
function normalizePetSource(source: string): PetNotificationInput["source"] {
  const normalized = source.toLowerCase();
  if (normalized.includes("codex")) return "codex";
  if (normalized.includes("claude")) return "claude_code";
  if (normalized.includes("seatalk")) return "seatalk";
  if (normalized.includes("telegram")) return "telegram";
  if (normalized.includes("obsidian")) return "obsidian";
  if (normalized.includes("browser") || normalized.includes("chrome")) return "browser";
  return "api";
}

function displayPetSource(source: string): string {
  const normalized = source.toLowerCase();
  if (normalized.includes("codex")) return "Codex";
  if (normalized.includes("claude")) return "Claude Code";
  if (normalized.includes("seatalk")) return "SeaTalk";
  if (normalized.includes("telegram")) return "Telegram";
  if (normalized.includes("obsidian")) return "Obsidian";
  if (normalized.includes("browser") || normalized.includes("chrome")) return "Browser";
  return "External API";
}
```

Add import:

```ts
import type { PetNotificationInput } from "../shared/types";
```

- [ ] **Step 5: Run tests**

Run:

```bash
npm run test -- src/core/services/pet-notification-service.test.ts src/core/services/capture-task.test.ts
npm run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/core/server.ts src/core/services/pet-notification-service.ts src/core/services/pet-notification-service.test.ts src/core/services/capture-task.test.ts
git commit -m "feat: notify pet after capture"
```

## Task 4: Renderer Pet Assets, Settings, And Companion Surface

**Files:**
- Create: `src/renderer/features/pet/pet-assets.tsx`
- Create: `src/renderer/features/pet/pet-settings.tsx`
- Create: `src/renderer/features/pet/pet-companion.tsx`
- Modify: `src/renderer/api.ts`
- Modify: `src/renderer/features/agent/agent-workspace.tsx`
- Modify: `src/renderer/styles.css`
- Test: `src/renderer/features/pet/pet-companion.test.tsx`

- [ ] **Step 1: Add API functions**

Modify `src/renderer/api.ts` imports to include `PetNotification`.

Add:

```ts
export async function loadPetNotifications(input: { after?: string; limit?: number } = {}): Promise<PetNotification[]> {
  return apiGet(`/pet/notifications${buildQuery({ limit: 10, ...input })}`);
}

export async function markPetNotification(id: string, status: "shown" | "dismissed" | "opened"): Promise<PetNotification> {
  return apiSend(`/pet/notifications/${id}`, "PATCH", { status });
}
```

- [ ] **Step 2: Create pixel pet assets**

Create `src/renderer/features/pet/pet-assets.tsx`:

```tsx
import type { PetPersona } from "../../../shared/pet";

type PetIconProps = {
  persona: PetPersona;
  size?: number;
};

export function PetIcon({ persona, size = 72 }: PetIconProps) {
  const isGirl = persona === "assistant_girl";
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" role="img" aria-label={isGirl ? "Assistant Girl" : "Assistant Boy"}>
      <rect x="12" y="10" width="48" height="48" rx={isGirl ? "15" : "12"} fill={isGirl ? "#ef7aa6" : "#5a86e8"} />
      <rect x="12" y="10" width="48" height="48" rx={isGirl ? "15" : "12"} fill="none" stroke={isGirl ? "#51283b" : "#23365f"} strokeWidth="3" />
      <rect x="21" y="58" width="10" height="7" rx="2" fill={isGirl ? "#9c4167" : "#2d4c99"} />
      <rect x="41" y="58" width="10" height="7" rx="2" fill={isGirl ? "#9c4167" : "#2d4c99"} />
      <rect x="25" y="30" width="6" height="10" rx="2" fill="#121820" />
      <rect x="41" y="30" width="6" height="10" rx="2" fill="#121820" />
      <rect x="31" y="45" width="10" height="4" rx="2" fill="#fff7f0" />
      {isGirl ? <path d="M17 18 L11 25 L17 26" fill="#ffd2df" stroke="#51283b" strokeWidth="2" /> : null}
      {!isGirl ? <path d="M56 16 L63 23 L56 24" fill="#b8d8ff" stroke="#23365f" strokeWidth="2" /> : null}
    </svg>
  );
}
```

- [ ] **Step 3: Create Pet settings panel**

Create `src/renderer/features/pet/pet-settings.tsx`:

```tsx
import type { ProductSettings } from "../../../shared/types";
import { petPersonas } from "../../../shared/pet";
import { PetIcon } from "./pet-assets";

type PetSettingsPanelProps = {
  settings: ProductSettings;
  saving: boolean;
  onPatch: (patch: Partial<ProductSettings>) => void;
  onShowPet: () => void;
  onHidePet: () => void;
};

export function PetSettingsPanel({ settings, saving, onPatch, onShowPet, onHidePet }: PetSettingsPanelProps) {
  return (
    <section className="brain-section pet-settings-panel">
      <div className="brain-section-head">
        <div>
          <span className="type-pill type-idea">Pet</span>
          <h2>Desktop companion</h2>
        </div>
        <div className="pet-settings-actions">
          <button className="mini-button" type="button" disabled={saving} onClick={onShowPet}>Summon Pet</button>
          <button className="mini-button" type="button" disabled={saving} onClick={onHidePet}>Hide Pet</button>
        </div>
      </div>

      <label className="settings-toggle-row">
        <input
          type="checkbox"
          checked={settings.pet_enabled}
          disabled={saving}
          onChange={(event) => onPatch({ pet_enabled: event.target.checked })}
        />
        <span>
          <strong>Show desktop Pet</strong>
          <small>Pet appears as a small bottom-right companion and confirms successful captures with auto-dismissing bubbles.</small>
        </span>
      </label>

      <div className="pet-persona-grid" role="radiogroup" aria-label="Pet persona">
        {petPersonas.map((persona) => {
          const selected = settings.pet_persona === persona;
          return (
            <button
              className={selected ? "pet-persona-card active" : "pet-persona-card"}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={saving}
              key={persona}
              onClick={() => onPatch({ pet_persona: persona })}
            >
              <PetIcon persona={persona} size={58} />
              <strong>{persona === "assistant_boy" ? "Assistant Boy" : "Assistant Girl"}</strong>
              <small>{selected ? "Selected" : "Same behavior, different icon"}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Create Pet companion surface**

Create `src/renderer/features/pet/pet-companion.tsx`:

```tsx
import { useEffect, useMemo, useState } from "react";
import { loadPetNotifications, markPetNotification, loadProductSettings } from "../../api";
import type { PetNotification, ProductSettings } from "../../../shared/types";
import { defaultPetSettings } from "../../../shared/pet";
import { PetIcon } from "./pet-assets";

export function PetCompanionApp() {
  const [settings, setSettings] = useState<ProductSettings>({
    auto_compile_new_leads: false,
    archive_vault_path: "",
    ...defaultPetSettings
  });
  const [notification, setNotification] = useState<PetNotification | undefined>();

  useEffect(() => {
    let active = true;
    async function tick() {
      const nextSettings = await loadProductSettings();
      if (!active) return;
      setSettings(nextSettings);
      if (!nextSettings.pet_enabled) return;
      const [next] = await loadPetNotifications({ limit: 1 });
      if (!active || !next) return;
      setNotification(next);
      await markPetNotification(next.id, "shown");
    }

    void tick();
    const interval = window.setInterval(() => void tick(), 2500);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!notification) return;
    const timeout = window.setTimeout(() => {
      void markPetNotification(notification.id, "dismissed");
      setNotification(undefined);
    }, notification.auto_dismiss_ms);
    return () => window.clearTimeout(timeout);
  }, [notification]);

  const body = useMemo(() => notification?.body || "SPA is ready.", [notification]);

  return (
    <main className="pet-companion-surface">
      {notification ? (
        <section className="pet-bubble">
          <strong>{notification.title}</strong>
          <p>{body}</p>
          <div className="pet-bubble-actions">
            <button type="button" onClick={() => void markPetNotification(notification.id, "opened")}>Open</button>
            <button type="button" onClick={() => {
              void markPetNotification(notification.id, "dismissed");
              setNotification(undefined);
            }}>Dismiss</button>
          </div>
        </section>
      ) : null}
      <button className="pet-icon-button" type="button" aria-label="SPA Pet">
        <PetIcon persona={settings.pet_persona} size={76} />
      </button>
    </main>
  );
}
```

- [ ] **Step 5: Wire settings panel**

In `src/renderer/features/agent/agent-workspace.tsx`, import:

```tsx
import { PetSettingsPanel } from "../pet/pet-settings";
```

Inside `BrainSettingsPanel`, after the Lead pipeline defaults section, add:

```tsx
      <PetSettingsPanel
        settings={productSettings}
        saving={saving}
        onPatch={(patch) => void patchProductSettings(patch)}
        onShowPet={() => void window.poa?.showPet?.()}
        onHidePet={() => void window.poa?.hidePet?.()}
      />
```

- [ ] **Step 6: Add CSS**

Append to `src/renderer/styles.css`:

```css
.pet-settings-actions {
  display: flex;
  gap: 8px;
}

.pet-persona-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 14px;
}

.pet-persona-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 10px 14px;
  align-items: center;
  text-align: left;
  padding: 14px;
  border: 1px solid #dde5de;
  border-radius: 8px;
  background: #fbfcfa;
  color: #17201d;
}

.pet-persona-card.active {
  border-color: #40766a;
  background: #eef7f2;
}

.pet-persona-card small {
  color: #64736c;
}

.pet-companion-surface {
  min-height: 100vh;
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px;
  background: transparent;
  overflow: hidden;
}

.pet-icon-button {
  width: 88px;
  height: 88px;
  border: 0;
  background: transparent;
  padding: 0;
  cursor: pointer;
}

.pet-bubble {
  width: 260px;
  padding: 12px;
  border: 1px solid rgba(36, 58, 52, 0.16);
  border-radius: 10px;
  background: rgba(255, 255, 250, 0.96);
  box-shadow: 0 18px 40px rgba(25, 30, 28, 0.18);
}

.pet-bubble p {
  margin: 6px 0 10px;
  color: #52605b;
  font-size: 13px;
  line-height: 1.4;
}

.pet-bubble-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
```

- [ ] **Step 7: Add renderer test**

Create `src/renderer/features/pet/pet-companion.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PetIcon } from "./pet-assets";

describe("PetIcon", () => {
  it("renders Assistant Boy and Assistant Girl labels", () => {
    render(
      <>
        <PetIcon persona="assistant_boy" />
        <PetIcon persona="assistant_girl" />
      </>
    );

    expect(screen.getByLabelText("Assistant Boy")).toBeInTheDocument();
    expect(screen.getByLabelText("Assistant Girl")).toBeInTheDocument();
  });
});
```

- [ ] **Step 8: Run tests**

Run:

```bash
npm run test -- src/renderer/features/pet/pet-companion.test.tsx
npm run typecheck
```

Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src/renderer/api.ts src/renderer/features/pet src/renderer/features/agent/agent-workspace.tsx src/renderer/styles.css
git commit -m "feat: add pet renderer surface"
```

## Task 5: Wails Pet Companion Process

**Files:**
- Modify: `wails/app.go`
- Modify: `wails/main.go`
- Modify: `wails/app_test.go`
- Modify: `src/renderer/shell-bridge.ts`
- Modify: `src/renderer/env.d.ts`
- Modify: `src/renderer/App.tsx`

- [ ] **Step 1: Add failing Go tests**

Append to `wails/app_test.go`:

```go
func TestShellModeFromEnv(t *testing.T) {
	t.Setenv("SPA_SHELL_SURFACE", "pet-companion")
	if got := shellSurfaceFromEnv(); got != "pet-companion" {
		t.Fatalf("expected pet-companion shell surface, got %q", got)
	}
}

func TestNewPetCompanionCommandUsesCurrentExecutable(t *testing.T) {
	app := NewApp()
	cmd, err := app.newPetCompanionCommand()
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(strings.Join(cmd.Args, " "), "--pet-companion") {
		t.Fatalf("expected pet companion flag in args, got %#v", cmd.Args)
	}
	if !containsEnv(cmd.Env, "SPA_SHELL_SURFACE=pet-companion") {
		t.Fatalf("expected pet companion env, got %#v", cmd.Env)
	}
}

func containsEnv(values []string, target string) bool {
	for _, value := range values {
		if value == target {
			return true
		}
	}
	return false
}
```

- [ ] **Step 2: Run failing Go tests**

Run:

```bash
cd wails && go test ./...
```

Expected: FAIL because `shellSurfaceFromEnv` and `newPetCompanionCommand` do not exist.

- [ ] **Step 3: Add shell surface and process fields**

In `wails/app.go`, add to `App`:

```go
	shellSurface string
	petMu        sync.Mutex
	petProcess   *exec.Cmd
```

In `NewApp()`, set:

```go
		shellSurface: shellSurfaceFromEnv(),
```

Add helpers:

```go
func shellSurfaceFromEnv() string {
	if os.Getenv("SPA_SHELL_SURFACE") == "pet-companion" {
		return "pet-companion"
	}
	for _, arg := range os.Args[1:] {
		if arg == "--pet-companion" {
			return "pet-companion"
		}
	}
	return "main"
}

func (a *App) GetShellSurface() string {
	return a.shellSurface
}
```

- [ ] **Step 4: Prevent Pet process from starting core**

Modify `startup()`:

```go
	if a.shellSurface != "pet-companion" {
		if err := a.startCoreService(); err != nil {
			fmt.Printf("[wails-shell] failed to start SPA core: %v\n", err)
			a.logger.Error("shell", "core.start_failed", err, map[string]interface{}{"api_port": a.apiPort})
		}
		go a.monitorCoreService()
	}
```

Modify `main()` before `app.startCoreService()`:

```go
	if app.shellSurface != "pet-companion" {
		if err := app.startCoreService(); err != nil {
			println("Failed to start SPA core:", err.Error())
			app.logger.Error("shell", "process.core_start_failed", err, map[string]interface{}{"api_port": app.apiPort})
		}
	}
```

- [ ] **Step 5: Add show/hide Pet methods**

Add to `wails/app.go`:

```go
func (a *App) ShowPet() error {
	if a.shellSurface == "pet-companion" {
		return nil
	}
	a.petMu.Lock()
	defer a.petMu.Unlock()
	if a.petProcess != nil && a.petProcess.Process != nil {
		return nil
	}
	cmd, err := a.newPetCompanionCommand()
	if err != nil {
		a.logger.Error("shell", "pet.command_failed", err, nil)
		return err
	}
	if err := cmd.Start(); err != nil {
		a.logger.Error("shell", "pet.start_failed", err, nil)
		return err
	}
	a.petProcess = cmd
	a.logger.Info("shell", "pet.started", map[string]interface{}{"pet_pid": cmd.Process.Pid})
	go func() {
		err := cmd.Wait()
		a.petMu.Lock()
		if a.petProcess == cmd {
			a.petProcess = nil
		}
		a.petMu.Unlock()
		if err != nil {
			a.logger.Warn("shell", "pet.exited_with_error", map[string]interface{}{"error": err.Error()})
		}
	}()
	return nil
}

func (a *App) HidePet() {
	a.petMu.Lock()
	cmd := a.petProcess
	a.petProcess = nil
	a.petMu.Unlock()
	if cmd != nil {
		a.logger.Info("shell", "pet.terminate", map[string]interface{}{"pet_pid": cmd.Process.Pid})
		terminateCoreProcess(cmd)
	}
}

func (a *App) newPetCompanionCommand() (*exec.Cmd, error) {
	executable, err := os.Executable()
	if err != nil {
		return nil, err
	}
	cmd := exec.Command(executable, "--pet-companion")
	cmd.Env = append(os.Environ(),
		"SPA_SHELL_SURFACE=pet-companion",
		fmt.Sprintf("SPA_API_PORT=%d", a.apiPort),
		fmt.Sprintf("POA_API_PORT=%d", a.apiPort),
		fmt.Sprintf("SPA_PARENT_RUN_ID=%s", a.runID),
	)
	return cmd, nil
}
```

In `shutdown()`, call `a.HidePet()` before terminating core.

- [ ] **Step 6: Add compact Pet Wails options**

Modify `buildAppOptions(app *App)` in `wails/main.go`:

```go
	if app.shellSurface == "pet-companion" {
		return buildPetAppOptions(app)
	}
```

Add:

```go
func buildPetAppOptions(app *App) *options.App {
	return &options.App{
		Title:            "SPA Pet",
		Width:            380,
		Height:           150,
		MinWidth:         260,
		MinHeight:        100,
		Frameless:        true,
		AlwaysOnTop:      true,
		BackgroundColour: options.NewRGBA(0, 0, 0, 0),
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		Mac: &mac.Options{
			WebviewIsTransparent: true,
			TitleBar:            mac.TitleBarHidden(),
		},
		OnStartup:  app.startup,
		OnShutdown: app.shutdown,
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId: "super-personal-assistance-wails-pet",
		},
		Bind: []interface{}{
			app,
		},
	}
}
```

- [ ] **Step 7: Expose bridge methods**

Modify `src/renderer/env.d.ts`:

```ts
    getShellSurface?: () => Promise<"main" | "pet-companion">;
    showPet?: () => Promise<void>;
    hidePet?: () => Promise<void>;
```

Modify `WailsAppBridge` in `src/renderer/shell-bridge.ts`:

```ts
  GetShellSurface?: () => Promise<"main" | "pet-companion">;
  ShowPet?: () => Promise<void>;
  HidePet?: () => Promise<void>;
```

Add to `window.poa`:

```ts
    getShellSurface: async () => {
      const app = await waitForWailsApp();
      return app?.GetShellSurface?.() ?? "main";
    },
    showPet: async () => {
      const app = await waitForWailsApp();
      await app?.ShowPet?.();
    },
    hidePet: async () => {
      const app = await waitForWailsApp();
      await app?.HidePet?.();
    },
```

- [ ] **Step 8: Route renderer to Pet app**

In `src/renderer/App.tsx`, import:

```tsx
import { PetCompanionApp } from "./features/pet/pet-companion";
```

Add state:

```tsx
  const [shellSurface, setShellSurface] = useState<"main" | "pet-companion">("main");
```

Add effect:

```tsx
  useEffect(() => {
    let active = true;
    void window.poa?.getShellSurface?.().then((surface) => {
      if (active && surface) setShellSurface(surface);
    });
    return () => {
      active = false;
    };
  }, []);
```

Before normal app render:

```tsx
  if (shellSurface === "pet-companion") {
    return <PetCompanionApp />;
  }
```

- [ ] **Step 9: Run shell tests**

Run:

```bash
cd wails && go test ./...
npm run typecheck
```

Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add wails/app.go wails/main.go wails/app_test.go src/renderer/shell-bridge.ts src/renderer/env.d.ts src/renderer/App.tsx
git commit -m "feat: launch pet companion shell"
```

## Task 6: Manual Reminder Seed And Verification Harness

**Files:**
- Modify: `src/core/server.ts`
- Modify: `scripts/wails-parity-smoke.cjs`
- Modify: `prd/requirements.md`
- Modify: `prd/change-log.md`

- [ ] **Step 1: Add system feature reminder seed route for development**

In `src/core/server.ts`, add a development-safe route:

```ts
  app.post("/pet/notifications/feature-reminder", (request, response, next) => {
    try {
      const settings = store.getProductSettings();
      if (!settings.pet_future_reminders_enabled || settings.pet_future_reminder_frequency === "off") {
        response.json({ skipped: true, reason: "future reminders disabled" });
        return;
      }
      const notification = petNotifications.enqueue({
        kind: "feature_reminder",
        source: "system",
        title: "AI Compile is ready",
        body: "SPA can turn selected Leads into structured follow-up, case, idea, or insight artifacts.",
        target_kind: "agent",
        target_id: "suggestions",
        action: "open",
        dedupe_key: `feature-reminder:ai-compile:${new Date().toISOString().slice(0, 10)}`
      });
      response.json(notification);
    } catch (error) {
      next(error);
    }
  });
```

- [ ] **Step 2: Add smoke checks**

Modify `scripts/wails-parity-smoke.cjs` to verify Pet APIs after core ready:

```js
await fetch(`${apiBase}/settings/product`, {
  method: "PATCH",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ pet_enabled: true, pet_persona: "assistant_boy" })
});
const reminderResponse = await fetch(`${apiBase}/pet/notifications/feature-reminder`, { method: "POST" });
if (!reminderResponse.ok) {
  throw new Error(`Pet reminder seed failed: ${reminderResponse.status}`);
}
const notificationResponse = await fetch(`${apiBase}/pet/notifications?limit=1`);
if (!notificationResponse.ok) {
  throw new Error(`Pet notification list failed: ${notificationResponse.status}`);
}
const notifications = await notificationResponse.json();
if (!Array.isArray(notifications) || notifications.length === 0) {
  throw new Error("Expected at least one queued Pet notification");
}
```

- [ ] **Step 3: Run full verification**

Run:

```bash
npm run test -- src/core/services/pet-notification-service.test.ts src/renderer/features/pet/pet-companion.test.tsx
npm run typecheck
npm run wails:verify
```

Expected: PASS.

- [ ] **Step 4: Package DMG and run smoke**

Run:

```bash
npm run package:macos:dmg
```

Expected: `.tmp/release/SPA-1.0.0-mac-arm64.dmg` is created and verified.

- [ ] **Step 5: Update PRD change log**

Add a `2026-05-25` bullet to `prd/change-log.md`:

```md
- Implemented Desktop Companion Pet V0 foundations: Pet settings, Assistant Boy/Girl pixel icons, persistent Pet notification queue, capture-success confirmation events, low-frequency feature reminder events, and a Wails pet-companion helper process launched from the main app.
```

- [ ] **Step 6: Commit**

```bash
git add src/core/server.ts scripts/wails-parity-smoke.cjs prd/change-log.md
git commit -m "test: cover pet companion smoke path"
```

## Self-Review

Spec coverage:

- Two selectable Pet personas: Task 1 and Task 4.
- Pixel desktop companion visual direction: Task 4.
- Identical behavior for boy/girl personas: Task 1 and Task 4.
- Capture success bubbles from Codex/Claude Code/SeaTalk/API: Task 3.
- Auto-dismiss success bubbles: Task 1, Task 2, Task 4.
- Future-function reminders at startup/daily low frequency: Task 1 and Task 6.
- Real desktop companion instead of main-window overlay: Task 5 uses a separate same-binary Wails helper process.
- Diagnostics and verification path: Task 5 logs shell events through existing logger, Task 6 updates smoke verification.

Placeholder scan:

- No placeholder markers or unspecified implementation steps are present.

Type consistency:

- `pet_persona`, `PetPersona`, `PetNotification`, `PetNotificationInput`, and notification statuses are defined before use.
- API function names are consistent: `loadPetNotifications`, `markPetNotification`.
- Shell bridge names are consistent: `GetShellSurface`, `ShowPet`, `HidePet`.
