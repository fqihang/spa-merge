import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, fromDateInputValue, startOfLocalDay, startOfLocalWeek, toDateInputValue, toIsoBoundary } from "./date";

describe("date helpers", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("finds the local Monday for weekdays and Sundays", () => {
    expect(toDateInputValue(startOfLocalWeek(new Date(2026, 4, 13)))).toBe("2026-05-11");
    expect(toDateInputValue(startOfLocalWeek(new Date(2026, 4, 17)))).toBe("2026-05-11");
    expect(toDateInputValue(startOfLocalWeek(new Date(2026, 4, 11)))).toBe("2026-05-11");
  });

  it("normalizes local days, adds days, and formats date inputs", () => {
    const date = new Date(2026, 0, 31, 23, 59, 10);

    expect(startOfLocalDay(date)).toEqual(new Date(2026, 0, 31));
    expect(toDateInputValue(addDays(date, 2))).toBe("2026-02-02");
    expect(toDateInputValue(new Date(2026, 8, 7))).toBe("2026-09-07");
  });

  it("parses valid date inputs and falls back to the current local week for invalid values", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 4, 17, 12));

    expect(fromDateInputValue("2026-02-03")).toEqual(new Date(2026, 1, 3));
    expect(toDateInputValue(fromDateInputValue())).toBe("2026-05-11");
    expect(toDateInputValue(fromDateInputValue("bad-input"))).toBe("2026-05-11");
    expect(toDateInputValue(fromDateInputValue("2026-00-10"))).toBe("2026-05-11");
  });

  it("returns ISO boundaries without changing the input instant", () => {
    const date = new Date("2026-05-17T08:00:00.000Z");

    expect(toIsoBoundary(date)).toBe("2026-05-17T08:00:00.000Z");
  });
});
