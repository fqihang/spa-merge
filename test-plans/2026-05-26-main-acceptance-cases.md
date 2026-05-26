# Main Acceptance Test Cases

Date: 2026-05-26
Branch under test: `main`
Commit under test: latest local `main` after 2026-05-26 acceptance hardening

## Scope Review

This acceptance pass targets the latest 2026-05-25 and 2026-05-26 product direction. Older 2026-05-23 and 2026-05-24 behaviors are treated as superseded where later decisions changed them.

- `Gaps` is no longer a user-facing SPA navigation surface. Compatibility handling can remain in types/routing, but acceptance must verify that users do not see a standalone Gaps entry.
- Brain AI is validated as a visible runtime / agent / skill workbench, not as the older single prompt/provider settings page.
- Merge Portal Topic setup is validated through the newer Product line -> Domain -> Topic model and route-key setup flow.
- Merge Portal reports and Knowledge Audit are validated as the newer manual report -> distillation -> reviewed memory -> Git task flow.

## Automated Case Matrix

| ID | Area | User case | Acceptance checks | Automation |
| --- | --- | --- | --- | --- |
| SPA-BRAIN-001 | SPA Brain | User opens Brain settings to inspect available runtimes before assigning agents. | Settings -> Brain opens Agent workbench; Runtimes show Codex CLI, Claude Code CLI, Model API Provider. | Playwright `main-acceptance.mjs` |
| SPA-BRAIN-002 | SPA Brain | User inspects built-in agent assembly. | Agents tab shows Inbox Compile Agent and a visible Skill set. | Playwright `main-acceptance.mjs` |
| SPA-BRAIN-003 | SPA Brain | User inspects installable/product skills. | Skills tab shows Source normalize and Topic report draft. | Playwright `main-acceptance.mjs` |
| SPA-GAPS-001 | SPA nav | User should not see legacy Gaps navigation. | No visible `Gaps` nav button on SPA shell. | Playwright `main-acceptance.mjs`; Vitest `app-constants.test.ts` |
| SPA-MP-COMM-001 | SPA / Merge Portal | User configures the Merge Portal domain in SPA and previews a Portal route key. | SPA saves the Portal domain, calls Merge Portal through SPA core pair preview, and renders returned Payment Processing / Jenson / `portal_api` metadata. | Playwright `main-acceptance.mjs` |
| MP-ROUTE-001 | Merge Portal | Super Admin opens directly from `/shopeepay/super-admin`. | Super Admin heading, Product line admin context, New Domain action, no Topic Desk fallback. | Vitest `App.test.tsx`; Playwright `main-acceptance.mjs` |
| MP-ROUTE-002 | Merge Portal | Topic Setup opens directly from `/shopeepay/topic-setup`. | Topic Setup heading, Topic Group list, New Topic action, no Topic Desk fallback. | Vitest `App.test.tsx`; Playwright `main-acceptance.mjs` |
| MP-SETUP-001 | Merge Portal | Super Admin creates a Topic under Payment Processing and saves contributor route setup. | New Topic can set key/name, add PIC, generate route key, import template, save successfully. | Vitest `App.test.tsx`; Playwright `main-acceptance.mjs` |
| MP-SETUP-002 | Merge Portal | Saved Topic setup survives reload in the prototype runtime. | Reload restores Topic key/name, PIC name, generated route key, template raw text. | Vitest `App.test.tsx`; Playwright `main-acceptance.mjs` |
| MP-SETUP-003 | Merge Portal | Corrupt local Topic setup cache does not break Super Admin. | Invalid localStorage falls back to seeded Topic groups and Payment Processing remains visible. | Vitest `App.test.tsx`; Playwright `main-acceptance.mjs` |
| MP-SETUP-004 | Merge Portal | A user with older local Topic setup opens Super Admin after seeded Domains changed. | Matching local overrides still apply, and newer seeded Domains/Topics remain visible instead of being hidden by stale local storage. | Vitest `App.test.tsx` |
| MP-SETUP-005 | Merge Portal | Browser storage fails while saving Topic setup. | UI shows a local persistence failure notice and does not show saved-success copy. | Vitest `App.test.tsx` |
| MP-KNOW-001 | Merge Portal | Topic PIC starts knowledge distillation from Reports and approves Topic memory. | Start distillation, approve Topic memory, return to Knowledge Audit, see `git_submit_topic_memory` and `current/memory.md`. | Vitest `App.test.tsx`; Playwright `main-acceptance.mjs` |

## Deferred Discussion Coverage

These cases remain intentionally outside automated pass/fail until product direction is finalized.

- Brain runtime-to-agent assembly editing flow: exact Agent configuration shape, skill install/uninstall, runtime/model placement.
- Brain runtime table density: how to handle many runtimes, models, capabilities, health checks, and diagnostics.
- Docs localization completeness: distinguish intentional stable product terms from accidental untranslated copy.
- Reports multi-topic fixtures: richer report data across Domains, Topics, Subtopics, PICs, and Git states.
