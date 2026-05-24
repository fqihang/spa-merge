import { afterEach, describe, expect, it } from "vitest";
import {
  AUTH_SESSION_STORAGE_KEY,
  buildGoogleOAuthAuthorizationUrl,
  clearAuthSession,
  consumeMockAuthFromUrl,
  isProductLineSuperAdmin,
  readAuthSession,
  writeAuthSession
} from "./auth";

describe("Merge Portal auth helpers", () => {
  afterEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("consumes mock=email as a completed Google login with the product-line fallback email", () => {
    window.history.replaceState(null, "", "/shopeepay?mock=email");

    const user = consumeMockAuthFromUrl("qihang.feng@shopee.com");

    expect(user).toMatchObject({
      email: "qihang.feng@shopee.com",
      provider: "google",
      mode: "mock"
    });
    expect(window.location.pathname).toBe("/shopeepay");
    expect(window.location.search).toBe("");
  });

  it("stores and reads a Google auth session", () => {
    writeAuthSession({
      email: "Jenson@shopee.com",
      name: "Jenson",
      provider: "google",
      mode: "mock",
      authenticatedAt: "2026-05-24T00:00:00.000Z"
    });

    expect(readAuthSession()).toMatchObject({ email: "Jenson@shopee.com", name: "Jenson" });
    expect(window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toContain("Jenson@shopee.com");

    clearAuthSession();
    expect(readAuthSession()).toBeNull();
  });

  it("builds a Google OAuth authorization URL with OpenID email profile scope", () => {
    const url = new URL(
      buildGoogleOAuthAuthorizationUrl({
        clientId: "client-1",
        redirectUri: "http://127.0.0.1:5181/shopeepay",
        state: "shopeepay:state"
      })
    );

    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("client_id")).toBe("client-1");
    expect(url.searchParams.get("redirect_uri")).toBe("http://127.0.0.1:5181/shopeepay");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.searchParams.get("state")).toBe("shopeepay:state");
  });

  it("checks product-line super admin permission by email", () => {
    expect(
      isProductLineSuperAdmin(
        {
          email: "qihang.feng@shopee.com",
          name: "Qihang Feng",
          provider: "google",
          mode: "mock",
          authenticatedAt: "2026-05-24T00:00:00.000Z"
        },
        {
          key: "shopeepay",
          name: "ShopeePay",
          superAdminEmail: "qihang.feng@shopee.com"
        }
      )
    ).toBe(true);
  });
});
