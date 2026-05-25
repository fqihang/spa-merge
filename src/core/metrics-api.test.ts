import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "./db";
import { createServer } from "./server";
import type { Metric, MetricSetTree, MetricUpdate } from "../shared/types";

async function withMetricsApi(
  run: (context: { baseUrl: string; store: MemoryStore }) => Promise<void>
): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spa-metrics-api-test-"));
  const store = new MemoryStore(path.join(dir, "spa.sqlite"));
  const { app } = createServer(store);
  const server = await new Promise<Server>((resolve) => {
    const nextServer = app.listen(0, "127.0.0.1", () => resolve(nextServer));
  });
  const address = server.address() as AddressInfo;
  try {
    await run({ baseUrl: `http://127.0.0.1:${address.port}`, store });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function readJson<T>(response: Response): Promise<T> {
  return response.json() as Promise<T>;
}

describe("metrics API key permissions", () => {
  afterEach(() => {
    delete process.env.SPA_DB_PATH;
  });

  it("filters key reads by metric ACL and records key fingerprint on authorized writes", async () => {
    await withMetricsApi(async ({ baseUrl, store }) => {
      const ownerMetric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "api-owned-metric",
        name: "API Owned Metric",
        value_type: "number",
        current_value: "10",
        domains: ["payment-processing"],
        read_acl: ["owner@example.com"],
        write_acl: ["owner@example.com"],
        actor_email: "owner@example.com"
      });
      const otherMetric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "api-denied-metric",
        name: "API Denied Metric",
        value_type: "number",
        current_value: "20",
        domains: ["payment-processing"],
        read_acl: ["other@example.com"],
        write_acl: ["other@example.com"],
        actor_email: "other@example.com"
      });
      const key = store.createMetricAccessKey({
        email: "owner@example.com",
        name: "Owner API key",
        public_key: "ssh-ed25519 AAAAC3NzaMetricApiOwner owner@example.com",
        scopes: ["metric:read", "metric:write", "metric_set:read"]
      });
      const set = store.createMetricSet({
        product_line_key: "ShopeePay",
        key: "api-acl-set",
        name: "API ACL Set",
        admin_emails: ["owner@example.com"],
        actor_email: "owner@example.com"
      });
      store.saveMetricSetItems(
        set.id,
        [
          { metric_id: ownerMetric.id, level: "L1", sort_order: 1 },
          { metric_id: otherMetric.id, level: "L1", sort_order: 2 }
        ],
        "owner@example.com"
      );
      const headers = {
        authorization: `MetricKey ${key.fingerprint}`,
        "content-type": "application/json"
      };

      const metricsResponse = await fetch(`${baseUrl}/metrics?product_line_key=ShopeePay`, { headers });
      const metrics = await readJson<Metric[]>(metricsResponse);
      expect(metricsResponse.status).toBe(200);
      expect(metrics.map((metric) => metric.id)).toContain(ownerMetric.id);
      expect(metrics.map((metric) => metric.id)).not.toContain(otherMetric.id);

      const treeResponse = await fetch(`${baseUrl}/metric-sets/${set.id}/tree`, { headers });
      const tree = await readJson<MetricSetTree>(treeResponse);
      expect(treeResponse.status).toBe(200);
      expect(tree.metrics.map((metric) => metric.id)).toEqual([ownerMetric.id]);
      expect(tree.items.map((item) => item.metric_id)).toEqual([ownerMetric.id]);

      const updateResponse = await fetch(`${baseUrl}/metrics/${ownerMetric.id}/value`, {
        method: "POST",
        headers,
        body: JSON.stringify({ current_value: "11", reason: "API recompute" })
      });
      const updated = await readJson<Metric>(updateResponse);
      expect(updateResponse.status).toBe(200);
      expect(updated.current_value).toBe("11");
      expect(updated.updated_by).toBe("owner@example.com");

      const updates = store.listMetricUpdates(ownerMetric.id);
      expect(updates[0]).toMatchObject({
        actor_email: "owner@example.com",
        actor_key_fingerprint: key.fingerprint,
        reason: "API recompute",
        source: "api",
        update_type: "value"
      });

      const deniedResponse = await fetch(`${baseUrl}/metrics/${otherMetric.id}/value`, {
        method: "POST",
        headers,
        body: JSON.stringify({ current_value: "21", reason: "Should fail" })
      });
      expect(deniedResponse.status).toBe(403);
    });
  });

  it("requires write scope even when the email has metric write ACL", async () => {
    await withMetricsApi(async ({ baseUrl, store }) => {
      const metric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "read-only-key-metric",
        name: "Read Only Key Metric",
        value_type: "number",
        current_value: "1",
        domains: ["payment-processing"],
        read_acl: ["owner@example.com"],
        write_acl: ["owner@example.com"],
        actor_email: "owner@example.com"
      });
      const key = store.createMetricAccessKey({
        email: "owner@example.com",
        name: "Owner read key",
        public_key: "ssh-ed25519 AAAAC3NzaMetricReadOnly owner@example.com",
        scopes: ["metric:read"]
      });

      const response = await fetch(`${baseUrl}/metrics/${metric.id}/value`, {
        method: "POST",
        headers: {
          authorization: `MetricKey ${key.fingerprint}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({ current_value: "2", reason: "Should fail" })
      });

      expect(response.status).toBe(403);
      expect(store.getMetric(metric.id)?.current_value).toBe("1");
    });
  });

  it("allows public metric reads while still enforcing private metric ACLs", async () => {
    await withMetricsApi(async ({ baseUrl, store }) => {
      const publicMetric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "public-readable-metric",
        name: "Public Readable Metric",
        value_type: "number",
        current_value: "100",
        domains: ["payment-processing"],
        read_acl: [],
        write_acl: ["owner@example.com"],
        actor_email: "owner@example.com"
      });
      const privateMetric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "private-readable-metric",
        name: "Private Readable Metric",
        value_type: "number",
        current_value: "200",
        domains: ["payment-processing"],
        read_acl: ["owner@example.com"],
        write_acl: ["owner@example.com"],
        actor_email: "owner@example.com"
      });
      const key = store.createMetricAccessKey({
        email: "reader@example.com",
        name: "Reader API key",
        public_key: "ssh-ed25519 AAAAC3NzaPublicReader reader@example.com",
        scopes: ["metric:read"]
      });
      const headers = { authorization: `MetricKey ${key.fingerprint}` };

      const metricsResponse = await fetch(`${baseUrl}/metrics?product_line_key=ShopeePay`, { headers });
      const metrics = await readJson<Metric[]>(metricsResponse);
      expect(metricsResponse.status).toBe(200);
      expect(metrics.map((metric) => metric.id)).toContain(publicMetric.id);
      expect(metrics.map((metric) => metric.id)).not.toContain(privateMetric.id);

      const publicResponse = await fetch(`${baseUrl}/metrics/${publicMetric.id}`, { headers });
      expect(publicResponse.status).toBe(200);

      const privateResponse = await fetch(`${baseUrl}/metrics/${privateMetric.id}`, { headers });
      expect(privateResponse.status).toBe(403);
    });
  });

  it("archives metrics through authorized keys and records status audit logs", async () => {
    await withMetricsApi(async ({ baseUrl, store }) => {
      const metric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "delete-audit-metric",
        name: "Delete Audit Metric",
        value_type: "number",
        current_value: "1",
        domains: ["payment-processing"],
        read_acl: ["owner@example.com"],
        write_acl: ["owner@example.com"],
        actor_email: "owner@example.com"
      });
      const key = store.createMetricAccessKey({
        email: "owner@example.com",
        name: "Owner write key",
        public_key: "ssh-ed25519 AAAAC3NzaDeleteMetric owner@example.com",
        scopes: ["metric:read", "metric:write"]
      });

      const response = await fetch(`${baseUrl}/metrics/${metric.id}`, {
        method: "DELETE",
        headers: { authorization: `MetricKey ${key.fingerprint}` }
      });
      const archived = await readJson<Metric>(response);
      expect(response.status).toBe(200);
      expect(archived.status).toBe("archived");
      expect(archived.updated_by).toBe("owner@example.com");

      const updates = store.listMetricUpdates(metric.id);
      expect(updates).toContainEqual(
        expect.objectContaining({
          actor_email: "owner@example.com",
          actor_key_fingerprint: key.fingerprint,
          reason: "Metric deleted from Metrics Management",
          source: "api",
          update_type: "status"
        })
      );

      const auditResponse = await fetch(`${baseUrl}/metric-audit-log?limit=5`);
      const auditLog = await readJson<MetricUpdate[]>(auditResponse);
      expect(auditResponse.status).toBe(200);
      expect(auditLog.some((entry) => entry.metric_id === metric.id && entry.update_type === "status")).toBe(false);

      const authorizedAuditResponse = await fetch(`${baseUrl}/metric-audit-log?limit=5`, {
        headers: { authorization: `MetricKey ${key.fingerprint}` }
      });
      const authorizedAuditLog = await readJson<MetricUpdate[]>(authorizedAuditResponse);
      expect(authorizedAuditResponse.status).toBe(200);
      expect(authorizedAuditLog.some((entry) => entry.metric_id === metric.id && entry.update_type === "status")).toBe(true);
    });
  });

  it("uses Merge Portal actor email headers for UI reads and writes without leaking private metrics to anonymous requests", async () => {
    await withMetricsApi(async ({ baseUrl, store }) => {
      const privateMetric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "ui-private-metric",
        name: "UI Private Metric",
        value_type: "number",
        current_value: "7",
        domains: ["payment-processing"],
        read_acl: ["owner@example.com"],
        write_acl: ["owner@example.com"],
        actor_email: "owner@example.com"
      });
      const publicMetric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "ui-public-metric",
        name: "UI Public Metric",
        value_type: "number",
        current_value: "3",
        domains: ["payment-processing"],
        read_acl: [],
        write_acl: ["owner@example.com"],
        actor_email: "owner@example.com"
      });

      const anonymousResponse = await fetch(`${baseUrl}/metrics?product_line_key=ShopeePay`);
      const anonymousMetrics = await readJson<Metric[]>(anonymousResponse);
      expect(anonymousResponse.status).toBe(200);
      expect(anonymousMetrics.map((metric) => metric.id)).toContain(publicMetric.id);
      expect(anonymousMetrics.map((metric) => metric.id)).not.toContain(privateMetric.id);

      const uiHeaders = {
        "content-type": "application/json",
        "x-metric-actor-email": "owner@example.com"
      };
      const uiReadResponse = await fetch(`${baseUrl}/metrics?product_line_key=ShopeePay`, { headers: uiHeaders });
      const uiMetrics = await readJson<Metric[]>(uiReadResponse);
      expect(uiReadResponse.status).toBe(200);
      expect(uiMetrics.map((metric) => metric.id)).toContain(privateMetric.id);

      const uiWriteResponse = await fetch(`${baseUrl}/metrics/${privateMetric.id}/value`, {
        method: "POST",
        headers: uiHeaders,
        body: JSON.stringify({ current_value: "8", reason: "UI edit" })
      });
      expect(uiWriteResponse.status).toBe(200);
      expect(store.getMetric(privateMetric.id)?.current_value).toBe("8");
      expect(store.listMetricUpdates(privateMetric.id)[0]).toMatchObject({
        actor_email: "owner@example.com",
        actor_key_fingerprint: "",
        reason: "UI edit",
        source: "ui",
        update_type: "value"
      });
    });
  });

  it("archives metric sets through admin keys and records one audit row per affected metric", async () => {
    await withMetricsApi(async ({ baseUrl, store }) => {
      const metric = store.createMetric({
        product_line_key: "ShopeePay",
        key: "metric-set-delete-audit",
        name: "Metric Set Delete Audit",
        value_type: "number",
        current_value: "1",
        domains: ["payment-processing"],
        read_acl: ["admin@example.com"],
        write_acl: ["admin@example.com"],
        actor_email: "admin@example.com"
      });
      const metricSet = store.createMetricSet({
        product_line_key: "ShopeePay",
        key: "delete-audit-set",
        name: "Delete Audit Set",
        admin_emails: ["admin@example.com"],
        actor_email: "admin@example.com"
      });
      store.saveMetricSetItems(metricSet.id, [{ metric_id: metric.id, level: "L1" }], "admin@example.com");
      const key = store.createMetricAccessKey({
        email: "admin@example.com",
        name: "Metric Set admin key",
        public_key: "ssh-ed25519 AAAAC3NzaDeleteMetricSet admin@example.com",
        scopes: ["metric_set:read", "metric_set:write"]
      });

      const response = await fetch(`${baseUrl}/metric-sets/${metricSet.id}`, {
        method: "DELETE",
        headers: { authorization: `MetricKey ${key.fingerprint}` }
      });
      expect(response.status).toBe(200);
      expect(store.listMetricSets({ product_line_key: "ShopeePay", status: "archived" }).map((set) => set.id)).toContain(metricSet.id);

      const updates = store.listMetricUpdates(metric.id);
      expect(updates).toContainEqual(
        expect.objectContaining({
          actor_email: "admin@example.com",
          actor_key_fingerprint: key.fingerprint,
          reason: "Metric set archived",
          source: "api",
          update_type: "status"
        })
      );
    });
  });
});
