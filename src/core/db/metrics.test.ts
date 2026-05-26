import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MemoryStore } from "../db";

function makeMetricStore(): { dir: string; store: MemoryStore } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-metrics-test-"));
  return { dir, store: new MemoryStore(path.join(dir, "spa.sqlite")) };
}

describe("metrics management store", () => {
  it("seeds product lines, domains, starter metrics, and a starter metric set", () => {
    const { dir, store } = makeMetricStore();
    try {
      const org = store.getMetricOrganization();
      const metrics = store.listMetrics({ product_line_key: "ShopeePay" });
      const sets = store.listMetricSets({ product_line_key: "ShopeePay" });

      expect(org.product_lines.map((line) => line.key)).toContain("ShopeePay");
      expect(org.domains.map((domain) => domain.key)).toEqual(
        expect.arrayContaining(["payment-processing", "merchant-services", "promotion"])
      );
      expect(metrics.map((metric) => metric.key)).toEqual(
        expect.arrayContaining(["mau", "overall-spp-mtu", "overall-spp-mtu-total-mtu", "wallet-and-overall-cost-optimisation"])
      );
      expect(sets.map((set) => set.key)).toContain("shopeepay-growth-pnl");
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("creates metrics, updates values, and records actor update history", () => {
    const { dir, store } = makeMetricStore();
    try {
      const metric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "risk-adjusted-success-rate",
        name: "Risk Adjusted Success Rate",
        definition_text: "Successful payments after risk checks divided by eligible attempts.",
        definition_sql: "SELECT success_after_risk * 1.0 / NULLIF(eligible_attempts, 0) AS rate FROM payment_risk_daily",
        value_type: "percent",
        current_value: "70%",
        current_value_raw: "0.70",
        domains: ["payment-processing"],
        read_acl: ["ops@example.com"],
        write_acl: ["owner@example.com"],
        actor_email: "Owner@Example.com"
      });

      const updated = store.updateMetricValue(metric.id, {
        current_value: "71%",
        current_value_raw: "0.71",
        current_value_as_of: "2026-05-24",
        actor_email: "Analyst@Example.com",
        reason: "Daily recompute",
        source: "api"
      });
      const updates = store.listMetricUpdates(metric.id);

      expect(updated.current_value).toBe("71%");
      expect(updated.updated_by).toBe("analyst@example.com");
      expect(updates[0]).toMatchObject({
        update_type: "value",
        actor_email: "analyst@example.com",
        reason: "Daily recompute",
        source: "api"
      });
      expect(updates[0].after).toMatchObject({ current_value: "71%", current_value_raw: "0.71" });
      expect(updates.some((entry) => entry.update_type === "definition")).toBe(true);
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects metric definitions without write ACL or configured domains", () => {
    const { dir, store } = makeMetricStore();
    try {
      expect(() =>
        store.createMetric({
          product_line_key: "ShopeePay",
          key: "missing-write-acl",
          name: "Missing Write ACL",
          value_type: "number",
          domains: ["payment-processing"],
          actor_email: "owner@example.com"
        })
      ).toThrow("metric write ACL requires at least one email");

      expect(() =>
        store.createMetric({
          product_line_key: "ShopeePay",
          key: "missing-domain",
          name: "Missing Domain",
          value_type: "number",
          write_acl: ["owner@example.com"],
          actor_email: "owner@example.com"
        })
      ).toThrow("metric requires at least one domain");

      expect(() =>
        store.createMetric({
          product_line_key: "ShopeePay",
          key: "invalid-domain",
          name: "Invalid Domain",
          value_type: "number",
          domains: ["not-a-domain"],
          write_acl: ["owner@example.com"],
          actor_email: "owner@example.com"
        })
      ).toThrow("metric domain not found: not-a-domain");
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("saves L1/L2/L3 metric set hierarchy and rejects invalid parent relationships", () => {
    const { dir, store } = makeMetricStore();
    try {
      const set = store.createMetricSet({
        product_line_key: "ShopeePay",
        key: "merchant-risk-tree",
        name: "Merchant Risk Tree",
        admin_emails: ["admin@example.com"],
        actor_email: "admin@example.com"
      });
      const l1 = store.createMetric({
        product_line_key: "ShopeePay",
        key: "merchant-health",
        name: "Merchant Health",
        value_type: "number",
        domains: ["merchant-services"],
        write_acl: ["admin@example.com"],
        actor_email: "admin@example.com"
      });
      const l2 = store.createMetric({
        product_line_key: "ShopeePay",
        key: "merchant-risk-exposure",
        name: "Merchant Risk Exposure",
        value_type: "currency",
        domains: ["merchant-services"],
        write_acl: ["admin@example.com"],
        actor_email: "admin@example.com"
      });
      const l3 = store.createMetric({
        product_line_key: "ShopeePay",
        key: "merchant-manual-review-count",
        name: "Merchant Manual Review Count",
        value_type: "number",
        domains: ["merchant-services"],
        write_acl: ["admin@example.com"],
        actor_email: "admin@example.com"
      });

      const tree = store.saveMetricSetItems(
        set.id,
        [
          { metric_id: l1.id, level: "L1", sort_order: 1 },
          { metric_id: l2.id, level: "L2", parent_metric_id: l1.id, sort_order: 2 },
          { metric_id: l3.id, level: "L3", parent_metric_id: l2.id, sort_order: 3 }
        ],
        "admin@example.com"
      );

      expect(tree.items).toHaveLength(3);
      expect(tree.items.find((item) => item.metric_id === l3.id)).toMatchObject({
        level: "L3",
        parent_metric_id: l2.id
      });
      expect(() => store.saveMetricSetItems(set.id, [{ metric_id: l2.id, level: "L2" }], "admin@example.com")).toThrow(
        "L2 metric requires a parent"
      );
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("registers and revokes email-bound metric access keys", () => {
    const { dir, store } = makeMetricStore();
    try {
      const key = store.createMetricAccessKey({
        email: "Owner@Example.com",
        name: "Owner read key",
        public_key: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIMetricAccessKeyForTests owner@example.com",
        scopes: ["metric:read", "metric_set:read", "org:read"]
      });

      expect(key.email).toBe("owner@example.com");
      expect(key.fingerprint).toMatch(/^SHA256:/);
      expect(store.listMetricAccessKeys({ email: "owner@example.com" })).toHaveLength(1);

      const revoked = store.revokeMetricAccessKey(key.id);
      expect(revoked.revoked_at).not.toBe("");
      expect(store.listMetricAccessKeys({ email: "owner@example.com" })).toHaveLength(0);
      expect(store.listMetricAccessKeys({ email: "owner@example.com", include_revoked: true })).toHaveLength(1);
    } finally {
      store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
