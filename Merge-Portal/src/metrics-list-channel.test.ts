import { describe, expect, it } from "vitest";
import { createMetricsListResponse } from "./metrics-list-channel";
import type { Metric, MetricSet, MetricSetTree } from "./metrics-api";
import type { MetricSshPrincipal } from "./metric-ssh-auth";

const principal: MetricSshPrincipal = {
  email: "owner@example.com",
  keyId: "key-owner",
  keyFingerprint: "SHA256:owner",
  scopes: ["metric:read"]
};

const metrics: Metric[] = [
  metric("l1", "overall-growth", "Overall Growth", [], ["owner@example.com"], ""),
  metric("l2-readable", "monee-adoption", "Monee Adoption", ["owner@example.com"], ["admin@example.com"], "42%"),
  metric("write-readable", "write-readable", "Write Readable", ["other@example.com"], ["owner@example.com"], "7"),
  metric("public", "public-metric", "Public Metric", [], ["admin@example.com"], "1"),
  metric("denied", "denied-metric", "Denied Metric", ["other@example.com"], ["other@example.com"], "99"),
  metric("readable-child", "readable-child", "Readable Child", ["owner@example.com"], ["admin@example.com"], "12"),
  { ...metric("deprecated", "deprecated-metric", "Deprecated Metric", ["owner@example.com"], ["owner@example.com"], "2"), status: "deprecated" },
  { ...metric("archived", "archived-metric", "Archived Metric", ["owner@example.com"], ["owner@example.com"], "0"), status: "archived" }
];

const metricSet: MetricSet = {
  id: "set-growth",
  product_line_key: "ShopeePay",
  key: "growth",
  name: "Growth",
  description: "",
  admin_emails: ["admin@example.com"],
  status: "active"
};

const tree: MetricSetTree = {
  metric_set: metricSet,
  metrics,
  items: [
    item("l1", "L1", "", 1),
    item("l2-readable", "L2", "l1", 2),
    item("denied", "L2", "l1", 3),
    item("public", "L1", "", 4),
    item("readable-child", "L3", "denied", 5),
    item("deprecated", "L1", "", 6),
    item("archived", "L1", "", 7)
  ]
};

describe("Merge Portal metrics_list channel", () => {
  it("filters by Metric Meta permission and omits archived metrics", () => {
    const response = createMetricsListResponse({
      principal,
      metrics,
      metricSets: [metricSet],
      metricSetTrees: [tree],
      filters: { product_line_key: "ShopeePay" }
    });

    expect(response.principal).toEqual({
      email: "owner@example.com",
      key_fingerprint: "SHA256:owner",
      scopes: ["metric:read"]
    });
    expect(response.metrics.map((candidate) => candidate.id)).toEqual(["l1", "l2-readable", "write-readable", "public", "readable-child"]);
    expect(response.metrics.find((candidate) => candidate.id === "write-readable")?.writable_by_principal).toBe(true);
    expect(response.metrics.find((candidate) => candidate.id === "l2-readable")?.writable_by_principal).toBe(false);
    expect(response.metrics.find((candidate) => candidate.id === "denied")).toBeUndefined();
    expect(response.metrics.find((candidate) => candidate.id === "deprecated")).toBeUndefined();
    expect(response.metrics.find((candidate) => candidate.id === "archived")).toBeUndefined();
  });

  it("preserves L1/L2/L3 composition after permission filtering", () => {
    const response = createMetricsListResponse({
      principal,
      metrics,
      metricSets: [metricSet],
      metricSetTrees: [tree],
      filters: { product_line_key: "ShopeePay" }
    });

    expect(response.metric_set_trees).toEqual([
      {
        id: "set-growth",
        name: "Growth",
        nodes: [
          expect.objectContaining({
            level: "L1",
            metric_id: "l1",
            name: "Overall Growth",
            children: [
              expect.objectContaining({
                level: "L2",
                metric_id: "l2-readable",
                name: "Monee Adoption",
                children: []
              })
            ]
          }),
          expect.objectContaining({
            level: "L1",
            metric_id: "public",
            name: "Public Metric",
            children: []
          }),
          expect.objectContaining({
            level: "L3",
            metric_id: "readable-child",
            name: "Readable Child",
            children: []
          })
        ]
      }
    ]);
    expect(response.metrics.find((candidate) => candidate.id === "l2-readable")?.metric_sets).toEqual([
      { id: "set-growth", name: "Growth", level: "L2", path: ["Overall Growth", "Monee Adoption"] }
    ]);
    expect(response.metrics.find((candidate) => candidate.id === "readable-child")?.metric_sets).toEqual([
      { id: "set-growth", name: "Growth", level: "L3", path: ["Readable Child"] }
    ]);
  });
});

function metric(id: string, key: string, name: string, read_acl: string[], write_acl: string[], current_value: string): Metric {
  return {
    id,
    product_line_key: "ShopeePay",
    key,
    name,
    definition_text: "",
    definition_sql: "",
    value_type: current_value.endsWith("%") ? "percent" : "number",
    current_value,
    domains: ["payment-processing"],
    read_acl,
    write_acl,
    created_by: "admin@example.com",
    updated_at: "2026-05-26T10:00:00.000Z",
    status: "active"
  };
}

function item(metric_id: string, level: "L1" | "L2" | "L3", parent_metric_id: string, sort_order: number) {
  return {
    metric_id,
    level,
    parent_metric_id,
    sort_order,
    display_name_override: "",
    rollup_note: ""
  };
}
