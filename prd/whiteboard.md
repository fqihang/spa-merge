# SPA Whiteboard PRD

Last updated: 2026-05-23

## Purpose

Whiteboard is a standalone SPA product module for visual knowledge thinking. It gives the user an Obsidian-Canvas-like infinite workspace for arranging notes, external source references, questions, reports, and relationships.

Whiteboard is not a generic drawing tool. It is also not a direct sub-model of Inbox, Threads, Topics, or Reports. It should keep a clean data boundary: the canvas owns boards, cards, groups, relationships, layout, and generic source references; SPA artifacts can flow into or out of Whiteboard only through explicit adapters, source refs, or future AI Compile actions.

## Research Reference

Obsidian Canvas positions Canvas as an infinite space to research, brainstorm, diagram, and lay out ideas. It supports adding existing notes and media from the vault, editing them in the canvas view, embedding notes/media/web pages, connecting cards, grouping related cards, panning, zooming, aligning, coloring, and exporting images. Obsidian stores canvas data as `.canvas` files using the open JSON Canvas format.

Reference sources:

- Obsidian Canvas overview: https://obsidian.md/canvas
- Obsidian Help, Canvas core plugin: https://obsidian.md/help/plugins/canvas
- JSON Canvas open format: https://jsoncanvas.org/

## Product Positioning

Whiteboard should borrow these Obsidian Canvas ideas:

- Infinite 2D workspace for thinking spatially.
- Cards as the primary unit of thought.
- Connections and labels to express relationships.
- Groups to create named clusters.
- Local-first, durable, readable storage.
- Interoperability with an open canvas-like format where practical.

Whiteboard should adapt them to SPA:

- Cards may reference SPA objects such as Leads, artifacts, evidence, Topic reports, open questions, and Chat/Brain outputs, but the Whiteboard data model should store these as generic external source references rather than hard-coding SPA artifact schemas.
- The board should help the user manage and discover knowledge, not only arrange notes visually.
- Agent actions should operate on selected cards or groups: summarize, find gaps, discover connections, generate next questions, and propose new cards.
- Whiteboard belongs to the daily knowledge/product area, not only Agent Tools, because it is a user-facing knowledge workspace.
- Whiteboard can communicate with other SPA modules, but it should remain loosely coupled. The preferred integration shape is adapter/API first, not direct renderer imports of Leads, Threads, Memory Entries, or Topic artifact internals.

## User Stories

- As a user, I can create a Whiteboard page to visually think through a project, topic, question, or report.
- As a user, I can place freeform text cards on the board for raw thoughts.
- As a user, I can add source references from SPA or external systems when an explicit source adapter supports that object type.
- As a user, I can connect cards with directed or undirected lines and label the relationship.
- As a user, I can group cards into named clusters such as "risks", "evidence", "open questions", or "next actions".
- As a user, I can use Brain on selected cards or groups to summarize, find missing knowledge, discover relationships, or generate follow-up questions.
- As a user, I can return later and see the same spatial layout with references intact.

## MVP Scope

### Whiteboard Page

Requirements:

- Whiteboard is a standalone first-level page.
- Whiteboard should appear in the daily knowledge/product navigation area.
- The page opens into a canvas-first workspace, not a list/detail CRUD layout.
- The primary surface is the canvas. Secondary controls should stay compact and contextual.
- The board tree/vault is a left-side drawer, not a permanent wide column and not a top-tab control. It is collapsed by default into a narrow left rail, opens from that same rail, and can close after the user selects a board so the canvas keeps most of the working width.
- Whiteboard should not show a redundant metadata bar above the canvas for board title, folder, topic, or save state. Title editing belongs in the top tab, folder/board navigation belongs in the left drawer, and autosave remains passive.

Acceptance criteria:

- User can create, open, rename, and delete a whiteboard.
- User can pan, zoom, zoom to fit, and reset zoom.
- Whiteboard layout persists locally.
- Opening Whiteboard shows the canvas with only a narrow left drawer rail visible; the full tree/vault stays hidden until the user expands the left drawer.
- The canvas starts immediately below the tab bar and does not show a second board title row, folder selector, topic selector, or visible saved status strip.

### Cards

MVP card types:

- `text`: freeform Markdown-like text.
- `source_ref`: generic reference to an external source object. The source may come from SPA, Topic reports, office IM, browser capture, or another future module, but the canvas stores only stable source identity, title, excerpt, and optional provenance metadata.
- `question`: an open question/gap created manually or by Brain.
- Legacy card types `knowledge_ref`, `lead_ref`, `thread_ref`, and `report_ref` may be read for backward compatibility, but new product work should prefer `source_ref` plus source adapters.

Requirements:

- Referenced cards must link back to the source object instead of copying it by default.
- Cards should show a concise title, type label, source/project context when useful, and short content preview.
- Double-click edits text cards and card titles.
- Drag moves cards; edges resize cards.
- Multi-select supports move, duplicate, delete, color, and group.

Acceptance criteria:

- User can create a text card by double-clicking or toolbar action.
- User can add external or SPA knowledge only through supported source adapters.
- Referenced cards preserve source id, source type, and provenance.
- Deleting a card removes it from the board but does not delete the source SPA object.

### Connections

Requirements:

- User can draw a connection between cards.
- Connections can be directed or undirected.
- Connections can have labels such as "supports", "blocks", "causes", "question", "evidence for", or custom text.
- Connections can have colors.

Acceptance criteria:

- User can create, relabel, recolor, retarget, and delete a connection.
- Connection labels remain visible enough to read at normal zoom.

### Groups

Requirements:

- User can create an empty group or group selected cards.
- Groups have a title and optional color.
- Moving a group moves its contained cards.
- Groups can be nested later, but nesting is not required for MVP.

Acceptance criteria:

- User can group selected cards, rename the group, recolor it, and ungroup.

### Agent Actions

Requirements:

- User can select cards or a group and ask Brain to:
  - summarize selected knowledge;
  - find missing information or contradictions;
  - discover related local knowledge not already on the board;
  - propose next questions;
  - create draft text/question cards from the answer.
- Agent actions must not silently rewrite source knowledge.
- Agent-created cards must be visibly marked as generated until reviewed.

Acceptance criteria:

- Agent action uses selected card contents plus referenced source summaries as prompt context.
- User reviews and accepts generated cards before they become normal board cards.
- Agent output keeps known facts separate from inference and suggestions.

## Storage And Interoperability

Requirements:

- Whiteboard data should be local-first.
- The board data model should be compatible with JSON Canvas concepts where practical: nodes/cards, edges/connections, positions, sizes, colors, and text.
- SPA-specific metadata should be stored as extensions, such as source object id, source type, project id, provenance, generated status, and review state.
- Export to `.canvas` / JSON Canvas should be considered a product requirement, but import can be later unless implementation cost is low.

Acceptance criteria:

- User can export a whiteboard to a readable JSON/`.canvas` file.
- Exported files preserve text cards, positions, sizes, connections, labels, colors, and groups where the target format supports them.
- SPA can restore its own whiteboard file without losing SPA-specific references.

## Implementation Status

2026-05-16 MVP implemented scope:

- Added first-level `Whiteboard` navigation page, separate from Inbox and Agent.
- Added local-first `whiteboards` persistence with title, description, optional Project, active/archive status, and canvas JSON.
- Added Whiteboard APIs for list, create, read, update, delete, and `.canvas` export.
- Added a renderer canvas with board list, local knowledge search, text/question/source cards, drag positioning, pan, zoom, selection, card editing, card deletion, group creation, connection creation, auto-save, board deletion, and `.canvas` export.
- Deferred Brain-generated board actions, connection editing beyond creation, group move/rename, and import from `.canvas` to later slices.

2026-05-16 UX correction:

- Whiteboard should feel closer to Obsidian Canvas than to a CRUD management page.
- User must be able to name each whiteboard and organize whiteboards under a directory tree.
- The active whiteboard name should be visible in a top tab-style area, with quick creation of additional whiteboards.
- Closing a top whiteboard tab only removes that tab from the current tab strip and switches to a neighboring open tab. It must not delete the saved whiteboard; deletion remains a separate explicit destructive action.
- The primary canvas interaction is free note creation through explicit creation controls, or double-clicking true blank canvas space to create an editable note card at that location.
- MVP note cards are lightweight thinking notes; future versions may let SPA pipeline consider selected notes for knowledge compilation, but MVP does not automatically ingest them into Inbox or artifacts.

2026-05-16 interaction correction:

- Single-clicking the canvas must not create a note, because it makes selection and panning too error-prone.
- Single click should clear/select state or prepare panning only.
- Note creation should happen through explicit creation controls, such as the bottom dock/right toolbar, or by double-clicking true blank canvas space.
- Clicking empty space inside or around an existing note card must never create a new note.

2026-05-16 save correction:

- Whiteboard should not expose a form-like side Save button as the primary interaction.
- Empty newly-created notes are temporary and should be discarded automatically when the user exits editing without typing.
- Non-empty note edits should auto-save when the user exits editing, such as by clicking true blank canvas space or focusing another control.
- The UI may show a passive save state such as `Saved`, `Saving`, or `Save failed`, but should not require the user to press Save for normal note editing.

2026-05-16 placement and drag correction:

- Explicit note creation controls should place a new note near the center of the currently visible canvas, not at an arbitrary corner or behind right-side controls.
- Dragging an empty transient note is still interaction with that note and must not delete it.
- Empty transient notes should only be discarded after the user truly leaves the note interaction without typing content.

2026-05-16 tab rename correction:

- The active whiteboard tab title should support direct inline rename on double-click.
- Renaming from the tab should keep the tab label, canvas title, directory tree label, and saved board title in sync.
- Rename should feel like a document tab interaction: edit in place, press Enter or click away to save.

## Non-Goals For MVP

- Freehand drawing, brushes, shapes, sticky-note art tools, or Figma-like design tooling.
- Multiplayer collaboration.
- Real-time cloud sync.
- Complex diagram semantics such as BPMN/UML.
- Replacing Projects, Artifacts, or Agent Chat.
- Automatically rewriting source knowledge when cards move or labels change.

## Open Questions

- Should the UI label be `Whiteboard`, `Canvas`, or a bilingual label such as `Whiteboard / Canvas`?
- Should Whiteboard support media/webpage cards in MVP, or defer until text and SPA references are solid?
- Should the first version implement import from Obsidian `.canvas`, or only export?
- Should a Whiteboard belong to a Project by default, or can it be global and optionally project-scoped?
- Should a board's agent actions create Leads, reviewed artifacts, or only temporary board cards?
