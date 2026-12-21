import { describe, expect, it } from "vitest";
import { asking, fieldName, shownUnit } from "../findings";

describe("what a finding tells a teacher", () => {
  it("says where the problem is, in the editor's words", () => {
    expect(fieldName({ field: "solution.0.md", message: "Fix it." })).toBe("Worked solution, step 1: Fix it.");
    expect(fieldName({ field: "choices.1.reply", message: "Fix it." })).toBe("Choice B: Fix it.");
    expect(fieldName({ field: "choices.1.reply", message: "Choice B needs a reply." })).toBe("Choice B needs a reply.");
    expect(fieldName({ message: "Fix it." })).toBe("Fix it.");
  });

  it("reads the unit after a shown number", () => {
    expect(shownUnit(String.raw`$5.0\ \text{m s}^{-1}$`)).toBe("m/s");
    expect(shownUnit(String.raw`$-20\ \text{m s}^{-2}$`)).toBe("m/s2");
    expect(shownUnit(String.raw`$13\ \text{m}$`)).toBe("m");
    expect(shownUnit("5 m to the left")).toBeNull();
    expect(shownUnit("It stops")).toBeNull();
  });

  it("finds the sentence that asks", () => {
    expect(asking("A car has constant acceleration for 4.0 s. What is its displacement after 4.0 s?")).toBe("What is its displacement after 4.0 s?");
    expect(asking("Find the distance.")).toBe("Find the distance.");
  });
});
