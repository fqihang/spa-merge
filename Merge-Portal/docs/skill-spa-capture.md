# /spa-capture Skill Blueprint

Date: 2026-05-24
Status: V0 skill creation blueprint

## Goal

Guide an agent builder to create a narrow explicit-capture skill for saving current-session points into SPA.

## Recommended Name

- User-facing invocation name: `/spa-capture`
- Package or folder id: `spa-capture`

`/spa-capture` supersedes the earlier `/spacapture` spelling.

## Use It When

- The user says "把这个点传给 SPA".
- The user says "记到 SPA".
- The user says "send this to SPA" or "capture this".
- The user asks to preserve one specific point from the current agent session.

## Implementation Surfaces

- Preferred MCP tools: `capture_lead` for Inbox capture, `capture_memory` for durable memory.
- Optional MCP lookup tools: `query_leads` or `query_memory` when needed to avoid duplicates.
- HTTP fallback: `POST /leads` or `POST /leads/image` when the agent cannot use MCP.

## Skill Instructions

- Capture only the referenced point, not the whole conversation or background context.
- Ask one concise clarification if the target point, destination, tags, or requested artifact type is ambiguous.
- Redact credentials, secrets, unrelated personal content, and private third-party data unless the user explicitly asks to keep it.
- Include `source=agent-skill`, `skill=/spa-capture`, original user wording, summary, tags, requested target type when known, and provenance back to the current session.
- Return the SPA lead or memory id, saved title, warnings/redactions, and suggested next action.

## Update Boundary

Update this doc when SPA capture APIs, MCP capture tools, redaction rules, provenance fields, or skill naming changes.

## HTML Generation Brief

Use this Markdown as the source of truth for localized HTML outputs:

- `public/docs/zh/skill-spa-capture.html`
- `public/docs/en/skill-spa-capture.html`
- `public/docs/id/skill-spa-capture.html`
- `public/docs/skill-spa-capture.html` as the English compatibility path.

The HTML should help an agent builder quickly understand how to create the `/spa-capture` skill.

Required visual structure:

- Hero with recommended skill name and package/folder id.
- Code block for the creation instruction.
- Five-step flow: Hear intent -> Narrow scope -> Redact -> Save -> Return id.
- Tool chips for `capture_lead`, `capture_memory`, lookup tools, and HTTP fallbacks.

Generation rules:

- Make the narrow-scope capture rule visually obvious.
- Generate Chinese, English, and Bahasa Indonesia variants in the same update. The active Docs UI selects the matching variant from the site language option.
- Preserve the requirement that ambiguous capture requests ask one clarification.
- Keep redaction, provenance, returned id, warnings, and next action visible.
