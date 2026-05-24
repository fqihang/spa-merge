import type { ProductLine } from "./types";

export type AuthMode = "mock" | "oauth";

export type AuthUser = {
  email: string;
  name: string;
  provider: "google";
  mode: AuthMode;
  authenticatedAt: string;
};

export const AUTH_SESSION_STORAGE_KEY = "merge-portal.auth.session";
export const GOOGLE_OAUTH_STATE_STORAGE_KEY = "merge-portal.auth.google.state";

export function readAuthSession(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (!parsed.email || parsed.provider !== "google") return null;
    return {
      email: parsed.email,
      name: parsed.name || nameFromEmail(parsed.email),
      provider: "google",
      mode: parsed.mode === "oauth" ? "oauth" : "mock",
      authenticatedAt: parsed.authenticatedAt || new Date().toISOString()
    };
  } catch {
    return null;
  }
}

export function writeAuthSession(user: AuthUser) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
  window.localStorage.removeItem(GOOGLE_OAUTH_STATE_STORAGE_KEY);
}

export function consumeMockAuthFromUrl(fallbackEmail: string): AuthUser | null {
  if (typeof window === "undefined") return null;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("mock")) return null;
  const rawEmail = url.searchParams.get("mock")?.trim();
  const email = rawEmail && rawEmail !== "email" ? rawEmail : fallbackEmail;
  const user = createAuthUser(email, "mock");
  url.searchParams.delete("mock");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  return user;
}

export function createAuthUser(email: string, mode: AuthMode): AuthUser {
  return {
    email,
    name: nameFromEmail(email),
    provider: "google",
    mode,
    authenticatedAt: new Date().toISOString()
  };
}

export function isGoogleOAuthCallback(search: string): boolean {
  const params = new URLSearchParams(search);
  return Boolean(params.get("code") || params.get("error"));
}

export function createGoogleOAuthState(productLineKey: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${productLineKey}:${random}`;
}

export function persistGoogleOAuthState(state: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    GOOGLE_OAUTH_STATE_STORAGE_KEY,
    JSON.stringify({ state, createdAt: new Date().toISOString() })
  );
}

export function buildGoogleOAuthAuthorizationUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", input.state);
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export function isProductLineSuperAdmin(user: AuthUser | null, productLine: ProductLine): boolean {
  return user?.email.toLowerCase() === productLine.superAdminEmail.toLowerCase();
}

function nameFromEmail(email: string): string {
  const localPart = email.split("@")[0] || email;
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}
