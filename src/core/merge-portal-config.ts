import { defaultMergePortalOrigin, normalizeMergePortalOrigin } from "../shared/merge-portal";

type MergePortalEnv = Partial<Record<"MERGE_PORTAL_API_BASE" | "MERGE_PORTAL_METRICS_API_BASE", string | undefined>>;

export function resolveMergePortalMetricsApiBase(input: { mergePortalOrigin?: string; env?: MergePortalEnv } = {}): string {
  const env = input.env ?? process.env;
  const explicitMetricsBase = env.MERGE_PORTAL_METRICS_API_BASE?.trim();
  if (explicitMetricsBase) return stripTrailingSlashes(explicitMetricsBase);

  const explicitApiBase = env.MERGE_PORTAL_API_BASE?.trim();
  if (explicitApiBase) return stripApiSuffix(explicitApiBase);

  return stripApiSuffix(normalizeMergePortalOrigin(input.mergePortalOrigin ?? defaultMergePortalOrigin));
}

export function resolveMergePortalApiBase(input: { mergePortalOrigin?: string; env?: MergePortalEnv } = {}): string {
  const env = input.env ?? process.env;
  const explicitApiBase = env.MERGE_PORTAL_API_BASE?.trim();
  if (explicitApiBase) return stripTrailingSlashes(explicitApiBase);

  const origin = stripApiSuffix(normalizeMergePortalOrigin(input.mergePortalOrigin ?? defaultMergePortalOrigin));
  return `${origin}/api`;
}

function stripApiSuffix(value: string): string {
  return stripTrailingSlashes(value).replace(/\/api$/i, "");
}

function stripTrailingSlashes(value: string): string {
  return value.trim().replace(/\/+$/, "");
}
