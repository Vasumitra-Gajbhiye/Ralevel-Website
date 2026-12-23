// What a guest did here, offered to the account that signs in.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb", () => ({ default: vi.fn() }));
import { logAnswer } from "@/lib/course/practice/log";
import { loadSessions, newSession, recordAttempt, storeSession } from "@/lib/course/practice/session";
import { loadMarks, setPageDone, toggleMark } from "@/lib/course/read-marks";
import { saveReading } from "@/lib/course/reading";
import { loadSaved, toggleSaved } from "@/lib/course/saved";
import { forgetGuestWork, guestWork, leaveWork, wasLeft } from "../guest-work";
import { syncSchema } from "../sync-server";
import { COURSE_ID, COURSE_KEY, fakeBrowser, reading, saved } from "./helpers";

beforeEach(() => void fakeBrowser());
afterEach(() => vi.unstubAllGlobals());

const SET = "11111111-1111-4111-8111-111111111111";
function practise(owner: string | null) {
  const made = newSession(
    { id: SET, course: COURSE_KEY, topics: ["2.1"] },
    [{ ref: { id: "p21-landing", revision: 1, order: ["d", "b", "c", "a"] }, section: "equations", skill: "choose-equation", seen: "new" }],
    1000,
  );
  const done = recordAttempt(
    made,
    "p21-landing",
    { answer: { choice: "a" }, submission: "22222222-2222-4222-8222-222222222222", feedback: { correct: false }, hint: false },
    2000,
  );
  storeSession(owner, done, true);
  if (!owner) logAnswer(COURSE_KEY, SET, done.items[0]);
}

it("offers nothing when a guest did nothing worth keeping", () => {
  expect(guestWork()).toBeNull();
  // Opening a lesson isn't work.
  saveReading(null, COURSE_ID, reading());
  expect(guestWork()).toBeNull();
});

it("counts each kind and sends only what the server accepts", () => {
  practise(null);
  toggleMark(null, COURSE_ID, "2.1");
  saveReading(null, COURSE_ID, reading());
  const { at: _, ...section } = saved();
  toggleSaved(null, section);
  const work = guestWork()!;
  expect(work).toMatchObject({ answers: 1, read: 1, saved: 1 });
  expect(work.ops.map((op) => op.type).sort()).toEqual(["attempt", "place", "read", "save", "set"]);
  const parsed = syncSchema.safeParse({ account: "u1", ops: work.ops, pull: true });
  expect(parsed.error?.issues).toBeUndefined();
});

it("counts a ticked page even before the lesson is done, and the server accepts it", () => {
  setPageDone(null, COURSE_ID, "2.1", "area-and-direction", true, ["area-and-direction", "tangents"]);
  const work = guestWork()!;
  expect(work).toMatchObject({ pages: 1, read: 0, answers: 0 });
  expect(work.ops.map((op) => op.type)).toEqual(["page"]);
  expect(syncSchema.safeParse({ account: "u1", ops: work.ops, pull: true }).error?.issues).toBeUndefined();
});

it("never offers another account's work", () => {
  practise("u2");
  toggleMark("u2", COURSE_ID, "2.1");
  expect(guestWork()).toBeNull();
});

it("stops asking once left, until there is something newer", () => {
  practise(null);
  const work = guestWork()!;
  expect(wasLeft("u1", work)).toBe(false);
  leaveWork("u1", work);
  expect(wasLeft("u1", work)).toBe(true);
  expect(wasLeft("u2", work)).toBe(false);
  expect(wasLeft("u1", { ...work, at: work.at + 1 })).toBe(false);
});

it("forgets the guest's copy and leaves accounts alone", () => {
  practise(null);
  practise("u1");
  toggleMark(null, COURSE_ID, "2.1");
  toggleMark("u1", COURSE_ID, "2.1");
  forgetGuestWork();
  expect(guestWork()).toBeNull();
  expect(loadSaved(null)).toEqual([]);
  expect(loadSessions("u1")).toHaveLength(1);
  expect(Object.keys(loadMarks("u1")[COURSE_ID])).toEqual(["2.1"]);
});
