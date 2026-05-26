import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator, languageOptions, translations, usePreferredLanguage, type LanguageCode } from "./i18n";

const storageKey = "spa.renderer.language.v1";

function renderLanguageHarness() {
  let root: Root | undefined;
  const host = document.createElement("div");
  document.body.appendChild(host);

  function Harness() {
    const [language, setLanguage] = usePreferredLanguage();
    return (
      <div>
        <span data-testid="language">{language}</span>
        <button type="button" onClick={() => setLanguage("zh")}>zh</button>
        <button type="button" onClick={() => setLanguage("id")}>id</button>
        <button type="button" onClick={() => setLanguage("xx" as LanguageCode)}>invalid</button>
      </div>
    );
  }

  act(() => {
    root = createRoot(host);
    root.render(<Harness />);
  });

  return {
    host,
    text: () => host.querySelector("[data-testid='language']")?.textContent,
    click: (label: string) => {
      const button = [...host.querySelectorAll("button")].find((item) => item.textContent === label);
      if (!button) throw new Error(`button not found: ${label}`);
      act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    },
    cleanup: () => {
      act(() => root?.unmount());
      host.remove();
    }
  };
}

describe("renderer i18n", () => {
  beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    document.documentElement.lang = "";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.body.innerHTML = "";
  });

  it("exposes supported language options and complete translation packs", () => {
    expect(languageOptions.map((option) => option.code)).toEqual(["zh", "en", "id"]);
    expect(Object.keys(translations.zh)).toEqual(Object.keys(translations.en));
    expect(Object.keys(translations.id)).toEqual(Object.keys(translations.en));
  });

  it("translates keys with interpolation, fallback language, and missing params", () => {
    expect(createTranslator("zh")("language.label")).toBe("语言");
    expect(createTranslator("id")("common.created", { date: "2026-05-17" })).toContain("2026-05-17");
    expect(createTranslator("en")("common.created")).toBe("Created {date}");
    expect(createTranslator("en")("common.created", {})).toBe("Created {date}");
    expect(createTranslator("en")("missing.key" as never)).toBe("missing.key");
    expect(createTranslator("xx" as LanguageCode)("language.label")).toBe("Language");
  });

  it("keeps product artifact labels consistent", () => {
    const t = createTranslator("en");
    expect(t("nav.goodcases")).toBe("Goodcases");
    expect(t("view.goodcases.title")).toBe("Goodcases");
    expect(t("type.goodcase")).toBe("Goodcase");
    expect(t("type.badcase")).toBe("Badcase");
    expect(t("nav.verifications")).toBe("Insights");
    expect(t("type.verification")).toBe("Insight");
  });

  it("initializes from valid stored language and persists updates to localStorage and document lang", () => {
    window.localStorage.setItem(storageKey, "id");
    const harness = renderLanguageHarness();

    expect(harness.text()).toBe("id");
    expect(document.documentElement.lang).toBe("id");

    harness.click("zh");
    expect(harness.text()).toBe("zh");
    expect(window.localStorage.getItem(storageKey)).toBe("zh");
    expect(document.documentElement.lang).toBe("zh");
    harness.cleanup();
  });

  it("falls back to English for invalid stored or requested languages", () => {
    window.localStorage.setItem(storageKey, "xx");
    const harness = renderLanguageHarness();

    expect(harness.text()).toBe("en");
    harness.click("invalid");
    expect(harness.text()).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    harness.cleanup();
  });

  it("keeps rendering if localStorage read or write fails", () => {
    const getSpy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    const harness = renderLanguageHarness();
    expect(harness.text()).toBe("en");
    harness.cleanup();
    getSpy.mockRestore();

    const setSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    const secondHarness = renderLanguageHarness();
    secondHarness.click("id");
    expect(secondHarness.text()).toBe("id");
    expect(document.documentElement.lang).toBe("id");
    secondHarness.cleanup();
    setSpy.mockRestore();
  });
});
