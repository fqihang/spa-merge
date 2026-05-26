export type MetricValueType = "number" | "percent" | "string" | "compact_number" | "currency";
export type MetricStatus = "active" | "deprecated" | "archived";
export type MetricSetStatus = "active" | "archived";
export type MetricSetItemLevel = "L1" | "L2" | "L3";
export type MetricUpdateType = "definition" | "value" | "permission" | "hierarchy" | "status" | "metadata";
export type MetricUpdateSource = "ui" | "api" | "mcp" | "agent" | "import" | "system";
export type MetricAccessKeyScope = "metric:read" | "metric:write" | "metric_set:read" | "metric_set:write" | "org:read";

export interface Metric {
  id: string;
  product_line_key: string;
  key: string;
  name: string;
  definition_text: string;
  definition_sql: string;
  value_type: MetricValueType;
  current_value: string;
  current_value_as_of?: string;
  domains: string[];
  read_acl: string[];
  write_acl: string[];
  created_by: string;
  updated_at: string;
  status: MetricStatus;
}

export interface MetricInput {
  product_line_key: string;
  key: string;
  name: string;
  definition_text: string;
  definition_sql: string;
  value_type: MetricValueType;
  domains: string[];
  read_acl: string[];
  write_acl: string[];
  actor_email: string;
  reason?: string;
  source?: MetricUpdateSource;
}

export type MetricPatch = Partial<Omit<MetricInput, "product_line_key" | "actor_email">> & {
  actor_email: string;
  source?: MetricUpdateSource;
};

export interface MetricFilters {
  product_line_key?: string;
  status?: MetricStatus;
  limit?: number;
}

export interface MetricValueUpdateInput {
  current_value: string;
  current_value_raw?: string;
  reason?: string;
  source?: MetricUpdateSource;
}

export interface MetricUpdate {
  id: string;
  metric_id: string;
  actor_email: string;
  update_type: MetricUpdateType;
  source: MetricUpdateSource;
  reason: string;
  changed_at: string;
}

export interface MetricSet {
  id: string;
  product_line_key: string;
  key: string;
  name: string;
  description: string;
  admin_emails: string[];
  status: MetricSetStatus;
}

export interface MetricSetInput {
  product_line_key: string;
  key: string;
  name: string;
  description?: string;
  admin_emails: string[];
  actor_email?: string;
}

export interface MetricSetFilters {
  product_line_key?: string;
  status?: MetricSetStatus;
}

export interface MetricSetItemInput {
  metric_id: string;
  level: MetricSetItemLevel;
  parent_metric_id?: string;
  sort_order: number;
  display_name_override?: string;
  rollup_note?: string;
}

export interface MetricSetItem extends Omit<MetricSetItemInput, "display_name_override" | "rollup_note"> {
  display_name_override: string;
  metric?: Metric;
  rollup_note: string;
}

export interface MetricSetTree {
  metric_set: MetricSet;
  items: MetricSetItem[];
  metrics: Metric[];
}

export interface MetricAccessKey {
  id: string;
  email: string;
  name: string;
  fingerprint: string;
  scopes: MetricAccessKeyScope[];
  created_at: string;
  last_used_at?: string;
}

export interface MetricAccessKeyInput {
  email: string;
  name: string;
  public_key: string;
  scopes: MetricAccessKeyScope[];
}

export interface MetricAccessKeyFilters {
  include_revoked?: boolean;
}

export interface MetricListPrincipal {
  email: string;
  key_fingerprint: string;
  scopes: MetricAccessKeyScope[];
}

export interface MetricListTreeNode {
  level: MetricSetItemLevel;
  metric_id: string;
  key: string;
  name: string;
  current_value: string;
  current_value_as_of?: string;
  value_type: MetricValueType;
  domains: string[];
  writable_by_principal: boolean;
  children: MetricListTreeNode[];
}

export interface MetricListItem {
  id: string;
  key: string;
  name: string;
  product_line_key: string;
  value_type: MetricValueType;
  current_value: string;
  current_value_as_of?: string;
  updated_at?: string;
  definition_text?: string;
  last_update_reason?: string;
  detail_target: { product_line_key: string; metric_id: string };
  domains: string[];
  owner_emails: string[];
  readable_by_principal: boolean;
  writable_by_principal: boolean;
  metric_sets: Array<{ id: string; name: string; level: MetricSetItemLevel; path: string[] }>;
}

export interface MetricListResponse {
  principal: MetricListPrincipal;
  metrics: MetricListItem[];
  metric_set_trees: Array<{ id: string; name: string; nodes: MetricListTreeNode[] }>;
  warnings: string[];
}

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

export interface MetricListSignedRequest {
  accesskey: string;
  product_line_key?: string;
  headers: {
    "x-mp-ssh-timestamp": string;
    "x-mp-ssh-nonce": string;
    "x-mp-ssh-namespace": "merge-portal-metrics";
    "x-mp-ssh-signature": string;
  };
}

export async function metricsList(input: MetricListSignedRequest): Promise<MetricListResponse> {
  return metricsGet(
    `/metrics_list${buildQuery({ accesskey: input.accesskey, product_line_key: input.product_line_key })}`,
    "",
    input.headers
  );
}

async function metricsGet<T>(path: string, actorEmail: string, extraHeaders?: Record<string, string>): Promise<T> {
  const response = await fetch(path, { headers: metricHeaders(actorEmail, extraHeaders) });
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
    ...(actorEmail ? { "x-metric-actor-email": actorEmail } : {}),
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
    const error = await response.json().catch(() => null);
    throw new Error(error?.error ?? `Metrics request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}
