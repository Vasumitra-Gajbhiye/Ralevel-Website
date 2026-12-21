import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "@/lib/study/__tests__/helpers";
import { browserTimeZone } from "@/lib/study/owner";
import { localDay } from "@/lib/study/days";
import { LOG_KEY, loadLog, localToday, logAnswer, type LoggedAnswer } from "../log";
import { MAX_SETS } from "@/lib/study/sync-types";
import { newSession, recordAttempt, storeCheck, storeSession, type PracticeSession, type SessionItem } from "../session";

const COURSE = "cambridge/physics/9702/2025-2027";
let browser: ReturnType<typeof fakeBrowser>;
beforeEach(() => {
  browser = fakeBrowser();
});
afterEach(() => vi.unstubAllGlobals());

let n = 0;
/** A set with each question answered, the first at `at`. */
function answered(id: string, ids: string[], at = 1_700_000_000_000, extra: Partial<PracticeSession> = {}): PracticeSession {
  let session = newSession({ id, course: COURSE, topics: ["2.1"] }, ids.map((q) => ({ ref: { id: q, revision: 1, order: ["a", "b", "c", "d"] }, section: "quantities", skill: `skill-${q}`, seen: "new" })), at);
  ids.forEach((q, i) => {
    session = recordAttempt(session, q, { answer: { choice: "a" }, submission: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, feedback: { correct: i % 2 === 0 }, hint: i === 1 }, at + i * 1000);
  });
  return { ...session, ...extra };
}
const itemOf = (session: PracticeSession, id: string): SessionItem => session.items.find((i) => i.ref.id === id)!;
const logAll = (session: PracticeSession) => session.items.forEach((item) => logAnswer(session.course, session.id, item));
/** What one answered question logs as, read back through the public functions. */
function toAnswer(set: string, item: SessionItem): LoggedAnswer[] {
  logAnswer(COURSE, set, item);
  return loadLog().filter((a) => a.set === set && a.submission === item.attempt?.submission);
}

describe("what is logged for an answer", () => {
  it("says nothing for a question without an answer", () => {
    const session = newSession({ id: "s", course: COURSE, topics: ["2.1"] }, [{ ref: { id: "p21-a", revision: 1 }, section: "quantities", skill: "s", seen: "new" }], 1);
    expect(toAnswer("s", session.items[0])).toEqual([]);
  });

  it("describes the answer as the browser would send it, with no marking", () => {
    const session = answered("s", ["p21-a", "p21-b"], 1_700_000_000_000);
    const [logged] = toAnswer("s", itemOf(session, "p21-b"));
    expect(logged).toEqual({
      course: COURSE,
      submission: itemOf(session, "p21-b").attempt!.submission,
      set: "s",
      id: "p21-b",
      revision: 1,
      order: ["a", "b", "c", "d"],
      answer: { choice: "a" },
      hint: true,
      at: 1_700_000_001_000,
      day: localDay(new Date(1_700_000_001_000), browserTimeZone() ?? "UTC"),
    });
    expect(logged).not.toHaveProperty("correct");
    expect(logged).not.toHaveProperty("misconception");
  });

  it("marks an extra question straight after a miss", () => {
    const plain = answered("s", ["p21-a"]);
    const other = answered("t", ["p21-b"]);
    expect(toAnswer("t", { ...other.items[0], retryOf: "p21-z" })[0]).toMatchObject({ extra: true });
    expect(toAnswer("s", plain.items[0])[0]).not.toHaveProperty("extra");
  });

  it("uses the student's own day", () => {
    expect(localToday(Date.parse("2026-12-21T12:00:00Z"))).toBe(localDay(new Date("2026-12-21T12:00:00Z"), browserTimeZone() ?? "UTC"));
  });
});

describe("logging an answer", () => {
  it("keeps it on the device, once, however many times it is logged", () => {
    const session = answered("s", ["p21-a"]);
    logAnswer(COURSE, "s", session.items[0]);
    logAnswer(COURSE, "s", session.items[0]);
    logAnswer(COURSE, "s", { ...session.items[0] });
    expect(JSON.parse(browser.data.get(LOG_KEY)!)).toHaveLength(1);
  });

  it("logs nothing for a question not yet answered", () => {
    const session = newSession({ id: "s", course: COURSE, topics: ["2.1"] }, [{ ref: { id: "p21-a", revision: 1 }, section: "quantities", skill: "s", seen: "new" }], 1);
    logAnswer(COURSE, "s", session.items[0]);
    expect(browser.data.has(LOG_KEY)).toBe(false);
  });

  it("does not throw when the browser refuses to store", () => {
    browser.state.throwOnSet = true;
    expect(() => logAnswer(COURSE, "s", answered("s", ["p21-a"]).items[0])).not.toThrow();
    browser.state.throwOnGet = true;
    expect(() => logAnswer(COURSE, "s", answered("s", ["p21-a"]).items[0])).not.toThrow();
    expect(loadLog()).toEqual([]);
  });

  it("keeps the newest 400 answers", () => {
    for (let i = 0; i < 405; i++) {
      logAnswer(COURSE, "s", answered(`s${i}`, [`p21-q${i}`], 1_700_000_000_000 + i * 1000).items[0]);
    }
    const kept = JSON.parse(browser.data.get(LOG_KEY)!);
    expect(kept).toHaveLength(400);
    expect(kept[0].id).toBe("p21-q5");
    expect(kept.at(-1).id).toBe("p21-q404");
  });
});

describe("loading the log", () => {
  it("is empty when nothing was answered", () => {
    expect(loadLog()).toEqual([]);
  });

  it("survives the cap on how many sets the device keeps", () => {
    const sets = Array.from({ length: MAX_SETS + 5 }, (_, i) => answered(`set-${i}`, [`p21-q${i}`], 1_700_000_000_000 + i * 60_000, { index: 1, updatedAt: i }));
    for (const set of sets) {
      logAll(set);
      storeSession(null, set);
    }
    // The device only holds the newest sets, but every answer was logged.
    const held = new Set(JSON.parse(browser.data.get("ralevel.practiceSets")!).map((s: { id: string }) => s.id));
    expect(held.size).toBe(MAX_SETS);
    const log = loadLog();
    expect(log).toHaveLength(MAX_SETS + 5);
    expect(log.map((a) => a.id)).toEqual(sets.map((s) => s.items[0].ref.id));
    expect(log.some((a) => a.set === "set-0")).toBe(true);
    expect(held.has("set-0")).toBe(false);
  });

  it("still finds answers in sets saved before there was a log", () => {
    const old = answered("old-set", ["p21-a", "p21-b"], 1_700_000_000_000, { index: 2 });
    storeSession(null, old);
    expect(browser.data.has(LOG_KEY)).toBe(false);
    const log = loadLog();
    expect(log.map((a) => a.id)).toEqual(["p21-a", "p21-b"]);
    expect(log.every((a) => a.set === "old-set")).toBe(true);
  });

  it("still finds answers to questions inside lessons, under the lesson's check", () => {
    const check = answered("check", ["p21-swimmer"], 1_700_000_000_000);
    storeCheck(null, "2.1#quantities", check);
    expect(loadLog()).toMatchObject([{ id: "p21-swimmer", set: "check:2.1#quantities" }]);
  });

  it("counts an answer once, wherever it is found", () => {
    const set = answered("s", ["p21-a", "p21-b"]);
    logAll(set);
    logAll(set);
    storeSession(null, set);
    storeCheck(null, "2.1#quantities", { ...set, id: "check" });
    const log = loadLog();
    // The check copy shares its submissions with the set, so those count once too.
    expect(new Set(log.map((a) => a.submission)).size).toBe(log.length);
    expect(log).toHaveLength(2);
  });

  it("lists them oldest first, whichever order they were stored in", () => {
    const later = answered("later", ["p21-b"], 1_700_000_100_000);
    const earlier = answered("earlier", ["p21-a"], 1_700_000_000_000);
    logAll(later);
    logAll(earlier);
    expect(loadLog().map((a) => a.id)).toEqual(["p21-a", "p21-b"]);
  });

  it("drops entries that are malformed, and keeps the rest", () => {
    const good = toAnswer("s", answered("s", ["p21-a"]).items[0])[0];
    browser.data.set(
      LOG_KEY,
      JSON.stringify([
        good,
        { ...good, submission: 5 },
        { ...good, submission: "x", revision: 1.5 },
        { ...good, submission: "y", day: "yesterday" },
        { ...good, submission: "z", at: "now" },
        { ...good, submission: "w", answer: null },
        { ...good, submission: "v", hint: "no" },
        null,
        "text",
        7,
      ]),
    );
    expect(loadLog()).toEqual([good]);
  });

  it("starts again from storage that holds nothing sensible", () => {
    for (const bad of ["nope", "{}", "null", '"x"', "7"]) {
      browser.data.set(LOG_KEY, bad);
      expect(loadLog(), bad).toEqual([]);
    }
  });
});
