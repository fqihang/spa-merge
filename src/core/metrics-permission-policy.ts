import type { Metric, MetricAccessPrincipal, MetricSetTree } from "../shared/types";

export function normalizeMetricEmail(value?: string): string {
  return value?.trim().toLocaleLowerCase() ?? "";
}

export function normalizeMetricEmailList(values: string[] = []): string[] {
  const normalized = new Map<string, string>();
  for (const value of values) {
    const email = normalizeMetricEmail(value);
    if (email) normalized.set(email, email);
  }
  return [...normalized.values()];
}

export function includeMetricEmail(values: string[] | undefined, email: string): string[] {
  const normalizedEmail = normalizeMetricEmail(email);
  const normalized = new Map(normalizeMetricEmailList(values).map((value) => [value, value]));
  if (normalizedEmail) normalized.set(normalizedEmail, normalizedEmail);
  return [...normalized.values()];
}

export function metricEmailCanRead(metric: Metric, email: string): boolean {
  const readAcl = normalizeMetricEmailList(metric.read_acl);
  const writeAcl = normalizeMetricEmailList(metric.write_acl);
  if (readAcl.length === 0) return true;
  const normalizedEmail = normalizeMetricEmail(email);
  if (!normalizedEmail) return false;
  return readAcl.length === 0 || readAcl.includes(normalizedEmail) || writeAcl.includes(normalizedEmail);
}

export function metricEmailCanWrite(metric: Metric, email: string): boolean {
  const normalizedEmail = normalizeMetricEmail(email);
  if (!normalizedEmail) return false;
  return normalizeMetricEmailList(metric.write_acl).includes(normalizedEmail);
}

export function assertMetricReadAccess(metric: Metric, principal?: MetricAccessPrincipal): void {
  if (!principal) {
    if (metricEmailCanRead(metric, "")) return;
    throw forbiddenMetricError("metric read access denied");
  }
  if (!metricEmailCanRead(metric, principal.email)) throw forbiddenMetricError("metric read access denied");
}

export function assertMetricWriteAccess(metric: Metric, principal?: MetricAccessPrincipal): void {
  if (!principal) throw forbiddenMetricError("metric write access denied");
  if (!metricEmailCanWrite(metric, principal.email)) throw forbiddenMetricError("metric write access denied");
}

export function filterMetricSetTreeForPrincipal(tree: MetricSetTree, principal: MetricAccessPrincipal): MetricSetTree {
  const readableMetrics = tree.metrics.filter((metric) => metricEmailCanRead(metric, principal.email));
  const readableMetricIds = new Set(readableMetrics.map((metric) => metric.id));
  const readableItems = tree.items.filter((item) => readableMetricIds.has(item.metric_id));
  const itemIds = new Set(readableItems.map((item) => item.metric_id));
  return {
    ...tree,
    metrics: readableMetrics,
    items: readableItems.filter((item) => !item.parent_metric_id || itemIds.has(item.parent_metric_id))
  };
}

export function forbiddenMetricError(message: string): Error {
  const error = new Error(message);
  (error as Error & { status?: number }).status = 403;
  return error;
}
