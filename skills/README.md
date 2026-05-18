# SPA Skill Catalog

This directory stores portable SPA skills that can be installed into AI coding
agents. The first package is `spa-session-capture`, which lets a user send a
specific point from the current Codex or Claude Code conversation into SPA as a
local Inbox Lead.

## Package

- `skills/spa-session-capture/`: portable `SKILL.md` package with a bundled
  local HTTP helper script.

## Install For Codex

Project install:

```sh
mkdir -p .codex/skills
cp -R skills/spa-session-capture .codex/skills/
```

Personal install:

```sh
mkdir -p ~/.codex/skills
cp -R skills/spa-session-capture ~/.codex/skills/
```

After install, ask Codex with a phrase such as:

```txt
把这个点传给 SPA
```

or:

```txt
Use $spa-session-capture to send this decision to SPA: ...
```

This repository also includes a project Codex adapter at
`.codex/skills/spa-session-capture/` so the current workspace can use the
canonical package without copying it.

## Install For Claude Code

Claude Code discovers skills from project and personal skill directories.

Project install:

```sh
mkdir -p .claude/skills
cp -R skills/spa-session-capture .claude/skills/
```

Personal install:

```sh
mkdir -p ~/.claude/skills
cp -R skills/spa-session-capture ~/.claude/skills/
```

After install, Claude Code can invoke it automatically when the request matches
the skill description, or directly with:

```txt
/spa-session-capture "把刚才这个需求传给 SPA"
```

This repository also includes a project Claude Code adapter at
`.claude/skills/spa-session-capture/`.

## Verify

Start the SPA core API first:

```sh
npm run core
```

or start the full app:

```sh
npm run dev:fresh
```

Dry-run the payload:

```sh
npm run skills:send-to-spa -- --tool codex --summary "Codex skill validation" --content "Validate that a current session point can be sent to SPA." --dry-run
```

Send a real validation Lead:

```sh
npm run skills:send-to-spa -- --tool codex --summary "Codex skill validation" --content "Validate that a current session point can be sent to SPA."
```

By default, the script posts to `http://127.0.0.1:37621/leads`. Override with
`SPA_API_BASE` or `--api-base`.
