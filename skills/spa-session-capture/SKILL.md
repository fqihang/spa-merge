---
name: spa-session-capture
description: Send a specific point from the current Codex or Claude Code conversation to SPA as a local Inbox Lead. Use when the user says "send this to SPA", "capture this to SPA", "把这个点传给 SPA", "记到 SPA", or asks to preserve a decision, requirement, bug, review finding, open question, or implementation note from the current session in SPA.
---

# SPA Session Capture

Use this skill only when the user explicitly asks to capture or send part of
the current AI-agent session to SPA.

## Workflow

1. Identify the specific point the user wants to preserve.
2. If the phrase is ambiguous and multiple recent points are plausible, ask one
   concise clarification. If the target point is clear, continue without asking.
3. Write a short `summary` and a source-faithful `content` body. Include enough
   context for later review, but omit secrets, tokens, API keys, private keys,
   passwords, and unrelated personal content.
4. Save it as a SPA Lead through the local API helper script in
   `scripts/send-session-to-spa.mjs`.
5. Tell the user whether the Lead was saved, and include the returned `id` if
   the API returned one.

## Script Usage

Resolve the skill directory first, then run the bundled script from that
directory.

Codex or source-tree usage:

```sh
node skills/spa-session-capture/scripts/send-session-to-spa.mjs --tool codex --summary "<short summary>" --content "<session point>"
```

If the skill was copied into `.codex/skills/` or `~/.codex/skills/`, use that
installed folder as the prefix instead of `skills/`.

Claude Code installed-skill usage:

```sh
node "${CLAUDE_SKILL_DIR}/scripts/send-session-to-spa.mjs" --tool claude-code --summary "<short summary>" --content "<session point>"
```

Repository npm helper:

```sh
npm run skills:send-to-spa -- --tool codex --summary "<short summary>" --content "<session point>"
```

Use `--dry-run` before a real capture if the user asks to review the payload.

## Capture Shape

Create a Lead, not a confirmed MemoryEntry. The Lead should use:

- `source`: `codex:session` or `claude-code:session`
- `knowledge_tags`: include `session-capture` and the tool name
- `meta.capture_surface`: `codex_skill` or `claude_code_skill`
- `meta.session_point_type`: usually `conversation_point`

For the API schema and examples, read
`references/spa-capture-api.md` when needed.
