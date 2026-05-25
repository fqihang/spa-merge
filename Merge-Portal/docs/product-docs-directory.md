# Merge Portal Docs Directory

Date: 2026-05-24
Status: Product direction and in-product documentation center contract

## Purpose

Merge Portal should provide a `Docs` directory inside each Product line workspace. This file is the index only. It should not become an oversized all-in-one doc.

Each document below has its own goal, target reader, update boundary, Markdown content brief, and localized visual HTML pages so product, engineering, and agent-skill authors can update one area without rewriting unrelated docs.

The in-product UI is for readers, not maintainers. It should behave like a normal documentation center: a left document navigation rail, a right reading pane, and a small open-full-page action. Do not add a separate top directory hero, recommended-skill chip bar, generic "what this page is" explanation, Markdown paths, content brief labels, target-reader notes, update-boundary notes, or HTML-generation explanations. The selected visual document itself should carry the title, summary, mental model, and examples.

Docs must follow the product language selector. Every user-facing HTML doc should be generated in three locales: `zh` for Chinese, `en` for English, and `id` for Bahasa Indonesia. The Docs reader loads `/docs/{language}/{doc}.html` according to the current language, while root-level `/docs/{doc}.html` may remain as the English compatibility path.

## Authoring Model

Markdown is the **AI-editable input**, not the final reader experience. Each Markdown file should hold:

- Content facts and decisions that must appear in the doc.
- Target reader, doc goal, and update boundary.
- Visual structure requirements for the HTML output.
- HTML generation prompt/rules that help an AI update the visual page without changing the product meaning.

HTML is the **user-facing artifact**. It should optimize readability with visual hierarchy, cards, flows, tables, diagrams, callouts, and examples. When content changes, update the Markdown brief first, then regenerate or refine the matching HTML.

## Reader Quality Bar

Docs should read like product documentation, not like internal planning notes or a product pitch.

- Start with the user's job: what they can do after reading.
- Explain the object model and boundaries before workflow details.
- Prefer concrete operations, examples, validation rules, permission rules, and integration surfaces.
- Keep slogans, duplicated summaries, and decorative chrome out of the product reading path.
- Skill docs should teach an agent builder how to create the skill, what APIs/MCP tools to use, when to ask for approval, what to output, and when to fail closed.
- Module docs should show where the user clicks, what the module owns, what it does not own, and how it interacts with adjacent modules.

## Product Vision Docs

| Doc | Markdown brief | Visual HTML variants | Goal |
| --- | --- | --- | --- |
| Product Manifesto | `docs/product-manifesto.md` | `public/docs/{zh,en,id}/product-manifesto.html` | Explain the product thinking behind SPA, Merge Portal, Metrics Management, and the shared organization/permission backbone. |

## Product Module Docs

| Doc | Markdown brief | Visual HTML variants | Goal |
| --- | --- | --- | --- |
| SPA Function Guide | `docs/spa-function-guide.md` | `public/docs/{zh,en,id}/spa-function-guide.html` | Explain the local-first personal work assistant: capture, AI Compile, review, artifacts, and agent-facing local memory. |
| Merge Portal Function Guide | `docs/merge-portal-function-guide.md` | `public/docs/{zh,en,id}/merge-portal-function-guide.html` | Explain Product line workspaces, Topic setup, route keys, report/signal collaboration, feedback, and upward merge. |
| Metrics Management Guide | `docs/metrics-management-guide.md` | `public/docs/{zh,en,id}/metrics-management-guide.html` | Explain Metrics as an independent first-class module for definitions, values, Metric Sets, permissions, and audit updates. |
| Organization And Permission Model | `docs/organization-permission-model.md` | `public/docs/{zh,en,id}/organization-permission-model.html` | Explain shared Product line, Domain, PIC/admin, email principal, ACL, and access-key concepts. |

Recommended path for a new Metrics user:

1. Read `product-manifesto.md` only if they need the product philosophy.
2. Read `metrics-management-guide.md` to understand the four operating surfaces: Metric Set Table, Metric View, Access Keys, and Audit Log.
3. Read `organization-permission-model.md` when they need to understand why email, Domain, ACL, and access key are shared concepts.
4. Read `integration-api-catalog.md` or `skill-metricsync.md` only when building agent/API integrations.

## Integration Docs

| Doc | Markdown brief | Visual HTML variants | Goal |
| --- | --- | --- | --- |
| MCP And Open API Catalog | `docs/integration-api-catalog.md` | `public/docs/{zh,en,id}/integration-api-catalog.html` | Give agent and automation builders the MCP tools and HTTP APIs they can integrate with. |

## Agent Skill Blueprints

| Skill | Markdown brief | Visual HTML variants | Goal |
| --- | --- | --- | --- |
| `/topicswork` | `docs/skill-topicswork.md` | `public/docs/{zh,en,id}/skill-topicswork.html` | Help an agent builder create a Topic collaboration skill for SPA and Merge Portal. |
| `/metricsync` | `docs/skill-metricsync.md` | `public/docs/{zh,en,id}/skill-metricsync.html` | Help an agent builder create a Metrics read/update skill backed by Metrics Management APIs. |
| `/spa-capture` | `docs/skill-spa-capture.md` | `public/docs/{zh,en,id}/skill-spa-capture.html` | Help an agent builder create a narrow explicit-capture skill for saving current-session points into SPA. |

## Maintenance Rules

- Keep this file as a directory and decision map only.
- Keep the in-product Docs center structurally quiet: left navigation plus right reader. Do not reintroduce a top directory explanation bar or global skill-chip strip; those details belong inside the relevant skill blueprint docs.
- Update `product-manifesto.md` when the product philosophy, module boundaries, Topic/Domain/Metric model, permission model, or SPA simplification direction changes.
- Update the specific module doc when a feature behavior changes.
- Keep each localized visual HTML page aligned with its Markdown brief. HTML may use cards, flow diagrams, tables, callouts, and visual hierarchy that would be too cramped in Markdown.
- For Metrics docs, the localized HTML content model lives in the Markdown `visual-doc` JSON block. Update the Markdown first, then run `npm run docs:generate` in `Merge-Portal/`.
- When updating any user-facing doc, regenerate all three localized HTML variants (`zh`, `en`, `id`) in the same change and keep Product terms such as SPA, Merge Portal, Metrics Management, Product line, Domain, Topic, Metric Set, ACL, access key, and route key stable across languages.
- Do not hand-edit HTML into a different product meaning than the Markdown brief. If the visual page needs new content, update the brief first.
- Update `integration-api-catalog.md` when MCP tools, HTTP endpoints, or auth rules change.
- Update the relevant skill blueprint when a skill name, scenario, implementation surface, approval gate, or output contract changes.
- Record meaningful product direction changes in `prd/requirements.md` and `prd/change-log.md`.
