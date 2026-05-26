export type PortalEventLevel = "debug" | "info" | "warn" | "error";

export type PortalEventCategory =
  | "api"
  | "auth"
  | "feedback"
  | "metric"
  | "route"
  | "smoke"
  | "topic_admin"
  | "ui";

export type PortalEventResult = "started" | "success" | "failure" | "noop";

export type PortalErrorCode =
  | "auth_session_corrupt"
  | "clipboard_write_failed"
  | "forbidden"
  | "inactive_contributor"
  | "invalid_route_key"
  | "not_found"
  | "route_key_required"
  | "unassigned_route_key";

export type PortalEvent = {
  action: string;
  actorEmail?: string;
  actorRole?: string;
  category: PortalEventCategory;
  errorCode?: PortalErrorCode | string;
  id: string;
  idempotencyKey?: string;
  level: PortalEventLevel;
  message?: string;
  metadata?: Record<string, unknown>;
  objectId?: string;
  objectType?: string;
  occurredAt: string;
  productLineKey?: string;
  requestId?: string;
  result: PortalEventResult;
  routeKey?: string;
  sourceSystem?: string;
  topicKey?: string;
};

export type PortalEventInput = Omit<PortalEvent, "id" | "occurredAt"> & {
  id?: string;
  occurredAt?: string;
};

export const PORTAL_EVENT_STORAGE_KEY = "merge-portal.audit.events";
const MAX_EVENTS = 500;

let loaded = false;
let memoryEvents: PortalEvent[] = [];

export class PortalApiError extends Error {
  code: PortalErrorCode;
  requestId?: string;
  status: number;

  constructor(message: string, code: PortalErrorCode, input: { requestId?: string; status?: number } = {}) {
    super(message);
    this.name = "PortalApiError";
    this.code = code;
    this.requestId = input.requestId;
    this.status = input.status ?? 400;
  }
}

export function createPortalRequestId(prefix = "mp"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function recordPortalEvent(input: PortalEventInput): PortalEvent {
  ensureLoaded();
  const event: PortalEvent = {
    ...input,
    id: input.id ?? createPortalRequestId("evt"),
    occurredAt: input.occurredAt ?? new Date().toISOString()
  };
  memoryEvents = [event, ...memoryEvents].slice(0, MAX_EVENTS);
  persistEvents();
  return event;
}

export function listPortalEvents(): PortalEvent[] {
  ensureLoaded();
  return [...memoryEvents];
}

export function clearPortalEvents() {
  memoryEvents = [];
  loaded = true;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PORTAL_EVENT_STORAGE_KEY);
  } catch {
    // Diagnostics must never break the product surface.
  }
}

function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(PORTAL_EVENT_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) memoryEvents = parsed.filter(isPortalEvent).slice(0, MAX_EVENTS);
  } catch {
    memoryEvents = [];
  }
}

function persistEvents() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PORTAL_EVENT_STORAGE_KEY, JSON.stringify(memoryEvents.slice(0, MAX_EVENTS)));
  } catch {
    // Diagnostics must not introduce user-facing write failures.
  }
}

function isPortalEvent(value: unknown): value is PortalEvent {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<PortalEvent>;
  return Boolean(candidate.id && candidate.occurredAt && candidate.category && candidate.action && candidate.level && candidate.result);
}
