import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { createMergeRequest, previewPairRoute, pullFeedbacks } from "./src/api";
import { MemoryStore } from "../src/core/db";
import { createServer as createSpaCoreServer } from "../src/core/server";

const metricsDbDir = path.resolve("../.tmp");
fs.mkdirSync(metricsDbDir, { recursive: true });
const metricsStore = new MemoryStore(path.join(metricsDbDir, "merge-portal-metrics.sqlite"));
const metricsCore = createSpaCoreServer(metricsStore).app;

export default defineConfig({
  plugins: [
    react(),
    {
      name: "merge-portal-api",
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const url = request.url ?? "";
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
  response.setHeader("access-control-allow-headers", "content-type");
  response.setHeader("content-type", "application/json");
  response.end(status === 204 ? undefined : JSON.stringify(body));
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
