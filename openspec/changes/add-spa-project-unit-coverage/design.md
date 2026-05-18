## Design

### Scope

This loop covers SPA root project modules, not Merge Portal. The initial
coverage target is deterministic code that can run without the Electron shell,
network services, or a persistent production SQLite database:

- `src/cli/args.ts`
- `src/core/brain.ts`
- `src/core/classifier.ts`
- `src/core/date.ts`
- `src/core/reports.ts`
- `src/core/weekly.ts`
- `src/renderer/i18n.ts`

The huge renderer page, Electron main/preload scripts, long-running MCP/server
processes, and full SQLite store need later loops with smaller seams or
integration-style isolated tests.

### Test Runner

Use Vitest with jsdom. jsdom lets renderer i18n tests exercise localStorage,
`document.documentElement.lang`, and a tiny React hook harness without launching
the SPA desktop app.

### Coverage Target

Coverage thresholds are near 100% for the included deterministic modules:

- lines/statements/functions: 95%
- branches: 90%

This is intentionally honest: it enforces high coverage for the first project
slice instead of pretending the entire historical app is covered.

### Verification

The closeout commands are:

- `npm run test:unit`
- `npm run test:coverage`
- `npm run typecheck`
- `npm run build`
- `npm run spec:validate -- add-spa-project-unit-coverage`
