# AI Acceptance Follow-up TODO

Last updated: 2026-05-26

These items came from the AI-assisted SPA / Merge Portal acceptance pass but need more product discussion before implementation.

## Brain Runtime To Agent Assembly

- Decide the exact Agent configuration model: runtime, model, soul prompt, installed skills, prompt packs, permissions, and test status.
- Define whether runtime selection belongs in Agent detail, Agent creation, or both.
- Decide the visible install/uninstall flow for skills compiled from AI Compile, SPA, capture, and other agent-like capabilities.

## Brain Runtime Table Density

- Decide how to render capabilities and models when many runtimes/providers are detected.
- Candidate direction: compact badges in the table, with a details drawer for models, capability contracts, health checks, and diagnostics.
- Keep the default page useful for non-developer users while preserving advanced runtime diagnostics for developer users.

## Docs Localization Completeness

- Audit remaining untranslated product terms after language switching.
- Keep stable product terms such as SPA, Merge Portal, Product line, Domain, Topic, Metric Set, ACL, access key, and route key intentionally untranslated where already decided.
- Separate intentional product-term stability from accidental English residue.

## Reports Multi-topic Fixtures

- Add richer report fixtures across multiple Domains, Topics, Subtopics, periods, PICs, and Git sync states.
- Cover report filtering, topic drilldown, report opening, and "Start knowledge distillation" from varied report rows.
- Avoid using all-zero Topic test data for experience acceptance because it proves render stability but not workflow quality.

