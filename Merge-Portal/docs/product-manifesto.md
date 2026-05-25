# Product Manifesto

Date: 2026-05-24
Status: Restored manifesto depth for Merge Portal Docs

## Reader Goal

This document should help a first-time reader understand how SPA, Merge Portal, Metrics Management, and Organization / Permission fit together. It should read like product documentation: clear model first, then module boundaries, workflows, and governance rules. Keep the manifesto sentence memorable, but avoid turning the page into a promotional hero.

## Product Soul

想法不该等到周五才被整理，知识不该困在某个人的笔记本里。

SPA and Merge Portal are not two unrelated tools. They are two positions in the same knowledge-flow system:

- SPA pairs 1-on-1 with a person.
- Merge Portal pairs with the organization's Topic network.
- Metrics Management gives the work an operating truth layer.
- Organization and Permission make the system governable for humans and agents.

The goal is not to build another heavy knowledge base. The operating model is:

- SPA catches personal thinking and keeps it private until review.
- Merge Portal makes approved reports and signals visible, discussable, mergeable, and reusable inside Topics.
- Metrics Management keeps metric definitions and values independent from Topic metadata.
- Organization / Permission keeps human and agent access governable.

## Background: Work Is Moving From Project To Topic

Topic is close to Project, but better for persistent directions and uncertain problem spaces. Metric optimization, refund experience, payment success, badcase root-cause exploration, and product experience gaps often do not have a clean start/end shape. They are research lines that keep evolving.

This changes the job:

- Employees increasingly work like researchers: finding ideas, analyzing badcases, and proposing solution paths, not only completing assigned tasks.
- Reports are not only progress logs. They should carry thinking, analysis, problem-solving clues, and next direction.
- Different Topics can evolve at different rhythms. The product should not hard-code a reporting cadence as a feature requirement.
- AI-era product experience should help people think, compile, review, share, and reuse knowledge.

## Why SPA Plus Merge Portal

SPA and Merge Portal solve different sides of the same flow.

| Layer | Pairing | Job |
| --- | --- | --- |
| SPA | One person | Capture fragmented input, AI Compile it, support human review, keep local artifacts, and push only when approved. |
| Merge Portal | Topic network | Receive reports/signals from members, PICs, and subtopics; support feedback, merge-up, and shared reading. |
| Metrics Management | Operating truth | Keep metric definitions, values, Metric Sets, ACLs, access keys, and audit updates independent from Topic metadata. |
| Organization / Permission | Governance | Keep Product line, Domain, Topic, PIC, contributor, super admin, email principal, ACL, and access key behavior consistent. |
| Agent / API Layer | Extension | Let Codex, Claude, Cursor-style agents, MCP tools, and local APIs participate without bypassing provenance, approval, or audit. |

Push is not raw sync. A push is selected, redacted, reviewed, and approved knowledge movement.

## SPA: Personal Knowledge Production

SPA should stay light. It is not trying to become Obsidian, Notion, or a heavy manual knowledge workspace.

SPA owns:

1. **Capture** - low-friction inbox from UI, IM, browser, clipboard, images, code agents, APIs, skills, and mobile IM.
2. **AI Compile** - transform raw material into ideas, badcases, knowledge gaps, report drafts, and follow-ups.
3. **Human Review** - let people add judgment and decide whether something should be pushed.
4. **Artifact** - keep reviewed local outputs as reusable evidence.
5. **Explicit Push** - move approved reports or signals to the right Merge Portal route key.

SPA fills the gap between "I noticed something" and "this became a traceable artifact." The product should not ask every employee to become an excellent knowledge manager before their signals can matter.

## Merge Portal: Topic Knowledge Consumption And Merge

Merge Portal is the shared Topic workbench. It should make Topic communication simpler, not heavier.

The stable communication model is two lanes:

- **Reports lane** - period or event-based report outputs that the PIC can review, save, publish, and merge upward.
- **Signals lane** - ideas, badcases, good cases, key findings, metric anomalies, and investigation clues that can be browsed separately from reports.

Topic and Subtopic use the same abstraction. A subtopic is a contributor to its parent Topic, with contributor role `subtopic`. People are contributors with role `pic` or `member`. Every contributor gets a route key so future communication can identify the source and destination without relying on free text.

## Feedback Is A Loop, Not A Comment Box

Feedback should be part of the knowledge flow.

- A comment on any push in Merge Portal becomes a Feedback record and can flow back to the contributor's SPA.
- Merge Up is also feedback: the contributor learns that a signal was useful and where it moved in the Topic hierarchy.
- One comment can become report-compile context, pullable SPA feedback, and a signal that propagates across Topic layers.

This preserves the original manifesto's feedback scenario: a member pushes a signal, the PIC reacts, the comment becomes structured feedback, and the member's SPA can pull it back into future thinking.

## Metrics And Permissions Add The Operating Boundary

The newer product direction adds two boundaries to the original SPA x Merge Portal manifesto:

- **Metrics Management is first-class.** Metric definitions, values, Metric Sets, ACLs, access keys, and audit updates have their own product home. Metrics are not just optional Topic fields.
- **Permissions are product infrastructure.** Humans and agents work through email principal, role, ACL, access key, and audit record. Super admin, module admin, Domain PIC, Topic PIC, and contributor behavior must share the same governance model.

Domain, Topic, and Metric are therefore different concepts:

- Product line is the business workspace.
- Domain is the responsibility boundary under a Product line.
- Topic is the collaboration and merge route.
- Metric Set is the operating-truth view.

## Product Principles

1. **Local first, shared by approval.** Personal context starts private. Pushes and writes are explicit.
2. **Do not build another knowledge base.** Make knowledge flow easier instead of asking people to maintain another manual system.
3. **Topic is the collaboration route.** Topic organizes reports, signals, feedback, contributors, route keys, and upward merge.
4. **Reports and signals stay separate.** They have different reading jobs and should keep different UI surfaces.
5. **Metrics are not decorations.** Metric definitions, values, permissions, and updates have an independent product home.
6. **Permissions are product infrastructure.** Agents, APIs, and humans all need the same identity and access model.
7. **Agents extend the system, not bypass it.** MCP tools and APIs are official surfaces; skills preserve provenance, approval, and auditability.

## What Changed From The Earlier Manifesto

The earlier manifesto content is preserved. The restored Docs version keeps the original Topic-first narrative, Product Soul, SPA/Merge Portal split, SPA comparison logic, Topic communication automation, report/signal lanes, and feedback scenarios.

What changed is the operating boundary:

- SPA is simpler: capture, compile, review, artifact, explicit push.
- Merge Portal is more explicit: Product line -> Domain -> Topic/Subtopic, contributors, route keys, reports, signals, feedback, and report sharing.
- Metrics Management is now a first-class module, landing before full Topic rollout.
- Permissions and access keys are shared infrastructure for humans and agents.
- Docs are now an official product surface that helps internal users and agent builders understand the system without reverse-engineering it.

## HTML Generation Brief

Use this Markdown as the source of truth for localized HTML outputs:

- `public/docs/zh/product-manifesto.html`
- `public/docs/en/product-manifesto.html`
- `public/docs/id/product-manifesto.html`
- `public/docs/product-manifesto.html` as the English compatibility path.

The in-product preview may be curated for scanability, but it must not reduce the manifesto to a three-card summary. It should surface the main arguments: Product Soul, Project-to-Topic shift, SPA/Merge Portal split, report/signal lanes, feedback loop, Metrics boundary, Permission boundary, and agent/API extension.

The full HTML should be richer and closer to the manifesto article:

- A document-style title section that states how SPA, Merge Portal, Metrics Management, and Organization / Permission work together. Avoid marketing-style hero chrome.
- A section explaining why work moves from Project to Topic.
- SPA workflow and SPA vs manual knowledge-tool positioning.
- Merge Portal Topic communication model with separate report and signal lanes.
- Feedback loop scenarios.
- Metrics and Permission boundary.
- Product principles and north-star closing line.

Generation rules:

- Keep the HTML reader-facing. Do not expose internal maintenance notes as primary content.
- Generate Chinese, English, and Bahasa Indonesia variants together. The active Docs UI selects the matching variant from the site language option.
- Keep product terms such as SPA, Merge Portal, Metrics Management, Product line, Domain, Topic, Metric Set, ACL, access key, and route key stable across languages.
- Preserve the product meaning exactly: SPA is simplified, Metrics is first-class, Domain/Topic/Metric boundaries are explicit, permissions are product infrastructure, and agents extend through official APIs/skills.
