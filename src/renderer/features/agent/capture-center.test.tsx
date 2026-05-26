import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CaptureCenterSummary } from "../../types";
import { CaptureCenter } from "./capture-center";

const summary: CaptureCenterSummary = {
  sources: [
    {
      id: "agent",
      name: "Agent Capture",
      roadmap_order: 1,
      input_mode: "push_first",
      default_route: "inbox_first",
      auto_compile: false,
      status: "ready",
      enabled: true,
      configured: true
    },
    {
      id: "seatalk",
      name: "SeaTalk",
      roadmap_order: 2,
      input_mode: "mixed",
      default_route: "digest_first",
      auto_compile: false,
      status: "setup",
      enabled: false,
      configured: false
    }
  ],
  recent_runs: []
};

describe("CaptureCenter", () => {
  it("renders source roadmap order without implying runtime priority", () => {
    render(<CaptureCenter initialSummary={summary} loadSummary={vi.fn()} createTestCapture={vi.fn()} />);

    expect(screen.getByText("Capture Center")).toBeTruthy();
    expect(screen.getByText("Build 1")).toBeTruthy();
    expect(screen.getByText("Agent Capture")).toBeTruthy();
    expect(screen.getByText("Build 2")).toBeTruthy();
    expect(screen.getByText("Roadmap order only, not runtime priority.")).toBeTruthy();
  });
});
