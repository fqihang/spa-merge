import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import type { Metric, MetricAccessKey, MetricListResponse, MetricOrganization, MetricSet, MetricSetTree, MetricUpdate } from "../../types";
import { MetricsWorkspace } from "./metrics-workspace";

const api = vi.hoisted(() => ({
  createMetric: vi.fn(),
  createMetricAccessKey: vi.fn(),
  createMetricSet: vi.fn(),
  deleteMetric: vi.fn(),
  deleteMetricSet: vi.fn(),
  loadMetricAuditLog: vi.fn(),
  loadMetricAccessKeys: vi.fn(),
  loadMetricOrganization: vi.fn(),
  loadMetricSetTree: vi.fn(),
  loadMetricSets: vi.fn(),
  loadMetricUpdates: vi.fn(),
  loadMergePortalMetricsList: vi.fn(),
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
    {
      id: "domain-payment",
      product_line_key: "ShopeePay",
      key: "payment-processing",
      name: "Payment Processing",
      pic_email: "qihang.feng@shopee.com",
      created_at: now,
      updated_at: now
    },
    {
      id: "domain-acquire",
      product_line_key: "ShopeePay",
      key: "acquire-services",
      name: "Acquire Services",
      pic_email: "qihang.feng@shopee.com",
      created_at: now,
      updated_at: now
    }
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
    {
      id: "item-l1",
      metric_set_id: metricSet.id,
      metric_id: "metric-overall-growth",
      level: "L1",
      parent_metric_id: "",
      sort_order: 1,
      display_name_override: "",
      rollup_note: "",
      created_at: now,
      updated_at: now
    },
    {
      id: "item-l2",
      metric_set_id: metricSet.id,
      metric_id: "metric-monee",
      level: "L2",
      parent_metric_id: "metric-overall-growth",
      sort_order: 2,
      display_name_override: "",
      rollup_note: "",
      created_at: now,
      updated_at: now
    }
  ]
};

const accessKeys: MetricAccessKey[] = [
  {
    id: "key-1",
    email: "qihang.feng@shopee.com",
    name: "Codex Metrics Key",
    public_key: "ssh-ed25519 AAA",
    fingerprint: "SHA256:test",
    scopes: ["metric:read", "metric:write"],
    created_at: now,
    last_used_at: "",
    revoked_at: "",
    expires_at: ""
  }
];

const auditLog: MetricUpdate[] = [
  {
    id: "update-metric-monee",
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
];

const metricListResponse: MetricListResponse = {
  principal: {
    email: "qihang.feng@shopee.com",
    key_fingerprint: "SHA256:test",
    scopes: ["metric:read", "metric_set:read"]
  },
  metrics: [
    {
      id: "metric-overall-growth",
      key: "overall-growth",
      name: "Overall Growth",
      product_line_key: "ShopeePay",
      value_type: "string",
      current_value: "",
      current_value_as_of: now,
      updated_at: now,
      definition_text: "Top-level growth health.",
      last_update_reason: "Weekly refresh",
      detail_target: { product_line_key: "ShopeePay", metric_id: "metric-overall-growth" },
      domains: ["payment-processing"],
      owner_emails: ["qihang.feng@shopee.com"],
      readable_by_principal: true,
      writable_by_principal: true,
      metric_sets: [{ id: "set-growth", name: "ShopeePay Growth & PnL", level: "L1", path: ["Overall Growth"] }]
    },
    {
      id: "metric-monee",
      key: "monee-mp-buyer-adoption",
      name: "Monee MP Buyer Adoption",
      product_line_key: "ShopeePay",
      value_type: "percent",
      current_value: "42%",
      current_value_as_of: now,
      updated_at: now,
      definition_text: "Share of MP buyers adopting Monee.",
      last_update_reason: "Weekly refresh",
      detail_target: { product_line_key: "ShopeePay", metric_id: "metric-monee" },
      domains: ["payment-processing", "acquire-services"],
      owner_emails: ["qihang.feng@shopee.com"],
      readable_by_principal: true,
      writable_by_principal: false,
      metric_sets: [
        {
          id: "set-growth",
          name: "ShopeePay Growth & PnL",
          level: "L2",
          path: ["Overall Growth", "Monee MP Buyer Adoption"]
        }
      ]
    }
  ],
  metric_set_trees: [
    {
      id: "set-growth",
      name: "ShopeePay Growth & PnL",
      nodes: [
        {
          level: "L1",
          metric_id: "metric-overall-growth",
          key: "overall-growth",
          name: "Overall Growth",
          current_value: "",
          current_value_as_of: now,
          value_type: "string",
          domains: ["payment-processing"],
          writable_by_principal: true,
          children: [
            {
              level: "L2",
              metric_id: "metric-monee",
              key: "monee-mp-buyer-adoption",
              name: "Monee MP Buyer Adoption",
              current_value: "42%",
              current_value_as_of: now,
              value_type: "percent",
              domains: ["payment-processing", "acquire-services"],
              writable_by_principal: false,
              children: []
            }
          ]
        }
      ]
    }
  ],
  warnings: []
};

function mockMetricsApi() {
  api.loadMetricAuditLog.mockResolvedValue(auditLog);
  api.loadMetricOrganization.mockResolvedValue(organization);
  api.loadMetrics.mockResolvedValue(metrics);
  api.loadMetricSets.mockResolvedValue([metricSet]);
  api.loadMetricSetTree.mockResolvedValue(tree);
  api.loadMetricUpdates.mockResolvedValue([]);
  api.loadMergePortalMetricsList.mockResolvedValue(metricListResponse);
  api.loadMetricAccessKeys.mockResolvedValue(accessKeys);
  api.deleteMetric.mockResolvedValue({ ...metrics[0], status: "archived" });
  api.deleteMetricSet.mockResolvedValue({ ...metricSet, status: "archived" });
}

describe("MetricsWorkspace admin workbench", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockMetricsApi();
  });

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

  it("shows domain, permission summary, and status in the hierarchy tree", async () => {
    render(<MetricsWorkspace t={createTranslator("en")} />);

    const structure = await screen.findByLabelText("Metric Set Structure");
    expect(await within(structure).findByText("Hierarchy")).toBeTruthy();
    expect(within(structure).getByText("Domains")).toBeTruthy();
    expect(within(structure).getByText("Permissions")).toBeTruthy();
    expect(within(structure).getByText("Status")).toBeTruthy();
    expect(within(structure).getByText("Payment Processing, Acquire Services")).toBeTruthy();
    expect(within(structure).getByText("1 read / 1 write")).toBeTruthy();
    expect(within(structure).getAllByText("Ready").length).toBeGreaterThan(0);
  });

  it("keeps save validation inside the Metric Meta Drawer", async () => {
    render(<MetricsWorkspace t={createTranslator("en")} />);

    const drawer = await screen.findByLabelText("Metric Meta Drawer");
    expect(within(drawer).getByText("Save readiness")).toBeTruthy();
    expect(within(drawer).getByText("Metric name")).toBeTruthy();
    expect(within(drawer).getByText("Associated Domain")).toBeTruthy();
    expect(within(drawer).getAllByText("Read-write people").length).toBeGreaterThan(0);
    expect(within(drawer).queryByText("Current value")).toBeNull();
    expect(within(drawer).queryByText("Access Keys")).toBeNull();
  });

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

  it("archives a metric from the Metric Meta Drawer after confirmation", async () => {
    const user = userEvent.setup();
    render(<MetricsWorkspace t={createTranslator("en")} />);

    const drawer = await screen.findByLabelText("Metric Meta Drawer");
    await user.click(within(drawer).getByRole("button", { name: /Delete metric/i }));

    const dialog = await screen.findByRole("alertdialog", { name: /Confirm delete metric/i });
    expect(within(dialog).getByText(/create an Audit Log entry/i)).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: /Confirm delete/i }));

    await waitFor(() => {
      expect(api.deleteMetric).toHaveBeenCalledWith("metric-overall-growth", "qihang.feng@shopee.com");
    });
  });

  it("archives a Metric Set from the selector after confirmation", async () => {
    const user = userEvent.setup();
    render(<MetricsWorkspace t={createTranslator("en")} />);

    await screen.findByLabelText("Metric Set selector");
    await user.click(screen.getByRole("button", { name: /Delete Metric Set/i }));

    const dialog = await screen.findByRole("alertdialog", { name: /Confirm delete metric set/i });
    expect(within(dialog).getByText(/archive this Metric Set/i)).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: /Confirm delete/i }));

    await waitFor(() => {
      expect(api.deleteMetricSet).toHaveBeenCalledWith("set-growth", "qihang.feng@shopee.com");
    });
  });

  it("edits Metric Meta without current value or Access Key controls", async () => {
    render(<MetricsWorkspace t={createTranslator("en")} />);

    const meta = await screen.findByLabelText("Metric Meta Drawer");
    expect(within(meta).getByText("Associated Domains")).toBeTruthy();
    expect(within(meta).getByText("Read-only people")).toBeTruthy();
    expect(within(meta).getAllByText("Read-write people").length).toBeGreaterThan(0);
    expect(within(meta).queryByText("Current value")).toBeNull();
    expect(within(meta).queryByText("Access Keys")).toBeNull();
  });

  it("disables Metric Meta edits when the actor lacks write ACL", async () => {
    const user = userEvent.setup();
    render(<MetricsWorkspace t={createTranslator("en")} />);

    await screen.findByLabelText("Metric Meta Drawer");
    await user.clear(screen.getByLabelText("Actor email"));
    await user.type(screen.getByLabelText("Actor email"), "reader@shopee.com");

    const meta = screen.getByLabelText("Metric Meta Drawer");
    expect(within(meta).getByText("Read only")).toBeTruthy();
    expect((within(meta).getByLabelText("Name") as HTMLInputElement).disabled).toBe(true);
    expect((within(meta).getByRole("button", { name: /Save metric/i }) as HTMLButtonElement).disabled).toBe(true);
    expect((within(meta).getByRole("button", { name: /Delete metric/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows My Metrics as a read-only Merge Portal metric list and keeps keys in Access Keys", async () => {
    const user = userEvent.setup();
    render(<MetricsWorkspace t={createTranslator("en")} />);

    await screen.findByLabelText("Metric Set Structure");
    await user.click(screen.getByRole("button", { name: /My Metrics/i }));

    const myMetrics = await screen.findByLabelText("My Metrics");
    expect(within(myMetrics).getByRole("heading", { name: "My Metrics" })).toBeTruthy();
    expect(api.loadMergePortalMetricsList).not.toHaveBeenCalled();
    await user.click(within(myMetrics).getByRole("button", { name: /Refresh/i }));
    expect((await within(myMetrics).findAllByText("Monee MP Buyer Adoption")).length).toBeGreaterThan(0);
    expect(within(myMetrics).getAllByText("ShopeePay Growth & PnL").length).toBeGreaterThan(0);
    expect(within(myMetrics).getAllByText("42%").length).toBeGreaterThan(0);
    expect(within(myMetrics).queryByText("Update current value")).toBeNull();
    expect(within(myMetrics).queryByRole("button", { name: /Save value update/i })).toBeNull();

    await waitFor(() => {
      expect(api.loadMergePortalMetricsList).toHaveBeenCalledWith({ accesskey: "SHA256:test", product_line_key: "ShopeePay" });
    });

    await user.click(screen.getByRole("button", { name: /Access Keys/i }));
    expect(await screen.findByText("Authentication keys")).toBeTruthy();
    expect(screen.getByText("Codex Metrics Key")).toBeTruthy();
  });

  it("keeps My Metrics read-only even when the returned metric is writable", async () => {
    const user = userEvent.setup();
    render(<MetricsWorkspace t={createTranslator("en")} />);

    await screen.findByText("Metric Sets");
    await user.click(screen.getByRole("button", { name: /My Metrics/i }));

    const myMetrics = await screen.findByLabelText("My Metrics");
    await user.click(within(myMetrics).getByRole("button", { name: /Refresh/i }));
    await within(myMetrics).findAllByText("Monee MP Buyer Adoption");
    expect(within(myMetrics).getAllByText("Read/write").length).toBeGreaterThan(0);
    expect(within(myMetrics).getAllByText("Read only").length).toBeGreaterThan(0);
    expect(within(myMetrics).queryByLabelText("Reason")).toBeNull();
    expect(within(myMetrics).queryByRole("button", { name: /Save/i })).toBeNull();
  });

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
});
