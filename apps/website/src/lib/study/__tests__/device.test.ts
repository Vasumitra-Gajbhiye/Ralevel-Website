import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PRACTICE_EVENT,
  loadChecks,
  loadSeen,
  markSeen,
  loadSessions,
  newSession,
  recordAttempt,
  saveDraft,
  startSubmission,
  storeAll,
  type PracticeSession,
} from "@/lib/course/practice/session";
import { READ_EVENT, loadMarks } from "@/lib/course/read-marks";
import { READING_EVENT, loadReadings } from "@/lib/course/reading";
import { SAVED_EVENT, loadSaved } from "@/lib/course/saved";
import { SYNCED_EVENT, applySnapshot, mergeSet, overlay } from "../device";
import { enqueue } from "../outbox";
import { MAX_SETS, type Snapshot } from "../sync-types";
import { COURSE_ID, COURSE_KEY, fakeBrowser, pageOp, placeOp, readOp, reading, saveOp, saved } from "./helpers";

const item = (id: string) => ({ ref: { id, revision: 1 }, section: "quantities", skill: `skill-${id}`, seen: "new" as const });
const make = (ids = ["a", "b", "c"], id = "set1", at = 1000, extra: Partial<PracticeSession> = {}): PracticeSession => ({
  ...newSession({ id, course: COURSE_KEY, topics: ["2.1"] }, ids.map(item), at),
  ...extra,
});
const mark = (s: PracticeSession, id: string, correct: boolean, submission = `sub-${id}`, at = 2000) =>
  recordAttempt(s, id, { answer: { choice: correct ? "b" : "a" }, submission, feedback: { correct } }, at);
const get = (s: PracticeSession, id: string) => s.items.find((i) => i.ref.id === id)!;

const snapshot = (over: Partial<Snapshot> = {}): Snapshot => ({ sets: [], checks: {}, seen: {}, marks: {}, pages: {}, readings: {}, saved: [], ...over });

describe("mergeSet", () => {
  it("is whichever one exists when the other doesn't", () => {
    const only = make();
    expect(mergeSet(only, undefined)).toBe(only);
    expect(mergeSet(undefined, only)).toBe(only);
  });

  it("lets the account's answer stand over this device's", () => {
    const theirs = mark(make(), "a", true, "server-sub", 2000);
    const mine = mark(make(), "a", false, "local-sub", 2500);
    for (const winner of [{ ...theirs, updatedAt: 1 }, { ...theirs, updatedAt: 9000 }]) {
      const merged = mergeSet(winner, { ...mine, updatedAt: 5000 });
      expect(get(merged, "a").attempt).toMatchObject({ submission: "server-sub", correct: true });
    }
  });

  it("takes an answer from this device when the account has none for it", () => {
    const theirs = make();
    const mine = mark(make(), "b", false);
    const merged = mergeSet(theirs, mine);
    expect(get(merged, "b").attempt).toMatchObject({ submission: "sub-b", correct: false });
    expect(get(merged, "a").attempt).toBeUndefined();
  });

  it("keeps what was typed but not checked, and a submission sent but not confirmed", () => {
    const theirs = make();
    const mine = startSubmission(saveDraft(make(), "a", { choice: "c" }), "a", "pending-sub");
    const merged = mergeSet(theirs, mine);
    expect(get(merged, "a")).toMatchObject({ draft: { choice: "c" }, submission: "pending-sub" });
    // Even when the account's copy is the newer place.
    const newer = mergeSet({ ...theirs, updatedAt: 9000 }, { ...mine, updatedAt: 10 });
    expect(get(newer, "a")).toMatchObject({ draft: { choice: "c" }, submission: "pending-sub" });
  });

  it("drops a draft, a pending submission and a skip once the account has the answer", () => {
    const theirs = mark(make(), "a", true, "server-sub");
    const mine = startSubmission(saveDraft(make(["a", "b", "c"], "set1", 1000, { updatedAt: 5000 }), "a", { choice: "c" }), "a", "pending");
    const skipped = { ...mine, items: mine.items.map((i) => (i.ref.id === "a" ? { ...i, skipped: true } : i)) };
    const merged = mergeSet(theirs, skipped);
    expect(get(merged, "a")).not.toHaveProperty("draft");
    expect(get(merged, "a")).not.toHaveProperty("submission");
    expect(get(merged, "a")).not.toHaveProperty("skipped");
    expect(get(merged, "a").attempt?.submission).toBe("server-sub");
  });

  it("puts the student where the newer copy has them", () => {
    const theirs = { ...make(), index: 1, updatedAt: 2000 };
    const mine = { ...make(), index: 2, updatedAt: 3000 };
    expect(mergeSet(theirs, mine).index).toBe(2);
    expect(mergeSet({ ...theirs, updatedAt: 4000 }, mine).index).toBe(1);
    expect(mergeSet(mine, theirs).index).toBe(2);
  });

  it("takes the account's place when both are the same age", () => {
    const theirs = { ...make(), index: 1, updatedAt: 2000 };
    const mine = { ...make(), index: 2, updatedAt: 2000 };
    expect(mergeSet(theirs, mine).index).toBe(1);
  });

  it("uses the newer copy's questions and flags, but answers from both", () => {
    const theirs = mark({ ...make(["a", "b"]), updatedAt: 1000 }, "a", true);
    const mine = mark({ ...make(["a", "b", "c"]), updatedAt: 2000 }, "b", false);
    const merged = mergeSet(theirs, mine);
    expect(merged.items.map((i) => i.ref.id)).toEqual(["a", "b", "c"]);
    expect(get(merged, "a").attempt?.correct).toBe(true);
    expect(get(merged, "b").attempt?.correct).toBe(false);
    expect(get(merged, "c").attempt).toBeUndefined();
  });

  it("does not change either copy", () => {
    const theirs = mark(make(), "a", true);
    const mine = saveDraft(make(), "b", { choice: "d" });
    const copies = [JSON.stringify(theirs), JSON.stringify(mine)];
    mergeSet(theirs, mine);
    expect([JSON.stringify(theirs), JSON.stringify(mine)]).toEqual(copies);
  });

  it("is the same when merged again with the same copies", () => {
    const theirs = mark(make(), "a", true);
    const mine = saveDraft(make(), "b", { choice: "d" });
    const once = mergeSet(theirs, mine);
    expect(mergeSet(once, mine)).toEqual(once);
    expect(mergeSet(theirs, once)).toEqual(once);
  });
});

describe("overlay", () => {
  const marks = { [COURSE_ID]: { "2.1": 10, "2.2": 20 } };

  it("lets an unsent read win over the account", () => {
    expect(overlay(snapshot(), [readOp("2.3", true, 30)]).marks).toEqual({ [COURSE_ID]: { "2.3": 30 } });
    expect(overlay(snapshot({ marks }), [readOp("2.3", true, 30)]).marks[COURSE_ID]).toEqual({ "2.1": 10, "2.2": 20, "2.3": 30 });
  });

  it("lets an unsent unread win over the account", () => {
    expect(overlay(snapshot({ marks }), [readOp("2.1", false, 30)]).marks[COURSE_ID]).toEqual({ "2.2": 20 });
  });

  it("lets the last unsent change about a lesson decide", () => {
    expect(overlay(snapshot({ marks }), [readOp("2.1", false, 30), readOp("2.1", true, 40)]).marks[COURSE_ID]["2.1"]).toBe(40);
    expect(overlay(snapshot({ marks }), [readOp("2.1", true, 30), readOp("2.1", false, 40)]).marks[COURSE_ID]).toEqual({ "2.2": 20 });
  });

  it("ticks and unticks one page, leaving the account's others and its own copy alone", () => {
    const base = snapshot({ pages: { [COURSE_ID]: { "2.1": { one: 10, two: 20 } } } });
    expect(overlay(base, [pageOp("three", true, 30)]).pages[COURSE_ID]["2.1"]).toEqual({ one: 10, two: 20, three: 30 });
    expect(overlay(base, [pageOp("one", false, 30)]).pages[COURSE_ID]["2.1"]).toEqual({ two: 20 });
    expect(overlay(snapshot(), [pageOp("one", true, 30)]).pages).toEqual({ [COURSE_ID]: { "2.1": { one: 30 } } });
    expect(base.pages[COURSE_ID]["2.1"]).toEqual({ one: 10, two: 20 });
  });

  it("lets an unsent place replace the account's, or clear it", () => {
    const theirs = { [COURSE_ID]: reading({ at: 5 }) };
    const mine = reading({ at: 9, section: "Free fall" });
    expect(overlay(snapshot({ readings: theirs }), [placeOp(mine, 9)]).readings[COURSE_ID]).toEqual(mine);
    expect(overlay(snapshot({ readings: theirs }), [placeOp(null, 9)]).readings).toEqual({});
    expect(overlay(snapshot(), [placeOp(mine, 9)]).readings[COURSE_ID]).toEqual(mine);
  });

  it("lets an unsent save or unsave win over the account", () => {
    const old = saved({ section: "free-fall", at: 1 });
    expect(overlay(snapshot({ saved: [old] }), [saveOp(saved(), true, 9)]).saved.map((s) => s.section)).toEqual(["motion-graphs", "free-fall"]);
    expect(overlay(snapshot({ saved: [old] }), [saveOp(old, false, 9)]).saved).toEqual([]);
    expect(overlay(snapshot({ saved: [old] }), [saveOp(saved(), false, 9)]).saved).toEqual([old]);
  });

  it("saves a section once, newest first, however many times it was saved", () => {
    const twice = overlay(snapshot({ saved: [saved({ at: 1 })] }), [saveOp(saved({ at: 5 }), true, 5), saveOp(saved({ at: 6 }), true, 6)]);
    expect(twice.saved).toEqual([saved({ at: 6 })]);
  });

  it("does not mix up two editions of a section", () => {
    const other = saved({ course: "cambridge/physics/9702/2028-2030" });
    const result = overlay(snapshot({ saved: [other] }), [saveOp(saved(), false, 9)]);
    expect(result.saved).toEqual([other]);
  });

  it("leaves sets, checks and answers alone, and does not change what it was given", () => {
    const base = snapshot({ marks, saved: [saved()], readings: { [COURSE_ID]: reading() }, sets: [make()], seen: { "p21-a": 5 } });
    const copy = JSON.stringify(base);
    const result = overlay(base, [readOp("2.1", false, 9), placeOp(null, 9), saveOp(saved(), false, 9)]);
    expect(JSON.stringify(base)).toBe(copy);
    expect(result.sets).toBe(base.sets);
    expect(result.seen).toBe(base.seen);
    expect(result.checks).toBe(base.checks);
  });
});

describe("applySnapshot", () => {
  let browser: ReturnType<typeof fakeBrowser>;
  beforeEach(() => {
    browser = fakeBrowser();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("puts the account's copy on the device and tells the page", () => {
    const set = mark(make(["a", "b"], "set-1", 1000, { updatedAt: 3000 }), "a", true);
    applySnapshot(
      "u1",
      snapshot({
        sets: [set],
        checks: { "2.1#quantities": make(["a"], "check") },
        seen: { "p21-a": 5, "p21-b": 3 },
        marks: { [COURSE_ID]: { "2.1": 10 } },
        readings: { [COURSE_ID]: reading() },
        saved: [saved()],
      }),
    );
    expect(loadSessions("u1")).toEqual([set]);
    expect(Object.keys(loadChecks("u1"))).toEqual(["2.1#quantities"]);
    expect(loadSeen("u1")).toEqual(["p21-b", "p21-a"]);
    expect(loadMarks("u1")).toEqual({ [COURSE_ID]: { "2.1": 10 } });
    expect(loadReadings("u1")[COURSE_ID]).toEqual(reading());
    expect(loadSaved("u1")).toEqual([saved()]);
    expect(browser.events).toEqual(expect.arrayContaining([READ_EVENT, READING_EVENT, SAVED_EVENT, PRACTICE_EVENT, SYNCED_EVENT]));
  });

  it("never touches a guest's data or another student's", () => {
    storeAll("u2", { sets: [make(["a"], "theirs")], checks: {}, seen: { "p21-z": 1 } });
    browser.data.set("ralevel.practiceSets", JSON.stringify([make(["a"], "guest")]));
    applySnapshot("u1", snapshot({ sets: [make(["a"], "mine")], marks: { [COURSE_ID]: { "2.1": 10 } } }));
    expect(loadSessions(null).map((s) => s.id)).toEqual(["guest"]);
    expect(loadSessions("u2").map((s) => s.id)).toEqual(["theirs"]);
    expect(loadSeen("u2")).toEqual(["p21-z"]);
    expect(loadMarks(null)).toEqual({});
    expect(loadMarks("u2")).toEqual({});
    expect(browser.data.has("ralevel.lessonsRead")).toBe(false);
  });

  it("keeps unsent changes on top of the account's copy", () => {
    enqueue("u1", readOp("2.2", true, 50), saveOp(saved({ section: "free-fall" }), true, 50), placeOp(null, 50));
    applySnapshot("u1", snapshot({ marks: { [COURSE_ID]: { "2.1": 10 } }, readings: { [COURSE_ID]: reading() } }));
    expect(loadMarks("u1")).toEqual({ [COURSE_ID]: { "2.1": 10, "2.2": 50 } });
    expect(loadSaved("u1").map((s) => s.section)).toEqual(["free-fall"]);
    expect(loadReadings("u1")).toEqual({});
  });

  it("keeps a set the account doesn't have yet, because it is waiting to be sent", () => {
    const local = make(["a"], "unsent", 1000, { updatedAt: 9000 });
    storeAll("u1", { sets: [local], checks: {}, seen: {} });
    enqueue("u1", { type: "set", set: { ...local, items: local.items.map(({ attempt: _a, draft: _d, submission: _s, ...i }) => i) } });
    applySnapshot("u1", snapshot({ sets: [make(["a"], "theirs", 1000, { updatedAt: 2000 })] }));
    expect(loadSessions("u1").map((s) => s.id)).toEqual(["unsent", "theirs"]);
  });

  it("drops a set that was sent already and is gone from the account", () => {
    storeAll("u1", { sets: [make(["a"], "old")], checks: {}, seen: {} });
    applySnapshot("u1", snapshot({ sets: [] }));
    expect(loadSessions("u1")).toEqual([]);
  });

  it("merges a set both have, so this device's draft survives and the account's answer stands", () => {
    storeAll("u1", { sets: [saveDraft(make(["a", "b"], "same", 1000, { updatedAt: 1000 }), "b", { choice: "d" })], checks: {}, seen: {} });
    const theirs = mark(make(["a", "b"], "same", 1000, { updatedAt: 4000 }), "a", true, "server-sub");
    enqueue("u1", { type: "set", set: { id: "same" } as never });
    applySnapshot("u1", snapshot({ sets: [theirs] }));
    const [merged] = loadSessions("u1");
    expect(get(merged, "a").attempt?.submission).toBe("server-sub");
    expect(get(merged, "b").draft).toEqual({ choice: "d" });
  });

  it("merges checks inside lessons the same way", () => {
    storeAll("u1", { sets: [], checks: { "2.1#quantities": saveDraft(make(["a"], "check"), "a", { choice: "c" }) }, seen: {} });
    applySnapshot("u1", snapshot({ checks: { "2.1#quantities": make(["a"], "check", 1000, { updatedAt: 500 }) } }));
    expect(get(loadChecks("u1")["2.1#quantities"], "a").draft).toEqual({ choice: "c" });
  });

  it("counts answers still waiting to be saved as seen", () => {
    enqueue("u1", {
      type: "attempt",
      course: COURSE_KEY,
      submission: crypto.randomUUID(),
      set: "set-1",
      id: "p21-cyclist",
      revision: 1,
      answer: { text: "5", unit: "m/s" },
      hint: false,
      at: 9000,
    });
    applySnapshot("u1", snapshot({ seen: { "p21-cyclist": 100, "p21-swimmer": 50 } }));
    expect(loadSeen("u1")).toEqual(["p21-swimmer", "p21-cyclist"]);
    applySnapshot("u1", snapshot({ seen: { "p21-swimmer": 99999 } }));
    expect(loadSeen("u1")).toEqual(["p21-cyclist", "p21-swimmer"]);
  });

  it("keeps a question another tab has just answered, when the account's copy is older", () => {
    markSeen("u1", "p21-cyclist", 9000);
    applySnapshot("u1", snapshot({ seen: { "p21-cyclist": 100, "p21-swimmer": 500 } }));
    expect(loadSeen("u1")).toEqual(["p21-swimmer", "p21-cyclist"]);
  });

  it("keeps at most the newest sets the device holds", () => {
    const many = Array.from({ length: MAX_SETS + 5 }, (_, i) => make(["a"], `s${i}`, 1000, { updatedAt: i }));
    applySnapshot("u1", snapshot({ sets: many }));
    const kept = loadSessions("u1");
    expect(kept).toHaveLength(MAX_SETS);
    expect(kept[0].id).toBe(`s${MAX_SETS + 4}`);
  });

  it("does not throw when the browser refuses to store", () => {
    browser.state.throwOnSet = true;
    expect(() => applySnapshot("u1", snapshot({ sets: [make()], marks: { [COURSE_ID]: { "2.1": 1 } } }))).not.toThrow();
  });

  it("gives the same result when the same snapshot arrives twice", () => {
    const body = snapshot({ sets: [mark(make(), "a", true)], seen: { "p21-a": 5 }, marks: { [COURSE_ID]: { "2.1": 10 } }, saved: [saved()] });
    applySnapshot("u1", body);
    const first = [...browser.data.entries()].sort();
    applySnapshot("u1", body);
    expect([...browser.data.entries()].sort()).toEqual(first);
  });
});
