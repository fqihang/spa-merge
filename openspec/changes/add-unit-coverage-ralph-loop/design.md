## Context

This loop focuses only on Merge Portal:

- Merge Portal runtime code lives under `Merge-Portal/src`.
- The product has mostly deterministic fixture data and local React state, making it suitable for high-coverage unit/component tests.

SPA remains out of scope for this loop.

## Decisions

1. Use Vitest for unit tests.

   Vitest works with TypeScript/React/Vite, can run Merge Portal component tests from the repository root, and supports V8 coverage.

2. Use jsdom for browser-storage and hook behavior.

   Merge Portal language selection and React interactions rely on browser APIs such as `localStorage`, `navigator.language`, and DOM events. jsdom gives enough browser behavior for unit tests without launching a full browser.

3. Cover the whole Merge Portal runtime project.

   Coverage includes `App.tsx`, `data.ts`, `i18n.ts`, and `main.tsx`. Type-only and environment declaration files are excluded because they have no runtime behavior.

4. Use component tests for product behavior.

   Tests should exercise the default PIC desk, source filters, decision rail, feedback log, admin tree CRUD guards, language switching, and sync/detail disclosures.

5. Keep smoke and build checks as separate guards.

   Unit coverage does not replace Merge Portal smoke tests, typecheck, build, or browser verification.

## Risks / Trade-offs

- Full-project near-100% coverage requires tests to cover many UI branches; brittle selector choices could make tests noisy.
- Component tests still do not replace browser verification for visual layout.
- Future loops should add mutation/stateful API tests when Merge Portal stops being fixture-only.
