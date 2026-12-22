// Phase 7.5.5, audit A05 and A07: one browser used in turn by a guest, account
// A and account B. Synthetic owners only. What each of them did stays theirs,
// and nothing a guest did is sent anywhere unless the person signed in says so.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb", () => ({ default: vi.fn() }));
import { loadLog, logAnswer } from "@/lib/course/practice/log";
import { loadCheck, loadSeen, loadSessions, markSeen, newSession, recordAttempt, storeCheck, storeSession } from "@/lib/course/practice/session";
import { loadMarks, toggleMark } from "@/lib/course/read-marks";
import { loadReadings, saveReading } from "@/lib/course/reading";
import { loadSaved, toggleSaved } from "@/lib/course/saved";
import { readWeek, saveWeek } from "@/lib/study-days";
import { forgetGuestWork, guestWork, leaveWork, wasLeft } from "../guest-work";
import { enqueue, waiting } from "../outbox";
import { COURSE_ID, COURSE_KEY, fakeBrowser, reading, saved } from "./helpers";

const A = "user_a";
const B = "user_b";
type Who = string | null;

let browser: ReturnType<typeof fakeBrowser>;
beforeEach(() => {
  browser = fakeBrowser();
});
afterEach(() => vi.unstubAllGlobals());

const uuid = (n: number) => `${String(n).padStart(8, "0")}-1111-4111-8111-111111111111`;
const { at: _at, ...section } = saved();

/** One sitting: a set with one answer, a question inside a lesson, a read mark, a place, a saved section and a weekly goal. */
function work(owner: Who, n: number, question: string) {
  const made = newSession(
    { id: uuid(n), course: COURSE_KEY, topics: ["2.1"] },
    [{ ref: { id: question, revision: 1 }, section: "equations", skill: "choose-equation", seen: "new" }],
    1000 + n,
  );
  const done = recordAttempt(made, question, { answer: { choice: "a" }, submission: uuid(100 + n), feedback: { correct: false }, hint: false }, 2000 + n);
  storeSession(owner, done, true);
  // Only a guest has a log: an account's answers are the account's.
  if (!owner) logAnswer(COURSE_KEY, done.id, done.items[0]);
  markSeen(owner, question, 2000 + n);
  storeCheck(owner, `2.${n}#quantities`, made);
  toggleMark(owner, COURSE_ID, `2.${n}`);
  saveReading(owner, COURSE_ID, reading({ at: 3000 + n, title: `place ${n}` }));
  toggleSaved(owner, { ...section, section: `section-${n}` });
  saveWeek({ goal: n, days: [] }, owner);
}

/** Everything the site shows `owner` as their own. */
const view = (owner: Who) => ({
  sets: loadSessions(owner).map((s) => s.id),
  seen: loadSeen(owner),
  checks: [1, 2, 3].filter((n) => loadCheck(owner, `2.${n}#quantities`)),
  read: Object.keys(loadMarks(owner)[COURSE_ID] ?? {}),
  place: loadReadings(owner)[COURSE_ID]?.title ?? null,
  saved: loadSaved(owner).map((s) => s.section),
  goal: readWeek(new Date(2026, 11, 22), owner).goal,
});
const NOTHING = { sets: [], seen: [], checks: [], read: [], place: null, saved: [], goal: 3 };
const mine = (n: number, question: string) => ({
  sets: [uuid(n)],
  seen: [question],
  checks: [n],
  read: [`2.${n}`],
  place: `place ${n}`,
  saved: [`section-${n}`],
  goal: n,
});
/** What is stored under a guest's keys, byte for byte. */
const guestBytes = () => JSON.stringify([...browser.data.entries()].filter(([key]) => !key.endsWith(`.${A}`) && !key.endsWith(`.${B}`) && !key.includes("studyDays")).sort());

describe("a guest, then account A, then account B, on one browser", () => {
  it("shows each of them only their own work, at every step", () => {
    // 1. A guest works.
    work(null, 1, "p21-guest");
    expect(view(null)).toEqual(mine(1, "p21-guest"));
    expect(loadLog().map((a) => a.id)).toEqual(["p21-guest"]);
    const guestBefore = guestBytes();

    // 2. Account A signs in. Nothing of the guest's is A's, and nothing is waiting to be sent.
    expect(view(A)).toEqual(NOTHING);
    expect(waiting(A)).toEqual([]);

    // 3. A works. It is A's, it waits in A's queue only, and the guest's copy has not changed.
    work(A, 2, "p21-a");
    expect(view(A)).toEqual(mine(2, "p21-a"));
    expect(waiting(A).length).toBeGreaterThan(0);
    expect(JSON.stringify(waiting(A))).not.toContain("p21-guest");
    expect(guestBytes()).toBe(guestBefore);

    // 4. A signs out. The browser shows the guest's work again, exactly, and none of A's.
    expect(view(null)).toEqual(mine(1, "p21-guest"));
    expect(JSON.stringify(view(null))).not.toContain("p21-a");
    expect(loadLog().map((a) => a.id)).toEqual(["p21-guest"]);

    // 5. Account B signs in. Neither the guest's nor A's is B's.
    expect(view(B)).toEqual(NOTHING);
    expect(waiting(B)).toEqual([]);

    // 6. B works. A's and the guest's are untouched, and each queue holds only its owner's.
    const aBefore = JSON.stringify(view(A));
    const aQueue = JSON.stringify(waiting(A));
    work(B, 3, "p21-b");
    expect(view(B)).toEqual(mine(3, "p21-b"));
    expect(JSON.stringify(view(A))).toBe(aBefore);
    expect(JSON.stringify(waiting(A))).toBe(aQueue);
    expect(JSON.stringify(waiting(B))).not.toMatch(/p21-a|p21-guest/);
    expect(guestBytes()).toBe(guestBefore);

    // 7. Signed out again: still the guest's own, and only that.
    expect(view(null)).toEqual(mine(1, "p21-guest"));
  });

  it("keeps every stored key either the guest's or one account's, never shared", () => {
    work(null, 1, "p21-guest");
    work(A, 2, "p21-a");
    work(B, 3, "p21-b");
    for (const [key, value] of browser.data) {
      const owners = [key.endsWith(`.${A}`), key.endsWith(`.${B}`)];
      if (owners[0]) expect(value, key).not.toMatch(/p21-guest|p21-b|section-1|section-3/);
      else if (owners[1]) expect(value, key).not.toMatch(/p21-guest|p21-a|section-1|section-2/);
      else expect(value, key).not.toMatch(/p21-a|p21-b|section-2|section-3/);
    }
  });
});

describe("a guest's work when someone signs in", () => {
  beforeEach(() => work(null, 1, "p21-guest"));

  it("is offered, and sent nowhere, until the person signed in asks", () => {
    const offer = guestWork()!;
    expect(offer).toMatchObject({ answers: 1, read: 1, saved: 1 });
    // Looking at the offer, signing in and working send none of it.
    work(A, 2, "p21-a");
    expect(JSON.stringify(waiting(A))).not.toContain("p21-guest");
    expect(waiting(B)).toEqual([]);
    expect(browser.data.has("ralevel.practiceLog")).toBe(true);
  });

  it("stays in the browser, unsent, when they leave it, and is still there signed out", () => {
    const before = guestBytes();
    const offer = guestWork()!;
    leaveWork(A, offer);
    expect(wasLeft(A, offer)).toBe(true);
    expect(waiting(A)).toEqual([]);
    expect(view(null)).toEqual(mine(1, "p21-guest"));
    // Only the note that A said no was written, under A's key.
    expect([...browser.data.keys()].filter((key) => key.includes("guestWorkLeft"))).toEqual([`ralevel.guestWorkLeft.${A}`]);
    browser.data.delete(`ralevel.guestWorkLeft.${A}`);
    expect(guestBytes()).toBe(before);
  });

  it("goes to the one account that asked, and to no other", () => {
    const offer = guestWork()!;
    // What "Add to my account" does: queue it for that account, then forget the guest's copy once it is saved.
    enqueue(A, ...offer.ops);
    expect(JSON.stringify(waiting(A))).toContain("p21-guest");
    expect(waiting(B)).toEqual([]);
    forgetGuestWork();
    expect(guestWork()).toBeNull();
    // It is not offered to the next account to sign in, and a signed-out visitor no longer sees it.
    expect(view(null)).toMatchObject({ sets: [], seen: [], read: [], saved: [] });
    expect(view(B)).toEqual(NOTHING);
  });

  it("is asked about again only for something newer", () => {
    const offer = guestWork()!;
    leaveWork(A, offer);
    // B has not been asked. A is asked again only after more guest work.
    expect(wasLeft(B, offer)).toBe(false);
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + 60_000);
    work(null, 3, "p21-guest-later");
    vi.restoreAllMocks();
    const newer = guestWork()!;
    expect(newer.at).toBeGreaterThan(offer.at);
    expect(wasLeft(A, newer)).toBe(false);
  });
});
