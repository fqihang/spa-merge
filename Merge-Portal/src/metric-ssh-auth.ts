import type { MetricAccessKeyScope } from "./metrics-api";

export type MetricSshKeyRecord = {
  id: string;
  email: string;
  fingerprint: string;
  publicKey: string;
  scopes: MetricAccessKeyScope[];
  revokedAt: string;
  expiresAt: string;
};

export type MetricSshPrincipal = {
  email: string;
  keyId: string;
  keyFingerprint: string;
  scopes: MetricAccessKeyScope[];
};

export type SshSignatureVerifier = (input: {
  publicKey: string;
  namespace: string;
  message: string;
  signature: string;
}) => boolean;

export type NonceStore = {
  use(nonce: string, expiresAt: Date): boolean;
};

export type MetricSshRequest = {
  method: string;
  path: string;
  query: Record<string, string | number | undefined>;
  body: string;
  headers: Record<string, string | undefined>;
};

export class MetricSshAuthError extends Error {
  constructor(
    public readonly status: number,
    message: "invalid_key" | "missing_scope" | "invalid_request"
  ) {
    super(message);
  }
}

export function buildCanonicalMetricRequest(input: {
  method: string;
  path: string;
  query: Record<string, string | number | undefined>;
  body: string;
  timestamp: string;
  nonce: string;
  namespace: string;
}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(input.query).sort(([left], [right]) => left.localeCompare(right))) {
    if (value !== undefined && key.toLowerCase() !== "signature") query.set(key, String(value));
  }
  return [
    input.method.toUpperCase(),
    input.path,
    query.toString(),
    sha256Hex(input.body),
    input.timestamp,
    input.nonce,
    input.namespace
  ].join("\n");
}

export function authenticateMetricSshRequest(
  request: MetricSshRequest,
  options: {
    keys: MetricSshKeyRecord[];
    requiredScope: MetricAccessKeyScope;
    verifySignature: SshSignatureVerifier;
    nonceStore: NonceStore;
    now?: Date;
    maxSkewMs?: number;
  }
): MetricSshPrincipal {
  const accesskey = String(request.query.accesskey ?? "").trim();
  if (!accesskey) throw new MetricSshAuthError(401, "invalid_key");

  const key = options.keys.find((candidate) => candidate.id === accesskey || candidate.fingerprint === accesskey);
  if (!key || key.revokedAt) throw new MetricSshAuthError(401, "invalid_key");

  const now = options.now ?? new Date();
  if (key.expiresAt && Date.parse(key.expiresAt) <= now.getTime()) throw new MetricSshAuthError(401, "invalid_key");

  const timestamp = request.headers["x-mp-ssh-timestamp"]?.trim();
  const nonce = request.headers["x-mp-ssh-nonce"]?.trim();
  const namespace = request.headers["x-mp-ssh-namespace"]?.trim();
  const signature = request.headers["x-mp-ssh-signature"]?.trim();
  if (!timestamp || !nonce || !namespace || !signature) throw new MetricSshAuthError(401, "invalid_key");
  if (namespace !== "merge-portal-metrics") throw new MetricSshAuthError(400, "invalid_request");

  const timestampMs = Date.parse(timestamp);
  const maxSkewMs = options.maxSkewMs ?? 5 * 60 * 1000;
  if (!Number.isFinite(timestampMs) || Math.abs(now.getTime() - timestampMs) > maxSkewMs) {
    throw new MetricSshAuthError(400, "invalid_request");
  }
  const message = buildCanonicalMetricRequest({
    method: request.method,
    path: request.path,
    query: request.query,
    body: request.body,
    timestamp,
    nonce,
    namespace
  });
  if (!options.verifySignature({ publicKey: key.publicKey, namespace, message, signature })) {
    throw new MetricSshAuthError(401, "invalid_key");
  }
  if (!key.scopes.includes(options.requiredScope)) throw new MetricSshAuthError(403, "missing_scope");
  if (!options.nonceStore.use(`${key.fingerprint}:${nonce}`, new Date(now.getTime() + maxSkewMs))) {
    throw new MetricSshAuthError(400, "invalid_request");
  }

  return {
    email: key.email.trim().toLowerCase(),
    keyId: key.id,
    keyFingerprint: key.fingerprint,
    scopes: key.scopes
  };
}

export function createMemoryNonceStore(nowMs = () => Date.now()): NonceStore {
  const used = new Map<string, number>();
  return {
    use(nonce, expiresAt) {
      const now = nowMs();
      for (const [key, expiry] of used) {
        if (expiry <= now) used.delete(key);
      }
      if (used.has(nonce)) return false;
      used.set(nonce, expiresAt.getTime());
      return true;
    }
  };
}

function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const hash = sha256(bytes);
  return [...hash].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function sha256(bytes: Uint8Array): Uint8Array {
  const constants = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);
  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);
  const bitLength = bytes.length * 8;
  const paddedLength = (((bytes.length + 9 + 63) >> 6) << 6);
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 4, bitLength, false);

  const schedule = new Uint32Array(64);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let index = 0; index < 16; index += 1) {
      schedule[index] = view.getUint32(offset + index * 4, false);
    }
    for (let index = 16; index < 64; index += 1) {
      const s0 = rotateRight(schedule[index - 15], 7) ^ rotateRight(schedule[index - 15], 18) ^ (schedule[index - 15] >>> 3);
      const s1 = rotateRight(schedule[index - 2], 17) ^ rotateRight(schedule[index - 2], 19) ^ (schedule[index - 2] >>> 10);
      schedule[index] = (schedule[index - 16] + s0 + schedule[index - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = hash;
    for (let index = 0; index < 64; index += 1) {
      const s1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choice = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + choice + constants[index] + schedule[index]) >>> 0;
      const s0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + majority) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    hash[0] = (hash[0] + a) >>> 0;
    hash[1] = (hash[1] + b) >>> 0;
    hash[2] = (hash[2] + c) >>> 0;
    hash[3] = (hash[3] + d) >>> 0;
    hash[4] = (hash[4] + e) >>> 0;
    hash[5] = (hash[5] + f) >>> 0;
    hash[6] = (hash[6] + g) >>> 0;
    hash[7] = (hash[7] + h) >>> 0;
  }

  const output = new Uint8Array(32);
  const outputView = new DataView(output.buffer);
  hash.forEach((word, index) => outputView.setUint32(index * 4, word, false));
  return output;
}

function rotateRight(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}
