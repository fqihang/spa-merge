## Design

### Package Shape

The source of truth is `skills/spa-session-capture/`:

```txt
skills/spa-session-capture/
  SKILL.md
  agents/openai.yaml
  references/spa-capture-api.md
  scripts/send-session-to-spa.mjs
```

The package is intentionally standard `SKILL.md` so it can be copied into:

- Codex project or personal skill directories.
- Claude Code project or personal skill directories.

The repository also includes thin project adapters under `.codex/skills/` and
`.claude/skills/` that call the canonical source package through npm. This keeps
the current workspace usable without duplicating the full skill body.

### Capture Contract

The skill creates a `Lead`, not confirmed memory, because a session point is raw
input that should remain reviewable and processable by SPA. The helper posts to
`POST /leads` with:

- `source`: `codex:session` or `claude-code:session`
- `summary`: a short review label
- `content`: source-faithful session point
- `knowledge_tags`: `session-capture` plus tool name
- `meta.capture_surface`: agent skill surface

### Safety

The skill is side-effecting, so it requires explicit user intent. It should not
auto-capture merely because a session contains useful information. The skill
also instructs the agent to omit secrets and ask for clarification only when the
referenced point is ambiguous.

### Verification

The helper supports `--dry-run` for payload review and a real POST for Codex
environment validation. SPA API base defaults to `http://127.0.0.1:37621` and
can be overridden with `SPA_API_BASE` or `--api-base`.
