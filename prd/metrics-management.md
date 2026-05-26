---
artifact: prd
version: "1.0"
created: 2026-05-24
status: draft
---

# PRD: Metrics Management Product

## Overview

### Problem Statement

当前团队的核心经营指标主要散落在表格、报告、Topic 讨论和个人上下文里。指标名称、口径、SQL、当前值、权限、更新记录和层级关系没有一个独立可信的管理入口，导致团队很难形成统一的 metric-driven 工作方式。

Metrics Management 需要先于完整 Topic 模式落地。即使 Topic 还没有全员铺开，产品线也应该能先通过指标集、指标定义、权限和 API 建立稳定的指标驱动协作方式。

### Solution Summary

建设一个独立的一等产品模块 `Metrics Management`，用于管理：

- 指标：名字、自然语言口径、SQL 口径、值类型、当前值、Domain、读写权限。
- 指标更新：谁在什么时候通过什么来源更新了什么内容。
- 指标集：用 L1 / L2 / L3 层级组织指标，由指标集 admin 管理。
- 权限与 API：基于 email 分配权限，通过 Merge Portal 配置的 OAuth 登录态与 SSH-key-like access key 建设一条可复用的 metric data communication channel，让员工、Codex、Merge Portal 和未来 skill 安全读取或更新指标。

Metrics Management 与 Topic、Organization/Permission Management 是并列模块。Topic 和 Merge Portal 可以引用指标，但指标定义、值、权限、审计和 API 由 Metrics Management 独立拥有。

### Target Users

- Product line super admin：创建指标集、指定指标集 admin、管理产品线级权限。
- Metric Set admin：维护指标集层级、增加指标、调整 L1 / L2 / L3 关系。
- Domain PIC / metric owner：维护指标定义、SQL 口径、当前值、Domain 和权限。
- Reader / report owner：读取可信指标并用于报告、Topic、分析或决策。
- Agent / API consumer：Codex、Merge Portal 或内部 skill，通过 key-based API 读取或更新授权指标。

## Goals & Success Metrics

### Goals

1. 建立独立于 Topic 的指标管理模块，使产品线可以先运行指标驱动模式。
2. 让指标定义、当前值、层级、权限和更新历史有一个可信源。
3. 让指标集维护以结构优先方式完成：左侧选择指标集，中间维护 L1/L2/L3 树，右侧 Metric Meta Drawer 编辑指标定义和权限，避免一条一条跳转详情页。
4. 建立 Merge Portal OAuth 登录态 + email + device access key 的鉴权方式，为 Codex、Merge Portal 和未来 agent skill 提供可复用的 SSH-key authenticated metric read/write data channel。

### Success Metrics

| Metric | Current Baseline | Target | Timeline |
|--------|------------------|--------|----------|
| 指标集创建完成时间 | 依赖人工表格整理，无统一入口 | super admin 可在 10 分钟内创建指标集并指定 admin | V0 |
| 指标集维护效率 | 逐条编辑或散落表格 | admin 可在一个 tree + drawer 工作台完成 L1/L2/L3 调整、指标定义和权限维护 | V0 |
| 指标审计覆盖率 | 无统一审计 | 100% 定义、值、权限、层级写操作产生 Metric Update | V0 |
| 权限/API 安全覆盖 | 无统一指标 API 权限 | 100% API 请求通过 key scope + metric ACL 双重校验 | V0 |
| Demo 可体验度 | 无指标产品体验 | ShopeePay demo 指标集可浏览层级和定义、新增行、新建指标集、查看指标值、查看 Audit Log、管理 key | V0 |

### Non-Goals

- V0 不自动执行生产数仓 SQL。
- V0 不做 BI dashboard 或复杂图表分析作为主体验。
- V0 不依赖 Topic 才能创建或维护指标。
- V0 不支持超过 L3 的指标层级。
- V0 不实现复杂审批流；审计记录先于审批流。

## User Stories

| ID | User Story | Priority |
|----|------------|----------|
| US-1 | As a product line super admin, I want to create a Metric Set and assign admins so that a product line can operate with a shared metric model. | P0 |
| US-2 | As a Metric Set admin, I want to define Metric Set hierarchy and each metric row in the same table so that adding a row immediately creates a governed metric definition. | P0 |
| US-3 | As a metric owner, I want to define name, natural-language口径, SQL口径, value type, Domains, read-only ACL, and read/write ACL so that every metric is understandable and governed before values are edited. | P0 |
| US-3a | As an authorized metric owner, I want a separate Metric View page for current values so that value edits are permission-checked and not mixed into hierarchy definition. | P0 |
| US-4 | As a metric owner, I want every update to be recorded with actor, time, source, before/after, and reason so that metric changes are auditable. | P0 |
| US-5 | As an employee, I want to maintain my own email-bound access key so that agents or tools can access metrics under my identity and permissions. | P0 |
| US-6 | As Codex or Merge Portal, I want to call Metrics APIs with a scoped key so that I can read/update metrics without bypassing ACLs. | P0 |
| US-7 | As a Topic PIC, I want to reference metric ids or metric sets later so that Topic can use metrics while Metrics remains source of truth. | P1 |
| US-8 | As an employee or PIC, I want a focused view of the metrics I personally care about so that SPA helps me monitor my responsibilities without turning Metrics into a broad BI dashboard. | P1 |

## Scope

### In Scope

- Standalone Metrics Management module and first-level product entry.
- Same-page Metric Set and Metric definition editor.
- Metric Set list and A2 tree + Metric Meta Drawer editor.
- L1 / L2 / L3 hierarchy management.
- Metric definition fields: name, natural-language口径, SQL口径, value type, Domain, read-only ACL, read/write ACL.
- Separate Metric View page for current value reading and authorized direct editing.
- Personal Metric Focus / My Metrics layer that is a read-only viewer of the Merge Portal `metrics_list?accesskey=...` response.
- Metric value support for number, percent, string, compact display value such as `120K` / `3.5 million`, and currency-like display.
- Audit Log page for action metadata; before/after values are stored but hidden from normal UI.
- Product line super admin creates Metric Set and assigns Metric Set admin.
- Metric Set admin edits metric hierarchy and set membership.
- Email-based read/write permission assignment.
- SSH-key-like access key registry linked to email.
- Merge Portal `metrics_list?accesskey=...` read API as the first consumer of the SSH-key authenticated metric data channel. It resolves the configured device/user access key to an email principal and returns only metrics allowed by Metric Meta ownership/read ACL/write ACL.
- Reusable SSH-key authenticated metric read/write data channel for future Codex, Merge Portal, and skill access. My Metrics uses only the read path in the current branch scope.
- ShopeePay demo dataset reimported from the corrected table: business direction is descriptive context, L1 and L2 are metric hierarchy columns, and L3 is blank for V0.

### Out of Scope

- Production data warehouse execution.
- Automated metric refresh scheduling from SQL.
- Full approval workflow for metric changes.
- Organization-wide group/LDAP sync.
- Charting dashboard as primary experience.
- Broad BI dashboard exploration as the primary personal metric experience.
- Metric Q&A, chat-style metric answering, report wording generation, anomaly explanation, and broad analytical question answering for metrics in the current V0/My Metrics scope.
- Follow/unfollow, local favorite lists, local personal metric preferences, value editing, Metric Meta editing, access-key management, or any other write operation inside the current My Metrics viewer scope.
- Topic-owned metric setup or duplicated metric definitions in Topic.

### Future Considerations

- Automated SQL execution and freshness monitoring.
- Metric approval workflow for high-impact definition changes.
- Group/role-based ACLs beyond email.
- Metric anomaly detection and alerting.
- Topic and report views that embed metric values by reference.
- Skill packages such as `/metricsync` for agent-side metric operations.

## Solution Design

### Functional Requirements

#### Metric

- FR-1: The system must support a `Metric` object with id, key, name, natural-language口径, optional SQL口径, value type, current display value, optional raw value, Domains, read ACL, write ACL, status, created/updated metadata.
- FR-2: The system must support value types `number`, `percent`, `string`, `compact_number`, and `currency`.
- FR-3: The system must store display value separately from raw comparable value when raw value exists.
- FR-4: The system must allow one Metric to relate to one or more Domains.
- FR-5: The system must keep read-only permission and read/write permission separate. Read/write always implies read; read-only never implies write.
- FR-5a: Every active Metric must have at least one read/write email. Empty read-only ACL means product-line public-readable, but write ACL cannot be empty.

#### Metric Update

- FR-6: The system must create a `MetricUpdate` for every definition, SQL, value, permission, hierarchy, status, or metadata write.
- FR-7: Each MetricUpdate must record actor email, timestamp, source, update type, before/after payload, and reason when provided.
- FR-8: If an API/key is used, MetricUpdate must include key fingerprint.
- FR-9: Metric update history must be visible as an Audit Log and available through API.
- FR-9a: Audit Log UI must show action metadata such as metric, actor, source, time, type, and reason, but must not show before/after values by default.

#### Metric Set

- FR-10: The system must support a `MetricSet` with product line, key, name, description, admin emails, status, and audit metadata.
- FR-11: Product line super admin must be able to create Metric Sets.
- FR-12: Product line super admin must be able to assign one or more Metric Set admins.
- FR-13: Metric Set admin must be able to add existing metrics, create metrics in the set, remove metrics from the set, and edit set hierarchy.
- FR-14: The system must support L1 / L2 / L3 hierarchy only in V0.
- FR-15: The system must reject skipped levels, cycles, and hierarchy deeper than L3.

#### Metric Set Admin Workbench

- FR-16: Metrics must default to a Metric Set Admin workbench, not a documentation landing page.
- FR-17: The Metric Set editor must use the approved A2 `Tree + Metric Meta Drawer` layout so admins can maintain hierarchy and edit selected Metric metadata without losing context.
- FR-17a: The visible Metric Set hierarchy should expose only L1/L2/L3. Business Direction must not appear as a separate editable layer in the normal admin UI.
- FR-17b: The expanded Metric meta editor must only show Metric-owned base metadata: metric name, key, value type, associated Domains, read-only people, read/write people, natural-language definition, SQL definition, updated time, and row actions. Business direction must not be prefixed into `Metric.definition_text`.
- FR-17c: Metric Meta editing must not include Access Key creation/management or current-value editing.
- FR-17d: Save requirements and validation blockers should live inside the Metric Meta Drawer near the Save action, not as a separate generic status panel.
- FR-17e: The center hierarchy tree should show concise scan columns only: metric hierarchy, associated Domain summary, permission summary, and validity/status.
- FR-17f: The center hierarchy tree must not become a full spreadsheet. Long fields, ACL editing, SQL, natural-language definition, save, and delete belong in the Metric Meta Drawer.
- FR-18: The hierarchy tree must not include a current-value column or inline value editing; Metric Set editing belongs to hierarchy and definition management, while current values belong to Metric View.
- FR-19: The hierarchy tree must support adding L1 metrics and child metrics.
- FR-20: The hierarchy tree must support search/filter.
- FR-21: Each selected metric must expose explicit save and delete actions in the Metric Meta Drawer.
- FR-22: Row save must validate required fields: metric name, read/write ACL, valid hierarchy levels, and at least one configured Domain.
- FR-22a: Hierarchy validation must allow lower levels to be blank only after higher levels are present: L1 may stand alone; L2 requires L1; L3 requires both L1 and L2.
- FR-22b: Domain must be selected from the Product line Domain registry configured by Merge Portal / Organization setup, and multiple Domains must be stored as JSON.
- FR-22c: Metric and Metric Set deletion must require a confirmation dialog that explains risk and records an audit action.
- FR-22d: Creation flows must not displace the hierarchy table as the main work surface.

#### Permissions

- FR-23: Permission assignment must use employee email in V0.
- FR-24: Read ACL controls metric read access.
- FR-25: Write ACL controls value, definition, SQL, permission, and hierarchy changes.
- FR-26: Product line super admin privileges must not automatically bypass metric-level write audit.
- FR-27: Unauthorized users must not see write actions, and API writes must be rejected.
- FR-27a: API/MCP authorization must follow the same centralized rule document as the UI: `prd/metrics-permission-rules.md`.
- FR-27b: Metric View must show readable metrics only when the current email is in read-only ACL, read/write ACL, or the metric is public-readable.
- FR-27c: Direct page value editing must require read/write permission.

#### Access Keys And Metric Data Communication

- FR-28: The system must allow an employee to register an SSH-key-like or PAT-like access key tied to their email through the Merge Portal access-key configuration surface.
- FR-29: The server must store public key or fingerprint metadata only, not private key material.
- FR-30: Keys must support scopes such as `metric:read`, `metric:write`, `metric_set:read`, `metric_set:write`, and future `org:read`.
- FR-31: Keys must support revoke and last-used tracking.
- FR-32: API authentication must resolve a configured access key to an email principal. Merge Portal OAuth login state establishes the human session, while the access key identifies the configured device/user credential used by API consumers.
- FR-33: API authorization must pass both key scope and metric ACL; scope alone is not sufficient.
- FR-34: Codex, Merge Portal, and future skills must use the same API/auth path rather than private bypasses.
- FR-34a: MCP/API exposure should not require a dedicated preview drawer inside the Metric Meta editor. Agent builders should learn exact MCP/API usage from Docs and skill blueprints, while the product UI maintains Access Keys and Metric ACLs.
- FR-34b: Merge Portal must expose a permission-aware `metrics_list?accesskey=...` read API for My Metrics and integrations. The `accesskey` parameter should identify a configured device/user public-key reference, such as a key id or fingerprint, and must not require private SSH key material in the URL.
- FR-34c: `metrics_list` must follow the Git SSH-style public-key authentication pattern: the caller references a configured key, signs a canonical request/challenge with the matching private key, and Merge Portal verifies that signature with the registered public key before resolving the email principal. `accesskey` or fingerprint alone must not behave as a bearer token.
- FR-34d: `metrics_list` must resolve the verified key to an email principal, require `metric:read` scope, then filter returned metrics through Metric Meta ownership/read ACL/write ACL. A key with scope but no Metric Meta permission must return no unauthorized metrics.
- FR-34e: Merge Portal must own the `metrics_list` API boundary: it verifies the public key, resolves the email identity, performs the Metric Meta permission filtering, and returns the API response. SPA/My Metrics consumes this response and must not receive unauthorized rows for client-side filtering.
- FR-34f: `metrics_list` must return both readable metric details and Metric Set L1/L2/L3 composition suitable for display. The hierarchy should be assembled from Metric Set Items after permission filtering, preserving valid parent paths and omitting unauthorized or archived nodes.
- FR-34g: The access-key path is the foundation for metric data communication, not a My Metrics-only shortcut. It must support a common read/write request model: resolve key identity, verify scope, enforce Metric Meta permission, execute the read/write operation, and record audit metadata for writes.
- FR-34h: Future metric write operations through this channel must require `metric:write`, Metric Meta write permission, explicit reason/source context, and MetricUpdate audit logging. My Metrics viewer must not expose those write operations in the current branch scope.
- FR-34i: The request signature must cover method, path, sorted query params, body hash, timestamp, and nonce. Merge Portal must reject missing signatures, invalid signatures, stale timestamps, replayed nonces, revoked keys, expired keys, and keys without the required scope.
- FR-34j: Real SSH private key material must never be sent to or stored by Merge Portal, SPA, browser local storage, request URL, or request body. The private key remains on the user's device/agent runtime and is used only for signing.
- FR-34k: SPA Settings must include a configurable Merge Portal domain/origin for launch readiness. The default value is the local Merge Portal development host, and My Metrics must derive `metrics_list` from this setting unless a developer environment override is explicitly set.

#### Personal Metric Focus / My Metrics

- FR-35: Metric View should evolve into a `My Metrics`-style focused read layer whose current scope is only to display metrics returned by Merge Portal `metrics_list?accesskey=...`.
- FR-36: My Metrics must not create local follow/unfollow state, favorite lists, or personal metric preference writes. The visible list comes from the API response and the Metric Meta permission model.
- FR-37: A My Metrics card or row should expose the metric name, current display value, value type, freshness/update time, owner or write ACL summary, Domain, definition shortcut, and last update reason when available.
- FR-38: My Metrics must stay permission-aware. It may show only metrics readable by the current session or access-key principal and must preserve the same ACL behavior as Metric View and Metrics APIs.
- FR-39: The current My Metrics scope must not introduce Metric Q&A, chat-style metric answering, report wording generation, anomaly explanation, or broad BI question answering.
- FR-40: My Metrics should load its default metric list through Merge Portal `metrics_list?accesskey=...`, then provide a clear read-only view with freshness, last update reason, ownership/write ACL summary, Domain context, and links into canonical metric detail.
- FR-41: My Metrics must not perform value updates, Metric Meta edits, follow/unfollow writes, access-key writes, or any other write operation in the current viewer scope.

### User Experience

The first screen of Metrics Management must look and behave like an operational product workspace, not documentation.

Primary surfaces:

- `Metric Sets`: default entry; A2 workbench with left Metric Set selector, center L1/L2/L3 tree, and right Metric Meta Drawer.
- `Metric View` / `My Metrics`: permission-aware read-only viewer for the `metrics_list?accesskey=...` response in the current branch scope.
- Merge Portal `metrics_list?accesskey=...`: first read operation on the SSH-key authenticated metric data channel, backed by Metrics Management source-of-truth data and Metric Meta ACLs.
- Merge Portal domain/origin setting: low-frequency Settings field that controls which Portal host My Metrics and pair APIs call, with local host as the development default.
- `Access Keys`: employee-owned key management for API/agent access.
- `Audit Log`: update action history for manual, API, MCP, and agent-skill changes.
- Future `Admin`: shared organization management for product line, Domain, admin, PIC, and role setup.

Key UX decisions:

- The hierarchy tree is the primary surface.
- Business Direction is not a normal editable UI layer; the user-facing hierarchy is L1/L2/L3.
- Create Metric Set and add metric row are compact toolbar actions.
- Metric Meta should be a focused drawer and should not repeat editable hierarchy fields or include Access Key management.
- Users should always see whether they are editing an owned/administered set and whether changes are saved.

### Testing Requirements

- Permission tests must create their own metrics, Metric Sets, access keys, and ACLs, then clean up via temp databases.
- Tests must cover read-only ACL, read/write ACL, empty read ACL as public-readable, key scope denial, key scope plus ACL success, and key scope without ACL denial.
- Tests must cover field validation for missing read/write ACL, missing Domain, invalid Domain, and invalid L1/L2/L3 relationships.
- Tests must cover value update success, metric delete/archive, Metric Set delete/archive, and generated Audit Log records.

### Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| User creates L3 without L2 parent | Block save and show validation. |
| User creates hierarchy cycle | Block save and identify invalid row. |
| User edits value to a display string such as `3.5 million` | Accept as display value; raw value can remain empty or separate. |
| User lacks write ACL | Hide/disable edit controls and reject API writes. |
| Key has `metric:write` but email lacks metric write ACL | Reject write. |
| Key is revoked | Reject all API requests immediately. |
| Same metric appears in multiple Metric Sets | Metric definition/value remains canonical; set placement is separate. |
| SQL口径 changes but current value is unchanged | Create MetricUpdate for definition/SQL update only. |

## Technical Considerations

### Constraints

- Metrics must be isolated from Topic implementation. Topic may reference metric ids but must not own metric definitions or values.
- Product line, Domain, email identity, super admin, admin, and PIC should converge toward shared Organization/Permission contracts.
- V0 should support local demo and API usage without requiring production data warehouse connectivity.
- UI and API contracts should remain JSON-compatible for future Wails + Go backend direction.

### Integration Points

- Merge Portal: read Metric Sets and metric details for report/topic surfaces.
- Codex / agent skills: use the same SSH-key authenticated metric data channel for future read/write operations.
- Organization/Permission Management: shared product line, Domain, admin, PIC, email identity, key ownership.
- Future Topic: store metric references only; fetch canonical metric data from Metrics API.

### Data Requirements

Core tables or entities:

- `metrics`
- `metric_updates`
- `metric_sets`
- `metric_set_items`
- `metric_access_keys`
- shared `product_lines`
- shared `domains`
- future shared `principals` / `roles`

API capabilities:

- List visible Metric Sets.
- Read Metric Set tree.
- Create/update/archive Metric Set.
- Create/update/archive Metric.
- Reorder/reparent Metric Set Items.
- Read Metric detail/current value.
- Update Metric value.
- Read Metric Update history.
- Register/list/revoke Access Keys.

## Dependencies & Risks

### Dependencies

| Dependency | Owner | Status | Impact if Delayed |
|------------|-------|--------|-------------------|
| Product line and Domain model | Merge Portal / Organization module | Partially available | Metrics cannot share admin and Domain concepts cleanly. |
| Email identity source | Organization module | V0 can use manual email | Permission assignment may remain manual. |
| Access key verification design | Engineering | Decision locked for this branch | Use SSH public-key signed requests; do not treat fingerprints as bearer tokens. |
| ShopeePay demo dataset | Product / Metrics admin | Available as user-provided hierarchy | Trial experience weak without realistic data. |

### Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| UI drifts back into documentation instead of product workspace | Medium | High | Make Metric Set table the default route and add tests for editable table actions. |
| Permission model becomes duplicated across Metrics and Topic | Medium | High | Extract Product line/Domain/email/admin primitives into shared organization contracts. |
| Value typing becomes too rigid | Medium | Medium | Store display value and optional raw value; do not force all metrics into numbers. |
| API key scope is mistaken for full authorization | Medium | High | Enforce key scope plus Metric Meta ACL in every metric data-channel handler, including Merge Portal `metrics_list` and future writes. |
| Metric definitions are copied into Topic/report data | Medium | High | Require references by metric id/key and API read-through. |
| Personal Metrics drifts into generic dashboarding | Medium | Medium | Default to the API-returned metric list, freshness, ownership, last update reason, and links to canonical metric detail rather than broad chart exploration or Metric Q&A. |

## Timeline & Milestones

| Milestone | Description | Target Date |
|-----------|-------------|-------------|
| M1 PRD and model lock | Align on Metric, MetricUpdate, MetricSet, MetricSetItem, ACL, and key auth model. | 2026-05-24 |
| M2 V0 local product experience | Metric Sets, A2 tree + drawer editor, Metric View, Access Keys, Audit Log, ShopeePay demo dataset. | V0 |
| M3 API and auth hardening | Key registration/revoke, scoped API auth, ACL enforcement, audit coverage. | V0+ |
| M4 Merge Portal integration | Merge Portal reads metric references and Metric Sets through API. | V1 |
| M5 Organization module extraction | Product line, Domain, admin, PIC, email identity, permissions become shared. | V1 |

## Open Questions

- [x] Access key should use SSH public-key signing, PAT-style bearer token, or support both? Owner: Engineering. Decision: use SSH public-key signed requests for `metrics_list`; PAT-style bearer tokens are not part of the current My Metrics branch.
- [ ] Should Metric Set admin inherit write access to all metrics in the set, or only set hierarchy plus default permissions? Owner: Product.
- [ ] Can one metric appear in multiple Metric Sets in V0, or should V0 enforce single primary set for simplicity? Owner: Product.
- [ ] What exact Domain source of truth should Metrics use before Organization/Permission Management is fully extracted? Owner: Product/Engineering.
- [ ] Should value update require a reason in V0, or only for API/agent writes? Owner: Product.

## Appendix

### Related Documents

- `prd/requirements.md`
- `prd/change-log.md`
- `Merge-Portal/docs/metrics-management-guide.md`
- `Merge-Portal/docs/skill-metricsync.md`

### Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.12 | 2026-05-26 | Codex | Corrected the implementation direction after review: Merge Portal owns `metrics_list`, `accesskey` is only a public-key reference, requests must be SSH-signed like Git SSH authentication, Portal verifies the public key to resolve email, filters Metric Meta permissions, and returns L1/L2/L3 Metric Set composition. |
| 1.11 | 2026-05-26 | Codex | Reframed `metrics_list` as the first read operation on a reusable SSH-key authenticated metric data communication channel. The current My Metrics UI remains read-only, while the auth/channel foundation must support future metric read/write operations with scope, Metric Meta permission, and audit logging. |
| 1.10 | 2026-05-26 | Codex | Added the Merge Portal `metrics_list?accesskey=...` direction for My Metrics: OAuth login state and configured SSH-like device/user key resolve identity, while Metric Meta owner/read/write ACL decides which metrics are returned. |
| 1.9 | 2026-05-26 | Codex | Superseded the Metric Q&A direction for the current V0/My Metrics scope. Later revisions narrow this branch to a read-only `metrics_list` viewer and SSH-key authenticated metric data-channel foundation. |
| 1.8 | 2026-05-26 | Codex | Added Personal Metric Focus / My Metrics direction: metric reading should prioritize personally followed metrics, and SPA should answer permission-aware questions about status, changes, risks, report angles, owners, definitions, and next actions without becoming a broad BI dashboard. |
| 1.7 | 2026-05-26 | Codex | Approved the A2 Tree + Metric Meta Drawer product design: left Metric Set selector, center L1/L2/L3 hierarchy tree, right Metric Meta Drawer, independent Access Keys, separate Metric View, and Audit Log without before/after value display. |
| 1.6 | 2026-05-25 | Codex | Implemented the SPA renderer workbench boundary and connected UI actor email to Metrics API permission headers so real Metric Set reads/writes follow the same session identity rule as the backend policy. |
| 1.5 | 2026-05-25 | Codex | Added the approved Metric Set Admin workbench direction: Metrics defaults to a workbench for admins, normal hierarchy UI exposes only L1/L2/L3, Metric Meta excludes current values and Access Key management, and MCP/API uses access-key identity plus Metric people-list permission rather than a UI preview drawer. |
| 1.4 | 2026-05-25 | Codex | Corrected the Metric meta card boundary: hierarchy fields and business direction remain Metric Set context, while the expanded Metric card focuses on Metric-owned metadata only; business direction no longer belongs inside definition text. |
| 1.3 | 2026-05-24 | Codex | Added same-page Metric Set plus metric definition requirements, separate Metric View for current values, read-only/read-write ACL columns, row save/delete validation, Metric Set delete confirmation, centralized permission-rule doc, Audit Log visibility boundary, and permission/audit test requirements. |
| 1.1 | 2026-05-24 | Codex | Started implementation RALPH loop for access-key auth: key requests resolve to email principal, enforce scope plus metric ACL for metric reads/writes and Metric Set tree reads, and stamp API writes with key fingerprint in MetricUpdate. |
| 1.2 | 2026-05-24 | Codex | Corrected ShopeePay dataset import semantics: delete old Metric/Metric Set data, treat the first source column as business direction, the second as L1 metric, the third as L2 metric, and keep L3 blank. |
| 1.0 | 2026-05-24 | Codex | Converted user requirements into deliver-prd format with scope, stories, functional requirements, API/auth, risks, and milestones. |
