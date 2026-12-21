import { describe, expect, it } from "vitest";
import {
  compareSyllabusIds,
  courseKey,
  isYears,
  normalizeBoard,
  normalizeLevel,
  pathwayStages,
  pointKey,
  sortBySyllabusId,
  yearsInclude,
} from "../ids";

describe("syllabus order", () => {
  it("sorts 2.10 after 2.9 and chapter 10 after chapter 9", () => {
    const ids = ["10.1", "2.10", "1.4", "2.9", "9.3", "2.1", "2", "25.3", "12.1"];
    expect([...ids].sort(compareSyllabusIds)).toEqual([
      "1.4", "2", "2.1", "2.9", "2.10", "9.3", "10.1", "12.1", "25.3",
    ]);
    expect(compareSyllabusIds("2.1.9", "2.1.10")).toBeLessThan(0);
    expect(compareSyllabusIds("7.1", "7.1")).toBe(0);
  });

  it("keeps a stable, non-mutating sort for records", () => {
    const rows = [{ id: "10.1" }, { id: "2.1" }];
    expect(sortBySyllabusId(rows, (r) => r.id).map((r) => r.id)).toEqual(["2.1", "10.1"]);
    expect(rows[0].id).toBe("10.1");
  });

  it("falls back to a numeric-aware comparison for labelled IDs", () => {
    expect(compareSyllabusIds("P2", "P10")).toBeLessThan(0);
  });
});

describe("board and level mapping", () => {
  it("maps CAIE and Cambridge to the same route board", () => {
    for (const label of ["CAIE", "caie", "Cambridge", "cambridge", "CIE", "Cambridge International"]) {
      expect(normalizeBoard(label), label).toBe("cambridge");
    }
    expect(normalizeBoard("WJEC/Eduqas")).toBe("wjec");
  });

  it("refuses to guess between Edexcel syllabuses", () => {
    expect(normalizeBoard("Edexcel")).toBeNull();
    expect(normalizeBoard("edexcel-ial")).toBe("edexcel-ial");
    expect(normalizeBoard("unknown")).toBeNull();
  });

  it("maps AS, additional A Level and full A Level separately", () => {
    expect(normalizeLevel("AS")).toEqual({ kind: "stage", stage: "as" });
    expect(normalizeLevel("as-level")).toEqual({ kind: "stage", stage: "as" });
    expect(normalizeLevel("A2")).toEqual({ kind: "stage", stage: "a2" });
    expect(normalizeLevel("a-level")).toEqual({ kind: "pathway", pathway: "full" });
    expect(normalizeLevel("A Level")).toEqual({ kind: "pathway", pathway: "full" });
    expect(normalizeLevel("gcse")).toBeNull();
  });

  it("puts AS before additional content in the full pathway", () => {
    expect(pathwayStages("as")).toEqual(["as"]);
    expect(pathwayStages("a2")).toEqual(["a2"]);
    expect(pathwayStages("full")).toEqual(["as", "a2"]);
  });
});

describe("edition identity", () => {
  it("scopes the same point number to each edition", () => {
    const first = courseKey({ board: "cambridge", subject: "physics", code: "9702", years: "2025-2027" });
    const second = courseKey({ board: "cambridge", subject: "physics", code: "9702", years: "2028-2030" });
    expect(first).toBe("cambridge/physics/9702/2025-2027");
    expect(pointKey(first, "as", "2.1.3")).not.toBe(pointKey(second, "as", "2.1.3"));
  });

  it("validates exam-year spans", () => {
    expect(isYears("2025-2027")).toBe(true);
    expect(isYears("2027-2025")).toBe(false);
    expect(isYears("2025")).toBe(false);
    expect(isYears("2025-2027 ")).toBe(false);
    expect(yearsInclude("2025-2027", 2027)).toBe(true);
    expect(yearsInclude("2025-2027", 2028)).toBe(false);
  });
});
