import { describe, expect, it } from "vitest";
import type { ActionRun } from "../../types";
import { deriveActionRunButtonState } from "./use-action-run-state";

function run(status: ActionRun["status"]): ActionRun {
  return {
    id: `run-${status}`,
    created_at: "2026-05-26T00:00:00.000Z",
    updated_at: "2026-05-26T00:00:00.000Z",
    action_key: "lead.compile",
    target_ref: "lead:one",
    agent_id: "inbox-compile-agent",
    runtime_id: "codex-cli",
    skill_ids: ["source-normalize"],
    status,
    execution_mode: "inline",
    trigger_source: "manual",
    input_summary: "",
    compact_trace: [],
    advanced_diagnostics: {}
  };
}

describe("deriveActionRunButtonState", () => {
  it("disables while starting or running", () => {
    expect(deriveActionRunButtonState(run("starting")).disabled).toBe(true);
    expect(deriveActionRunButtonState(run("running")).disabled).toBe(true);
  });

  it("offers retry copy after failure", () => {
    expect(deriveActionRunButtonState(run("failed")).label).toBe("Retry");
    expect(deriveActionRunButtonState(run("failed")).disabled).toBe(false);
  });

  it("falls back to the default label without an active run", () => {
    expect(deriveActionRunButtonState(undefined, "Run Triage")).toEqual({
      disabled: false,
      label: "Run Triage",
      spinning: false
    });
  });
});
