import { describe, expect, it } from "vitest";
import { REPORT_CATEGORIES, REPORT_LABELS, reportInputSchema } from "../reports";

const valid = {
  course: "cambridge/physics/9702/2025-2027",
  topicId: "2.1",
  section: "motion-graphs",
  revision: 1,
  view: "full",
  category: "typo",
  note: "  Sign is missing.  ",
};

describe("report input", () => {
  it("accepts a report and trims the note", () => {
    const parsed = reportInputSchema.parse(valid);
    expect(parsed.note).toBe("Sign is missing.");
    expect(reportInputSchema.parse({ ...valid, note: undefined }).note).toBe("");
  });

  it("labels every category", () => {
    expect(REPORT_CATEGORIES.every((c) => REPORT_LABELS[c])).toBe(true);
  });

  it("rejects an unknown category", () => {
    expect(reportInputSchema.safeParse({ ...valid, category: "rude" }).success).toBe(false);
  });

  it("rejects a bad section", () => {
    for (const section of ["Motion Graphs", "a--b", "", "x".repeat(65), "#motion"]) {
      expect(reportInputSchema.safeParse({ ...valid, section }).success).toBe(false);
    }
  });

  it("rejects unknown keys, including identity", () => {
    expect(reportInputSchema.safeParse({ ...valid, email: "a@b.c" }).success).toBe(false);
    expect(reportInputSchema.safeParse({ ...valid, userId: "1" }).success).toBe(false);
  });

  it("limits the note to 500 characters", () => {
    expect(reportInputSchema.safeParse({ ...valid, note: "a".repeat(500) }).success).toBe(true);
    expect(reportInputSchema.safeParse({ ...valid, note: "a".repeat(501) }).success).toBe(false);
  });
});
