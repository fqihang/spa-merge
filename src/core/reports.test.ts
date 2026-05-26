import { describe, expect, it } from "vitest";
import type { EntryType, MemoryEntry, Thread, WeeklyTemplate } from "../shared/types";
import { buildWeeklyDraft } from "./reports";

function entry(overrides: Partial<MemoryEntry> & { id: string; type: EntryType; summary: string }): MemoryEntry {
  return {
    id: overrides.id,
    created_at: "2026-05-17T00:00:00.000Z",
    updated_at: "2026-05-17T00:00:00.000Z",
    occurred_at: "2026-05-17T00:00:00.000Z",
    source: "test",
    raw_content: overrides.summary,
    summary: overrides.summary,
    project: overrides.project ?? "",
    type: overrides.type,
    status: overrides.status ?? "confirmed",
    confidence: overrides.confidence ?? 0.9,
    topics: overrides.topics ?? []
  };
}

function reportThread(overrides: Partial<Thread> = {}): Thread {
  return {
    id: overrides.id ?? "thread-1",
    created_at: overrides.created_at ?? "2026-05-26T00:00:00.000Z",
    updated_at: overrides.updated_at ?? "2026-05-26T00:00:00.000Z",
    lead_id: overrides.lead_id,
    type: overrides.type ?? "idea",
    title: overrides.title ?? "Capture supply layer",
    description: overrides.description ?? "Capture should become SPA's supply layer.",
    problem: overrides.problem ?? "",
    question: overrides.question ?? "",
    answer: overrides.answer ?? "",
    status: overrides.status ?? "open",
    meta: overrides.meta ?? {},
    knowledge_tags: overrides.knowledge_tags ?? [],
    classification_tags: overrides.classification_tags ?? ["Growth"]
  };
}

describe("weekly draft reports", () => {
  it("builds a non-templated weekly draft grouped by project and type", () => {
    const draft = buildWeeklyDraft(
      { weekStart: "2026-05-11" },
      [
        entry({ id: "1", type: "progress", summary: "Shipped checkout fix", project: "Checkout" }),
        entry({ id: "2", type: "risk", summary: "Refund risk needs decision", project: "Checkout" }),
        entry({ id: "3", type: "todo", summary: "Follow up next week", project: "Checkout" }),
        entry({ id: "4", type: "goodcase", summary: "Positive reusable case", project: "" })
      ]
    );

    expect(draft.week_start).toBe("2026-05-11");
    expect(draft.week_end).toBe("2026-05-17");
    expect(draft.title).toBe("Weekly 2026-05-11");
    expect(draft.source_entry_ids).toEqual(["1", "2", "3", "4"]);
    expect(draft.draft_markdown).toContain("## Checkout");
    expect(draft.draft_markdown).toContain("### 本周进展");
    expect(draft.draft_markdown).toContain("## Unassigned");
    expect(draft.draft_markdown).toContain("## 需要协同/决策");
    expect(draft.draft_markdown).toContain("Refund risk needs decision");
  });

  it("adds fallback guidance when material is sparse", () => {
    const draft = buildWeeklyDraft({ weekStart: "2026-05-11" }, [entry({ id: "1", type: "note", summary: "Small note" })]);

    expect(draft.draft_markdown).toContain("本周素材不足");
    expect(draft.draft_markdown).toContain("补充本周可对外表达的进展或结果。");
    expect(draft.draft_markdown).toContain("确认是否存在风险、阻塞或需要协同的事项。");
    expect(draft.draft_markdown).toContain("补充下周计划或明确的 follow-up。");
    expect(draft.draft_markdown).toContain("暂无明确证据或待补充素材。");
    expect(draft.draft_markdown).toContain("暂无明确需要协同或决策的事项。");
  });

  it("builds a templated weekly draft with highlights, required empty sections, optional empty sections, and grouped entries", () => {
    const template: WeeklyTemplate = {
      id: "tpl",
      created_at: "2026-05-17T00:00:00.000Z",
      updated_at: "2026-05-17T00:00:00.000Z",
      name: "Template Name",
      description: "",
      source_type: "manual",
      raw_content: "",
      parse_status: "parsed",
      parse_notes: "",
      status: "active",
      spa_format: {
        format_version: 1,
        title: "Team Template",
        sections: [
          { id: "h", title: "Highlights", kind: "highlights", prompt: "", required: true },
          { id: "p", title: "Progress", kind: "progress", prompt: "", required: true, entry_types: ["progress"] },
          { id: "r", title: "Risks", kind: "risk", prompt: "", required: true, entry_types: ["risk"] },
          { id: "o", title: "Optional", kind: "custom", prompt: "", required: false, entry_types: ["idea"] }
        ]
      }
    };

    const draft = buildWeeklyDraft(
      { weekStart: "2026-05-11" },
      [entry({ id: "1", type: "progress", summary: "Progress item", project: "Checkout" })],
      template
    );

    expect(draft.title).toBe("Team Template 2026-05-11");
    expect(draft.draft_markdown).toContain("# Team Template (2026-05-11 - 2026-05-17)");
    expect(draft.draft_markdown).toContain("## Highlights");
    expect(draft.draft_markdown).toContain("- [Checkout] Progress item");
    expect(draft.draft_markdown).toContain("## Risks");
    expect(draft.draft_markdown).toContain("- 待补充。");
    expect(draft.draft_markdown).toContain("## Optional");
    expect(draft.draft_markdown).toContain("- 暂无相关素材。");
    expect(draft.draft_markdown).toContain("## AI Review 建议");
  });

  it("includes selected topic signals and report focus notes in templated drafts", () => {
    const draft = buildWeeklyDraft(
      {
        weekStart: "2026-05-25",
        projects: ["Growth"],
        focus_notes: "Emphasize Capture as the product supply layer.",
        focus_notes_push_signal: true,
        source_thread_ids: ["thread-1"]
      },
      [],
      undefined,
      [reportThread()]
    );

    expect(draft.draft_markdown).toContain("Report focus notes");
    expect(draft.draft_markdown).toContain("Emphasize Capture as the product supply layer.");
    expect(draft.draft_markdown).toContain("[idea] Capture supply layer");
    expect(draft.source_thread_ids).toEqual(["thread-1"]);
    expect(draft.focus_notes_push_signal).toBe(true);
  });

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
});
