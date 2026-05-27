# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
npm run dev              # Start core API (37621) + Vite dev server (5173)
npm run dev:app          # Full desktop app with Electron shell on ports 5175/37622
npm run core             # Start only the Express API server
npm run mcp              # Start the MCP server (stdio transport)

npm test                 # Run all vitest tests
npm run test -- src/path/to/file.test.ts  # Run a single test file
npm run test:coverage    # Run tests with coverage (95% threshold on core modules)
npm run typecheck        # tsc --noEmit across src/

npm run build            # Typecheck + Vite build (output: dist/renderer/)

npm run capture -- --project "SPA" --type progress "message"   # CLI capture
npm run weekly -- --week 2026-05-11 --project "SPA"            # CLI weekly draft

npm run shell:guard      # Verify shell boundary (Electron vs Wails)
npm run wails:verify     # Wails build verification
```

## Architecture

SPA is a local-first macOS memory assistant: capture project updates, triage knowledge, and generate weekly reports. Data lives in `~/Library/Application Support/SPA/memory.sqlite`.

### Layer Map

```
src/renderer/          React 19 SPA (Vite, entry: main.tsx → App.tsx)
    └── features/          Feature modules: inbox/, agent/, artifacts/, metrics/, pet/, topics/, whiteboard/

src/core/              Express 5 API server (entry: server.ts, port 37621)
    ├── db.ts              SQLite via better-sqlite3 — canonical MemoryStore (large, being split)
    ├── db/                Domain module extraction in progress (leads.ts, helpers.ts, connection.ts, metrics.ts)
    ├── brain.ts           OpenAI-compatible LLM provider abstraction (OpenAI, DeepSeek, GLM, custom)
    ├── brain-agent-registry.ts  Built-in AI agent/skill profiles (Codex, Claude Code)
    ├── services/          Extracted service classes: ai-compile, archive, artifact, capture-center, etc.
    ├── seatalk.ts / seatalk-later.ts / telegram.ts / qq-bot.ts  IM connector integrations
    └── weekly.ts / reports.ts  Weekly report generation

src/shared/            Types, agent runtime definitions, artifact builders — imported by both core and renderer
src/mcp/               MCP server exposing 8 tools (capture_lead, query_leads, process_lead, etc.)
src/cli/               CLI scripts (capture, capture-image, weekly)
src/electron/          LEGACY Electron shell — frozen, do not modify without explicit request
wails/                 Active desktop shell (Go + Wails v2), replacing Electron
```

### Key Concepts

- **Lead**: Raw signal entering the Inbox. Gets classified, triaged, and may become a Thread or MemoryEntry.
- **Thread**: Typed conversation thread (follow_up, badcase, goodcase, idea, verification, gap).
- **Entry**: Confirmed durable memory record, classified by project/topic with a status (raw → triaged → confirmed → used → archived).
- **Artifact**: Rich-structured output of thread processing — Follow-up, Badcase, Goodcase, Idea, etc.
- **Brain**: Configurable LLM backend for chat, triage, artifact proposal, weekly drafts, knowledge merge.
- **Project/Topic**: Classification taxonomy. Projects have TopicKeys; topic keys support contains/exact matching for auto-classification.
- **Metrics**: Measurement system with sets, values, permissioned principals, and email-based access control.
- **Whiteboard**: Freeform canvas with cards referencing other domain objects.

### API Pattern

The core `server.ts` is a single Express app (~127KB) with inline route handlers. Routes follow the pattern:
- Zod validation on request body/query
- Direct MemoryStore calls (or service delegation)
- JSON responses with typed return values

### Database

`src/core/db.ts` is the canonical `MemoryStore` class (2,250+ lines, down from 3,500). It is being split into domain modules under `src/core/db/` (see `src/core/db/README.md` for the migration plan). New service code should import domain modules directly rather than adding methods to MemoryStore.

### Shell Architecture

Wails + Go is the active desktop-shell direction. `src/electron/` is frozen legacy code.
- Do not modify Electron shell files unless explicitly asked for a hotfix or rollback.
- Do not maintain parallel Electron and Wails implementations of the same feature.
- Shell-specific code stays thin; shared behavior belongs in renderer/core services with JSON-compatible API contracts.
- Run `npm run shell:guard` before closing shell-architecture work.

### Ports

| Port | Purpose |
|------|---------|
| 37621 | Core API (dev default) |
| 37622 | Core API (dev:app) |
| 5173 | Vite dev server (default) |
| 5175 | Vite dev server (dev:app) |
