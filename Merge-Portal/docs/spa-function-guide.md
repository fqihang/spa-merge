# SPA Function Guide

Date: 2026-05-24
Status: V0 module guide

## Goal

Explain what SPA owns locally: capture, AI Compile, human review, artifact storage, and agent-facing local memory.

## Target Readers

- SPA users who need to understand the personal-side workflow.
- Merge Portal contributors who need to know what is local before a push.
- Agent builders who want to capture, query, or compile SPA context.

## Scope

SPA is the local-first personal work assistant. It receives raw work signals, helps the user structure them, and keeps reviewed artifacts local until the user chooses to share or sync them.

Core concepts:

- Inbox Lead: raw or lightly normalized capture from UI, API, MCP, IM, browser, clipboard, images, or skills.
- AI Compile: model-assisted transformation from raw input into a reviewable artifact draft.
- Artifact: reviewed follow-up, idea, badcase, goodcase, insight, report material, archive output, or durable memory.
- Agent Integration: MCP, HTTP API, and skill-facing access to capture or query local work context.

## Primary Workflows

1. Capture a Lead from a user action, external connector, MCP tool, or agent skill.
2. Preserve source metadata and provenance before any AI transformation.
3. Run AI Compile when useful.
4. Show the result as a reviewable local draft.
5. Save as a local artifact or explicitly push reviewed material to Merge Portal or another system.

## Boundaries

- SPA does not silently share private local context.
- SPA does not invent Topics, Metrics, Product lines, or external ownership.
- SPA treats external pushes as explicit user-approved actions.

## Update Boundary

Update this doc when SPA capture, artifact, Brain, MCP, local review, or external sharing behavior changes.

## HTML Generation Brief

Use this Markdown as the source of truth for localized HTML outputs:

- `public/docs/zh/spa-function-guide.html`
- `public/docs/en/spa-function-guide.html`
- `public/docs/id/spa-function-guide.html`
- `public/docs/spa-function-guide.html` as the English compatibility path.

The HTML should explain SPA as a lightweight personal-side workflow, not a heavy knowledge workspace.

Required visual structure:

- Hero with SPA's job in one sentence.
- Five-step flow: Capture -> Preserve -> Compile -> Review -> Share.
- Three boundary cards: what SPA owns, what it does not own, and when this guide changes.
- Chips for core concepts: Capture, AI Compile, Human review, Local artifacts, Agent integrations.

Generation rules:

- Keep the page operational and easy to scan.
- Generate Chinese, English, and Bahasa Indonesia variants in the same update. The active Docs UI selects the matching variant from the site language option.
- Emphasize local-first privacy and explicit sharing.
- Do not imply SPA owns Topic, Domain, Metric, or external permission definitions.
- Keep the HTML shorter and more visual than this Markdown.
