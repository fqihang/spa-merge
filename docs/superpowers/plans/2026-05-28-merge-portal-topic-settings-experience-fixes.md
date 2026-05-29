# Merge Portal Topic Settings Experience Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rework Merge Portal Topic Settings so it follows the real setup workflow from Domain/parent selection to basic info, metrics, templates, people contributors, and read-only subtopic contributors.

**Architecture:** Keep the V0 prototype local-first, but move rule-heavy Topic setup behavior into pure helpers in `Merge-Portal/src/topic-model.ts` so UI changes are testable without browser state. Keep shell/native code untouched. Update `Merge-Portal/src/App.tsx` only where the current Topic settings form is rendered, and keep i18n/CSS changes scoped to the existing Merge Portal app.

**Tech Stack:** React 19, TypeScript, Vite, Vitest/jsdom through `Merge-Portal/scripts/prototype-smoke.mjs`, existing Merge Portal localStorage fixture model, existing Metric list/channel helpers.

---

## Source Spec

Source: `/Users/qihang.feng/Documents/Topic设置 体验测试.pdf`

Required corrections extracted from the PDF:

- Remove the top Topic setup stage strip because it reads like documentation instead of product UI.
- Make the setup order explicit in the form itself:
  1. Select Domain and Parent Topic first.
  2. Configure basic Topic info: name, readable unique id, live full route-key preview, description.
  3. Associate optional Metrics using an email-authenticated Metric list adapted from the existing SSH access-key Metric list model.
  4. Configure report templates: imported doc or recommended template; at least one PIC output template by default; named member templates.
  5. Configure contributors.
- Domain selector should show Domains where the logged-in user is PIC; super admin can see all Domains.
- Parent Topic options should update after Domain selection and only include valid parent candidates in that Domain.
- Topic id conflicts should show before save and block save.
- Subtopic must not be editable as a normal contributor role. People contributor roles are only `pic` and `member`.
- Subtopics are created by creating a Topic and selecting a parent Topic. Parent/child relationship must update both the child `parentKey` and the parent subtopic contributor mapping.
- Deleting a subtopic mapping needs a dedicated action that clears the child Topic parent relationship and removes the parent-side subtopic contributor mapping through one model operation.
- Split contributors into two UI tables:
  - People contributors table: member/PIC configuration.
  - Subtopics table: read-only subtopic name, PIC, route key, and remove action. Hide it when empty.

## File Structure

- Modify: `Merge-Portal/src/topic-model.ts`
  - Add pure helpers for route-key preview, contributor partitioning, and subtopic detachment.
- Modify: `Merge-Portal/src/topic-model.test.ts`
  - Cover route preview, people/subtopic split, and subtopic detach behavior.
- Modify: `Merge-Portal/src/App.tsx`
  - Reorder Topic Settings sections, remove the stage strip, pass actor email into Topic admin, filter Domains, add route preview, add metric selector, split contributor tables.
- Modify: `Merge-Portal/src/App.test.tsx`
  - Add jsdom/user-event coverage for the new Topic setup sequence and subtopic contributor restrictions.
- Modify: `Merge-Portal/src/i18n.ts`
  - Add English, Chinese, and Indonesian copy for the new field labels, notices, route preview, metric picker, and subtopic table.
- Modify: `Merge-Portal/src/styles.css`
  - Replace the current long-form Topic setup visual treatment with compact setup sections and separate people/subtopic tables.
- Modify: `prd/requirements.md`
  - Record the Topic Settings correction as product requirements.
- Modify: `prd/change-log.md`
  - Record the experience-test-driven Topic Settings correction.

## Task 1: Add Topic Setup Pure Helpers

**Files:**
- Modify: `Merge-Portal/src/topic-model.ts`
- Modify: `Merge-Portal/src/topic-model.test.ts`

- [ ] **Step 1: Write failing helper tests**

Add these tests inside `describe("Topic model helpers", () => { ... })` in `Merge-Portal/src/topic-model.test.ts`:

```ts
it("builds a live Topic route-key namespace preview from the readable Topic id", () => {
  expect(topicRouteKeyPreview("payment-processing.retry-quality")).toBe(
    "merge-t-payment-processing-retry-quality-<contributor-key>"
  );
  expect(topicRouteKeyPreview("retry quality")).toBe("merge-t-retry-quality-retry-quality-<contributor-key>");
  expect(topicRouteKeyPreview("")).toBe("");
});

it("splits people contributors from read-only subtopic contributors", () => {
  const synced = syncSubtopicContributors(hierarchyFixture);
  const parent = synced.find((group) => group.key === "payment-processing");

  expect(parent).toBeTruthy();
  expect(peopleContributors(parent!.contributors).map((contributor) => contributor.role)).toEqual(["pic"]);
  expect(subtopicContributors(parent!.contributors).map((contributor) => contributor.topicKey)).toEqual([
    "payment-processing.risk",
    "payment-processing.settlement"
  ]);
});

it("detaches a subtopic by clearing child parentKey and resyncing parent contributors", () => {
  const detached = detachSubtopicFromParent(hierarchyFixture, "payment-processing.risk");
  const risk = detached.find((group) => group.key === "payment-processing.risk");
  const payment = detached.find((group) => group.key === "payment-processing");

  expect(risk?.parentKey).toBeUndefined();
  expect(risk?.mergeTargetKey).toBeUndefined();
  expect(risk?.level).toBe("L1");
  expect(payment?.contributors.some((contributor) => contributor.topicKey === "payment-processing.risk")).toBe(false);
});
```

- [ ] **Step 2: Run tests to confirm failure**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance/Merge-Portal
npx vitest run src/topic-model.test.ts --config vitest.config.ts
```

Expected: FAIL because `topicRouteKeyPreview`, `peopleContributors`, `subtopicContributors`, and `detachSubtopicFromParent` are not exported.

- [ ] **Step 3: Implement helpers**

Add this code to `Merge-Portal/src/topic-model.ts` after `contributorRouteKey`:

```ts
export function topicRouteKeyPreview(topicKey: string): string {
  const normalizedTopicKey = normalizeTopicGroupKey(topicKey);
  if (!normalizedTopicKey) return "";
  const topicParts = normalizedTopicKey
    .split(".")
    .map((part) => normalizeContributorKey(part))
    .filter(Boolean);
  if (topicParts.length === 1) topicParts.push(topicParts[0]);
  return `merge-t-${topicParts.join("-")}-<contributor-key>`;
}

export function peopleContributors(contributors: TopicContributor[]): TopicContributor[] {
  return contributors.filter((contributor) => contributor.role === "pic" || contributor.role === "member");
}

export function subtopicContributors(contributors: TopicContributor[]): TopicContributor[] {
  return contributors.filter((contributor) => contributor.role === "subtopic");
}

export function detachSubtopicFromParent(groups: TopicGroup[], subtopicKey: string): TopicGroup[] {
  const normalizedSubtopicKey = normalizeTopicGroupKey(subtopicKey);
  const detached = groups.map((group) =>
    group.key === normalizedSubtopicKey
      ? {
          ...group,
          parentKey: undefined,
          mergeTargetKey: undefined
        }
      : group
  );
  return syncSubtopicContributors(recalculateTopicLevels(detached));
}
```

Update the import in `Merge-Portal/src/topic-model.test.ts` to include the new exports:

```ts
import {
  contributorRouteKey,
  createDefaultTopicReportTemplateFamily,
  createMemberRoleReportTemplate,
  defaultPicMergePrompt,
  detachSubtopicFromParent,
  getTopicReportTemplateFamily,
  normalizeContributorKey,
  normalizeTemplateRoleKey,
  normalizeTopicGroupKey,
  parseTopicReportTemplate,
  peopleContributors,
  resolveContributorReportTemplateBinding,
  subtopicContributors,
  syncSubtopicContributors,
  topicRouteKeyPreview,
  validateParentChange
} from "./topic-model";
```

- [ ] **Step 4: Run tests to verify pass**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance/Merge-Portal
npx vitest run src/topic-model.test.ts --config vitest.config.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance
git add Merge-Portal/src/topic-model.ts Merge-Portal/src/topic-model.test.ts
git commit -m "fix: add topic settings model helpers"
```

## Task 2: Reorder Topic Settings and Remove the Stage Strip

**Files:**
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/i18n.ts`
- Modify: `Merge-Portal/src/styles.css`

- [ ] **Step 1: Write failing UI tests for setup order and route preview**

Add this test to `Merge-Portal/src/App.test.tsx` near the existing Topic setup tests:

```tsx
it("shows Topic setup in product order with Domain and parent before basic info", async () => {
  const { user } = renderPortal();

  await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
  await user.click(getTopicSelectButton(/Payment Processing/));
  await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));

  expect(screen.queryByLabelText("Topic setup sequence")).not.toBeInTheDocument();
  const setupHeadings = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
  expect(setupHeadings).toEqual(
    expect.arrayContaining([
      "0. Scope",
      "1. Basic information",
      "2. Metrics",
      "3. Report templates",
      "4. People contributors"
    ])
  );
  expect(setupHeadings.indexOf("0. Scope")).toBeLessThan(setupHeadings.indexOf("1. Basic information"));
  expect(getAdminTextInput("Topic ID key")).toHaveValue("payment-processing.new-topic");
  expect(screen.getByLabelText("Topic route key preview")).toHaveValue(
    "merge-t-payment-processing-new-topic-<contributor-key>"
  );

  await user.clear(getAdminTextInput("Topic ID key"));
  await user.type(getAdminTextInput("Topic ID key"), "payment-processing");
  expect(screen.getByText("This Topic ID already exists and must be changed before saving.")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Save Topic settings" }));
  expect(screen.getByText("Key must be unique")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance/Merge-Portal
npx vitest run src/App.test.tsx --config vitest.config.ts
```

Expected: FAIL because the old stage strip exists and the new section headings/route preview are missing.

- [ ] **Step 3: Update imports and derived values in `App.tsx`**

Add these imports from `./topic-model` in `Merge-Portal/src/App.tsx`:

```ts
import {
  contributorRouteKey,
  createMemberRoleReportTemplate,
  detachSubtopicFromParent,
  getTopicReportTemplateFamily,
  normalizeContributorKey,
  normalizeTemplateRoleKey,
  normalizeTopicGroupKey,
  parseTopicReportTemplate,
  peopleContributors,
  subtopicContributors,
  syncSubtopicContributors,
  topicRouteKeyPreview,
  validateParentChange
} from "./topic-model";
```

Pass the logged-in email into `TopicGroupAdmin` where it is rendered:

```tsx
<TopicGroupAdmin
  actorEmail={authUser.email}
  groups={productLineTopicGroups}
  initialSelectedKey={selectedTopicKey}
  launchToken={adminLaunch.token}
  mode={surface === "superAdmin" ? "superAdmin" : "topicSetup"}
  onGroupsChange={updateProductLineTopicGroups}
  onSelectedKeyChange={chooseTopicGroup}
  openDetailOnLaunch={adminLaunch.detailOpen}
  productLine={currentProductLine}
  productLines={productLines}
  t={t}
/>
```

Extend the `TopicGroupAdmin` signature:

```tsx
function TopicGroupAdmin({
  actorEmail,
  groups,
  initialSelectedKey,
  launchToken,
  mode,
  onGroupsChange,
  onSelectedKeyChange,
  openDetailOnLaunch = false,
  productLine,
  productLines: configuredProductLines,
  t
}: {
  actorEmail: string;
  groups: TopicGroup[];
  initialSelectedKey?: string;
  launchToken?: number;
  mode: "topicSetup" | "superAdmin";
  onGroupsChange: Dispatch<SetStateAction<TopicGroup[]>>;
  onSelectedKeyChange: (key: string) => void;
  openDetailOnLaunch?: boolean;
  productLine: ProductLine;
  productLines: ProductLine[];
  t: TFunction;
}) {
```

Inside `TopicGroupAdmin`, add these derived values after `domainGroups`:

```tsx
const normalizedActorEmail = actorEmail.trim().toLowerCase();
const actorVisibleDomains = useMemo(
  () =>
    isSuperAdmin
      ? domainGroups
      : domainGroups.filter((domain) =>
          domain.contributors.some(
            (contributor) =>
              contributor.role === "pic" &&
              contributor.email?.trim().toLowerCase() === normalizedActorEmail
          )
        ),
  [domainGroups, isSuperAdmin, normalizedActorEmail]
);
const parentTopicOptions = useMemo(
  () =>
    sortTopicGroups(
      groups.filter(
        (group) =>
          group.level !== "L1" &&
          group.id !== selectedGroup?.id &&
          domainKeyForGroup(group, groups) === draft.domainKey
      )
    ),
  [draft.domainKey, groups, selectedGroup?.id]
);
const draftTopicRoutePreview = topicRouteKeyPreview(draft.key);
const draftKeyConflict = Boolean(
  normalizeTopicGroupKey(draft.key) &&
    groups.some((group) => group.id !== selectedGroup?.id && group.key === normalizeTopicGroupKey(draft.key))
);
```

- [ ] **Step 4: Replace the Topic setup hero and definition card**

In `Merge-Portal/src/App.tsx`, remove the `<div className="topic-setup-hero">...</div>` block and replace the current definition card with these two cards:

```tsx
<section className="topic-settings-card topic-scope-card">
  <div className="topic-settings-card-head">
    <div>
      <h3>{t("topicSetup.scope.title")}</h3>
      <p>{t("topicSetup.scope.description")}</p>
    </div>
  </div>
  <div className="topic-form-grid">
    <label>
      <span>{t("admin.form.domain")}</span>
      <select aria-label={t("admin.form.domain")} onChange={(e) => updateDraftDomain(e.target.value)} value={draft.domainKey}>
        {actorVisibleDomains.map((domain) => (
          <option key={domain.key} value={domain.key}>{domain.name}</option>
        ))}
      </select>
    </label>
    <div className="topic-form-field parent-topic-field">
      <span>{t("admin.form.parent")}</span>
      <ParentTopicPicker
        domainKey={draft.domainKey}
        groups={parentTopicOptions}
        onChange={(parentKey) => setDraft({ ...draft, parentKey, mergeTargetKey: parentKey || draft.domainKey })}
        selectedTopicId={selectedGroup.id}
        t={t}
        value={draft.parentKey}
      />
    </div>
  </div>
</section>

<section className="topic-settings-card topic-basic-card">
  <div className="topic-settings-card-head">
    <div>
      <h3>{t("topicSetup.basic.title")}</h3>
      <p>{t("topicSetup.basic.description")}</p>
    </div>
  </div>
  <div className="topic-form-grid">
    <label>
      <span>{t("admin.form.name")}</span>
      <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
    </label>
    <label>
      <span>{t("admin.form.topicIdKey")}</span>
      <input value={draft.key} onChange={(e) => setDraft({ ...draft, key: e.target.value })} />
      {draftKeyConflict && <em className="field-error">{t("topicSetup.key.conflict")}</em>}
    </label>
    <label className="topic-route-preview-field">
      <span>{t("topicSetup.routePreview.label")}</span>
      <input aria-label={t("topicSetup.routePreview.label")} readOnly value={draftTopicRoutePreview} />
    </label>
    <label className="topic-description-field">
      <span>{t("admin.form.description")}</span>
      <textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
    </label>
  </div>
</section>
```

- [ ] **Step 5: Add i18n copy**

Add these English keys to the first dictionary in `Merge-Portal/src/i18n.ts`:

```ts
"topicSetup.scope.title": "0. Scope",
"topicSetup.scope.description": "Choose the Domain first, then choose the parent Topic inside that Domain.",
"topicSetup.basic.title": "1. Basic information",
"topicSetup.basic.description": "Set the human-readable name, stable Topic ID, route-key namespace, and short operating description.",
"topicSetup.routePreview.label": "Topic route key preview",
"topicSetup.key.conflict": "This Topic ID already exists and must be changed before saving.",
```

Add these Chinese keys to the Chinese dictionary:

```ts
"topicSetup.scope.title": "0. 范围",
"topicSetup.scope.description": "先选择 Domain，再在这个 Domain 内选择父级 Topic。",
"topicSetup.basic.title": "1. 基本信息",
"topicSetup.basic.description": "设置可读名称、稳定 Topic ID、route key 预览和简短说明。",
"topicSetup.routePreview.label": "Topic route key 预览",
"topicSetup.key.conflict": "这个 Topic ID 已经存在，保存前必须修改。",
```

Add these Indonesian keys to the Indonesian dictionary:

```ts
"topicSetup.scope.title": "0. Cakupan",
"topicSetup.scope.description": "Pilih Domain terlebih dahulu, lalu pilih Topic induk di dalam Domain tersebut.",
"topicSetup.basic.title": "1. Informasi dasar",
"topicSetup.basic.description": "Atur nama, Topic ID stabil, pratinjau route key, dan deskripsi singkat.",
"topicSetup.routePreview.label": "Pratinjau route key Topic",
"topicSetup.key.conflict": "Topic ID ini sudah ada dan harus diubah sebelum disimpan.",
```

- [ ] **Step 6: Add CSS for new field states**

Add this CSS near the Topic settings styles in `Merge-Portal/src/styles.css`:

```css
.topic-scope-card,
.topic-basic-card {
  border-left: 4px solid #0f766e;
}

.topic-route-preview-field input[readonly] {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  background: #f8fafc;
  color: #334155;
}

.field-error {
  display: block;
  margin-top: 6px;
  color: #b91c1c;
  font-size: 12px;
  font-style: normal;
  font-weight: 700;
}
```

- [ ] **Step 7: Run tests**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance/Merge-Portal
npx vitest run src/App.test.tsx src/i18n.test.ts --config vitest.config.ts
```

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance
git add Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/styles.css
git commit -m "fix: reorder merge portal topic settings"
```

## Task 3: Replace Free-Text Metrics With Email-Scoped Metric Selection

**Files:**
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/i18n.ts`
- Modify: `Merge-Portal/src/styles.css`

- [ ] **Step 1: Write failing Metric picker test**

Add this test to `Merge-Portal/src/App.test.tsx`:

```tsx
it("lets Topic setup associate readable Metrics instead of free-text metric names", async () => {
  const { user } = renderPortal();

  await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
  await user.click(getTopicSelectButton(/Payment Processing/));
  await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));

  expect(screen.getByRole("heading", { level: 3, name: "2. Metrics" })).toBeInTheDocument();
  expect(screen.queryByLabelText("Metrics")).not.toBeInTheDocument();
  const mauMetric = screen.getByRole("checkbox", { name: /MAU/ });
  await user.click(mauMetric);
  await user.click(screen.getByRole("button", { name: "Save Topic settings" }));

  await user.click(screen.getByRole("button", { name: "Back to Topic Group list" }));
  await user.click(getTopicSelectButton(/New Topic/));
  expect(screen.getByRole("checkbox", { name: /MAU/ })).toBeChecked();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance/Merge-Portal
npx vitest run src/App.test.tsx --config vitest.config.ts
```

Expected: FAIL because the UI still uses a free-text Metrics input.

- [ ] **Step 3: Add derived readable metric options**

Inside `TopicGroupAdmin`, add this derived list after `draftKeyConflict`:

```tsx
const readableMetricRows = demoMetricRows.filter(
  (row) =>
    row.productLineKey === productLine.name &&
    row.status === "active" &&
    metricRowCanRead(row, actorEmail)
);
const selectedMetricKeys = new Set(draft.metricsText.split(/[,，\n]/).map((item) => item.trim()).filter(Boolean));
```

Add a toggle function near the other draft update helpers:

```tsx
function toggleDraftMetric(metricKey: string) {
  setDraft((current) => {
    const currentMetrics = current.metricsText.split(/[,，\n]/).map((item) => item.trim()).filter(Boolean);
    const exists = currentMetrics.includes(metricKey);
    const nextMetrics = exists
      ? currentMetrics.filter((item) => item !== metricKey)
      : [...currentMetrics, metricKey];
    return { ...current, metricsText: nextMetrics.join(", ") };
  });
}
```

Replace the free-text Metrics label with this section after the basic card:

```tsx
<section className="topic-settings-card topic-metrics-card">
  <div className="topic-settings-card-head">
    <div>
      <h3>{t("topicSetup.metrics.title")}</h3>
      <p>{t("topicSetup.metrics.description")}</p>
    </div>
  </div>
  <div className="topic-metric-picker" aria-label={t("topicSetup.metrics.aria")}>
    {readableMetricRows.map((row) => {
      const metricKey = metricRowKey(row);
      return (
        <label className="topic-metric-option" key={row.id}>
          <input
            checked={selectedMetricKeys.has(metricKey)}
            onChange={() => toggleDraftMetric(metricKey)}
            type="checkbox"
          />
          <span>
            <strong>{metricRowDisplayName(row)}</strong>
            <small>{row.domain} · {row.currentValue || t("metrics.values.empty")}</small>
          </span>
        </label>
      );
    })}
    {readableMetricRows.length === 0 && (
      <div className="empty-inline">{t("topicSetup.metrics.empty")}</div>
    )}
  </div>
</section>
```

- [ ] **Step 4: Add i18n copy**

Add English:

```ts
"topicSetup.metrics.title": "2. Metrics",
"topicSetup.metrics.description": "Optionally attach Metrics that the logged-in user can read.",
"topicSetup.metrics.aria": "Readable Metrics",
"topicSetup.metrics.empty": "No readable Metrics for this account yet.",
```

Add Chinese:

```ts
"topicSetup.metrics.title": "2. 指标",
"topicSetup.metrics.description": "可选关联当前登录用户有权限读取的 Metrics。",
"topicSetup.metrics.aria": "可读取 Metrics",
"topicSetup.metrics.empty": "当前账号还没有可读取的 Metrics。",
```

Add Indonesian:

```ts
"topicSetup.metrics.title": "2. Metrik",
"topicSetup.metrics.description": "Opsional: hubungkan Metrics yang dapat dibaca oleh pengguna saat ini.",
"topicSetup.metrics.aria": "Metrics yang dapat dibaca",
"topicSetup.metrics.empty": "Belum ada Metrics yang dapat dibaca akun ini.",
```

- [ ] **Step 5: Add CSS**

Add:

```css
.topic-metric-picker {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.topic-metric-option {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  gap: 10px;
  align-items: start;
  border: 1px solid #d8dde8;
  border-radius: 8px;
  padding: 10px;
  background: #fff;
}

.topic-metric-option strong,
.topic-metric-option small {
  display: block;
}

.topic-metric-option small {
  color: #6b7280;
  font-size: 12px;
}
```

- [ ] **Step 6: Run tests**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance/Merge-Portal
npx vitest run src/App.test.tsx src/i18n.test.ts --config vitest.config.ts
```

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance
git add Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/styles.css
git commit -m "fix: use readable metrics in topic setup"
```

## Task 4: Put Report Templates Before Contributors and Name Member Templates

**Files:**
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/i18n.ts`

- [ ] **Step 1: Write failing template order test**

Add assertions to the existing `"configures a Topic report template family in Topic setup"` test:

```tsx
const orderedHeadings = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
expect(orderedHeadings.indexOf("3. Report templates")).toBeLessThan(orderedHeadings.indexOf("4. People contributors"));
expect(screen.getByText("PIC Output Template")).toBeInTheDocument();
expect(screen.getByText("Member Templates")).toBeInTheDocument();
expect(screen.getAllByLabelText("Role template label")[0]).toHaveValue("Member");
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance/Merge-Portal
npx vitest run src/App.test.tsx --config vitest.config.ts
```

Expected: FAIL because the contributors section still appears before templates and copy uses the old names.

- [ ] **Step 3: Move the template section above the people contributors section**

In `Merge-Portal/src/App.tsx`, move the full `<section className="topic-settings-card template-section">...</section>` so it appears immediately after the Metrics section and before the contributors section.

Change the template section heading and subheading:

```tsx
<h3>{t("topicSetup.templates.title")}</h3>
<p>{t("topicSetup.templates.description")}</p>
```

Change the member role template inner title:

```tsx
<h4>{t("topicSetup.memberTemplates.title")}</h4>
<p>{t("topicSetup.memberTemplates.description")}</p>
```

- [ ] **Step 4: Add i18n copy**

Add English:

```ts
"topicSetup.templates.title": "3. Report templates",
"topicSetup.templates.description": "Import a PIC output doc or use the recommended template, then maintain named member templates for different workstreams.",
"topicSetup.memberTemplates.title": "Member Templates",
"topicSetup.memberTemplates.description": "Each member template needs a recognizable name so contributors know which structure they are using.",
```

Add Chinese:

```ts
"topicSetup.templates.title": "3. 汇报模板",
"topicSetup.templates.description": "导入 PIC 输出文档或使用推荐模板，并为不同分工维护有名字的成员模板。",
"topicSetup.memberTemplates.title": "成员模板",
"topicSetup.memberTemplates.description": "每个成员模板都需要可识别名称，方便贡献者知道自己使用哪种结构。",
```

Add Indonesian:

```ts
"topicSetup.templates.title": "3. Template laporan",
"topicSetup.templates.description": "Impor dokumen output PIC atau gunakan template rekomendasi, lalu kelola template anggota yang bernama untuk tiap alur kerja.",
"topicSetup.memberTemplates.title": "Template anggota",
"topicSetup.memberTemplates.description": "Setiap template anggota membutuhkan nama yang mudah dikenali agar kontributor tahu struktur yang digunakan.",
```

- [ ] **Step 5: Run tests**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance/Merge-Portal
npx vitest run src/App.test.tsx src/i18n.test.ts --config vitest.config.ts
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance
git add Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts
git commit -m "fix: move topic report templates before contributors"
```

## Task 5: Split People Contributors and Subtopics

**Files:**
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/i18n.ts`
- Modify: `Merge-Portal/src/styles.css`

- [ ] **Step 1: Write failing contributor split test**

Add this test to `Merge-Portal/src/App.test.tsx`:

```tsx
it("separates people contributors from subtopic contributors", async () => {
  const { user } = renderPortal();

  await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
  await user.click(getTopicSelectButton(/Payment Processing/));
  await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));
  await user.click(screen.getByRole("button", { name: "Save Topic settings" }));
  await user.click(screen.getByRole("button", { name: "Back to Topic Group list" }));
  await user.click(getTopicSelectButton(/Payment Processing/));

  expect(screen.getByRole("heading", { level: 3, name: "Subtopics" })).toBeInTheDocument();
  expect(screen.getByRole("table", { name: "Subtopics under this Topic" })).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: "Subtopic" })).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Write failing detach test**

Add this test below the split test:

```tsx
it("removes a subtopic relationship from the subtopic table", async () => {
  const { user } = renderPortal();

  await user.click(screen.getByRole("button", { name: "Open Super Admin" }));
  await user.click(getTopicSelectButton(/Payment Processing/));
  await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));
  await user.clear(getAdminTextInput("Topic ID key"));
  await user.type(getAdminTextInput("Topic ID key"), "payment-processing.retry-review");
  await user.clear(getAdminTextInput("Name"));
  await user.type(getAdminTextInput("Name"), "Retry Review");
  await user.click(screen.getByRole("button", { name: "Save Topic settings" }));
  await user.click(screen.getByRole("button", { name: "Back to Topic Group list" }));
  await user.click(getTopicSelectButton(/Payment Processing/));

  await user.click(screen.getByRole("button", { name: "Remove subtopic Retry Review" }));
  expect(screen.getByText("Removed subtopic relationship for Retry Review")).toBeInTheDocument();
  expect(screen.queryByText("Retry Review")).not.toBeInTheDocument();
});
```

- [ ] **Step 3: Run tests to verify failure**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance/Merge-Portal
npx vitest run src/App.test.tsx --config vitest.config.ts
```

Expected: FAIL because the current contributors table exposes `subtopic` as an editable role and no subtopic table/remove action exists.

- [ ] **Step 4: Add people/subtopic derived lists and remove action**

Inside `TopicGroupAdmin`, add these derived lists:

```tsx
const draftPeopleContributors = peopleContributors(draft.contributors);
const draftSubtopicContributors = subtopicContributors(draft.contributors);
```

Add this action near `deleteTopicGroup`:

```tsx
function removeSubtopicRelationship(subtopicKey: string) {
  const subtopic = groups.find((group) => group.key === subtopicKey);
  onGroupsChange((current) => detachSubtopicFromParent(current, subtopicKey));
  setDraft((current) => ({
    ...current,
    contributors: subtopicContributors(current.contributors).some((contributor) => contributor.topicKey === subtopicKey)
      ? current.contributors.filter((contributor) => contributor.topicKey !== subtopicKey)
      : current.contributors
  }));
  setNotice({
    key: "admin.notice.subtopicDetached",
    values: { name: subtopic?.name ?? subtopicKey }
  });
}
```

- [ ] **Step 5: Restrict people role select to PIC/member**

In the people contributors table, replace:

```tsx
<option value="subtopic">{t("admin.contributors.subtopic")}</option>
```

with no option. The role select should be:

```tsx
<select
  aria-label={t("admin.memberRole.aria")}
  value={member.role === "pic" ? "pic" : "member"}
  onChange={(e) => updateDraftMemberRole(index, e.target.value as "pic" | "member")}
>
  <option value="pic">PIC</option>
  <option value="member">{t("admin.contributors.member")}</option>
</select>
```

- [ ] **Step 6: Render a dedicated subtopics table**

Add this section after the people contributors section:

```tsx
{draftSubtopicContributors.length > 0 && (
  <section className="topic-settings-card subtopic-map-section">
    <div className="member-key-head">
      <div>
        <h3>{t("topicSetup.subtopics.title")}</h3>
        <p>{t("topicSetup.subtopics.description")}</p>
      </div>
    </div>
    <table className="subtopic-table" aria-label={t("topicSetup.subtopics.table.aria")}>
      <thead>
        <tr>
          <th>{t("topicSetup.subtopics.name")}</th>
          <th>{t("topicSetup.subtopics.pic")}</th>
          <th>{t("admin.contributors.pushRoute")}</th>
          <th>{t("admin.contributors.action")}</th>
        </tr>
      </thead>
      <tbody>
        {draftSubtopicContributors.map((subtopic) => {
          const child = groups.find((group) => group.key === subtopic.topicKey);
          const routeKey = routeKeyForContributor(subtopic);
          return (
            <tr key={subtopic.id}>
              <td>{child?.name ?? subtopic.name}</td>
              <td>{child?.pic ?? "Unassigned"}</td>
              <td><code>{routeKey}</code></td>
              <td>
                <button
                  aria-label={t("topicSetup.subtopics.remove.aria", { name: child?.name ?? subtopic.name })}
                  className="icon-danger-button"
                  onClick={() => removeSubtopicRelationship(subtopic.topicKey ?? subtopic.key)}
                  type="button"
                >
                  <Trash2 size={15} />
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </section>
)}
```

- [ ] **Step 7: Add i18n copy**

Add English:

```ts
"admin.notice.subtopicDetached": "Removed subtopic relationship for {name}",
"topicSetup.contributors.title": "4. People contributors",
"topicSetup.subtopics.title": "Subtopics",
"topicSetup.subtopics.description": "Subtopics are created by selecting this Topic as parent. They are shown here as routing relationships, not editable members.",
"topicSetup.subtopics.table.aria": "Subtopics under this Topic",
"topicSetup.subtopics.name": "Subtopic",
"topicSetup.subtopics.pic": "PIC",
"topicSetup.subtopics.remove.aria": "Remove subtopic {name}",
```

Add Chinese:

```ts
"admin.notice.subtopicDetached": "已移除 {name} 的子 Topic 关系",
"topicSetup.contributors.title": "4. 成员 Contributors",
"topicSetup.subtopics.title": "子 Topic",
"topicSetup.subtopics.description": "子 Topic 通过创建 Topic 并选择当前 Topic 为父级产生。这里展示的是路由关系，不是可编辑成员。",
"topicSetup.subtopics.table.aria": "当前 Topic 下的子 Topic",
"topicSetup.subtopics.name": "子 Topic",
"topicSetup.subtopics.pic": "PIC",
"topicSetup.subtopics.remove.aria": "移除子 Topic {name}",
```

Add Indonesian:

```ts
"admin.notice.subtopicDetached": "Relasi subtopic untuk {name} telah dihapus",
"topicSetup.contributors.title": "4. Kontributor orang",
"topicSetup.subtopics.title": "Subtopics",
"topicSetup.subtopics.description": "Subtopic dibuat dengan memilih Topic ini sebagai induk. Di sini tampil sebagai relasi routing, bukan anggota yang dapat diedit.",
"topicSetup.subtopics.table.aria": "Subtopics di bawah Topic ini",
"topicSetup.subtopics.name": "Subtopic",
"topicSetup.subtopics.pic": "PIC",
"topicSetup.subtopics.remove.aria": "Hapus subtopic {name}",
```

- [ ] **Step 8: Add CSS**

Add:

```css
.subtopic-table {
  width: 100%;
  border-collapse: collapse;
  border: 1px solid #d8dde8;
  border-radius: 8px;
  overflow: hidden;
}

.subtopic-table th,
.subtopic-table td {
  border-bottom: 1px solid #e5e7eb;
  padding: 10px;
  text-align: left;
  vertical-align: top;
}

.subtopic-table th {
  background: #f8fafc;
  color: #475569;
  font-size: 12px;
  text-transform: uppercase;
}

.subtopic-table code {
  display: inline-block;
  max-width: 100%;
  overflow-wrap: anywhere;
}
```

- [ ] **Step 9: Run tests**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance/Merge-Portal
npx vitest run src/App.test.tsx src/topic-model.test.ts src/i18n.test.ts --config vitest.config.ts
```

Expected: PASS.

- [ ] **Step 10: Commit**

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance
git add Merge-Portal/src/App.tsx Merge-Portal/src/App.test.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/styles.css
git commit -m "fix: split people and subtopic contributors"
```

## Task 6: Update Product Docs and Run Full Merge Portal Verification

**Files:**
- Modify: `prd/requirements.md`
- Modify: `prd/change-log.md`

- [ ] **Step 1: Update requirements**

Add this section to `prd/requirements.md` after the 2026-05-28 Product Experience Acceptance Pack:

```md
## 2026-05-28 Merge Portal Topic Settings Experience Corrections

Topic Settings must behave like a product setup workflow, not a documentation strip plus one long form.

Requirements:

- Remove the top setup sequence strip from Topic Settings.
- Topic setup order is: Scope, Basic information, Metrics, Report templates, People contributors, Subtopics.
- Scope comes first. The Domain selector shows Domains where the logged-in user is PIC; Product line super admins can see all Domains. Parent Topic options are filtered by the selected Domain and must reject cycles, cross-Domain parents, and trees deeper than the configured 3-level limit.
- Basic information includes Topic name, readable unique Topic ID, read-only route-key namespace preview, and short description. Topic ID conflicts must be visible before save and must block save.
- Metric association is optional and should reuse the Metric list permission model. In Merge Portal the logged-in email substitutes for the local SPA SSH access-key principal when calculating readable Metrics.
- Report templates come before contributors. A Topic must always have one PIC Output Template by default. Member templates are named so contributors can recognize the template they are assigned to.
- People contributor roles are only `pic` and `member`.
- Subtopics are not manually added or edited in the people contributor table. A subtopic relationship is created by setting a child Topic parent. The parent Topic shows subtopics in a separate read-only table with subtopic name, PIC, route key, and remove relationship action.
- Removing a subtopic relationship must update both sides of the model: clear the child Topic `parentKey` / merge target and remove the parent-side subtopic contributor mapping.
```

- [ ] **Step 2: Update change log**

Add this bullet under `## 2026-05-28` in `prd/change-log.md`:

```md
- Captured the Topic Settings experience-test corrections from `Topic设置 体验测试.pdf`: Topic setup should remove the stage-strip documentation UI, start with Domain/Parent Topic scope, show live route-key namespace and key-conflict validation, use email-scoped Metric selection, configure templates before contributors, and split people contributors from read-only subtopic routing relationships.
```

- [ ] **Step 3: Run full verification**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance/Merge-Portal
npm run typecheck
npm test
```

Expected:

- `npm run typecheck`: exits 0.
- `npm test`: exits 0 and prototype smoke checks pass.

- [ ] **Step 4: Check git diff hygiene**

Run:

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance
git diff --check
git status --short
```

Expected:

- `git diff --check` prints no whitespace errors.
- `git status --short` shows only intended source, test, CSS, i18n, PRD, and plan/doc changes.

- [ ] **Step 5: Commit**

```bash
cd /Users/qihang.feng/Documents/AI/s-personal-assistance
git add prd/requirements.md prd/change-log.md docs/superpowers/plans/2026-05-28-merge-portal-topic-settings-experience-fixes.md
git commit -m "docs: plan topic settings experience fixes"
```

## Self-Review

Spec coverage:

- Top stage-strip removal: Task 2.
- Domain and parent first: Task 2.
- Domain PIC filtering: Task 2.
- Parent Topic filtered by Domain: Task 2.
- Basic info with name, id, route-key preview, description: Task 2.
- Key conflict visible and save-blocking: Task 2.
- Optional Metrics through email-scoped readable Metric selection: Task 3.
- Template import/recommended template and named member templates before contributors: Task 4.
- People contributor role limited to `pic` / `member`: Task 5.
- Subtopic displayed separately, not edited as member: Task 5.
- Subtopic deletion updates both parent mapping and child parent data: Task 1 and Task 5.
- PRD/change-log maintenance: Task 6.

Placeholder scan:

- No banned placeholder patterns from the writing-plans checklist remain.

Type consistency:

- New helpers are exported from `topic-model.ts` and imported by exact names in tests and UI.
- The plan uses the existing `TopicContributor`, `TopicGroup`, `ProductLine`, `TopicMemberRoleReportTemplate`, `TFunction`, `DemoMetricRow`, `metricRowCanRead`, `metricRowKey`, and `metricRowDisplayName` names already present in the codebase.
