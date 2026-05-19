# src/core/db — Domain Module Split Plan

The current `src/core/db.ts` (3,537 lines) is a god-object `MemoryStore` class.
This directory is the migration target. Each domain module will export pure functions
that accept a `db: Database.Database` argument, removing the need for the class.

## Current State

`src/core/db.ts` — still canonical (3,021 lines, down from 3,537). MemoryStore methods for leads/inbound delegate to domain modules. Do not break consumers.

`src/core/db/connection.ts` — DB connection singleton (`getDb()` / `closeDb()`).

`src/core/db/helpers.ts` — shared pure utilities + low-level DB ops used across domains: tag/project normalization, `ensureProject`, `ensureKnowledgeTag`, ProjectTopicKey helpers, JSON parsers.

`src/core/db/leads.ts` — Lead CRUD + inbound message routing. All 10 public functions extracted; MemoryStore delegates to them. `processLead` stays in MemoryStore (cross-domain: calls threads + entries).

## Target Module Map

| File | Domain | Key methods |
|------|--------|-------------|
| `leads.ts` | Lead CRUD + inbound routing | `createLead`, `listLeads`, `patchLead`, `processLead`, `createInboundMessage`, `routeInboundMessage` |
| `entries.ts` | MemoryEntry CRUD | `capture`, `listEntries`, `patchEntry`, `getDashboard` |
| `projects.ts` | Project + ProjectTopicKey | `createProject`, `listProjects`, `patchProject`, `deleteProject`, `createTopicKey`, `matchTopicKeys` |
| `threads.ts` | Thread CRUD | `createThread`, `listThreads`, `patchThread`, `mergeThread` |
| `reports.ts` | WeeklyReport + Template | `createWeeklyReport`, `listWeeklyReports`, `patchWeeklyReport`, `createTemplate`, `listTemplates`, `buildWeeklyDraft` |
| `whiteboard.ts` | Whiteboard CRUD | `createWhiteboard`, `listWhiteboards`, `patchWhiteboard`, `deleteWhiteboard` |
| `brain.ts` | BrainConfig + Prompts | `getBrainConfig`, `patchBrainProvider`, `getBrainPrompts`, `patchBrainPrompts` |
| `telegram.ts` | TelegramConfig + PairedChats | `getTelegramConfig`, `patchTelegramConfig`, `pairChat`, `listPairedChats` |
| `tokens.ts` | ProjectAccessToken | `createToken`, `listTokens`, `revokeToken`, `validateToken` |
| `schema.ts` | Migration runner | `runMigrations(db)` — extracted from `migrate()` in MemoryStore |

## Migration Strategy

1. Extract `schema.ts` first (no business logic, just DDL).
2. For each domain, create the module file and add a delegation method in MemoryStore:
   ```ts
   // Old: MemoryStore.createLead(input)
   // New: delegates to domain module
   createLead(input: LeadInput): Lead {
     return leads.createLead(this.db, input);
   }
   ```
3. Once all methods delegate, MemoryStore becomes a thin facade.
4. New code (services, tests) imports domain modules directly.
5. MemoryStore retained for backward compatibility until all callers migrate.

## Why This Matters

- Blast radius: changing lead logic today affects brain config code in the same file.
- Testing: domain modules can be tested with an in-memory SQLite instance, no full MemoryStore.
- Service layer: `src/core/services/*` can import domain modules directly, not via the HTTP server.

## Prerequisites

This split should happen after:
- ProvenanceLink table is added (affects leads, reports, threads)
- MergeProposal table is added (new domain module)
