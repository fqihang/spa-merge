# Metrics A2 Admin Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved Metrics A2 product UI: left Metric Set selector, center L1/L2/L3 hierarchy tree, right Metric Meta Drawer, independent Access Keys, separate Metric View, and separate Audit Log.

**Architecture:** Keep the existing Metrics backend/API/MCP permission foundation. Refactor the renderer workbench around smaller UI helpers inside `src/renderer/features/metrics/metrics-workspace.tsx` first, then split only if the file becomes hard to review. Add one missing renderer API helper for `/metric-audit-log`, and keep current value updates and audit reads on real API calls.

**Tech Stack:** React 19, TypeScript, Vitest, Testing Library, existing Express Metrics API, existing SQLite Metrics service, lucide-react icons.

---

## Current State And Constraints

- Current branch has unrelated uncommitted PRD edits in `prd/brain-prompts.md`, `prd/change-log.md`, and `prd/requirements.md`. Do not stage those unless a later user request explicitly includes them.
- The A2 design source is `docs/superpowers/specs/2026-05-26-metrics-a2-admin-workbench-design.md`.
- Main renderer file is `src/renderer/features/metrics/metrics-workspace.tsx`.
- Existing renderer tests are in `src/renderer/features/metrics/metrics-workspace.test.tsx`.
- Existing Metrics API helpers are in `src/renderer/api.ts`.
- Existing shared types already export `Metric`, `MetricSet`, `MetricSetTree`, `MetricUpdate`, `MetricAccessKey`, and related inputs.
- Existing backend permission policy and MCP tools already exist. This plan should not redesign backend authorization unless a failing UI/API integration test proves a gap.

## File Structure

- Modify `src/renderer/features/metrics/metrics-workspace.tsx`
  - Owns the A2 workbench state and UI for Metric Sets, Metric View, Access Keys, and Audit Log.
  - Add small helper functions at the bottom for permission summary, status, write access, key derivation, and audit formatting.
- Modify `src/renderer/features/metrics/metrics-workspace.test.tsx`
  - Covers the A2 shell, Metric Meta Drawer validation, Metric View write/read-only behavior, Access Keys page, Audit Log page, and create Metric Set dialog.
- Modify `src/renderer/api.ts`
  - Add `loadMetricAuditLog(actorEmail?: string, limit?: number): Promise<MetricUpdate[]>`.
- Modify `src/renderer/styles.css`
  - Replace the three-column grid and old right-side requirements panel styling with the A2 selector/tree/drawer layout.
- Optional modify `prd/change-log.md` after implementation
  - Add a concise implementation entry only after UI tests and typecheck pass.

## Task 1: Lock The A2 Renderer Contract With Failing Tests

**Files:**
- Modify: `src/renderer/features/metrics/metrics-workspace.test.tsx`

- [ ] **Step 1: Add API mock coverage for Audit Log**

Add `loadMetricAuditLog` to the hoisted API mock:

```ts
const api = vi.hoisted(() => ({
  createMetric: vi.fn(),
  createMetricAccessKey: vi.fn(),
  createMetricSet: vi.fn(),
  loadMetricAccessKeys: vi.fn(),
  loadMetricAuditLog: vi.fn(),
  loadMetricOrganization: vi.fn(),
  loadMetricSetTree: vi.fn(),
  loadMetricSets: vi.fn(),
  loadMetricUpdates: vi.fn(),
  loadMetrics: vi.fn(),
  revokeMetricAccessKey: vi.fn(),
  saveMetricSetItems: vi.fn(),
  updateMetric: vi.fn(),
  updateMetricSet: vi.fn(),
  updateMetricValue: vi.fn()
}));
```

In `mockMetricsApi()`, add:

```ts
api.loadMetricAuditLog.mockResolvedValue([
  {
    id: "audit-1",
    metric_id: "metric-monee",
    update_type: "value",
    actor_email: "qihang.feng@shopee.com",
    actor_key_fingerprint: "",
    changed_at: now,
    before: { current_value: "40%" },
    after: { current_value: "42%" },
    reason: "Monthly close",
    source: "ui"
  }
]);
```

- [ ] **Step 2: Replace the old Save Requirements shell test with A2 shell expectations**

Replace the test named `opens on a Metric Set Admin workbench with Save Requirements and no business direction column` with:

```tsx
it("opens on the A2 Metric Sets workbench with selector, structure tree, and meta drawer", async () => {
  render(<MetricsWorkspace t={createTranslator("en")} />);

  expect(await screen.findByText("Metric Sets")).toBeTruthy();
  expect(screen.getByLabelText("Metric Set selector")).toBeTruthy();
  expect(screen.getByLabelText("Metric Set Structure")).toBeTruthy();
  expect(screen.getByLabelText("Metric Meta Drawer")).toBeTruthy();
  expect(screen.queryByLabelText("Save Requirements")).toBeNull();
  expect(screen.queryByText("Business direction")).toBeNull();
  expect(screen.queryByText("API/MCP Preview")).toBeNull();
});
```

- [ ] **Step 3: Add a test for tree scan columns**

Append this test:

```tsx
it("shows domain, permission summary, and status in the hierarchy tree", async () => {
  render(<MetricsWorkspace t={createTranslator("en")} />);

  const structure = await screen.findByLabelText("Metric Set Structure");
  expect(within(structure).getByText("Hierarchy")).toBeTruthy();
  expect(within(structure).getByText("Domains")).toBeTruthy();
  expect(within(structure).getByText("Permissions")).toBeTruthy();
  expect(within(structure).getByText("Status")).toBeTruthy();
  expect(within(structure).getByText("Payment Processing, Acquire Services")).toBeTruthy();
  expect(within(structure).getByText("1 read / 1 write")).toBeTruthy();
  expect(within(structure).getByText("Ready")).toBeTruthy();
});
```

- [ ] **Step 4: Add a test for drawer-owned validation**

Append this test:

```tsx
it("keeps save validation inside the Metric Meta Drawer", async () => {
  render(<MetricsWorkspace t={createTranslator("en")} />);

  const drawer = await screen.findByLabelText("Metric Meta Drawer");
  expect(within(drawer).getByText("Save readiness")).toBeTruthy();
  expect(within(drawer).getByText("Metric name")).toBeTruthy();
  expect(within(drawer).getByText("Associated Domain")).toBeTruthy();
  expect(within(drawer).getByText("Read-write people")).toBeTruthy();
  expect(within(drawer).queryByText("Current value")).toBeNull();
  expect(within(drawer).queryByText("Access Keys")).toBeNull();
});
```

- [ ] **Step 5: Add a test for the Metric Set creation dialog**

Append this test:

```tsx
it("creates a Metric Set through a focused name owner admin dialog", async () => {
  const user = userEvent.setup();
  api.createMetricSet.mockResolvedValue({
    ...metricSet,
    id: "set-new",
    key: "new-metric-set",
    name: "New Metric Set",
    admin_emails: ["owner@shopee.com"]
  });
  render(<MetricsWorkspace t={createTranslator("en")} />);

  await screen.findByLabelText("Metric Set selector");
  await user.click(screen.getByRole("button", { name: /New Metric Set/i }));

  const dialog = await screen.findByRole("dialog", { name: /New Metric Set/i });
  await user.clear(within(dialog).getByLabelText("Metric Set name"));
  await user.type(within(dialog).getByLabelText("Metric Set name"), "New Metric Set");
  await user.selectOptions(within(dialog).getByLabelText("Owner"), "ShopeePay");
  await user.clear(within(dialog).getByLabelText("Admin emails"));
  await user.type(within(dialog).getByLabelText("Admin emails"), "owner@shopee.com");
  await user.click(within(dialog).getByRole("button", { name: "Create Metric Set" }));

  expect(api.createMetricSet).toHaveBeenCalledWith(
    expect.objectContaining({
      product_line_key: "ShopeePay",
      key: "new-metric-set",
      name: "New Metric Set",
      admin_emails: ["owner@shopee.com"],
      actor_email: "qihang.feng@shopee.com"
    }),
    "qihang.feng@shopee.com"
  );
});
```

- [ ] **Step 6: Run the renderer tests and verify they fail for the expected reasons**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: FAIL because `loadMetricAuditLog` is not exported/mocked by the component yet, `Metric Set selector`, `Metric Set Structure`, `Metric Meta Drawer`, and dialog labels do not exist, and the old Save Requirements panel still exists.

## Task 2: Add The Renderer Audit API Helper

**Files:**
- Modify: `src/renderer/api.ts`
- Test: `src/renderer/features/metrics/metrics-workspace.test.tsx`

- [ ] **Step 1: Import nothing new; reuse `MetricUpdate` already imported**

Confirm `MetricUpdate` is already in the import list at the top of `src/renderer/api.ts`. It is already present.

- [ ] **Step 2: Add `loadMetricAuditLog` after `loadMetricUpdates`**

Insert this helper after `loadMetricUpdates`:

```ts
export async function loadMetricAuditLog(actorEmail?: string, limit = 200): Promise<MetricUpdate[]> {
  return apiGet(`/metric-audit-log${buildQuery({ limit })}`, metricActorHeaders(actorEmail));
}
```

- [ ] **Step 3: Run the metrics workspace test**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: still FAIL, but the failure should move away from missing API exports and toward UI expectations.

- [ ] **Step 4: Commit**

```bash
git add src/renderer/api.ts src/renderer/features/metrics/metrics-workspace.test.tsx
git commit -m "test: lock metrics A2 workbench contract"
```

## Task 3: Refactor Metrics Workspace State For A2 Tabs And Audit Log

**Files:**
- Modify: `src/renderer/features/metrics/metrics-workspace.tsx`
- Modify: `src/renderer/features/metrics/metrics-workspace.test.tsx`

- [ ] **Step 1: Add `loadMetricAuditLog` import and the Audit tab type**

Change the API import block to include:

```ts
  loadMetricAuditLog,
```

Change the tab type to:

```ts
type MetricsTab = "sets" | "values" | "keys" | "audit";
```

- [ ] **Step 2: Add audit state**

Add this state near `metricUpdates`:

```ts
const [auditLog, setAuditLog] = useState<MetricUpdate[]>([]);
```

- [ ] **Step 3: Load audit log during refresh**

Change the `Promise.all` in `refresh()` to include audit:

```ts
const [nextOrg, nextMetrics, nextSets, nextKeys, nextAuditLog] = await Promise.all([
  loadMetricOrganization(),
  loadMetrics({}, actorEmail),
  loadMetricSets({}, actorEmail),
  loadMetricAccessKeys({ include_revoked: true }),
  loadMetricAuditLog(actorEmail)
]);
```

Then set it:

```ts
setAuditLog(nextAuditLog);
```

- [ ] **Step 4: Add the Audit Log tab button**

After the Access Keys tab button, add:

```tsx
<button className={activeTab === "audit" ? "workspace-tab active" : "workspace-tab"} type="button" onClick={() => setActiveTab("audit")}>
  <History size={16} />
  <span>Audit Log</span>
</button>
```

- [ ] **Step 5: Run tests**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: still FAIL on A2 structure and dialog expectations, but no missing audit state errors.

## Task 4: Implement The A2 Metric Sets Workbench Layout

**Files:**
- Modify: `src/renderer/features/metrics/metrics-workspace.tsx`
- Modify: `src/renderer/styles.css`
- Test: `src/renderer/features/metrics/metrics-workspace.test.tsx`

- [ ] **Step 1: Replace the `metrics-admin-grid` body with A2 grid labels**

In the `activeTab === "sets"` branch, make the top-level grid:

```tsx
<div className="metrics-a2-grid">
  <aside className="metrics-set-selector" aria-label="Metric Set selector">
    ...
  </aside>
  <main className="metrics-structure-panel" aria-label="Metric Set Structure">
    ...
  </main>
  <aside className="metrics-meta-drawer" aria-label="Metric Meta Drawer">
    ...
  </aside>
</div>
```

Remove the separate final `<aside aria-label="Save Requirements" ...>` from this branch.

- [ ] **Step 2: Keep the existing Metric Set list but rename the action**

Use this button in the selector:

```tsx
<button className="metrics-compact-action" type="button" onClick={() => setShowSetCreate(true)}>
  <Plus size={15} />
  <span>New Metric Set</span>
</button>
```

- [ ] **Step 3: Replace the hierarchy header with A2 copy**

Inside `metrics-structure-panel`, use:

```tsx
<div className="metrics-panel-head">
  <div>
    <span className="panel-kicker">Metric Set Structure</span>
    <h3>{tree?.metric_set.name ?? "Select a Metric Set"}</h3>
    <p>L1 / L2 / L3 hierarchy only. Values live in Metric View.</p>
  </div>
  <div className="metrics-toolbar-actions">
    <button className="mini-button" type="button" onClick={() => createDraftMetricAtLevel("L1")}>
      <Plus size={15} />
      <span>L1</span>
    </button>
    <button className="mini-button" disabled={!selectedTreeItem} type="button" onClick={() => createChildDraftMetric()}>
      <Plus size={15} />
      <span>Child</span>
    </button>
    <button className="primary-button" disabled={saving || !tree} type="button" onClick={submitMetricSetSave}>
      <Save size={16} />
      <span>Save hierarchy</span>
    </button>
  </div>
</div>
```

If `createDraftMetricAtLevel` and `createChildDraftMetric` do not exist yet, add temporary no-op handlers that open the existing new metric panel:

```ts
function createDraftMetricAtLevel(level: MetricSetItemInput["level"]) {
  setShowSetMetricCreate(true);
  setNewMetric(emptyMetricDraft());
  setPendingCreateLevel(level);
}

function createChildDraftMetric() {
  if (!selectedTreeItem) return;
  const nextLevel = selectedTreeItem.level === "L1" ? "L2" : "L3";
  setShowSetMetricCreate(true);
  setNewMetric(emptyMetricDraft());
  setPendingCreateLevel(nextLevel);
  setPendingCreateParentMetricId(selectedTreeItem.metric_id);
}
```

Add these states:

```ts
const [pendingCreateLevel, setPendingCreateLevel] = useState<MetricSetItemInput["level"]>("L1");
const [pendingCreateParentMetricId, setPendingCreateParentMetricId] = useState("");
```

- [ ] **Step 4: Update `submitNewMetric(addToSet = true)` to use pending hierarchy placement**

Replace the set insertion object with:

```ts
{
  metric_id: metric.id,
  level: pendingCreateLevel,
  sort_order: current.length + 1,
  parent_metric_id: pendingCreateLevel === "L1" ? "" : pendingCreateParentMetricId,
  rollup_note: ""
}
```

After successful create, reset:

```ts
setPendingCreateLevel("L1");
setPendingCreateParentMetricId("");
```

- [ ] **Step 5: Add hierarchy header row and scan columns**

In the hierarchy tree section, add before `.metric-tree-list`:

```tsx
<div className="metric-tree-header">
  <span>Hierarchy</span>
  <span>Domains</span>
  <span>Permissions</span>
  <span>Status</span>
</div>
```

Change each `metric-tree-row` content to include:

```tsx
<span className="metric-tree-name">
  <strong>{metric?.name ?? "Missing metric"}</strong>
  <small>{metric?.key ?? item.metric_id}</small>
</span>
<span className="metric-tree-domains">{metric ? domainSummary(metric, productLineDomains) : "No Domain"}</span>
<span className="metric-tree-permissions">{metric ? permissionSummary(metric) : "0 read / 0 write"}</span>
<span className={`metric-tree-status ${metricStatusKind(metric, item)}`}>{metricStatusLabel(metric, item)}</span>
```

- [ ] **Step 6: Add helper functions**

Add these helpers near the bottom:

```ts
function domainSummary(metric: Metric, domains: MetricDomain[]): string {
  if (metric.domains.length === 0) return "No Domain";
  const names = new Map(domains.map((domain) => [domain.key, domain.name]));
  return metric.domains.map((domainKey) => names.get(domainKey) ?? domainKey).join(", ");
}

function permissionSummary(metric: Metric): string {
  return `${metric.read_acl.length} read / ${metric.write_acl.length} write`;
}

function metricStatusKind(metric: Metric | undefined, item: MetricSetItemInput): "ready" | "warning" | "invalid" {
  if (!metric) return "invalid";
  if (metric.write_acl.length === 0) return "invalid";
  if (metric.domains.length === 0) return "warning";
  if (item.level !== "L1" && !item.parent_metric_id) return "invalid";
  return "ready";
}

function metricStatusLabel(metric: Metric | undefined, item: MetricSetItemInput): string {
  const kind = metricStatusKind(metric, item);
  if (kind === "ready") return "Ready";
  if (!metric) return "Missing";
  if (metric.write_acl.length === 0) return "Invalid ACL";
  if (metric.domains.length === 0) return "Needs Domain";
  return "Invalid hierarchy";
}
```

- [ ] **Step 7: Add A2 CSS**

Append CSS near the existing metrics section:

```css
.metrics-a2-grid {
  display: grid;
  grid-template-columns: minmax(230px, 280px) minmax(520px, 1fr) minmax(360px, 420px);
  gap: 16px;
  align-items: start;
}

.metrics-set-selector,
.metrics-structure-panel,
.metrics-meta-drawer {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: var(--shadow-sm);
}

.metrics-set-selector,
.metrics-meta-drawer {
  padding: 16px;
}

.metrics-structure-panel {
  padding: 16px;
  min-width: 0;
}

.metrics-toolbar-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.metric-tree-header,
.metric-tree-row {
  display: grid;
  grid-template-columns: minmax(220px, 1.4fr) minmax(150px, 0.8fr) minmax(120px, 0.6fr) 120px;
  gap: 10px;
  align-items: center;
}

.metric-tree-header {
  color: var(--muted);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0;
  margin: 12px 0 8px;
  text-transform: uppercase;
}

.metric-tree-permissions,
.metric-tree-status {
  color: var(--muted);
  font-size: 13px;
}

.metric-tree-status.ready {
  color: #15803d;
  font-weight: 800;
}

.metric-tree-status.warning {
  color: #a16207;
  font-weight: 800;
}

.metric-tree-status.invalid {
  color: #b91c1c;
  font-weight: 800;
}

@media (max-width: 1180px) {
  .metrics-a2-grid {
    grid-template-columns: 1fr;
  }
}
```

- [ ] **Step 8: Run tests**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: A2 shell and tree scan tests pass. Dialog and Metric View/Audit tests may still fail until later tasks.

## Task 5: Move Save Readiness Into The Metric Meta Drawer

**Files:**
- Modify: `src/renderer/features/metrics/metrics-workspace.tsx`
- Modify: `src/renderer/styles.css`
- Test: `src/renderer/features/metrics/metrics-workspace.test.tsx`

- [ ] **Step 1: Replace the old `metric-meta-card` section with drawer markup**

Inside `metrics-meta-drawer`, use:

```tsx
<div className="metrics-panel-head">
  <div>
    <span className="panel-kicker">Metric Meta Drawer</span>
    <h3>{selectedMetric?.name ?? "Select a metric"}</h3>
    <p>{selectedMetricPath || "Choose a metric from the hierarchy tree."}</p>
  </div>
</div>
{selectedMetric ? (
  <>
    <MetricDraftForm domains={productLineDomains} draft={metricDraft} mode="meta" onChange={setMetricDraft} />
    <MetricSaveReadiness requirements={saveRequirements} />
    <div className="metrics-drawer-actions">
      <button className="mini-button danger" disabled={saving || !selectedMetric} type="button" onClick={() => setConfirmDeleteMetricId(selectedMetric.id)}>
        <Trash2 size={15} />
        <span>Delete metric</span>
      </button>
      <button className="primary-button" disabled={saving || !selectedMetric || saveRequirements.some((requirement) => requirement.status === "missing")} type="button" onClick={submitMetricSave}>
        <Save size={16} />
        <span>Save metric</span>
      </button>
    </div>
  </>
) : (
  <div className="empty-state">
    <ListTree size={28} />
    <span>Select a metric to edit meta</span>
  </div>
)}
```

- [ ] **Step 2: Add delete confirmation state without wiring backend yet**

Add state:

```ts
const [confirmDeleteMetricId, setConfirmDeleteMetricId] = useState<string | undefined>();
```

Render a confirmation warning after the drawer actions:

```tsx
{confirmDeleteMetricId ? (
  <div className="metrics-confirm-box" role="alertdialog" aria-label="Confirm delete metric">
    <strong>Delete this metric?</strong>
    <p>This will archive the metric and create an Audit Log entry.</p>
    <button className="mini-button" type="button" onClick={() => setConfirmDeleteMetricId(undefined)}>
      Cancel
    </button>
  </div>
) : null}
```

The backend delete action can be connected in a later hardening task if not already exposed in `api.ts`.

- [ ] **Step 3: Add `MetricSaveReadiness` component**

Add after `MetricDraftForm`:

```tsx
function MetricSaveReadiness({ requirements }: { requirements: SaveRequirement[] }) {
  return (
    <section className="metric-save-readiness" aria-label="Save readiness">
      <strong>Save readiness</strong>
      <div className="requirements-list">
        {requirements.map((requirement) => (
          <div className={`requirement-row ${requirement.status}`} key={requirement.label}>
            <strong>{requirement.label}</strong>
            <span>{requirement.detail}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Add drawer CSS**

Append:

```css
.metrics-meta-drawer {
  display: grid;
  gap: 14px;
}

.metric-save-readiness {
  display: grid;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: #f8fafc;
}

.metrics-drawer-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

.mini-button.danger {
  color: #b91c1c;
  border-color: #fecaca;
  background: #fff7f7;
}

.metrics-confirm-box {
  display: grid;
  gap: 8px;
  padding: 12px;
  border: 1px solid #fecaca;
  border-radius: 10px;
  background: #fff7f7;
}
```

- [ ] **Step 5: Run tests**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: drawer validation test passes.

- [ ] **Step 6: Commit**

```bash
git add src/renderer/features/metrics/metrics-workspace.tsx src/renderer/features/metrics/metrics-workspace.test.tsx src/renderer/styles.css
git commit -m "feat: add metrics A2 tree and meta drawer"
```

## Task 6: Implement The New Metric Set Dialog

**Files:**
- Modify: `src/renderer/features/metrics/metrics-workspace.tsx`
- Modify: `src/renderer/styles.css`
- Test: `src/renderer/features/metrics/metrics-workspace.test.tsx`

- [ ] **Step 1: Replace new Metric Set state**

Change:

```ts
const [newMetricSet, setNewMetricSet] = useState({ key: "", name: "", description: "", adminEmails: defaultActorEmail });
```

to:

```ts
const [newMetricSet, setNewMetricSet] = useState({ name: "", owner: selectedProductLine, adminEmails: defaultActorEmail });
```

When `selectedProductLine` changes, keep owner aligned if it is empty:

```ts
useEffect(() => {
  setNewMetricSet((current) => ({ ...current, owner: current.owner || selectedProductLine }));
}, [selectedProductLine]);
```

- [ ] **Step 2: Derive a stable key from the name**

Add helper:

```ts
function metricSetKeyFromName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
```

- [ ] **Step 3: Update `submitNewMetricSet`**

Replace the input object with:

```ts
const key = metricSetKeyFromName(newMetricSet.name);
const set = await createMetricSet(
  {
    product_line_key: newMetricSet.owner || selectedProductLine,
    key,
    name: newMetricSet.name,
    description: "",
    admin_emails: splitList(newMetricSet.adminEmails),
    actor_email: actorEmail
  },
  actorEmail
);
setNewMetricSet({ name: "", owner: selectedProductLine, adminEmails: actorEmail });
```

- [ ] **Step 4: Render a modal dialog instead of inline form**

Replace the inline create panel under the Metric Set selector with:

```tsx
{showSetCreate ? (
  <div className="metrics-modal-backdrop">
    <div className="metrics-modal" role="dialog" aria-modal="true" aria-label="New Metric Set">
      <div className="metrics-panel-head">
        <div>
          <span className="panel-kicker">Metric Set</span>
          <h3>New Metric Set</h3>
          <p>Create a named set before editing hierarchy.</p>
        </div>
      </div>
      <label>
        <span>Metric Set name</span>
        <input
          aria-label="Metric Set name"
          value={newMetricSet.name}
          onChange={(event) => setNewMetricSet({ ...newMetricSet, name: event.target.value })}
        />
      </label>
      <label>
        <span>Owner</span>
        <select
          aria-label="Owner"
          value={newMetricSet.owner}
          onChange={(event) => setNewMetricSet({ ...newMetricSet, owner: event.target.value })}
        >
          {organization.product_lines.map((line) => (
            <option key={line.key} value={line.key}>
              {line.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Admin emails</span>
        <input
          aria-label="Admin emails"
          value={newMetricSet.adminEmails}
          onChange={(event) => setNewMetricSet({ ...newMetricSet, adminEmails: event.target.value })}
        />
      </label>
      <div className="metrics-drawer-actions">
        <button className="mini-button" type="button" onClick={() => setShowSetCreate(false)}>
          Cancel
        </button>
        <button
          className="primary-button"
          disabled={saving || !newMetricSet.name.trim() || splitList(newMetricSet.adminEmails).length === 0}
          type="button"
          onClick={submitNewMetricSet}
        >
          Create Metric Set
        </button>
      </div>
    </div>
  </div>
) : null}
```

- [ ] **Step 5: Add modal CSS**

Append:

```css
.metrics-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(15, 23, 42, 0.24);
}

.metrics-modal {
  width: min(520px, 100%);
  display: grid;
  gap: 14px;
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: #fff;
  box-shadow: var(--shadow-lg);
}

.metrics-modal label {
  display: grid;
  gap: 6px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 700;
}

.metrics-modal input,
.metrics-modal select {
  min-height: 40px;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0 10px;
  color: var(--text);
  background: #fff;
}
```

- [ ] **Step 6: Run tests**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: Metric Set dialog test passes.

- [ ] **Step 7: Commit**

```bash
git add src/renderer/features/metrics/metrics-workspace.tsx src/renderer/features/metrics/metrics-workspace.test.tsx src/renderer/styles.css
git commit -m "feat: add metrics set creation dialog"
```

## Task 7: Add Metric View Permission-Aware Editing

**Files:**
- Modify: `src/renderer/features/metrics/metrics-workspace.tsx`
- Modify: `src/renderer/features/metrics/metrics-workspace.test.tsx`

- [ ] **Step 1: Add test data for a read-only actor**

Append this test:

```tsx
it("disables Metric View value updates when the actor lacks write ACL", async () => {
  const user = userEvent.setup();
  render(<MetricsWorkspace t={createTranslator("en")} />);

  await screen.findByText("Metric Sets");
  await user.clear(screen.getByLabelText("Actor email"));
  await user.type(screen.getByLabelText("Actor email"), "reader@shopee.com");
  await user.click(screen.getByRole("button", { name: /Metric View/i }));

  await screen.findByText("Update current value");
  expect(screen.getByText("Read only")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Save value update/i })).toBeDisabled();
});
```

- [ ] **Step 2: Add write-access helper**

Add:

```ts
function metricCanWrite(metric: Metric, actorEmail: string): boolean {
  const normalized = actorEmail.trim().toLowerCase();
  return metric.write_acl.map((email) => email.trim().toLowerCase()).includes(normalized);
}
```

- [ ] **Step 3: Use helper in Metric View**

Inside the selected metric Metric View branch, compute:

```tsx
const canWriteSelectedMetric = metricCanWrite(selectedMetric, actorEmail);
```

If inline `const` is awkward inside JSX, compute before return:

```ts
const selectedMetricCanWrite = selectedMetric ? metricCanWrite(selectedMetric, actorEmail) : false;
```

Render access state near the value update panel:

```tsx
<div className={selectedMetricCanWrite ? "metric-access-state can-write" : "metric-access-state read-only"}>
  {selectedMetricCanWrite ? "Can edit" : "Read only"}
</div>
```

Change the save button disabled expression to:

```tsx
disabled={saving || !valueUpdate.value || !selectedMetricCanWrite}
```

- [ ] **Step 4: Add CSS**

Append:

```css
.metric-access-state {
  width: fit-content;
  border-radius: 999px;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 800;
}

.metric-access-state.can-write {
  color: #166534;
  background: #dcfce7;
}

.metric-access-state.read-only {
  color: #475569;
  background: #f1f5f9;
}
```

- [ ] **Step 5: Run tests**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: Metric View permission test passes.

- [ ] **Step 6: Commit**

```bash
git add src/renderer/features/metrics/metrics-workspace.tsx src/renderer/features/metrics/metrics-workspace.test.tsx src/renderer/styles.css
git commit -m "feat: gate metric value editing by write ACL"
```

## Task 8: Add The Separate Audit Log Surface

**Files:**
- Modify: `src/renderer/features/metrics/metrics-workspace.tsx`
- Modify: `src/renderer/features/metrics/metrics-workspace.test.tsx`

- [ ] **Step 1: Add test for Audit Log hiding before/after values**

Append:

```tsx
it("shows Audit Log metadata without before or after values", async () => {
  const user = userEvent.setup();
  render(<MetricsWorkspace t={createTranslator("en")} />);

  await screen.findByText("Metric Sets");
  await user.click(screen.getByRole("button", { name: /Audit Log/i }));

  expect(await screen.findByText("Recent metric actions")).toBeTruthy();
  expect(screen.getByText("Monee MP Buyer Adoption")).toBeTruthy();
  expect(screen.getByText("qihang.feng@shopee.com")).toBeTruthy();
  expect(screen.getByText("ui")).toBeTruthy();
  expect(screen.getByText("value")).toBeTruthy();
  expect(screen.queryByText("40%")).toBeNull();
  expect(screen.queryByText("42%")).toBeNull();
});
```

- [ ] **Step 2: Add Audit Log rendering branch**

After the Access Keys branch, add an `activeTab === "audit"` branch:

```tsx
) : activeTab === "audit" ? (
  <div className="metrics-audit-surface" aria-label="Metric Audit Log">
    <div className="metrics-panel-head">
      <div>
        <span className="panel-kicker">Metrics / Audit Log</span>
        <h3>Recent metric actions</h3>
        <p>Shows who updated which metric, when, and from which source. Before and after values are intentionally hidden.</p>
      </div>
    </div>
    <div className="metric-audit-table">
      <div className="metric-audit-header">
        <span>Time</span>
        <span>Metric</span>
        <span>Actor</span>
        <span>Source</span>
        <span>Action</span>
        <span>Reason</span>
      </div>
      {auditLog.map((entry) => {
        const metric = metricsById.get(entry.metric_id);
        return (
          <div className="metric-audit-row" key={entry.id}>
            <span>{formatShort(entry.changed_at)}</span>
            <strong>{metric?.name ?? entry.metric_id}</strong>
            <span>{entry.actor_email}</span>
            <span>{entry.source}</span>
            <span>{entry.update_type}</span>
            <span>{entry.reason || "No reason"}</span>
          </div>
        );
      })}
    </div>
  </div>
```

If the JSX structure is currently a final `else` for keys, change it to explicit `activeTab === "keys"` branch and use the Audit branch as the final branch.

- [ ] **Step 3: Add Audit Log CSS**

Append:

```css
.metrics-audit-surface {
  display: grid;
  gap: 14px;
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: #fff;
  box-shadow: var(--shadow-sm);
}

.metric-audit-table {
  display: grid;
  gap: 8px;
}

.metric-audit-header,
.metric-audit-row {
  display: grid;
  grid-template-columns: 150px minmax(220px, 1fr) minmax(190px, 0.8fr) 100px 110px minmax(160px, 0.8fr);
  gap: 10px;
  align-items: center;
}

.metric-audit-header {
  color: var(--muted);
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
}

.metric-audit-row {
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: #fff;
}
```

- [ ] **Step 4: Run tests**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: Audit Log test passes and before/after values are absent from DOM.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/features/metrics/metrics-workspace.tsx src/renderer/features/metrics/metrics-workspace.test.tsx src/renderer/styles.css
git commit -m "feat: add metrics audit log surface"
```

## Task 9: Polish The Access Keys Page Around The Confirmed Boundary

**Files:**
- Modify: `src/renderer/features/metrics/metrics-workspace.tsx`
- Modify: `src/renderer/features/metrics/metrics-workspace.test.tsx`
- Modify: `src/renderer/styles.css`

- [ ] **Step 1: Add test for independent Access Keys boundary**

Append:

```tsx
it("keeps Access Keys as an independent SSH-style key page", async () => {
  const user = userEvent.setup();
  render(<MetricsWorkspace t={createTranslator("en")} />);

  await screen.findByText("Metric Sets");
  await user.click(screen.getByRole("button", { name: /Access Keys/i }));

  expect(await screen.findByRole("heading", { name: "Access Keys" })).toBeTruthy();
  expect(screen.getByRole("button", { name: /New Access Key/i })).toBeTruthy();
  expect(screen.getByText("Authentication keys")).toBeTruthy();
  expect(screen.getByText("Codex Metrics Key")).toBeTruthy();
  expect(screen.getByText("SHA256:test")).toBeTruthy();
  expect(screen.getByText(/Keys prove identity and scope/)).toBeTruthy();
});
```

- [ ] **Step 2: Move create-key form behind a button**

Add state:

```ts
const [showKeyCreate, setShowKeyCreate] = useState(false);
```

In the Access Keys page header, render:

```tsx
<div className="metrics-panel-head">
  <div>
    <span className="panel-kicker">Metrics / Access Keys</span>
    <h3>Access Keys</h3>
    <p>Keys prove identity and scope. Metric Meta ACL still decides read and write permission.</p>
  </div>
  <button className="primary-button" type="button" onClick={() => setShowKeyCreate((current) => !current)}>
    <Plus size={16} />
    <span>{showKeyCreate ? "Hide form" : "New Access Key"}</span>
  </button>
</div>
```

Render the existing create form only when `showKeyCreate` is true.

- [ ] **Step 3: Update key cards to include last-used status**

Inside each key card, include:

```tsx
<small>{key.revoked_at ? `Revoked ${formatShort(key.revoked_at)}` : `Added ${formatShort(key.created_at)} · Last used ${formatShort(key.last_used_at)}`}</small>
```

- [ ] **Step 4: Run tests**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: Access Keys boundary test passes.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/features/metrics/metrics-workspace.tsx src/renderer/features/metrics/metrics-workspace.test.tsx src/renderer/styles.css
git commit -m "feat: polish metrics access keys page"
```

## Task 10: Full Verification And Product Dogfood

**Files:**
- Modify if needed: `src/renderer/features/metrics/metrics-workspace.tsx`
- Modify if needed: `src/renderer/styles.css`
- Optional modify after pass: `prd/change-log.md`

- [ ] **Step 1: Run focused renderer tests**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: PASS.

- [ ] **Step 2: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: PASS.

- [ ] **Step 3: Run nearby regression tests**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx src/renderer/app-constants.test.ts src/renderer/i18n.test.tsx
```

Expected: PASS.

- [ ] **Step 4: Start the local app**

Run:

```bash
SPA_VITE_PORT=5177 SPA_API_PORT=37623 npm run dev:web
```

Expected: Vite reports a local URL at `http://127.0.0.1:5177/`, and core reports readiness on port `37623`.

- [ ] **Step 5: Browser dogfood**

Use the Browser plugin to open:

```text
http://127.0.0.1:5177/shopeepay/metrics?mock=qihang.feng@shopee.com
```

Verify:

- `Metric Sets` opens by default.
- Left selector shows ShopeePay Metric Sets.
- Center tree shows `Hierarchy`, `Domains`, `Permissions`, `Status`.
- Right drawer shows `Metric Meta Drawer` and `Save readiness`.
- No current value fields appear in the drawer.
- `Metric View` allows value edit for `qihang.feng@shopee.com`.
- Switching actor to `reader@shopee.com` makes editable metrics read-only when write ACL is missing.
- `Access Keys` shows SSH-style key list and create action.
- `Audit Log` shows action metadata and does not display before/after values.

- [ ] **Step 6: Update change log after successful verification**

Add one bullet under `## 2026-05-26` in `prd/change-log.md`:

```md
- Implemented the Metrics A2 Admin Workbench UI: Metric Sets now use the left selector / center L1-L2-L3 tree / right Metric Meta Drawer layout, Metric View gates value editing by write ACL, Access Keys stays independent, and Audit Log displays action metadata without before/after value leakage.
```

- [ ] **Step 7: Commit verification and PRD update**

```bash
git add src/renderer/features/metrics/metrics-workspace.tsx src/renderer/features/metrics/metrics-workspace.test.tsx src/renderer/styles.css src/renderer/api.ts prd/change-log.md
git commit -m "feat: implement metrics A2 admin workbench"
```

## Self-Review Checklist

- Spec coverage:
  - A2 left selector: Task 4 and Task 6.
  - Center L1/L2/L3 tree: Task 4.
  - Domain, permission, status scan columns: Task 4.
  - Right Metric Meta Drawer: Task 5.
  - Validation inside drawer: Task 5.
  - New Metric Set dialog with name/owner/admin: Task 6.
  - Access Keys independent: Task 9.
  - Metric View current value ownership: Task 7.
  - Audit Log without before/after values: Task 8.
  - API/MCP permission model: no backend changes needed in this plan because existing API/MCP already follows access-key identity plus ACL; the UI keeps that boundary visible.
- Placeholder scan:
  - No task relies on unspecified behavior.
  - Every code-changing step includes concrete code or exact markup.
  - Every test step includes exact command and expected result.
- Type consistency:
  - `MetricSetItemInput["level"]`, `Metric`, `MetricDomain`, and `MetricUpdate` match existing exported types.
  - `loadMetricAuditLog` returns `MetricUpdate[]`, same as existing update types.
  - `metricCanWrite`, `domainSummary`, `permissionSummary`, `metricStatusKind`, and `metricStatusLabel` are renderer-only helpers.
