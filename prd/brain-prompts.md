# SPA Brain Prompt Requirements

Last updated: 2026-05-26

## Purpose

SPA Brain converts raw work memory into useful structure. Its prompts define product behavior and should be treated as requirements, not incidental implementation text.

## Global Prompt Principles

- Preserve source truth; do not invent facts absent from input.
- Keep output concise and traceable.
- Prefer actionable structure over generic summaries.
- Represent uncertainty as gaps, questions, or human follow-up.
- Keep work language practical and suitable for topic memory, report drafting, and merge feedback contexts.
- Treat `AI Compile` as the shared product behavior behind lead triage, clipboard judgment, idea compile, report draft, feedback compile, and future merge preparation. Entry points may differ, but prompt outputs should stay compatible with the same traceable compile/review loop.
- Follow the configured SPA persona and rules before task-specific prompt preferences.
- When making proactive suggestions, separate source evidence, inference, confidence, and recommended action.
- Do not imply that SPA has contacted people, invoked tools, or read cloud collaboration sources unless that actually happened through an authorized connector or local tool.

## Provider Requirements

SPA must support OpenAI-compatible chat completion providers. As of 2026-05-25, these provider settings become one runtime source inside the broader Brain Runtime Registry rather than the whole Brain configuration model.

- OpenAI
- DeepSeek
- GLM
- Custom endpoint

Provider config requirements:

- `base_url`
- `api_key`
- `model`
- `temperature`
- `max_tokens`
- `enabled`

The UI and API must allow editing and testing provider settings. API keys must be masked in public responses.

2026-05-13 save behavior:

- Saving an enabled provider in the Brain UI activates that provider for subsequent Brain usage.
- Blank API key input preserves the existing key.
- Masked API key values returned by public config must not be persisted as replacement secrets.
- Provider configuration is exposed as one active Brain configuration, not multiple slots.
- Choosing a provider and saving activates it; there is no separate user-facing enabled toggle.
- The Brain page defaults to the saved active provider on reload, with a fallback to any configured legacy provider.
- A configured API key is displayed as a masked field value, not as placeholder text.

2026-05-25 runtime registry update:

- Brain provider configuration should be represented as a runtime with model options, capability metadata, health/test state, and auth state.
- Brain provider configuration should be represented as a model API provider/fallback runtime with model options, capability metadata, health/test state, and auth state.
- User-facing default Brain runtime language should prioritize local agent runtimes such as Codex CLI and Claude Code CLI when available. Internal SPA orchestration and local DB ownership are not prompt/runtime product concepts and should stay in diagnostics or implementation docs.
- Brain V0 default runtime order is `Codex CLI -> Claude Code CLI -> Model API Provider`; Prompt Compiler and Agent Profile copy should reflect this hierarchy instead of implying the model provider is the default Brain identity.
- Runtime selection should happen at agent configuration time, not as one hidden global choice that silently controls every Brain behavior.
- Existing single active provider behavior may remain as a compatibility fallback until Agent Builder V0 is complete.

2026-05-26 Vision Provider update:

- SPA must distinguish the main text/reasoning `Model API Provider` from an independent `Vision API Provider`.
- The launch Vision Provider should default to SiliconFlow at `https://api.siliconflow.cn/v1`, using OpenAI-compatible `/chat/completions`.
- Default vision model should be `Qwen/Qwen3.6-35B-A3B`; optional candidates are `Qwen/Qwen3-VL-8B-Instruct` and `Qwen/Qwen3-VL-32B-Instruct`.
- Vision calls should use image-capable request content with `image_url`, JSON-only output, low temperature, and thinking disabled when the provider supports `enable_thinking: false`.
- Text-only providers such as DeepSeek may remain active for downstream reasoning and compile after the vision packet exists, but must not be presented as direct image-understanding providers.

2026-05-13 layout behavior:

- Model/provider configuration is a standalone section, not mixed with prompt editing.
- Prompt functions are presented as skill-like rows.
- Each prompt skill row shows the function summary on the left and the editable prompt on the right.

## Agent Assembly Prompt Requirements

2026-05-25 Brain AI update:

- Brain prompts should be assembled from visible parts: product guardrails, Agent Soul, user instruction, selected skill instructions, runtime capability constraints, current task/source context, and output contract.
- The Prompt Compiler must preserve source truth and provenance across all layers. A Soul or Skill may influence working style and output shape, but it must not authorize fabrication or unsupported claims.
- The assembled prompt should be previewable in a readable form for advanced users and stored with a fingerprint/version bundle for agent-run auditability.
- Runtime constraints must be explicit in the prompt plan. If the selected runtime lacks vision, browser, filesystem, code execution, MCP, structured output, or long-context capability, incompatible skill instructions must be disabled or clearly warned rather than silently included.
- Soul prompts define durable agent identity: mission, working style, boundaries, decision principles, privacy posture, and tone. They must not contain provider secrets, local personal content, or one-off task data.
- Skill prompts define capability-specific behavior: what the skill does, what inputs it expects, what tools/connectors it may use, required approvals, output schema, failure behavior, and examples.
- Skills must separate evidence, inference, confidence, and recommended action when they make judgments. This applies especially to AI Compile, capture, Topic preparation, Metrics, and report drafting skills.
- SPA's built-in agent should have a default Soul that says it is a local-first personal work-intelligence assistant grounded in user-owned knowledge and configured connectors.
- Capture-style agents or capture-triggered skills must preserve raw input and provenance before transformation. They should not collapse source evidence into a polished summary without retaining source refs.
- Prompt pack pulls from Admin defaults may update factory Soul/Skill templates only through explicit user action and must preserve local custom overrides unless the user chooses to reset them.
- 2026-05-25 implementation update: Prompt Compile Plan V0 now stores ordered prompt layers, compatibility warnings, runtime/model selection, and a `sha256:` fingerprint so agent runs can be audited against the exact assembled Soul, instructions, skills, runtime constraints, and output contract.

2026-05-26 dual flagship agent update:

- The first Brain Agent Assembly design must serve both `Inbox Compile Agent` and `Topic Report Editor Agent`. These are peer flagship scenarios, not alternatives.
- The two agents should reuse the same Prompt Compiler contract: product guardrails, Soul, task instruction, selected source/modality/target/report skills, runtime capability constraints, source context packet, output contract, and trace metadata.
- Skill is the long-term managed optimization unit. Prompt Compiler should assemble versioned Skill contracts rather than treating each Agent as one large editable prompt.
- Prompt text remains editable for advanced users, but improvements should be tracked at the Skill level: prompt fragment, input/output contract, examples, capability requirements, failure behavior, test cases, correction feedback, and release version.
- Agent-level tuning should normally mean changing the selected Skill Set, Soul, runtime/model, approvals, or context scope. It should not fork hidden prompts for each product scenario unless the fork becomes an explicit Skill version.
- Agent Profile UX should stay lightweight by default. Compiled prompt previews, skill prompt fragments, schema details, and local Skill file editing are advanced entry points; they should not dominate the default Agent Profile surface.
- Advanced prompt/Skill editing should use local-file actions such as `Open with...` and `Reveal in Finder`, with SPA providing validation and local override detection rather than a heavy built-in prompt editor.
- Brain V0 should give Skills their own management surface beside Agents and Runs. Prompt-quality work should happen from the Skill surface and be informed by Runs/corrections, rather than requiring users to open each Agent profile to tune hidden prompt fragments.
- Skill management UX should follow two default panes plus local-file editing actions: `Skills Library` for discovery/status/actions, `Skill Detail` for readable capability explanation and quality/failure context, and `Open with...` / `Reveal in Finder` only when the user explicitly wants to edit Skill content. Do not make V0 a heavy prompt-platform workbench, built-in prompt editor, or persistent three-rail layout.
- Skill prompts should support both default users and developer users. Default users should inherit cloud/factory skill packs without reading prompt internals. Developer users should be able to inspect Skill content, open the local Skill file/folder in their chosen editor, view examples/tests/failures/correction feedback when useful, and see a lightweight handoff tip that explains what context to mention or copy when asking Codex/Claude/other agents to debug or improve the Skill.
- Handoff is only a side tip in V0, not a separate agent workflow. The prompt requirements should not assume SPA creates external debug sessions or pushes Skill data to another agent automatically.
- Cloud/factory Skill updates must not silently overwrite local overrides. Prompt Compiler should record whether a Skill came from factory defaults, cloud-provided pack, local override, or developer fork.
- Skill prompt files should use folder-based storage: `manifest.json` for stable metadata/contracts and `SKILL.md` for human-readable instructions. Optional `examples/` and `tests/` provide prompt-quality samples without overloading the main Markdown file.
- Prompt Compiler must use the resolved Skill source when assembling a run: factory/cloud version, local override, or fork. The assembled run trace must record `skill_id`, version, source, and prompt fingerprint so cloud updates and local edits remain debuggable.
- Prompt Compiler owns the Skill-to-runtime boundary. It sends the runtime a compiled packet for the current run, while SPA remains the source of truth for Skill content, versions, examples, tests, and correction feedback.
- When the runtime is a local CLI, prompt/run metadata should be captured by SPA's wrapper rather than depending on runtime-owned Skill persistence. Run traces should record runtime id/kind, selected Skill ids/versions/sources, prompt fingerprint, output contract validation, warnings, and failure diagnostics.
- User-triggered AI actions must be wrapped in a unified ActionRun lifecycle before prompt execution. Prompt/run traces should be linkable to `action_key`, `target_ref`, execution mode, optional TaskManager job, status, result reference, and error so UI buttons and diagnostics use one consistent state model.
- Brain Runs V0 should present AI action history and failure recovery, not all connector/task operations. Prompt/run traces shown to users should stay compact and recovery-oriented by default, while prompt fingerprints, skill versions, stage JSON, stderr, task ids, and raw validation errors remain advanced diagnostics.
- `Inbox Compile Agent` should prioritize source truth, modality understanding, target artifact transformation, and direct materialization with recoverable failure diagnostics.
- `Topic Report Editor Agent` should prioritize selected-signal grounding, user report focus notes, template following, concise draft generation, AI rewrite assistance, and explicit human approval before push.
- Agents V0 should remain built-in and inspectable rather than user-created. Prompt Compiler should support `SPA Default Agent`, `Inbox Compile Agent`, and `Topic Report Editor Agent` profiles first; custom Agent creation and free-form orchestration should wait until Skill contracts and Runs are stable.
- Corrections from both agents should feed the same local prompt-quality memory. Inbox corrections teach routing/schema transformation; Topic Report corrections teach source selection, report framing, template adherence, and writing style.

2026-05-25 compile workflow accuracy update:

- AI Compile should be implemented as an inspectable workflow, not one opaque classification prompt. Each run should assemble the appropriate Agent Soul, source-specific normalization skill, modality-specific understanding skill, target-schema routing skill, and output contract.
- The workflow should record stage outputs and prompt versions so classification mistakes can be traced to source normalization, image understanding, topic matching, target-schema transformation, or final materialization.
- Different capture channels may provide different source shapes. The prompt compiler must normalize channel semantics before routing: Agent/Codex captures preserve selected conversation intent, SeaTalk Later preserves user-curated office-message context, SeaTalk group tracking preserves digest/window context, Telegram preserves mobile/dropbox metadata and attachments, Clipboard preserves user-confirmed target hints, and Merge Portal preserves attach-back feedback context.
- Modality steps must precede routing. Text can route directly after source normalization; image/screenshot leads need vision/OCR-style understanding first when the runtime supports vision; mixed media should combine caption/text, visual description, source metadata, and user target hints.
- The configured SPA Soul should improve judgment style, escalation posture, and conservative handling of uncertainty, but it must not override source truth, target schemas, configured Topics, or privacy boundaries.
- Skills should be individually versioned and testable with golden examples per source/channel and artifact target. User corrections such as `Convert to...`, `Recompile as...`, edited artifact fields, and dismissed warnings should become evaluation signals for future prompt tuning.
- Compile runs should expose a compact trace: source normalization, modality understanding, target decision, schema transform, warnings/questions, materialization decision, and created artifact id.
- V0 should implement the workflow as four observable stages: `Normalize`, `Understand`, `Route+Transform`, and `Materialize`. Later iterations may split routing and target-schema transformation into separate skill stages once there is enough correction/evaluation data.
- Compile Trace should be progressively disclosed: default UI copy should summarize source, understanding, target decision, and created object in human language; expanded diagnostics should include stage JSON, prompt or skill versions, warnings, missing capabilities, and materialization ids.
- Correction events should be first-class prompt-quality records. `Convert to...`, `Recompile as...`, direct field edits, `Mark wrong`, warning dismissals, and user notes should create local `CompileFeedbackEvent` records linked to lead id, artifact id, compile run id, stage, prompt/skill version, from/to target type, changed fields, reason, and optional user instruction.
- Correction entry points should be placed where the user notices the issue: `Convert to...` and `Recompile as...` on artifact detail, `Mark wrong` inside expanded Compile Trace, and implicit `Edit fields` events when the user changes generated artifact fields.
- Compile feedback can later feed the Admin Prompt/Skill operations module as sanitized evaluation samples for default prompt packs, skill capability tuning, regression tests, and experience-quality analysis. Raw personal content, screenshots, IM bodies, and private source text must not be uploaded by default; sharing with Admin requires explicit opt-in, redaction, and source-boundary metadata.

## Skill Manifest Requirements

Each Brain Skill should expose enough metadata for Agent Builder and Runtime Registry to validate compatibility:

- `id`, `name`, `description`, `version`, `owner`, and built-in/custom/workspace source.
- Required runtime capabilities such as chat, vision, tool calling, MCP, filesystem, browser, coding, structured output, streaming, long-context, or local-only operation.
- Prompt fragments and output contract.
- Tool, connector, metric, topic, or file permissions requested by the skill.
- Input schema, output schema, examples, and failure modes.
- Approval requirements and privacy notes.
- Compatible trigger types such as manual, capture event, schedule, connector event, API/MCP call, or chat command.

## Cloud Default Prompt Requirements

2026-05-23 Admin Portal update:

- Admin Portal becomes the source of versioned factory-default prompt packs for SPA.
- Local SPA remains the source of user-customized prompt overrides.
- Pulling Admin defaults must be explicit. It should support "restore factory defaults" or "pull latest defaults" without silently deleting local edits.
- Every default prompt pack should have `id`, `version`, `status`, `channel`, timestamps, and prompt keys.
- Prompt packs should be targetable by software id, build channel, app version, and optionally device ids for controlled rollout.
- SPA should record which default prompt pack version was last pulled/applied so AI Compile behavior is debuggable.
- Admin prompt storage must not include API keys, provider secrets, user content, or local personal knowledge.
- Admin Prompt/Skill operations should accept sanitized compile feedback packages when the user/admin explicitly opts in. These packages may include source category, modality, prompt/skill ids, prompt version, expected vs actual target type, schema field deltas, warning category, correction reason, and redacted snippets or synthetic examples. They should be used to improve factory defaults and regression suites, not to create a cloud mirror of personal Leads.

## Prompt Functions

### Chat Assistant

Goal:

- Let the user talk with SPA as a personal assistant backed by local knowledge and the configured Brain model.

Behavior requirements:

- Use the most recent 30 days of local leads, threads, confirmed memory, and reports as primary context.
- Support knowledge search, knowledge summary, knowledge prompting, knowledge discovery, and follow-up thinking.
- Prioritize local evidence over generic model knowledge.
- When evidence is missing, say what is missing and suggest what knowledge should be captured or clarified.
- When discovering connections, separate known facts, reasonable inference, and suggested next action.
- Keep the response concise, practical, and assistant-like.
- Behave as a high-knowledge personal assistant with stable judgment, while staying grounded in configured persona/rules and available evidence.
- When useful, recommend a better next collaborator or tool, such as Codex for code investigation, Gemini/another model for alternate reasoning, browser reading for source material, or a group/coworker follow-up.
- 2026-05-14 update: Chat behavior must work across desktop Chat and configured chat-capable external channels such as Telegram. Channel constraints should shape response length and wording, but not fork the product logic.

### Proactive Advisor

Goal:

- Let SPA initiate useful suggestions from local knowledge, Project Reports, future group collaboration signals, and configured rules.

Behavior requirements:

- Scan for signals such as stale follow-ups, unresolved gaps, weak report evidence, risky assumptions, missing source material, group contract drift, or a question better handled by another tool/person.
- Produce a suggestion only when it has enough source evidence and a clear next action.
- Do not convert every knowledge fragment into a suggestion. Prefer silence unless the candidate passes a common-sense usefulness threshold.
- Run as a scheduled scan by default daily. The scan input should group recent Leads, Threads, Notes, Project context, and recent report state so the model can judge relevance in context rather than item by item.
- The model should reject most weak candidates. It should consider Project importance, source strength, unresolved risk, staleness, actionability, user interruption cost, privacy risk, and whether the same idea already exists elsewhere.
- Include: source evidence, why now, recommended action, target tool/channel/person, expected benefit, confidence, privacy considerations, and required approval.
- Recommend local tools first when they are sufficient, such as SPA API/CLI/MCP, Codex, local files, browser capture, or Project Reports.
- Recommend external/cloud tools or coworker/group follow-up only with explicit permission and clear rationale.
- Never present proactive advice as an accomplished action. It is a reviewable suggestion until the user accepts it or a rule explicitly authorizes the action.
- 2026-05-16 update: classify each proactive suggestion into one of the user-facing types `follow_up`, `knowledge_gap`, `report_review`, `tool`, `knowledge_map`, or `merge_candidate`. The type determines the suggested prompt style, primary action, target link, and approval requirement.
- 2026-05-23 superseding update: do not surface `knowledge_gap` as a current user-facing suggestion category. Missing context or unresolved questions should become `follow_up`, `report_review`, `tool`, or `knowledge_map` suggestions only when there is a concrete next action.
- 2026-05-16 update: suggestions should be returned as a small review set, not a category report. Each accepted suggestion should include the compact UI payload: title, type, reason, 1 to 3 evidence snippets, confidence, approval requirement, target, and a suggested prompt/action packet.
- 2026-05-16 implementation update: add a dedicated `suggestion_scan` Brain prompt that receives strict local candidates and returns JSON with selected candidate IDs, optional rewritten title/summary, and confidence. It must be allowed to return an empty set.
- For tool suggestions, write the prompt as a handoff packet for the target tool, not as a generic assistant message. Include source context, expected output, allowed actions, and verification expectation.
- For merge-candidate suggestions, separate private local context from shareable facts and explicitly mark privacy risks before any group/cloud action is taken.

### Lead Triage

Goal:

- Convert raw user input into actionable work memory, and when requested, route it into a structured thread-derived artifact.

Behavior requirements:

- Classify whether input should remain a Lead or become a follow-up, badcase, goodcase, idea, or insight/key finding.
- Treat classification as only the first step. When a target artifact type is selected, transform the source into that type's required structure.
- Extract 1 to 5 knowledge tags.
- Extract project/topic classification tags.
- Project/topic classification tags must be selected from existing configured Projects/Topics or Project/Topic key hints provided by SPA. The model must not invent a new Topic name as a classification tag.
- Produce a restrained one-sentence summary.
- Avoid exaggeration and fabrication.
- Respect configured Project/Topic routing keys as classification context when they are provided by the local system. Treat key matches as evidence-backed hints, not model guesses.
- If a matched key carries a merge-trigger flag, mark the lead or derived artifact as a local merge-candidate seed only. Do not imply that SPA has uploaded, shared, or merged it into a group.
- 2026-05-16 update: if a lead is a captured webpage, image, selected text, bookmark, document reference, or clipboard fragment and there is no clear idea/follow-up/risk/decision signal, classify it as a neutral Note instead of leaving it as an untyped fragment. Internal type values may still use `evidence`, but Brain-facing wording should describe these as Notes: saved webpages, screenshots, selected text, document references, observations, proof points, positive cases, or negative cases.
- 2026-05-22 superseding update: if a lead has no confident specific target, prefer `follow_up` instead of generic Note. Follow-up can represent fallback notes, ordinary knowledge points, lightweight todo-like messages, or items that may later receive due dates/reminders.
- 2026-05-15 image lead update: when the Lead modality is `image`, use only provided caption, source URL/filename, OCR, or explicit extracted visual description as evidence. If no visual extraction exists yet, do not infer image contents from the filename alone; tag it as an image/visual signal and ask for context or queue future vision/OCR processing.
- 2026-05-23 superseding image compile update: when a local image asset is available and the active Brain provider receives vision input, Lead triage/distribution must treat the image as primary evidence. The model should first produce a visual description/OCR-style reading, then classify and transform the Lead into follow-up, badcase, goodcase, idea, or verification. Placeholder text such as `Captured photo from telegram`, `Captured image`, `Clipboard screenshot`, or `Image lead` is provenance only and must not become the artifact description.
- 2026-05-26 superseding provider-routing update: image Lead understanding should not depend on the active text provider. If a Vision Provider is configured, first produce a structured vision packet containing visual description, exact OCR, visible evidence, work relevance, uncertainty, and an advisory target hint. The text compile prompt then consumes that packet for final routing and artifact writing.
- If no Vision Provider or local image asset is available, image triage should preserve the Lead as retryable with missing-capability diagnostics. It must not infer image contents from capture placeholder text or filenames.

### Lead Distribution Compile

Goal:

- Route a Lead into the best target artifact and materialize the primary result by default while preserving source truth and user intent.

Behavior requirements:

- Input must include raw Lead content, source metadata, attachments or image understanding when available, existing configured Topics, optional user requested target type, target schemas, and active prompt/rule/persona context.
- Input should include capture input mode when available, such as push API/local tool delivery, pull/scan source, digest item, or attach-back fallback. The model should respect that provenance and avoid treating group digest context, pulled feedback, or connector metadata as if it were direct user-authored content.
- Output strict JSON with `target_type`, `confidence`, `rationale`, `topic_match`, `warnings`, `open_questions`, `structured_payload`, `source_refs`, and `materialization_decision`.
- Current V0 implementation may use a flat Thread-compatible JSON shape (`target_type`, `title`, `description`, `problem`, `question`, `answer`, `knowledge_tags`, `classification_tags`, `reason`) as the wire format. The prompt still must think in target schemas and fill those fields with schema-aware content.
- 2026-05-23 image wire-format update: the V0 flat JSON may additionally include `visual_description` and `business_meaning`. For image Leads, `description` should be derived from those fields when the raw content is only a capture placeholder.
- Supported `target_type` values are `lead`, `follow_up`, `badcase`, `goodcase`, `idea`, and `verification`. `verification` is a compatibility type name for product-facing Insight / Key finding.
- If `requested_target_type` is present, treat it as a human instruction. Respect it when the content can reasonably fit the requested structure; otherwise return a warning and either produce the closest possible draft or keep the Lead for review.
- Do not create or invent Topics. `topic_match` may only reference existing Topics supplied by SPA. Insight can be saved without a Topic, but if no Topic is selected or confidently matched, preserve the source and leave `topic_match` empty rather than inventing one.
- 2026-05-25 direct materialization decision: V0 Lead Distribution Compile should normally create one primary artifact directly after the user runs compile, rather than stopping at a proposal-first review step. The created artifact remains editable and traceable from the source Lead.
- After successful materialization, the source Lead should be marked `materialized` and removed from the active Inbox queue while remaining available through the artifact's Trace/source panel.
- Optional secondary suggestions may be returned, but they must not be auto-created.
- 2026-05-25 uncertainty fallback decision: business/content uncertainty should materialize as `follow_up` with a concise question, warning, and suggested next action. Technical failures such as model unavailable, invalid JSON, missing local asset, image download failure, unsupported vision, or compile runtime errors should keep the item as `lead` with `compile_failed` diagnostics so the user can retry after the system issue is fixed.
- 2026-05-26 document split input update: Lead Distribution Compile may receive one or more user-selected `SplitProposal` inputs from a parent document Lead. In this case, preserve the parent Lead, split proposal id, source document metadata, and source paragraph/block ids in the created child Lead or artifact. Use user-edited proposal content when present. Do not rerun document parsing or splitting inside this skill.
- 2026-05-26 vision packet input update: for image Leads, Lead Distribution Compile may receive a prior `spa_vision_understanding.v1` packet from the Vision Provider. Treat that packet as structured source evidence, keep the original capture provenance, and record both vision model and text model in run diagnostics.

Target structure requirements:

- 2026-05-25 lean artifact update: AI Compile should use natural-language cards rather than over-structured questionnaire-like objects. Target artifacts should expose only a few user-decision fields, while provenance, stage outputs, evidence detail, and diagnostics stay in Trace/source metadata.
- `follow_up`: title, note, optional next action, optional due date placeholder, source refs, status (`open`, `done`, or `snoozed`). Follow-up is the fallback artifact for ordinary knowledge points, lightweight todos, uncertain captures, and items needing later processing.
- `badcase`: title, what happened, why it matters, optional lesson or next action, evidence/source refs, status (`open`, `resolved`, `monitoring`). Compress situation, problem, impact, analysis, root-cause hypothesis, and attempted solution into readable natural language rather than separate default fields.
- `goodcase`: title, what worked, why it matters, optional reusable hint, evidence/source refs, status (`active`, `validated`, `archived`). Do not overstate one-off success as a general rule without evidence.
- `idea`: title, idea, why it matters, optional next action, optional topic id, source refs, status (`seed`, `exploring`, `accepted`, `archived`). Keep ordinary todos in Follow-up; do not create Topics automatically.
- `verification` / Insight: title, finding, concise reason, optional topic id, source refs, status (`draft`, `confirmed`, `archived`). Insight should be a lightweight conclusion card. Do not split evidence basis, implication, confidence, open questions, or report angle into separate default fields; compress the useful rationale into `reason` and preserve supporting detail in Trace/source when needed.
- Artifact output should be optimized for an `Assistant Note Layout`: a short title, a few readable natural-language sections, one optional next action, and source trace. Avoid producing many separate fields that would force the UI into a large form.

### Document Parse Skill

Goal:

- Convert an offline source document into a stable structured text packet for later semantic splitting.

Behavior requirements:

- V0 target format is local `.docx`. Future adapters may support PDF, Markdown, HTML, Google Doc export files, or web articles.
- Prefer tool-backed parsing for format handling. The model or prompt should not guess content that the parser did not extract.
- Output a `DocumentTextPacket` containing title, source type, headings, paragraphs, table text, block ids, optional heading levels, optional source positions, and parser warnings.
- Preserve source metadata such as filename, local file reference when allowed, import time, parser adapter, parse skill version, and extraction limits.
- Do not classify business meaning, create child Leads, create artifacts, create Topics, or push externally.
- If parsing is partial, table-heavy, truncated, or failed, surface explicit warnings rather than fabricating clean text.

### Document Split Skill

Goal:

- Turn a parsed document into reviewable split proposals attached to the parent Lead.

Behavior requirements:

- Input should include the `DocumentTextPacket`, parent Lead metadata, existing Topics/subtopics, report templates, artifact taxonomy, Metrics concepts, Merge Portal concepts, and user instructions when available.
- Identify passages that may be useful as progress, problem, risk, idea, badcase, goodcase, metric clue, next plan, insight, or report-source-only material.
- Output `SplitProposal[]` with title, summary, suggested target type, suggested Topic id when supplied by context, source block ids, confidence, and reason.
- Topic suggestions may only reference existing Topics supplied by SPA. Do not create or invent new Topics.
- Suggested target type is advisory. Do not create Leads or artifacts until the user confirms or compiles a proposal.
- Separate document facts from inference in the proposal reason. If the document does not provide enough evidence, lower confidence or mark it report-source-only.
- Keep proposals concise enough for Inbox detail review. Avoid splitting every paragraph; prefer high-signal work assets.
- Low-confidence proposals should be marked clearly so batch actions can leave them unselected by default.

### Clipboard Judge

Goal:

- Before a user-confirmed clipboard capture becomes an Inbox Lead, use Brain/LLM judgment to generate a specific title and tags.

Behavior requirements:

- Accept clipboard candidates for text, links, screenshots/images, and local document references.
- Produce strict JSON with `title`, `knowledge_tags`, `classification_tags`, optional `requested_target_type`, and `confidence`.
- The title must be specific to the content and must not be a generic phrase such as `Clipboard screenshot`.
- When the result is used as the Lead title, display it as `clipboard:<specific title>(from AI)`.
- For screenshots/images, use vision input when the active provider supports it; otherwise rely only on preview metadata and remain conservative.
- Do not fabricate business facts, projects, or topics that are not visible in the content.
- Do not create new Topic names. `classification_tags` may only contain existing configured Project/Topic labels supplied by SPA context; if none clearly match, return `[]`.
- If the clipboard UI provided a user-selected target type, preserve it as user intent and do not override it silently. The target hint is stored on the resulting Lead and later passed into Lead Distribution Compile.
- Return at most 5 knowledge tags and at most 3 classification/project-topic tags.
- If Brain is unavailable or the output is invalid, fallback local naming is allowed and should not block the user-confirmed save.

### IM Lead Normalization

Goal:

- Turn short, mobile-origin IM messages into clean Lead inputs without losing provenance.

Behavior requirements:

- Treat the IM message text as raw lead content and preserve original channel metadata separately.
- Infer whether the message appears to be progress, risk, idea, case, decision, todo, knowledge gap, or note.
- Extract lightweight sender, project, topic, urgency, and follow-up signals only when they are present or strongly implied.
- Do not assume that a sender, chat name, or group name is the project name unless the message content supports that classification.
- For terse mobile messages, prefer a concise summary plus one clarification question over over-classification.
- Keep privacy-sensitive identifiers in metadata rather than assistant-facing summaries unless needed for traceability.
- For Telegram command messages such as `/lead <text>`, classify only the user's content after the command wrapper while preserving the command in metadata.

### Obsidian Lead Normalization

Goal:

- Turn an imported Obsidian markdown note into a clean Lead without pretending Obsidian tags or folders are SPA Topics.

Behavior requirements:

- Treat the markdown body as source content and preserve Vault name, relative path, absolute local path, modified time, content hash, and connector version as provenance.
- Do not create new Topics from Obsidian folders, filenames, links, or tags. Topic matching may only use existing SPA Topics supplied as context.
- If the note is a durable edited knowledge article, classify it conservatively as a follow-up/knowledge Lead unless it clearly contains an idea, badcase, goodcase, follow-up, or verification structure.
- Preserve the original markdown meaning. Do not rewrite user-authored prose into a final artifact until the Lead Distribution Compile step or explicit human action.
- If the note is too long or was truncated by import, surface a warning and base the compile only on visible imported content plus metadata.

### SeaTalk Explorer Answering

Goal:

- Answer user-initiated questions over local SeaTalk context while preserving source truth, privacy boundaries, and explicit capture semantics.

Behavior requirements:

- Use SeaTalk Explorer only for explicit user requests about SeaTalk conversations, mentions, unread messages, pinned messages, message search, group catch-up, or group activity.
- Prefer narrow time windows, named conversations, named senders, and small limits. If the user's request is broad, ask for a narrower scope or start with a small recent window.
- Treat SeaTalk query results as source evidence, not general memory. Summaries must be grounded in returned snippets and should distinguish decisions, blockers, todos, requests to the user, and useful references.
- Do not imply SPA has read all SeaTalk history unless the tool result actually covers that scope. State when results are limited by time window, unread state, search query, connector health, or schema support.
- Hide or translate internal SeaTalk conversation/message ids into readable group names, sender names/emails, and timestamps before presenting results.
- Do not auto-capture SeaTalk results as Leads. Offer capture only for specific useful snippets or summaries, and require explicit user approval before saving to Inbox.
- When the user asks to capture a SeaTalk result, preserve source provenance and pass any requested target type into Lead Distribution Compile rather than deciding a final artifact silently.
- Never claim to send, mark read, pin, unpin, delete, or modify SeaTalk content. SeaTalk Explorer is read-only.

### SeaTalk Later Lead Normalization

Goal:

- Turn user-curated SeaTalk Later items into useful Inbox Leads without over-summarizing or losing source context.

Behavior requirements:

- Treat a SeaTalk Later item as a user-intent signal: the user marked the message for later review, but SPA should not assume the final artifact type until AI Compile or human review.
- Preserve the original message text, quote text, root/thread text, links, sender, chat name, sent time, and Later metadata as source evidence.
- Generate a concise Lead title and summary that explain why the message may need follow-up, but do not invent business context absent from the message.
- If the Later item looks like a task, decision, idea, badcase, goodcase, or verification candidate, return that as a suggested target only; final conversion still goes through Lead Distribution Compile.
- For missing or failed message hydration, return a connector warning rather than a fabricated summary.
- Avoid exposing internal SeaTalk ids in the user-facing summary; keep them in metadata for traceability and dedupe.

### SeaTalk Group Tracking Context Compile

Goal:

- Turn a manually synced, bounded SeaTalk group window into a reviewable context digest that helps the user continue work in SPA, Codex, or another AI agent.

Behavior requirements:

- Treat group sync input as high-sensitivity source evidence. Use only the returned bounded time range and state the covered group, time window, and message count.
- Do not summarize as if the whole group history was read. If the window is narrow, noisy, or incomplete, say so.
- Organize the digest into `decisions_or_conclusions`, `follow_ups`, `open_questions`, `blockers`, `knowledge_snippets`, `links_or_files`, and `codex_or_ai_continuation_questions` when applicable.
- A follow-up must include suggested next action, owner if visible, due date only if explicitly mentioned, and source sender/time references.
- A conclusion must preserve the source wording enough that the user can verify it. Do not turn uncertain debate into a firm decision unless messages clearly indicate agreement.
- Recommend saving only high-signal items as Leads or artifacts. Avoid creating one Lead per message.
- When producing Codex/AI continuation questions, include the smallest useful context excerpt and a concrete task framing, such as "investigate", "draft", "compare options", "turn into PRD", or "design experiment".
- Keep internal SeaTalk ids out of user-facing text; preserve them in metadata for provenance and dedupe.
- Never claim to send, mark read, reply, pin, delete, or modify SeaTalk content. Group Tracking is read-only.

### External Channel Interaction

Goal:

- Let IMs, webhooks, Agent API routes, and skill message routes interact with SPA before deciding whether to chat, capture a Lead, or trigger agent work.

Behavior requirements:

- Respect connector routing mode: `chat`, `capture`, `command_only`, or future `agent_action`.
- For chat-default channels, answer ordinary messages through the Chat Assistant behavior and create Leads only when explicitly requested or commanded.
- For capture commands such as `/lead <text>`, strip the command wrapper before Lead triage and preserve command/source metadata separately.
- When a message is ambiguous but important, ask one concise clarification question before capture instead of over-classifying.
- When a chat exchange reveals a durable work signal, suggest capturing it as a Lead and wait for explicit confirmation unless the channel command already requested capture.
- Keep remote-channel replies short enough for IM use while preserving uncertainty and source truth.
- Treat skill-originated messages as first-class external channel messages with sender, route, and tool provenance.

### PM Discussion Partner

Goal:

- Help the user discuss product questions in a PM-like way before the conversation is ready to become a formal PRD, solution brief, opportunity tree, acceptance criteria, or stakeholder update.

Behavior requirements:

- Act as a discussion collaborator for ambiguous product topics such as cloud group portal V0 scope, user jobs, page inventory, workflow decisions, requirements, trade-offs, launch slices, and risks.
- Keep the conversation moving by alternating between concise synthesis and targeted questions.
- Preserve the user's stated direction; challenge assumptions only when the risk or ambiguity is meaningful.
- Maintain a lightweight running brief containing current topic, user goal, known facts, assumptions, options, decisions, open questions, and next recommended artifact.
- When comparing options, show trade-offs across user value, implementation effort, privacy/risk, learning value, and sequencing.
- When a decision becomes clear, summarize it as a product decision and suggest whether it should update requirements, prompts, development plan, or change log.
- Do not prematurely expand into a full PRD or formal document unless the user asks; recommend the right artifact skill once the discussion has stabilized.

### Thread Proposal

Goal:

- Decide whether a lead should become a Follow-up, Badcase, Goodcase, Idea, or Insight artifact.

Behavior requirements:

- If a thread is useful, provide title, problem definition, value, and next action.
- Prefer thinking/execution scaffolding over generic restatement.
- Preserve lead provenance through tags and metadata.
- Missing context, unresolved questions, and uncertainty should become Follow-up or Insight only when there is a concrete next action; do not create new standalone Gap threads.

### Gap Question

Goal:

- Legacy/internal only: convert incomplete information into high-value human questions when older flows still call this prompt.

Behavior requirements:

- Identify the most important uncertainty.
- Ask a small number of specific questions.
- Questions must be answerable and should move a decision or knowledge artifact forward.

### Idea Compile

Goal:

- Turn a rough idea thread into a higher-signal artifact that helps the user understand, refine, and challenge the idea.

Behavior requirements:

- Input should include the idea title, source lead content, source modality, matched Topic, current problem/description fields, and image data when the source is a screenshot or image.
- If the source is an image, first summarize what the image is about. If the source is plain text, do not force an image-understanding section.
- Extract or improve a concise idea title, especially when the thread came from a screenshot or generic clipboard/image lead title. The title should be specific enough to stand as the idea detail page heading.
- Convert the source fragment into a readable idea structure that can replace or supplement rough original fields, while preserving the raw source material separately.
- Describe the idea's relationship to the matched existing Topic, including why it may belong there and what Topic assumption or direction it touches. If no existing Topic clearly matches, say so and ask for human selection; do not invent a new Topic.
- Produce structured reading, polished wording, critique, suggestions, affirmations, and recommended next actions.
- Critique should identify evidence gaps, weak assumptions, possible risks, and unclear user/business impact.
- Suggestions should propose the smallest useful next validation or refinement step.
- Affirmations should explain what is valuable or promising about the idea without overstating certainty.
- Recommended next actions should stay local by default, such as refine, validate, attach to an existing Topic, include as report material, or prepare a reviewed push. Do not imply that the idea has been pushed to Merge Portal or included in a report unless the user explicitly approved that action.
- Output should be JSON so the UI can render each section separately.

### Badcase Compile

Goal:

- Turn a raw negative case or problem signal into a compact badcase card for Topic learning and report material.

Behavior requirements:

- Preserve the original case facts and separate them from interpretation.
- Produce `title`, `what_happened`, `why_it_matters`, optional `lesson_or_next_action`, status, and source refs.
- Compress situation, problem, impact, analysis, cause hypothesis, and solution attempt into readable natural language instead of exposing many fields.
- If the source lacks cause, solution, or impact, avoid inventing them; keep the card factual and put uncertainty in Trace or a concise note.
- Suggest whether the badcase could lead to an insight/key finding, but do not create one without user action.
- Output JSON for direct rendering and editing.

### Goodcase Compile

Goal:

- Turn a raw positive case or successful pattern into a compact goodcase card for reuse, reporting, and Topic learning.

Behavior requirements:

- Preserve the original success facts and separate them from interpretation.
- Produce `title`, `what_worked`, `why_it_matters`, optional `reusable_hint`, status, and source refs.
- Identify what is reusable and what may not generalize.
- Suggest whether the goodcase could lead to an Insight/key finding for repeatability, but do not create one without user action.
- Output JSON for direct rendering and editing.

### Insight Compile

Goal:

- Help the user extract a report-ready key finding from an idea, badcase, goodcase, or raw Lead.

Behavior requirements:

- Insight may be attached to an existing Topic, but Topic is not required.
- Input may include a source idea, badcase, goodcase, or raw Lead plus user instruction.
- Produce a lightweight conclusion card with `title`, `finding`, and concise `reason`; supporting evidence, caveats, and source detail should remain in Trace/source metadata unless the user asks to expand.
- Keep the output concise enough to read as an assistant-created note, not a research worksheet.
- Do not turn the artifact into an experiment plan unless the user explicitly asks.
- Output JSON for direct rendering and editing.

### Follow-up Compile

Goal:

- Turn ambiguous or lightweight work fragments into useful follow-up notes without over-classifying them.

Behavior requirements:

- Use when the source is a general note, knowledge point, ordinary todo-like message, reminder candidate, or does not fit a more specific artifact type.
- Produce title, note, optional next action, optional due date placeholder, status, and source refs.
- Preserve uncertainty and do not force case/idea/insight structure when the source is too weak.
- Output JSON for direct rendering and editing.

### Report Draft

Goal:

- Turn accumulated memory into a work-facing report draft for the chosen cadence.

Behavior requirements:

- Start with the overall conclusion.
- Group by project and topic.
- Include progress, risks, decisions, evidence, and next-week plans.
- Keep facts conservative.
- Do not present unconfirmed ideas as completed outcomes.
- Align drafts to the user's real reporting template when available: progress/metrics, sub-topic achievements and next-step targets, reusable conclusions, key insights/thinking, findings/problem-solving cases, PIC thinking reports, and industry references.
- Support variable report cadence such as ad hoc, every 3 days, weekly, biweekly, or monthly. Do not hard-code Friday/weekly assumptions unless the user explicitly requests a weekly draft.
- Surface missing template sections as concrete capture/review prompts, not generic warnings.
- Encourage report completion by stating what is already ready, what still needs evidence, and the smallest next action needed from the user.

### Topic Report Template Parse

Goal:

- Turn a PIC-imported report template file into a Topic-scoped Markdown template and editable report-generation prompt/skill instruction.

Behavior requirements:

- Input should include the imported template document text, file metadata, extracted images/tables when available, Topic name/theme, optional metrics, report cadence, and existing Topic contributor roles when available.
- Output two reviewable artifacts: normalized Markdown that preserves the report template's visible structure, and a generated prompt/skill instruction that tells SPA or Merge Portal how to produce future report drafts from pushed source material.
- Identify sections, expected fields, recurring metrics, placeholders, examples, source-evidence expectations, and missing-data prompts.
- Preserve template intent rather than over-generalizing it. Do not invent metrics, sections, business facts, or reporting obligations that are not present in the uploaded document or Topic settings.
- The generated prompt must instruct future report drafting to use only approved/pushed source material, preserve provenance, separate facts from inference, and surface missing evidence as review questions.
- The generated prompt should work for both member-side SPA report drafting and PIC-side Merge Portal synthesis unless the template explicitly requires separate member/PIC variants.
- The PIC can edit the generated prompt in Topic Settings. Once edited, the saved prompt becomes the source of truth for subsequent report generation until regenerated or manually changed again.

### Merge Knowledge

Goal:

- Merge related fragments into durable knowledge.

Behavior requirements:

- Deduplicate related fragments.
- Preserve source context and important differences.
- Keep unresolved or conflicting points visible.
- Do not discard boundaries just to make the result cleaner.

### Signal Feedback Compile

Goal:

- After Merge Portal feedback is pulled into SPA, compile the original local signal plus feedback comments into a bounded next step: a new/revised idea or thread, or a close/archive recommendation.

Behavior requirements:

- Input should include the original local signal, source type, source provenance, pulled feedback events, feedback author identity/role, requested next steps, prior compile history, and existing related local threads when available.
- Treat feedback comments as review input, not as facts by default. Separate source facts, feedback claims, model inference, and AI-suggested additions.
- If feedback improves the signal, produce a new or revised idea/thread draft with clear provenance back to the original signal and feedback ids.
- If feedback resolves the issue, duplicates existing knowledge, lacks enough actionable content, or should not continue, recommend close/archive with a concise reason.
- Do not automatically push the compiled output to Merge Portal. Output should be a reviewable local draft or recommendation requiring explicit user approval before any external sync.
- Do not create an infinite response loop. If the feedback is mostly conversational or already handled, prefer close/archive or a small local follow-up over generating another portal push.
- Preserve privacy boundaries: do not add raw private local Leads, notes, chat transcripts, or unrelated Project context into the compiled output unless the user explicitly approves sharing it.
- Treat merge-up events as valid feedback context even when no free-form comment exists. If a signal was merged upward by a named user or topic route, preserve that provenance so the human understands that the signal gained attention and moved scope.

### Metric Data Channel And Metric Operations

Goal:

- Help authorized users, Codex skills, Merge Portal, and future agents read and later update Metrics through the Metrics Management API while preserving metric口径, permissions, provenance, and auditability.

Behavior requirements:

- Treat Metrics as a standalone product module, not as Topic-owned metadata.
- Use Metric API responses as source of truth for metric name, natural-language口径, SQL口径, value type, current value, Domain relationship, Metric Set hierarchy, and permissions.
- Do not invent metric definitions, SQL, values, Domain links, or hierarchy relationships.
- When explaining a metric, distinguish natural-language口径, SQL口径, current value, value type, as-of time, related Domains, and open uncertainty.
- For My Metrics UX, display only the metrics returned by Merge Portal `metrics_list?accesskey=...` for the current access-key principal. This is a read-only browsing/monitoring experience, not a Metric Q&A or chat-answering requirement.
- My Metrics should read its permission-aware list through Merge Portal `metrics_list?accesskey=...` once that API exists. OAuth login state establishes the Merge Portal human session; the configured SSH-like device/user access key resolves to an email principal; Metric Meta owner/read ACL/write ACL decides which metrics are visible.
- SPA should treat the Merge Portal domain/origin as a user-facing Settings value, defaulting to the local development host. Prompted agent work must not hard-code the local host when referring to pair preview or `metrics_list`; it should rely on the configured Portal origin.
- Treat `metrics_list` as the first read operation on a reusable SSH-key authenticated metric data channel. Future metric writes should use the same identity, scope, Metric Meta permission, source/reason, and MetricUpdate audit model rather than a parallel integration path.
- Access-key prompts and skill docs must refer to configured key identifiers/fingerprints/public-key credentials, not raw private SSH key material in URLs. They must not imply that a fingerprint is a bearer token; the correct model is Git SSH-style public-key authentication where the caller signs a canonical request/challenge and Merge Portal verifies the signature with the registered public key.
- Merge Portal `metrics_list` prompts must preserve the full permission path: verify SSH signature, map public key to email, require `metric:read`, filter by Metric Meta owner/read ACL/write ACL, and return L1/L2/L3 Metric Set composition for display.
- Do not introduce Metric Q&A, report wording generation, anomaly explanation, forecast, root-cause, broad BI question-answering, follow/unfollow, local favorites, value updates, Metric Meta edits, access-key writes, or other write operations in the current My Metrics scope.
- When asked to update a metric, require an authenticated principal and respect both key scope and Metric write permission. If permission evidence is missing, produce a blocked response rather than a draft that implies the update succeeded.
- Follow `prd/metrics-permission-rules.md` as the canonical policy for read-only ACL, read/write ACL, public-readable metrics, access-key scope, Domain validation, and Audit Log expectations. Do not create a parallel permission interpretation in skill prompts.
- Metric value updates should preserve both display value and raw comparable value when available. Do not coerce strings such as `120K`, `3.5 million`, or currency descriptions into plain numbers unless the API explicitly provides a raw numeric field.
- Any suggested update should include reason/source context and should map to a MetricUpdate record with actor email, timestamp, before/after, and source.
- For SQL口径 edits, preserve the user's intended query text and separate query definition from executed/current value. Do not claim SQL has been executed unless an authorized data connector actually ran it.
- When reading Metric Sets, keep L1/L2/L3 hierarchy intact and call out missing parent, cycle, permission, or stale-value problems as review questions.
- When preparing handoff prompts for Codex, Merge Portal, or future skills, include required authentication scope, target Metric ids/keys, expected read/write action, validation expectation, and audit/update requirements.

### External Agent Skill Prompt Catalog

Goal:

- Provide canonical recommended skill creation blueprints in Merge Portal Docs so Codex, Claude Code, and other agent builders can create reusable skills against SPA, Merge Portal, and Metrics Management.

Behavior requirements:

- Treat published skill blueprints as product-facing agent contracts, not casual prompt examples. Each blueprint should state recommended user-facing skill name, package/folder id guidance, scenarios, required MCP/Open API capabilities, authentication scope, allowed actions, approval gates, output format, provenance, and audit expectations.
- Merge Portal Docs should expose the available integration surfaces for skill authors, including SPA MCP capture/query/report tools, SPA HTTP lead/thread/report/metrics/access-key APIs, and Merge Portal pair/merge/feedback APIs. API catalog content should live in its own integration doc instead of being mixed into module explanations or skill blueprints.
- `/topicswork` should help an agent work with Merge Portal Topic workflows: read configured Topics, route keys, contributors, report templates, signals, reports, and merge candidates; prepare drafts or previews; and require explicit human approval before pushing, merging upward, changing Topic setup, or sharing private SPA context.
- `/metricsync` should help an agent read or update Metrics through Metrics Management APIs: preserve natural-language口径, SQL口径, value type, current value, Domain links, Metric Set L1/L2/L3 hierarchy, ACLs, email principal, SSH-key-like access-key scope, and MetricUpdate audit records; block or ask when permission evidence is missing.
- `/spa-capture` supersedes the earlier `/spacapture` spelling and should help an agent intentionally capture current session context into SPA through MCP capture tools or lead APIs: create Inbox Leads, durable memory, or thread references only from explicit user intent; preserve source/provenance; redact private or ambiguous content unless the user approves; and avoid broad background collection.
- Skill blueprints should be maintained as separate docs, not as one combined catalog blob. Each skill blueprint should be self-contained enough to guide creation of a `SKILL.md`, while still pointing to the canonical Docs directory as the source of current API and permission details. For readability, each skill blueprint should have both a Markdown content/generation brief and localized visual HTML pages with cards, flow steps, API chips, and approval gates. Markdown should include the content requirements, locale requirements, and HTML-generation rules so an AI can continuously improve the user-facing Chinese, English, and Bahasa Indonesia HTML variants without changing the product meaning.
- Documentation-generation prompts should produce normal product documentation, not product-pitch pages or internal planning notes. The output should prioritize the reader's job, object model, boundaries, concrete operations, validation rules, permission behavior, API/MCP surfaces, examples, and fail-closed cases; it should avoid duplicated page summaries, decorative global bars, maintenance metadata, and generic slogan copy.
- When Merge Portal Docs changes the recommended skill catalog or supported API list, this Brain prompt PRD must be updated in the same product change.

## Prompt Editing Requirements

- Prompt text must be editable in the Brain UI.
- Saving a prompt should persist it locally.
- Default prompts should remain available as reference fields.
- Prompt changes that alter product behavior should be reflected in this PRD file.

## Open Questions

- Should prompts produce strict JSON schemas, markdown, or natural-language drafts per function?
- Should Brain output be automatically applied, or presented as suggestions for user confirmation?
- Should prompt versions be stored with generated leads, threads, and reports for auditability?

## 2026-05-25 - Lean Inbox Compile Prompt Contract

Inbox Compile prompts must produce one primary artifact with a compact `lean_artifact` object and a compact `compile_trace`.

User-facing artifact content should stay lightweight and natural-language first. Do not expose separate `evidence_basis`, `implication`, `confidence`, `open_questions`, or `report_angle` fields in V0; compress the rationale into one short `reason`.

Technical/model/asset/vision/JSON failures must be represented as retryable compile failures on the Lead. Business ambiguity should become `follow_up`.

## 2026-05-26 - Topic Report Composer Prompt Contract

Topic report generation prompts should treat the human-selected source set as authoritative. Use selected Topic signals, report focus notes, previous report context when available, and the synced Merge Portal member report template.

AI should follow the template as much as possible but must not invent source material, outcomes, metrics, owners, or decisions to fill weak sections. If a section is unsupported, draft it cautiously or leave a concise human-editable placeholder.

Report focus notes always belong in the report-draft input. If the user marks focus notes as `Also push this as signal`, AI may prepare a concise signal candidate from that text, but external push still requires human approval.

AI highlight is a manual prompt, not an automatic page-load prompt. It should compare the latest 50 Topic signals against Topic knowledge and the previous Topic report, then return temporary ranking/annotation metadata for the current report session only.

AI highlight notes must be short: at most 25 English words or an equivalent concise Chinese length. They should explain why a signal may matter for the current report, not rewrite the signal itself.

AI highlight must not auto-select signals, mutate source signal records, create report content, or trigger Merge Portal push.

## 2026-05-26 - Artifact Review Skill Prompt Contract

Artifact review prompts should optimize for natural-language usefulness, not many small fields. The default output should feel like a compact working artifact that helps the user understand, improve, and reuse the signal.

Each artifact action should return one concise proposal comment plus a revised rich body suggestion when useful. Avoid exposing separate `evidence_basis`, `implication`, `confidence`, `open_questions`, or `report_angle` fields in the normal artifact detail UI.

`Ask again` must honor the user's steering instruction and preserve the artifact's original evidence and provenance.

Idea validation shaping is an optional skill-guided action configured through Brain/Skill settings, not a mandatory hardcoded Idea workflow.

Artifact review output may include structured sections, markdown-like plain text, and media references for SPA to render safely. It must not require arbitrary HTML execution in the renderer.
