# AI Action Run Engineering Guidelines

Date: 2026-05-26

## Purpose

SPA has many user-triggered AI actions: Lead AI Compile, Topic AI Highlight, report draft generation, rewrite, Skill test, connector digest, and future CLI-backed agent tasks.

New AI actions must not add one-off component-level `loading`, `success`, and `error` state without a shared lifecycle. That creates broken-window UI behavior: duplicate clicks, stale spinners, inconsistent retries, and no reliable run history.

## Rule

Every AI action must define and use an `ActionRun` lifecycle.

```txt
UI action
  -> start ActionRun
  -> choose inline or TaskManager execution
  -> update ActionRun status
  -> refresh result target
  -> link AgentRun / SkillRunTrace when AI prompt execution occurs
```

## Required Fields

An ActionRun-compatible record or response must include:

- `id`
- `action_key`
- `target_ref`
- `agent_id`
- `status`
- `execution_mode`: `inline` or `task`
- `task_job_id`, when TaskManager-backed
- `started_at`
- `completed_at`
- `result_ref`, when available
- `error`, when failed

The UI active-run key is:

```txt
action_key + target_ref
```

Examples:

- `lead.compile + lead:<id>`
- `topic.ai_highlight + topic:<id>`
- `topic.generate_report + topic:<id>:report:<id>`
- `report.rewrite + weekly_report:<id>`
- `skill.test + skill:<id>`

## Standard Statuses

- `idle`
- `starting`
- `running`
- `succeeded`
- `failed`
- `cancelled`
- `stale`

Buttons and action panels must derive disabled state, spinner copy, retry copy, and success refresh from these statuses.

## Inline Versus Task Execution

Use `inline` for short interactions that complete within the request and do not need cancellation or resource isolation.

Use `task` for actions that are long-running, batch-oriented, connector-backed, cancellable, scheduled, single-flight protected, or local CLI backed.

All actions still create an ActionRun. Task-backed actions additionally link to `task_jobs`.

## Implementation Checklist

Before adding an AI action, define:

- `action_key`
- `target_ref`
- selected built-in Agent Profile
- selected Skill ids or Skill set
- execution mode: `inline` or `task`
- timeout and cancellation behavior
- object(s) to refresh after success
- failure category and retry copy
- whether the run contributes to Skill quality metrics
- whether user corrections can attach to the run

## Anti-Patterns

- Adding `const [loading, setLoading] = useState(false)` for a new AI action without an ActionRun.
- Disabling only the clicked button while another view can trigger the same target action.
- Returning only a generated artifact without run status, prompt fingerprint, or failure diagnostics.
- Treating CLI runtime execution as a normal inline HTTP call without timeout, stderr, exit code, or cancellation planning.
- Storing Skill quality only inside task result JSON where the UI cannot aggregate it consistently.
