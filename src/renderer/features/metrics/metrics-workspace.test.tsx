import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import type { Metric, MetricAccessKey, MetricOrganization, MetricSet, MetricSetTree } from "../../types";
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

function mockMetricsApi() {
  api.loadMetricOrganization.mockResolvedValue(organization);
  api.loadMetrics.mockResolvedValue(metrics);
  api.loadMetricSets.mockResolvedValue([metricSet]);
  api.loadMetricSetTree.mockResolvedValue(tree);
  api.loadMetricUpdates.mockResolvedValue([]);
  api.loadMetricAccessKeys.mockResolvedValue(accessKeys);
}

describe("MetricsWorkspace admin workbench", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockMetricsApi();
  });

  it("opens on a Metric Set Admin workbench with Save Requirements and no business direction column", async () => {
    render(<MetricsWorkspace t={createTranslator("en")} />);

    expect(await screen.findByText("Metric Set Admin Workbench")).toBeTruthy();
    const requirements = screen.getByLabelText("Save Requirements");
    expect(within(requirements).getByText("Save Requirements")).toBeTruthy();
    expect(within(requirements).getByText("Associated Domain")).toBeTruthy();
    expect(within(requirements).getByText("Read-write people")).toBeTruthy();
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
    expect(await screen.findByText("Update current value")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Access Keys/i }));
    expect(await screen.findByText("Authentication keys")).toBeTruthy();
    expect(screen.getByText("Codex Metrics Key")).toBeTruthy();
  });
});
