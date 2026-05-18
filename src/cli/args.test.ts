import { describe, expect, it } from "vitest";
import { option, optionList, parseArgs } from "./args";

describe("cli args", () => {
  it("parses positionals, flags, repeated options, and last-value lookup", () => {
    const args = parseArgs([
      "--project",
      "SPA",
      "--topic",
      "alpha,beta",
      "--dry-run",
      "--topic",
      "gamma",
      "--project",
      "Override",
      "first",
      "second"
    ]);

    expect(args.positionals).toEqual(["first", "second"]);
    expect(args.options["dry-run"]).toEqual(["true"]);
    expect(option(args, "project")).toBe("Override");
    expect(option(args, "missing")).toBeUndefined();
    expect(optionList(args, "topic")).toEqual(["alpha", "beta", "gamma"]);
  });

  it("treats option followed by another option as a boolean flag and trims list values", () => {
    const args = parseArgs(["--verbose", "--topic", " one, ,two ", "--empty", ""]);

    expect(args.options.verbose).toEqual(["true"]);
    expect(optionList(args, "topic")).toEqual(["one", "two"]);
    expect(option(args, "empty")).toBe("true");
    expect(optionList(args, "empty")).toEqual(["true"]);
    expect(optionList(args, "missing")).toEqual([]);
  });
});
