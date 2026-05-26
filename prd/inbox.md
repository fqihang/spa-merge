# PRD Inbox

Raw or ambiguous requirements waiting for consolidation.

## Pending Items

### 2026-05-23 - Archive Vault Attachment And Fidelity Policy

Source: user discussion during Archive product design.

Raw input:

> 归档方向定义为在本地选择一个仓库目录，类似 Obsidian；按归档动作日期生成 year / month / local-week 三级目录；归档内容存为 Markdown；结构化数据用 Markdown 标签区分，不追求一定复原，只要用户未来能找到基本文字。需要讨论非 Markdown 数据、图片/附件/复杂数据放不进去时怎么处理，是否换文件格式。

Initial interpretation:

- Markdown should be the primary durable archive index and human-readable artifact.
- Binary or large non-text content should likely live as adjacent asset files linked from Markdown, not as inline base64.
- Some deeply structured payloads may need a lossy readable summary only, or an optional sidecar file when preserving original payload helps future inspection.

Target PRD file:

- `prd/requirements.md`

Open questions:

- Which attachment classes should be copied into the archive vault versus referenced in their original local location?
- Should image/screenshot archives include OCR/vision text in the Markdown at archive time?
- Should complex JSON/raw connector payloads be dropped, summarized in Markdown, or saved as optional sidecar `.json` files even though exact restore is not required?
- Should archive directory names use purely human labels such as `18th-24th`, stable sortable ISO labels such as `2026-05-18_to_2026-05-24`, or both via display title plus filesystem-safe folder name?

Next action:

- Decide the V0 file layout and attachment-copy policy before implementation.

### 2026-05-22 - SeaTalk Group Subscription Context

Source: user discussion during SeaTalk Later dogfood.

Raw input:

> 讨论 是否还支持订阅某个群聊，拿到上下文，要提供什么。以及在spa是否要规划一个和seatalk的更多整合

Initial interpretation:

- Explore whether SPA should support explicit opt-in subscriptions to selected SeaTalk group chats beyond user-curated Later items.
- Define what the user must provide: group identity, allowed read scope, context window, capture policy, AI summary/routing behavior, performance limits, and privacy/consent boundary.
- Decide whether broader SeaTalk integration should become a planned product track after SeaTalk Later V0.

Target PRD file:

- `prd/requirements.md`
- `prd/brain-prompts.md`
- Potential future OpenSpec change if accepted.

Open questions:

- Is group subscription meant to create Leads automatically, maintain ephemeral context for questions, or both?
- Should subscribed groups store rolling summaries only, raw message snippets, or nothing unless explicitly captured?
- What polling interval and message-volume caps are acceptable for high-traffic groups?
- Does the user need @me-only, keyword/topic watches, pinned-message watches, or full group catch-up?

Status:

- Promoted into formal requirements and Brain prompt guidance on 2026-05-23 as `SeaTalk Group Tracking`.

Next action:

- Create an implementation plan or OpenSpec change when ready to build the first slice.

## Intake Template

```md
### YYYY-MM-DD - Short Title

Source:

Raw input:

Initial interpretation:

Target PRD file:

Open questions:

Next action:
```
