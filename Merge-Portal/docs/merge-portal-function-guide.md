# Merge Portal Function Guide

Date: 2026-05-24
Status: V0 module guide

## Goal

Explain Product line workspaces, Topic setup, route keys, report/signal collaboration, feedback, and upward merge.

## Target Readers

- Product line super admins.
- Domain and Topic PICs.
- Contributors who submit reports or signals.
- Agent builders integrating with Merge Portal Topic workflows.

## Scope

Merge Portal is the shared Product line workspace. It organizes collaborative knowledge around Product line, Domain, Topic, and Subtopic structure.

Core concepts:

- Product line URL: for example `/shopeepay`.
- Topic tree: Product line -> Domain -> Topic -> Subtopic.
- Contributor: a person or child Topic that can contribute into a Topic.
- PIC: the owner responsible for Topic setup and synthesis.
- Route key: the stable routing token used by SPA or agents to preview and push work into the right Topic.

## Work Lanes

- Reports: reviewed periodic or on-demand summary material.
- Signals: ideas, cases, solutions, notes, and other mergeable knowledge fragments.
- Feedback: comments or status changes that can be pulled back into SPA.
- Upward merge: moving useful knowledge from child Topic to parent Topic or Product line scope.

## Boundaries

- Merge Portal owns Topic structure and route-key resolution.
- SPA owns private local evidence before a user-approved push.
- Metrics Management owns metric definitions and values. Merge Portal should reference metrics, not duplicate them.

## Update Boundary

Update this doc when Topic hierarchy, contributor roles, route keys, report/signal lanes, feedback, or merge behavior changes.

## HTML Generation Brief

Use this Markdown as the source of truth for localized HTML outputs:

- `public/docs/zh/merge-portal-function-guide.html`
- `public/docs/en/merge-portal-function-guide.html`
- `public/docs/id/merge-portal-function-guide.html`
- `public/docs/merge-portal-function-guide.html` as the English compatibility path.

The HTML should explain Merge Portal as the shared Product line and Topic collaboration workspace.

Required visual structure:

- Hero with Merge Portal's purpose.
- Hierarchy diagram: Product line -> Domain -> Topic -> Subtopic.
- Work-lane cards for Reports, Signals, Feedback, and Upward merge.
- Boundary callout separating Merge Portal, SPA, and Metrics Management ownership.

Generation rules:

- Make route keys and Topic hierarchy visually obvious.
- Generate Chinese, English, and Bahasa Indonesia variants in the same update. The active Docs UI selects the matching variant from the site language option.
- Do not over-explain implementation details before the reader understands the collaboration model.
- Preserve the distinction between shared Topic collaboration and private SPA local context.
