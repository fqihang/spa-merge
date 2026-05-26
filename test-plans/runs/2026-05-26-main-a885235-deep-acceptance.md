# Main Deep Acceptance Run

Date: 2026-05-26
Branch under test: `main`
Commit under test: `a885235`
Runner: `node test-plans/playwright/main-acceptance.mjs`

## Result

Passed: 5 / 5 Playwright user journeys.

No page errors or browser `console.error` events were captured by the acceptance script.

## Covered Journeys

| Journey | Result | Evidence |
| --- | --- | --- |
| SPA Brain runtime / agent / skill surface | Passed | Browser assertion plus local screenshot generated during run |
| Merge Portal Super Admin and Topic Setup deep links | Passed | Browser assertions plus local screenshots generated during run |
| Merge Portal Topic setup persistence across reload | Passed | Browser assertion after reload |
| Merge Portal invalid Topic setup cache fallback | Passed | Browser assertion after corrupt localStorage reload |
| Merge Portal report distillation to approved Topic memory Git task | Passed | Browser assertion on Knowledge Audit task table |

## Experience Notes

- SPA Brain now reads as a visible workbench: runtime choices, built-in agents, and skill library are discoverable from Settings -> Brain.
- Merge Portal deep links no longer feel like accidental redirects; Super Admin and Topic Setup land on the expected surfaces directly.
- Topic setup persistence now exercises real form state, not just smoke rendering. The test verifies key/name, PIC route key, and uploaded template raw text after reload.
- Knowledge Audit now has a user-visible closure path from published report distillation to approved Topic memory and queued Git task.

## Local Artifacts

- Screenshots, JSON output, server logs, and uploaded template fixtures were generated under `test-plans/runs/assets-*/` during execution.
- These files are intentionally local-only temporary artifacts and are excluded from git.
