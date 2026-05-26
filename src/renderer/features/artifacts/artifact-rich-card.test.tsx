import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ArtifactRichBody } from "../../../shared/artifact-rich-body";
import { ArtifactRichCard } from "./artifact-rich-card";

const body: ArtifactRichBody = {
  version: 1,
  type: "badcase",
  title: "Checkout retry loop",
  sections: [
    {
      id: "situation",
      title: "Situation",
      body: "Retry loops after risk reject.\n\n<script>alert('x')</script>"
    }
  ],
  media: [
    {
      id: "img-1",
      kind: "image",
      url: "2026/05/26/retry.png",
      alt: "Retry screenshot",
      role: "evidence_visible"
    },
    {
      id: "img-2",
      kind: "image",
      url: "2026/05/26/source.png",
      alt: "Source screenshot",
      role: "source_collapsed"
    }
  ],
  topic_names: ["Checkout"],
  tags: ["risk"],
  reason: "Customer-facing failure with reusable lesson.",
  updated_at: "2026-05-26T09:00:00.000Z"
};

describe("ArtifactRichCard", () => {
  it("renders rich sections and visible evidence without injecting html", () => {
    const { container } = render(<ArtifactRichCard body={body} apiBase="http://localhost:37621" />);

    expect(screen.getByText("Checkout retry loop")).toBeTruthy();
    expect(screen.getByText("Situation")).toBeTruthy();
    expect(screen.getByText("<script>alert('x')</script>")).toBeTruthy();
    expect(container.querySelector("script")).toBeNull();
    expect(screen.getByRole("img", { name: "Retry screenshot" })).toBeTruthy();
    expect(screen.getByText("Source attachments")).toBeTruthy();
  });
});
