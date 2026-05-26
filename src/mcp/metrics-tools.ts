import type { MemoryStore } from "../core/db";
import { assertMetricWriteAccess, filterMetricSetTreeForPrincipal, metricEmailCanRead } from "../core/metrics-permission-policy";
import type { Metric, MetricFilters, MetricSetTree, MetricValueUpdateInput } from "../shared/types";
import type { MetricAccessKeyScope, MetricAccessPrincipal } from "../shared/types";

export type MetricsMcpCredentialInput = {
  access_key: string;
};

export type MetricsMcpQueryInput = MetricsMcpCredentialInput &
  Pick<MetricFilters, "domain" | "limit" | "product_line_key" | "q" | "status">;

export type MetricsMcpReadSetInput = MetricsMcpCredentialInput & {
  metric_set_id: string;
};

export type MetricsMcpUpdateValueInput = MetricsMcpCredentialInput & {
  current_value: string;
  current_value_as_of?: string;
  current_value_raw?: string;
  metric_id: string;
  reason?: string;
};

export function mcpQueryMetrics(store: MemoryStore, input: MetricsMcpQueryInput): Metric[] {
  const principal = metricPrincipalForMcpScope(store, input.access_key, "metric:read");
  return store
    .listMetrics({
      domain: input.domain,
      limit: input.limit,
      product_line_key: input.product_line_key,
      q: input.q,
      status: input.status
    })
    .filter((metric) => metricEmailCanRead(metric, principal.email));
}

export function mcpReadMetricSet(store: MemoryStore, input: MetricsMcpReadSetInput): MetricSetTree {
  const principal = metricPrincipalForMcpScope(store, input.access_key, "metric_set:read");
  const tree = store.getMetricSetTree(input.metric_set_id);
  if (!tree) throw new Error(`metric set not found: ${input.metric_set_id}`);
  return filterMetricSetTreeForPrincipal(tree, principal);
}

export function mcpUpdateMetricValue(store: MemoryStore, input: MetricsMcpUpdateValueInput): Metric {
  const principal = metricPrincipalForMcpScope(store, input.access_key, "metric:write");
  const metric = store.getMetric(input.metric_id);
  if (!metric) throw new Error(`metric not found: ${input.metric_id}`);
  assertMetricWriteAccess(metric, principal);
  const update: MetricValueUpdateInput = {
    actor_email: principal.email,
    actor_key_fingerprint: principal.fingerprint,
    current_value: input.current_value,
    current_value_as_of: input.current_value_as_of,
    current_value_raw: input.current_value_raw,
    reason: input.reason ?? "Metric value updated through MCP",
    source: "mcp"
  };
  return store.updateMetricValue(input.metric_id, update);
}

function metricPrincipalForMcpScope(
  store: MemoryStore,
  accessKey: string,
  scope: MetricAccessKeyScope
): MetricAccessPrincipal {
  const principal = store.resolveMetricAccessPrincipal(accessKey);
  if (!principal.scopes.includes(scope)) throw new Error(`metric access key missing scope: ${scope}`);
  return principal;
}
