# Topic Report Template System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Topic-owned report template families so PICs configure PIC output templates, member role templates, and AI merge prompts, while SPA members draft against the Portal-managed canonical member template.

**Architecture:** Extend the existing Merge Portal Topic model with a backwards-compatible `reportTemplateFamily` while preserving the current `reportTemplate` field as legacy PIC output fallback. Expose the resolved member template through the existing route-key pairing metadata so SPA can consume canonical Portal structure without creating a local structural fork.

**Tech Stack:** TypeScript, React, Vitest, Testing Library, Express, SQLite-backed SPA core store, existing Merge Portal route-key API.

---

## Scope Check

This plan is one coherent feature area: Topic report template families across Merge Portal setup, route-key metadata, SPA member report drafting, and acceptance tests. It intentionally avoids prompt version history, visible field mapping tables, prompt fixture evaluation, and per-member structural template forks.

## File Structure

- Modify `Merge-Portal/src/types.ts`: add Topic template family contracts and contributor template binding fields.
- Modify `Merge-Portal/src/topic-model.ts`: add normalization, default family creation, role-template parsing, binding resolution, and merge-context assembly helpers.
- Modify `Merge-Portal/src/topic-model.test.ts`: cover template family defaults, role binding, legacy fallback, and merge warnings.
- Modify `Merge-Portal/src/api.ts`: include resolved template binding in route-key preview metadata.
- Modify `src/shared/types.ts`: add the shared route metadata shape that SPA receives from Merge Portal.
- Modify `src/core/server.ts`: preserve template metadata through pair preview and pair accept.
- Modify `src/core/db.ts` plus `src/core/db/helpers.ts` only if SPA must persist member template metadata with `ProjectTopicKey`; otherwise keep it in `MergePortalTopicMeta` returned during pairing.
- Modify `src/renderer/api.ts` only if a new SPA endpoint is introduced.
- Modify `Merge-Portal/src/App.tsx`: replace the single template editor with the Topic template family editor.
- Modify `Merge-Portal/src/i18n.ts`: add English, Chinese, and Indonesian labels for PIC Output Template, PIC Merge Prompt, Member Role Templates, and contributor template role.
- Modify `Merge-Portal/src/App.test.tsx`: verify Topic setup can configure output template, merge prompt, role template, and contributor binding.
- Modify `src/renderer/features/topics/topic-workspace.tsx`: show the canonical Portal member template source when route pairing metadata exists, and prevent local structural edits from being described as the source of truth.
- Modify `src/core/reports.ts`: support building a draft from a route-resolved member template when provided.
- Modify `src/core/reports.test.ts`: verify member template sections drive SPA report draft structure.
- Modify `test-plans/2026-05-26-e2e-user-story-cases.md`: add the user-story cases for PIC template family setup and SPA member canonical drafting.
- Modify `test-plans/playwright/e2e-user-story-walkthrough.mjs`: add non-artifact walkthrough coverage for the new story where feasible.
- Modify `prd/change-log.md`: record implementation completion after the feature lands.

## Task 1: Shared Topic Template Contracts

**Files:**
- Modify: `Merge-Portal/src/types.ts`
- Modify: `src/shared/types.ts`
- Test: `Merge-Portal/src/topic-model.test.ts`

- [ ] **Step 1: Write the failing contract tests**

Add this test block to `Merge-Portal/src/topic-model.test.ts` under the existing `describe("Topic model helpers", ...)` block:

```ts
it("creates a Topic template family with PIC output, merge prompt, and role templates", () => {
  const family = createDefaultTopicReportTemplateFamily({
    topicName: "Payment Processing",
    metrics: ["payment success rate"]
  });

  expect(family.picOutput.markdown).toContain("# Payment Processing Report");
  expect(family.picMergePrompt).toContain("merge member reports into the PIC output template");
  expect(family.memberRoleTemplates.map((template) => template.roleKey)).toEqual([
    "member",
    "subtopic"
  ]);
  expect(family.aiMergeSkillId).toBe("skill.topic_report_merge");
});

it("resolves contributor template binding by explicit role key then contributor role", () => {
  const family = createDefaultTopicReportTemplateFamily({ topicName: "Risk" });
  const contributor = {
    id: "mem-data",
    key: "data-owner",
    name: "Data Owner",
    role: "member" as const,
    templateRoleKey: "data",
    active: true
  };
  const enrichedFamily = {
    ...family,
    memberRoleTemplates: [
      ...family.memberRoleTemplates,
      createMemberRoleReportTemplate({
        roleKey: "data",
        label: "Data",
        rawText: "Data update\nMetric anomalies\nEvidence links"
      })
    ]
  };

  const binding = resolveContributorReportTemplateBinding(enrichedFamily, contributor);

  expect(binding.source).toBe("topic_template_family");
  expect(binding.memberRoleTemplateKey).toBe("data");
  expect(binding.memberRoleTemplateMarkdown).toContain("## Metric anomalies");
  expect(binding.warnings).toEqual([]);
});

it("falls back to legacy reportTemplate as PIC output and warns on missing member role template", () => {
  const group = {
    ...hierarchyFixture[1],
    reportTemplate: parseTopicReportTemplate({
      rawText: "Legacy Weekly\nProgress\nRisks",
      topicName: "Risk"
    }),
    contributors: [
      {
        id: "mem-risk",
        key: "risk-owner",
        name: "Risk Owner",
        role: "member" as const,
        templateRoleKey: "risk",
        active: true
      }
    ]
  };

  const family = getTopicReportTemplateFamily(group);
  const binding = resolveContributorReportTemplateBinding(family, group.contributors[0]);

  expect(family.picOutput.markdown).toContain("# Legacy Weekly");
  expect(binding.source).toBe("missing_role_template");
  expect(binding.warnings).toContain("No member role template exists for risk.");
});
```

- [ ] **Step 2: Run the tests and verify they fail**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-model.test.ts
```

Expected: FAIL with missing exports for `createDefaultTopicReportTemplateFamily`, `createMemberRoleReportTemplate`, `getTopicReportTemplateFamily`, and `resolveContributorReportTemplateBinding`.

- [ ] **Step 3: Add Merge Portal template family types**

Modify `Merge-Portal/src/types.ts`:

```ts
export type TopicReportTemplateRoleKey =
  | "member"
  | "subtopic"
  | "data"
  | "backend"
  | "ops"
  | "risk"
  | string;

export type TopicContributor = {
  id: string;
  key: string;
  name: string;
  email?: string;
  role: TopicContributorRole;
  jobFunction?: string;
  templateRoleKey?: TopicReportTemplateRoleKey;
  topicKey?: string;
  active: boolean;
};

export type TopicMemberRoleReportTemplate = TopicReportTemplate & {
  id: string;
  roleKey: TopicReportTemplateRoleKey;
  label: string;
  description?: string;
};

export type TopicReportTemplateFamily = {
  picOutput: TopicReportTemplate;
  picMergePrompt: string;
  aiMergeSkillId: "skill.topic_report_merge";
  memberRoleTemplates: TopicMemberRoleReportTemplate[];
  updatedAt: string;
};

export type TopicGroup = {
  id: string;
  productLineKey: string;
  key: string;
  name: string;
  level: TopicLevel;
  parentKey?: string;
  theme: string;
  metrics: string[];
  pic: string;
  memberCount: number;
  contributors: TopicContributor[];
  description: string;
  mergeTargetKey?: string;
  cadence: TopicCadence;
  lifecycleStatus?: TopicLifecycleStatus;
  reportTemplate?: TopicReportTemplate;
  reportTemplateFamily?: TopicReportTemplateFamily;
  inboxStatus: {
    newReports: number;
    newSignals: number;
    pendingFeedback: number;
  };
};
```

- [ ] **Step 4: Add shared SPA route metadata contracts**

Modify `src/shared/types.ts` near `MergePortalTopicMeta`:

```ts
export interface MergePortalReportTemplateBinding {
  source: "topic_template_family" | "legacy_pic_output_only" | "missing_role_template" | "missing_pic_output";
  family_updated_at?: string;
  ai_merge_skill_id?: string;
  pic_output_template_markdown?: string;
  pic_merge_prompt?: string;
  member_role_template_key?: string;
  member_role_template_label?: string;
  member_role_template_markdown?: string;
  warnings: string[];
}

export interface MergePortalTopicMeta {
  route_key: string;
  topic_group_key: string;
  member_key: string;
  contributor_key?: string;
  topic_id?: string;
  topic_name: string;
  level?: "L1" | "L2" | "L3";
  parent_key?: string;
  merge_target_key?: string;
  pic?: string;
  member_name?: string;
  contributor_name?: string;
  member_role?: "PIC" | "Member" | "pic" | "member" | "subtopic";
  contributor_role?: "pic" | "member" | "subtopic";
  member_active?: boolean;
  contributor_active?: boolean;
  member_count?: number;
  contributor_count?: number;
  cadence?: string;
  description?: string;
  report_template_binding?: MergePortalReportTemplateBinding;
  source: "portal_api";
}
```

- [ ] **Step 5: Commit the contract test and type shell**

Run:

```bash
git add Merge-Portal/src/types.ts src/shared/types.ts Merge-Portal/src/topic-model.test.ts
git commit -m "feat: add topic report template family contracts"
```

Expected: commit succeeds on the implementation branch.

## Task 2: Merge Portal Template Family Helpers

**Files:**
- Modify: `Merge-Portal/src/topic-model.ts`
- Test: `Merge-Portal/src/topic-model.test.ts`

- [ ] **Step 1: Add helper imports and exports**

Modify the import in `Merge-Portal/src/topic-model.ts`:

```ts
import type {
  TopicContributor,
  TopicGroup,
  TopicLevel,
  TopicMemberRoleReportTemplate,
  TopicReportTemplate,
  TopicReportTemplateFamily,
  TopicReportTemplateRoleKey
} from "./types";
```

Add these exported helpers below `parseTopicReportTemplate`:

```ts
export function normalizeTemplateRoleKey(value: string): TopicReportTemplateRoleKey {
  const normalized = value
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9_.-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-/, "")
    .replace(/-$/, "")
    .toLowerCase();
  return normalized || "member";
}

export function defaultPicMergePrompt(topicName: string): string {
  return [
    `Use the member role templates and source submissions to merge member reports into the PIC output template for ${topicName}.`,
    "Treat member reports as evidence, not as the final structure.",
    "Preserve contributor provenance for material claims.",
    "When member inputs conflict, name the conflict and ask for PIC review.",
    "When expected evidence is missing, keep the section and write a concrete review question.",
    "Do not invent metrics, decisions, owners, or delivery status."
  ].join("\n");
}

export function createMemberRoleReportTemplate(input: {
  roleKey: string;
  label: string;
  rawText: string;
  description?: string;
  sourceFileName?: string;
}): TopicMemberRoleReportTemplate {
  const roleKey = normalizeTemplateRoleKey(input.roleKey);
  const parsed = parseTopicReportTemplate({
    rawText: input.rawText,
    topicName: input.label,
    sourceFileName: input.sourceFileName
  });
  return {
    ...parsed,
    id: `role-template-${roleKey}`,
    roleKey,
    label: input.label.trim() || roleKey,
    description: input.description?.trim()
  };
}

export function createDefaultTopicReportTemplateFamily(input: {
  topicName: string;
  metrics?: string[];
  sourceFileName?: string;
  rawText?: string;
}): TopicReportTemplateFamily {
  const now = new Date().toISOString();
  const picOutput = parseTopicReportTemplate({
    rawText:
      input.rawText ||
      `${input.topicName} Report\nOverall judgement\nKey progress\nMetrics and evidence\nRisks and blockers\nDecisions needed\nNext actions`,
    topicName: input.topicName,
    metrics: input.metrics,
    sourceFileName: input.sourceFileName
  });
  return {
    picOutput,
    picMergePrompt: defaultPicMergePrompt(input.topicName),
    aiMergeSkillId: "skill.topic_report_merge",
    memberRoleTemplates: [
      createMemberRoleReportTemplate({
        roleKey: "member",
        label: "Member",
        rawText: "Member update\nProgress\nEvidence\nRisks\nNext actions"
      }),
      createMemberRoleReportTemplate({
        roleKey: "subtopic",
        label: "Subtopic",
        rawText: "Subtopic synthesis\nHighlights\nOpen conflicts\nUpward asks"
      })
    ],
    updatedAt: now
  };
}

export function getTopicReportTemplateFamily(group: TopicGroup): TopicReportTemplateFamily {
  if (group.reportTemplateFamily) return group.reportTemplateFamily;
  const family = createDefaultTopicReportTemplateFamily({
    topicName: group.name,
    metrics: group.metrics
  });
  if (!group.reportTemplate) return family;
  return {
    ...family,
    picOutput: group.reportTemplate,
    updatedAt: group.reportTemplate.updatedAt
  };
}

export function resolveContributorReportTemplateBinding(
  family: TopicReportTemplateFamily,
  contributor: TopicContributor
): {
  source: "topic_template_family" | "legacy_pic_output_only" | "missing_role_template" | "missing_pic_output";
  familyUpdatedAt?: string;
  aiMergeSkillId?: string;
  picOutputTemplateMarkdown?: string;
  picMergePrompt?: string;
  memberRoleTemplateKey?: string;
  memberRoleTemplateLabel?: string;
  memberRoleTemplateMarkdown?: string;
  warnings: string[];
} {
  const warnings: string[] = [];
  const roleKey = normalizeTemplateRoleKey(
    contributor.templateRoleKey || contributor.jobFunction || contributor.role
  );
  const roleTemplate =
    family.memberRoleTemplates.find((template) => template.roleKey === roleKey) ??
    family.memberRoleTemplates.find((template) => template.roleKey === contributor.role);

  if (!family.picOutput.markdown.trim()) {
    warnings.push("PIC output template is empty.");
    return {
      source: "missing_pic_output",
      familyUpdatedAt: family.updatedAt,
      aiMergeSkillId: family.aiMergeSkillId,
      warnings
    };
  }

  if (!roleTemplate) {
    warnings.push(`No member role template exists for ${roleKey}.`);
    return {
      source: family.memberRoleTemplates.length === 0 ? "legacy_pic_output_only" : "missing_role_template",
      familyUpdatedAt: family.updatedAt,
      aiMergeSkillId: family.aiMergeSkillId,
      picOutputTemplateMarkdown: family.picOutput.markdown,
      picMergePrompt: family.picMergePrompt,
      memberRoleTemplateKey: roleKey,
      warnings
    };
  }

  return {
    source: "topic_template_family",
    familyUpdatedAt: family.updatedAt,
    aiMergeSkillId: family.aiMergeSkillId,
    picOutputTemplateMarkdown: family.picOutput.markdown,
    picMergePrompt: family.picMergePrompt,
    memberRoleTemplateKey: roleTemplate.roleKey,
    memberRoleTemplateLabel: roleTemplate.label,
    memberRoleTemplateMarkdown: roleTemplate.markdown,
    warnings
  };
}
```

- [ ] **Step 2: Run helper tests and verify they pass**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-model.test.ts
```

Expected: PASS for the new helper tests and existing hierarchy tests.

- [ ] **Step 3: Commit helper implementation**

Run:

```bash
git add Merge-Portal/src/topic-model.ts Merge-Portal/src/topic-model.test.ts
git commit -m "feat: resolve topic report template families"
```

Expected: commit succeeds.

## Task 3: Route Metadata Carries Canonical Member Template

**Files:**
- Modify: `Merge-Portal/src/api.ts`
- Modify: `Merge-Portal/src/api.test.ts`
- Modify: `src/core/server.ts`
- Test: `Merge-Portal/src/api.test.ts`
- Test: `src/core/brain-agent-api.test.ts` only if existing pair-preview tests live there; otherwise add a narrow assertion to the current Merge Portal pairing test file.

- [ ] **Step 1: Write the failing route metadata test**

Add this assertion to the test that previews or resolves a route key in `Merge-Portal/src/api.test.ts`:

```ts
const preview = previewPairRoute("merge-t-payment-processing-payment-processing-jenson");

expect(preview.topic_meta.report_template_binding).toMatchObject({
  source: "topic_template_family",
  ai_merge_skill_id: "skill.topic_report_merge",
  member_role_template_key: "member"
});
expect(preview.topic_meta.report_template_binding?.member_role_template_markdown).toContain("## Progress");
expect(preview.topic_meta.report_template_binding?.warnings).toEqual([]);
```

- [ ] **Step 2: Run the route test and verify it fails**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/api.test.ts
```

Expected: FAIL because `report_template_binding` is not returned.

- [ ] **Step 3: Add binding metadata to `buildTopicMeta`**

Modify `Merge-Portal/src/api.ts` imports:

```ts
import {
  getTopicReportTemplateFamily,
  resolveContributorReportTemplateBinding
} from "./topic-model";
```

Modify `buildTopicMeta` in `Merge-Portal/src/api.ts`:

```ts
function buildTopicMeta(binding: RouteBinding): MergePortalTopicMeta {
  const templateFamily = getTopicReportTemplateFamily(binding.topic);
  const templateBinding = resolveContributorReportTemplateBinding(templateFamily, binding.contributor);
  return {
    route_key: binding.routeKey,
    topic_group_key: binding.topic.key,
    member_key: binding.contributor.key,
    contributor_key: binding.contributor.key,
    topic_id: binding.topic.id,
    topic_name: binding.topic.name,
    level: binding.topic.level,
    parent_key: binding.topic.parentKey,
    merge_target_key: binding.topic.mergeTargetKey,
    pic: binding.topic.pic,
    member_name: binding.contributor.name,
    contributor_name: binding.contributor.name,
    member_role: binding.contributor.role,
    contributor_role: binding.contributor.role,
    member_active: binding.contributor.active,
    contributor_active: binding.contributor.active,
    member_count: binding.topic.memberCount,
    contributor_count: binding.topic.memberCount,
    cadence: binding.topic.cadence,
    description: binding.topic.description,
    report_template_binding: {
      source: templateBinding.source,
      family_updated_at: templateBinding.familyUpdatedAt,
      ai_merge_skill_id: templateBinding.aiMergeSkillId,
      pic_output_template_markdown: templateBinding.picOutputTemplateMarkdown,
      pic_merge_prompt: templateBinding.picMergePrompt,
      member_role_template_key: templateBinding.memberRoleTemplateKey,
      member_role_template_label: templateBinding.memberRoleTemplateLabel,
      member_role_template_markdown: templateBinding.memberRoleTemplateMarkdown,
      warnings: templateBinding.warnings
    },
    source: "portal_api"
  };
}
```

- [ ] **Step 4: Verify SPA core accepts the extended payload unchanged**

Run:

```bash
npx vitest run src/core/brain-agent-api.test.ts src/shared/merge-portal.test.ts
```

Expected: PASS. If a strict assertion rejects extra metadata, update that assertion to include `report_template_binding` and keep the required `route_key`, `topic_group_key`, `topic_name`, and `member_key` validation.

- [ ] **Step 5: Commit route metadata work**

Run:

```bash
git add Merge-Portal/src/api.ts Merge-Portal/src/api.test.ts src/core/server.ts src/shared/types.ts
git commit -m "feat: expose canonical report template through route metadata"
```

Expected: commit succeeds.

## Task 4: Merge Portal Topic Settings UI

**Files:**
- Modify: `Merge-Portal/src/App.tsx`
- Modify: `Merge-Portal/src/i18n.ts`
- Modify: `Merge-Portal/src/App.test.tsx`

- [ ] **Step 1: Write the failing UI test**

Replace the existing `"uploads and parses a weekly report template in Topic setup"` test in `Merge-Portal/src/App.test.tsx` with:

```ts
it("configures a Topic report template family in Topic setup", async () => {
  const { user } = renderPortal();

  await user.click(screen.getByRole("button", { name: "Configure Topic" }));
  await user.click(screen.getByRole("button", { name: "New Topic in Domain" }));
  await user.clear(getAdminTextInput("Name"));
  await user.type(getAdminTextInput("Name"), "Payment Processing Weekly");

  const outputInput = screen.getByLabelText("Import PIC output template file") as HTMLInputElement;
  await user.upload(
    outputInput,
    new File(["Payment Processing Report\nOverall judgement\nRisks"], "pic-output.md", {
      type: "text/markdown"
    })
  );

  expect(screen.getByText("PIC output imported: pic-output.md")).toBeInTheDocument();
  expect(screen.getByLabelText("PIC Output Template Markdown")).toHaveValue(
    "# Payment Processing Report\n## Overall judgement\n## Risks"
  );

  const mergePrompt = screen.getByLabelText("PIC Merge Prompt");
  await user.clear(mergePrompt);
  await user.type(mergePrompt, "Summarize risk evidence first and keep contributor provenance.");

  await user.click(screen.getByRole("button", { name: "Add role template" }));
  await user.type(screen.getByLabelText("Role template key"), "data");
  await user.type(screen.getByLabelText("Role template label"), "Data");
  await user.type(screen.getByLabelText("Role template Markdown"), "# Data Update\n## Metrics\n## Evidence");

  await user.click(screen.getByRole("button", { name: "Add contributor" }));
  const contributorRows = screen.getAllByLabelText("Contributor template role");
  await user.selectOptions(contributorRows[contributorRows.length - 1], "data");

  await user.click(screen.getByRole("button", { name: "Save Topic settings" }));

  expect(screen.getByText("Topic settings saved.")).toBeInTheDocument();
  expect(screen.getAllByText("Data").length).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run the UI test and verify it fails**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "configures a Topic report template family"
```

Expected: FAIL because the new controls do not exist.

- [ ] **Step 3: Extend `TopicGroupDraft` and draft conversion**

Modify `TopicGroupDraft` in `Merge-Portal/src/App.tsx`:

```ts
type TopicGroupDraft = {
  key: string;
  name: string;
  domainKey: string;
  theme: string;
  metricsText: string;
  parentKey: string;
  contributors: TopicContributor[];
  description: string;
  mergeTargetKey: string;
  cadence: TopicCadence;
  templateSourceFileName: string;
  templateRawText: string;
  templateMarkdown: string;
  templatePrompt: string;
  picMergePrompt: string;
  memberRoleTemplates: TopicMemberRoleReportTemplate[];
  selectedRoleTemplateId: string;
  templateAdvancedOpen: boolean;
};
```

Update `toTopicGroupDraft(group, groups)`:

```ts
const family = getTopicReportTemplateFamily(group);
return {
  key: group.key,
  name: group.name,
  domainKey: domainKeyForGroup(group, groups),
  theme: group.theme,
  metricsText: group.metrics.join(", "),
  parentKey: topicParentKeyForDraft(group, groups),
  contributors: group.contributors.map((m) => ({ ...m })),
  description: group.description,
  mergeTargetKey: group.mergeTargetKey ?? "",
  cadence: group.cadence,
  templateSourceFileName: family.picOutput.sourceFileName ?? "",
  templateRawText: family.picOutput.rawText,
  templateMarkdown: family.picOutput.markdown,
  templatePrompt: family.picOutput.prompt,
  picMergePrompt: family.picMergePrompt,
  memberRoleTemplates: family.memberRoleTemplates.map((template) => ({ ...template })),
  selectedRoleTemplateId: family.memberRoleTemplates[0]?.id ?? "",
  templateAdvancedOpen: false
};
```

Update `emptyTopicGroupDraft()` with the same fields and empty values:

```ts
picMergePrompt: "",
memberRoleTemplates: [],
selectedRoleTemplateId: "",
templateAdvancedOpen: false
```

- [ ] **Step 4: Persist `reportTemplateFamily` on save**

In `saveTopicGroup`, replace the `reportTemplate:` assignment with:

```ts
const savedTemplateFamily = {
  picOutput: {
    sourceFileName: draft.templateSourceFileName || selectedGroup.reportTemplate?.sourceFileName,
    rawText: draft.templateRawText,
    markdown: draft.templateMarkdown,
    prompt: draft.templatePrompt,
    updatedAt: new Date().toISOString()
  },
  picMergePrompt: draft.picMergePrompt.trim() || defaultPicMergePrompt(draft.name.trim() || nextKey),
  aiMergeSkillId: "skill.topic_report_merge" as const,
  memberRoleTemplates: draft.memberRoleTemplates.map((template) => ({
    ...template,
    roleKey: normalizeTemplateRoleKey(template.roleKey),
    label: template.label.trim() || template.roleKey,
    markdown: template.markdown.trim(),
    rawText: template.rawText,
    prompt: template.prompt,
    updatedAt: template.updatedAt || new Date().toISOString()
  })),
  updatedAt: new Date().toISOString()
};
```

Then set:

```ts
reportTemplate: savedTemplateFamily.picOutput,
reportTemplateFamily: savedTemplateFamily
```

- [ ] **Step 5: Add contributor template role selector**

In the contributor table header, insert this label before Push Route:

```tsx
<span>{t("admin.contributors.templateRole")}</span>
```

In each contributor row, insert:

```tsx
<select
  aria-label={t("admin.memberTemplateRole.aria")}
  value={member.templateRoleKey ?? member.jobFunction ?? member.role}
  onChange={(e) => updateDraftMember(index, { templateRoleKey: e.target.value })}
>
  {draft.memberRoleTemplates.map((template) => (
    <option key={template.id} value={template.roleKey}>
      {template.label}
    </option>
  ))}
</select>
```

- [ ] **Step 6: Replace template card copy and controls**

Keep the current section layout, but change labels and add the role-template editor. Use these labels:

```tsx
<h3>{t("admin.template.family.title")}</h3>
<p>{t("admin.template.family.description")}</p>
```

Change upload aria label to `admin.template.picOutput.upload.aria`, source file message to `admin.template.picOutput.sourceFile`, and textareas to:

```tsx
<span>{t("admin.template.picOutput.markdown")}</span>
<span>{t("admin.template.picOutput.raw")}</span>
<span>{t("admin.template.picOutput.prompt")}</span>
<span>{t("admin.template.mergePrompt")}</span>
```

Add this role-template editor under the PIC output grid:

```tsx
<div className="member-role-template-editor">
  <div className="member-key-head">
    <div>
      <h4>{t("admin.template.roleTemplates.title")}</h4>
      <p>{t("admin.template.roleTemplates.description")}</p>
    </div>
    <button className="secondary-button" onClick={addRoleTemplateDraft} type="button">
      <Plus size={15} />
      {t("admin.template.roleTemplates.add")}
    </button>
  </div>
  {draft.memberRoleTemplates.map((template) => (
    <div className="role-template-row" key={template.id}>
      <input
        aria-label={t("admin.template.roleTemplates.key")}
        value={template.roleKey}
        onChange={(event) => updateRoleTemplateDraft(template.id, { roleKey: event.target.value })}
      />
      <input
        aria-label={t("admin.template.roleTemplates.label")}
        value={template.label}
        onChange={(event) => updateRoleTemplateDraft(template.id, { label: event.target.value })}
      />
      <textarea
        aria-label={t("admin.template.roleTemplates.markdown")}
        value={template.markdown}
        onChange={(event) => updateRoleTemplateDraft(template.id, { markdown: event.target.value })}
      />
    </div>
  ))}
</div>
```

Add helper functions in `TopicGroupAdmin`:

```ts
function addRoleTemplateDraft() {
  const roleKey = nextRoleTemplateKey(draft.memberRoleTemplates);
  setDraft((current) => ({
    ...current,
    selectedRoleTemplateId: `role-template-${roleKey}`,
    memberRoleTemplates: [
      ...current.memberRoleTemplates,
      createMemberRoleReportTemplate({
        roleKey,
        label: roleKey,
        rawText: `${roleKey} update\nProgress\nEvidence\nRisks`
      })
    ]
  }));
}

function updateRoleTemplateDraft(id: string, patch: Partial<TopicMemberRoleReportTemplate>) {
  setDraft((current) => ({
    ...current,
    memberRoleTemplates: current.memberRoleTemplates.map((template) =>
      template.id === id
        ? {
            ...template,
            ...patch,
            roleKey: patch.roleKey === undefined ? template.roleKey : normalizeTemplateRoleKey(patch.roleKey),
            updatedAt: new Date().toISOString()
          }
        : template
    )
  }));
}

function nextRoleTemplateKey(templates: TopicMemberRoleReportTemplate[]): string {
  let index = templates.length + 1;
  let key = `role-${index}`;
  const existing = new Set(templates.map((template) => template.roleKey));
  while (existing.has(key)) {
    index += 1;
    key = `role-${index}`;
  }
  return key;
}
```

- [ ] **Step 7: Add i18n keys**

Add these English keys to `Merge-Portal/src/i18n.ts`:

```ts
"admin.contributors.templateRole": "Template role",
"admin.memberTemplateRole.aria": "Contributor template role",
"admin.template.family.title": "Topic report template family",
"admin.template.family.description": "Configure the PIC output template, the merge prompt, and member role templates. Member inputs do not need to share the PIC output structure.",
"admin.template.picOutput.upload.aria": "Import PIC output template file",
"admin.template.picOutput.sourceFile": "PIC output imported: {name}",
"admin.template.picOutput.raw": "PIC Output Template document text",
"admin.template.picOutput.markdown": "PIC Output Template Markdown",
"admin.template.picOutput.prompt": "PIC Output Template prompt",
"admin.template.mergePrompt": "PIC Merge Prompt",
"admin.template.roleTemplates.title": "Member Role Templates",
"admin.template.roleTemplates.description": "Assign these by workstream or role. SPA members use the canonical template resolved from their route key.",
"admin.template.roleTemplates.add": "Add role template",
"admin.template.roleTemplates.key": "Role template key",
"admin.template.roleTemplates.label": "Role template label",
"admin.template.roleTemplates.markdown": "Role template Markdown"
```

Add equivalent Chinese and Indonesian translations in the same language blocks.

- [ ] **Step 8: Run the UI test**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/App.test.tsx -t "configures a Topic report template family"
```

Expected: PASS.

- [ ] **Step 9: Commit UI work**

Run:

```bash
git add Merge-Portal/src/App.tsx Merge-Portal/src/i18n.ts Merge-Portal/src/App.test.tsx
git commit -m "feat: configure topic report template families"
```

Expected: commit succeeds.

## Task 5: SPA Drafts From Canonical Member Role Template

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/core/reports.ts`
- Modify: `src/core/reports.test.ts`
- Modify: `src/renderer/features/topics/topic-workspace.tsx`

- [ ] **Step 1: Write the failing report draft test**

Add this test to `src/core/reports.test.ts`:

```ts
it("builds a member draft from a Portal canonical member role template", () => {
  const draft = buildWeeklyDraft(
    {
      weekStart: "2026-05-11",
      portalMemberTemplate: {
        role_key: "data",
        label: "Data",
        markdown: "# Data Update\n## Metrics\n## Evidence\n## Risks",
        source: "topic_template_family"
      }
    },
    [
      entry({ id: "1", type: "evidence", summary: "Payment success rate recovered", project: "Payment" }),
      entry({ id: "2", type: "risk", summary: "Risk data missing for BR", project: "Payment" })
    ]
  );

  expect(draft.title).toBe("Data 2026-05-11");
  expect(draft.draft_markdown).toContain("# Data (2026-05-11 - 2026-05-17)");
  expect(draft.draft_markdown).toContain("## Metrics");
  expect(draft.draft_markdown).toContain("## Evidence");
  expect(draft.draft_markdown).toContain("Payment success rate recovered");
  expect(draft.draft_markdown).toContain("## Risks");
  expect(draft.draft_markdown).toContain("Risk data missing for BR");
});
```

- [ ] **Step 2: Run the report test and verify it fails**

Run:

```bash
npx vitest run src/core/reports.test.ts -t "Portal canonical member role template"
```

Expected: FAIL because `portalMemberTemplate` is not part of `WeeklyDraftInput`.

- [ ] **Step 3: Add SPA input contract**

Modify `src/shared/types.ts`:

```ts
export interface PortalMemberReportTemplateInput {
  role_key: string;
  label: string;
  markdown: string;
  source: "topic_template_family" | "legacy_pic_output_only";
}

export interface WeeklyDraftInput {
  weekStart?: string;
  knowledgeFrom?: string;
  knowledgeTo?: string;
  projects?: string[];
  topics?: string[];
  template_id?: string;
  portalMemberTemplate?: PortalMemberReportTemplateInput;
}
```

- [ ] **Step 4: Convert Portal markdown into a temporary WeeklyTemplate**

Modify `src/core/reports.ts`:

```ts
import { normalizeWeeklyTemplateFormat, parseWeeklyTemplateImport } from "./weekly";
```

At the start of `buildWeeklyDraft`, before loading `template` logic:

```ts
  if (input.portalMemberTemplate?.markdown.trim()) {
    const parsed = parseWeeklyTemplateImport({
      source_type: "markdown",
      name: input.portalMemberTemplate.label,
      content: input.portalMemberTemplate.markdown
    });
    return buildTemplatedWeeklyDraft(
      input,
      entries,
      {
        id: `portal-${input.portalMemberTemplate.role_key}`,
        created_at: new Date(0).toISOString(),
        updated_at: new Date(0).toISOString(),
        name: input.portalMemberTemplate.label,
        description: `Portal canonical member role template: ${input.portalMemberTemplate.role_key}`,
        source_type: "markdown",
        raw_content: input.portalMemberTemplate.markdown,
        spa_format: normalizeWeeklyTemplateFormat(parsed.spa_format, input.portalMemberTemplate.label),
        parse_status: "parsed",
        parse_notes: "Resolved from Merge Portal route-key metadata.",
        status: "active"
      },
      weekStart,
      weekEnd,
      sourceIds
    );
  }
```

- [ ] **Step 5: Show canonical source in SPA Topic Reports**

In `src/renderer/features/topics/topic-workspace.tsx`, derive the first enabled route template:

```ts
const portalTemplateBinding = topicKeys
  .map((key) => key.portal_topic_meta?.report_template_binding)
  .find((binding) => binding?.member_role_template_markdown);
```

When calling `createWeeklyDraft`, pass:

```ts
portalMemberTemplate: portalTemplateBinding?.member_role_template_markdown
  ? {
      role_key: portalTemplateBinding.member_role_template_key ?? "member",
      label: portalTemplateBinding.member_role_template_label ?? "Member",
      markdown: portalTemplateBinding.member_role_template_markdown,
      source: portalTemplateBinding.source === "legacy_pic_output_only" ? "legacy_pic_output_only" : "topic_template_family"
    }
  : undefined,
template_id: portalTemplateBinding?.member_role_template_markdown ? undefined : selectedTemplateId
```

Add visible copy near the template selector:

```tsx
{portalTemplateBinding?.member_role_template_markdown ? (
  <div className="info-banner">
    Portal canonical template: {portalTemplateBinding.member_role_template_label ?? portalTemplateBinding.member_role_template_key ?? "Member"}
  </div>
) : null}
```

- [ ] **Step 6: Persist route metadata if the current ProjectTopicKey shape lacks it**

If `ProjectTopicKey` does not contain `portal_topic_meta`, add it to `src/shared/types.ts`:

```ts
export interface ProjectTopicKey {
  id: string;
  project_id: string;
  project_name?: string;
  key: string;
  label: string;
  kind: ProjectTopicKeyKind;
  match_type: ProjectTopicKeyMatchType;
  enabled: boolean;
  merge_trigger: boolean;
  merge_target_key?: string;
  push_route_key?: string;
  portal_topic_meta?: MergePortalTopicMeta;
  created_at: string;
  updated_at: string;
}
```

Then add `portal_topic_meta_json` persistence in `src/core/db/helpers.ts` and `src/core/db.ts` by following the existing JSON-column pattern used for arrays such as `project_names` and `source_entry_ids`.

- [ ] **Step 7: Run SPA draft tests**

Run:

```bash
npx vitest run src/core/reports.test.ts
```

Expected: PASS.

- [ ] **Step 8: Commit SPA canonical template work**

Run:

```bash
git add src/shared/types.ts src/core/reports.ts src/core/reports.test.ts src/renderer/features/topics/topic-workspace.tsx src/core/db.ts src/core/db/helpers.ts
git commit -m "feat: draft SPA reports from portal member templates"
```

Expected: commit succeeds. If persistence was not needed, omit `src/core/db.ts` and `src/core/db/helpers.ts` from the `git add` command.

## Task 6: AI Merge Context Without Visible Field Mapping

**Files:**
- Create: `Merge-Portal/src/topic-merge.ts`
- Create: `Merge-Portal/src/topic-merge.test.ts`
- Modify: `Merge-Portal/src/App.tsx`

- [ ] **Step 1: Write the failing merge-context test**

Create `Merge-Portal/src/topic-merge.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildTopicMergeContext } from "./topic-merge";
import { createDefaultTopicReportTemplateFamily } from "./topic-model";
import type { Push, TopicContributor } from "./types";

const contributors: TopicContributor[] = [
  {
    id: "mem-data",
    key: "data",
    name: "Data",
    role: "member",
    templateRoleKey: "data",
    active: true
  },
  {
    id: "mem-backend",
    key: "backend",
    name: "Backend",
    role: "member",
    templateRoleKey: "backend",
    active: true
  }
];

const pushes: Push[] = [
  {
    id: "push-data",
    topicKey: "payment",
    sourceKind: "member",
    sourceMemberKey: "data",
    sourceDisplayName: "Data",
    routeKey: "merge-t-payment-payment-data",
    lane: "report",
    title: "Data report",
    body: "Payment success rate recovered.",
    provenanceChain: [],
    createdAt: "2026-05-26T00:00:00.000Z",
    status: "open"
  }
];

describe("Topic merge context", () => {
  it("assembles PIC output, merge prompt, member role templates, pushes, and warnings", () => {
    const family = createDefaultTopicReportTemplateFamily({ topicName: "Payment" });
    const context = buildTopicMergeContext({
      topicKey: "payment",
      family,
      contributors,
      pushes
    });

    expect(context.systemPrompt).toContain("skill.topic_report_merge");
    expect(context.systemPrompt).toContain("PIC Output Template");
    expect(context.systemPrompt).toContain("Member Role Templates");
    expect(context.sourceBlocks).toContain("Data report");
    expect(context.warnings).toContain("No report push found for contributor Backend.");
    expect(context.visibleMappingTable).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test and verify it fails**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-merge.test.ts
```

Expected: FAIL because `Merge-Portal/src/topic-merge.ts` does not exist.

- [ ] **Step 3: Add merge context helper**

Create `Merge-Portal/src/topic-merge.ts`:

```ts
import type { Push, TopicContributor, TopicReportTemplateFamily } from "./types";

export type TopicMergeContextInput = {
  topicKey: string;
  family: TopicReportTemplateFamily;
  contributors: TopicContributor[];
  pushes: Push[];
};

export type TopicMergeContext = {
  systemPrompt: string;
  sourceBlocks: string;
  warnings: string[];
  visibleMappingTable: false;
};

export function buildTopicMergeContext(input: TopicMergeContextInput): TopicMergeContext {
  const reportPushes = input.pushes.filter((push) => push.topicKey === input.topicKey && push.lane === "report");
  const warnings: string[] = [];
  const sourceBlocks = reportPushes
    .map((push) =>
      [
        `## Contributor: ${push.sourceDisplayName}`,
        `- Push id: ${push.id}`,
        `- Route key: ${push.routeKey}`,
        `- Created at: ${push.createdAt}`,
        "",
        push.body.trim() || push.title
      ].join("\n")
    )
    .join("\n\n");

  for (const contributor of input.contributors.filter((item) => item.active && item.role !== "pic")) {
    if (!reportPushes.some((push) => push.sourceMemberKey === contributor.key)) {
      warnings.push(`No report push found for contributor ${contributor.name}.`);
    }
  }
  if (!input.family.picOutput.markdown.trim()) warnings.push("PIC output template is empty.");
  if (!input.family.picMergePrompt.trim()) warnings.push("PIC merge prompt is empty; default merge behavior will be used.");

  return {
    visibleMappingTable: false,
    warnings,
    sourceBlocks,
    systemPrompt: [
      `AI Merge Skill: ${input.family.aiMergeSkillId}`,
      "",
      "PIC Output Template:",
      input.family.picOutput.markdown,
      "",
      "PIC Merge Prompt:",
      input.family.picMergePrompt || "Use default AI merge rules.",
      "",
      "Member Role Templates:",
      ...input.family.memberRoleTemplates.map((template) =>
        [`### ${template.label} (${template.roleKey})`, template.markdown].join("\n")
      )
    ].join("\n")
  };
}
```

- [ ] **Step 4: Surface warnings in Merge Portal draft area**

In `Merge-Portal/src/App.tsx`, where compiled report draft context is rendered, derive:

```ts
const mergeContext = selectedTopicGroup
  ? buildTopicMergeContext({
      topicKey: selectedTopicGroup.key,
      family: getTopicReportTemplateFamily(selectedTopicGroup),
      contributors: selectedTopicGroup.contributors,
      pushes: portalPushes
    })
  : undefined;
```

Render warnings:

```tsx
{mergeContext?.warnings.length ? (
  <div className="auth-notice warning" role="alert">
    {mergeContext.warnings.join(" ")}
  </div>
) : null}
```

- [ ] **Step 5: Run merge context tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-merge.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit merge context work**

Run:

```bash
git add Merge-Portal/src/topic-merge.ts Merge-Portal/src/topic-merge.test.ts Merge-Portal/src/App.tsx
git commit -m "feat: assemble topic report merge context"
```

Expected: commit succeeds.

## Task 7: Product Docs And E2E Test Plan

**Files:**
- Modify: `test-plans/2026-05-26-e2e-user-story-cases.md`
- Modify: `test-plans/playwright/e2e-user-story-walkthrough.mjs`
- Modify: `prd/requirements.md`
- Modify: `prd/change-log.md`

- [ ] **Step 1: Add user-story acceptance cases**

Append these cases to `test-plans/2026-05-26-e2e-user-story-cases.md`:

```md
### Story: PIC Configures Topic Template Family

Given a PIC opens Topic Setup in Merge Portal
When they import a PIC Output Template, edit PIC Merge Prompt, create a `data` Member Role Template, and assign a contributor to `data`
Then the Topic stores a template family with no visible field-mapping table
And the contributor route preview resolves the `data` member role template.

### Story: SPA Member Uses Portal Canonical Template

Given a SPA user pairs a Merge Portal route key
And the route metadata includes a member role template
When the user generates a Topic report draft in SPA
Then the generated draft follows the member role template sections
And SPA labels the template source as Portal canonical
And SPA does not offer local structural editing for that canonical template.

### Story: PIC Merge Prompt Controls AI Merge Context

Given a Topic has different member role templates
And the PIC has edited the PIC Merge Prompt
When Merge Portal assembles the merge context
Then the context contains the PIC Output Template, PIC Merge Prompt, member role templates, report pushes, and provenance
And missing contributors create warnings instead of silent merge loss.
```

- [ ] **Step 2: Add Playwright walkthrough coverage**

In `test-plans/playwright/e2e-user-story-walkthrough.mjs`, add a case that:

```js
await page.getByRole("button", { name: "Configure Topic" }).click();
await page.getByRole("button", { name: "New Topic in Domain" }).click();
await page.getByLabel("PIC Merge Prompt").fill("Summarize risk evidence first.");
await page.getByRole("button", { name: "Add role template" }).click();
await page.getByLabel("Role template key").fill("data");
await page.getByLabel("Role template label").fill("Data");
await page.getByLabel("Role template Markdown").fill("# Data Update\n## Metrics\n## Evidence");
await expect(page.getByText("Member Role Templates")).toBeVisible();
```

Store only the human-readable report. Keep screenshots, raw JSON, service logs, and browser traces under ignored `test-plans/runs/assets-*` folders.

- [ ] **Step 3: Update PRD change log after implementation**

Add to `prd/change-log.md`:

```md
- 2026-05-26: Implemented Topic report template families. Merge Portal can configure PIC Output Template, PIC Merge Prompt, Member Role Templates, and contributor template binding; SPA can draft from the Portal canonical member template resolved through route metadata.
```

- [ ] **Step 4: Run documentation checks**

Run:

```bash
rg -n "TB""D|TO""DO|FIX""ME|place""holder|later ""maybe|un""clear" docs/superpowers/plans/2026-05-26-topic-report-template-system.md test-plans/2026-05-26-e2e-user-story-cases.md prd/requirements.md prd/change-log.md
git diff --check -- docs/superpowers/plans/2026-05-26-topic-report-template-system.md test-plans/2026-05-26-e2e-user-story-cases.md prd/requirements.md prd/change-log.md
```

Expected: no matches from the new plan or new test-plan sections, and no whitespace errors.

- [ ] **Step 5: Commit docs and E2E plan**

Run:

```bash
git add test-plans/2026-05-26-e2e-user-story-cases.md test-plans/playwright/e2e-user-story-walkthrough.mjs prd/requirements.md prd/change-log.md
git commit -m "test: cover topic report template family stories"
```

Expected: commit succeeds.

## Task 8: Full Verification

**Files:**
- No source edits unless verification exposes a regression.

- [ ] **Step 1: Run focused unit tests**

Run:

```bash
npm run test:merge-portal -- Merge-Portal/src/topic-model.test.ts Merge-Portal/src/topic-merge.test.ts Merge-Portal/src/api.test.ts Merge-Portal/src/App.test.tsx
npx vitest run src/core/reports.test.ts src/shared/merge-portal.test.ts
```

Expected: all focused tests pass.

- [ ] **Step 2: Run broader checks**

Run:

```bash
npm run test:merge-portal
npm run test:unit
npm run typecheck
```

Expected: all pass. If unrelated dirty work already has known failures, record the failing command, failing test name, and why it is unrelated before continuing.

- [ ] **Step 3: Run shell architecture guard**

Run:

```bash
npm run shell:guard
```

Expected: PASS, with no modifications to `src/electron/` or `scripts/run-spa-electron.cjs`.

- [ ] **Step 4: Run Playwright walkthrough**

Run the existing E2E walkthrough command used by this repo for `test-plans/playwright/e2e-user-story-walkthrough.mjs`.

Expected: human-readable report includes the new template-family story. Screenshots, logs, raw JSON, SQLite copies, and browser traces remain ignored or cleaned before commit.

- [ ] **Step 5: Final commit or integration handoff**

Run:

```bash
git status --short
```

Expected: only intentional source, docs, and test-plan changes remain. If the implementation branch is ready, merge according to the current branch workflow and keep unrelated dirty files untouched.

## Self-Review

- Spec coverage: This plan maps every approved requirement to tasks: PIC Output Template in Tasks 1, 2, and 4; Member Role Templates in Tasks 1, 2, 4, and 5; PIC Merge Prompt in Tasks 2, 4, and 6; no visible mapping table in Task 6; SPA canonical template source in Task 5; warnings for missing templates in Tasks 2 and 6.
- Type consistency: The shared route metadata uses snake_case because `MergePortalTopicMeta` is API payload shaped. Merge Portal internal helper return values use camelCase and are converted in `buildTopicMeta`.
- Risk controls: Legacy `reportTemplate` remains as fallback, route pairing remains the integration boundary, Electron shell files stay untouched, and generated test artifacts remain out of commits.
