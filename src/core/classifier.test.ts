import { describe, expect, it } from "vitest";
import type { EntryType } from "../shared/types";
import { classifyEntry, normalizeTopic } from "./classifier";

describe("classifier", () => {
  it("normalizes explicit project, topics, type, status, summary, and confidence", () => {
    const result = classifyEntry({
      content: "  项目: Checkout 完成 refund fix #Refund #AI  ".padEnd(130, "x"),
      project: " 项目: Checkout ",
      topics: [" Refund ", "#AI", "refund"],
      type: "progress",
      status: "confirmed"
    });

    expect(result.project).toBe("Checkout");
    expect(result.topics).toEqual(["Refund", "AI"]);
    expect(result.type).toBe("progress");
    expect(result.status).toBe("confirmed");
    expect(result.summary).toHaveLength(97);
    expect(result.summary.endsWith("...")).toBe(true);
    expect(result.confidence).toBe(0.96);
  });

  it("treats legacy Inbox project as unassigned raw note", () => {
    const result = classifyEntry({ content: "plain note", project: "Inbox" });

    expect(result.project).toBeUndefined();
    expect(result.topics).toEqual([]);
    expect(result.type).toBe("note");
    expect(result.status).toBe("raw");
    expect(result.confidence).toBe(0.38);
  });

  it("infers projects from common project notations", () => {
    expect(classifyEntry({ content: "project: Atlas\nprogress done" }).project).toBe("Atlas");
    expect(classifyEntry({ content: "[Search]\nrisk found" }).project).toBe("Search");
    expect(classifyEntry({ content: "关于 退款 方向 有新想法" }).project).toBe("退款");
  });

  it("infers hash and keyword topics with de-duplication and stable ordering", () => {
    const result = classifyEntry({
      content: "#AI #ai #周报 MCP Codex 知识库 办公助手 产品体验"
    });

    expect(result.topics).toEqual(["AI", "周报", "MCP", "Codex", "知识库", "办公助手", "产品体验"]);
    expect(result.status).toBe("triaged");
  });

  it.each<[EntryType, string]>([
    ["evidence", "reference webpage screenshot"],
    ["badcase", "badcase blocker problem"],
    ["goodcase", "goodcase work well"],
    ["risk", "risk concern dependency"],
    ["decision", "decision aligned"],
    ["todo", "todo follow up"],
    ["gap", "gap unknown open question"],
    ["idea", "idea proposal maybe"],
    ["progress", "progress finished"]
  ])("infers %s type from keywords", (type, content) => {
    expect(classifyEntry({ content }).type).toBe(type);
  });

  it("prefers explicit valid type/status and ignores invalid values", () => {
    expect(classifyEntry({ content: "risk", type: "todo", status: "used" }).type).toBe("todo");
    expect(classifyEntry({ content: "risk", type: "bad" as EntryType, status: "bad" as never }).type).toBe("risk");
    expect(classifyEntry({ content: "risk", status: "bad" as never }).status).toBe("raw");
  });

  it("normalizes individual topics", () => {
    expect(normalizeTopic("  #Product   Experience  ")).toBe("Product Experience");
    expect(normalizeTopic(`#${"x".repeat(80)}`)).toHaveLength(48);
  });
});
