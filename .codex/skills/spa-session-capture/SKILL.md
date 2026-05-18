---
name: spa-session-capture
description: Send a specific point from the current Codex conversation to SPA as a local Inbox Lead. Use when the user says "把这个点传给 SPA", "记到 SPA", "send this to SPA", or asks Codex to preserve a decision, requirement, bug, review finding, open question, or implementation note in SPA.
---

# SPA Session Capture

This project skill is a Codex adapter for the canonical package at
`skills/spa-session-capture/`.

When the user asks to capture a current session point:

1. Identify the exact point, asking one clarification only if the target is
   ambiguous.
2. Summarize it briefly and keep the content source-faithful.
3. Do not include secrets, API keys, private keys, passwords, or unrelated
   personal content.
4. Run:

```sh
npm run skills:send-to-spa -- --tool codex --summary "<short summary>" --content "<session point>"
```

Use `--dry-run` first if the user asks to review the payload.
