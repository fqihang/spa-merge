import { describe, expect, it } from "vitest";
import {
  authenticateMetricSshRequest,
  buildCanonicalMetricRequest,
  createMemoryNonceStore,
  type MetricSshKeyRecord,
  type SshSignatureVerifier
} from "./metric-ssh-auth";

const now = new Date("2026-05-26T10:00:00.000Z");
const key: MetricSshKeyRecord = {
  id: "key-owner",
  email: "owner@example.com",
  fingerprint: "SHA256:owner",
  publicKey: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOwnerKey owner@example.com",
  scopes: ["metric:read"],
  revokedAt: "",
  expiresAt: ""
};

function verifier(accepted: boolean): SshSignatureVerifier {
  return ({ message, namespace, publicKey, signature }) =>
    accepted &&
    namespace === "merge-portal-metrics" &&
    publicKey === key.publicKey &&
    signature === `signed:${message}`;
}

function request(overrides: Partial<Parameters<typeof authenticateMetricSshRequest>[0]> = {}) {
  const canonical = buildCanonicalMetricRequest({
    method: "GET",
    path: "/metrics_list",
    query: { accesskey: key.fingerprint, product_line_key: "ShopeePay" },
    body: "",
    timestamp: now.toISOString(),
    nonce: "nonce-1234567890",
    namespace: "merge-portal-metrics"
  });
  return {
    method: "GET",
    path: "/metrics_list",
    query: { accesskey: key.fingerprint, product_line_key: "ShopeePay" },
    body: "",
    headers: {
      "x-mp-ssh-timestamp": now.toISOString(),
      "x-mp-ssh-nonce": "nonce-1234567890",
      "x-mp-ssh-namespace": "merge-portal-metrics",
      "x-mp-ssh-signature": `signed:${canonical}`
    },
    ...overrides
  };
}

describe("Merge Portal metric SSH auth", () => {
  it("builds a stable canonical request that excludes signature fields", () => {
    expect(
      buildCanonicalMetricRequest({
        method: "GET",
        path: "/metrics_list",
        query: { product_line_key: "ShopeePay", accesskey: key.fingerprint, signature: "ignored" },
        body: "",
        timestamp: now.toISOString(),
        nonce: "nonce-1234567890",
        namespace: "merge-portal-metrics"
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

  it("authenticates a signed request and resolves the key email principal", () => {
    const principal = authenticateMetricSshRequest(request(), {
      keys: [key],
      requiredScope: "metric:read",
      verifySignature: verifier(true),
      nonceStore: createMemoryNonceStore(),
      now
    });

    expect(principal).toEqual({
      email: "owner@example.com",
      keyId: "key-owner",
      keyFingerprint: "SHA256:owner",
      scopes: ["metric:read"]
    });
  });

  it("rejects missing signatures, invalid signatures, and fingerprint-only bearer attempts", () => {
    for (const headers of [
      {},
      { ...request().headers, "x-mp-ssh-signature": "" },
      { ...request().headers, "x-mp-ssh-signature": "wrong-signature" }
    ]) {
      expect(() =>
        authenticateMetricSshRequest(request({ headers }), {
          keys: [key],
          requiredScope: "metric:read",
          verifySignature: verifier(false),
          nonceStore: createMemoryNonceStore(),
          now
        })
      ).toThrow("invalid_key");
    }
  });

  it("does not consume a nonce when signature verification fails", () => {
    const nonceStore = createMemoryNonceStore(() => now.getTime());
    expect(() =>
      authenticateMetricSshRequest(request(), {
        keys: [key],
        requiredScope: "metric:read",
        verifySignature: verifier(false),
        nonceStore,
        now
      })
    ).toThrow("invalid_key");

    expect(
      authenticateMetricSshRequest(request(), {
        keys: [key],
        requiredScope: "metric:read",
        verifySignature: verifier(true),
        nonceStore,
        now
      }).email
    ).toBe("owner@example.com");
  });

  it("rejects stale timestamps and replayed nonces", () => {
    expect(() =>
      authenticateMetricSshRequest(
        request({
          headers: {
            ...request().headers,
            "x-mp-ssh-timestamp": "2026-05-26T09:45:00.000Z",
            "x-mp-ssh-signature": "signed:stale"
          }
        }),
        {
          keys: [key],
          requiredScope: "metric:read",
          verifySignature: verifier(true),
          nonceStore: createMemoryNonceStore(),
          now
        }
      )
    ).toThrow("invalid_request");

    const nonceStore = createMemoryNonceStore(() => now.getTime());
    authenticateMetricSshRequest(request(), {
      keys: [key],
      requiredScope: "metric:read",
      verifySignature: verifier(true),
      nonceStore,
      now
    });
    expect(() =>
      authenticateMetricSshRequest(request(), {
        keys: [key],
        requiredScope: "metric:read",
        verifySignature: verifier(true),
        nonceStore,
        now
      })
    ).toThrow("invalid_request");
  });

  it("rejects revoked, expired, unknown, and missing-scope keys", () => {
    const baseOptions = {
      requiredScope: "metric:read" as const,
      verifySignature: verifier(true),
      nonceStore: createMemoryNonceStore(),
      now
    };

    expect(() => authenticateMetricSshRequest(request(), { ...baseOptions, keys: [] })).toThrow("invalid_key");
    expect(() =>
      authenticateMetricSshRequest(request(), { ...baseOptions, keys: [{ ...key, revokedAt: now.toISOString() }] })
    ).toThrow("invalid_key");
    expect(() =>
      authenticateMetricSshRequest(request(), { ...baseOptions, keys: [{ ...key, expiresAt: "2026-05-26T09:00:00.000Z" }] })
    ).toThrow("invalid_key");
    expect(() =>
      authenticateMetricSshRequest(request(), { ...baseOptions, keys: [{ ...key, scopes: ["metric:write"] }] })
    ).toThrow("missing_scope");
  });
});
