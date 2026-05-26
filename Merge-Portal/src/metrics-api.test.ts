import { afterEach, describe, expect, it, vi } from "vitest";
import { metricsList } from "./metrics-api";

describe("Merge Portal metrics_list client helper", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends accesskey as key reference and SSH proof in headers", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          principal: { email: "owner@example.com", key_fingerprint: "SHA256:owner", scopes: ["metric:read"] },
          metrics: [],
          metric_set_trees: [],
          warnings: []
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" }
        }
      )
    );

    await metricsList({
      accesskey: "SHA256:owner",
      product_line_key: "ShopeePay",
      headers: {
        "x-mp-ssh-timestamp": "2026-05-26T10:00:00.000Z",
        "x-mp-ssh-nonce": "nonce-1234567890",
        "x-mp-ssh-namespace": "merge-portal-metrics",
        "x-mp-ssh-signature": "signed-canonical-request"
      }
    });

    expect(fetchMock).toHaveBeenCalledWith("/metrics_list?accesskey=SHA256%3Aowner&product_line_key=ShopeePay", {
      headers: {
        "x-mp-ssh-timestamp": "2026-05-26T10:00:00.000Z",
        "x-mp-ssh-nonce": "nonce-1234567890",
        "x-mp-ssh-namespace": "merge-portal-metrics",
        "x-mp-ssh-signature": "signed-canonical-request"
      }
    });
  });
});
