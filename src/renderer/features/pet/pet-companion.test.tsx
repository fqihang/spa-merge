import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PetIcon } from "./pet-assets";

describe("PetIcon", () => {
  it("renders Assistant Boy and Assistant Girl labels", () => {
    render(
      <>
        <PetIcon persona="assistant_boy" />
        <PetIcon persona="assistant_girl" />
      </>
    );

    expect(screen.getByLabelText("Assistant Boy")).toBeTruthy();
    expect(screen.getByLabelText("Assistant Girl")).toBeTruthy();
  });
});
