# Artifact Rich Review Design

Date: 2026-05-26

## Context

SPA already captures leads and can compile them into Follow-up, Badcase, Goodcase, Idea, and Insight-like artifacts. The next product gap is not simply creating more artifacts. The detail page must feel like a useful working surface where the user can review, correct, reuse, and continue from an artifact without facing a heavy form.

The product direction chosen in brainstorming is `Rich card + Skill proposal comments`.

## Product Intent

Artifacts should help users answer three questions quickly:

- What is this, and why did SPA save it?
- What is the suggested next move?
- Where can this be reused, such as Topic report, signal push, knowledge, or agent continuation?

The UI should rely on natural language and rich presentation rather than many exposed fields and enums. Structure exists to support retrieval, reuse, validation, and escalation, not to make the user fill out a CRM-like form.

## Goals

- Turn artifact detail from a generated-result page into a lightweight review workbench.
- Show artifact content as an AI-organized rich card, not a plain textarea.
- Keep common review metadata visible: type, Topic, tags, source, and collapsed trace.
- Let each artifact type expose one clear primary action.
- Make next actions Skill-guided proposals that require user approval before mutating content.
- Make `Use in report` and `Push as signal` visible as local reuse intent in Topic report composer.
- Preserve stable structured content for report lane, Topic signal, Merge Portal push, and agent prompts.

## Non-Goals

- Do not store arbitrary AI-generated HTML as the only source of truth.
- Do not build a complex WYSIWYG editor in V0.
- Do not auto-push, auto-share, or silently mutate artifacts.
- Do not expose many intent dropdowns or per-type form fields by default.
- Do not create new Topics automatically.
- Do not build the full Follow-up reminder or due-date system in this pass.

## Rich Card Technical Model

V0 should use a hybrid rendering protocol:

```text
Source lead / artifact
  -> AI compile or fallback adapter
  -> ArtifactRichBody JSON
  -> SPA rich card renderer
  -> safe HTML UI
```

`ArtifactRichBody` is the artifact body source of truth. It is not arbitrary HTML. It stores structured sections, markdown, media refs, source refs, and render hints. SPA renders it into safe HTML cards.

Example shape:

```ts
type ArtifactRichBody = {
  version: "artifact_rich_body_v1";
  title: string;
  summary?: string;
  sections: Array<{
    id: string;
    title: string;
    body_markdown: string;
    role?: "main" | "reason" | "next_move" | "evidence" | "lesson" | "validation";
    media_refs?: string[];
  }>;
  media: Array<{
    id: string;
    kind: "image" | "screenshot" | "file";
    local_uri: string;
    alt?: string;
    role: "evidence_visible" | "inspiration_visible" | "source_collapsed" | "trace_only";
  }>;
  source_refs: Array<{
    object_type: "lead" | "thread" | "message" | "document" | "image";
    object_id: string;
    label?: string;
  }>;
  render_hint?: "compact_note" | "case_card" | "idea_card" | "insight_card";
};
```

Renderer rules:

- Render markdown through a safe allowlist: headings, paragraphs, lists, quotes, tables, code, and links.
- Do not allow script, iframe, inline event handlers, or arbitrary style injection.
- Use `render_hint`, artifact type, and media role to choose layout.
- Treat rendered HTML as a display product, not the canonical source for reports or pushes.
- If an old artifact has no rich body, build a fallback rich body from existing lean artifact/thread fields.

## Artifact Detail UX

The default detail view has three areas:

- Header and review strip: type, Topic, tags, source, trace status, and primary action.
- Rich card body: AI-organized sections with optional visible media.
- Proposal comment layer: AI suggestions shown below the body.

The page should default to reading and quick correction. Editing controls appear when the user clicks into a field or chooses an action.

Common editable review items:

- Type
- Topic selected from existing Topics only
- Tags
- Rich body section text

Topic matching should prioritize the user's current research Topics and configured Topic keys. AI may recommend a Topic, but must not invent one.

## Type-Specific Primary Actions

Each artifact has one primary action. The primary action opens a Skill proposal, not an automatic mutation.

- Follow-up: `Clarify next move`
- Badcase: `Extract lesson / next action`
- Goodcase: `Extract reusable pattern`
- Idea: `Shape validation`
- Insight: `Use in report / knowledge`

Follow-up remains intentionally broad. It can represent ordinary notes, loose todos, later reading, uncertain captures, reminders to investigate, or content that may later convert into another artifact. The default UI should show natural-language `Suggested next move` rather than an exposed intent enum.

`Shape validation` for Idea is optional and Skill-backed. If the Skill is enabled, it opens an AI-assisted validation proposal. If the Skill is unavailable, SPA should show a lightweight setup tip that points to Brain / Skills. It must not auto-create a verification artifact before user review.

## Skill Proposal Comment Layer

Most artifact actions share one interaction pattern:

```text
User action
  -> Brain selects Agent / Skill / Runtime
  -> AI generates ArtifactProposal
  -> User reviews proposal comment
  -> User applies, edits then applies, dismisses, or asks again
```

Proposal comments appear below the rich card body, similar to an AI review comment. They should not require a right rail in V0 because the user is already on a single artifact detail page.

Proposal actions:

- `Apply`: patch the rich body with the proposed change.
- `Edit then apply`: let the user revise proposed text before applying.
- `Dismiss`: keep the artifact unchanged and record feedback.
- `Ask again`: reveal a small natural-language input for steering, such as "make this more concrete", "write it like a weekly report", "do not mention owner", or "try from the badcase angle".

`Ask again` must pass the user's steering instruction into the next ActionRun and Skill feedback trace. It is not a blind rerun.

## Data Model

V0 needs three related data concepts:

- `ArtifactRichBody`: canonical rich artifact content.
- `ArtifactProposal`: pending or historical AI suggestion for an artifact.
- `ActionRun / SkillTrace`: execution record for proposal generation.

`ArtifactProposal` should include:

- artifact id
- action key, such as `artifact.extract_lesson`
- Skill id and runtime id
- proposal title and comment text
- proposed rich body patch or proposed new section
- user steering instruction when present
- status: pending, applied, dismissed, superseded, failed
- created and updated timestamps

Applying a proposal patches `ArtifactRichBody`. Proposal generation and user response should create feedback usable by Brain Skill quality tracking.

## Brain / Skill Boundary

Artifact pages should not hard-code complex per-type AI workflows. They declare user intent through action keys. Brain maps the intent to Agent, Skill, Runtime, prompt contract, and output schema.

Examples:

- `artifact.clarify_next_move`
- `artifact.extract_lesson`
- `artifact.extract_reusable_pattern`
- `artifact.shape_validation`
- `artifact.use_in_report`

This keeps artifact UX stable while Skill content, prompt behavior, examples, tests, and quality signals evolve inside Brain.

## Media Rules

Media display is type-aware:

- Badcase: screenshots/images often act as evidence and should be visible when useful.
- Goodcase: screenshots/images often show a successful path or reusable pattern and should be visible when useful.
- Idea: default to text unless the image is a sketch, UI inspiration, competitor screenshot, or visual concept.
- Follow-up: default to collapsed source preview because the type is broad and can become visually noisy.
- Insight: default to text unless the conclusion depends on visual evidence.

All media refs should be preserved even when collapsed.

## Report / Topic / Push Escalation

Artifacts become useful when they feed outputs. V0 supports three reuse paths:

- `Use in report`: mark artifact as report source intent and generate a report snippet proposal.
- `Push as signal`: mark artifact as signal push intent and generate a signal draft proposal.
- `Distill to knowledge`: generate a knowledge candidate proposal when the artifact is suitable.

These are local intent markers until the user explicitly confirms downstream actions. Marking `Push as signal` is not the same as pushing to Merge Portal.

Topic report composer must reflect artifact reuse intent:

- Artifacts marked `Use in report` should appear in the Topic signal lane as marked for report and be easy to select.
- Artifacts marked `Push as signal` should show a push-signal marker in the Topic lane, but still require explicit confirmation before push.
- If an artifact has no Topic, SPA should prompt the user to choose a Topic before it can appear in a Topic report composer lane.
- Topic report composer should evolve from only `Latest 50 Signals` toward a light grouping: marked items first, then latest Topic signals, with AI highlight remaining a manual action.

Report lane, Topic signal, Merge Portal push, and agent handoff should consume `ArtifactRichBody.sections` and source refs. They should not scrape rendered HTML.

## Error Handling

- If AI proposal generation fails, keep the artifact unchanged and show a retryable proposal error comment.
- If a Skill requires unavailable runtime capability, show a compact setup tip linking to Brain / Skills or Runtime settings.
- If a media ref is missing, render the text sections and show the source as unavailable rather than blocking review.
- If Topic matching is ambiguous, leave Topic unselected and show a natural-language recommendation instead of inventing a Topic.

## Testing Strategy

Focused tests should cover:

- Fallback conversion from legacy lean artifact/thread fields to `ArtifactRichBody`.
- Safe markdown rendering and blocked unsafe HTML.
- Type-aware media visibility.
- Primary action mapping for each artifact type.
- Proposal comment lifecycle: apply, edit then apply, dismiss, ask again with instruction.
- ActionRun creation for proposal generation.
- Topic report composer visibility for `Use in report` and `Push as signal` intent.
- Report/snippet generation using structured sections rather than rendered HTML.

## Acceptance Criteria

- A user opening any artifact can understand within five seconds what it is, why it was saved, and what next move SPA suggests.
- The default detail page feels like a readable AI-organized work card, not a form.
- The user can correct type, Topic, tags, and body without navigating away.
- A primary action generates an AI proposal comment and never mutates content without user approval.
- `Ask again` accepts user steering text and reruns the Skill with that instruction.
- `Use in report` and `Push as signal` markers appear in the Topic report composer lane for the matched Topic.
- Image-based badcases/goodcases can show key images as evidence, while other types can collapse media by default.
- All proposal generation is traceable through ActionRun and Skill metadata.

## Open Follow-Up

The next implementation plan should decide whether `ArtifactRichBody` and `ArtifactProposal` are stored inside existing thread `meta` for V0 or receive first-class SQLite tables immediately. The product design supports either, but first-class tables will be cleaner once proposal history and feedback become important.
