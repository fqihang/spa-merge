import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createTranslator,
  getInitialLanguage,
  isLanguageCode,
  languageOptions,
  languagePacks,
  LANGUAGE_STORAGE_KEY,
  persistLanguage,
  type I18nKey,
  type LanguageCode
} from "./i18n";

describe("Merge Portal i18n", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("defines the required trilingual language options", () => {
    expect(languageOptions.map((option) => option.code)).toEqual(["zh", "en", "id"]);
    expect(languageOptions.map((option) => option.label)).toEqual([
      "中文",
      "English",
      "Bahasa Indonesia"
    ]);
  });

  it("keeps every language pack aligned to the English key contract", () => {
    const englishKeys = Object.keys(languagePacks.en).sort();

    for (const language of ["zh", "en", "id"] satisfies LanguageCode[]) {
      expect(Object.keys(languagePacks[language]).sort()).toEqual(englishKeys);
    }
  });

  it("guards supported language codes", () => {
    expect(isLanguageCode("zh")).toBe(true);
    expect(isLanguageCode("en")).toBe(true);
    expect(isLanguageCode("id")).toBe(true);
    expect(isLanguageCode("fr")).toBe(false);
    expect(isLanguageCode(null)).toBe(false);
    expect(isLanguageCode(undefined)).toBe(false);
  });

  it("translates labels and interpolates parameters", () => {
    const zh = createTranslator("zh");
    const id = createTranslator("id");

    expect(zh("language.selector.label")).toBe("Language");
    expect(id("language.selector.label")).toBe("Language");
    expect(zh("surface.desk.title")).toBe("Topic 工作台");
    expect(id("surface.desk.title")).toBe("Meja Topic");
    expect(zh("topicSetup.definition.description")).toBe("设置运营目标、可选指标和父 Topic。");
    expect(id("push.from", { name: "Kai" })).toBe("Dari Kai");
  });

  it("leaves unresolved interpolation tokens in place", () => {
    const t = createTranslator("en");

    expect(t("push.from")).toBe("From {name}");
    expect(t("push.from", {})).toBe("From {name}");
  });

  it("falls back to English for a missing dictionary value", () => {
    const t = createTranslator("zh");
    const key = "surface.desk.title" satisfies I18nKey;
    const original = languagePacks.zh[key];

    try {
      // Simulate a future incomplete language pack without weakening the public type contract.
      delete (languagePacks.zh as Partial<Record<I18nKey, string>>)[key];
      expect(t(key)).toBe(languagePacks.en[key]);
    } finally {
      languagePacks.zh[key] = original;
    }
  });

  it("reads persisted language before browser language", () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "id");
    vi.spyOn(window.navigator, "language", "get").mockReturnValue("zh-CN");

    expect(getInitialLanguage()).toBe("id");
  });

  it("uses browser language when no valid language is stored", () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "fr");

    vi.spyOn(window.navigator, "language", "get").mockReturnValue("zh-Hans-CN");
    expect(getInitialLanguage()).toBe("zh");

    vi.spyOn(window.navigator, "language", "get").mockReturnValue("id-ID");
    expect(getInitialLanguage()).toBe("id");

    vi.spyOn(window.navigator, "language", "get").mockReturnValue("en-US");
    expect(getInitialLanguage()).toBe("en");
  });

  it("persists language in local storage", () => {
    persistLanguage("zh");
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("zh");
  });

  it("uses safe no-op behavior when browser globals are absent", () => {
    vi.stubGlobal("window", undefined);

    expect(getInitialLanguage()).toBe("en");
    expect(() => persistLanguage("id")).not.toThrow();
  });
});
