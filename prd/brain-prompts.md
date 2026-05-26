# SPA Brain Prompt Requirements

Last updated: 2026-05-25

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
- Runtime selection should happen at agent configuration time, not as one hidden global choice that silently controls every Brain behavior.
- Existing single active provider behavior may remain as a compatibility fallback until Agent Builder V0 is complete.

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

## Skill Manifest Requirements

Each Brain Skill should expose enough metadata for Agent Builder and Runtime Registry to validate compatibility:

- `id`, `name`, `description`, `version`, `owner`, and built-in/custom/workspace source.
- Required runtime capabilities such as chat, vision, tool calling, MCP, filesystem, browser, coding, structured output, streaming, long-context, or local-only operation.
- Prompt fragments and output contract.
- Tool, connector, metric, topic, or file permissions requested by the skill.
- Input schema, output schema, examples, and failure modes.
- Approval requirements and privacy notes.
- Compatible trigger types such as manual, capture event, schedule, connector event, API/MCP call, or chat command.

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
- 2026-05-16 update: suggestions should be returned as a small review set, not a category report. Each accepted suggestion should include the compact UI payload: title, type, reason, 1 to 3 evidence snippets, confidence, approval requirement, target, and a suggested prompt/action packet.
- 2026-05-16 implementation update: add a dedicated `suggestion_scan` Brain prompt that receives strict local candidates and returns JSON with selected candidate IDs, optional rewritten title/summary, and confidence. It must be allowed to return an empty set.
- For tool suggestions, write the prompt as a handoff packet for the target tool, not as a generic assistant message. Include source context, expected output, allowed actions, and verification expectation.
- For merge-candidate suggestions, separate private local context from shareable facts and explicitly mark privacy risks before any group/cloud action is taken.

### Lead Triage

Goal:

- Convert raw user input into actionable work memory, and when requested, route it into a structured thread-derived artifact.

Behavior requirements:

- Classify whether input should remain a Lead or become a follow-up, badcase, goodcase, idea, or verification test.
- Treat classification as only the first step. When a target artifact type is selected, transform the source into that type's required structure.
- Extract 1 to 5 knowledge tags.
- Extract project/topic classification tags.
- Project/topic classification tags must be selected from existing configured Projects/Topics or Project/Topic key hints provided by SPA. The model must not invent a new Topic name as a classification tag.
- Produce a restrained one-sentence summary.
- Avoid exaggeration and fabrication.
- Respect configured Project/Topic routing keys as classification context when they are provided by the local system. Treat key matches as evidence-backed hints, not model guesses.
- If a matched key carries a merge-trigger flag, mark the lead or derived artifact as a local merge-candidate seed only. Do not imply that SPA has uploaded, shared, or merged it into a group.
- 2026-05-16 update: if a lead is a captured webpage, image, selected text, bookmark, document reference, or clipboard fragment and there is no clear idea/gap/risk/decision signal, classify it as a neutral Note instead of leaving it as an untyped fragment. Internal type values may still use `evidence`, but Brain-facing wording should describe these as Notes: saved webpages, screenshots, selected text, document references, observations, proof points, positive cases, or negative cases.
- 2026-05-22 superseding update: if a lead has no confident specific target, prefer `follow_up` instead of generic Note. Follow-up can represent fallback notes, ordinary knowledge points, lightweight todo-like messages, or items that may later receive due dates/reminders.
- 2026-05-15 image lead update: when the Lead modality is `image`, use only provided caption, source URL/filename, OCR, or explicit extracted visual description as evidence. If no visual extraction exists yet, do not infer image contents from the filename alone; tag it as an image/visual signal and ask for context or queue future vision/OCR processing.

### Lead Distribution Compile

Goal:

- Route a Lead into the best reviewable artifact draft while preserving source truth and user intent.

Behavior requirements:

- Input must include raw Lead content, source metadata, attachments or image understanding when available, existing configured Topics, optional user requested target type, target schemas, and active prompt/rule/persona context.
- Output strict JSON with `target_type`, `confidence`, `rationale`, `topic_match`, `warnings`, `open_questions`, `structured_payload`, and `source_refs`.
- Current V0 implementation may use a flat Thread-compatible JSON shape (`target_type`, `title`, `description`, `problem`, `question`, `answer`, `knowledge_tags`, `classification_tags`, `reason`) as the wire format. The prompt still must think in target schemas and fill those fields with schema-aware content.
- Supported `target_type` values are `lead`, `follow_up`, `badcase`, `goodcase`, `idea`, and `verification`.
- If `requested_target_type` is present, treat it as a human instruction. Respect it when the content can reasonably fit the requested structure; otherwise return a warning and either produce the closest possible draft or keep the Lead for review.
- Do not create or invent Topics. `topic_match` may only reference existing Topics supplied by SPA. If verification is requested and no Topic is selected or confidently matched, ask for human Topic selection.
- A lead should normally produce one primary artifact draft. Optional secondary suggestions may be returned, but they must not be auto-created.
- If the source is too weak, ambiguous, or mostly operational, return `follow_up` or keep as `lead` with a concise question.

Target structure requirements:

- `follow_up`: title, summary/body, suggested next action, optional owner, optional due date placeholder, source refs.
- `badcase`: title, situation/context, observed problem, impact, analysis, root cause or hypothesis, attempted/possible solution, lesson, evidence/source.
- `goodcase`: title, situation/context, what worked, why it worked, impact, reusable practice, constraints, evidence/source.
- `idea`: title, problem/opportunity, idea/proposal, rationale, Topic relationship, critique, suggestions, affirmations, next action.
- `verification`: title, Topic, idea, hypothesis, validation method, validation conditions, success criteria, failure criteria, evidence/metric, risk/bias.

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

- Decide whether a lead should become an idea thread or gap thread.

Behavior requirements:

- If a thread is useful, provide title, problem definition, value, and next action.
- Prefer thinking/execution scaffolding over generic restatement.
- Preserve lead provenance through tags and metadata.

### Gap Question

Goal:

- Convert incomplete information into high-value human questions.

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

- Turn a raw negative case or problem signal into a structured case study for Topic learning and report material.

Behavior requirements:

- Preserve the original case facts and separate them from interpretation.
- Extract situation/context, observed problem, impact, analysis, root cause or hypothesis, attempted/possible solution, lesson, and evidence/source.
- If the source lacks root cause, solution, or impact, leave those as explicit gaps or questions rather than inventing.
- Suggest whether the badcase could lead to a verification test, but do not create one without user action.
- Output JSON for direct rendering and editing.

### Goodcase Compile

Goal:

- Turn a raw positive case or successful pattern into a structured case study for reuse, reporting, and Topic learning.

Behavior requirements:

- Preserve the original success facts and separate them from interpretation.
- Extract situation/context, what worked, why it worked, impact, reusable practice, constraints, and evidence/source.
- Identify what is reusable and what may not generalize.
- Suggest whether the goodcase could lead to a verification test for repeatability, but do not create one without user action.
- Output JSON for direct rendering and editing.

### Verification Compile

Goal:

- Help the user design a validation test from an idea, badcase, or goodcase.

Behavior requirements:

- Verification must be attached to an existing Topic. If no Topic is present, ask the user to select one.
- Input may include a source idea, badcase, goodcase, or raw Lead plus user instruction.
- Produce idea/assumption, hypothesis, validation method, validation conditions, success criteria, failure criteria, evidence/metric, risk/bias, and next action.
- Keep the design practical and small enough for a user to review and modify.
- Do not present a hypothesis as proven.
- Output JSON for direct rendering and editing.

### Follow-up Compile

Goal:

- Turn ambiguous or lightweight work fragments into useful follow-up notes without over-classifying them.

Behavior requirements:

- Use when the source is a general note, knowledge point, ordinary todo-like message, reminder candidate, or does not fit a more specific artifact type.
- Extract title, summary/body, suggested next action, optional owner, optional due date placeholder, and source refs.
- Preserve uncertainty and do not force case/idea/verification structure when the source is too weak.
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

- Turn a PIC-uploaded report template document into a Topic-scoped Markdown template and editable report-generation prompt/skill instruction.

Behavior requirements:

- Input should include the uploaded template document text, file metadata, extracted images/tables when available, Topic name/theme, optional metrics, report cadence, and existing Topic contributor roles when available.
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

## Prompt Editing Requirements

- Prompt text must be editable in the Brain UI.
- Saving a prompt should persist it locally.
- Default prompts should remain available as reference fields.
- Prompt changes that alter product behavior should be reflected in this PRD file.

## Open Questions

- Should prompts produce strict JSON schemas, markdown, or natural-language drafts per function?
- Should Brain output be automatically applied, or presented as suggestions for user confirmation?
- Should prompt versions be stored with generated leads, threads, and reports for auditability?
