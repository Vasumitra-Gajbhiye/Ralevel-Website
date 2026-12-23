import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHECKS_KEY,
  PRACTICE_EVENT,
  SEEN_KEY,
  SESSIONS_KEY,
  addRetry,
  finished,
  goNext,
  goTo,
  loadCheck,
  loadSeen,
  loadSession,
  loadSessions,
  markSeen,
  newSession,
  openHint,
  parseChecks,
  parseSeen,
  parseSessions,
  questionNumber,
  rebase,
  recordAttempt,
  results,
  saveDraft,
  setItems,
  skip,
  startSubmission,
  storeCheck,
  storeSession,
  toggleFlag,
  unfinished,
  withdraw,
  type PracticeSession,
} from "../session";
import type { SetResponse } from "../types";

const item = (id: string, extra: Partial<SetResponse["items"][number]> = {}): SetResponse["items"][number] => ({
  ref: { id, revision: 1 },
  section: "quantities",
  skill: `skill-${id}`,
  seen: "new",
  ...extra,
});
const make = (ids: string[] = ["a", "b", "c"], id = "set1", extra: Partial<PracticeSession> = {}) => ({
  ...newSession({ id, course: "cambridge/physics/9702/2025-2027", topics: ["2.1"] }, ids.map((x) => item(x)), 1000),
  ...extra,
});
const feedback = (correct: boolean, misconception?: string) => ({ correct, ...(misconception && { misconception: { id: misconception, label: "l" } }) });
const answer = (s: PracticeSession, id: string, correct: boolean, misconception?: string, sub = `sub-${id}`) =>
  recordAttempt(s, id, { answer: { choice: "a" }, submission: sub, feedback: feedback(correct, misconception) }, 2000);
const get = (s: PracticeSession, id: string) => s.items.find((i) => i.ref.id === id)!;

describe("marking an answer", () => {
  it("records the first marked answer, once", () => {
    const once = answer(make(), "a", true);
    expect(get(once, "a").attempt).toMatchObject({ submission: "sub-a", correct: true, hint: false, at: 2000 });
    const twice = recordAttempt(once, "a", { answer: { choice: "b" }, submission: "other", feedback: feedback(false) }, 3000);
    expect(twice).toBe(once);
    expect(results(twice)).toMatchObject({ attempted: 1, correct: 1 });
  });

  it("leaves the first outcome alone when a second submission arrives", () => {
    const wrong = answer(make(), "a", false, "mix");
    const later = answer(wrong, "a", true, undefined, "sub-2");
    expect(get(later, "a").attempt).toMatchObject({ correct: false, submission: "sub-a", misconception: "mix" });
  });

  it("ignores an answer for an unknown or withdrawn question", () => {
    const s = make();
    expect(answer(s, "zzz", true)).toEqual(s);
    expect(get(answer(withdraw(s, ["a"]), "a", true), "a").attempt).toBeUndefined();
  });

  it("clears what was typed, and keeps whether the hint was open first", () => {
    const s = openHint(saveDraft(startSubmission(make(), "a", "s1"), "a", { choice: "c" }), "a");
    const done = answer(s, "a", true);
    expect(get(done, "a")).toMatchObject({ draft: undefined, submission: undefined, attempt: { hint: true } });
  });

  it("ignores a changed draft or a hint once marked", () => {
    const done = answer(make(), "a", true);
    expect(saveDraft(done, "a", { choice: "d" })).toBe(done);
    expect(openHint(done, "a")).toBe(done);
    expect(get(done, "a").hint).toBeUndefined();
  });
});

describe("a draft and its submission", () => {
  it("saving a draft clears the submission, because a changed answer is a new one", () => {
    const sent = startSubmission(make(), "a", "s1");
    const edited = saveDraft(sent, "a", { choice: "b" });
    expect(get(edited, "a")).toMatchObject({ draft: { choice: "b" }, submission: undefined });
    expect(get(startSubmission(edited, "a", "s2"), "a").submission).toBe("s2");
  });

  it("keeps the first submission ID, so a retry after a failure is the same one", () => {
    const first = startSubmission(make(), "a", "s1");
    expect(get(startSubmission(first, "a", "s2"), "a").submission).toBe("s1");
  });

  it("changes nothing for an unknown question", () => {
    const s = make();
    expect(saveDraft(s, "zzz", { text: "1" })).toEqual(s);
    expect(startSubmission(s, "zzz", "x")).toEqual(s);
  });
});

describe("moving through a set", () => {
  it("goNext goes to the next question still to answer, then to the results", () => {
    let s = make(["a", "b", "c", "d"]);
    s = answer(answer(s, "b", true), "c", false);
    expect(goNext(s).index).toBe(3);
    expect(finished(goNext(goNext(s)))).toBe(true);
    expect(goNext({ ...s, index: 4 }).index).toBe(4);
  });

  it("skips withdrawn and skipped questions too", () => {
    const s = withdraw(make(["a", "b", "c"]), ["b"]);
    expect(goNext(s).index).toBe(2);
  });

  it("skip marks the question showing as skipped and moves on", () => {
    const s = skip(make());
    expect(get(s, "a").skipped).toBe(true);
    expect(s.index).toBe(1);
    expect(skip(skip(skip(s)))).toMatchObject({ index: 3 });
  });

  it("skip on a question already marked only moves on", () => {
    const s = skip(answer(make(), "a", true));
    expect(get(s, "a")).toMatchObject({ skipped: undefined });
    expect(s.index).toBe(1);
  });

  it("goTo reopens a skipped question, but a marked one stays marked", () => {
    const skipped = skip(make());
    const back = goTo(skipped, "a");
    expect(back.index).toBe(0);
    expect(get(back, "a").skipped).toBeUndefined();
    const marked = goTo(answer(skipped, "b", true), "b");
    expect(marked.index).toBe(1);
    expect(get(marked, "b").attempt).toBeDefined();
    expect(goTo(skipped, "zzz")).toBe(skipped);
  });

  it("answering a skipped question counts it as answered, not skipped", () => {
    const s = answer(goTo(skip(make()), "a"), "a", true);
    expect(results(s)).toMatchObject({ attempted: 1, correct: 1 });
    expect(get(s, "a").skipped).toBeUndefined();
  });

  it("flags and unflags", () => {
    const flagged = toggleFlag(make(), "a");
    expect(get(flagged, "a").flagged).toBe(true);
    expect(get(toggleFlag(flagged, "a"), "a").flagged).toBeUndefined();
  });
});

describe("extra questions after a miss", () => {
  it("goes straight after the question it follows, and shows it next", () => {
    const s = addRetry(make(), "a", item("r1"));
    expect(s.items.map((i) => i.ref.id)).toEqual(["a", "r1", "b", "c"]);
    expect(get(s, "r1").retryOf).toBe("a");
    expect(s.index).toBe(1);
  });

  it("follows the original question, even for a retry of a retry", () => {
    const s = addRetry(addRetry(make(), "a", item("r1")), "r1", item("r2"));
    expect(get(s, "r2").retryOf).toBe("a");
    expect(s.items.map((i) => i.ref.id)).toEqual(["a", "r1", "r2", "b", "c"]);
  });

  // FLOW-04: Home and the dashboard both say "Resume question 3 of 5", so extras can't move the count.
  it("never changes which of its own questions a set is on", () => {
    const five = make(["a", "b", "c", "d", "e"]);
    expect(questionNumber(five)).toBe(1);
    const extra = addRetry(answer(five, "a", false), "a", item("r1"));
    expect(questionNumber(extra)).toBe(1);
    const third = goTo(answer(answer(extra, "r1", true), "b", true), "c");
    expect(questionNumber(third)).toBe(3);
    expect(setItems(third)).toHaveLength(5);
    expect(questionNumber({ ...third, index: third.items.length })).toBe(0);
  });

  it("won't add a question twice or after an unknown one", () => {
    const s = addRetry(make(), "a", item("r1"));
    expect(addRetry(s, "a", item("r1"))).toBe(s);
    expect(addRetry(s, "a", item("b"))).toBe(s);
    expect(addRetry(s, "zzz", item("r9"))).toBe(s);
  });
});

describe("results", () => {
  /** new: n1 hinted-correct, n2 wrong, n3 skipped, n4 unanswered; repeat r1 correct; retry t1 correct, t2 wrong. */
  const build = () => {
    let s = newSession(
      { id: "x", course: "c", topics: ["2.1"] },
      [item("n1"), item("n2"), item("n3"), item("n4"), item("r1", { seen: "repeat" }), item("n5")],
      0,
    );
    s = addRetry(s, "n2", item("t1"));
    s = addRetry(s, "n2", item("t2"));
    s = answer(openHint(s, "n1"), "n1", true);
    s = answer(s, "n2", false, "mix");
    s = answer(s, "r1", true);
    s = answer(s, "t1", true);
    s = answer(s, "t2", false);
    s = goTo(s, "n3");
    s = skip(s);
    return s;
  };

  it("keeps first tries, hints, repeats, retries and skips apart", () => {
    expect(results(build())).toMatchObject({
      correct: 1,
      attempted: 2,
      hinted: 1,
      skipped: 3,
      withdrawn: 0,
      repeats: { correct: 1, attempted: 1 },
      retries: { correct: 1, attempted: 2 },
    });
  });

  it("lists only the first-set misses, not retries", () => {
    expect(results(build()).missed.map((i) => i.ref.id)).toEqual(["n2"]);
  });

  it("counts a hinted answer as an attempt, and the hint apart from it", () => {
    const s = answer(openHint(make(), "a"), "a", false);
    expect(results(s)).toMatchObject({ attempted: 1, correct: 0, hinted: 1 });
  });

  it("leaves withdrawn questions out of every denominator", () => {
    const s = withdraw(toggleFlag(answer(answer(build(), "n5", true), "n1", true), "n1"), ["n1", "n2", "r1", "t1"]);
    expect(setItems(s).map((i) => i.ref.id)).toEqual(["n3", "n4", "n5"]);
    expect(results(s)).toMatchObject({
      correct: 1,
      attempted: 1,
      hinted: 0,
      withdrawn: 4,
      flagged: 0,
      repeats: { correct: 0, attempted: 0 },
      retries: { correct: 0, attempted: 1 },
    });
    expect(results(s).missed).toEqual([]);
    expect(results(s).skipped).toBe(2);
  });

  it("is empty before anything is answered", () => {
    expect(results(make())).toMatchObject({ correct: 0, attempted: 0, hinted: 0, skipped: 3, missed: [], pattern: null });
  });

  describe("pattern", () => {
    const two = (a?: string, b?: string, c?: string) => answer(answer(answer(make(), "a", false, a), "b", false, b), "c", false, c);
    it("needs the same mix-up in at least two first answers", () => {
      expect(results(two("m")).pattern).toBeNull();
      expect(results(two("m", "n")).pattern).toBeNull();
      expect(results(two("m", "m")).pattern).toEqual({ misconception: "m", count: 2 });
      expect(results(two("m", "n", "m")).pattern).toEqual({ misconception: "m", count: 2 });
      expect(results(two(undefined, undefined, undefined)).pattern).toBeNull();
    });

    it("ignores right answers and mix-ups from extra questions", () => {
      const s = addRetry(answer(make(), "a", false, "m"), "a", item("t1"));
      expect(results(answer(s, "t1", false, "m")).pattern).toBeNull();
      expect(results(answer(answer(make(), "a", true, "m"), "b", false, "m")).pattern).toBeNull();
    });

    it("takes the most common mix-up", () => {
      const s = answer(answer(answer(answer(make(["a", "b", "c", "d"]), "a", false, "m"), "b", false, "n"), "c", false, "n"), "d", false, "n");
      expect(results(s).pattern).toEqual({ misconception: "n", count: 3 });
    });
  });
});

describe("rebase", () => {
  it("shows what another tab saved, from the question showing here", () => {
    const mine = { ...make(), index: 2 };
    const stored = answer({ ...make(), index: 0 }, "a", true);
    const merged = rebase(stored, mine);
    expect(merged.index).toBe(2);
    expect(get(merged, "a").attempt).toBeDefined();
  });

  it("follows the question when the other tab added one before it", () => {
    const mine = { ...make(), index: 1 };
    const stored = addRetry(make(), "a", item("r1"));
    expect(rebase(stored, mine).index).toBe(2);
  });

  it("stays on the results, and never points past the end", () => {
    const mine = { ...make(), index: 3 };
    expect(rebase(make(), mine).index).toBe(3);
    const gone = { ...make(), index: 2, items: [...make().items.slice(0, 2), item("gone")] };
    expect(rebase(make(["a"]), gone).index).toBe(1);
  });
});

describe("parsing stored text", () => {
  const good = () => JSON.parse(JSON.stringify(answer(make(), "a", true, "m")));
  const withItem = (change: Record<string, unknown>) => {
    const s = good();
    Object.assign(s.items[1], change);
    return s;
  };

  it("keeps a good set, newest first", () => {
    const older = { ...good(), id: "old", updatedAt: 1 };
    const newer = { ...good(), id: "new", updatedAt: 9 };
    expect(parseSessions(JSON.stringify([older, newer])).map((s) => s.id)).toEqual(["new", "old"]);
  });

  it("returns nothing, without throwing, for text that isn't a list of sets", () => {
    for (const raw of [null, "", "{", "null", "42", '"x"', "{}", "[[]]", "[null, 1, \"a\"]", "undefined"]) {
      expect(parseSessions(raw), String(raw)).toEqual([]);
    }
  });

  it("drops a malformed set and keeps the rest", () => {
    const bad = [
      { ...good(), items: [] },
      { ...good(), index: 99 },
      { ...good(), index: -1 },
      { ...good(), index: 1.5 },
      { ...good(), topics: "2.1" },
      { ...good(), startedAt: "now" },
      { ...good(), updatedAt: null },
      { ...good(), explicitEdition: "yes" },
      withItem({ seen: "maybe" }),
      withItem({ ref: { id: "b", revision: "1" } }),
      withItem({ ref: { id: "b", revision: 1.5 } }),
      withItem({ hint: "yes" }),
      withItem({ attempt: { submission: "s", answer: {}, correct: "yes", hint: false, at: 1 } }),
      withItem({ attempt: { submission: "s", answer: { choice: 7 }, correct: true, hint: false, at: 1 } }),
      withItem({ attempt: { submission: "s", answer: {}, correct: true, hint: false, at: Infinity } }),
      withItem({ draft: [] }),
    ];
    const kept = parseSessions(JSON.stringify([...bad, good()]));
    expect(kept).toHaveLength(1);
  });

  it("drops oversized sets, strings and answers", () => {
    const many = good();
    many.items = Array.from({ length: 61 }, (_, i) => ({ ...many.items[0], ref: { id: `q${i}`, revision: 1 } }));
    const limit = { ...many, items: many.items.slice(0, 60) };
    expect(parseSessions(JSON.stringify([many]))).toEqual([]);
    expect(parseSessions(JSON.stringify([limit]))).toHaveLength(1);
    expect(parseSessions(JSON.stringify([{ ...good(), id: "x".repeat(101) }]))).toEqual([]);
    expect(parseSessions(JSON.stringify([{ ...good(), course: "x".repeat(101) }]))).toEqual([]);
    expect(parseSessions(JSON.stringify([{ ...good(), topics: ["2.1.1.1.1.1.1.1.1.1"] }]))).toEqual([]);
    expect(parseSessions(JSON.stringify([withItem({ draft: { text: "9".repeat(101) } })]))).toEqual([]);
    expect(parseSessions(JSON.stringify([withItem({ ref: { id: "b", revision: 1, order: ["abcde"] } })]))).toEqual([]);
  });

  it.each([
    ["topics", { topics: Array.from({ length: 41 }, () => "2.1") }],
    ["choice order", null],
  ])("drops a set with an oversized list of %s", (_, change) => {
    const s = change ? { ...good(), ...change } : withItem({ ref: { id: "b", revision: 1, order: ["a", "b", "c", "d", "a", "b", "c"] } });
    expect(parseSessions(JSON.stringify([s]))).toEqual([]);
  });

  it("drops script-like identifiers", () => {
    const hostile = ["<script>alert(1)</script>", "javascript:alert(1)", "a b", "A", "a--b", "-a", "a_b", "../x", "a/b", "a\"onload=\"x"];
    for (const value of hostile) {
      for (const field of ["section", "skill", "retryOf"]) {
        expect(parseSessions(JSON.stringify([withItem({ [field]: value })])), `${field}: ${value}`).toEqual([]);
      }
      expect(parseSessions(JSON.stringify([withItem({ ref: { id: value, revision: 1 } })])), `ref: ${value}`).toEqual([]);
      expect(parseSessions(JSON.stringify([{ ...good(), section: value }])), `section: ${value}`).toEqual([]);
    }
  });

  it("never lets a stored key reach the prototype", () => {
    const raw = '[{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}]';
    expect(parseSessions(raw)).toEqual([]);
    expect(parseSeen('{"__proto__":1,"constructor":2}')).toEqual({ constructor: 2 });
    expect(parseChecks('{"__proto__":1}')).toEqual({});
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("reads the questions seen, keeping only valid IDs and times", () => {
    expect(parseSeen('{"p21-a":5,"Bad ID":1,"p21-b":"x","p21-c":null,"p21-d":2.5}')).toEqual({ "p21-a": 5, "p21-d": 2.5 });
    for (const raw of [null, "", "[", "[]", "3", '"x"']) expect(parseSeen(raw)).toEqual({});
  });

  it("reads checks kept inside lessons, dropping bad ones", () => {
    const raw = JSON.stringify({ "2.1#quantities": good(), broken: { id: 1 }, list: [] });
    expect(Object.keys(parseChecks(raw))).toEqual(["2.1#quantities"]);
    for (const raw of [null, "[", "[]", "7"]) expect(parseChecks(raw)).toEqual({});
  });
});

describe("storage on the device", () => {
  const store = (data: Record<string, string> = {}) => {
    const dispatched: string[] = [];
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data[key] ?? null,
      setItem: (key: string, value: string) => void (data[key] = value),
    });
    vi.stubGlobal("window", { dispatchEvent: (e: Event) => void dispatched.push(e.type) });
    return { data, dispatched };
  };
  afterEach(() => vi.unstubAllGlobals());

  it("saves and loads a set, and says so", () => {
    const { data, dispatched } = store();
    expect(storeSession(null, make())).toBe(true);
    expect(JSON.parse(data[SESSIONS_KEY])).toHaveLength(1);
    expect(loadSession(null, "set1")?.id).toBe("set1");
    expect(loadSession(null, "nope")).toBeNull();
    expect(dispatched).toEqual([PRACTICE_EVENT]);
  });

  it("never drops another tab's set when saving progress in this one", () => {
    store();
    storeSession(null, { ...make(["a"], "first"), updatedAt: 1 }, true);
    storeSession(null, { ...make(["a"], "second"), updatedAt: 2 }, true);
    storeSession(null, { ...make(["a"], "first"), updatedAt: 3 });
    expect(loadSessions(null).map((s) => s.id)).toEqual(["first", "second"]);
  });

  it("replaces an unfinished set about the same thing, but keeps a finished one", () => {
    store();
    storeSession(null, { ...make(["a"], "first"), updatedAt: 1 });
    storeSession(null, { ...make(["a"], "second"), updatedAt: 2 }, true);
    expect(loadSessions(null).map((s) => s.id)).toEqual(["second"]);
    storeSession(null, { ...answer(make(["a"], "done"), "a", true), index: 1, updatedAt: 3 });
    storeSession(null, { ...make(["a"], "third"), updatedAt: 4 }, true);
    expect(loadSessions(null).map((s) => s.id)).toEqual(["third", "done"]);
    storeSession(null, { ...make(["a"], "other", { topics: ["2.2"] }), updatedAt: 5 }, true);
    expect(loadSessions(null).map((s) => s.id)).toEqual(["other", "third", "done"]);
  });

  it("saves the same set again as one", () => {
    store();
    storeSession(null, make());
    storeSession(null, { ...make(), updatedAt: 5 });
    expect(loadSessions(null)).toHaveLength(1);
  });

  it("keeps at most twenty sets", () => {
    store();
    for (let i = 0; i < 25; i++) storeSession(null, { ...answer(make(["a"], `s${i}`), "a", true), index: 1, updatedAt: i });
    const kept = loadSessions(null);
    expect(kept).toHaveLength(20);
    expect(kept[0].id).toBe("s24");
  });

  it("remembers what was seen, oldest first", () => {
    store();
    markSeen(null, "p21-b", 20);
    markSeen(null, "p21-a", 10);
    markSeen(null, "p21-c", 30);
    markSeen(null, "p21-b", 40);
    expect(loadSeen(null)).toEqual(["p21-a", "p21-c", "p21-b"]);
  });

  it("keeps checks inside lessons by place", () => {
    store();
    storeCheck(null, "2.1#quantities", make());
    storeCheck(null, "2.1#equations", make(["a"], "other"));
    expect(loadCheck(null, "2.1#quantities")?.id).toBe("set1");
    expect(loadCheck(null, "2.1#equations")?.id).toBe("other");
    expect(loadCheck(null, "2.1#nowhere")).toBeNull();
  });

  it("doesn't crash when storage throws, and says nothing was saved", () => {
    const dispatched: string[] = [];
    const boom = () => {
      throw new DOMException("denied", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom });
    vi.stubGlobal("window", { dispatchEvent: (e: Event) => void dispatched.push(e.type) });
    expect(storeSession(null, make())).toBe(false);
    expect(markSeen(null, "p21-a", 1)).toBe(false);
    expect(storeCheck(null, "x", make())).toBe(false);
    expect(loadSessions(null)).toEqual([]);
    expect(loadSession(null, "set1")).toBeNull();
    expect(loadSeen(null)).toEqual([]);
    expect(loadCheck(null, "x")).toBeNull();
    expect(dispatched.length).toBeGreaterThan(0);
  });

  it("doesn't crash when storage is missing, or holds garbage", () => {
    vi.stubGlobal("window", { dispatchEvent: () => true });
    vi.stubGlobal("localStorage", undefined);
    expect(loadSessions(null)).toEqual([]);
    expect(storeSession(null, make())).toBe(false);
    store({ [SESSIONS_KEY]: "{{", [SEEN_KEY]: "[1", [CHECKS_KEY]: "nope" });
    expect(loadSessions(null)).toEqual([]);
    expect(loadSeen(null)).toEqual([]);
    expect(loadCheck(null, "x")).toBeNull();
    expect(markSeen(null, "p21-a", 1)).toBe(true);
  });
});

describe("unfinished", () => {
  const COURSE = "cambridge/physics/9702/2025-2027";
  const done = { ...answer(make(["a"], "done"), "a", true), index: 1, updatedAt: 9 };
  const mid = { ...make(["a", "b"], "mid"), updatedAt: 5 };
  const other = { ...make(["a"], "other", { course: "other/course" }), updatedAt: 8 };
  const many = { ...make(["a"], "many", { topics: ["2.1", "2.2"] }), updatedAt: 7 };

  it("finds the newest set still going for a course", () => {
    expect(unfinished([done, other, many, mid], COURSE)?.id).toBe("many");
    expect(unfinished([done, other, mid], COURSE)?.id).toBe("mid");
  });

  it("skips finished sets and other courses", () => {
    expect(unfinished([done, other], COURSE)).toBeNull();
    expect(unfinished([], COURSE)).toBeNull();
  });

  it("for one topic, takes only a set about just that topic", () => {
    expect(unfinished([many, mid], COURSE, "2.1")?.id).toBe("mid");
    expect(unfinished([many], COURSE, "2.1")).toBeNull();
    expect(unfinished([mid], COURSE, "2.2")).toBeNull();
  });
});
