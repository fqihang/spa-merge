# Metrics Admin Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rework Metrics Management so Metric Set Admins land in a clear workbench with L1/L2/L3 hierarchy editing, Metric Meta editing, Save Requirements, separate Metric View, separate Access Keys, and unified MCP/API permission wording.

**Architecture:** Keep the change focused in the existing renderer Metrics module. Use the existing Metrics API, permission policy, MCP tools, and database model; only change UI structure, labels, validation surfacing, and tests. Do not add a separate API/MCP preview surface or embed Access Key controls in Metric Meta.

**Tech Stack:** React 19, TypeScript, Vitest, Testing Library, existing SPA renderer CSS and Metrics API wrappers.

---

### File Structure

- Modify: `src/renderer/features/metrics/metrics-workspace.tsx`
  - Rename `registry` tab semantics to `values`.
  - Make the default `sets` tab an Admin Workbench with left Metric Set selector, center hierarchy tree-table, selected Metric Meta editor, and right Save Requirements.
  - Move current value editing into the separate Metric View tab.
  - Keep Access Key management only in the Access Keys tab.
- Modify: `src/renderer/styles.css`
  - Add workbench grid, hierarchy tree rows, Metric Meta editor, Save Requirements, and Metric View styles.
  - Remove reliance on the wide flat `metric-table` as the main set editor.
- Create: `src/renderer/features/metrics/metrics-workspace.test.tsx`
  - Mock Metrics API calls and assert the user-facing IA boundaries.
- Modify: `prd/requirements.md`, `prd/metrics-management.md`, `prd/change-log.md`
  - Already updated by design pass; verify no new code implementation decision contradicts those files.

### Task 1: Renderer Tests For Admin Workbench Boundaries

**Files:**
- Create: `src/renderer/features/metrics/metrics-workspace.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/renderer/features/metrics/metrics-workspace.test.tsx`:

```tsx
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import type { Metric, MetricAccessKey, MetricDomain, MetricOrganization, MetricSet, MetricSetTree } from "../../types";
import { MetricsWorkspace } from "./metrics-workspace";

const api = vi.hoisted(() => ({
  createMetric: vi.fn(),
  createMetricAccessKey: vi.fn(),
  createMetricSet: vi.fn(),
  loadMetricAccessKeys: vi.fn(),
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

vi.mock("../../api", () => api);

const now = "2026-05-25T00:00:00.000Z";

const organization: MetricOrganization = {
  product_lines: [{ key: "ShopeePay", name: "ShopeePay", super_admin_email: "qihang.feng@shopee.com", created_at: now, updated_at: now }],
  domains: [
    { id: "domain-payment", product_line_key: "ShopeePay", key: "payment-processing", name: "Payment Processing", pic_email: "qihang.feng@shopee.com", created_at: now, updated_at: now },
    { id: "domain-acquire", product_line_key: "ShopeePay", key: "acquire-services", name: "Acquire Services", pic_email: "qihang.feng@shopee.com", created_at: now, updated_at: now }
  ]
};

const metricSet: MetricSet = {
  id: "set-growth",
  product_line_key: "ShopeePay",
  key: "growth-pnl",
  name: "ShopeePay Growth & PnL",
  description: "Admin workbench fixture",
  admin_emails: ["qihang.feng@shopee.com"],
  status: "active",
  created_by: "qihang.feng@shopee.com",
  created_at: now,
  updated_by: "qihang.feng@shopee.com",
  updated_at: now
};

const metrics: Metric[] = [
  {
    id: "metric-overall-growth",
    product_line_key: "ShopeePay",
    key: "overall-growth",
    name: "Overall Growth",
    definition_text: "Top-level growth metric group.",
    definition_sql: "",
    value_type: "string",
    unit: "",
    currency_code: "",
    current_value: "",
    current_value_raw: "",
    current_value_as_of: "",
    domains: ["payment-processing"],
    read_acl: [],
    write_acl: ["qihang.feng@shopee.com"],
    status: "active",
    created_by: "qihang.feng@shopee.com",
    created_at: now,
    updated_by: "qihang.feng@shopee.com",
    updated_at: now
  },
  {
    id: "metric-monee",
    product_line_key: "ShopeePay",
    key: "monee-mp-buyer-adoption",
    name: "Monee MP Buyer Adoption",
    definition_text: "Share of Marketplace buyers adopting Monee as a payment method.",
    definition_sql: "select 1",
    value_type: "percent",
    unit: "%",
    currency_code: "",
    current_value: "42%",
    current_value_raw: "0.42",
    current_value_as_of: "2026-05-24",
    domains: ["payment-processing", "acquire-services"],
    read_acl: ["reader@shopee.com"],
    write_acl: ["qihang.feng@shopee.com"],
    status: "active",
    created_by: "qihang.feng@shopee.com",
    created_at: now,
    updated_by: "qihang.feng@shopee.com",
    updated_at: now
  }
];

const tree: MetricSetTree = {
  metric_set: metricSet,
  metrics,
  items: [
    { id: "item-l1", metric_set_id: metricSet.id, metric_id: "metric-overall-growth", level: "L1", parent_metric_id: "", sort_order: 1, display_name_override: "", rollup_note: "", created_at: now, updated_at: now },
    { id: "item-l2", metric_set_id: metricSet.id, metric_id: "metric-monee", level: "L2", parent_metric_id: "metric-overall-growth", sort_order: 2, display_name_override: "", rollup_note: "", created_at: now, updated_at: now }
  ]
};

const accessKeys: MetricAccessKey[] = [
  { id: "key-1", email: "qihang.feng@shopee.com", name: "Codex Metrics Key", public_key: "ssh-ed25519 AAA", fingerprint: "SHA256:test", scopes: ["metric:read", "metric:write"], created_at: now, last_used_at: "", revoked_at: "", expires_at: "" }
];

function mockMetricsApi() {
  api.loadMetricOrganization.mockResolvedValue(organization);
  api.loadMetrics.mockResolvedValue(metrics);
  api.loadMetricSets.mockResolvedValue([metricSet]);
  api.loadMetricSetTree.mockResolvedValue(tree);
  api.loadMetricUpdates.mockResolvedValue([]);
  api.loadMetricAccessKeys.mockResolvedValue(accessKeys);
}

describe("MetricsWorkspace admin workbench", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMetricsApi();
  });

  it("opens on a Metric Set Admin workbench with Save Requirements and no business direction column", async () => {
    render(<MetricsWorkspace t={createTranslator("en")} />);

    expect(await screen.findByText("Metric Set Admin Workbench")).toBeTruthy();
    expect(screen.getByText("Save Requirements")).toBeTruthy();
    expect(screen.getByText("Associated Domain")).toBeTruthy();
    expect(screen.getByText("Read-write people")).toBeTruthy();
    expect(screen.queryByText("Business direction")).toBeNull();
    expect(screen.queryByText("API/MCP Preview")).toBeNull();
  });

  it("edits Metric Meta without current value or Access Key controls", async () => {
    render(<MetricsWorkspace t={createTranslator("en")} />);

    const meta = await screen.findByLabelText("Metric Meta");
    expect(within(meta).getByText("Associated Domains")).toBeTruthy();
    expect(within(meta).getByText("Read-only people")).toBeTruthy();
    expect(within(meta).getByText("Read-write people")).toBeTruthy();
    expect(within(meta).queryByText("Current value")).toBeNull();
    expect(within(meta).queryByText("Access Keys")).toBeNull();
  });

  it("keeps current value editing in Metric View and keys in Access Keys", async () => {
    const user = userEvent.setup();
    render(<MetricsWorkspace t={createTranslator("en")} />);

    await screen.findByText("Metric Set Admin Workbench");
    await user.click(screen.getByRole("button", { name: /Metric View/i }));
    expect(await screen.findByText("Metric View")).toBeTruthy();
    expect(screen.getByText("Update current value")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Access Keys/i }));
    expect(await screen.findByText("Authentication keys")).toBeTruthy();
    expect(screen.getByText("Codex Metrics Key")).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: FAIL because `Metric Set Admin Workbench`, `Save Requirements`, and the separated Metric View/Access Keys labels do not exist yet.

### Task 2: Implement Metrics Admin Workbench UI

**Files:**
- Modify: `src/renderer/features/metrics/metrics-workspace.tsx`

- [ ] **Step 1: Replace tab model and add workbench helpers**

Change:

```ts
type MetricsTab = "sets" | "registry" | "keys";
```

to:

```ts
type MetricsTab = "sets" | "values" | "keys";
```

Add helpers near `treeMetricIds`:

```ts
const selectedTreeItem = draftItems.find((item) => item.metric_id === selectedMetricId);
const selectedMetricPath = selectedMetric ? metricPathForItem(selectedTreeItem, draftItems, metricsById) : "";
const saveRequirements = selectedMetric
  ? metricSaveRequirements(metricDraft, selectedTreeItem)
  : ["Select a Metric to edit its save requirements."];
```

- [ ] **Step 2: Make header and tabs match the admin workflow**

Change the header title/body to:

```tsx
<span className="type-pill type-verification">Metric Set Admin</span>
<h2>Metrics Management</h2>
<p>Maintain Metric Sets, L1/L2/L3 definitions, associated Domains, read/write people, Access Keys, and auditable value updates.</p>
```

Change tabs to:

```tsx
<span>Metric Sets</span>
<span>Metric View</span>
<span>Access Keys</span>
```

The `Metric View` tab uses `activeTab === "values"`.

- [ ] **Step 3: Replace the sets tab with a three-zone workbench**

In the `activeTab === "sets"` branch, render:

```tsx
<div className="metrics-admin-grid">
  <aside className="metrics-side-panel">...</aside>
  <main className="metrics-main-panel metrics-workbench-main" aria-label="Metric Set Admin Workbench">...</main>
  <aside className="metrics-side-panel metrics-requirements-panel">...</aside>
</div>
```

The center panel header must include:

```tsx
<span className="panel-kicker">Metric Set Admin Workbench</span>
<h3>{tree?.metric_set.name ?? "Select a Metric Set"}</h3>
```

The hierarchy list renders L1/L2/L3 rows with no `Business direction` column and no current value.

- [ ] **Step 4: Add selected Metric Meta editor inside the workbench**

Render a section with `aria-label="Metric Meta"` containing `MetricDraftForm` with `mode="meta"`.

It must show:

```tsx
<SectionTitle icon={<ListTree size={18} />} title="Metric Meta" detail={selectedMetricPath || "Select a metric"} />
```

It must not show current value fields or Access Key content.

- [ ] **Step 5: Add Save Requirements panel**

Render `Save Requirements` in the right panel and list `saveRequirements`. Each item is displayed as a requirement row. Include a short authorization rule:

```tsx
Access Key proves email identity. Read/write people on the Metric decide access.
```

Do not include an API/MCP preview drawer.

### Task 3: Separate Metric View And Access Keys

**Files:**
- Modify: `src/renderer/features/metrics/metrics-workspace.tsx`

- [ ] **Step 1: Move value update UI to the values tab**

The `activeTab === "values"` branch should show:

```tsx
<SectionTitle icon={<History size={18} />} title="Metric View" detail="Current values and auditable updates" />
```

Metric cards list readable metrics and show current value. Selecting a metric opens value update fields.

- [ ] **Step 2: Keep Access Keys independent**

The `activeTab === "keys"` branch should keep key creation/list/revoke only. Rename title to `Authentication keys`.

### Task 4: Styles For Workbench And Tree-Table

**Files:**
- Modify: `src/renderer/styles.css`

- [ ] **Step 1: Add grid and tree styles**

Add classes:

```css
.metrics-admin-grid { display: grid; grid-template-columns: minmax(260px, 320px) minmax(0, 1fr) minmax(260px, 320px); gap: 14px; flex: 1; min-height: 0; }
.metrics-workbench-main { overflow-y: auto; }
.metric-tree-list { display: grid; gap: 8px; min-height: 0; overflow-y: auto; padding-right: 2px; }
.metric-tree-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; min-height: 48px; padding: 9px 10px; background: #f8f7f1; border: 1px solid #e5e1d5; border-radius: 8px; text-align: left; }
.metric-tree-row.active { background: #eef6f0; border-color: #83aa9d; }
.metric-tree-row.level-L2 { margin-left: 24px; }
.metric-tree-row.level-L3 { margin-left: 48px; }
.metric-level-pill { display: inline-flex; align-items: center; justify-content: center; min-width: 32px; height: 24px; border-radius: 999px; background: #e8f0ed; color: #23463e; font-size: 11px; font-weight: 800; }
.metric-meta-card, .requirements-list, .metric-view-layout { display: grid; gap: 12px; }
.requirement-row { padding: 10px; background: #f8f7f1; border: 1px solid #e5e1d5; border-radius: 8px; color: #33413d; font-size: 13px; }
```

- [ ] **Step 2: Add responsive fallback**

Inside `@media (max-width: 980px)`, add:

```css
.metrics-admin-grid,
.metric-view-layout {
  grid-template-columns: 1fr;
}
```

### Task 5: Run Verification

**Files:**
- Test: `src/renderer/features/metrics/metrics-workspace.test.tsx`
- Verify: `src/renderer/features/metrics/metrics-workspace.tsx`, `src/renderer/styles.css`

- [ ] **Step 1: Run focused test**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx
```

Expected: PASS.

- [ ] **Step 2: Run focused typecheck/build gate**

Run:

```bash
npm run typecheck
```

Expected: exit code 0.

- [ ] **Step 3: Run renderer smoke test set**

Run:

```bash
npm test -- src/renderer/features/metrics/metrics-workspace.test.tsx src/renderer/app-constants.test.ts src/renderer/i18n.test.tsx
```

Expected: PASS.

