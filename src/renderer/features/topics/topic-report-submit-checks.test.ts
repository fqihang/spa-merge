import { describe, expect, it } from "vitest";
import { buildTopicReportSubmitChecks } from "./topic-report-submit-checks";

describe("topic report submit checks", () => {
  it("blocks submit when there are no selected signals and no focus notes", () => {
    const checks = buildTopicReportSubmitChecks({
      selected_signal_ids: [],
      focus_notes: "",
      focus_notes_push_signal: false,
      has_template: true,
      push_requested: false,
      has_push_route: false
    });

    expect(checks).toContainEqual(expect.objectContaining({ code: "empty_source_set", level: "blocking" }));
  });

  it("warns when pushing without route", () => {
    const checks = buildTopicReportSubmitChecks({
      selected_signal_ids: ["thread-1"],
      focus_notes: "",
      focus_notes_push_signal: false,
      has_template: true,
      push_requested: true,
      has_push_route: false
    });

    expect(checks).toContainEqual(expect.objectContaining({ code: "missing_push_route", level: "blocking" }));
  });

  it("warns when no template is available but allows local draft save", () => {
    const checks = buildTopicReportSubmitChecks({
      selected_signal_ids: ["thread-1"],
      focus_notes: "Focus",
      focus_notes_push_signal: false,
      has_template: false,
      push_requested: false,
      has_push_route: false
    });

    expect(checks).toContainEqual(expect.objectContaining({ code: "missing_template", level: "warning" }));
  });
});
