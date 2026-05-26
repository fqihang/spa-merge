# SPA Development Plan

Last updated: 2026-05-23

## Purpose

This plan turns the Obsidian-informed product redesign into an executable engineering sequence.

The goal is not to build an Obsidian clone. The goal is to make SPA's core product spine visible and reliable:

```txt
Capture -> AI Compile -> Human Review -> Match Existing Topic -> Push / Report Material -> Feedback Return
```

Development should prioritize this user-visible workflow before advanced graph visuals, plugin ecosystems, broad portal pages, or two-way file sync.

## Development Principles

- Build project context first. Project Workspace is the main organizing surface.
- Make agent work visible. Status labels must map to visible pipeline results.
- Preserve provenance before visualization. A structured Trace panel comes before graph views.
- Keep capture lightweight. AI proposes structure; the user reviews important durable changes.
- Keep durable artifacts portable. Markdown/DOCX export and future folder mirror should be designed early.
- Avoid page-level generic controls. Capture and search belong only where they match the task.
- Ship in thin vertical slices. Each milestone should improve an end-to-end workflow, not only a backend model.
- Use `AI Compile` as the shared execution language across UI, HTTP, MCP, CLI, and skill-originated flows. Internal pipeline records are still useful for traceability, but the product surface should not expose multiple competing AI-process concepts.
- Keep Topic workspaces knowledge-first. The normal Topic experience should prioritize browsing and refining follow-ups, badcases, goodcases, ideas, verification tests, and feedback, with report/merge readiness as a secondary layer that emerges from that work.
- Treat recurring product tabs as independent product modules behind a shared harness. A harness may own common list/detail/create layout, navigation state, persistence calls, and provenance plumbing, but each module owns its schema, validation, labels, compile prompt mapping, compile renderer, detail sections, correction targets, and future product roadmap.
- Keep Admin Portal separate from local SPA and Merge Portal. Product operations, heartbeat metrics, cloud defaults, Google-login admin access, and remote maintenance commands belong under `Admin-Portal/`, not inside the desktop renderer.
- Treat the Desktop Companion Pet as shell/native assistant surface, not as another renderer tab or a main-window overlay. Pet settings and suggestion rendering may be shared with SPA, but desktop placement, always-on-top behavior, show/hide, and lifecycle belong to the Wails shell boundary.
- Keep Pet V0 narrow: two visual persona icons with identical behavior, capture-success confirmation bubbles, and future-feature reminders. Do not expand it into chat, a separate workspace, or another AI pipeline before the basic desktop companion loop is stable.

## Current Baseline

Already present or partially present:

- Lead capture and Inbox.
- Lead processing into initial idea/gap threads.
- Projects as classification records with access tokens.
- Project-scoped weekly report generation, template import, editing, export, and review.
- Chat and Brain configuration.
- Telegram integration work in progress.
- PRD directory and product-redesign documentation.
- 2026-05-16 code baseline: the renderer now has the revised top-level IA (`Inbox`, artifact lenses, `Whiteboard`, `Projects`, `Agent`, `Archive`), Project Reports live inside Project workspace, Brain config save uses a single active provider, saved API keys render as masked values, Telegram lives under Agent > Integrations, Chrome capture and macOS image capture exist, and typecheck passes.
- 2026-05-16 Slice A start: `InboundMessage` persistence and API now exist; Telegram routes paired messages through inbound records before creating Leads; Agent > Integrations shows recent inbound routes; Agent also has Rules and Suggestions tab placeholders for the next conduct/proactivity slices.
- 2026-05-16 merge routing start: Project settings can manage local Project/Topic keys; Lead creation can use enabled key matches for project/topic hints and merge-trigger metadata, preparing the later local `MergeProposal` flow.

Known gaps:

- Pipeline run and agent step concepts are still not first-class UI/data.
- Assistant persona/rules and proactive suggestions are now product requirements but are not implemented as first-class configuration or reviewable objects.
- Personal-to-group objects (`Group`, `MergeProposal`, `GroupContract`, `ActionProposal`) are documented but not implemented.
- Cloud Group Portal V0 preparation has started as product/architecture design only; cloud implementation and personal artifact upload are still gated by local merge, provenance, redaction, and approval flows.
- Artifact provenance exists in places, especially threads and weekly reports, but there is no generic `ProvenanceLink` table yet.
- Agent API and Runs are still placeholders.
- Durable Markdown mirror / Obsidian bridge is not designed.
- Desktop Companion Pet is now a product requirement, but Wails v2 single-window constraints mean it needs a dedicated shell/native design before implementation. A fake in-window pet overlay is explicitly not an acceptable substitute for the requested desktop bottom-right companion.
- Pet V0 needs a shared notification event contract so capture sources such as Codex, Claude Code, SeaTalk, and future connectors can emit "accepted by SPA Inbox" confirmations without importing renderer-specific UI code.

2026-05-22 updated gaps:

- AI behavior is not yet unified behind one AI Compile service/contract. UI, HTTP, MCP, CLI, and skill paths can still drift if they call different processing functions.
- Thread-derived artifact types are not yet complete. Badcase, goodcase, follow-up, and verification need first-class schemas, list/detail/create surfaces, and compile prompts.
- Lead AI Compile currently risks being only classification. The next version must transform raw Leads into target artifact structures based on the selected schema and optional user target hint.
- Clipboard capture does not yet support target-type hints that save to Inbox first and later guide AI Compile.
- Topic workspace still needs the confirmed 60/40 balance: knowledge browsing and refinement first, report/merge readiness second.
- Idea compile exists as a prompt and endpoint direction, but the full user flow still needs source understanding, structured idea fields, Topic relationship, critique/suggestions/affirmations, and recommended next actions in one coherent detail surface.
- Merge Portal has product direction and prototype fixtures, but the SPA push -> Portal comment/merge -> SPA feedback pullback loop is not yet implemented as an executable contract.
- Topic/subtopic management, route-key configuration, and login-ready placeholders are necessary for Portal V0 realism, but should not expand the first portal slice into a generic group workspace.
- SeaTalk Explorer is a high-value capture/context opportunity, but local SeaTalk database access is not yet proven. The 2026-05-22 technical scan found local SeaTalk data and encrypted/non-default sqlite-shaped files, so implementation must begin with a read-only feasibility spike before productizing query tools.
- Admin Portal is not yet implemented. The first step is a separate `Admin-Portal/` contract and scaffold, followed by device registry/heartbeat, Google login, cloud defaults, and remote debug commands.

## 2026-05-16 Planning Rebase

Current product thesis:

- SPA should first become a strong personal fragment compiler before building cloud group collaboration.
- The next validation target is the loop from fragmented capture to weekly/report/action recall, because it proves individual value and creates the data supply for later group merge.
- The group communication direction should be treated as an extension of the local artifact pipeline: personal fragments become reviewed local artifacts, reviewed artifacts become merge candidates, approved merge candidates enter the group portal.
- The next engineering cycle should connect already-built surfaces into this loop rather than start another standalone module.

Recommended next build sequence:

1. Build the unified inbound routing layer.
   - Add first-class `InboundMessage` and connector routing concepts around Telegram, Chrome capture, CLI, MCP, local APIs, and future skill messages.
   - Normalize every external input into one route: inbound message -> Lead, chat turn, command, or future agent action.
   - Keep the UI simple: Inbox Lead provenance should show source, route, capture surface, dedupe state, and resulting object. Integrations should show connector-specific setup and health, not a generic inbound-message list.
   - Organize Settings > Integrations around a connector-level second rail: Telegram, SeaTalk, QQ Bot, Codex, Claude Code, Merge Portal, and Admin Portal.

2. Add assistant persona, rules, and proactive suggestions.
   - Add Agent > Rules for persona, behavior rules, autonomy boundaries, and tool-delegation preferences.
   - Add a reviewable `ProactiveSuggestion` object before any automatic coworker/tool action.
   - Make suggestions source-backed and distinguish local tools from external/cloud actions.

3. Upgrade Project Reports into the proof of value.
   - Make Project Reports include leads, threads, evidence, and unresolved gaps as source material, not only confirmed memory entries.
   - Show "source quality" and "unconfirmed but relevant" warnings so weekly drafts preserve context without pretending everything is verified.
   - Add a short daily or end-of-week review workflow that asks the user which captured fragments matter.
   - Align Project Reports to the user's real weekly-update template and show section readiness for progress, insights, findings/problem-solving, PIC thinking, next-week plans, reusable conclusions, and references.

4. Promote trace/provenance before new collaboration UI.
   - Implement a lightweight `ProvenanceLink` model before cloud group sync.
   - Backfill links from Lead -> Thread, Lead -> Evidence, MemoryEntry -> source Lead when available, and WeeklyReport -> source objects.
   - Use this as the substrate for merge candidates, project export, and future group portal trust.

5. Prototype personal-to-group merge locally first.
   - Add local `MergeProposal` records before building the cloud portal.
   - Generate proposals from weekly reports, ideas, badcases/evidence, and open gaps.
   - Require explicit user approval and preserve source, author, project, confidence, and redaction status.

6. Start cloud group portal V0 preparation, while keeping implementation gated.
   - Define the V0 object model, permission model, sync contract, PIC synthesis workflow, and simulated test data now.
   - Cloud V0 should receive approved merge proposals only when real sync is implemented.
   - PIC workflow should synthesize merged proposals and member reports into action proposals with owner, rationale, evidence, and unresolved questions.
   - Do not build realtime IM replacement features in V0.

## 2026-05-22 Planning Update

Confirmed product thesis:

- SPA's first proof is not a knowledge vault. It is a personal AI compile loop that turns fragmented work input into reviewable Topic knowledge.
- Topic workspace should make day-to-day knowledge browsing valuable on its own. Reports should feel like a natural outcome of accumulated Topic knowledge, not a separate weekly-report chore.
- Merge Portal V0 should prove the smallest collaboration loop: approved SPA signal/report material enters a Topic, a PIC or peer gives feedback or merges it upward, and the original SPA receives that feedback under the source thread.

Updated recommended build sequence:

1. Establish the Thread artifact taxonomy.
   - Define product-facing types: `lead`, `follow_up`, `badcase`, `goodcase`, `idea`, and `verification`.
   - Preserve compatibility with existing Lead/Thread storage where needed, but make the domain adapter treat these as one artifact family.
   - Add schemas and validation for each type, including required Topic on verification.
   - Implement the taxonomy through an artifact module registry so adding a new Lead-derived tab means adding a module contract, not editing shell-level `thread.type` branches.

2. Unify AI Compile execution and routing.
   - Create one service/contract used by lead triage, clipboard judge, idea compile, report draft, feedback compile, UI actions, HTTP endpoints, MCP, CLI, and skills.
   - Record source ids, input snapshot, prompt key/version, provider/model, output JSON, confidence, and human review state.
   - Keep the user-facing language as AI Compile even if the internal persistence uses pipeline/run tables.
   - Add product config `auto_compile_new_leads`, default off.
   - Ensure Lead Compile routing transforms raw source into target schemas, not only labels.

3. Add Lead intake target hints.
   - External APIs, office IM, Codex/Claude agents, browser capture, skill routes, and future listeners create Leads in Inbox.
   - Clipboard confirmation includes an optional target dropdown and stores `requested_target_type` on the Lead.
   - AI Compile receives the requested type as user intent.

4. Spike local SeaTalk Explorer feasibility.
   - Detect SeaTalk app/data paths, version, user-scoped database candidates, search index candidates, IndexedDB/LevelDB stores, and connector health.
   - Verify whether user-authorized read-only access can open SeaTalk's encrypted/non-default sqlite-shaped files without bypassing access controls.
   - If readable, map a redacted schema contract for conversations, messages, mentions, pins, search, unread state, and activity.
   - If not readable, document fallback connector modes: existing `POST /integrations/office-im/messages`, user-approved export/import, or authorized SeaTalk APIs/relays.
   - Prioritize the smaller Later slice first: discover `For Later` refs from SeaTalk IndexedDB, hydrate message details through an authorized read-only helper, and sync new items into Inbox hourly.
   - Add performance guards before dogfood: source mtime/fingerprint gating, child-process timeouts, scan-duration metrics, copied-profile-size metrics, consecutive-failure backoff, stale-sync alerts, and bulk-create warnings.

5. Build shared list/detail/create flows.
   - Inbox, Follow-up, Badcase, Goodcase, Idea, and Verification use list -> detail -> back-to-list.
   - Each type supports direct create from its own tab.
   - Related artifact creation from another detail page can use modal launch, but shares the same form/save logic.
   - Shared flows consume artifact modules through a registry. Module-specific create fields, detail fields, compile sections, validation messages, default actions, and correction targets stay out of the app shell.

6. Finish the idea compile artifact surface.
   - Source material first: raw text for text leads, screenshot/image preview plus image understanding for image leads.
   - Editable title is the page heading; no duplicate title field.
   - Topic dropdown matches existing configured Topics only.
   - Compile output shows source understanding, structured reading, polished wording, Topic relationship, critique, suggestions, affirmations, and recommended next actions.
   - Default next action is human review/refinement; push/report inclusion requires explicit approval.

7. Add badcase, goodcase, follow-up, and verification compile/create.
   - Badcase/goodcase are case-study first-class types for report material and Topic learning.
   - Follow-up replaces generic notes as fallback note/todo/knowledge-point surface with due-date fields reserved.
   - Verification is Topic-required and can be AI-suggested from badcase, goodcase, or idea.
   - Add manual `Convert to...` / `Recompile as...` flow for type correction.

8. Rebuild Topic workspace around knowledge browsing plus readiness.
   - Default Topic page prioritizes follow-ups, badcases, goodcases, ideas, verification tests, decisions, and recent feedback.
   - Add a secondary readiness block for report material, missing evidence, unresolved gaps, and route status.
   - Keep Topic creation/rename/delete human-managed; AI can only match existing Topics.

9. Implement the SPA-to-Portal collaboration contract locally first.
   - Define canonical push payloads for `SignalPush` and `ReportMaterialPush`.
   - Define canonical feedback pull payloads with route identity, target local signal id, author identity, visibility, next step, cursor, and provenance.
   - Attach returned feedback to the source local thread/artifact, with orphan recovery when target resolution fails.

10. Build Merge Portal V0 around the closed loop.
   - Pages/surfaces: Topic scope, Signals, Reports, feedback/comment context, Topic/subtopic management, route-key settings, and login-ready placeholder boundaries.
   - Do not expand V0 into realtime chat, social feed, broad group homepage, or generic knowledge repository.

11. Add report material as a natural output of Topic knowledge.
   - Let users mark compiled ideas, follow-ups, badcases, goodcases, verification tests, and feedback as report material.
   - Generate report drafts from accumulated Topic material and template/cadence.
   - Preserve the 60/40 balance: reports are important, but ordinary Topic learning and browsing remains the daily center.

## Next Development Feature Details

This section is the merged engineering handoff for the next product cycle. It supersedes older build-order notes where they conflict with the current product direction.

### Feature 1: Unified Inbound Message And Routing

Goal:

- Make every external or local capture path enter SPA through one explainable route before it becomes a Lead, chat turn, command, or agent action.

Scope:

- Add `InboundMessage` persistence with source type, source id, sender, received time, body, attachments, route mode, raw payload, dedupe key, status, and resulting object reference.
- Route current Telegram, Chrome capture, CLI/MCP, and local API inputs through this model gradually, without breaking existing endpoints.
- Add route outcomes: `lead_created`, `chat_replied`, `command_handled`, `ignored`, `failed`, and future `agent_action_requested`.
- Show source, route, and routing outcome where they explain a specific Inbox Lead or connector-specific health issue. Do not expose a generic recent inbound-message panel in the normal Integrations settings page.
- Show source/route/provenance on Inbox lead detail when a Lead came from an inbound message.
- Use the Integrations second-level rail as the durable settings entry point for external channels, code-agent capture packages, Merge Portal, and Admin Portal linkage.
- Promote each platform into a provider-specific Connector adapter instead of accumulating bespoke integration routes. The planned connector set includes Telegram, SeaTalk, WeCom, DingTalk, Feishu/Lark, QQ Bot, WeChat Official Account, Obsidian, Merge Portal, Admin Portal, Codex, and Claude Code, with personal-account scraping or private-client hooking out of scope.
- Extend the SeaTalk adapter as a multi-mode connector: `Later` for user-curated local saved messages, `Groups` for explicit conversation subscriptions with capture policy, and `Bots` for authorized SeaTalk bot/relay message subscriptions. Group and bot events should write through the same `InboundMessage -> Lead` route with source `im:seatalk`.
- Implement QQ Bot as the first domestic consumer IM connector through the official QQ Open Platform Bot route. Default to team relay mode: Admin Portal QQ Relay receives official QQ events, binds conversations by route key, queues events per member, and member SPA polls outbound with route key plus pull secret. Keep Developer Bot mode for local credential testing and direct event intake only.
- Merge Portal pairing should start with one route-key field. Fetching previews Portal Topic metadata; Save accepts the pair and creates/reuses the local Topic plus push-route key.
- Support the offline route-key handoff shortcut: if a standalone `merge-t-<domain>-<topic>-<member-id>` key is pasted into the Inbox new-lead box, route the user to Merge Portal integration setup with the key prefilled and previewed, without treating the key as an Inbox Lead.

Acceptance criteria:

- Telegram `/lead`, Chrome page/text/image capture, and MCP/CLI capture can be traced to a normalized inbound source or compatible metadata adapter.
- SeaTalk Integration exposes Later, Groups, and Bots as second-level modes; adding a group or bot subscription creates a persistent subscription and only subscribed events can create `im:seatalk` Leads.
- Duplicate Telegram or connector delivery does not create duplicate Leads.
- The user can tell why a message became a Lead, chat response, command result, or ignored event.

### Feature 2: Agent Rules And Persona MVP

Goal:

- Give SPA a configurable high-knowledge assistant persona and explicit behavior rules before adding stronger autonomy.

Scope:

- Add Agent > Rules as a first-class tab.
- Add `AssistantPersona` fields for role, expertise, tone, judgment style, boundaries, preferred tools, and privacy posture.
- Add `AssistantRule` records with title, scope, priority, enabled state, source, rule text, and optional trigger conditions.
- Support scopes: global, project, connector, report, proactive suggestion, tool delegation, privacy, and group merge.
- Inject active persona and relevant rules into Chat, Lead triage, Project Reports review, and Proactive Advisor prompts.

Acceptance criteria:

- A user can edit the SPA persona and create/disable/reorder rules.
- Chat and suggestions visibly follow configured rules in at least one manual test case.
- Rules are not mixed into Brain prompt-skill editing; Brain remains model/prompt behavior, Rules governs assistant conduct and autonomy.

### Feature 3: Proactive Suggestions MVP

Goal:

- Let SPA initiate useful, reviewable advice without silently acting on the user's behalf.

Scope:

- Add `ProactiveSuggestion` records with kind, title, summary, evidence links, rationale, confidence, recommended action, target tool/channel/person, privacy note, required approval flag, status, and decision history.
- Add a manual "Generate suggestions" action before background automation.
- First suggestion types: ask Codex, ask Gemini or another model, follow up with a coworker/group, review weak report evidence, capture a missed Lead, open/resolve a Gap, and prepare a Merge Proposal.
- Add UI cards under Agent, with accept, dismiss, snooze, and mark-done actions.
- For v1, accepting a suggestion creates a local action artifact or copyable prompt; external send/contact/invoke remains user-approved.

Acceptance criteria:

- Every suggestion shows source evidence, why now, confidence, privacy consideration, and the proposed next action.
- No suggestion claims that SPA contacted someone or invoked a tool unless the action actually happened.
- Suggestions can be dismissed or snoozed without deleting their provenance.

### Feature 4: Project Reports Source Upgrade

Goal:

- Make Project Reports the first visible proof that SPA reduces end-of-week recall burden.

Scope:

- Expand report source candidates beyond confirmed `MemoryEntry` records to include relevant Leads, Evidence, idea/gap Threads, unresolved Gaps, and recent inbound signals.
- Add source-quality labels: confirmed, unconfirmed, unresolved, weak evidence, stale, or needs user review.
- Add a source review step before generation so the user can include/exclude candidates.
- Persist selected source references through metadata or `ProvenanceLink`.
- Keep Project Reports inside a concrete Project; week/date controls remain local controls.

Acceptance criteria:

- A generated Project Report can cite confirmed knowledge and relevant unconfirmed fragments without presenting unconfirmed items as completed work.
- The report editor shows source quality warnings before a report is marked `ready`.
- Exported report bundles preserve enough source ids for later review and group merge.

### Feature 5: ProvenanceLink And Trace Consistency

Goal:

- Create a generic relationship substrate for reports, suggestions, merge proposals, export, and later group portal trust.

Scope:

- Add a lightweight `ProvenanceLink` table with source kind/id, target kind/id, relationship type, created time, and metadata.
- Backfill initial links: Lead -> Thread, Lead -> Evidence, MemoryEntry -> source Lead when known, WeeklyReport -> selected source objects, ProactiveSuggestion -> source objects.
- Add a reusable Trace panel adapter for Lead, Thread, Evidence, Report, Suggestion, and future MergeProposal.

Acceptance criteria:

- Opening a report, suggestion, thread, or evidence item shows where it came from.
- Provenance can be queried through API for future MCP/Agent tools.
- Missing provenance is displayed as missing, not hidden.

### Feature 6: Local MergeProposal MVP

Goal:

- Prepare the personal-to-group bridge locally before building cloud collaboration.

Scope:

- Add local `MergeProposal` records generated from Project Reports, strong ideas, badcases/evidence, gaps, and proactive suggestions.
- Add Project/Topic key configuration as the recognition layer before merge proposal generation. Each key includes key text, label, kind, match mode, enabled state, merge-trigger flag, and optional merge-up target key.
- Use key matches to add local classification/topic hints and store matched-key metadata on Leads or artifacts, so later merge proposal generation can explain why the item belongs to a project/topic.
- Include source objects, proposed group, project, summary, recommended audience, redaction notes, confidence, and approval status.
- Add a Project-level review surface for merge candidates.
- User approval is required before anything leaves the local app.

Acceptance criteria:

- SPA can produce a local merge candidate from a Project Report or selected artifacts.
- A Lead matching a merge-trigger Project/Topic key is marked as a local candidate seed without uploading to the cloud.
- The user can approve, reject, edit, or redact a merge proposal.
- Cloud portal work can consume approved local merge proposals later without redesigning the source model.

### Feature 7: Cloud Group Portal V0 Preparation

Goal:

- Define the smallest future group surface now, while keeping production cloud implementation gated until the local merge flow is proven.

Scope:

- Prepare the V0 product and architecture contract in parallel with Features 1-6.
- Defer production cloud implementation, sync, and upload until Features 1-6 are usable.
- Define the V0 objects: `Group`, `TopicGroup`, `GroupMember`, `MemberReportPush`, `TopicGroupWeeklySynthesis`, `GroupArtifact`, `MergeProposal`, `MergeFeedback`, `GroupContract`, and `ActionProposal`.
- Treat V0 as PIC-first: optimize the first implementation around the PIC's weekly synthesis ritual, merge decisions, structured feedback, and conversion into action or contract.
- Preserve weekly reporting as the primary PIC adoption wedge. The product should keep a weekly system, but make it evidence-backed and low-effort by using SPA-prepared daily fragments rather than a standalone manual report editor.
- Make `Weekly Synthesis Cockpit` and `Member Push Readiness` the first two P0 delivery tracks. The cockpit proves PIC value; push readiness proves the member-side data supply and reduces end-of-week recall burden.
- `Member Push Readiness` implementation should add `push_route_key` to Project/Topic keys, validate it through the Merge Portal pair API, and show material/report/route readiness inside Project Reports before any actual cloud push is implemented.
- Use `Merge Workbench` as the first prototype surface: a single PIC review workspace with weekly report push lane, default-shared badcase/idea lane, proposal detail, provenance/redaction preview, decision chips, and embedded feedback composer.
- Add a lightweight Topic Group surface before or beside the Workbench: left L1/L2/L3 tree navigation, right selected-group settings, add L1, insert child under L1/L2, save settings, delete leaf groups, duplicate-key validation, L3 child prevention, PIC owner, push status, and merge-up target. Defer bulk member assignment and permission management to later Admin/Settings work.
- Restrict Topic Group hierarchy to maximum depth L3 in V0. Accepted L3 material can merge to L2, and L2 synthesis can merge to L1.
- Track weekly report push status by member/week/project so the PIC can see who pushed, who did not, who is late, and which reports need feedback or acceptance.
- Make weekly merge template-aware: progress/metrics, this-week sub-topic progress, next-week plan/target, reusable conclusions, key insights/thinking, findings/problem-solving, PIC thinking, and references should be visible as merge sections with ready/weak/missing/conflict states.
- Design section-specific feedback so the PIC can ask for a missing metric, next-week target, analysis, solution, reference, or thinking update without writing a generic message.
- 2026-05-17 accepted development direction: feedback is signal-native. The first prototype should keep `Feedback` as a tracking lens only; signal/report-section detail and the right context rail are where comments/feedback are created.
- Add fixture-level push/pull collaboration behavior: SPA pushes ideas, badcases, and weekly reports through a merge request contract; Merge Portal comments produce feedback events; SPA pulls feedback with route/cursor, attaches it to the target local signal id, and then compiles or archives locally.
- Add the push-route collaboration contract: Merge Portal computes `merge-t-<domain>-<topic>-<member-id>` routes in Topic Group Admin/Settings, admins/PICs hand those routes to members offline or through existing IM, and each member saves the route in their local SPA Project/Topic configuration before push is enabled.
- Local SPA should store `push_route_key`, show Portal-validated route readiness on Project/Topic settings and Project Reports, and attach the route to weekly report pushes, badcases, ideas, and approved merge proposals.
- Portal ingestion should resolve `push_route_key` into Topic Group and contributor, then reject unresolved routes with actionable states such as unknown topic, unknown member, disabled member, or revoked route.
- Define role/permission behavior for member, group PIC, and admin-level setup.
- Define the cloud sync/input contract for approved local `MergeProposal` records, member report summaries, and group contracts.
- Define a mock-data or fixture path so the PIC workflow can be evaluated before real cloud sync exists.
- Cloud V0 accepts approved merge proposals, member report summaries, and group contracts.
- PIC view synthesizes merge decisions, feedback, action proposals, and contracts with owner, rationale, source evidence, and unresolved questions.

Acceptance criteria:

- A short V0 spec exists with object definitions, required fields, lifecycle states, permissions, and privacy boundaries.
- The spec defines Topic Group keys, L1/L2/L3 depth rules, parent/merge-up targets, and how pushed reports/signals route by key.
- The spec defines weekly template sections, section states, section-level provenance, and `TopicGroupWeeklySynthesis` roll-up behavior.
- The prototype shows that feedback creation happens on a selected signal/report section, while the Feedback surface tracks pull status and opens the source signal.
- A simulated group dataset can exercise the PIC synthesis workflow without uploading private local SPA data.
- The first V0 slice lets the PIC review simulated approved merge proposals, send structured feedback, accept selected proposals into artifacts, and create an action proposal or contract from the accepted material.
- No realtime group chat replacement is built in V0.
- No personal artifact is uploaded without explicit approval or a configured rule that the user can inspect.

## Earlier Milestone Reference

The milestone notes below remain useful as capability references, but the current execution priority is the merged feature sequence above. Items already implemented in the current code baseline should not be treated as new product scope.

## Milestone 0: Stabilize Product Spine And IA

Goal:

- Make the app's navigation and core concepts match the product redesign before expanding features.

Scope:

- Confirm top-level navigation target: `Inbox`, `Artifacts`, `Whiteboard`, `Projects`, `Agent`, `Archive`.
- Implement Project Workspace shell with tabs:
  - `Overview`
  - `Leads`
  - `Knowledge`
  - `Reports`
  - `Access`
- Keep existing Project create/edit/delete available inside Project `Overview` or settings area.
- Move Project access token management into Project `Access`.
- Move project-scoped weekly reports into Project `Reports` view.

Data/API impact:

- Minimal schema changes preferred.
- Existing Project, Lead, Thread, MemoryEntry, WeeklyReport, WeeklyTemplate, and ProjectAccessToken APIs should be reused.
- Add project-scoped query helpers only if current filters are insufficient.

Acceptance criteria:

- A user can open a Project and see project-scoped leads, knowledge, threads, reports, and access without jumping across global pages.
- Project is no longer presented mainly as a settings form.
- Weekly report management is visible inside Project context.
- No Inbox-as-project concept appears in navigation, data, or project stats.

Engineering notes:

- Use in-page tabs first rather than nested routing if that reduces migration risk.
- Keep tab content compact and operational; avoid decorative cards.
- Do not implement graph views in this milestone.

## Milestone 1: Pipeline Result Visibility

Goal:

- Make lead processing explainable and useful.

Scope:

- Add a visible Pipeline Result area to lead detail.
- Show what processing inferred:
  - suggested project
  - lead type
  - extracted tags
  - proposed thread or knowledge artifact
  - confidence or reason if no artifact was produced
- If a lead becomes `triaged`, display the actual triage output.
- If a lead becomes `threaded`, link to the generated thread.
- Add "Run Pipeline" and "Review Proposal" affordances where appropriate.

Data/API impact:

- Short-term: use Lead metadata and existing Thread links where possible.
- Medium-term: introduce first-class `PipelineRun` and `AgentStep` tables if metadata becomes too opaque.

Acceptance criteria:

- `triaged` is never just a badge. The user can see the classification or reason.
- Thread proposals from a lead are visible and clickable.
- Running the pipeline twice does not duplicate existing active proposal threads.
- The UI distinguishes raw lead, proposal, confirmed knowledge, and archived/dismissed lead.

Engineering notes:

- Do not require full multi-agent infrastructure before improving visibility.
- Start with a "latest processing result" panel if full run history is not ready.

## Milestone 2: Provenance And Trace Panel

Goal:

- Make every durable artifact accountable to its source material.

Scope:

- Add a reusable Trace panel component.
- Show source chain for:
  - Thread -> source Lead
  - WeeklyReport -> source MemoryEntry / Lead references where available
  - MemoryEntry -> source Lead or manual creation context
  - PRD update -> source chat/user requirement where tracked
- Add provenance fields or relationship records where needed.
- Surface missing provenance clearly rather than hiding it.

Data/API impact:

- Define a lightweight `ProvenanceLink` model or equivalent relationship table:
  - source object kind/id
  - target object kind/id
  - relationship type
  - created_at
  - metadata
- Backfill links from existing lead/thread/report relationships where possible.

Acceptance criteria:

- Opening a thread shows the lead that created it.
- Opening a weekly report shows which project, week, template, and source knowledge contributed.
- Opening confirmed knowledge shows raw source or "manual creation" provenance.
- Trace display is consistent across artifact types.

Engineering notes:

- A structured list is enough for v1. Do not build a force-directed graph yet.
- Provenance should be queryable through API so future MCP/Agent tools can use it.

## Milestone 3: Project Reports

Goal:

- Make reporting project-native and useful as the first proof of SPA's fragment-compilation value.

Scope:

- In Project `Reports`, show:
  - selected week
  - project template
  - source knowledge window
  - report list
  - report editor/review/export
- Project templates should support default selection per Project.
- Report generation should include confirmed knowledge plus relevant leads, threads, evidence, and unresolved gaps as source candidates.
- Unconfirmed leads/gaps should be visible as source-quality warnings, not written as completed progress.

Data/API impact:

- Persist project-template preference if not already reliable.
- Ensure WeeklyReport `project_names` snapshot remains stable.
- Add source knowledge ids to report metadata or provenance links.

Acceptance criteria:

- A Project report can be generated, edited, reviewed, exported, imported, and marked `draft` or `ready` from inside Project context.
- The report Trace panel shows source knowledge and unresolved gaps.

Engineering notes:

- Do not overbuild template management before the basic Project Reports workflow feels good.
- Avoid wide side-by-side forms that flatten Project, scope, and report into unrelated panels.

## Milestone 4: Agent Workspace And Integrations

Goal:

- Separate agent configuration, channels, APIs, and run observability into a coherent Agent workspace.

Scope:

- Add top-level `Agent` navigation or grouped workspace.
- Move or nest:
  - `Chat`
  - `Brain`
  - `Integrations`
  - `Agent API`
  - `Runs`
- Move Telegram configuration from Brain into Agent `Integrations`.
- Define connector routing modes:
  - `chat`
  - `capture`
  - `command_only`
  - future `agent_action`
- Add initial Runs page or run history placeholder that can later display PipelineRun/AgentStep data.

Data/API impact:

- Normalize connector configuration around IntegrationConnector concepts.
- Build `ConnectorRegistry` as the durable expansion point before adding the next major IM/collaboration platform. New integrations should register config schema, status, health, actions, task definitions, capture normalization, and optional push/pull contracts through the connector interface.
- Keep existing Telegram config migration-compatible.
- Do not expose secret tokens in renderer responses.

Acceptance criteria:

- Brain focuses on model/provider and prompts.
- Integrations owns Telegram credentials, pairing, health, routing defaults, and connector-specific logs.
- Integrations presents Telegram, SeaTalk, QQ Bot, Codex, Claude Code, Merge Portal, and Admin Portal as peer connector entries.
- Merge Portal owns route-key pairing in Integrations: route preview is non-mutating, Save is the explicit acceptance step that writes the local Topic/route configuration.
- The user can understand whether Telegram messages create chat responses, leads, or both.
- Agent Runs has a clear path to show pipeline history.

Engineering notes:

- This milestone can start as IA and UI migration before deep connector refactor.
- Avoid breaking existing Telegram setup while moving the UI.

## Milestone 5: Durable File Export And Obsidian Bridge

Goal:

- Strengthen user trust and interoperability.

Scope:

- Define Project export folder schema.
- Export Project knowledge, threads, and reports as Markdown.
- Include frontmatter for project, status, source ids, created/updated dates, and tags.
- Include links/backlinks between exported Markdown files where useful.
- Support optional target folder selection for export.
- Later: optional one-way Markdown mirror into an Obsidian vault.

Data/API impact:

- Add export services for project-level artifact bundles.
- Keep export one-way first.
- Two-way sync is explicitly out of scope until provenance and conflict handling are reliable.

Acceptance criteria:

- The user can export a Project folder and read key artifacts without SPA running.
- Exported weekly reports retain project/week/status/source metadata.
- Obsidian can browse exported folders as a companion reading environment.

Engineering notes:

- Start with manual export; do not implement live sync first.
- Keep generated filenames stable and human-readable.

## Milestone 6: Relationship Map

Goal:

- Add visual connection views only after provenance is reliable.

Scope:

- Project relationship map.
- Artifact dependency map.
- Open gap map.
- Weekly report coverage map.

Acceptance criteria:

- Graph views answer work questions:
  - What evidence supports this report?
  - Which leads created unresolved gaps?
  - Which artifacts came from this pipeline run?
  - Which Projects share related signals?

Engineering notes:

- Build from ProvenanceLink data.
- Avoid graph as decoration. Every graph must support filtering and navigation.

## Recommended Build Order

1. Thread-derived artifact taxonomy and schemas: lead, follow-up, badcase, goodcase, idea, verification.
2. Unified `AI Compile` service/contract across UI, HTTP, MCP, CLI, and skill paths, with Lead Distribution Compile as the routing entry point.
3. Lead intake updates: external APIs/IM/agents/listeners land in Inbox, auto-compile toggle defaults off, clipboard target hint stores requested target type.
4. Shared list/detail/create framework for Inbox, Follow-up, Badcase, Goodcase, Idea, and Verification.
5. Target-specific compile and manual correction: badcase/goodcase/follow-up/idea/verification prompts plus `Convert to...` / `Recompile as...`.
6. Topic workspace 60/40 layout showing follow-ups, badcases, goodcases, ideas, verification tests, and report readiness.
7. Generic provenance/compile-run tracking so every compiled artifact can explain source, prompt, model, and human review state.
8. Local push readiness and approved push payloads for signals and report material.
9. Merge Portal V0 closed loop: Topic/subtopic management, route keys, report/signal lanes, comment/feedback, feedback pullback.
10. Report material, cadence-flexible report drafting, export, and broader group features after the closed loop is proven.

## Testing Strategy

For each milestone:

- Typecheck and production build must pass before commit.
- Add targeted unit tests around new data/query behavior when schema or API changes.
- Use manual UI checks for:
  - empty Project
  - Project with one lead
  - Project with processed idea/gap thread
  - Project with generated weekly report
  - no Brain provider configured
  - Telegram disabled / partially configured
- Preserve dirty user changes by staging only files relevant to the milestone.

Regression scenarios:

- Existing leads remain visible in Inbox.
- Existing Projects load after Project Workspace migration.
- Existing weekly reports are still editable/exportable.
- Existing Brain provider config remains intact.
- Existing Telegram config is not exposed or deleted during UI migration.

## Release Strategy

Recommended release slices:

### Slice A: Thread Artifact Foundation

- Product-facing artifact types: follow-up, badcase, goodcase, idea, verification.
- Shared schema definitions, status model, and compatibility adapter over existing Lead/Thread storage.
- Verification requires Topic.
- Follow-up reserves due-date/reminder fields without full reminder scheduling.

### Slice B: Lead Distribution Compile

- Shared AI Compile routing service.
- Lead Distribution Compile prompt and JSON output.
- Auto-compile-new-leads setting, default off.
- Clipboard target dropdown stored as Lead requested target type.
- UI/API/MCP/CLI paths use the same compile behavior for supported targets.

### Slice C: List / Detail / Create Surfaces

- Inbox, Follow-up, Badcase, Goodcase, Idea, and Verification tabs.
- Newest-first lists.
- Dedicated detail pages with back-to-list.
- Full-page create from own tab.
- Modal create from related artifact detail using same form logic.

### Slice D: Target Compile And Correction

- Badcase, goodcase, follow-up, idea, and verification compile prompts.
- Detail-page `Convert to...` / `Recompile as...` flow.
- Conversion prompts use raw Lead, current artifact, user instruction, target schema, and configured Topics.
- Original artifact is not silently overwritten.

### Slice E: Topic Knowledge Workspace

- Topic pages show follow-ups, badcases, goodcases, ideas, and verification tests.
- Knowledge browsing/refinement first, report readiness second.
- Report material selection from all supported artifact types.
- No metric strips or decorative counts.

### Slice F: Provenance, Push Readiness, And Portal Loop

- Compile/provenance trace consistency across all supported artifacts.
- Route-key parsing and readiness for configured Topics.
- Local signal/report-material push payload preview with redaction and approval.
- Portal report/signal lanes, comment/feedback, feedback pullback.

### Slice G: Report Material And Export

- Mark compiled Topic knowledge as report material.
- Generate cadence-flexible report drafts from Topic material.
- Export provenance-backed report and Topic bundles.
- Broader group portal pages, login implementation, contracts, and actions after the loop is stable.

## Open Engineering Decisions

- Wails migration loop status, 2026-05-23:
  - Loop 1 goal: add a formal Wails shell on `main` without changing product behavior or UI structure.
  - Loop 1 completion assessment: complete for shell parity. Wails packages the same `dist/renderer` React UI, exposes a `window.poa`-compatible bridge, starts or reuses the existing TypeScript local core, and cleans up its spawned core process group on quit.
  - 2026-05-23 direction update: Wails + Go is the active shell architecture for future iterations. Electron is legacy/frozen compatibility code and should not receive parallel feature work unless the user explicitly asks for an Electron hotfix, rollback, or removal.
  - Loop 2/3 hardening status: `npm run wails:verify` is now the single local gate for Wails shell refactor changes, covering shell boundary guard, TypeScript typecheck, unit tests, Go tests, Go race tests, packaged Wails smoke, and patch whitespace checks.
  - Packaging loop status, 2026-05-24: macOS release packaging should produce a repeatable Wails `.app` plus compressed `.dmg` artifact through npm scripts. Local DMG output is acceptable for internal testing before Apple Developer ID signing and notarization are added.
  - Validation gates to close in Wails: first-screen API load, window hide/open/quit, menu quick capture, explicit clipboard text/link/document capture, image/screenshot clipboard parity, tray/menu-bar parity, global shortcut parity, and visual checks across Inbox, artifact list/detail/create pages, Topics, Whiteboard, and Agent surfaces.
  - Next loop candidate: replace the TypeScript core process spawn with a narrow Go-owned service adapter only after the renderer depends exclusively on stable JSON-compatible API contracts.
- Should `InboundMessage` become the required write path immediately, or should current capture endpoints write compatibility metadata first and migrate gradually?
- Should `ProvenanceLink` be introduced before Project Reports source review, or should source review first write metadata and backfill links in Slice E?
- Should Proactive Suggestions run only on manual request in v1, or should there be a local scheduled scan with conservative notification rules?
- Should accepted tool recommendations only create copyable prompts at first, or can approved local CLI/MCP invocations be triggered from SPA?
- Which artifact should be the first Markdown mirror target after Project Reports: approved merge proposals, confirmed knowledge, or evidence?
- Should AI Compile run records become a new `AICompileRun` table, or should they be implemented as a user-facing layer over existing `PipelineRun`/`AgentStep` records?
- What is the smallest feedback-pull implementation that can prove the SPA -> Portal -> SPA loop before login and production cloud sync are fully implemented?
- Should Lead become a true Thread subtype in storage now, or remain separate behind a unified domain adapter for the next slice?
- Should Lead Distribution Compile create one primary artifact only, or support multiple artifact drafts from one source Lead?
- Which status values should be shared across follow-up, badcase, goodcase, idea, and verification?

## Obsidian Integration V0 Loop

2026-05-23 decision:

- Build Obsidian as a local read-only integration first, not as a full plugin ecosystem.
- Place setup in Agent > Integrations > Obsidian beside Telegram and SeaTalk.
- V0 success means: configure Vault path, seed safely without importing old notes by default, optionally backfill existing markdown files, import changed markdown notes as Inbox Leads, and preserve source refs for future open/writeback work.
- Do not write to Obsidian, run Obsidian plugins, or map Obsidian folders/tags into SPA Topics automatically in this loop.
