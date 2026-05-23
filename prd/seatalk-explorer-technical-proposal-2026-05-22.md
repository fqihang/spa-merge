---
artifact: solution-brief
version: "1.0"
created: 2026-05-22
status: draft
---

# Solution Brief: SPA SeaTalk Explorer

## Problem Recap

High-value work signals are buried in SeaTalk: missed group context, @mentions, pinned conclusions, decisions, blockers, and action requests. SPA already supports explicit office IM intake, but it still relies on someone or something pushing messages into SPA; it does not yet let the user ask natural-language questions over existing local SeaTalk history without copy-paste.

## Technical Findings

Local inspection on macOS found that SeaTalk stores substantial local application data under `~/Library/Application Support/SeaTalk/`.

- SeaTalk Mac app is installed as bundle id `com.seagroup.seatalkmac.enterprise`, version `2.9.3`.
- The local data directory includes Chromium/Electron-style storage: `IndexedDB`, `Local Storage/leveldb`, `Session Storage`, `Cache`, `blob_storage`, and service worker storage.
- The directory also includes large local database artifacts shaped like `main_<local_user_id>.sqlite`, `search_<local_user_id>.sqlite`, plus WAL/SHM files and sqlite backups.
- Those `.sqlite` files are not plain SQLite from the default `sqlite3` CLI: `file` reports them as generic `data`, and `sqlite3 -readonly` returns `file is not a database`.
- The SeaTalk app bundle includes `better-sqlite3-multiple-ciphers`, strongly suggesting the local databases are encrypted or use a non-default SQLite cipher configuration.
- SPA already has a provider-neutral office IM inbound endpoint, `POST /integrations/office-im/messages`, which can normalize SeaTalk-like messages into `InboundMessage` and optionally create Leads.

Reference watcher finding from `/Users/qihang.feng/Downloads/seatalk-later-watcher.js`:

- The watcher targets SeaTalk's `For Later` feature specifically, not general message search.
- It copies SeaTalk's IndexedDB origin `https_web.haiserve.com_0.indexeddb.leveldb` into a temporary Chrome profile, launches headless Chrome with remote debugging, and evaluates IndexedDB reads locally.
- It opens `com.seatalkweb.LaterMessages` and reads the `laterMessages` object store. The stored rows contain lightweight Later references such as user id, chat type, chat id, sender id, message id, root message id, sequence, and Later version.
- It opens contact IndexedDB databases to resolve group and user names from `contacts/group-info` and `com.seatalkweb.Contacts/userInfo2`.
- It then tries to spawn SeaTalk's own Electron runtime with `ELECTRON_RUN_AS_NODE=1` to run a separate `query-seatalk-sqlite.js` helper for message detail lookup. That helper was not present beside the provided script, so the detail-query SQL/schema cannot be verified from the file alone.
- It keeps local state in `.runtime/state.json` with a `seen` list and can send new payloads to a webhook or Smart Invoke. The default poll interval is 15 seconds, which is too aggressive for SPA's local-first background integration.

Interpretation: Wingman's claimed architecture is plausible, but direct database access is a feasibility spike, not a guaranteed drop-in. We should design the capability as a local read-only SeaTalk adapter behind a stable SPA abstraction, with a fallback path through existing office IM intake if direct local read is blocked by encryption, policy, or schema drift.

## Proposed Solution

Build `SPA SeaTalk Explorer`: a local-first, read-only connector that lets SPA answer questions over SeaTalk history and optionally turn selected results into Inbox Leads for AI Compile. The connector should not send messages, mark messages read, modify SeaTalk state, run a background crawler, or maintain a duplicate SeaTalk message warehouse.

User-facing examples:

- "今天团队群里我错过了什么？"
- "列出所有未读的 @我消息。"
- "找一下上个月置顶的那份方案。"
- "总结 Release 群最近 24 小时的决策、阻塞、待办。"
- "把这条讨论作为 badcase 线索发到 SPA Inbox。"

## Key Features

1. **Local Conversation Explorer:** Discover conversations, unread counts when available, recent activity, group names, and participant context without exposing internal IDs.

2. **Message Search And Narrowing:** Support local full-text search with conversation, sender, unread, and time-window filters; default to narrow windows and small result limits.

3. **Mentions And Pins:** Provide dedicated tools for @me/@all mentions and pinned messages because they are semantically richer than plain text search.

4. **Catch-up Summaries:** Summarize a selected group or query window into decisions, blockers, todos, @me requests, and useful references, grounded in returned local snippets.

5. **Capture To SPA:** Let the user explicitly save selected SeaTalk snippets or summaries as Inbox Leads with source `im:seatalk-local`, provenance metadata, and optional requested target type for AI Compile.

## Architecture Proposal

```txt
SeaTalk local files
  -> SeaTalk Source Adapter (read-only, local process)
      -> normalized Conversation / Message / Mention / Pin results
          -> SPA Local API + MCP tools
              -> Chat answer / Catch-up summary / Inbox Lead capture
                  -> AI Compile -> Follow-up | Badcase | Goodcase | Idea | Verification
```

Recommended components:

- `SeaTalkSourceAdapter`: discovers SeaTalk data paths, detects app version/user database candidates, opens sources in read-only mode, and reports connector health.
- `SeaTalkSchemaAdapter`: maps SeaTalk version-specific tables/indexes into normalized SPA objects. It must be versioned because SeaTalk schema can drift.
- `SeaTalkQueryService`: exposes safe high-level query methods: conversations, messages, mentions, pins, activity, and bounded catch-up windows.
- `SeaTalkMcpTools`: local MCP surface for agents: `seatalk_search_conversations`, `seatalk_search_messages`, `seatalk_list_mentions`, `seatalk_list_pins`, `seatalk_conversation_activity`, `seatalk_capture_to_lead`, and a disabled-by-default `seatalk_sql_readonly` escape hatch for trusted debugging.
- `SeaTalkCaptureBridge`: converts selected results into SPA `InboundMessage` or Lead metadata; automatic bulk capture stays off.

Data handling principles:

- Query results are ephemeral by default. SPA should store only connector health/settings and user-approved captures.
- If we need a small cache for performance, use a short TTL and store only normalized metadata or snippet IDs, not a full mirror of SeaTalk messages.
- AI prompts receive only the minimal snippets needed to answer the user's explicit question.
- Internal SeaTalk IDs must be mapped to readable conversation names, sender names/emails, and timestamps before display.

## Integration With Existing SPA

This should extend, not replace, the existing office IM intake path.

- Existing `POST /integrations/office-im/messages` remains the route for explicit relay/webhook-style SeaTalk events.
- New SeaTalk Explorer is a local pull/read connector for historical context, catch-up, search, and selective capture.
- Selected captures should enter the same `Lead -> AI Compile -> Human Review -> Topic` path as Telegram, Chrome, Codex, and skill captures.
- The Integration page should show SeaTalk Explorer as a local connector with status: detected, unreadable/encrypted, readable, schema unsupported, or disabled.
- Default behavior should be "discoverable but consent-gated": SPA may detect that SeaTalk exists, but the first actual query should require user approval and explain local-only read scope.

## SeaTalk Later Inbox Sync

`SeaTalk Later Inbox Sync` should be the first productized slice because Later is already a user-curated signal: the user has intentionally marked a message for follow-up, so automatic Inbox capture is easier to justify than broad chat mining.

Implementation status on 2026-05-22: SPA now has a V0 local Integration for SeaTalk Later with config/state tables, an hourly worker, IndexedDB reference discovery via a copied Chrome profile, optional SeaTalk Electron helper hydration, Inbox routing through `InboundMessage -> Lead`, first-run seeding, dedupe, batch caps, and visible health/performance warnings. Full message text still depends on a verified `query-seatalk-sqlite.js` helper path; without it, the connector reports hydration health rather than silently creating low-quality Leads unless the user enables ref-only diagnostic import.

User behavior:

- The user enables SeaTalk Later sync in Integrations.
- SPA scans local SeaTalk Later data on a schedule, defaulting to once per hour.
- New Later items become Inbox Leads automatically, with source `im:seatalk-later`.
- Existing Later items are seeded as already seen on first enable by default, with an explicit "Import existing Later items" action for backfill.
- Each Lead preserves readable chat name, sender, sent time, message text, quote/thread context, links, Later metadata, and local-only provenance.

Recommended implementation:

- Add `SeaTalkLaterIntegrationConfig`: enabled, poll interval, last sync time, last success time, last error, last duration, last scanned count, last created count, performance warning, and import-existing setting.
- Add `SeaTalkLaterItemState`: dedupe key, message id, chat id, chat type, user id, Later version, sequence, first seen time, last seen time, lead id, and status.
- Reuse `InboundMessage -> Lead` where possible. Create inbound messages with `source_type = "im:seatalk-later"` and route mode `capture`; dedupe by `seatalk-later:<userId>:<chatType>:<chatId>:<messageId>:<laterVersion>`.
- Split the connector into `discoverLaterRefs()` and `hydrateLaterMessages()`. If hydration fails, still record a connector health error and avoid creating weak/incomplete Leads unless the user manually requests a diagnostic import.
- Do not write reports containing raw payloads by default. The reference watcher writes a Markdown report with raw JSON payloads, which is useful for debugging but too leaky for a production background connector.

Scheduling:

- Default poll interval: 1 hour.
- Minimum configurable interval: 15 minutes for dogfood/debug only.
- Backoff on repeated failure: 1h -> 2h -> 4h, while showing a visible integration warning.
- Skip a scan when the SeaTalk IndexedDB source mtime and previous Later total/version fingerprint are unchanged, unless the user triggers manual sync.
- Manual "Sync now" should be available from Integrations and should report duration, refs found, new Leads created, and warnings.

Performance budget and alerts:

| Metric | Warning | Critical | Action |
|---|---:|---:|---|
| Single scan duration | > 30s | > 90s | Surface warning in Integrations; critical disables auto-sync until manual review. |
| Temporary copied profile size | > 500MB | > 1GB | Warn; critical asks user to reduce frequency or disable connector. |
| CPU/process churn | Chrome/SeaTalk helper still alive after timeout | repeated zombie process | Kill child process, record error, back off. |
| New Leads per scan | > 50 | > 200 | Create a review batch or ask user before bulk import. |
| Consecutive failures | 2 | 3 | Show alert; critical backs off and marks connector degraded. |
| Source scan freshness | no successful sync for > 24h | > 72h | Show stale-data warning. |

Implementation notes:

- The reference script copies the entire IndexedDB profile and launches Chrome every run. SPA should treat that as a compatibility fallback, not the ideal hot path.
- First optimize with file-change gating: check source mtime/size/fingerprint before copying and launching Chrome.
- Keep child-process timeouts hard: Chrome/CDP phase should have a bounded timeout, and SeaTalk helper phase should have a separate bounded timeout.
- Never keep Chrome or SeaTalk helper running between hourly scans in V0; persistent helper processes add complexity and privacy risk.
- Add structured performance events to the local SPA store so the Integrations page can alert without relying on console logs.

## Success Metrics

| Metric | Current | Target | Timeline |
|---|---:|---:|---|
| Manual copy-paste from SeaTalk into SPA | High / unmeasured | 50% reduction in tested workflows | MVP dogfood week |
| Time to catch up one active group | Manual scan | Under 60 seconds for 24h window | MVP |
| Useful SeaTalk-derived Leads captured | 0 baseline | 5+ per week in personal dogfood | MVP dogfood week |
| Unsupported/failed local reads | Unknown | Connector reports clear reason in 100% of failures | Spike |
| Later sync freshness | No sync | Successful hourly sync or visible stale alert | Later MVP |

## Trade-offs Considered

| What We're Not Doing | Why |
|---|---|
| Replacing SeaTalk chat UI | SPA is a memory/compile assistant, not an IM client. |
| Sending or modifying SeaTalk messages | This would require separate explicit authorization and a very different trust model. |
| Background crawling all SeaTalk messages | It creates privacy, performance, and policy risk before we prove user value. |
| Maintaining a full duplicate SeaTalk database | It violates the local-minimal principle and increases drift/security burden. |
| Depending only on direct database access | Current local `.sqlite` files appear encrypted/custom, so the architecture needs fallbacks. |

## Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| SeaTalk database encryption or access key is not available to SPA | High | High | Do not bypass access controls. Run a spike to verify supported user-authorized read access; keep official relay/export/API alternatives. |
| SeaTalk schema changes break the adapter | Medium | High | Version the schema adapter and include connector health diagnostics plus fixture-based contract tests. |
| Raw IM privacy leakage to model/context | Medium | High | Use bounded queries, snippet caps, local prefiltering, explicit user query intent, and no background upload. |
| DB locking or corruption risk | Low/Medium | High | Open read-only or immutable snapshots only; never write, checkpoint, vacuum, or mutate SeaTalk files. |
| Enterprise policy disallows local message mining | Unknown | High | Make connector opt-in, document scope, and support disabling; consult policy before team rollout. |

## Recommended Build Sequence

1. **Feasibility Spike:** Detect SeaTalk paths, app version, database candidates, and whether user-authorized read-only access can open encrypted databases. Do not read message rows in logs.

2. **Later Reference Spike:** Reproduce the watcher logic in a SPA-owned module: read `com.seatalkweb.LaterMessages` from copied IndexedDB, resolve group/user names, and produce redacted Later refs without message text.

3. **Message Hydration Spike:** Verify the SeaTalk Electron helper approach and map the minimum fields needed for Inbox Leads: message text, quote/root text, links, sent time, sender, chat identity, and message type.

4. **Hourly Later Sync MVP:** Add config, state, dedupe, file-change gating, child-process timeouts, performance metrics, and visible alerts. Default to seeding existing Later items as seen.

5. **Capture Bridge:** Route new Later items into Inbox via `InboundMessage -> Lead`, preserving SeaTalk provenance and optional requested target type for AI Compile.

6. **General Explorer MVP:** After Later proves the local read path, add explicit conversation search, mentions, pins, activity, and catch-up tools.

7. **Dogfood And Policy Review:** Test with one user's local SeaTalk, measure catch-up/capture value, then decide whether to productize broadly or stay as a personal/local advanced connector.
