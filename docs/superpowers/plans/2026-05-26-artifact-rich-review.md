# Artifact Rich Review Working Surface Implementation Plan

> Date: 2026-05-26
> Status: Ready for execution
> Spec: `docs/superpowers/specs/2026-05-26-artifact-rich-review-design.md`
> Branch at planning time: `spa-metric-ux-0526`

## Goal

Turn artifact detail pages for follow-up, badcase, goodcase, idea, verification/insight-like records into a lightweight working surface:

- AI-organized rich body instead of form-heavy fields.
- Natural-language review comments below the artifact body.
- Type-specific skill-guided next actions with AI proposal + human approve.
- Reuse intent markers: use in report, push as signal.
- Topic report composer sees marked artifacts and keeps them easy to include.

The implementation should preserve the current local-first product architecture and avoid adding shell-specific work. This is renderer/core/shared product behavior, not Electron/Wails shell behavior.

## Constraints

- Do not edit `src/electron/` or `scripts/run-spa-electron.cjs`.
- Prefer shared typed adapters over adding broad DB schema changes in V0.
- Store V0 rich artifact metadata in `threads.meta_json` to avoid migration churn.
- Do not use `dangerouslySetInnerHTML`; render safe rich cards from structured data.
- Keep user-visible fields compact. Prefer one natural-language reason/comment over many small fields.
- If unrelated dirty files exist, only stage files changed by this implementation.

## Data Model Decision

Use `thread.meta` for V0:

```ts
type ThreadMeta = {
  artifact_rich_body?: ArtifactRichBody;
  artifact_proposals?: ArtifactProposal[];
  artifact_reuse_intent?: ArtifactReuseIntent;
};
```

Rationale:

- Artifact detail already reads/writes `Thread`.
- `meta_json` gives us a safe place to evolve AI-rendered content and proposal history.
- First-class tables can come later if proposal volume/query needs justify it.
- Topic composer can derive signals from threads without joining new storage.

## Task 1: Add Shared Rich Artifact Contracts

### Test First

Create `src/shared/artifact-rich-body.test.ts`.

```ts
import { describe, expect, it } from "vitest";
import {
  buildArtifactRichBodyFromThread,
  getArtifactPrimaryAction,
  readArtifactReuseIntent,
  writeArtifactReuseIntent,
} from "./artifact-rich-body";
import type { Thread } from "./types";

const baseThread: Thread = {
  id: "thread-1",
  title: "Checkout retry loops after risk reject",
  description: "User hits retry and sees the same failure loop.",
  question: "Why does retry not recover?",
  answer: "Risk reject state is cached without a clear reset path.",
  type: "badcase",
  status: "active",
  created_at: "2026-05-26T09:00:00.000Z",
  updated_at: "2026-05-26T09:05:00.000Z",
  source: "lead",
  tags: ["Checkout"],
  meta: {
    lean_artifact: {
      type: "badcase",
      title: "Checkout retry loops after risk reject",
      sections: {
        situation: "Retry loops after risk reject.",
        evidence: "Screenshot shows repeated failure.",
        lesson: "Retry needs a state reset.",
      },
      topic_names: ["Checkout"],
      reason: "Repeated customer-facing failure with product lesson.",
    },
  },
};

describe("artifact rich body", () => {
  it("builds a rich body from an existing lean artifact", () => {
    const body = buildArtifactRichBodyFromThread(baseThread);

    expect(body.type).toBe("badcase");
    expect(body.title).toContain("Checkout retry");
    expect(body.sections.map((section) => section.title)).toEqual([
      "Situation",
      "Evidence",
      "Lesson",
    ]);
    expect(body.reason).toBe("Repeated customer-facing failure with product lesson.");
  });

  it("uses type-specific primary actions", () => {
    expect(getArtifactPrimaryAction("idea").label).toBe("Shape validation");
    expect(getArtifactPrimaryAction("badcase").label).toContain("Extract");
    expect(getArtifactPrimaryAction("follow_up").label).toContain("Clarify");
  });

  it("stores reuse intent compactly in thread meta", () => {
    const meta = writeArtifactReuseIntent({}, {
      use_in_report: true,
      push_as_signal: true,
      topic_name: "Checkout",
      note: "Use this as a weekly risk signal.",
    });

    expect(readArtifactReuseIntent(meta)).toEqual({
      use_in_report: true,
      push_as_signal: true,
      topic_name: "Checkout",
      note: "Use this as a weekly risk signal.",
    });
  });
});
```

Run:

```bash
npm test -- src/shared/artifact-rich-body.test.ts
```

Expected: fails because the module does not exist.

### Implement

Create `src/shared/artifact-rich-body.ts`.

```ts
import type { Lead, LeadCompileTargetType, Thread, ThreadType } from "./types";
import { readLeanArtifactFromThread } from "./lean-artifacts";

export type ArtifactRichType = Exclude<LeadCompileTargetType, "lead">;

export type ArtifactRichMediaRole =
  | "evidence_visible"
  | "inspiration_visible"
  | "source_collapsed"
  | "context_collapsed";

export type ArtifactRichMedia = {
  id: string;
  kind: "image" | "file" | "link";
  url?: string;
  filename?: string;
  mime_type?: string;
  alt?: string;
  role: ArtifactRichMediaRole;
};

export type ArtifactRichSection = {
  id: string;
  title: string;
  body: string;
  tone?: "plain" | "lesson" | "signal" | "question";
};

export type ArtifactRichBody = {
  version: 1;
  type: ArtifactRichType;
  title: string;
  sections: ArtifactRichSection[];
  media: ArtifactRichMedia[];
  topic_names: string[];
  tags: string[];
  reason?: string;
  updated_at: string;
};

export type ArtifactReuseIntent = {
  use_in_report?: boolean;
  push_as_signal?: boolean;
  topic_name?: string;
  note?: string;
  updated_at?: string;
};

export type ArtifactActionKey =
  | "artifact.clarify_next_move"
  | "artifact.extract_lesson"
  | "artifact.extract_reusable_pattern"
  | "artifact.shape_validation"
  | "artifact.use_in_report";

export type ArtifactPrimaryAction = {
  key: ArtifactActionKey;
  label: string;
  helper: string;
};

export type ArtifactProposalStatus = "draft" | "applied" | "dismissed";

export type ArtifactProposal = {
  id: string;
  action_key: ArtifactActionKey;
  status: ArtifactProposalStatus;
  comment: string;
  suggested_body?: ArtifactRichBody;
  instruction?: string;
  created_at: string;
  updated_at: string;
};

const primaryActions: Record<ArtifactRichType, ArtifactPrimaryAction> = {
  follow_up: {
    key: "artifact.clarify_next_move",
    label: "Clarify next move",
    helper: "Turn this loose note into one clear next step.",
  },
  badcase: {
    key: "artifact.extract_lesson",
    label: "Extract lesson",
    helper: "Find the reusable failure lesson and likely next action.",
  },
  goodcase: {
    key: "artifact.extract_reusable_pattern",
    label: "Extract pattern",
    helper: "Capture what worked so it can be reused.",
  },
  idea: {
    key: "artifact.shape_validation",
    label: "Shape validation",
    helper: "Ask AI to shape this into a testable validation direction.",
  },
  verification: {
    key: "artifact.use_in_report",
    label: "Use in report",
    helper: "Prepare this validation result as report-ready evidence.",
  },
};

const leanSectionTitles: Record<string, string> = {
  context: "Context",
  note: "Note",
  next_step: "Next step",
  situation: "Situation",
  evidence: "Evidence",
  lesson: "Lesson",
  pattern: "Pattern",
  why_it_matters: "Why it matters",
  idea: "Idea",
  hypothesis: "Hypothesis",
  validation: "Validation",
  test: "Test",
  expected_signal: "Expected signal",
};

export function getArtifactPrimaryAction(type: ArtifactRichType): ArtifactPrimaryAction {
  return primaryActions[type] ?? primaryActions.follow_up;
}

export function readArtifactRichBodyFromThread(thread: Thread): ArtifactRichBody | null {
  const candidate = thread.meta?.artifact_rich_body;
  if (!candidate || typeof candidate !== "object") return null;
  const body = candidate as ArtifactRichBody;
  if (body.version !== 1 || !Array.isArray(body.sections)) return null;
  return body;
}

export function buildArtifactRichBodyFromThread(
  thread: Thread,
  sourceLead?: Lead | null,
): ArtifactRichBody {
  const stored = readArtifactRichBodyFromThread(thread);
  if (stored) return stored;

  const lean = readLeanArtifactFromThread(thread);
  const type = normalizeArtifactType(lean?.type ?? thread.type);
  const sections = lean
    ? Object.entries(lean.sections)
        .filter(([, body]) => body.trim().length > 0)
        .map(([key, body]) => ({
          id: key,
          title: leanSectionTitles[key] ?? humanizeKey(key),
          body,
        }))
    : fallbackSections(thread);

  return {
    version: 1,
    type,
    title: lean?.title || thread.title || "Untitled artifact",
    sections,
    media: buildMediaFromLead(sourceLead, type),
    topic_names: lean?.topic_names ?? thread.tags ?? [],
    tags: thread.tags ?? [],
    reason: lean?.reason,
    updated_at: thread.updated_at,
  };
}

export function writeArtifactRichBodyInMeta(
  meta: Thread["meta"] | undefined,
  body: ArtifactRichBody,
): Thread["meta"] {
  return {
    ...(meta ?? {}),
    artifact_rich_body: body,
  };
}

export function readArtifactReuseIntent(meta: Thread["meta"] | undefined): ArtifactReuseIntent {
  const candidate = meta?.artifact_reuse_intent;
  if (!candidate || typeof candidate !== "object") return {};
  return candidate as ArtifactReuseIntent;
}

export function writeArtifactReuseIntent(
  meta: Thread["meta"] | undefined,
  patch: ArtifactReuseIntent,
): Thread["meta"] {
  return {
    ...(meta ?? {}),
    artifact_reuse_intent: {
      ...readArtifactReuseIntent(meta),
      ...patch,
      updated_at: patch.updated_at ?? new Date().toISOString(),
    },
  };
}

function normalizeArtifactType(type: ThreadType | LeadCompileTargetType): ArtifactRichType {
  if (type === "lead") return "follow_up";
  if (type === "follow_up" || type === "badcase" || type === "goodcase" || type === "idea" || type === "verification") {
    return type;
  }
  return "follow_up";
}

function fallbackSections(thread: Thread): ArtifactRichSection[] {
  return [
    { id: "note", title: "Note", body: thread.description || thread.title },
    { id: "next_step", title: "Next step", body: thread.answer || thread.question || "AI can help clarify the next move." },
  ].filter((section) => section.body.trim().length > 0);
}

function buildMediaFromLead(sourceLead: Lead | null | undefined, type: ArtifactRichType): ArtifactRichMedia[] {
  const images = sourceLead?.images ?? [];
  return images.map((image, index) => ({
    id: image.id ?? `image-${index}`,
    kind: "image" as const,
    url: image.url,
    filename: image.filename,
    mime_type: image.mime_type,
    alt: image.description || image.filename || "Captured image",
    role: type === "badcase" || type === "goodcase" ? "evidence_visible" : "source_collapsed",
  }));
}

function humanizeKey(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
```

Run:

```bash
npm test -- src/shared/artifact-rich-body.test.ts
npm run typecheck
```

## Task 2: Render Safe Rich Artifact Cards

### Test First

Create `src/renderer/features/artifacts/artifact-rich-card.test.tsx`.

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArtifactRichCard } from "./artifact-rich-card";
import type { ArtifactRichBody } from "../../../shared/artifact-rich-body";

const body: ArtifactRichBody = {
  version: 1,
  type: "badcase",
  title: "Checkout retry loop",
  sections: [
    {
      id: "situation",
      title: "Situation",
      body: "Retry loops after risk reject.\n\n<script>alert('x')</script>",
    },
  ],
  media: [
    {
      id: "img-1",
      kind: "image",
      url: "/captures/retry.png",
      alt: "Retry screenshot",
      role: "evidence_visible",
    },
  ],
  topic_names: ["Checkout"],
  tags: ["risk"],
  reason: "Customer-facing failure with reusable lesson.",
  updated_at: "2026-05-26T09:00:00.000Z",
};

describe("ArtifactRichCard", () => {
  it("renders rich sections and visible evidence without injecting html", () => {
    const { container } = render(<ArtifactRichCard body={body} />);

    expect(screen.getByText("Checkout retry loop")).toBeInTheDocument();
    expect(screen.getByText("Situation")).toBeInTheDocument();
    expect(screen.getByText("<script>alert('x')</script>")).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
    expect(screen.getByRole("img", { name: "Retry screenshot" })).toBeInTheDocument();
  });
});
```

Run:

```bash
npm test -- src/renderer/features/artifacts/artifact-rich-card.test.tsx
```

Expected: fails because component does not exist.

### Implement

Create `src/renderer/features/artifacts/artifact-rich-card.tsx`.

```tsx
import type { ArtifactRichBody, ArtifactRichMedia } from "../../../shared/artifact-rich-body";

type Props = {
  body: ArtifactRichBody;
};

export function ArtifactRichCard({ body }: Props) {
  const visibleMedia = body.media.filter((media) =>
    media.role === "evidence_visible" || media.role === "inspiration_visible",
  );
  const collapsedMedia = body.media.filter((media) =>
    media.role === "source_collapsed" || media.role === "context_collapsed",
  );

  return (
    <article className="artifact-rich-card">
      <header className="artifact-rich-card__header">
        <div>
          <p className="artifact-rich-card__eyebrow">{body.type.replace("_", " ")}</p>
          <h2>{body.title}</h2>
        </div>
        {body.reason ? <p className="artifact-rich-card__reason">{body.reason}</p> : null}
      </header>

      {visibleMedia.length > 0 ? (
        <div className="artifact-rich-card__media-grid">
          {visibleMedia.map((media) => <ArtifactMedia key={media.id} media={media} />)}
        </div>
      ) : null}

      <div className="artifact-rich-card__sections">
        {body.sections.map((section) => (
          <section key={section.id} className="artifact-rich-card__section">
            <h3>{section.title}</h3>
            {section.body.split(/\n{2,}/).map((paragraph, index) => (
              <p key={`${section.id}-${index}`}>{paragraph}</p>
            ))}
          </section>
        ))}
      </div>

      {body.tags.length > 0 || body.topic_names.length > 0 ? (
        <footer className="artifact-rich-card__chips">
          {[...body.topic_names, ...body.tags].map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </footer>
      ) : null}

      {collapsedMedia.length > 0 ? (
        <details className="artifact-rich-card__sources">
          <summary>Source attachments</summary>
          <div className="artifact-rich-card__media-list">
            {collapsedMedia.map((media) => <ArtifactMedia key={media.id} media={media} />)}
          </div>
        </details>
      ) : null}
    </article>
  );
}

function ArtifactMedia({ media }: { media: ArtifactRichMedia }) {
  if (media.kind === "image" && media.url) {
    return <img src={media.url} alt={media.alt || media.filename || "Artifact image"} />;
  }

  if (media.kind === "link" && media.url) {
    return <a href={media.url}>{media.filename || media.url}</a>;
  }

  return <span>{media.filename || media.alt || "Attachment"}</span>;
}
```

Add CSS to the existing renderer stylesheet that owns artifact detail styling. Search first:

```bash
rg "assistant-note-card|thread-panel|artifact" src/renderer -g "*.css" -g "*.tsx"
```

Style requirements:

- Card is readable as prose.
- Images are visible for badcase/goodcase evidence.
- Collapsed media does not dominate ideas/follow-ups.
- No new right rail.

Run:

```bash
npm test -- src/renderer/features/artifacts/artifact-rich-card.test.tsx
npm run typecheck
```

## Task 3: Replace Form-First Detail Body With Rich Body + Compact Metadata

### Test First

Create or extend `src/renderer/features/artifacts/thread-panel.test.tsx`.

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ThreadPanel } from "./thread-panel";
import type { Thread } from "../../../shared/types";

const thread: Thread = {
  id: "thread-1",
  title: "Checkout retry loop",
  description: "Retry loops after risk reject.",
  question: "",
  answer: "",
  type: "idea",
  status: "active",
  created_at: "2026-05-26T09:00:00.000Z",
  updated_at: "2026-05-26T09:00:00.000Z",
  source: "lead",
  tags: ["Checkout"],
  meta: {
    artifact_rich_body: {
      version: 1,
      type: "idea",
      title: "Checkout retry loop",
      sections: [{ id: "idea", title: "Idea", body: "Test a guided retry reset." }],
      media: [],
      topic_names: ["Checkout"],
      tags: ["Checkout"],
      reason: "Could reduce repeated failed checkout attempts.",
      updated_at: "2026-05-26T09:00:00.000Z",
    },
  },
};

describe("ThreadPanel artifact detail", () => {
  it("shows rich artifact body and type-specific primary action", () => {
    render(
      <ThreadPanel
        thread={thread}
        sourceLead={null}
        projects={[{ id: "project-1", name: "Checkout", created_at: "", updated_at: "", status: "active" }]}
        apiBase="http://localhost:0"
        onSave={vi.fn()}
        onArchive={vi.fn()}
        onCompile={vi.fn()}
        onRecordCompileFeedback={vi.fn()}
        onOpenCorrectionCreate={vi.fn()}
      />,
    );

    expect(screen.getByText("Test a guided retry reset.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Shape validation/i })).toBeInTheDocument();
  });

  it("lets user mark artifact for report without adding heavy fields", () => {
    const onSave = vi.fn();
    render(
      <ThreadPanel
        thread={thread}
        sourceLead={null}
        projects={[]}
        apiBase="http://localhost:0"
        onSave={onSave}
        onArchive={vi.fn()}
        onCompile={vi.fn()}
        onRecordCompileFeedback={vi.fn()}
        onOpenCorrectionCreate={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Use in report/i }));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      meta: expect.objectContaining({
        artifact_reuse_intent: expect.objectContaining({ use_in_report: true }),
      }),
    }));
  });
});
```

Run:

```bash
npm test -- src/renderer/features/artifacts/thread-panel.test.tsx
```

Expected: fails because `ThreadPanel` still renders the form-first assistant note.

### Implement

Modify `src/renderer/features/artifacts/thread-panel.tsx`:

- Import `ArtifactRichCard`.
- Import `buildArtifactRichBodyFromThread`, `getArtifactPrimaryAction`, `readArtifactReuseIntent`, `writeArtifactReuseIntent`.
- Build rich body from `thread` + `sourceLead`.
- Render `ArtifactRichCard` above existing system details/trace.
- Keep source/status/save controls.
- Replace large per-field textareas as default view with rich card.
- Keep an explicit edit affordance if needed, but do not show many fields by default.
- Add compact action strip:
  - Primary action button from `getArtifactPrimaryAction(body.type)`.
  - `Use in report` toggle button.
  - `Push as signal` toggle button.
  - Small Topic selector only when needed to resolve missing topic.

Implementation sketch:

```tsx
const richBody = buildArtifactRichBodyFromThread(thread, sourceLead);
const primaryAction = getArtifactPrimaryAction(richBody.type);
const reuseIntent = readArtifactReuseIntent(draft.meta);

function updateReuseIntent(patch: ArtifactReuseIntent) {
  const nextMeta = writeArtifactReuseIntent(draft.meta, patch);
  const nextDraft = { ...draft, meta: nextMeta };
  setDraft(nextDraft);
  onSave(buildThreadInputFromLeanArtifact(nextDraft, artifactCard));
}
```

If `buildThreadInputFromLeanArtifact` is not compatible with meta-only updates, add a local `buildThreadInputFromDraft` helper in `thread-panel.tsx` that preserves existing Thread fields and meta.

Run:

```bash
npm test -- src/renderer/features/artifacts/thread-panel.test.tsx
npm run typecheck
```

## Task 4: Add Artifact Proposal Service and API

### Test First

Create `src/core/services/artifact-proposal-service.test.ts`.

```ts
import { describe, expect, it } from "vitest";
import {
  applyArtifactProposal,
  createArtifactProposal,
  listArtifactProposals,
} from "./artifact-proposal-service";
import type { Thread } from "../../shared/types";

const thread: Thread = {
  id: "thread-1",
  title: "Retry loop",
  description: "Retry loops.",
  question: "",
  answer: "",
  type: "badcase",
  status: "active",
  created_at: "2026-05-26T09:00:00.000Z",
  updated_at: "2026-05-26T09:00:00.000Z",
  source: "lead",
  tags: ["Checkout"],
  meta: {},
};

describe("artifact proposal service", () => {
  it("creates a natural-language proposal comment", () => {
    const proposal = createArtifactProposal(thread, {
      action_key: "artifact.extract_lesson",
      instruction: "Make the lesson sharper.",
    });

    expect(proposal.status).toBe("draft");
    expect(proposal.comment).toContain("lesson");
    expect(proposal.instruction).toBe("Make the lesson sharper.");
  });

  it("applies a proposal into artifact rich body and marks it applied", () => {
    const proposal = createArtifactProposal(thread, {
      action_key: "artifact.extract_lesson",
      instruction: "Make the lesson sharper.",
    });
    const nextMeta = applyArtifactProposal(thread.meta, proposal.id);

    expect(listArtifactProposals(nextMeta)[0]?.status).toBe("applied");
    expect(nextMeta?.artifact_rich_body).toBeTruthy();
  });
});
```

Run:

```bash
npm test -- src/core/services/artifact-proposal-service.test.ts
```

Expected: fails because service does not exist.

### Implement

Create `src/core/services/artifact-proposal-service.ts`.

```ts
import {
  type ArtifactActionKey,
  type ArtifactProposal,
  buildArtifactRichBodyFromThread,
  readArtifactRichBodyFromThread,
} from "../../shared/artifact-rich-body";
import type { Thread } from "../../shared/types";

type CreateProposalInput = {
  action_key: ArtifactActionKey;
  instruction?: string;
};

export function listArtifactProposals(meta: Thread["meta"] | undefined): ArtifactProposal[] {
  const proposals = meta?.artifact_proposals;
  return Array.isArray(proposals) ? proposals as ArtifactProposal[] : [];
}

export function createArtifactProposal(thread: Thread, input: CreateProposalInput): ArtifactProposal {
  const now = new Date().toISOString();
  const body = readArtifactRichBodyFromThread(thread) ?? buildArtifactRichBodyFromThread(thread);
  const suggestedBody = {
    ...body,
    reason: buildReasonComment(input.action_key, input.instruction),
    updated_at: now,
  };

  return {
    id: `artifact-proposal-${now}-${Math.random().toString(36).slice(2, 8)}`,
    action_key: input.action_key,
    status: "draft",
    comment: buildReasonComment(input.action_key, input.instruction),
    suggested_body: suggestedBody,
    instruction: input.instruction,
    created_at: now,
    updated_at: now,
  };
}

export function appendArtifactProposal(
  meta: Thread["meta"] | undefined,
  proposal: ArtifactProposal,
): Thread["meta"] {
  return {
    ...(meta ?? {}),
    artifact_proposals: [proposal, ...listArtifactProposals(meta)],
  };
}

export function dismissArtifactProposal(
  meta: Thread["meta"] | undefined,
  proposalId: string,
): Thread["meta"] {
  return updateProposalStatus(meta, proposalId, "dismissed");
}

export function applyArtifactProposal(
  meta: Thread["meta"] | undefined,
  proposalId: string,
): Thread["meta"] {
  const proposals = listArtifactProposals(meta);
  const proposal = proposals.find((item) => item.id === proposalId);
  if (!proposal) return meta ?? {};

  return {
    ...(meta ?? {}),
    artifact_rich_body: proposal.suggested_body ?? meta?.artifact_rich_body,
    artifact_proposals: proposals.map((item) =>
      item.id === proposalId
        ? { ...item, status: "applied", updated_at: new Date().toISOString() }
        : item,
    ),
  };
}

function updateProposalStatus(
  meta: Thread["meta"] | undefined,
  proposalId: string,
  status: ArtifactProposal["status"],
): Thread["meta"] {
  return {
    ...(meta ?? {}),
    artifact_proposals: listArtifactProposals(meta).map((item) =>
      item.id === proposalId ? { ...item, status, updated_at: new Date().toISOString() } : item,
    ),
  };
}

function buildReasonComment(actionKey: ArtifactActionKey, instruction?: string): string {
  const base = {
    "artifact.clarify_next_move": "AI suggests making the next move explicit and easy to act on.",
    "artifact.extract_lesson": "AI suggests sharpening this into one reusable lesson from the case.",
    "artifact.extract_reusable_pattern": "AI suggests turning this into a reusable success pattern.",
    "artifact.shape_validation": "AI suggests shaping this idea into a concrete validation direction.",
    "artifact.use_in_report": "AI suggests preparing this as report-ready evidence.",
  }[actionKey];
  return instruction ? `${base} User steering: ${instruction}` : base;
}
```

Then add API endpoints to `src/core/server.ts`:

- `POST /threads/:id/artifact-proposals`
- `PATCH /threads/:id/artifact-proposals/:proposalId`

Request contracts:

```ts
const createArtifactProposalSchema = z.object({
  action_key: z.enum([
    "artifact.clarify_next_move",
    "artifact.extract_lesson",
    "artifact.extract_reusable_pattern",
    "artifact.shape_validation",
    "artifact.use_in_report",
  ]),
  instruction: z.string().optional(),
});

const updateArtifactProposalSchema = z.object({
  status: z.enum(["applied", "dismissed"]),
});
```

Endpoint behavior:

- Load thread by id.
- Create proposal and append to `thread.meta`.
- Update thread meta via existing DB update function.
- Return updated thread and proposal.
- When applying, also update `artifact_rich_body`.
- Create/record an `ActionRun` if the existing server run infrastructure exposes a low-friction helper; otherwise include a small `trace` object in proposal meta and leave full ActionRun wiring for the Brain task layer.

Run:

```bash
npm test -- src/core/services/artifact-proposal-service.test.ts
npm run typecheck
```

## Task 5: Add Proposal Comment UI Below Artifact Body

### Test First

Extend `src/renderer/features/artifacts/thread-panel.test.tsx`.

```tsx
it("creates an ask-again proposal with user steering", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true,
    json: async () => ({
      thread,
      proposal: {
        id: "proposal-1",
        action_key: "artifact.shape_validation",
        status: "draft",
        comment: "AI suggests shaping this into a validation direction.",
        created_at: "2026-05-26T09:10:00.000Z",
        updated_at: "2026-05-26T09:10:00.000Z",
      },
    }),
  } as Response);

  renderThreadPanel();

  fireEvent.click(screen.getByRole("button", { name: /Shape validation/i }));
  fireEvent.change(screen.getByLabelText(/Ask again/i), {
    target: { value: "Focus on merchant impact." },
  });
  fireEvent.click(screen.getByRole("button", { name: /Ask AI again/i }));

  expect(fetchMock).toHaveBeenCalledWith(
    "http://localhost:0/threads/thread-1/artifact-proposals",
    expect.objectContaining({
      method: "POST",
      body: expect.stringContaining("Focus on merchant impact."),
    }),
  );
});
```

Run:

```bash
npm test -- src/renderer/features/artifacts/thread-panel.test.tsx
```

### Implement

Add a small component inside `thread-panel.tsx` or a new file `src/renderer/features/artifacts/artifact-proposal-panel.tsx`.

UI requirements:

- Lives below rich artifact body.
- Shows each draft proposal as a comment card.
- Buttons:
  - `Apply`
  - `Edit then apply`
  - `Dismiss`
  - `Ask again`
- `Ask again` includes a small input for user steering.
- No side rail.
- No complex workflow UI.

Renderer API helpers:

```ts
async function createArtifactProposal(threadId: string, payload: CreateArtifactProposalPayload) {
  return fetchJson(`${apiBase}/threads/${threadId}/artifact-proposals`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

async function updateArtifactProposal(threadId: string, proposalId: string, status: "applied" | "dismissed") {
  return fetchJson(`${apiBase}/threads/${threadId}/artifact-proposals/${proposalId}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}
```

Use local loading state per proposal action so buttons do not look broken:

- pending create: disable primary action and ask-again button.
- pending apply/dismiss: disable proposal buttons.
- on success: update local draft from returned thread.
- on failure: show compact error text inside proposal panel.

Run:

```bash
npm test -- src/renderer/features/artifacts/thread-panel.test.tsx
npm run typecheck
```

## Task 6: Connect Reuse Intent to Topic Report Composer

### Test First

Extend `src/shared/topic-report-composer.test.ts` or create it if missing.

```ts
import { describe, expect, it } from "vitest";
import { buildLatestTopicSignals } from "./topic-report-composer";
import type { Thread } from "./types";

function makeThread(id: string, meta = {}): Thread {
  return {
    id,
    title: id,
    description: `${id} description`,
    question: "",
    answer: "",
    type: "idea",
    status: "active",
    created_at: "2026-05-26T09:00:00.000Z",
    updated_at: id === "marked" ? "2026-05-25T09:00:00.000Z" : "2026-05-26T09:00:00.000Z",
    source: "lead",
    tags: ["Checkout"],
    meta,
  };
}

describe("topic report composer signals", () => {
  it("marks report and push signal intent from artifact detail", () => {
    const signals = buildLatestTopicSignals([
      makeThread("newer"),
      makeThread("marked", {
        artifact_reuse_intent: {
          use_in_report: true,
          push_as_signal: true,
          topic_name: "Checkout",
          note: "Use as weekly signal.",
        },
      }),
    ], "Checkout");

    expect(signals[0]?.id).toBe("marked");
    expect(signals[0]?.reuse_intent?.use_in_report).toBe(true);
    expect(signals[0]?.reuse_intent?.push_as_signal).toBe(true);
  });
});
```

Run:

```bash
npm test -- src/shared/topic-report-composer.test.ts
```

### Implement

Modify `src/shared/topic-report-composer.ts`:

- Import `readArtifactReuseIntent`.
- Add optional `reuse_intent` to `TopicSignalCandidate`.
- Include compact marker info in `threadToSignal`.
- Sort candidates:
  - marked `use_in_report` first
  - then marked `push_as_signal`
  - then by `updated_at` desc
- Keep the “latest 50” promise honest:
  - Build from newest relevant records.
  - Bring marked records inside that 50 to the top.
  - Do not run AI rank unless user clicks AI Highlight.

Implementation sketch:

```ts
function sortSignals(a: TopicSignalCandidate, b: TopicSignalCandidate) {
  const aMarked = Number(Boolean(a.reuse_intent?.use_in_report)) * 2
    + Number(Boolean(a.reuse_intent?.push_as_signal));
  const bMarked = Number(Boolean(b.reuse_intent?.use_in_report)) * 2
    + Number(Boolean(b.reuse_intent?.push_as_signal));
  if (aMarked !== bMarked) return bMarked - aMarked;
  return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
}
```

Modify `src/renderer/features/topics/topic-report-composer.tsx`:

- Show small badges:
  - `Marked for report`
  - `Push as signal`
- Preselect `use_in_report` signals on first load for that topic.
- Keep pagination at 10/page.
- Keep AI Highlight as explicit button; do not auto-rank.

Test:

```tsx
it("preselects artifacts marked for report", () => {
  render(<TopicReportComposer ... />);
  expect(screen.getByLabelText(/marked artifact title/i)).toBeChecked();
  expect(screen.getByText("Marked for report")).toBeInTheDocument();
});
```

Run:

```bash
npm test -- src/shared/topic-report-composer.test.ts
npm test -- src/renderer/features/topics/topic-report-composer.test.tsx
npm run typecheck
```

## Task 7: Update Brain/Prompt Requirements and Product PRD

Because the repository requires PRD maintenance, update these files after implementation code is stable:

- `prd/requirements.md`
- `prd/brain-prompts.md`
- `prd/change-log.md`

If these files contain unrelated dirty changes, inspect them first and append only the new artifact-rich-review entries.

Add to `prd/requirements.md`:

```md
### 2026-05-26 Artifact Detail Working Surface

- Artifact detail pages for follow-up, badcase, goodcase, idea, and verification should prioritize a rich AI-organized body over form-like fields.
- Artifact pages should support compact type-specific AI actions that produce proposal comments below the artifact body.
- Proposal actions must use an AI proposal + human approval model. Users can apply, edit then apply, dismiss, or ask again with steering instructions.
- Artifact pages should expose lightweight reuse intent markers: use in report and push as signal.
- Topic report composer should surface artifacts marked for report or push as signal, while preserving the default latest-50 signal browsing model.
- Badcase/goodcase pages should show image evidence when available. Idea/follow-up pages may collapse images unless the image is essential to the artifact.
```

Add to `prd/brain-prompts.md`:

```md
### 2026-05-26 Artifact Review Skills

- Artifact review prompts should optimize for natural-language usefulness, not many small fields.
- Each artifact action should return one concise proposal comment plus a revised rich body suggestion when useful.
- `Ask again` must honor the user's steering instruction and preserve the artifact's original evidence.
- Idea validation shaping is an optional skill-guided action configured through Brain/skill settings, not hardcoded as a mandatory idea workflow.
```

Add to `prd/change-log.md`:

```md
## 2026-05-26

- Decided artifact details should become lightweight working surfaces with rich AI-organized bodies, proposal comments, and report/signal reuse markers.
- Decided V0 storage for rich artifact body, proposals, and reuse intent can live in `threads.meta_json` behind typed adapters.
- Decided Topic report composer should reflect artifact reuse intent markers and keep AI Highlight as an explicit user-triggered ranking action.
```

Run:

```bash
npm run typecheck
git diff -- prd/requirements.md prd/brain-prompts.md prd/change-log.md
```

## Task 8: Full Verification

Run the targeted tests first:

```bash
npm test -- src/shared/artifact-rich-body.test.ts
npm test -- src/renderer/features/artifacts/artifact-rich-card.test.tsx
npm test -- src/renderer/features/artifacts/thread-panel.test.tsx
npm test -- src/core/services/artifact-proposal-service.test.ts
npm test -- src/shared/topic-report-composer.test.ts
npm test -- src/renderer/features/topics/topic-report-composer.test.tsx
```

Then run full checks:

```bash
npm test
npm run typecheck
```

If shell files were not touched, `npm run shell:guard` is not required. If any Wails/shell files are touched unexpectedly, stop and run:

```bash
npm run shell:guard
npm run wails:verify
```

## Task 9: Manual UX Walkthrough

Start the app in the current Wails/renderer workflow already used by the project.

Validate:

1. Open badcase detail with image source.
2. Image evidence is visible in the rich card.
3. The page reads like one artifact, not a form.
4. Primary action creates a proposal comment below正文.
5. `Ask again` accepts user instruction and creates a new proposal.
6. Applying a proposal updates the body.
7. `Use in report` and `Push as signal` markers persist after refresh.
8. Open a Topic report composer for the same topic.
9. Marked artifacts are visible and easy to include.
10. AI Highlight remains manual and does not auto-run on page load.

## Task 10: Commit Safely

Before committing:

```bash
git status --short
git diff --check
```

Stage only implementation files from this plan. Do not stage unrelated dirty files from other sessions.

Expected commit message:

```bash
git commit -m "feat: add artifact rich review workflow"
```

## Execution Notes

- This plan intentionally does not add a Markdown/HTML dependency. V0 rich rendering uses React-escaped structured text.
- If actual AI proposal generation is already centralized in Brain runtime helpers, wire `createArtifactProposal` to that helper. Keep deterministic fallback text for tests and offline mode.
- If `ThreadPanel` has type mismatches around `onSave`, prefer adding a small thread input builder instead of forcing rich body through lean artifact serialization.
- If Topic composer tests become brittle because of pagination state, test shared signal building first and keep renderer tests focused on badge/preselect behavior.
