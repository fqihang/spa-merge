# Main Acceptance Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the current `main` branch acceptance-clean for the confirmed items 1, 2, 3, 7, and 8 while recording items 4, 5, 6, and 9 as follow-up discussion TODOs.

**Architecture:** Keep fixes in existing renderer/prototype boundaries. Super Admin routing stays in `Merge-Portal/src/App.tsx`; topic setup persistence uses a small local-storage adapter in the Merge Portal prototype; SPA Gaps cleanup remains covered by existing constants/tests; PRD updates record the user decision.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, Merge Portal prototype smoke harness, SPA renderer constants.

---

### Task 1: Verify Current Type And Gaps Baseline

**Files:**
- Read: `src/shared/types.ts`
- Read: `src/renderer/app-constants.ts`
- Test: `src/renderer/app-constants.test.ts`
- Test: `Merge-Portal/src/topic-knowledge.test.ts`

- [x] **Step 1: Run type and nav baseline checks**

```bash
npm --prefix Merge-Portal run typecheck
npm run test -- src/renderer/app-constants.test.ts --run
```

Expected: Merge Portal typecheck passes once dependencies are available, and SPA nav tests confirm `gaps` is absent.

### Task 2: Fix Super Admin Deep Link

**Files:**
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/App.tsx`

- [x] **Step 1: Write failing route test**

```tsx
it("opens Super Admin directly from the product-line deep link", async () => {
  renderPortal("/shopeepay/super-admin?mock=qihang.feng@shopee.com");

  expect(await screen.findByRole("heading", { level: 1, name: "Super Admin" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 2, name: "Product Line Space" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/shopeepay/super-admin");
});
```

- [x] **Step 2: Run test to verify it fails**

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx --run
```

Expected: FAIL because `surfaceFromPath()` does not map `super-admin`.

- [x] **Step 3: Implement route mapping**

Add `super-admin` support to `surfaceFromPath()` and `pathForSurface()`.

- [x] **Step 4: Re-run test**

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx --run
```

Expected: PASS.

### Task 3: Persist Topic Setup Across Reload

**Files:**
- Modify: `Merge-Portal/src/App.test.tsx`
- Modify: `Merge-Portal/src/App.tsx`

- [x] **Step 1: Write failing create/save/reload test**

```tsx
it("persists saved Topic setup changes across a page reload", async () => {
  const { user, unmount } = renderPortal("/shopeepay/super-admin?mock=qihang.feng@shopee.com");
  await user.click(screen.getByRole("button", { name: "New Domain" }));
  await user.clear(getAdminTextInput("Name"));
  await user.type(getAdminTextInput("Name"), "Risk Operations");
  await user.click(screen.getByRole("button", { name: "Save" }));
  unmount();

  renderPortal("/shopeepay/super-admin?mock=qihang.feng@shopee.com");
  expect(await screen.findByText("Risk Operations")).toBeInTheDocument();
});
```

- [x] **Step 2: Run test to verify it fails**

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx --run
```

Expected: FAIL because topic setup state is in-memory only.

- [x] **Step 3: Implement prototype local-storage persistence**

Add a Merge Portal topic-group storage key, safe JSON reader, and write-through effect for `topicGroups`.

- [x] **Step 4: Re-run test**

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx --run
```

Expected: PASS.

### Task 4: Strengthen Knowledge Audit Flow Test

**Files:**
- Modify: `Merge-Portal/src/App.test.tsx`

- [x] **Step 1: Add acceptance test for report distillation to approved memory task**

```tsx
it("keeps approved Topic memory Git task visible after returning to Knowledge Audit", async () => {
  const { user } = renderPortal("/shopeepay/reports?mock=Jenson@shopee.com");
  const startButtons = await screen.findAllByRole("button", { name: "Start knowledge distillation" });
  await user.click(startButtons[0]);
  await user.click(await screen.findByRole("button", { name: "Approve as Topic memory" }));
  await user.click(getReportsEntryButton());
  await user.click(getKnowledgeAuditEntryButton());

  expect(await screen.findByText("git_submit_topic_memory")).toBeInTheDocument();
  expect(screen.getAllByText(/current\/memory\.md/).length).toBeGreaterThan(0);
});
```

- [x] **Step 2: Run test**

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx --run
```

Expected: PASS after the existing Knowledge Audit state is wired correctly.

### Task 5: PRD And TODO Updates

**Files:**
- Modify: `prd/requirements.md`
- Modify: `prd/change-log.md`
- Create or modify: `test-plans/todo.md`

- [x] **Step 1: Record user decisions**

Document that `Gaps` is not retained as a user-facing navigation item, Super Admin deep links must work, Topic setup changes must persist across reload, and Knowledge Audit must support the report-to-memory approval flow.

- [x] **Step 2: Record deferred discussion TODOs**

Add TODOs for Brain runtime-to-agent configuration, Brain table density, Docs localization, and richer Reports fixtures.
