import { describe, expect, it } from "vitest";
import { resolveMergePortalApiBase, resolveMergePortalMetricsApiBase } from "./merge-portal-config";

describe("Merge Portal endpoint config", () => {
  it("derives pair APIs and metrics_list from the configured Portal origin", () => {
    const input = { mergePortalOrigin: "merge-portal.example.com", env: {} };

    expect(resolveMergePortalApiBase(input)).toBe("https://merge-portal.example.com/api");
    expect(resolveMergePortalMetricsApiBase(input)).toBe("https://merge-portal.example.com");
  });

  it("keeps developer env overrides compatible", () => {
    expect(
      resolveMergePortalApiBase({
        mergePortalOrigin: "https://merge-portal.example.com",
        env: { MERGE_PORTAL_API_BASE: "http://127.0.0.1:5174/api/" }
      })
    ).toBe("http://127.0.0.1:5174/api");
    expect(
      resolveMergePortalMetricsApiBase({
        mergePortalOrigin: "https://merge-portal.example.com",
        env: { MERGE_PORTAL_METRICS_API_BASE: "http://127.0.0.1:5174/" }
      })
    ).toBe("http://127.0.0.1:5174");
  });
});
