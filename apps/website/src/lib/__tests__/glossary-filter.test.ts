import { describe, expect, it } from "vitest";
import { filterTerms, groupByLetter, letterOf, type GlossaryTerm } from "../glossary-filter";

const t = (term: string, definition = "d"): GlossaryTerm => ({ term, definition, slug: term });
const terms = [
  t("Velocity", "Rate of change of displacement"),
  t("acceleration", "Rate of change of velocity"),
  t("Work done", "Force times distance moved"),
  t("2D motion"),
];

describe("filterTerms", () => {
  it("returns everything for a blank query", () => {
    expect(filterTerms(terms, "  ")).toBe(terms);
  });
  it("matches terms and definitions, ignoring case", () => {
    expect(filterTerms(terms, "VELOCITY").map((x) => x.term)).toEqual(["Velocity", "acceleration"]);
    expect(filterTerms(terms, "force distance").map((x) => x.term)).toEqual(["Work done"]);
  });
  it("returns nothing when no term matches", () => {
    expect(filterTerms(terms, "zzz")).toEqual([]);
  });
});

describe("groupByLetter", () => {
  it("sorts, groups and puts non-letters last", () => {
    expect(letterOf("2D motion")).toBe("#");
    const groups = groupByLetter(terms);
    expect(groups.map((g) => g.letter)).toEqual(["A", "V", "W", "#"]);
  });
});
