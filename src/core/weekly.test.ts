import { describe, expect, it } from "vitest";
import type { WeeklyTemplateSection, WeeklyTemplateSpaFormat } from "../shared/types";
import {
  createDefaultWeeklyTemplateFormat,
  inferTemplateEntryTypes,
  normalizeWeeklyTemplateFormat,
  parseWeeklyTemplateImport
} from "./weekly";

describe("weekly template parsing", () => {
  it("uses caller-provided AI parsed format when available", () => {
    const aiFormat: WeeklyTemplateSpaFormat = {
      format_version: 1,
      title: " AI Weekly ",
      sections: [{ id: " risks ", title: " Risks ", kind: "", prompt: " risk ", required: false, entry_types: ["risk", "bad" as never] }]
    };

    const result = parseWeeklyTemplateImport({
      source_type: "markdown",
      name: "Fallback",
      description: " desc ",
      filename: "weekly.md",
      content: "# ignored",
      ai_parsed_format: aiFormat
    });

    expect(result.name).toBe("Fallback");
    expect(result.description).toBe("desc");
    expect(result.source_filename).toBe("weekly.md");
    expect(result.parse_status).toBe("parsed");
    expect(result.parse_notes).toContain("AI parsed");
    expect(result.spa_format.title).toBe("AI Weekly");
    expect(result.spa_format.sections).toEqual([
      { id: "risks", title: "Risks", kind: "risk", prompt: "risk", required: false, entry_types: ["risk"] }
    ]);
  });

  it("returns needs_ai_parse for docx imports without extracted text", () => {
    const result = parseWeeklyTemplateImport({ source_type: "docx", filename: "Team Weekly.docx" });

    expect(result.name).toBe("Team Weekly");
    expect(result.raw_content).toBe("");
    expect(result.parse_status).toBe("needs_ai_parse");
    expect(result.spa_format.sections.map((section) => section.id)).toEqual(["highlights", "progress", "risks", "next"]);
  });

  it("returns failed for empty markdown imports", () => {
    const result = parseWeeklyTemplateImport({ source_type: "markdown", name: "Empty", content: " " });

    expect(result.name).toBe("Empty");
    expect(result.parse_status).toBe("failed");
    expect(result.parse_notes).toBe("Template import content is empty.");
  });

  it("parses markdown headings into normalized sections", () => {
    const result = parseWeeklyTemplateImport({
      source_type: "markdown",
      content: [
        "# Product Weekly",
        "",
        "## Progress Done",
        "List progress and decision.",
        "### 风险与阻塞",
        "Describe risk and gap.",
        "## Ideas",
        "idea opportunity"
      ].join("\n")
    });

    expect(result.name).toBe("Product Weekly");
    expect(result.parse_status).toBe("parsed");
    expect(result.parse_notes).toBe("Parsed from Markdown headings.");
    expect(result.spa_format.sections.map((section) => section.id)).toEqual(["progress-done-1", "风险与阻塞-2", "ideas-3"]);
    expect(result.spa_format.sections[0].entry_types).toEqual(["progress", "evidence", "goodcase", "decision"]);
    expect(result.spa_format.sections[1].kind).toBe("risk");
    expect(result.spa_format.sections[2].entry_types).toEqual(["idea"]);
  });

  it("normalizes empty or invalid section formats back to defaults", () => {
    const normalized = normalizeWeeklyTemplateFormat(
      {
        format_version: 1,
        title: " ",
        sections: [
          { id: "", title: " ", kind: "", prompt: "", required: true },
          { id: "Next Step", title: " 下周计划 ", kind: "", prompt: "todo", required: undefined as never, entry_types: ["todo"] }
        ]
      },
      "Fallback"
    );

    expect(normalized.title).toBe("Fallback");
    expect(normalized.sections).toHaveLength(1);
    expect(normalized.sections[0]).toMatchObject({ id: "next-step", title: "下周计划", kind: "todo", required: true });

    expect(normalizeWeeklyTemplateFormat({ format_version: 1, title: "", sections: [] }, "Default").sections).toHaveLength(4);
    expect(
      normalizeWeeklyTemplateFormat(
        { format_version: 1, title: "Fallback", sections: [{ id: "!!!", title: "Decision", kind: "", prompt: undefined as never, required: true }] },
        "Fallback"
      ).sections[0]
    ).toMatchObject({ id: "section", kind: "decision", prompt: "" });
  });

  it("infers entry types from explicit values and section text", () => {
    const explicit: WeeklyTemplateSection = { id: "x", title: "x", kind: "x", prompt: "x", required: true, entry_types: ["idea", "bad" as never] };
    expect(inferTemplateEntryTypes(explicit)).toEqual(["idea"]);

    expect(inferTemplateEntryTypes({ id: "n", title: "Other", kind: "custom", prompt: "补充 note", required: true })).toEqual(["note"]);
    expect(inferTemplateEntryTypes({ id: "e", title: "Evidence", kind: "learning", prompt: "case lesson 证据", required: true })).toEqual([
      "evidence",
      "goodcase",
      "badcase",
      "gap"
    ]);
    expect(inferTemplateEntryTypes({ id: "l", title: "案例复盘", kind: "", prompt: "", required: true })).toEqual(["evidence", "goodcase", "badcase", "gap"]);
    expect(inferTemplateEntryTypes({ id: "d", title: "关键决策", kind: "", prompt: "", required: true })).toEqual(["risk", "gap", "decision"]);
    expect(inferTemplateEntryTypes({ id: "z", title: "Misc", kind: "custom", prompt: "misc", required: true })).toEqual([]);
  });

  it("creates default template sections with expected title", () => {
    const format = createDefaultWeeklyTemplateFormat("My Weekly");

    expect(format.title).toBe("My Weekly");
    expect(format.sections.every((section) => section.required === true || section.id === "risks")).toBe(true);
  });
});
