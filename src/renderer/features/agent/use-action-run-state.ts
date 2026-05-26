import type { ActionRun } from "../../types";

export interface ActionRunButtonState {
  disabled: boolean;
  label: string;
  spinning: boolean;
}

export function deriveActionRunButtonState(run: ActionRun | undefined, defaultLabel = "Run"): ActionRunButtonState {
  if (!run) return { disabled: false, label: defaultLabel, spinning: false };
  if (run.status === "starting") return { disabled: true, label: "Starting", spinning: true };
  if (run.status === "running") return { disabled: true, label: "Running", spinning: true };
  if (run.status === "failed") return { disabled: false, label: "Retry", spinning: false };
  if (run.status === "cancelled") return { disabled: false, label: "Retry", spinning: false };
  return { disabled: false, label: defaultLabel, spinning: false };
}

export function findActiveActionRun(runs: ActionRun[], actionKey: string, targetRef: string): ActionRun | undefined {
  return runs.find((run) => run.action_key === actionKey && run.target_ref === targetRef);
}
