// Student-experience audit FLOW-06: from Quick revision the short set on one
// section was behind the practice page's options. Its size and subject are now
// said before it starts, and never promise a question that isn't there.
import { describe, expect, it } from "vitest";
import { QUICK_SIZE, quickPractice } from "../quick";
import { newSession, recordAttempt, type PracticeSession } from "../session";
import { SET_SIZES } from "../pick";

const course = "cambridge/physics/9702/2025-2027";
const scope = { course, topic: "2.1", section: "motion-graphs" };
const ids = ["a", "b", "c", "d", "e"];
const params = (href: string) => Object.fromEntries(new URL(href, "http://x").searchParams);
const set = (section: string | undefined, answered = 1): PracticeSession => {
  let s = newSession(
    { id: "s1", course, topics: ["2.1"], section },
    ["a", "b", "c"].map((id) => ({ ref: { id, revision: 1 }, section: "motion-graphs", skill: "x", seen: "new" as const })),
    1000,
  );
  for (const id of ["a", "b", "c"].slice(0, answered)) s = { ...recordAttempt(s, id, { answer: { choice: "a" }, submission: id, feedback: { correct: true } }, 2000), index: s.index + 1 };
  return s;
};

describe("a short set from one section of Quick revision", () => {
  it("names its size, asks for that section and that size, and keeps the topic choice", () => {
    const offer = quickPractice(scope, ids, [], []);
    expect(offer).toMatchObject({ label: "Try 3 questions", setup: "/practice?course=cambridge-physics-9702&topic=2.1" });
    expect(offer.note).toBeUndefined();
    expect(params(offer.href)).toEqual({ course: "cambridge-physics-9702", topic: "2.1", section: "motion-graphs", count: "3", from: "lesson" });
    expect(SET_SIZES).toContain(QUICK_SIZE);
  });

  it("counts only what is new, and says when nothing is", () => {
    expect(quickPractice(scope, ids, ["a", "b", "c", "other"], [])).toMatchObject({ label: "Try 2 questions", note: "2 new to you on this section." });
    expect(quickPractice(scope, ids, ["a", "b", "c", "d"], []).label).toBe("Try 1 question");
    const again = quickPractice(scope, ids, ids, []);
    expect(again).toMatchObject({ label: "Repeat 3 questions", note: "You’ve answered all of these before." });
    expect(params(again.href).repeats).toBe("1");
    expect(quickPractice(scope, ["a"], ["a"], []).label).toBe("Repeat 1 question");
  });

  it("promises no number until the browser has been read, at the same address", () => {
    const before = quickPractice(scope, ids, null, []);
    expect(before.label).toBe("Try a short set");
    expect(before.href).toBe(quickPractice(scope, ids, [], []).href);
  });

  it("resumes a set already begun on exactly this section, and no other", () => {
    expect(quickPractice(scope, ids, ["a"], [set("motion-graphs")])).toMatchObject({ href: "/practice/session?id=s1", label: "Resume question 2 of 3" });
    for (const other of [set(undefined), set("quantities"), set("motion-graphs", 0), set("motion-graphs", 3)]) {
      expect(quickPractice(scope, ids, ["a"], [other]).label).toBe("Try 3 questions");
    }
  });

  it("keeps the exam years for a student who arrived with them", () => {
    const offer = quickPractice({ ...scope, explicitEdition: true }, ids, [], []);
    expect([params(offer.href).syllabus, params(offer.setup).syllabus]).toEqual(["2025-2027", "2025-2027"]);
  });
});
