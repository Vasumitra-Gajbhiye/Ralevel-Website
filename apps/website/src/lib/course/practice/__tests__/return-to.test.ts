// FLOW-03 in the student experience audit: the way back from the notes to the
// question that sent a student there. What is kept is only a reference. The
// set on the device decides whether there is anything to go back to.
import { describe, expect, it } from "vitest";
import { lessonReturn, parseReturn, RETURN_MAX_AGE_MS, returnOffer, type ReturnTo } from "../return-to";
import type { PracticeSession, SessionItem } from "../session";

const LESSON = "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion";
const NOW = 1_800_000_000_000;
const to = (over: Partial<ReturnTo> = {}): ReturnTo => ({ session: "set-1", question: "p21-train-sign", href: `${LESSON}#negative-acceleration`, at: NOW - 1000, ...over });
const item = (id: string, over: Partial<SessionItem> = {}): SessionItem =>
  ({ ref: { id, revision: 1, order: [] }, section: "quantities", skill: "s", seen: "new", ...over }) as SessionItem;
const set = (over: Partial<PracticeSession> = {}): PracticeSession => ({
  id: "set-1",
  course: "cambridge/physics/9702/2025-2027",
  topics: ["2.1"],
  items: [item("p21-train-sign", { attempt: { correct: false } as SessionItem["attempt"], flagged: true }), item("q2"), item("q3"), item("q4"), item("q5")],
  index: 0,
  startedAt: NOW - 5000,
  updatedAt: NOW - 1000,
  ...over,
});

describe("the reference kept while a student reads", () => {
  it("is read back only when it is whole, recent and points at a course page on this site", () => {
    expect(parseReturn(JSON.stringify(to()), NOW)).toEqual(to());
    for (const bad of [
      null,
      "x",
      { ...to(), href: "https://example.com/learn/a/b/c/d/e/f" },
      { ...to(), href: "//example.com" },
      { ...to(), href: "/practice/session?id=1" },
      { ...to(), href: "javascript:alert(1)" },
      { ...to(), session: "a b" },
      { ...to(), session: "" },
      { ...to(), question: "<img>" },
      { ...to(), at: NOW - RETURN_MAX_AGE_MS - 1 },
      { ...to(), at: NOW + 60_000 },
      { ...to(), at: "now" },
    ]) {
      expect(parseReturn(JSON.stringify(bad), NOW), JSON.stringify(bad)).toBeNull();
    }
    expect(parseReturn("{not json", NOW)).toBeNull();
    expect(parseReturn(null, NOW)).toBeNull();
  });

  it("keeps nothing but the reference: no answer, no owner and no address of the student’s choosing", () => {
    const stored = { ...to(), answer: "b", owner: "user_1", next: "https://example.com" };
    expect(parseReturn(JSON.stringify(stored), NOW)).toEqual(to());
  });
});

describe("what the notes offer", () => {
  it("names the question the set is on, out of the questions the set started with", () => {
    expect(returnOffer(to(), [set()], LESSON)).toEqual({ href: "/practice/session?id=set-1", label: "Return to question 1 of 5", beside: "negative-acceleration" });
    expect(returnOffer(to({ question: "q3" }), [set({ index: 2 })], LESSON)?.label).toBe("Return to question 3 of 5");
  });

  it("counts an extra question after a miss as no numbered question, and never changes the five", () => {
    const withExtra = set({ items: [set().items[0], item("extra", { retryOf: "p21-train-sign" }), ...set().items.slice(1)], index: 1 });
    expect(returnOffer(to({ question: "extra" }), [withExtra], LESSON)?.label).toBe("Return to your question");
    expect(returnOffer(to(), [set({ items: withExtra.items, index: 2 })], LESSON)?.label).toBe("Return to question 2 of 5");
  });

  it("goes back to the results once the set is finished", () => {
    expect(returnOffer(to(), [set({ index: 5 })], LESSON)).toMatchObject({ href: "/practice/session?id=set-1", label: "Back to your results" });
  });

  it("offers nothing on another lesson, for a set that isn’t on this device, or for a question taken out", () => {
    expect(returnOffer(to(), [set()], "/learn/cambridge/as-level/physics/9702/kinematics/another-lesson")).toBeNull();
    expect(returnOffer(to(), [], LESSON)).toBeNull();
    expect(returnOffer(to(), [set({ id: "someone-elses" })], LESSON)).toBeNull();
    expect(returnOffer(to({ question: "not-in-the-set" }), [set()], LESSON)).toBeNull();
    expect(returnOffer(to(), [set({ items: [item("p21-train-sign", { withdrawn: true }), item("q2")] })], LESSON)).toBeNull();
    expect(returnOffer(null, [set()], LESSON)).toBeNull();
  });

  it("works for a lesson address with exam years or the quick view, and says where to show itself", () => {
    const href = `${LESSON}?syllabus=2025-2027#area-with-signs`;
    expect(parseReturn(JSON.stringify(to({ href })), NOW)?.href).toBe(href);
    expect(returnOffer(to({ href }), [set()], LESSON)?.beside).toBe("area-with-signs");
    expect(returnOffer(to({ href: LESSON }), [set()], LESSON)?.beside).toBeNull();
  });

  it("leaves the set untouched: it only reads it", () => {
    const before = set();
    const copy = structuredClone(before);
    returnOffer(to(), [before], LESSON);
    expect(before).toEqual(copy);
    expect(before.items[0].flagged).toBe(true);
  });
});

describe("the link from results back to the notes", () => {
  const lesson = { topicId: "2.1", title: "Equations of motion", href: LESSON, sections: { "motion-graphs": "Motion graphs" } };

  it("opens the section a set was about, and says its name", () => {
    expect(lessonReturn(lesson, "motion-graphs")).toEqual({ href: `${LESSON}#motion-graphs`, label: "Back to Motion graphs" });
  });

  it("names the lesson for a mixed set, or a section the lesson no longer has", () => {
    expect(lessonReturn(lesson, undefined)).toEqual({ href: LESSON, label: "Back to 2.1 Equations of motion" });
    expect(lessonReturn(lesson, "removed")).toEqual({ href: LESSON, label: "Back to 2.1 Equations of motion" });
  });
});
