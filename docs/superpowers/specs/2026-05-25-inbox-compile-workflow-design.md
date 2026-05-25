# Inbox Compile Workflow And Lean Artifacts Design

Date: 2026-05-25

## Purpose

Capture gets work signals into SPA. Inbox Compile turns those signals into useful work artifacts without making the user manage a heavy form system.

The product direction is AI-native: SPA should use the model's natural-language organization strength to create concise assistant notes, while preserving provenance, diagnostics, and correction data in Trace and metadata.

## Product Decisions

- V0 AI Compile materializes one primary artifact directly after the user runs compile.
- Business/content uncertainty becomes a Follow-up artifact.
- Technical failures stay as Lead with `compile_failed` diagnostics for retry.
- After successful materialization, the source Lead exits active Inbox with status `materialized`.
- The source Lead is not deleted. It remains reachable from the artifact Trace/source panel.
- Artifact fields should stay lean. SPA should not create questionnaire-style pages with many narrow fields.
- Correction is a first-class quality loop, not just a UI convenience.

## Compile Workflow

V0 uses four observable stages:

```txt
Normalize -> Understand -> Route+Transform -> Materialize
```

### Normalize

Normalize channel-specific input into a shared compile input.

Examples:

- Agent/Codex capture preserves selected conversation intent.
- SeaTalk Later preserves user-curated office-message context.
- SeaTalk group tracking preserves digest/window context.
- Telegram preserves mobile/dropbox metadata and attachments.
- Clipboard preserves user-confirmed target hints.
- Merge Portal feedback preserves attach-back context.

### Understand

Understand modality before routing.

- Text can be summarized directly after normalization.
- Images and screenshots need vision/OCR-style understanding when the runtime supports vision.
- Mixed media combines caption/text, visual description, source metadata, and user target hints.
- Missing runtime capability is a technical diagnostic, not a reason to invent content.

### Route+Transform

Choose one target type and transform the source into that target's lean natural-language card.

Supported target types:

- `follow_up`
- `badcase`
- `goodcase`
- `idea`
- `verification` as compatibility type for user-facing Insight

The configured SPA Soul can influence judgment style, caution, and escalation posture, but it must not override source truth, target schemas, configured Topics, or privacy boundaries.

### Materialize

Create one primary artifact unless the run has a technical failure.

Materialization outcomes:

- `created_artifact`: specific artifact created.
- `created_follow_up`: business uncertainty fallback created.
- `kept_lead`: technical failure or retryable system issue.

## Lean Artifact Schemas

Lean artifacts are AI-organized natural-language cards. They expose only fields the user needs to read, lightly edit, and continue work.

### Follow-up

```ts
{
  title: string;
  note: string;
  next_action?: string;
  due_date?: string;
  status: "open" | "done" | "snoozed";
}
```

Follow-up is the fallback for ordinary knowledge points, lightweight todos, uncertain captures, and items needing later processing.

### Badcase

```ts
{
  title: string;
  what_happened: string;
  why_it_matters: string;
  lesson_or_next_action?: string;
  status: "open" | "resolved" | "monitoring";
}
```

Detailed cause analysis can stay in natural language or Trace. The model must not fabricate causality.

### Goodcase

```ts
{
  title: string;
  what_worked: string;
  why_it_matters: string;
  reusable_hint?: string;
  status: "active" | "validated" | "archived";
}
```

The model should not overstate one-off success as a universal pattern.

### Idea

```ts
{
  title: string;
  idea: string;
  why_it_matters: string;
  next_action?: string;
  topic_id?: string;
  status: "seed" | "exploring" | "accepted" | "archived";
}
```

Ordinary todos stay in Follow-up. Deep critique, assumptions, risks, or validation thinking should happen through explicit Agent/Codex follow-up when the user asks.

### Insight

```ts
{
  title: string;
  finding: string;
  reason: string;
  topic_id?: string;
  status: "draft" | "confirmed" | "archived";
}
```

Insight is a lightweight conclusion card, not a research worksheet. Evidence basis, implication, confidence, open questions, and report angle are not separate default fields.

## Stored Metadata

These fields are important, but they should not dominate the main UI:

- `source_refs`
- source Lead id
- compile run id
- prompt pack version
- skill versions
- four-stage outputs
- warnings and diagnostics
- missing capabilities
- materialization decision
- correction feedback events
- created/updated timestamps

They belong in Trace, Advanced, debug, or Admin quality surfaces.

## Detail UI

Artifacts use an Assistant Note Layout, not a form layout.

```txt
Header
  Type pill, status, title
  Convert to..., Recompile as..., Save when dirty

Main Card
  AI-organized natural-language sections

Next Action Strip
  next action, due date, topic when available

Source Summary
  compact source preview

Trace
  collapsed by default
  expanded diagnostics for debugging and prompt tuning
```

Editing rules:

- Default state is reading mode.
- Inline editing is available.
- Save becomes prominent only after changes.
- `Convert to...` and `Recompile as...` live in the header.
- `Mark wrong` lives in expanded Trace.

## Correction Feedback Loop

Correction events become local prompt-quality data.

Event types:

- `convert_to`
- `recompile_as`
- `edit_fields`
- `mark_wrong`
- `dismiss_warning`

Core event fields:

```ts
{
  lead_id: string;
  artifact_id?: string;
  compile_run_id: string;
  stage: "normalize" | "understand" | "route_transform" | "materialize";
  feedback_type: string;
  prompt_pack_version?: string;
  skill_id?: string;
  from_target_type?: string;
  to_target_type?: string;
  changed_fields?: string[];
  user_instruction?: string;
  reason?: string;
  created_at: string;
}
```

Admin Prompt/Skill operations may use sanitized feedback packages only after explicit opt-in and redaction. The intended use is prompt-pack tuning, golden examples, regression tests, and experience-quality analysis. Admin must not collect raw personal Leads, screenshots, IM messages, private chat transcripts, or local files by default.

## Topic Aggregation

Topic pages aggregate lean artifacts as context, not as dashboards.

V0 layout:

```txt
Topic Header
  topic name, short direction, Configure Topic, Ask Agent with this Topic

Focus Feed
  newest-first mixed feed of Follow-up, Badcase, Goodcase, Idea, Insight

Lenses
  All, Follow-up, Cases, Ideas, Insights

Report Readiness
  quiet secondary panel for report material and weak evidence

Agent Actions
  summarize topic, find decisions, prepare weekly material, investigate idea
```

Topic is a browsing and continuation surface. Report readiness is useful, but it should not dominate the page.

## Error Handling

- Model/runtime failure keeps the item as Lead with `compile_failed`.
- Missing local image asset keeps the Lead retryable.
- Unsupported vision creates a diagnostic and avoids image-content fabrication.
- Invalid JSON records a technical failure and does not create a malformed artifact.
- Business ambiguity creates Follow-up rather than blocking completion.

## Testing And Evaluation

Implementation should add tests for:

- Direct materialization success.
- Business ambiguity fallback to Follow-up.
- Technical failure keeps Lead retryable.
- Source Lead marked `materialized` after success.
- Trace stores four stage outputs.
- Lean artifact outputs do not require heavyweight fields.
- Convert/Recompile/Edit/Mark wrong create feedback events.
- Topic feed aggregates mixed artifact types newest-first.

Golden examples should cover Agent, SeaTalk Later, SeaTalk group digest, Clipboard text, Clipboard image, Telegram text, Telegram photo, and Merge Portal feedback.

