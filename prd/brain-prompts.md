# SPA Brain Prompt Requirements

Last updated: 2026-05-16

## Purpose

SPA Brain converts raw work memory into useful structure. Its prompts define product behavior and should be treated as requirements, not incidental implementation text.

## Global Prompt Principles

- Preserve source truth; do not invent facts absent from input.
- Keep output concise and traceable.
- Prefer actionable structure over generic summaries.
- Represent uncertainty as gaps, questions, or human follow-up.
- Keep work language practical and suitable for project memory and weekly reporting.
- Follow the configured SPA persona and rules before task-specific prompt preferences.
- When making proactive suggestions, separate source evidence, inference, confidence, and recommended action.
- Do not imply that SPA has contacted people, invoked tools, or read cloud collaboration sources unless that actually happened through an authorized connector or local tool.

## Provider Requirements

SPA must support OpenAI-compatible chat completion providers:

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

2026-05-13 layout behavior:

- Model/provider configuration is a standalone section, not mixed with prompt editing.
- Prompt functions are presented as skill-like rows.
- Each prompt skill row shows the function summary on the left and the editable prompt on the right.

## Prompt Functions

### Chat Assistant

Goal:

- Let the user talk with SPA as a personal assistant backed by local knowledge and the configured Brain model.

Behavior requirements:

- Use the most recent 30 days of local leads, threads, confirmed memory, and weekly reports as primary context.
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
- Include: source evidence, why now, recommended action, target tool/channel/person, expected benefit, confidence, privacy considerations, and required approval.
- Recommend local tools first when they are sufficient, such as SPA API/CLI/MCP, Codex, local files, browser capture, or Project Reports.
- Recommend external/cloud tools or coworker/group follow-up only with explicit permission and clear rationale.
- Never present proactive advice as an accomplished action. It is a reviewable suggestion until the user accepts it or a rule explicitly authorizes the action.
- 2026-05-16 update: classify each proactive suggestion into one of the user-facing types `follow_up`, `knowledge_gap`, `report_review`, `tool`, `knowledge_map`, or `merge_candidate`. The type determines the suggested prompt style, primary action, target link, and approval requirement.
- For tool suggestions, write the prompt as a handoff packet for the target tool, not as a generic assistant message. Include source context, expected output, allowed actions, and verification expectation.
- For merge-candidate suggestions, separate private local context from shareable facts and explicitly mark privacy risks before any group/cloud action is taken.

### Lead Triage

Goal:

- Convert raw user input into actionable work memory.

Behavior requirements:

- Classify whether input is more like progress, risk, idea, case, decision, todo, knowledge gap, or note.
- Extract 1 to 5 knowledge tags.
- Extract project/topic classification tags.
- Produce a restrained one-sentence summary.
- Avoid exaggeration and fabrication.
- 2026-05-16 update: if a lead is a captured webpage, image, selected text, bookmark, or reference and there is no clear idea/gap/risk/decision signal, classify it as neutral Evidence instead of leaving it as an untyped note.
- 2026-05-15 image lead update: when the Lead modality is `image`, use only provided caption, source URL/filename, OCR, or explicit extracted visual description as evidence. If no visual extraction exists yet, do not infer image contents from the filename alone; tag it as an image/visual signal and ask for context or queue future vision/OCR processing.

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

### Weekly Draft

Goal:

- Turn the week's memory into a work-facing weekly draft.

Behavior requirements:

- Start with the overall conclusion.
- Group by project and topic.
- Include progress, risks, decisions, evidence, and next-week plans.
- Keep facts conservative.
- Do not present unconfirmed ideas as completed outcomes.

### Merge Knowledge

Goal:

- Merge related fragments into durable knowledge.

Behavior requirements:

- Deduplicate related fragments.
- Preserve source context and important differences.
- Keep unresolved or conflicting points visible.
- Do not discard boundaries just to make the result cleaner.

## Prompt Editing Requirements

- Prompt text must be editable in the Brain UI.
- Saving a prompt should persist it locally.
- Default prompts should remain available as reference fields.
- Prompt changes that alter product behavior should be reflected in this PRD file.

## Open Questions

- Should prompts produce strict JSON schemas, markdown, or natural-language drafts per function?
- Should Brain output be automatically applied, or presented as suggestions for user confirmation?
- Should prompt versions be stored with generated leads, threads, and reports for auditability?
