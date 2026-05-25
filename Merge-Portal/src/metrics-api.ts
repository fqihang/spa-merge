import type {
  Metric,
  MetricAccessKey,
  MetricAccessKeyFilters,
  MetricAccessKeyInput,
  MetricFilters,
  MetricInput,
  MetricPatch,
  MetricSet,
  MetricSetFilters,
  MetricSetInput,
  MetricSetItemInput,
  MetricSetTree,
  MetricUpdate,
  MetricValueUpdateInput
} from "../../src/shared/types";

export async function loadMetrics(actorEmail: string, filters: MetricFilters = {}): Promise<Metric[]> {
  return metricsGet(`/metrics${buildQuery({ limit: 1000, ...filters })}`, actorEmail);
}

export async function createMetric(actorEmail: string, input: MetricInput): Promise<Metric> {
  return metricsSend("/metrics", "POST", actorEmail, { ...input, actor_email: actorEmail, source: input.source ?? "ui" });
}

export async function updateMetric(actorEmail: string, id: string, patch: MetricPatch): Promise<Metric> {
  return metricsSend(`/metrics/${id}`, "PATCH", actorEmail, { ...patch, actor_email: actorEmail, source: patch.source ?? "ui" });
}

export async function deleteMetric(actorEmail: string, id: string): Promise<Metric> {
  return metricsSend(`/metrics/${id}`, "DELETE", actorEmail);
}

export async function updateMetricValue(actorEmail: string, id: string, input: MetricValueUpdateInput): Promise<Metric> {
  return metricsSend(`/metrics/${id}/value`, "POST", actorEmail, { ...input, actor_email: actorEmail, source: input.source ?? "ui" });
}

export async function loadMetricSets(actorEmail: string, filters: MetricSetFilters = {}): Promise<MetricSet[]> {
  return metricsGet(`/metric-sets${buildQuery(filters)}`, actorEmail);
}

export async function createMetricSet(actorEmail: string, input: MetricSetInput): Promise<MetricSet> {
  return metricsSend("/metric-sets", "POST", actorEmail, { ...input, actor_email: actorEmail });
}

export async function loadMetricSetTree(actorEmail: string, id: string): Promise<MetricSetTree> {
  return metricsGet(`/metric-sets/${id}/tree`, actorEmail);
}

export async function saveMetricSetItems(
  actorEmail: string,
  id: string,
  items: MetricSetItemInput[]
): Promise<MetricSetTree> {
  return metricsSend(`/metric-sets/${id}/items`, "PUT", actorEmail, { actor_email: actorEmail, items });
}

export async function deleteMetricSet(actorEmail: string, id: string): Promise<MetricSet> {
  return metricsSend(`/metric-sets/${id}`, "DELETE", actorEmail);
}

export async function loadMetricAuditLog(actorEmail: string, limit = 200): Promise<MetricUpdate[]> {
  return metricsGet(`/metric-audit-log${buildQuery({ limit })}`, actorEmail);
}

export async function loadMetricAccessKeys(actorEmail: string, filters: MetricAccessKeyFilters = {}): Promise<MetricAccessKey[]> {
  return metricsGet(`/metric-access-keys${buildQuery(filters)}`, actorEmail);
}

export async function createMetricAccessKey(actorEmail: string, input: MetricAccessKeyInput): Promise<MetricAccessKey> {
  return metricsSend("/metric-access-keys", "POST", actorEmail, input);
}

export async function revokeMetricAccessKey(actorEmail: string, id: string): Promise<MetricAccessKey> {
  return metricsSend(`/metric-access-keys/${id}/revoke`, "POST", actorEmail, {});
}

async function metricsGet<T>(path: string, actorEmail: string): Promise<T> {
  const response = await fetch(path, { headers: metricHeaders(actorEmail) });
  return readMetricsResponse(response);
}

async function metricsSend<T>(
  path: string,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  actorEmail: string,
  body?: unknown
): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: metricHeaders(actorEmail, body === undefined ? undefined : { "Content-Type": "application/json" }),
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return readMetricsResponse(response);
}

function metricHeaders(actorEmail: string, extra?: Record<string, string>): Record<string, string> {
  return {
    "x-metric-actor-email": actorEmail,
    ...(extra ?? {})
  };
}

function buildQuery(values: object): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const next = query.toString();
  return next ? `?${next}` : "";
}

async function readMetricsResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await response.json().catch(() => undefined);
    throw new Error(error?.error ?? `Metrics request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}
