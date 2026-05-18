---
artifact: prd-reflection-report
version: "0.1"
created: 2026-05-17
status: recommendation
methods:
  - deliver-prd
  - deliver-user-stories
scope: Merge Portal V0
---

# Merge Portal PRD Reflection Report: 5 Rounds

## Executive Verdict

Merge Portal V0 的方向是对的：它应该服务 Group PIC，把成员分散的周报、idea、badcase 编译成可交付的 Topic Group synthesis、feedback、action 或 archive decision。

但当前产品和 UI 仍然不够简单。问题不再是“有没有功能”，而是第一屏暴露了太多系统机制：

- `Feedback` / `Outcomes` 虽然已经变成 secondary lenses，但仍然像可点击页面。
- Source Rail 暴露了四个 source group，对 PIC 的第一任务仍然偏复杂。
- Center 虽然叫 `Synthesis Canvas`，但仍更像 source review detail，不像真正的 synthesis draft workspace。
- Right Context Rail 一次性展示了太多 decision chips、sync contract、feedback composer。
- 技术对象和 API contract 对普通 PIC 来说过早暴露。

下一步不应该继续加功能。应该做一次“减法型 PRD 执行”：把第一屏压缩成 PIC 的一个问题：

> 这周这个 Topic Group 的 synthesis 还差什么，我现在要处理哪一个 blocker？

## Current Product Hypothesis

```txt
Member SPA captures and compiles personal work
  -> Member pushes selected weekly report / idea / badcase
      -> Merge Portal helps PIC synthesize group output
          -> PIC comments / accepts / assigns / archives
              -> Member SPA pulls feedback
                  -> Member compiles locally or closes/archive
```

## Round 1: Voluntary Opener Test

### Question

谁会主动打开 Merge Portal？他们为什么不是继续用 IM、文档或本地 SPA？

### Finding

真正会主动打开 portal 的人只有一个主角色：Group PIC。

其他角色不是没有需求，而是打开频率和入口不同：

| Role | Portal usage | Product implication |
| --- | --- | --- |
| Group PIC | 高频，主动打开 | 首页必须服务 PIC synthesis，不服务泛浏览。 |
| Group Member | 主要通过 SPA | 不应该为成员做重 portal 首页。 |
| Peer Reviewer | 通过信号链接偶尔进入 | 只需要 signal comment，不需要完整工作台。 |
| Admin / PIC-as-admin | 低频 | 只放 settings。 |
| Upper-level PIC | 周期性 roll-up | P1，在单 Topic synthesis 成立后再展开。 |

### Current Mismatch

当前 UI 虽然默认是 `PIC Synthesis Desk`，但仍然在顶部显示 `Feedback` 和 `Outcomes` 这类 lens。它们在视觉上仍然会让产品像一个多功能 portal，而不是 PIC 的一个专用 desk。

### Recommendation

- 默认只保留一个主入口：`Synthesis Desk`。
- `Feedback Tracking` 和 `Outcomes` 不再像主导航；改成顶部右侧的小状态入口，或藏在 desk 内的 secondary drawer。
- Peer Reviewer 不需要独立页面，只需要从 signal link 进入 signal detail/comment 模式。
- Member 不需要 portal 首页；成员的完整闭环在 SPA。

## Round 2: First 10-Minute PIC Job Test

### Question

PIC 打开产品后的前 10 分钟，到底要完成什么？

### Finding

PIC 的前 10 分钟不是“浏览 source”，而是：

1. 看本周 synthesis 是否能交付。
2. 看哪些 section 缺失、弱证据、冲突。
3. 对 blocker 发 feedback 或接受/归档。
4. 推动 synthesis draft 接近可上卷/可交付。

### Current Mismatch

当前 center 有 synthesis overview，但主要区域仍然很快进入 selected source detail：summary、contributor、project、tabs、provenance、redaction、history。

这会把 PIC 拉回“逐条 review item”的心智，而不是“完成 synthesis draft”的心智。

### Recommendation

把 center 从 source detail 改成 output-first：

```txt
Center first viewport
  Synthesis Draft
  Section Coverage
  Selected blocker/source evidence
```

更具体地说：

- `TopicGroupWeeklySynthesis` 不应该只是 preview card，而应该是主工作对象。
- Section coverage 应该像 checklist / production board，而不是表格型 data grid。
- Source detail 应该是选中 section 后的 supporting evidence，不是中心主角。

## Round 3: Object Simplicity Test

### Question

PIC 需要理解哪些对象名？

### Finding

系统对象很多是必要的，但 UI 不应该暴露太多：

- `MergeProposal`
- `MemberReportPush`
- `DefaultSharedSignal`
- `TopicGroupWeeklySynthesis`
- `SignalComment`
- `FeedbackEvent`
- `MergeFeedback`
- `ActionProposal`
- `GroupContract`

这些对开发和数据合同是清楚的；但对 PIC 来说，产品语言应该更少：

```txt
Source
Section
Comment / Feedback
Outcome
```

### Current Mismatch

当前 UI 和文档中还有过多对象名会进入用户视野，例如 `TopicGroupWeeklySynthesis`、`FeedbackEvent`、`POST /merge-requests`、`GET /feedbacks`。

这些可以保留为 provenance / debug / implementation detail，但不该出现在默认 PIC 视图里。

### Recommendation

UI copy 做双层：

| Layer | Audience | Language |
| --- | --- | --- |
| User-facing | PIC / reviewer | Source, Section, Feedback, Outcome |
| Inspect/debug | Admin / developer / advanced PIC | MergeRequest, FeedbackEvent, route, cursor, API |

默认 UI 应隐藏技术合同，只在 `Sync details` 折叠区域展示。

## Round 4: Workflow Boundary Test

### Question

Portal 负责什么？SPA 负责什么？

### Finding

产品边界应该非常硬：

- Portal 负责 PIC synthesis、source review、signal-native comment、merge/outcome decision。
- SPA 负责成员本地 capture、push、pull feedback、LLM compile、archive。

如果 Portal 试图承载成员工作台，就会变成 group collaboration suite，复杂度失控。

### Current Mismatch

当前右侧 Context Rail 暴露了 SPA push/pull contract，这对验证产品概念有帮助，但对真实 PIC 过重。PIC 只需要知道：

```txt
This feedback will return to Mina's SPA under the original report section.
```

不需要默认看到：

```txt
POST /merge-requests
GET /feedbacks
targetLocalSignalId
cursor
```

### Recommendation

- 默认只显示 human-readable routing preview。
- 技术字段放到 collapsed `Sync details`。
- Member-facing flow 不在 portal 里展开，只显示状态：`Sent to SPA`, `Pulled`, `Compiled`, `Archived`。
- 下一轮 prototype 的重点是 stateful feedback loop，而不是更多 portal 页面。

## Round 5: V0 Scope Reduction Test

### Question

如果只能保留 V0 最小闭环，哪些必须留，哪些该降级？

### Finding

V0 必须验证的是：

> PIC 能否比 IM/文档更快地产生高质量 synthesis 和可执行 feedback？

所以 V0 第一屏只需要服务这个闭环。

### Keep / Simplify / Hide / Defer

| Current requirement/UI | Decision | Reason |
| --- | --- | --- |
| Topic Group selector | Keep | PIC 必须知道当前 scope。 |
| Week / template scope | Keep | synthesis 必须按周和模板组织。 |
| Push summary | Keep but compact | 只显示 blocker-level 状态。 |
| Source Rail | Simplify | 默认只显示 `Needs action`; 其他 source filters 次级化。 |
| Signals source group | Keep as filter | 不作为页面。 |
| Missing / late group | Merge into Needs action | PIC 不应先选择分类，应先处理 blocker。 |
| Child syntheses | Defer / conditional | 只有 roll-up mode 才出现。 |
| Synthesis Canvas | Strengthen | 它应该是主工作区，不是 preview。 |
| Weekly Template Coverage | Keep | 是周报模板 merge 的核心。 |
| Source detail tabs | Simplify | Summary/Evidence/Redaction/History 默认太多。 |
| Decision chips | Simplify | 默认显示 recommended primary action + More。 |
| Signal comment feedback | Keep | 是 V0 差异化核心。 |
| SPA push/pull contract | Hide by default | 技术细节过早。 |
| Feedback Tracking lens | Hide / secondary drawer | 有用但不该像主页面。 |
| Outcomes lens | Defer until stateful outcomes exist | 现在像空页面。 |
| Admin settings | Keep behind gear | 低频但必要。 |

## Recommended Simpler IA

### Current IA

```txt
Top Scope Bar
Secondary Lens Bar
PIC Synthesis Desk
  Source Rail: Weekly pushes / Signals / Missing-late / Child syntheses
  Synthesis Canvas
  Context Rail
Feedback Tracking
Outcomes
Admin
```

### Recommended Next IA

```txt
Top Scope Bar
  Topic Group / Week / Template / Push health / Settings

PIC Synthesis Desk
  Left: Needs Action
    Missing pushes
    Weak sections
    Conflicts
    New signals needing decision

  Center: Synthesis Draft
    Section readiness
    Draft output by template section
    Selected source evidence only when needed

  Right: Next Action
    Recommended action
    Signal comment feedback
    Outcome preview
    More decisions

Secondary drawers
  Feedback log
  Outcome log
  Sync details
```

## Revised V0 User Stories

### P0 Stories

| ID | Story | Acceptance focus |
| --- | --- | --- |
| US-V0-001 | As a Group PIC, I want to open the desk and immediately see whether this week's synthesis can be delivered, so that I know where to act first. | First viewport shows synthesis draft, readiness, and blockers. |
| US-V0-002 | As a Group PIC, I want weak/missing/conflicting sections surfaced as Needs Action, so that I do not browse all source material manually. | Needs Action defaults before all-source browsing. |
| US-V0-003 | As a Group PIC, I want to comment on a specific section or signal, so that feedback returns to the contributor with source context. | Feedback creation starts from selected source/section. |
| US-V0-004 | As a Group PIC, I want to accept a section into synthesis with provenance, so that accepted output can roll up safely. | Accepted output keeps source member/report/signal. |
| US-V0-005 | As a Group Member, I want feedback to appear under my original SPA signal, so that I can compile or archive locally. | Portal shows feedback delivery status, SPA owns compile. |
| US-V0-006 | As a PIC-as-admin, I want to configure route keys in settings, so that pushes resolve correctly without cluttering daily work. | Admin only via settings. |

### P1 Stories

| ID | Story | Reason to defer |
| --- | --- | --- |
| US-V0-007 | As a Peer Reviewer, I want to open a signal link and comment with domain context. | Useful after PIC source detail is stable. |
| US-V0-008 | As an Upper-level PIC, I want child syntheses as source inputs. | Useful after single Topic Group synthesis is proven. |
| US-V0-009 | As a PIC, I want an Outcomes log. | Useful after accept/action/contract states are real. |
| US-V0-010 | As a PIC, I want a Feedback log. | Useful after feedback is stateful. |

## Requirement Changes Recommended

### Add / Strengthen

- Default desk should be `Needs Action` first, not source category first.
- Synthesis draft should be the main center object, not a preview card.
- Context rail should show one recommended next action before showing all decision chips.
- Technical sync contract should be collapsed by default.
- Feedback and Outcomes should be drawers/logs until they contain real state transitions.

### Downgrade

- `Signals` from source group button to filter under Needs Action / All Sources.
- `Child syntheses` from always-visible source group to roll-up mode only.
- `Outcomes` from visible lens to deferred log until actions/contracts are stateful.
- Source detail tabs from always-visible tabs to progressive disclosure.

### Remove From First View

- `POST /merge-requests` and `GET /feedbacks` labels.
- `FeedbackEvent` terminology.
- Full nine decision chips.
- Empty or non-stateful outcome surface.
- Project selector if all active is the only available value.

## Next Prototype Goal

Recommended next RALPH goal:

```txt
Can a PIC open Merge Portal and see only:
1. What synthesis is being produced
2. What blocks it
3. The next action to unblock it
without reading technical object names or switching pages?
```

### Next Development Slice

1. Replace Source Rail source-group buttons with `Needs Action` default and small filters.
2. Make center `Synthesis Draft` the dominant panel.
3. Move selected source detail below or into an expandable supporting evidence panel.
4. Collapse SPA sync contract into `Sync details`.
5. Replace 9 decision chips with one recommended action plus `More actions`.
6. Hide `Outcomes` lens until there is stateful accepted output.
7. Keep Feedback log as secondary drawer, not top lens.

## Acceptance Criteria For The Next UI Cleanup

- Given the PIC opens the page, then the first visible center panel is the synthesis draft/readiness, not a selected source detail.
- Given there are weak/missing/conflicting sections, then the default left rail is `Needs Action`.
- Given a source/section is selected, then the right rail shows one recommended next action before advanced decision options.
- Given feedback will sync to SPA, then the default copy says who will receive it and where, not API names.
- Given the PIC needs technical trace, then route/cursor/API details are available only after opening `Sync details`.
- Given no real outcomes exist, then `Outcomes` is not a primary visible lens.
- Given roll-up is not active, then child syntheses are not shown as a default source group.

## Final Recommendation

The product direction should move from:

```txt
PIC Synthesis Desk + many visible mechanisms
```

to:

```txt
PIC Synthesis Desk + one visible next action
```

This is the key simplification. We should not add more product areas until the PIC can complete the weekly synthesis loop with minimal page switching and minimal object vocabulary.

