# SPA Capture API Reference

## Primary Endpoint

`POST http://127.0.0.1:37621/leads`

Payload:

```json
{
  "content": "Full source-faithful session point.",
  "source": "codex:session",
  "summary": "Short reviewable summary.",
  "knowledge_tags": ["session-capture", "codex"],
  "classification_tags": [],
  "project": null,
  "topics": [],
  "meta": {
    "capture_surface": "codex_skill",
    "tool": "codex",
    "session_point_type": "conversation_point",
    "captured_at": "2026-05-17T00:00:00.000Z"
  }
}
```

Use this endpoint when the captured point is still raw input for SPA to review,
route, process, or materialize later.

## Alternative Memory Endpoint

`POST http://127.0.0.1:37621/capture`

Use this only when the user explicitly asks to create confirmed memory instead
of an Inbox Lead. Most session captures should remain Leads.

## Local Script

```sh
node skills/spa-session-capture/scripts/send-session-to-spa.mjs --tool codex --summary "..." --content "..."
```

Options:

- `--tool codex|claude-code`
- `--summary <text>`
- `--content <text>`
- `--project <name>`
- `--topic <topic>` repeatable
- `--tag <tag>` repeatable knowledge tag
- `--classification-tag <tag>` repeatable classification tag
- `--api-base <url>` or `SPA_API_BASE=<url>`
- `--dry-run`

If SPA is not reachable, start the core API with `npm run core` or the full
desktop app with `npm run dev:fresh`.
