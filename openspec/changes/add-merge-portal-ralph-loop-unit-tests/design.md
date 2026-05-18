## Design

### Extraction Boundary

Move non-React product logic into `Merge-Portal/src/ralphLoop.ts`:

- source group filtering and counts
- attention detection
- status sorting
- recommended decision selection
- feedback-default helpers
- synthesis readiness calculation
- feedback event/comment selection
- Topic Group hierarchy helpers
- Topic Group draft/key/member normalization

React components, icons, and translated copy rendering stay in `App.tsx`.

### Test Strategy

Use Vitest for unit tests and v8 coverage. Coverage is scoped to
`src/ralphLoop.ts` so the target measures the extracted RALPH loop logic rather
than JSX rendering.

The existing `scripts/prototype-smoke.mjs` remains as a string/invariant smoke
test for UI copy, docs, and product framing.

### Coverage Target

Set coverage thresholds near 100%. Lines, statements, and functions should hit
100% for `ralphLoop.ts`; branches should be close to 100% and improved as the
logic grows.

### Risks

- Extracting logic from `App.tsx` must not change current prototype behavior.
- Coverage should not become cosmetic; tests should cover product meaning, not
  only function calls.
