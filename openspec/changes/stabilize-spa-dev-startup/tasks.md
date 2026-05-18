## 1. Dev Control Script

- [x] 1.1 Add a repo-local SPA dev control script with doctor, clean, and fresh modes
- [x] 1.2 Match only SPA workspace-specific wrapper, Electron, Vite, and core processes
- [x] 1.3 Support dry-run cleanup output

## 2. NPM Commands

- [x] 2.1 Add `dev:doctor`, `dev:clean`, and `dev:fresh` scripts
- [x] 2.2 Make `npm run dev` use strict Vite port `5173`

## 3. Documentation

- [x] 3.1 Update PRD development workflow requirements
- [x] 3.2 Update PRD change log

## 4. Verification

- [x] 4.1 Validate OpenSpec change
- [x] 4.2 Run dev doctor and cleanup dry-run
- [ ] 4.3 Run typecheck and build (blocked by existing `src/renderer/App.tsx` i18n/type errors unrelated to this dev-control script)
