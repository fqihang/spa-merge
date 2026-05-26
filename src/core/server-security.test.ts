import { describe, expect, it } from "vitest";
import { isTrustedLocalSpaOrigin } from "./server";

describe("SPA core trusted local origins", () => {
  it("allows local SPA shells and rejects arbitrary web origins for signing routes", () => {
    expect(isTrustedLocalSpaOrigin("http://127.0.0.1:5175")).toBe(true);
    expect(isTrustedLocalSpaOrigin("http://localhost:5173")).toBe(true);
    expect(isTrustedLocalSpaOrigin("wails://wails.localhost")).toBe(true);

    expect(isTrustedLocalSpaOrigin("http://127.0.0.1:9999")).toBe(false);
    expect(isTrustedLocalSpaOrigin("https://example.com")).toBe(false);
    expect(isTrustedLocalSpaOrigin("null")).toBe(false);
  });
});
