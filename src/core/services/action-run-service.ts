import type { ActionRun, ActionRunInput, ActionRunPatch } from "../../shared/types";
import type { MemoryStore } from "../db";

export class ActionRunService {
  constructor(private readonly store: MemoryStore) {}

  start(input: ActionRunInput): ActionRun {
    const run = this.store.createActionRun(input);
    return this.store.updateActionRun(run.id, {
      status: input.execution_mode === "task" ? "starting" : "running",
      started_at: new Date().toISOString()
    });
  }

  succeed(id: string, patch: Pick<ActionRunPatch, "result_ref" | "compact_trace" | "advanced_diagnostics"> = {}): ActionRun {
    return this.store.updateActionRun(id, {
      ...patch,
      status: "succeeded",
      completed_at: new Date().toISOString(),
      error: null
    });
  }

  fail(id: string, error: string, patch: Pick<ActionRunPatch, "compact_trace" | "advanced_diagnostics"> = {}): ActionRun {
    return this.store.updateActionRun(id, {
      ...patch,
      status: "failed",
      completed_at: new Date().toISOString(),
      error
    });
  }
}
