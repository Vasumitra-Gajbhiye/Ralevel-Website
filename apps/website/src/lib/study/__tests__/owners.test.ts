// A guest and two students on one computer.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadCheck, loadSeen, loadSessions, markSeen, newSession, storeCheck, storeSession } from "@/lib/course/practice/session";
import { loadMarks, toggleMark } from "@/lib/course/read-marks";
import { forgetReading, loadReadings, saveReading } from "@/lib/course/reading";
import { loadSaved, toggleSaved } from "@/lib/course/saved";
import { waiting } from "../outbox";
import { browserTimeZone, keyFor } from "../owner";
import { COURSE_ID, COURSE_KEY, fakeBrowser, reading, saved } from "./helpers";

let browser: ReturnType<typeof fakeBrowser>;
beforeEach(() => {
  browser = fakeBrowser();
});
afterEach(() => vi.unstubAllGlobals());

const set = (id: string) => newSession({ id, course: COURSE_KEY, topics: ["2.1"] }, [{ ref: { id: "p21-a", revision: 1 }, section: "quantities", skill: "s", seen: "new" }], 1000);
const { course, topicId, section, revision, title, lesson } = saved();
const section1 = { course, topicId, section, revision, title, lesson };

describe("keyFor", () => {
  it("is the plain key for a guest, and one place for each account", () => {
    expect(keyFor("ralevel.x", null)).toBe("ralevel.x");
    expect(keyFor("ralevel.x", "u1")).toBe("ralevel.x.u1");
    expect(keyFor("ralevel.x", "u2")).not.toBe(keyFor("ralevel.x", "u1"));
    expect(keyFor("ralevel.x", "u1")).not.toBe(keyFor("ralevel.x", null));
  });

  it("does not let an owner's key be mistaken for another key", () => {
    expect(keyFor("ralevel.practiceSets", "u1")).not.toBe(keyFor("ralevel.practiceSeen", "u1"));
  });
});

describe("browserTimeZone", () => {
  it("is a real time zone, or nothing", () => {
    const zone = browserTimeZone();
    expect(zone === undefined || typeof zone === "string").toBe(true);
    if (zone) expect(() => new Intl.DateTimeFormat("en", { timeZone: zone })).not.toThrow();
  });
});

describe("what each owner keeps", () => {
  it("keeps read marks apart", () => {
    toggleMark("u1", COURSE_ID, "2.1");
    toggleMark(null, COURSE_ID, "2.2");
    expect(Object.keys(loadMarks("u1")[COURSE_ID])).toEqual(["2.1"]);
    expect(Object.keys(loadMarks(null)[COURSE_ID])).toEqual(["2.2"]);
    expect(loadMarks("u2")).toEqual({});
  });

  it("keeps places apart, and forgets only the owner's", () => {
    saveReading("u1", COURSE_ID, reading({ at: 1 }));
    saveReading(null, COURSE_ID, reading({ at: 2 }));
    saveReading("u2", COURSE_ID, reading({ at: 3 }));
    forgetReading("u1", reading().path);
    expect(loadReadings("u1")).toEqual({});
    expect(loadReadings(null)[COURSE_ID].at).toBe(2);
    expect(loadReadings("u2")[COURSE_ID].at).toBe(3);
  });

  it("keeps saved sections apart", () => {
    toggleSaved("u1", section1);
    toggleSaved(null, { ...section1, section: "free-fall" });
    expect(loadSaved("u1").map((s) => s.section)).toEqual(["motion-graphs"]);
    expect(loadSaved(null).map((s) => s.section)).toEqual(["free-fall"]);
    expect(loadSaved("u2")).toEqual([]);
    toggleSaved("u2", section1);
    toggleSaved("u2", section1);
    expect(loadSaved("u1")).toHaveLength(1);
  });

  it("keeps practice sets, seen questions and checks apart", () => {
    storeSession("u1", set("one"));
    storeSession(null, set("guest"));
    storeSession("u2", set("two"));
    markSeen("u1", "p21-a", 1);
    markSeen(null, "p21-guest", 2);
    storeCheck("u1", "2.1#quantities", set("check"));
    expect(loadSessions("u1").map((s) => s.id)).toEqual(["one"]);
    expect(loadSessions(null).map((s) => s.id)).toEqual(["guest"]);
    expect(loadSessions("u2").map((s) => s.id)).toEqual(["two"]);
    expect(loadSeen("u1")).toEqual(["p21-a"]);
    expect(loadSeen(null)).toEqual(["p21-guest"]);
    expect(loadSeen("u2")).toEqual([]);
    expect(loadCheck("u1", "2.1#quantities")?.id).toBe("check");
    expect(loadCheck(null, "2.1#quantities")).toBeNull();
    expect(loadCheck("u2", "2.1#quantities")).toBeNull();
  });

  it("queues changes for accounts only, each in its own queue", () => {
    toggleMark("u1", COURSE_ID, "2.1");
    toggleMark(null, COURSE_ID, "2.1");
    toggleMark("u2", COURSE_ID, "2.2");
    saveReading("u1", COURSE_ID, reading());
    storeSession("u1", set("one"));
    expect(waiting("u1").map((op) => op.type).sort()).toEqual(["place", "read", "set"]);
    expect(waiting("u2").map((op) => op.type)).toEqual(["read"]);
    expect([...browser.data.keys()].filter((k) => k.startsWith("ralevel.studyOutbox")).sort()).toEqual(["ralevel.studyOutbox.u1", "ralevel.studyOutbox.u2"]);
  });

  it("never queues a guest's work, so signing in cannot send it", () => {
    toggleMark(null, COURSE_ID, "2.1");
    saveReading(null, COURSE_ID, reading());
    toggleSaved(null, section1);
    storeSession(null, set("guest"));
    expect(browser.events).not.toContain("ralevel:study-outbox");
    expect([...browser.data.keys()].some((k) => k.includes("studyOutbox"))).toBe(false);
  });

  it("does not leave an account's data under the guest's keys", () => {
    toggleMark("u1", COURSE_ID, "2.1");
    saveReading("u1", COURSE_ID, reading());
    toggleSaved("u1", section1);
    storeSession("u1", set("one"));
    markSeen("u1", "p21-a", 1);
    storeCheck("u1", "x", set("c"));
    for (const key of browser.data.keys()) expect(key.endsWith(".u1"), key).toBe(true);
  });
});
