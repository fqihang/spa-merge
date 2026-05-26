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

### 2026-05-26 - AI-Assisted Pre-Merge Testing Workflow

Source: user discussion during SPA and Merge Portal merge planning.

Raw input:

> SPA和merge portal做了很多修改，还没来得及测试，我想利用AI帮忙测试？是不是要先看一遍最近几天的改动，整理出user case，test cases，看看单元测试，集成测试，是AI辅助执行UI走查 测试，体验测试

Initial interpretation:

- Before merging large SPA and Merge Portal changes, use AI to inspect recent commits and dirty worktree changes, derive user scenarios, map them to test cases, and run a layered validation plan.
- Validation should include existing unit tests, integration/diagnostic harnesses, browser/UI walkthroughs, and subjective experience review for important workflows.
- AI should gather evidence first and avoid guessing fixes until failures are reproduced and traced to a specific layer.

Target PRD file:

- `prd/development-plan.md`
- Potential future engineering quality checklist or merge-readiness document.

Open questions:

- Which flows must be considered release-blocking for the next merge: SPA capture/compile, Brain runtime, Metrics admin, Topic workflow, Domain knowledge, Merge Portal docs/API, or Wails shell?
- Should AI-generated UI walkthrough reports become a required artifact before merging to `main`?
- Should the test matrix live in PRD, a docs checklist, or a generated worktrace report per merge batch?

Next action:

- Produce a recent-change-based test matrix before executing merge verification.

### 2026-05-26 - Topic Report Templates Split By Input And Output Role

Source: user discussion during Topic report/template brainstorming.

Raw input:

> 我希望是topic里管理周报模版；pic后续会定义一个自己输出代表整个topic的模版，也可以给member定义一个模版； 这样就不用依赖一个模版去merge，因为被merge的数据和merge出来的输出 通常不是一模一样； 被merge的往往是简单一些的，字段都要少一些，有的甚至根据分工还比较定制化

Initial interpretation:

- Topic should own report templates rather than relying on one global weekly template.
- Member input templates and PIC output/synthesis templates are different objects.
- Member templates are often simpler, field-light, or customized by contributor responsibility.
- PIC output template represents the whole Topic and may include synthesis sections that do not exist in member inputs.
- Merge should map source sections into target sections instead of assuming one shared template shape.
- 2026-05-26 decision: member input templates should be configured by role/workstream first, such as data/backend/ops/risk/subtopic, with member-level override as a likely later affordance. This avoids one template for everyone while keeping setup lighter than fully custom per-member templates.
- 2026-05-26 superseding decision: section mapping should not become a heavy visible mapping-table workflow. AI should auto-merge member inputs into the PIC output template using internal mapping/merge prompts or skills. If the mapping/merge result is poor, the PIC adjusts the merge prompt/skill instruction rather than maintaining explicit field-mapping rules.
- 2026-05-26 decision: SPA member report drafting should use the Portal-managed canonical role/workstream template structure. SPA may keep personal notes or writing preferences later, but members should not locally fork the structural template; if the template is wrong, the member discusses the change with the PIC so the Topic template remains mergeable.
- 2026-05-26 decision: V0 PIC merge prompt editing should be a simple instruction textarea. Do not add versioned prompt presets, test fixtures, or diff preview in the first slice; those can follow after the basic Topic template and merge loop is proven.
- 2026-05-26 decision: PIC merge prompt placement should use a two-layer model. The default UI places the merge prompt beside the PIC Output Template because the PIC thinks in terms of "how this Topic output is synthesized"; an Advanced area can reveal that the prompt belongs to an underlying AI Merge Skill/Prompt so the design remains compatible with Brain/Skill assembly.

Target PRD file:

- `prd/requirements.md`
- Merge Portal Topic setup/reporting docs after the model is approved.

Open questions:

- Should role/workstream template assignment happen in the Contributor table itself, or in a separate Templates tab with contributor bindings shown as a secondary list?

Next action:

- Promoted into `prd/requirements.md` and `docs/superpowers/specs/2026-05-26-topic-report-template-system-design.md` on 2026-05-26.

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
