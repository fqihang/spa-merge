## ADDED Requirements

### Requirement: Products support three selectable UI languages
SPA and Merge Portal SHALL support Chinese, English, and Indonesian UI language choices through explicit language packs.

#### Scenario: User opens a product UI
- **WHEN** the SPA renderer or Merge Portal loads
- **THEN** a language selector is available in the product chrome
- **THEN** the supported language options include Chinese, English, and Indonesian
- **THEN** the current language controls visible UI chrome such as navigation, headings, labels, menus, and buttons

### Requirement: Translation keys are centralized
UI copy SHALL be rendered from centralized translation keys rather than scattered literals for high-frequency product chrome.

#### Scenario: Developer adds or reviews a UI label
- **WHEN** a label belongs to primary navigation, common actions, status text, settings/admin fields, or the Merge Portal workbench
- **THEN** it has a stable translation key in the product i18n module
- **THEN** the key has `zh`, `en`, and `id` values

### Requirement: Language preference persists locally
Language choice SHALL persist locally per product without requiring cloud or database schema changes in V0.

#### Scenario: User changes language
- **WHEN** the user selects a supported language
- **THEN** the UI updates immediately
- **THEN** reopening the app/browser keeps the selected language using local product storage

### Requirement: Domain data is not automatically translated
Language switching SHALL NOT rewrite user-authored content, source summaries, API names, project names, member names, Topic Group keys, route keys, or stored fixture/domain values.

#### Scenario: UI language changes
- **WHEN** the selected language changes
- **THEN** product chrome changes language
- **THEN** source data, user content, identifiers, and API contract names remain intact
