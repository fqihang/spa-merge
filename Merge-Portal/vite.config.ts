import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createMergeRequest, previewPairRoute, pullFeedbacks } from "./src/api";
import {
  authenticateMetricSshRequest,
  createMemoryNonceStore,
  MetricSshAuthError,
  type SshSignatureVerifier
} from "./src/metric-ssh-auth";
import { createMetricsListResponse } from "./src/metrics-list-channel";
import { MemoryStore } from "../src/core/db";
import { createServer as createSpaCoreServer } from "../src/core/server";

const metricsDbDir = path.resolve("../.tmp");
fs.mkdirSync(metricsDbDir, { recursive: true });
const metricsStore = new MemoryStore(path.join(metricsDbDir, "merge-portal-metrics.sqlite"));
const metricsCore = createSpaCoreServer(metricsStore).app;
const metricNonceStore = createMemoryNonceStore();

export default defineConfig({
  plugins: [
    react(),
    {
      name: "merge-portal-api",
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const url = request.url ?? "";
          if (url.startsWith("/metrics_list")) {
            if (request.method === "OPTIONS") return sendJson(response, 204, {});
            if (request.method !== "GET") return next();
            try {
              const requestUrl = new URL(url, "http://127.0.0.1");
              const query = Object.fromEntries(requestUrl.searchParams.entries());
              const principal = authenticateMetricSshRequest(
                {
                  method: "GET",
                  path: "/metrics_list",
                  query,
                  body: "",
                  headers: metricSshHeaders(request.headers)
                },
                {
                  keys: metricsStore.listMetricAccessKeys({ include_revoked: true }).map((key) => ({
                    id: key.id,
                    email: key.email,
                    fingerprint: key.fingerprint,
                    publicKey: key.public_key,
                    scopes: key.scopes,
                    revokedAt: key.revoked_at,
                    expiresAt: key.expires_at
                  })),
                  requiredScope: "metric:read",
                  verifySignature: verifyOpenSshSignature,
                  nonceStore: metricNonceStore
                }
              );
              if (!principal.scopes.includes("metric_set:read")) throw new MetricSshAuthError(403, "missing_scope");
              const filters = {
                product_line_key: requestUrl.searchParams.get("product_line_key") ?? undefined,
                status: "active" as const,
                limit: 1000
              };
              const metricSets = metricsStore.listMetricSets({
                product_line_key: filters.product_line_key,
                status: "active"
              });
              sendJson(
                response,
                200,
                createMetricsListResponse({
                  principal,
                  metrics: metricsStore.listMetrics(filters),
                  metricSets,
                  metricSetTrees: metricSets.map((set) => metricsStore.getMetricSetTree(set.id)).filter((tree) => tree !== undefined),
                  filters
                })
              );
            } catch (error) {
              const status = error instanceof MetricSshAuthError ? error.status : 500;
              sendJson(response, status, { error: error instanceof Error ? error.message : "metrics_list_failed" });
            }
            return;
          }
          if (
            url.startsWith("/metrics") ||
            url.startsWith("/metric-sets") ||
            url.startsWith("/metric-access-keys") ||
            url.startsWith("/metric-audit-log")
          ) {
            metricsCore(request, response, next);
            return;
          }
          next();
        });
        server.middlewares.use("/api/pair/preview", async (request, response, next) => {
          if (request.method === "OPTIONS") return sendJson(response, 204, {});
          if (request.method !== "POST") return next();
          try {
            const body = await readJsonBody(request);
            sendJson(response, 200, previewPairRoute(String(body.route_key ?? "")));
          } catch (error) {
            sendJson(response, 400, { error: error instanceof Error ? error.message : "Pair preview failed." });
          }
        });
        server.middlewares.use("/api/merge-requests", async (request, response, next) => {
          if (request.method === "OPTIONS") return sendJson(response, 204, {});
          if (request.method !== "POST") return next();
          try {
            const body = await readJsonBody(request);
            sendJson(response, 201, createMergeRequest(body));
          } catch (error) {
            sendJson(response, 400, { error: error instanceof Error ? error.message : "Merge request failed." });
          }
        });
        server.middlewares.use("/api/feedbacks", (request, response, next) => {
          if (request.method === "OPTIONS") return sendJson(response, 204, {});
          if (request.method !== "GET") return next();
          try {
            const url = new URL(request.url ?? "", "http://127.0.0.1");
            sendJson(response, 200, pullFeedbacks(url.searchParams.get("push_route_key") ?? "", url.searchParams.get("since_cursor") ?? undefined));
          } catch (error) {
            sendJson(response, 400, { error: error instanceof Error ? error.message : "Feedback pull failed." });
          }
        });
      }
    }
  ],
  server: {
    host: "127.0.0.1",
    port: 5174
  }
});

function sendJson(response: { statusCode: number; setHeader(name: string, value: string): void; end(body?: string): void }, status: number, body: unknown) {
  response.statusCode = status;
  response.setHeader("access-control-allow-origin", "*");
  response.setHeader("access-control-allow-methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
  response.setHeader(
    "access-control-allow-headers",
    "content-type,x-mp-ssh-timestamp,x-mp-ssh-nonce,x-mp-ssh-namespace,x-mp-ssh-signature"
  );
  response.setHeader("content-type", "application/json");
  response.end(status === 204 ? undefined : JSON.stringify(body));
}

function metricSshHeaders(headers: NodeJS.Dict<string | string[] | undefined>): Record<string, string | undefined> {
  return {
    "x-mp-ssh-timestamp": headerValue(headers["x-mp-ssh-timestamp"]),
    "x-mp-ssh-nonce": headerValue(headers["x-mp-ssh-nonce"]),
    "x-mp-ssh-namespace": headerValue(headers["x-mp-ssh-namespace"]),
    "x-mp-ssh-signature": headerValue(headers["x-mp-ssh-signature"])
  };
}

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const verifyOpenSshSignature: SshSignatureVerifier = ({ publicKey, namespace, message, signature }) => {
  if (process.env.MP_ALLOW_TEST_SSH_SIGNATURE === "1" && signature === `signed:${message}`) return true;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "merge-portal-ssh-verify-"));
  try {
    const allowedSignersPath = path.join(dir, "allowed_signers");
    const signaturePath = path.join(dir, "signature.sig");
    fs.writeFileSync(allowedSignersPath, `metric-principal ${publicKey}\n`);
    fs.writeFileSync(signaturePath, normalizeSignaturePayload(signature));
    execFileSync("ssh-keygen", ["-Y", "verify", "-f", allowedSignersPath, "-I", "metric-principal", "-n", namespace, "-s", signaturePath], {
      input: message,
      stdio: ["pipe", "ignore", "ignore"]
    });
    return true;
  } catch {
    return false;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

function normalizeSignaturePayload(signature: string): string {
  if (signature.includes("BEGIN SSH SIGNATURE")) return signature;
  try {
    return Buffer.from(signature, "base64").toString("utf8");
  } catch {
    return signature;
  }
}

function readJsonBody(request: NodeJS.ReadableStream): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("error", reject);
    request.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        reject(error);
      }
    });
  });
}
