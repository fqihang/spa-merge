## Why

SPA already accepts Leads from desktop, CLI, HTTP, MCP, browser capture, and IM
connectors. The next capture gap is AI-agent conversations: many useful product
decisions, bugs, review findings, and implementation notes happen inside Codex
or Claude Code, but the user currently has to manually copy them into SPA.

A small installable skill package gives users a natural prompt such as
"把这个点传给 SPA" and makes the capture path repeatable, reviewable, and easy
to share across Codex and Claude Code.

## What Changes

- Add a root `skills/` catalog for portable SPA agent skills.
- Add `spa-session-capture`, a `SKILL.md` package that describes when and how
  to send the current conversation point to SPA.
- Bundle a deterministic Node helper that posts the captured point to the local
  SPA `/leads` API.
- Add project-level Codex and Claude Code adapters so the repository itself is
  ready to use the skill in those agents.
- Add npm verification support and product documentation updates.

## Capabilities

### New Capabilities

- `session-capture-skills`: Codex and Claude Code can capture explicit session
  points into SPA as local Inbox Leads.

### Modified Capabilities

- `agent-interfaces`: Skill-delivered messages now have a concrete V0 package
  and local verification path.

## Impact

- Adds `skills/` as a repository skill catalog.
- Adds project-local `.codex/skills/spa-session-capture/` and
  `.claude/skills/spa-session-capture/` adapters.
- Adds `npm run skills:send-to-spa`.
- Updates PRD requirements and change log.
