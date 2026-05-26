import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { MetricListResponse } from "../shared/types";

const metricSshNamespace = "merge-portal-metrics" as const;
const metricListPath = "/metrics_list";
const defaultMergePortalMetricsApiBase = "http://127.0.0.1:5174";

export type MetricListSshHeaders = {
  "x-mp-ssh-timestamp": string;
  "x-mp-ssh-nonce": string;
  "x-mp-ssh-namespace": typeof metricSshNamespace;
  "x-mp-ssh-signature": string;
};

export type MetricListSignedRequest = {
  path: string;
  headers: MetricListSshHeaders;
};

export type MetricListSigner = (message: string, namespace: string) => string;

export function createMetricListSignedRequest(
  input: { accesskey: string; productLineKey?: string },
  options: { now?: Date; nonce?: string; signer: MetricListSigner }
): MetricListSignedRequest {
  const timestamp = (options.now ?? new Date()).toISOString();
  const nonce = options.nonce ?? randomBytes(16).toString("hex");
  const query = metricListQuery(input);
  const canonical = buildMetricListCanonicalRequest({
    query,
    timestamp,
    nonce
  });
  const signature = options.signer(canonical, metricSshNamespace);

  return {
    path: `${metricListPath}${query.toString() ? `?${query.toString()}` : ""}`,
    headers: {
      "x-mp-ssh-timestamp": timestamp,
      "x-mp-ssh-nonce": nonce,
      "x-mp-ssh-namespace": metricSshNamespace,
      "x-mp-ssh-signature": Buffer.from(signature, "utf8").toString("base64")
    }
  };
}

export function buildMetricListCanonicalRequest(input: { query: URLSearchParams; timestamp: string; nonce: string }): string {
  return [
    "GET",
    metricListPath,
    sortedQuery(input.query),
    createHash("sha256").update("").digest("hex"),
    input.timestamp,
    input.nonce,
    metricSshNamespace
  ].join("\n");
}

export async function fetchMergePortalMetricsList(input: {
  accesskey?: string;
  productLineKey?: string;
}): Promise<MetricListResponse> {
  const accesskey = input.accesskey?.trim() || process.env.MERGE_PORTAL_METRIC_ACCESS_KEY?.trim();
  if (!accesskey) {
    throw new Error("Merge Portal metric accesskey is required. Set MERGE_PORTAL_METRIC_ACCESS_KEY or provide accesskey.");
  }

  const request = createMetricListSignedRequest(
    { accesskey, productLineKey: input.productLineKey },
    { signer: signMetricListMessageWithOpenSsh }
  );
  const response = await fetch(`${mergePortalMetricsApiBase()}${request.path}`, {
    method: "GET",
    headers: request.headers
  });
  if (!response.ok) {
    const error = new Error(await readMergePortalApiError(response, "Merge Portal metrics_list failed with HTTP " + response.status + "."));
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }
  return response.json() as Promise<MetricListResponse>;
}

function metricListQuery(input: { accesskey: string; productLineKey?: string }): URLSearchParams {
  const query = new URLSearchParams();
  query.set("accesskey", input.accesskey);
  if (input.productLineKey) query.set("product_line_key", input.productLineKey);
  return query;
}

function sortedQuery(query: URLSearchParams): string {
  const sorted = new URLSearchParams();
  for (const [key, value] of [...query.entries()].sort(([left], [right]) => left.localeCompare(right))) {
    sorted.set(key, value);
  }
  return sorted.toString();
}

function signMetricListMessageWithOpenSsh(message: string, namespace: string): string {
  const keyFile = resolveMetricSshKeyFile();
  try {
    return execFileSync("ssh-keygen", ["-Y", "sign", "-f", keyFile, "-n", namespace], {
      input: message,
      encoding: "utf8",
      maxBuffer: 1024 * 1024
    });
  } catch (error) {
    const stderr = typeof (error as { stderr?: unknown })?.stderr === "string" ? (error as { stderr: string }).stderr.trim() : "";
    throw new Error(
      [
        "Metric SSH signing failed.",
        `Key file: ${keyFile}.`,
        "Ensure ssh-agent has the private half loaded or MERGE_PORTAL_METRIC_SSH_KEY_FILE points to the device key.",
        stderr
      ]
        .filter(Boolean)
        .join(" ")
    );
  }
}

function resolveMetricSshKeyFile(): string {
  const configured = process.env.MERGE_PORTAL_METRIC_SSH_KEY_FILE?.trim() || process.env.MERGE_PORTAL_SSH_KEY_FILE?.trim();
  if (configured) return resolveSigningKeyPath(expandHomePath(configured));

  const sshDir = path.join(os.homedir(), ".ssh");
  const candidates = ["id_ed25519", "id_ecdsa", "id_rsa", "id_ed25519.pub", "id_ecdsa.pub", "id_rsa.pub"].map((name) => path.join(sshDir, name));
  const candidate = candidates.find((item) => fs.existsSync(item));
  if (!candidate) {
    throw new Error("No SSH key file found for Merge Portal metrics. Set MERGE_PORTAL_METRIC_SSH_KEY_FILE.");
  }
  return resolveSigningKeyPath(candidate);
}

function expandHomePath(value: string): string {
  if (value === "~") return os.homedir();
  if (value.startsWith("~/")) return path.join(os.homedir(), value.slice(2));
  return value;
}

function resolveSigningKeyPath(value: string): string {
  if (!value.endsWith(".pub")) return value;
  const privateKeyPath = value.slice(0, -4);
  return fs.existsSync(privateKeyPath) ? privateKeyPath : value;
}

function mergePortalMetricsApiBase(): string {
  const explicitMetricsBase = process.env.MERGE_PORTAL_METRICS_API_BASE?.trim();
  if (explicitMetricsBase) return explicitMetricsBase.replace(/\/+$/, "");
  const sharedBase = process.env.MERGE_PORTAL_API_BASE?.trim();
  if (sharedBase) return sharedBase.replace(/\/api\/?$/, "").replace(/\/+$/, "");
  return defaultMergePortalMetricsApiBase;
}

async function readMergePortalApiError(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { error?: unknown };
    return typeof payload.error === "string" && payload.error.trim() ? payload.error : fallback;
  } catch {
    return fallback;
  }
}
