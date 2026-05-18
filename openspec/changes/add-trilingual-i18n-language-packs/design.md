## Context

Both products are React frontends with mostly static UI copy. Full enterprise i18n libraries are unnecessary for V0; the first need is a transparent translation-key module that is easy to expand and inspect.

## Decisions

1. Use explicit language-pack objects.

   Each product owns an `i18n.ts` module with `LanguageCode`, `languageOptions`, `translations`, `createTranslator`, and `usePreferredLanguage`. This keeps the module small, local, and type-checkable.

2. Support three product languages.

   `zh` is Chinese, `en` is English, and `id` is Indonesian. The UI selector should show native labels where possible.

3. Persist language locally.

   SPA and Merge Portal can store the selected language in `localStorage` with product-specific keys. This avoids adding backend schema before the behavior is proven.

4. Translate UI chrome first.

   The first implementation should cover navigation, page titles/subtitles, common action buttons, settings/admin labels, workbench labels, status labels, and empty/help text. It should not translate user-authored content, fixture domain data, paths, keys, API names, project names, member names, or source summaries.

5. Use stable dot-path keys.

   Keys should group by domain, such as `common.save`, `nav.inbox`, `merge.source.needsAction`, or `language.label`. This keeps future review readable and prevents unstructured copy drift.

## Risks / Trade-offs

- Translating every historic string in the large SPA renderer in one pass may be too broad; this change prioritizes persistent infrastructure and high-frequency surfaces first.
- Some strings combine data and copy. The helper should support parameter replacement for strings like `"{count} items"`.
- Static fixture content remains in the source language unless it is UI chrome; this is intentional for V0.
