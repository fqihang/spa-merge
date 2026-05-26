# SeaTalk Intentional Inbox Capture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Build the V0 SeaTalk intentional Inbox capture path: Later and configured self-chat messages create ordinary Inbox Leads with source `SeaTalk` and internal provenance.

**Architecture:** Keep SeaTalk capture behind existing core connector boundaries. Later sync continues through `SeaTalkLaterIntegrationWorker`; self-chat capture is added as an explicit configured intake path on `SeaTalkConnector`. Both routes feed `CaptureIngestionService` and create normal Leads, while raw group-message capture is kept out of personal Inbox.

**Tech Stack:** TypeScript, Express, better-sqlite3, React, Vitest.

---

## File Structure

- Modify `src/shared/types.ts`: add SeaTalk self-chat config/status/intake result types and extend Later config patch shape.
- Modify `src/core/db.ts`: persist self-chat settings in `seatalk_later_config`; hydrate, update, and migrate old DBs safely.
- Modify `src/core/seatalk.ts`: add `ingestSelfChatMessage`, normalize source/provenance, and stop group messages from raw Inbox routing.
- Modify `src/core/seatalk-later.ts`: route Later Leads as source `im:seatalk` with `source_kind=seatalk_later`.
- Modify `src/core/server.ts`: expose self-chat config patch fields and add `/integrations/seatalk/self-chat/messages`.
- Modify `src/renderer/features/agent/agent-workspace.tsx`: add a Self Chat setup card/form and keep group/bot paths visually secondary.
- Test `src/core/seatalk.test.ts`: cover self-chat configured capture, skipped unconfigured chat, group raw inbox skip, and Later source/provenance normalization.
- Test `src/core/services/capture-center-service.test.ts`: ensure SeaTalk readiness counts self-chat config.

## Task 1: Core Self-Chat Intake Contract

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/core/db.ts`
- Modify: `src/core/seatalk.ts`
- Modify: `src/core/server.ts`
- Test: `src/core/seatalk.test.ts`

- [x] **Step 1: Write failing core tests**

Add tests to `src/core/seatalk.test.ts`:

```ts
it("captures only the configured self-chat conversation as a normal SeaTalk Lead", async () => {
  const store = makeStore();
  store.updateSeaTalkLaterIntegrationConfig({
    self_chat_enabled: true,
    self_chat_conversation_id: "self-1",
    self_chat_conversation_name: "Saved to myself",
    self_chat_user_id: "user-self",
    self_chat_user_email: "me@shopee.com"
  });
  const seatalk = new SeaTalkConnector(store);

  const skipped = await seatalk.ingestSelfChatMessage({
    conversation: { id: "other-chat", name: "Other" },
    sender: { id: "user-self", email: "me@shopee.com" },
    message: { id: "m-skip", text: "not from configured self chat" }
  });
  expect(skipped).toMatchObject({ ok: true, skipped: true, error: "seatalk_self_chat_not_configured_for_message" });
  expect(store.listLeads()).toHaveLength(0);

  const captured = await seatalk.ingestSelfChatMessage({
    workspace_id: "workspace-1",
    conversation: { id: "self-1", name: "Saved to myself" },
    sender: { id: "user-self", display_name: "Qihang", email: "me@shopee.com" },
    message: { id: "m-1", text: "加入周报素材：refund badcase", timestamp: "2026-05-26T12:00:00.000Z" },
    attachments: [{ kind: "link", url: "https://example.test/case" }]
  });

  expect(captured).toMatchObject({ ok: true, route_outcome: "lead_created" });
  expect(captured.lead).toMatchObject({
    source: "im:seatalk",
    raw_content: "加入周报素材：refund badcase"
  });
  expect(captured.lead?.meta.capture_source_ref).toMatchObject({
    provider: "seatalk",
    conversation_id: "self-1",
    sender_id: "user-self",
    message_id: "m-1"
  });
  expect(captured.lead?.meta.source_kind).toBe("seatalk_self_chat");
  expect(captured.lead?.meta.inbound_attachments).toEqual([{ kind: "link", url: "https://example.test/case" }]);
});

it("does not route raw group messages into personal Inbox", async () => {
  const store = makeStore();
  store.createSeaTalkSubscription({
    kind: "group",
    name: "Checkout Group",
    conversation_id: "group-1",
    capture_mode: "all_messages"
  });
  const seatalk = new SeaTalkConnector(store);

  const result = await seatalk.ingestGroupMessage({
    conversation: { id: "group-1", name: "Checkout Group" },
    message: { id: "g-1", text: "normal group update" }
  });

  expect(result).toMatchObject({ ok: true, skipped: true, error: "seatalk_group_raw_inbox_out_of_scope" });
  expect(store.listLeads()).toHaveLength(0);
});
```

- [x] **Step 2: Run tests to verify RED**

Run: `npm test -- src/core/seatalk.test.ts`

Expected: FAIL because `updateSeaTalkLaterIntegrationConfig` does not accept self-chat fields and `ingestSelfChatMessage` does not exist.

- [x] **Step 3: Implement shared types and DB persistence**

In `src/shared/types.ts`, add fields to `SeaTalkLaterIntegrationConfig`, `SeaTalkLaterIntegrationPatch`, and `SeaTalkLaterIntegrationStatus`:

```ts
self_chat_enabled: boolean;
self_chat_conversation_id?: string;
self_chat_conversation_name?: string;
self_chat_user_id?: string;
self_chat_user_email?: string;
self_chat_last_event_at?: string;
self_chat_last_error?: string;
```

In `src/core/db.ts`:

- Extend `SeaTalkLaterConfigRow`.
- Add columns to `seatalk_later_config`.
- Add idempotent `ALTER TABLE` migration checks for existing DBs.
- Hydrate default values as disabled/undefined.
- Save and update self-chat fields from `SeaTalkLaterIntegrationPatch`.

- [x] **Step 4: Implement self-chat capture and group skip**

In `src/core/seatalk.ts`:

- Add public `ingestSelfChatMessage(input: SeaTalkMessageEnvelope)`.
- Match only when `config.self_chat_enabled` is true and `input.conversation.id` equals `config.self_chat_conversation_id`.
- Build a `CaptureEventInput` with `source_type: "im:seatalk"`, `raw_payload.source_kind: "seatalk_self_chat"`, `input_mode: "pull_scan"`, and `route.review_policy` left undefined so it routes like ordinary Leads.
- Preserve attachments and `capture_source_ref`.
- Return skipped result with `seatalk_self_chat_not_configured_for_message` for non-matching conversations.
- Change `ingestGroupMessage` to return skipped `seatalk_group_raw_inbox_out_of_scope` after subscription lookup/health update instead of routing raw group messages into Leads.

- [x] **Step 5: Add server endpoint**

In `src/core/server.ts`:

- Extend `seatalkLaterConfigPatchSchema` with self-chat config fields.
- Add `POST /integrations/seatalk/self-chat/messages` using `seatalkMessageSchema` and `seatalk.ingestSelfChatMessage`.

- [x] **Step 6: Run tests to verify GREEN**

Run: `npm test -- src/core/seatalk.test.ts`

Expected: PASS.

## Task 2: Later Lead Source And Provenance Normalization

**Files:**
- Modify: `src/core/seatalk-later.ts`
- Test: `src/core/seatalk.test.ts`

- [x] **Step 1: Write failing Later provenance test**

Add a unit-level exported helper if needed, or use a worker with an injected capture service, to assert routed Later payloads create:

```ts
expect(lead.source).toBe("im:seatalk");
expect(lead.meta.source_kind).toBe("seatalk_later");
expect(lead.meta.capture_source_ref).toMatchObject({ provider: "seatalk", conversation_id: expect.any(String) });
```

- [x] **Step 2: Run tests to verify RED**

Run: `npm test -- src/core/seatalk.test.ts`

Expected: FAIL because Later currently uses `source_type: "im:seatalk-later"` and lacks `source_kind`.

- [x] **Step 3: Implement Later normalization**

In `src/core/seatalk-later.ts`, change `routePayload`:

```ts
source_type: "im:seatalk",
raw_payload: {
  ...payload,
  source_kind: "seatalk_later",
  warnings: payload.message ? [] : ["seatalk_later_ref_only_body"]
}
```

Keep `capture_source_ref.provider = "seatalk"` and raw ids for Later trace.

- [x] **Step 4: Run tests to verify GREEN**

Run: `npm test -- src/core/seatalk.test.ts`

Expected: PASS.

## Task 3: Integration UI For Self Chat

**Files:**
- Modify: `src/renderer/features/agent/agent-workspace.tsx`

- [x] **Step 1: Reuse existing client config API**

The existing shared SeaTalk config types flow into the renderer. Update `updateSeaTalkLaterConfig` usage to pass:

```ts
self_chat_enabled,
self_chat_conversation_id,
self_chat_conversation_name,
self_chat_user_id,
self_chat_user_email
```

- [x] **Step 2: Add Self Chat mode**

Change:

```ts
type SeaTalkMode = "later" | "self-chat" | "groups" | "bots";
```

Add a `SeaTalkIntakeCard` titled `Self Chat` showing ready/setup based on `seatalkLaterConfig.self_chat_enabled && seatalkLaterConfig.self_chat_conversation_id`.

- [x] **Step 3: Add self-chat setup form**

Add a settings form with:

- Enabled checkbox.
- Conversation ID.
- Display name.
- My SeaTalk user ID.
- My SeaTalk email.

Keep Save on the existing SeaTalk save action.

- [x] **Step 4: Keep group/bot secondary**

Keep group/bot UI available as advanced/relay-style configuration, but ensure the primary grid order is `Later`, `Self Chat`, then `Groups`, `Bots`.

## Task 4: Capture Center Summary And Verification

**Files:**
- Modify: `src/core/services/capture-center-service.ts`
- Test: `src/core/services/capture-center-service.test.ts`
- Modify: `prd/requirements.md`
- Modify: `prd/change-log.md`

- [x] **Step 1: Write failing capture summary test**

Add assertion that SeaTalk is configured/ready when self chat is enabled with a conversation id, even if Later is disabled and no group subscription exists.

- [x] **Step 2: Implement summary logic**

Use self-chat config in `buildCaptureCenterSummary`:

```ts
const seatalkSelfChatReady = Boolean(seatalkLater.self_chat_enabled && seatalkLater.self_chat_conversation_id);
```

Include self-chat readiness in `enabled`, `configured`, and `status`.

- [x] **Step 3: Run focused tests**

Run:

```sh
npm test -- src/core/seatalk.test.ts src/core/services/capture-center-service.test.ts
```

Expected: PASS.

- [x] **Step 4: Run broader verification**

Run:

```sh
npm run typecheck
npm test -- src/core/seatalk.test.ts src/core/services/capture-center-service.test.ts
```

Expected: PASS.

- [x] **Step 5: Commit**

Stage only touched SeaTalk implementation, tests, plan, and the SeaTalk PRD hunks. Commit:

```sh
git add docs/superpowers/plans/2026-05-26-seatalk-intentional-inbox-capture.md \
  src/shared/types.ts src/core/db.ts src/core/seatalk.ts src/core/seatalk-later.ts src/core/server.ts \
  src/renderer/types.ts src/renderer/api.ts src/renderer/features/agent/agent-workspace.tsx \
  src/core/seatalk.test.ts src/core/services/capture-center-service.ts src/core/services/capture-center-service.test.ts
git commit -m "feat: add seatalk intentional inbox capture"
```

## Self-Review

- Spec coverage: Later, self chat, normal Lead behavior, provenance, group exclusion, UI settings, and tests are covered.
- Placeholder scan: no TODO/TBD steps remain.
- Type consistency: self-chat fields use the same names across shared types, DB, server schema, API, and UI.
