## Why

SPA and Merge Portal need to stay usable across Chinese, English, and Indonesian users. Today UI copy is embedded directly in React components, which makes language switching inconsistent and hard to maintain as both products grow.

The product should move to a translation-key model: UI surfaces render through language packs, users can choose a language in-product, and future copy additions have a clear key path instead of scattered literals.

## What Changes

- Add a trilingual language-pack module for SPA and Merge Portal.
- Support `zh`, `en`, and `id` language choices.
- Add a language selector to each product UI.
- Persist the selected language locally in the browser/renderer.
- Translate high-frequency shell, navigation, menus, buttons, labels, empty states, and Merge Portal workbench copy through keys.
- Keep domain/source data such as project names, member names, Topic Group keys, source summaries, and user-authored content unchanged.

## Capabilities

### Modified Capabilities

- `spa-ui`: SPA renderer supports selectable UI language packs.
- `merge-portal`: Merge Portal prototype supports selectable UI language packs.

## Impact

- Adds frontend i18n helpers and translation dictionaries.
- Updates SPA renderer and Merge Portal UI to consume translation keys for primary visible copy.
- Updates smoke/verification coverage so the language switcher and selected-language rendering are protected.
- Updates PRD records with the trilingual UI requirement.
