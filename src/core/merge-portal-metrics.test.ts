import { Buffer } from "node:buffer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildMetricListCanonicalRequest, createMetricListSignedRequest, fetchMergePortalMetricsList } from "./merge-portal-metrics";

const now = new Date("2026-05-26T10:00:00.000Z");

describe("Merge Portal metrics client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds the same canonical metrics_list request shape as Merge Portal verifies", () => {
    const query = new URLSearchParams();
    query.set("product_line_key", "ShopeePay");
    query.set("accesskey", "SHA256:owner");

    expect(
      buildMetricListCanonicalRequest({
        query,
        timestamp: now.toISOString(),
        nonce: "nonce-1234567890"
      })
    ).toBe(
      [
        "GET",
        "/metrics_list",
        "accesskey=SHA256%3Aowner&product_line_key=ShopeePay",
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "2026-05-26T10:00:00.000Z",
        "nonce-1234567890",
        "merge-portal-metrics"
      ].join("\n")
    );
  });

  it("creates SSH proof headers without exposing raw multiline signatures", () => {
    const request = createMetricListSignedRequest(
      { accesskey: "SHA256:owner", productLineKey: "ShopeePay" },
      {
        now,
        nonce: "nonce-1234567890",
        signer: (message, namespace) => `signed:${namespace}:${message}`
      }
    );

    expect(request.path).toBe("/metrics_list?accesskey=SHA256%3Aowner&product_line_key=ShopeePay");
    expect(request.headers["x-mp-ssh-namespace"]).toBe("merge-portal-metrics");
    expect(request.headers["x-mp-ssh-timestamp"]).toBe(now.toISOString());
    expect(request.headers["x-mp-ssh-nonce"]).toBe("nonce-1234567890");
    expect(Buffer.from(request.headers["x-mp-ssh-signature"], "base64").toString("utf8")).toContain(
      "signed:merge-portal-metrics:GET\n/metrics_list"
    );
  });

  it("fetches metrics_list from the configured Merge Portal origin", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ principal: { email: "owner@example.com" }, metrics: [] })));
    vi.stubGlobal("fetch", fetchMock);

    await fetchMergePortalMetricsList({
      accesskey: "SHA256:owner",
      mergePortalOrigin: "https://merge-portal.example.com",
      signer: () => "signed-request"
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://merge-portal.example.com/metrics_list?accesskey=SHA256%3Aowner",
      expect.objectContaining({ method: "GET" })
    );
  });
});
