# Inbox Compile Workflow Implementation Summary

Date: 2026-05-25

Branch: `codex/capture-center-mvp`

## What Landed

- Inbox Compile now materializes one primary artifact from a successfully compiled Lead.
- Successful compiled Leads move to `materialized` and are hidden from active Inbox.
- Technical compile failures stay retryable on the Lead through `meta.compile_failed`.
- AI output now uses a lean `lean_artifact` card plus compact `compile_trace`.
- Artifact detail now renders an assistant-note style card instead of exposing many product fields.
- Correction actions can record local compile feedback events through `POST /compile-feedback`.
- Topic artifact view now uses a newest-first Focus Feed with lightweight lenses.
- PRD and Brain prompt requirements were updated to preserve this behavior.

## Code Entry Points

- Shared lean artifact contract: `src/shared/lean-artifacts.ts`
- Lead status and compile feedback types: `src/shared/types.ts`
- Lead distribution compile and failure metadata: `src/core/services/ai-compile-service.ts`
- Lead-to-artifact materialization: `src/core/services/artifact-service.ts`
- Legacy store fallback and proposal metadata preservation: `src/core/db.ts`
- Default Brain prompts: `src/core/brain.ts`
- Compile feedback API: `src/core/server.ts`
- Renderer active Inbox filtering: `src/renderer/inbox-filters.ts`
- Artifact note UI: `src/renderer/features/artifacts/thread-panel.tsx`
- Artifact module preview/field behavior: `src/renderer/features/artifacts/artifact-modules.ts`
- Topic Focus Feed: `src/renderer/features/topics/topic-workspace.tsx`

## Product Decisions Preserved

- Business ambiguity becomes `follow_up`; it should not become a technical failure.
- Technical/model/provider/asset/vision/JSON failures do not create artifacts.
- User-facing artifact content should remain lightweight and natural-language first.
- Extra diagnostic structure belongs in metadata/Trace, not in the main artifact UI.
- Correction feedback is stored locally first; future Admin/prompt-quality workflows need explicit opt-in and redaction before using raw examples.

## Verification

Commands run successfully:

```bash
npm test
npm run typecheck
npm run shell:guard
```

Focused test coverage added or updated:

- `src/shared/lean-artifacts.test.ts`
- `src/core/services/ai-compile-service.test.ts`
- `src/core/services/artifact-service.test.ts`
- `src/renderer/inbox-filters.test.ts`
- `src/renderer/features/artifacts/artifact-modules.test.ts`

## Remaining Integration Step

The implementation is committed on `codex/capture-center-mvp`.

The only remaining repository-level action is deciding whether to merge this branch back to `main` or keep it as a feature branch for more review.
