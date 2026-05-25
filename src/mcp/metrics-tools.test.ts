import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MemoryStore } from "../core/db";
import { mcpQueryMetrics, mcpReadMetricSet, mcpUpdateMetricValue } from "./metrics-tools";

function withStore(run: (store: MemoryStore) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-metrics-mcp-test-"));
  const store = new MemoryStore(path.join(dir, "spa.sqlite"));
  try {
    run(store);
  } finally {
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe("metrics MCP tools", () => {
  it("filters reads by access key email ACL and Metric Set hierarchy ACL", () => {
    withStore((store) => {
      const readableMetric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "mcp-readable",
        name: "MCP Readable",
        value_type: "number",
        current_value: "1",
        domains: ["payment-processing"],
        read_acl: ["reader@example.com"],
        write_acl: ["owner@example.com"],
        actor_email: "owner@example.com"
      });
      const hiddenMetric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "mcp-hidden",
        name: "MCP Hidden",
        value_type: "number",
        current_value: "2",
        domains: ["payment-processing"],
        read_acl: ["other@example.com"],
        write_acl: ["other@example.com"],
        actor_email: "other@example.com"
      });
      const metricSet = store.createMetricSet({
        product_line_key: "ShopeePay",
        key: "mcp-read-set",
        name: "MCP Read Set",
        admin_emails: ["owner@example.com"],
        actor_email: "owner@example.com"
      });
      store.saveMetricSetItems(
        metricSet.id,
        [
          { metric_id: readableMetric.id, level: "L1", sort_order: 1 },
          { metric_id: hiddenMetric.id, level: "L1", sort_order: 2 }
        ],
        "owner@example.com"
      );
      const key = store.createMetricAccessKey({
        email: "reader@example.com",
        name: "Reader MCP key",
        public_key: "ssh-ed25519 AAAAC3NzaMcpReader reader@example.com",
        scopes: ["metric:read", "metric_set:read"]
      });

      const metrics = mcpQueryMetrics(store, { access_key: key.fingerprint, product_line_key: "ShopeePay" });
      expect(metrics.map((metric) => metric.id)).toContain(readableMetric.id);
      expect(metrics.map((metric) => metric.id)).not.toContain(hiddenMetric.id);

      const tree = mcpReadMetricSet(store, { access_key: key.fingerprint, metric_set_id: metricSet.id });
      expect(tree.metrics.map((metric) => metric.id)).toEqual([readableMetric.id]);
      expect(tree.items.map((item) => item.metric_id)).toEqual([readableMetric.id]);
    });
  });

  it("requires write scope and write ACL before updating values, then records MCP audit source", () => {
    withStore((store) => {
      const metric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "mcp-update",
        name: "MCP Update",
        value_type: "number",
        current_value: "1",
        domains: ["payment-processing"],
        read_acl: ["writer@example.com"],
        write_acl: ["writer@example.com"],
        actor_email: "writer@example.com"
      });
      const readOnlyKey = store.createMetricAccessKey({
        email: "writer@example.com",
        name: "Read-only MCP key",
        public_key: "ssh-ed25519 AAAAC3NzaMcpReadOnly writer@example.com",
        scopes: ["metric:read"]
      });
      const writeKey = store.createMetricAccessKey({
        email: "writer@example.com",
        name: "Write MCP key",
        public_key: "ssh-ed25519 AAAAC3NzaMcpWrite writer@example.com",
        scopes: ["metric:read", "metric:write"]
      });

      expect(() =>
        mcpUpdateMetricValue(store, {
          access_key: readOnlyKey.fingerprint,
          current_value: "2",
          metric_id: metric.id
        })
      ).toThrow("metric access key missing scope: metric:write");

      const updated = mcpUpdateMetricValue(store, {
        access_key: writeKey.fingerprint,
        current_value: "2",
        metric_id: metric.id,
        reason: "MCP sync"
      });
      expect(updated.current_value).toBe("2");
      expect(store.listMetricUpdates(metric.id)[0]).toMatchObject({
        actor_email: "writer@example.com",
        actor_key_fingerprint: writeKey.fingerprint,
        reason: "MCP sync",
        source: "mcp",
        update_type: "value"
      });
    });
  });
});
