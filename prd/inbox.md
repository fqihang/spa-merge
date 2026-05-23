# PRD Inbox

Raw or ambiguous requirements waiting for consolidation.

## Pending Items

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
