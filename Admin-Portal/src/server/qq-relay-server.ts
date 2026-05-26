import cors from "cors";
import express from "express";
import { z } from "zod";
import type {
  QQRelayBindingInput,
  QQRelayEventIngestResult,
  QQRelayPollRequest,
  QQRelayPollResponse
} from "../shared/contracts";
import { normalizeQQRelayEvent, parseQQRelayPairCommand } from "./qq-relay-normalizer";
import { QQRelayStore } from "./qq-relay-store";

const bindingInputSchema = z
  .object({
    route_key: z.string().min(1),
    member_id: z.string().min(1),
    device_id: z.string().optional(),
    display_name: z.string().optional(),
    pull_secret: z.string().optional()
  })
  .strict();

const qqEventSchema = z.record(z.string(), z.unknown());

const pollSchema = z
  .object({
    route_key: z.string().min(1),
    pull_secret: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(100).optional()
  })
  .strict();

const ackSchema = z
  .object({
    route_key: z.string().min(1),
    pull_secret: z.string().optional()
  })
  .strict();

export function createQQRelayServer(store = new QQRelayStore()) {
  const app = express();
  app.use(cors({ origin: true }));
  app.use(express.json({ limit: "2mb" }));

  app.get("/health", (_request, response) => {
    response.json({ ok: true, service: "admin-qq-relay" });
  });

  app.post("/api/qq-relay/bindings", (request, response, next) => {
    try {
      requireAdminToken(request);
      const input: QQRelayBindingInput = bindingInputSchema.parse(request.body);
      response.status(201).json(store.createOrUpdateBinding(input));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/qq-relay/bindings/:route_key", (request, response, next) => {
    try {
      requireAdminToken(request);
      const binding = store.getBinding(request.params.route_key);
      if (!binding) {
        response.status(404).json({ error: "qq_relay_route_key_unknown" });
        return;
      }
      response.json(binding);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/qq-relay/events", (request, response, next) => {
    try {
      requireQQIngressSecret(request);
      const raw = qqEventSchema.parse(request.body);
      response.json(ingestQQRelayEvent(store, raw));
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/qq-relay/events/poll", (request, response, next) => {
    try {
      const input: QQRelayPollRequest = pollSchema.parse(request.body);
      const result: QQRelayPollResponse = {
        ok: true,
        events: store.pollEvents(input.route_key, input.pull_secret, input.limit)
      };
      response.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/qq-relay/events/:event_id/ack", (request, response, next) => {
    try {
      const input = ackSchema.parse(request.body);
      const event = store.ackEvent(input.route_key, request.params.event_id, input.pull_secret);
      if (!event) {
        response.status(404).json({ error: "qq_relay_event_unknown" });
        return;
      }
      response.json({ ok: true, event_id: event.id });
    } catch (error) {
      next(error);
    }
  });

  app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
    const status =
      error instanceof z.ZodError
        ? 400
        : error instanceof Error && (error.message.includes("secret") || error.message.includes("token"))
          ? 401
          : error instanceof Error && error.message.includes("unknown")
            ? 404
            : 500;
    response.status(status).json({
      error: error instanceof Error ? error.message : "unknown_error",
      details: error instanceof z.ZodError ? error.issues : undefined
    });
  });

  return { app, store };
}

export function ingestQQRelayEvent(store: QQRelayStore, raw: Record<string, unknown>): QQRelayEventIngestResult {
  const message = normalizeQQRelayEvent(raw);
  if (!message) return { ok: true, ignored: true, error: "qq_relay_unrecognized_event" };

  const pairRouteKey = parseQQRelayPairCommand(message.text);
  if (pairRouteKey) {
    const binding = store.pairConversation(pairRouteKey, message);
    return {
      ok: true,
      paired: true,
      route_key: binding.route_key,
      conversation_id: message.conversation_id,
      event_id: message.event_id
    };
  }

  const binding = store.findBindingByConversation(message.conversation_id);
  if (!binding) {
    return {
      ok: true,
      ignored: true,
      conversation_id: message.conversation_id,
      event_id: message.event_id,
      error: "qq_relay_conversation_not_paired"
    };
  }

  const event = store.queueEvent(binding, message);
  return {
    ok: true,
    queued: true,
    route_key: binding.route_key,
    conversation_id: message.conversation_id,
    event_id: event.id
  };
}

function requireAdminToken(request: express.Request): void {
  const expected = process.env.SPA_ADMIN_TOKEN?.trim();
  if (!expected) return;
  const provided = request.header("x-admin-token") || request.header("authorization")?.replace(/^Bearer\s+/i, "");
  if (provided !== expected) throw new Error("admin_token_mismatch");
}

function requireQQIngressSecret(request: express.Request): void {
  const expected = process.env.SPA_QQ_RELAY_INGRESS_SECRET?.trim();
  if (!expected) return;
  const provided = request.header("x-qq-relay-secret");
  if (provided !== expected) throw new Error("qq_relay_secret_mismatch");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.SPA_ADMIN_PORT || 37821);
  const { app } = createQQRelayServer();
  app.listen(port, "127.0.0.1", () => {
    console.log(`SPA Admin QQ Relay listening on http://127.0.0.1:${port}`);
  });
}
