import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../seed", () => ({ connectRehearsal: async () => undefined }));

import { matchReports, toRow } from "../reports";

const A = "1a2b3c4d-0000-4000-8000-000000000001";
const B = "1a2b3c4d-0000-4000-8000-000000000002";
const C = "9f9f9f9f-0000-4000-8000-000000000003";

describe("the operator's list of reports", () => {
  it("shows where and when, and whether words were typed, never the words", () => {
    const row = toRow({ publicId: A, section: "motion-graphs", category: "typo", note: "A synthetic sentence", createdAt: new Date("2026-12-22T10:00:00Z") });
    expect(row).toEqual({ reference: "1a2b3c4d", id: A, section: "motion-graphs", question: null, category: "typo", hasNote: true, sent: "2026-12-22T10:00:00.000Z", status: "open" });
    expect(JSON.stringify(row)).not.toContain("synthetic");
    // There is nothing about the sender to show: the stored report has no such field.
    expect(Object.keys(row).sort()).toEqual(["category", "hasNote", "id", "question", "reference", "section", "sent", "status"]);
  });

  it("finds a report by its full ID or its reference, and refuses a reference that fits two", () => {
    const rows = [{ id: A }, { id: B }, { id: C }];
    expect(matchReports(rows, ["9f9f9f9f", A.toUpperCase()])).toEqual({ ids: [C, A], absent: [], unknown: [], ambiguous: [] });
    expect(matchReports(rows, ["1a2b3c4d"])).toEqual({ ids: [], absent: [], unknown: [], ambiguous: ["1a2b3c4d"] });
    expect(matchReports(rows, ["deadbeef", "9f9f", "", "ABCD-2345"])).toEqual({ ids: [], absent: [], unknown: ["deadbeef", "9f9f", "", "ABCD-2345"], ambiguous: [] });
    expect(matchReports(rows, [C, "9f9f9f9f"]).ids).toEqual([C]);
    // A full ID with no report is not an error: the browser lists a report it could not confirm as sent, and the others still go.
    const never = "0c0c0c0c-0000-4000-8000-000000000009";
    expect(matchReports(rows, [C, never.toUpperCase(), never])).toEqual({ ids: [C], absent: [never], unknown: [], ambiguous: [] });
  });
});
