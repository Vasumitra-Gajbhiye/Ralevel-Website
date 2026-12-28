// Saving practice to an account, and what follows from it, against the local
// test Mongo (docker, port 27028). Opt-in:
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm exec vitest run src/lib/course/practice/__tests__/account
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnswerInput } from "../types";
import { COURSE, assertTestDatabase, newStudent, post, questionOf, read, rightAnswer, slipOf, uuid, wrongAnswer } from "./db-helpers";

const enabled = process.env.RUN_DB_TESTS === "1";

const env = vi.hoisted(() => ({
  session: { current: null as null | { userId: string; userData: { id: string } } },
  /** The test clock's cookie, in days. */
  days: 0,
  /** Questions taken out of the bank, as staff would. */
  withdrawn: new Set<string>(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/data-cache", () => ({ cachedQuery: (_key: string[], fn: () => Promise<unknown>) => fn() }));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));
vi.mock("@/lib/getAuthSession", () => ({ getAuthSession: async () => env.session.current }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (name === "ralevel_test_days" && env.days ? { name, value: String(env.days) } : undefined) }),
}));
vi.mock("@/lib/course/content/live", async (original) => {
  const real = await original<typeof import("@/lib/course/content/live")>();
  const read = async (entry: Parameters<typeof real.freshCourse>[0]) => {
    const live = await real.freshCourse(entry);
    if (!env.withdrawn.size) return live;
    const banks = live.banks.map((bank) => ({
      ...bank,
      questions: bank.questions.map((q) => (env.withdrawn.has(q.id) ? { ...q, withdrawn: { reason: "test", at: "2026-12-21" } } : q)),
    }));
    return { ...live, banks };
  };
  return { ...real, liveCourse: read, freshCourse: read };
});

type GuestAnswer = { submission: string; set: string; id: string; revision: number; answer: AnswerInput; hint: boolean; at: number; day: string; extra?: boolean };

const NOW = Date.parse("2026-12-21T12:00:00Z");
const DAY1 = "2026-12-21";
const DAY2 = "2026-12-22";
const DAY3 = "2026-12-23";
const HOUR = 60 * 60 * 1000;

describe.skipIf(!enabled)("practice for an account (test database)", () => {
  let check: typeof import("@/app/api/practice/check/route").POST;
  let setRoute: typeof import("@/app/api/practice/set/route").POST;
  let similar: typeof import("@/app/api/practice/similar/route").POST;
  let notebookRoute: typeof import("@/app/api/practice/notebook/route").POST;
  let clockRoute: typeof import("@/app/api/practice/clock/route").GET;
  let Attempt: typeof import("@/models/practiceAttempt").default;
  let FollowUp: typeof import("@/models/practiceFollowUp").default;
  let Activity: typeof import("@/models/studyActivity").default;
  let Settings: typeof import("@/models/studySettings").default;
  let Cards: typeof import("@/models/flashcardProgress").default;
  let Decks: typeof import("@/models/flashcardDeck").default;
  const decks: mongoose.Types.ObjectId[] = [];
  let activity: typeof import("@/lib/study/activity");
  let progress: typeof import("@/lib/flashcards/progress");
  let types: typeof import("../notebook-types");
  let notebookLib: typeof import("../notebook");
  let bank: typeof import("../bank");
  let record: typeof import("../record");

  let students: string[] = [];
  let student: string;
  let clerk: string;
  const SET = uuid();

  const signIn = (id = student) => {
    env.session.current = { userId: `clerk_${id}`, userData: { id } };
  };
  const newSignedIn = () => {
    const id = newStudent();
    students.push(id);
    signIn(id);
    return id;
  };

  const body = (id: string, answer: object, extra: Record<string, unknown> = {}) => ({
    course: COURSE,
    id,
    revision: 1,
    answer,
    submission: uuid(),
    seen: [],
    current: [],
    account: clerk,
    set: SET,
    timeZone: "UTC",
    ...extra,
  });
  const send = async (payload: unknown, route: (req: Request) => Promise<Response> = check) => read(await route(post("/api/practice/x", payload)));
  const answer = (id: string, right: boolean, extra: Record<string, unknown> = {}) => send(body(id, right ? rightAnswer(id) : wrongAnswer(id), extra));

  const rows = (userId = student) => Attempt.find({ userId }).sort({ at: 1, _id: 1 }).lean<Record<string, any>[]>();
  const followUps = (userId = student) => FollowUp.find({ userId }).lean<Record<string, any>[]>();
  const activityRows = (userId = student) => Activity.find({ userId }).sort({ day: 1 }).lean<Record<string, any>[]>();
  const questionsOn = async (day: string, userId = student) => (await Activity.findOne({ userId, day }).lean<any>())?.counts?.questions;

  const notebook = async (extra: Record<string, unknown> = {}, userId = student) => {
    signIn(userId);
    const res = await send({ course: COURSE, account: `clerk_${userId}`, today: DAY1, timeZone: "UTC", ...extra }, notebookRoute);
    return res as { status: number; body: import("../notebook-types").Notebook };
  };
  const item = (nb: import("../notebook-types").Notebook, skill = "signed-area") => nb.items.find((i) => i.skill === skill);

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    assertTestDatabase();
    await (await import("@/lib/mongodb")).default();
    check = (await import("@/app/api/practice/check/route")).POST;
    setRoute = (await import("@/app/api/practice/set/route")).POST;
    similar = (await import("@/app/api/practice/similar/route")).POST;
    notebookRoute = (await import("@/app/api/practice/notebook/route")).POST;
    clockRoute = (await import("@/app/api/practice/clock/route")).GET;
    Attempt = (await import("@/models/practiceAttempt")).default;
    FollowUp = (await import("@/models/practiceFollowUp")).default;
    Activity = (await import("@/models/studyActivity")).default;
    Settings = (await import("@/models/studySettings")).default;
    Cards = (await import("@/models/flashcardProgress")).default;
    Decks = (await import("@/models/flashcardDeck")).default;
    activity = await import("@/lib/study/activity");
    progress = await import("@/lib/flashcards/progress");
    types = await import("../notebook-types");
    notebookLib = await import("../notebook");
    bank = await import("../bank");
    record = await import("../record");
    await mongoose.connection.collection("courseitems").deleteMany({});
    await Promise.all([Attempt.init(), FollowUp.init(), Activity.init(), Settings.init(), Cards.init()]);
  });

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    // Midday in UTC, so no test can straddle a change of day.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    env.days = 0;
    env.withdrawn.clear();
    students = [];
    student = newSignedIn();
    clerk = `clerk_${student}`;
  });

  const forget = async () => {
    const ids = students.map((id) => new mongoose.Types.ObjectId(id));
    await Promise.all(
      [Attempt, FollowUp, Activity, Settings, Cards, mongoose.connection.collection("practicesets"), mongoose.connection.collection("lessonstates")].map((model) =>
        model.deleteMany({ userId: { $in: ids } }),
      ),
    );
    students = [];
    await Decks.deleteMany({ _id: { $in: decks.splice(0) } });
  };
  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await forget();
  });
  afterAll(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });

  /* -------------------------------- The check route -------------------------------- */

  describe("a signed-in student's answer", () => {
    it("is saved once, marked by the server", async () => {
      const id = "p21-ball-slope";
      const res = await answer(id, true);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ valid: true, saved: true, feedback: { correct: true } });
      expect(res.body).not.toHaveProperty("recorded");
      const [saved, ...more] = await rows();
      expect(more).toEqual([]);
      expect(saved).toMatchObject({
        course: COURSE,
        topicId: "2.1",
        skill: "signed-area",
        section: "motion-graphs",
        point: "2.1.3",
        question: id,
        revision: 1,
        set: SET,
        correct: true,
        marks: 1,
        kind: "first",
        hint: false,
        day: DAY1,
        answer: { text: "15", unit: "m" },
      });
      expect(saved.at.getTime()).toBe(NOW);
      expect(await followUps()).toEqual([]);
      expect(await questionsOn(DAY1)).toBe(1);
    });

    it("keeps the choice order shown, and whether the hint was open", async () => {
      await answer("p21-swimmer", true, { order: ["d", "c", "b", "a"], hint: true });
      const [saved] = await rows();
      expect(saved).toMatchObject({ order: ["d", "c", "b", "a"], hint: true, answer: { choice: "b" } });
    });

    it("is marked by the server, whatever the browser claims", async () => {
      for (const claim of [{ correct: true }, { marks: 1 }, { kind: "delayed" }, { day: "2020-01-01" }, { userId: newStudent() }]) {
        const res = await send({ ...body("p21-cyclist", wrongAnswer("p21-cyclist")), ...claim });
        expect(res.status, JSON.stringify(claim)).toBe(400);
      }
      expect(await rows()).toEqual([]);
      const res = await answer("p21-cyclist", false);
      expect(res.body.feedback.correct).toBe(false);
      const [saved] = await rows();
      expect(saved).toMatchObject({ correct: false, marks: 0, misconception: slipOf("p21-cyclist") });
    });

    it("refuses a time sent by the browser", async () => {
      expect((await answer("p21-swimmer", true, { at: 1 })).status).toBe(400);
      expect(await rows()).toEqual([]);
    });

    it("saves once when the same submission is sent five times at once, with the same outcome", async () => {
      const payload = body("p21-ball-slope", wrongAnswer("p21-ball-slope"));
      const all = await Promise.all(Array.from({ length: 5 }, () => send(payload)));
      expect(all.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
      for (const res of all) expect(res.body).toEqual(all[0].body);
      expect(all[0].body).toMatchObject({ saved: true, feedback: { correct: false } });
      expect(await rows()).toHaveLength(1);
      expect(await questionsOn(DAY1)).toBe(1);
      expect(await followUps()).toMatchObject([{ skill: "signed-area", open: true, due: DAY2, answers: 1 }]);
    });

    it("saves once, and the same, when the same submission is sent again later", async () => {
      const payload = body("p21-ball-slope", wrongAnswer("p21-ball-slope"));
      const first = await send(payload);
      const again = await send(payload);
      expect(again.body).toEqual(first.body);
      expect(await rows()).toHaveLength(1);
      expect(await questionsOn(DAY1)).toBe(1);
    });

    it("gives the first answer back, and says so, for a second submission on the same question in the same set", async () => {
      const first = await answer("p21-ball-slope", false);
      const second = await send(body("p21-ball-slope", rightAnswer("p21-ball-slope"), { submission: uuid() }));
      expect(second.status).toBe(200);
      expect(second.body.feedback.correct).toBe(false);
      expect(second.body.feedback.misconception).toEqual(first.body.feedback.misconception);
      const [saved] = await rows();
      expect(second.body.recorded).toEqual({ submission: saved.submission, answer: saved.answer, hint: false, at: NOW });
      expect(second.body.saved).toBe(true);
      expect(await rows()).toHaveLength(1);
      expect(await questionsOn(DAY1)).toBe(1);
    });

    it("keeps the first answer's hint when a second submission says otherwise", async () => {
      await answer("p21-ball-slope", false, { hint: true });
      const second = await send(body("p21-ball-slope", rightAnswer("p21-ball-slope"), { hint: false }));
      expect(second.body.recorded.hint).toBe(true);
      expect((await rows())[0].hint).toBe(true);
    });

    it("saves one row when two different submissions arrive at once, and both are told the same outcome", async () => {
      const right = body("p21-ball-slope", rightAnswer("p21-ball-slope"));
      const wrong = body("p21-ball-slope", wrongAnswer("p21-ball-slope"));
      const [a, b] = await Promise.all([send(right), send(wrong)]);
      const saved = await rows();
      expect(saved).toHaveLength(1);
      for (const res of [a, b]) {
        expect(res.status).toBe(200);
        expect(res.body.feedback.correct).toBe(saved[0].correct);
        expect(res.body.saved).toBe(true);
      }
      // Whoever lost is shown what was kept.
      const lost = [a, b].filter((r) => "recorded" in r.body);
      expect(lost).toHaveLength(1);
      expect(lost[0].body.recorded.submission).toBe(saved[0].submission);
      expect(await questionsOn(DAY1)).toBe(1);
    });

    it("saves a different question in the same set, and the same question in another set, as separate answers", async () => {
      await answer("p21-ball-slope", true);
      await answer("p21-robot", true);
      await send(body("p21-ball-slope", rightAnswer("p21-ball-slope"), { set: uuid() }));
      const saved = await rows();
      expect(saved).toHaveLength(3);
      expect(saved.map((r) => r.kind)).toEqual(["first", "first", "repeat"]);
      // A question answered again isn't new, so it adds nothing to the day.
      expect(await questionsOn(DAY1)).toBe(2);
    });

    it("saves nothing, and says so, when the session belongs to someone else", async () => {
      const other = newSignedIn();
      const res = await answer("p21-ball-slope", false);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ valid: true, saved: false, feedback: { correct: false } });
      for (const id of [student, other]) {
        expect(await rows(id)).toEqual([]);
        expect(await followUps(id)).toEqual([]);
        expect(await activityRows(id)).toEqual([]);
      }
    });

    it("saves nothing when nobody is signed in any more", async () => {
      env.session.current = null;
      const res = await answer("p21-ball-slope", false);
      expect(res.body).toMatchObject({ saved: false, feedback: { correct: false } });
      expect(await rows()).toEqual([]);
    });

    it("saves nothing for a guest, and doesn't say it was saved", async () => {
      const res = await send(body("p21-ball-slope", wrongAnswer("p21-ball-slope"), { account: undefined, set: undefined }));
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ valid: true, feedback: { correct: false } });
      expect(res.body).not.toHaveProperty("saved");
      expect(await rows()).toEqual([]);
      expect(await activityRows()).toEqual([]);
      expect(await Settings.countDocuments({ userId: student })).toBe(0);
    });

    it("saves nothing while signed in when the browser didn't say where it was answered", async () => {
      const res = await send(body("p21-ball-slope", wrongAnswer("p21-ball-slope"), { set: undefined }));
      expect(res.body).toMatchObject({ valid: true, feedback: { correct: false } });
      expect(await rows()).toEqual([]);
    });

    it("answers 422 and writes nothing for an answer that can't be marked", async () => {
      for (const [id, answer] of [
        ["p21-ball-slope", {}],
        ["p21-ball-slope", { text: "15" }],
        ["p21-ball-slope", { text: "15", unit: "kg" }],
        ["p21-ball-slope", { text: "1+1", unit: "m" }],
        ["p21-swimmer", {}],
        ["p21-swimmer", { choice: "z" }],
      ] as const) {
        const res = await send(body(id, answer));
        expect(res.status, JSON.stringify(answer)).toBe(422);
        expect(res.body).toMatchObject({ valid: false });
      }
      expect(await rows()).toEqual([]);
      expect(await activityRows()).toEqual([]);
      expect(await followUps()).toEqual([]);
    });

    it("answers 410 and writes nothing for a question that is gone or never was", async () => {
      expect((await send(body("p21-nope", { choice: "a" }))).status).toBe(410);
      expect((await send(body("p21-swimmer", { choice: "a" }, { revision: 9 }))).status).toBe(410);
      env.withdrawn.add("p21-swimmer");
      expect((await send(body("p21-swimmer", { choice: "a" }))).status).toBe(410);
      expect(await rows()).toEqual([]);
    });

    it("answers 404 and writes nothing while the pilot is off", async () => {
      vi.stubEnv("PHYSICS_9702_PILOT", "");
      expect((await answer("p21-ball-slope", false)).status).toBe(404);
      expect(await rows()).toEqual([]);
    });
  });

  describe("a failure while saving", () => {
    const quiet = () => vi.spyOn(console, "error").mockImplementation(() => {});

    it("still gives the feedback, says it wasn't saved, and saves when sent again", async () => {
      const log = quiet();
      const spy = vi.spyOn(Attempt, "create").mockRejectedValueOnce(new Error("down") as never);
      const payload = body("p21-ball-slope", wrongAnswer("p21-ball-slope"));
      const failed = await send(payload);
      expect(failed.status).toBe(200);
      expect(failed.body).toMatchObject({ valid: true, saved: false, feedback: { correct: false } });
      expect(log).toHaveBeenCalledWith("Saving a practice answer failed:", expect.any(Error));
      expect(await rows()).toEqual([]);
      expect(await activityRows()).toEqual([]);
      spy.mockRestore();

      const retried = await send(payload);
      expect(retried.body).toMatchObject({ saved: true, feedback: failed.body.feedback });
      expect(await rows()).toHaveLength(1);
      expect(await questionsOn(DAY1)).toBe(1);
    });

    it("puts right a save that stopped half way, without counting twice", async () => {
      quiet();
      const spy = vi.spyOn(Activity, "updateOne").mockRejectedValueOnce(new Error("down") as never);
      const payload = body("p21-ball-slope", wrongAnswer("p21-ball-slope"));
      const failed = await send(payload);
      expect(failed.body.saved).toBe(false);
      // The answer got in, but its day was never counted.
      expect(await rows()).toHaveLength(1);
      expect(await activityRows()).toEqual([]);
      spy.mockRestore();

      const retried = await send(payload);
      expect(retried.body.saved).toBe(true);
      expect(await rows()).toHaveLength(1);
      expect(await questionsOn(DAY1)).toBe(1);
      await send(payload);
      expect(await questionsOn(DAY1)).toBe(1);
    });

    it("puts right a follow-up that was never written", async () => {
      quiet();
      const spy = vi.spyOn(FollowUp, "updateOne").mockRejectedValueOnce(new Error("down") as never);
      const payload = body("p21-ball-slope", wrongAnswer("p21-ball-slope"));
      expect((await send(payload)).body.saved).toBe(false);
      expect(await rows()).toHaveLength(1);
      expect(await followUps()).toEqual([]);
      spy.mockRestore();
      expect((await send(payload)).body.saved).toBe(true);
      expect(await followUps()).toMatchObject([{ skill: "signed-area", open: true, due: DAY2 }]);
      expect(await rows()).toHaveLength(1);
    });

    it("gives the notebook what the answers show even when the follow-up was never written, once any later answer is saved", async () => {
      quiet();
      const spy = vi.spyOn(FollowUp, "updateOne").mockRejectedValueOnce(new Error("down") as never);
      await answer("p21-ball-slope", false);
      spy.mockRestore();
      await answer("p21-robot", true, { extra: true });
      expect(await followUps()).toMatchObject([{ skill: "signed-area", open: true }]);
      expect(item((await notebook()).body)).toMatchObject({ status: "later", due: DAY2 });
    });
  });

  /* ------------------------------------- Tomorrow ------------------------------------- */

  describe("the exit test: a missed idea comes back tomorrow", () => {
    const MISSED = "p21-ball-slope";
    /** The ordinary questions a similar one may be drawn from. Either is fair, so the tests take whichever comes. */
    const SIMILAR = ["p21-cable-car", "p21-drone"];
    /** Every other question on the idea that isn't kept back. */
    const ORDINARY = ["p21-robot", ...SIMILAR];
    /** Kept back for a later day. Until Phase 7.5.3 this was the drone, which is the robot's question mirrored. */
    const RESERVE = "p21-shuttle";
    const dayOne = async () => {
      const miss = await answer(MISSED, false);
      expect(miss.body).toMatchObject({ saved: true, feedback: { correct: false, misconception: { id: "distance-as-displacement" } } });
      const next = await send({ course: COURSE, id: MISSED, seen: [], current: [MISSED], account: clerk }, similar);
      expect(next.body.items).toMatchObject([{ seen: "new" }]);
      const given: string = next.body.items[0].ref.id;
      expect(SIMILAR).toContain(given);
      const retry = await answer(given, true, { extra: true });
      expect(retry.body).toMatchObject({ saved: true, feedback: { correct: true } });
      return given;
    };
    const reviewSet = (extra: Record<string, unknown> = {}) =>
      send({ course: COURSE, topics: ["2.1"], count: 5, seen: [], review: ["signed-area"], account: clerk, ...extra }, setRoute);

    it("stays open after a correct similar question on the same day, and waits in the notebook", async () => {
      await dayOne();
      const nb = (await notebook()).body;
      expect(nb.today).toBe(DAY1);
      expect(nb.items).toHaveLength(1);
      expect(item(nb)).toMatchObject({
        skill: "signed-area",
        status: "later",
        due: DAY2,
        missedOn: DAY1,
        more: true,
        mixUp: expect.stringContaining("distance"),
      });
      expect(item(nb)).not.toHaveProperty("clearedOn");
      expect(types.countOf(nb, "due")).toBe(0);
      expect(types.countOf(nb, "later")).toBe(1);
      expect(await followUps()).toMatchObject([{ skill: "signed-area", open: true, due: DAY2, answers: 2 }]);
      expect((await rows()).map((r) => r.kind)).toEqual(["first", "retry"]);
      // Both were new questions, so both count towards the day. The retry is not first-try evidence.
      expect(await questionsOn(DAY1)).toBe(2);
    });

    it("is due with a test clock a day on, and gives a question never seen before", async () => {
      await dayOne();
      env.days = 1;
      const nb = (await notebook()).body;
      expect(nb.today).toBe(DAY2);
      expect(item(nb)).toMatchObject({ status: "due", due: DAY2 });
      expect(types.countOf(nb, "due")).toBe(1);

      const set = await reviewSet();
      expect(set.status).toBe(200);
      expect(set.body.items).toMatchObject([{ ref: { id: RESERVE }, skill: "signed-area", seen: "new", review: true }]);
      expect(set.body.questions.map((q: { id: string }) => q.id)).toEqual([RESERVE]);
      expect(set.body.gaps).toEqual([]);
      // Nothing from before, on this device or any other.
      const answered = (await rows()).map((r) => r.question);
      expect(answered).not.toContain(RESERVE);
      // Even if the browser says nothing was seen, the account knows.
      expect(set.body.items.map((i: { ref: { id: string } }) => i.ref.id)).not.toContain(MISSED);
    });

    it("clears after an unhinted correct answer to it, and leaves the due count", async () => {
      await dayOne();
      env.days = 1;
      const res = await answer(RESERVE, true, { set: uuid() });
      expect(res.body).toMatchObject({ saved: true, feedback: { correct: true } });
      expect((await rows()).map((r) => r.kind)).toEqual(["first", "retry", "delayed"]);
      expect(await followUps()).toMatchObject([{ skill: "signed-area", open: false }]);

      // The ordinary notebook lists only ideas that are open. The detailed one keeps what was cleared.
      const open = (await notebook()).body;
      expect(open.items).toEqual([]);
      expect(types.countOf(open, "due", "later", "gap")).toBe(0);
      const nb = (await notebook({ detail: true })).body;
      expect(item(nb)).toMatchObject({ status: "cleared", clearedOn: DAY2, missedOn: DAY1 });
      expect(types.countOf(nb, "due", "later", "gap")).toBe(0);
      // The first miss and the delayed check count. The extra question straight after the miss does not.
      expect(nb.evidence).toEqual({ answered: 2, right: 1 });
      expect(open.evidence).toEqual(nb.evidence);
      expect(await questionsOn(DAY2)).toBe(1);
    });

    it("opens again, due the day after, when the check is wrong", async () => {
      const given = await dayOne();
      for (const id of ORDINARY.filter((q) => q !== given)) await answer(id, true, { extra: true });
      env.days = 1;
      const res = await answer(RESERVE, false, { set: uuid() });
      expect(res.body).toMatchObject({ saved: true, feedback: { correct: false, misconception: { id: slipOf(RESERVE) } } });
      expect(await followUps()).toMatchObject([{ skill: "signed-area", open: true, due: DAY3, answers: 5 }]);

      const nb = (await notebook()).body;
      // The idea is still open and its next check is the day after. Every question on it has been used, so it
      // waits as a gap in the content, never against the student.
      expect(item(nb)).toMatchObject({ status: "gap", due: DAY3, missedOn: DAY2, more: false });
      expect(item(nb)).not.toHaveProperty("clearedOn");
      expect(types.countOf(nb, "due")).toBe(0);
      const set = await reviewSet();
      expect(set.body.items).toEqual([]);
      expect(set.body.gaps).toMatchObject([{ skill: "signed-area" }]);
    });

    // Phase 7.5.5, audit A13: nothing new is left, so the student may repeat a question. It is practice only.
    it("offers a labelled repeat once every question is used, and a right answer to it clears nothing", async () => {
      const given = await dayOne();
      for (const id of ORDINARY.filter((q) => q !== given)) await answer(id, true, { extra: true });
      env.days = 1;
      await answer(RESERVE, false, { set: uuid() });
      const before = (await notebook({ detail: true })).body;
      expect(item(before)).toMatchObject({ status: "gap", due: DAY3 });

      // Without asking, there is nothing: the gap is told as it is.
      expect((await reviewSet()).body.items).toEqual([]);
      // Asked for, it is a question answered longest ago, marked as a repeat and not as a check.
      // The test's clock stands still within a day, so any of the first day's four may come. Never the newest.
      const set = await reviewSet({ repeats: true });
      expect(set.status).toBe(200);
      expect(set.body.items).toMatchObject([{ skill: "signed-area", seen: "repeat" }]);
      expect(set.body.items[0]).not.toHaveProperty("review");
      const again: string = set.body.items[0].ref.id;
      expect([MISSED, ...ORDINARY]).toContain(again);
      expect(again).not.toBe(RESERVE);

      // The same day, and the day the check is due: right both times, and still open.
      for (const days of [1, 2, 9]) {
        env.days = days;
        const res = await send(body(again, rightAnswer(again), { set: uuid() }));
        expect(res.body).toMatchObject({ saved: true, feedback: { correct: true } });
      }
      expect((await rows()).filter((r) => r.kind === "repeat")).toHaveLength(3);
      expect(await followUps()).toMatchObject([{ skill: "signed-area", open: true }]);
      const after = (await notebook({ detail: true })).body;
      expect(item(after)).toMatchObject({ status: "gap", missedOn: DAY2 });
      expect(item(after)).not.toHaveProperty("clearedOn");
      expect(types.countOf(after, "cleared")).toBe(0);
      // Repeats are not evidence: the first-try count is what it was.
      expect(after.evidence).toEqual(before.evidence);
      // And staff still see that this idea has run out for one student.
      const gaps = await notebookLib.contentGaps((await bank.practiceCourse(COURSE))!);
      expect(gaps).toMatchObject([{ skill: "signed-area", students: 1 }]);
    });

    it("stays open, checked once more the day after, when the check was answered with the hint", async () => {
      await dayOne();
      env.days = 1;
      await answer(RESERVE, true, { set: uuid(), hint: true });
      expect(await followUps()).toMatchObject([{ skill: "signed-area", open: true, due: DAY3 }]);
      const nb = (await notebook()).body;
      expect(item(nb)).toMatchObject({ hinted: true, due: DAY3, missedOn: DAY1 });
      expect(item(nb)?.status).not.toBe("cleared");
      expect(types.countOf(nb, "due")).toBe(0);
    });

    it("is not cleared by the same question answered again on the later day", async () => {
      await dayOne();
      env.days = 1;
      const res = await send(body(MISSED, rightAnswer(MISSED), { set: uuid() }));
      expect(res.body.saved).toBe(true);
      expect((await rows()).map((r) => r.kind)).toEqual(["first", "retry", "repeat"]);
      // Still due: going over the missed question is not a new question on the idea.
      expect(item((await notebook()).body)).toMatchObject({ status: "due", due: DAY2 });
      expect(await followUps()).toMatchObject([{ open: true }]);
    });

    it("is not cleared by a correct answer on the same day, however many", async () => {
      await dayOne();
      await answer(RESERVE, true, { set: uuid() });
      expect(await followUps()).toMatchObject([{ open: true }]);
      expect(item((await notebook()).body)?.status).not.toBe("cleared");
    });

    it("reopens when a cleared idea is missed again", async () => {
      await dayOne();
      env.days = 1;
      await answer(RESERVE, true, { set: uuid() });
      expect(await followUps()).toMatchObject([{ open: false }]);
      env.days = 2;
      await answer("p21-ball-slope", false, { set: uuid() });
      // Answered before, so a repeat: it is not a new miss on the idea's evidence, but it is still a miss.
      expect(await followUps()).toMatchObject([{ open: true, due: "2026-12-24" }]);
      expect(item((await notebook()).body)).toMatchObject({ missedOn: "2026-12-23", due: "2026-12-24" });
    });

    it("counts both days in the streak, and neither as cards", async () => {
      await dayOne();
      env.days = 1;
      await answer(RESERVE, true, { set: uuid() });
      const today = await activity.getToday(student, new Date(NOW + 24 * HOUR));
      expect(today).toMatchObject({ streak: 2, studiedToday: true, doneToday: 0 });
    });
  });

  /* ------------------------------ The marking contract ------------------------------ */

  // Audit finding A01: 20.55 m was marked right for 20.25 m, and that cleared a missed idea.
  describe("a later-day check is marked by the stated rule", () => {
    const MISSED = "p21-landing";
    const RESERVE = "p21-cyclist-brakes";
    const SKILL = "choose-equation";
    const miss = async () => {
      expect((await answer(MISSED, false)).body).toMatchObject({ saved: true, feedback: { correct: false } });
      expect(await followUps()).toMatchObject([{ skill: SKILL, open: true, due: DAY2 }]);
      env.days = 1;
    };
    const later = (text: string, extra: Record<string, unknown> = {}) => send(body(RESERVE, { text, unit: "m" }, { revision: 2, set: uuid(), ...extra }));

    it("asks the revision that states the rule", async () => {
      await miss();
      const set = await send({ course: COURSE, topics: ["2.1"], count: 5, seen: [], review: [SKILL], account: clerk }, setRoute);
      expect(set.body.items).toMatchObject([{ ref: { id: RESERVE, revision: 2 }, skill: SKILL, review: true }]);
    });

    it("stays open after a value that is only near the answer", async () => {
      await miss();
      const res = await later("20.55");
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ valid: true, saved: true, feedback: { correct: false } });
      expect((await rows()).map((r) => [r.kind, r.revision, r.correct])).toEqual([["first", 1, false], ["delayed", 2, false]]);
      expect(await followUps()).toMatchObject([{ skill: SKILL, open: true, due: DAY3 }]);
      expect(item((await notebook({ detail: true })).body, SKILL)?.status).not.toBe("cleared");
    });

    it.each(["20.25", "20", "2.0e1", "20.3"])("clears after %s, a correct way to write the answer", async (text) => {
      await miss();
      expect((await later(text)).body).toMatchObject({ valid: true, saved: true, feedback: { correct: true } });
      expect(await followUps()).toMatchObject([{ skill: SKILL, open: false }]);
    });

    it("an answer that can't be marked uses nothing up, and the next one still counts", async () => {
      await miss();
      for (const answer of [{ text: "abc", unit: "m" }, { text: "20.25" }, { text: "20.25 m", unit: "s" }, { text: "2", unit: "m" }]) {
        const res = await send(body(RESERVE, answer, { revision: 2, set: uuid() }));
        expect(res.status, JSON.stringify(answer)).toBe(422);
        expect(res.body.valid).toBe(false);
      }
      expect((await rows()).map((r) => r.kind)).toEqual(["first"]);
      expect(await followUps()).toMatchObject([{ open: true, due: DAY2, answers: 1 }]);
      expect(await questionsOn(DAY2)).toBeUndefined();
      await later("20.25");
      expect(await followUps()).toMatchObject([{ open: false }]);
    });

    it("stays open when the right answer came with the hint", async () => {
      await miss();
      expect((await later("20.25", { hint: true })).body.feedback.correct).toBe(true);
      expect(await followUps()).toMatchObject([{ skill: SKILL, open: true, due: DAY3 }]);
    });

    it("counts one answer when the same submission is sent three times", async () => {
      await miss();
      const payload = body(RESERVE, { text: "20.55", unit: "m" }, { revision: 2, set: uuid() });
      const replies = [await send(payload), await send(payload), await send(payload)];
      expect(replies.map((r) => r.body.feedback.correct)).toEqual([false, false, false]);
      expect((await rows()).map((r) => r.kind)).toEqual(["first", "delayed"]);
      expect(await questionsOn(DAY2)).toBe(1);
    });

    it("a set made before the rule is finished under the rule it started with", async () => {
      // Revision 1 is kept so a saved set reads as it did. New sets never ask it.
      await miss();
      const old = await send(body(RESERVE, { text: "20.55", unit: "m" }, { revision: 1, set: uuid() }));
      expect(old.body).toMatchObject({ valid: true, feedback: { correct: true } });
    });
  });

  /* ---------------------------------- Other students ---------------------------------- */

  describe("another student", () => {
    it("sees none of it in the notebook, the set or the similar question", async () => {
      await answer("p21-ball-slope", false);
      await answer("p21-robot", true, { extra: true });
      await answer("p21-cable-car", true, { extra: true });
      await answer("p21-drone", true, { extra: true });
      const other = newSignedIn();
      const otherClerk = `clerk_${other}`;

      const nb = (await notebook({}, other)).body;
      expect(nb).toMatchObject({ items: [], evidence: { answered: 0, right: 0 } });

      // The first student has used every ordinary question on the idea. The second hasn't.
      signIn(student);
      const mine = await send({ course: COURSE, topics: ["2.1"], section: "motion-graphs", count: 20, seen: [], account: clerk }, setRoute);
      signIn(other);
      const theirs = await send({ course: COURSE, topics: ["2.1"], section: "motion-graphs", count: 20, seen: [], account: otherClerk }, setRoute);
      const ids = (res: { body: { items: { ref: { id: string } }[] } }) => res.body.items.map((i) => i.ref.id);
      expect(ids(mine)).not.toContain("p21-ball-slope");
      expect(ids(mine)).not.toContain("p21-robot");
      expect(ids(theirs)).toEqual(expect.arrayContaining(["p21-ball-slope", "p21-robot"]));

      signIn(student);
      const similarMine = await send({ course: COURSE, id: "p21-ball-slope", seen: [], current: ["p21-ball-slope"], account: clerk }, similar);
      signIn(other);
      const similarTheirs = await send({ course: COURSE, id: "p21-ball-slope", seen: [], current: ["p21-ball-slope"], account: otherClerk }, similar);
      expect(similarMine.body.items).toMatchObject([{ seen: "repeat" }]);
      expect(similarTheirs.body.items).toMatchObject([{ seen: "new" }]);
      expect(["p21-cable-car", "p21-drone"]).toContain(similarTheirs.body.items[0].ref.id);

      // The second student's own review set is for their own misses.
      const review = await send({ course: COURSE, topics: ["2.1"], count: 5, seen: [], review: ["signed-area"], account: otherClerk }, setRoute);
      expect(review.body.items).toMatchObject([{ ref: { id: "p21-shuttle" } }]);
    });

    it("keeps their answers apart even when the set and the submission look the same", async () => {
      const submission = uuid();
      await answer("p21-ball-slope", false, { submission });
      const other = newSignedIn();
      signIn(other);
      const res = await send(body("p21-ball-slope", rightAnswer("p21-ball-slope"), { submission, account: `clerk_${other}` }));
      expect(res.body).toMatchObject({ saved: true, feedback: { correct: true } });
      expect(res.body).not.toHaveProperty("recorded");
      expect(await rows(student)).toMatchObject([{ correct: false }]);
      expect(await rows(other)).toMatchObject([{ correct: true }]);
      expect(await questionsOn(DAY1, student)).toBe(1);
      expect(await questionsOn(DAY1, other)).toBe(1);
    });

    it("cannot read the notebook while signed in as someone else", async () => {
      await answer("p21-ball-slope", false);
      const other = newSignedIn();
      signIn(other);
      const res = await send({ course: COURSE, account: clerk, today: DAY1 }, notebookRoute);
      expect(res.status).toBe(409);
      expect(JSON.stringify(res.body)).not.toContain("signed-area");
    });

    it("cannot read the notebook when signed out", async () => {
      await answer("p21-ball-slope", false);
      env.session.current = null;
      expect((await send({ course: COURSE, account: clerk, today: DAY1 }, notebookRoute)).status).toBe(409);
    });
  });

  /* ------------------------------------ Activity ------------------------------------ */

  describe("practice and study days", () => {
    const cardRow = (userId: string, deck = new mongoose.Types.ObjectId()) => ({
      userId: new mongoose.Types.ObjectId(userId),
      deckId: deck,
      cardId: "c1",
      due: new Date(NOW - 2 * HOUR),
      lastReview: new Date(NOW - 48 * HOUR),
      interval: 1,
      stability: 2,
      difficulty: 5,
      reps: 2,
      lapses: 0,
      state: 2,
      lastRating: "got_it",
    });

    it("makes today a study day when only practice was done, without touching the cards or the goal", async () => {
      await activity.recordActivity(student, "cards", [new Date(NOW - 2 * 24 * HOUR), new Date(NOW - 24 * HOUR)], "UTC");
      await mongoose.connection.collection("studysettings").insertOne({ userId: new mongoose.Types.ObjectId(student), dailyGoal: 10, timeZone: "UTC" });
      expect(await activity.getToday(student, new Date(NOW))).toMatchObject({ streak: 2, studiedToday: false, goal: 10, doneToday: 0 });

      await answer("p21-ball-slope", true);
      await answer("p21-swimmer", true);

      expect(await activity.getToday(student, new Date(NOW))).toEqual({ streak: 3, studiedToday: true, goal: 10, doneToday: 0, timeZone: "UTC" });
      const [today] = (await activityRows()).filter((r) => r.day === DAY1);
      expect(today.counts).toMatchObject({ questions: 2 });
      expect(today.counts.cards ?? 0).toBe(0);
      expect((await activityRows()).filter((r) => r.day !== DAY1).every((r) => r.counts.cards === 1 && r.counts.questions === undefined)).toBe(true);
    });

    it("leaves a card streak and the due queue exactly as they were", async () => {
      const deck = new mongoose.Types.ObjectId();
      decks.push(deck);
      await Decks.collection.insertOne({ _id: deck, live: { cards: [{ id: "c1" }, { id: "c2" }] } });
      await Cards.create(cardRow(student, deck));
      await Cards.create({ ...cardRow(student, deck), cardId: "c2", due: new Date(NOW + 5 * 24 * HOUR) });
      const before = { cards: await Cards.find({ userId: student }).sort({ cardId: 1 }).lean(), due: await progress.countDue(student) };
      expect(before.due).toBe(1);

      await answer("p21-ball-slope", false);
      await answer("p21-robot", true, { extra: true });

      const after = { cards: await Cards.find({ userId: student }).sort({ cardId: 1 }).lean(), due: await progress.countDue(student) };
      expect(after).toEqual(before);
    });

    it("counts only new questions, so going over old ones adds nothing", async () => {
      await answer("p21-ball-slope", true);
      await send(body("p21-ball-slope", rightAnswer("p21-ball-slope"), { set: uuid() }));
      await send(body("p21-ball-slope", rightAnswer("p21-ball-slope"), { set: uuid() }));
      expect(await Attempt.countDocuments({ userId: student })).toBe(3);
      expect(await questionsOn(DAY1)).toBe(1);
    });

    it("does not count a question that can't be marked, or an answer that wasn't saved", async () => {
      await send(body("p21-ball-slope", {}));
      env.session.current = null;
      await answer("p21-ball-slope", true);
      expect(await activityRows()).toEqual([]);
      expect(await activity.getToday(student, new Date(NOW))).toMatchObject({ streak: 0, studiedToday: false });
    });
  });

  /* ------------------------------------ Time zones ------------------------------------ */

  describe("time zones", () => {
    const zoned = async (zone: string, at: string) => {
      const id = newSignedIn();
      vi.setSystemTime(Date.parse(at));
      await answer("p21-ball-slope", false, { timeZone: zone, account: `clerk_${id}`, set: uuid() });
      return id;
    };

    it("gives each student the day and the due day of their own calendar", async () => {
      // 20:00 UTC is 09:00 the next morning in Auckland and noon in Los Angeles.
      const auckland = await zoned("Pacific/Auckland", "2026-12-21T20:00:00Z");
      const la = await zoned("America/Los_Angeles", "2026-12-21T20:00:00Z");
      expect(await rows(auckland)).toMatchObject([{ day: "2026-12-22" }]);
      expect(await rows(la)).toMatchObject([{ day: "2026-12-21" }]);
      expect(await followUps(auckland)).toMatchObject([{ due: "2026-12-23" }]);
      expect(await followUps(la)).toMatchObject([{ due: "2026-12-22" }]);
      expect((await activityRows(auckland)).map((r) => r.day)).toEqual(["2026-12-22"]);
      expect((await activityRows(la)).map((r) => r.day)).toEqual(["2026-12-21"]);
      expect((await Settings.findOne({ userId: auckland }).lean<any>())?.timeZone).toBe("Pacific/Auckland");
      expect((await Settings.findOne({ userId: la }).lean<any>())?.timeZone).toBe("America/Los_Angeles");
    });

    it("is due for one student and not for the other at the same moment", async () => {
      const auckland = await zoned("Pacific/Auckland", "2026-12-21T05:00:00Z"); // 18:00 on the 21st
      const la = await zoned("America/Los_Angeles", "2026-12-21T20:00:00Z"); // noon on the 21st
      // 05:00 UTC the next day: 18:00 on the 22nd in Auckland, 21:00 on the 21st in Los Angeles.
      vi.setSystemTime(Date.parse("2026-12-22T05:00:00Z"));
      const forAuckland = (await notebook({ timeZone: "Pacific/Auckland" }, auckland)).body;
      const forLa = (await notebook({ timeZone: "America/Los_Angeles" }, la)).body;
      expect(forAuckland.today).toBe("2026-12-22");
      expect(forLa.today).toBe("2026-12-21");
      expect(item(forAuckland)).toMatchObject({ status: "due", due: "2026-12-22" });
      expect(item(forLa)).toMatchObject({ status: "later", due: "2026-12-22" });
    });

    it("uses the saved zone when the browser doesn't send one, and a real browser zone when it changes", async () => {
      vi.setSystemTime(Date.parse("2026-12-21T20:00:00Z"));
      await answer("p21-ball-slope", true, { timeZone: "Pacific/Auckland" });
      await answer("p21-swimmer", true, { timeZone: undefined });
      expect((await rows()).map((r) => r.day)).toEqual(["2026-12-22", "2026-12-22"]);
      await answer("p21-cyclist", true, { timeZone: "Not/AZone" });
      expect((await rows()).map((r) => r.day)).toEqual(["2026-12-22", "2026-12-22", "2026-12-22"]);
      expect((await Settings.findOne({ userId: student }).lean<any>())?.timeZone).toBe("Pacific/Auckland");
    });

    it("counts a day in the zone the answer was given in, even when the zone changes later", async () => {
      vi.setSystemTime(Date.parse("2026-12-21T20:00:00Z"));
      await answer("p21-ball-slope", true, { timeZone: "Pacific/Auckland" });
      await answer("p21-swimmer", true, { timeZone: "America/Los_Angeles" });
      expect((await rows()).map((r) => r.day)).toEqual(["2026-12-22", "2026-12-21"]);
    });
  });

  /* --------------------------------- Withdrawn questions --------------------------------- */

  describe("a withdrawn question", () => {
    it("leaves the evidence denominator, and stops showing as a miss", async () => {
      await answer("p21-swimmer", true);
      await answer("p21-cyclist", false);
      expect((await notebook()).body.evidence).toEqual({ answered: 2, right: 1 });
      expect(item((await notebook()).body, "distance-displacement")).toMatchObject({ status: "later" });

      env.withdrawn.add("p21-cyclist");
      const nb = (await notebook()).body;
      expect(nb.evidence).toEqual({ answered: 1, right: 1 });
      expect(nb.items).toEqual([]);
      // What the student answered is kept: only what it means has changed.
      expect(await rows()).toHaveLength(2);
    });

    it("never turns an earlier right answer into a mistake", async () => {
      await answer("p21-cyclist", true);
      env.withdrawn.add("p21-cyclist");
      const nb = (await notebook()).body;
      expect(nb.items).toEqual([]);
      expect(nb.evidence).toEqual({ answered: 0, right: 0 });
    });

    it("leaves the other misses on the idea as they were", async () => {
      await answer("p21-cyclist", false);
      await answer("p21-swimmer", false, { set: uuid() });
      env.withdrawn.add("p21-cyclist");
      expect(item((await notebook()).body, "distance-displacement")).toMatchObject({ status: "later", due: DAY2, missedOn: DAY1 });
    });

    it("leaves no open follow-up behind when the only miss on the idea was on it", async () => {
      await answer("p21-cyclist", false);
      expect(await followUps()).toMatchObject([{ skill: "distance-displacement", open: true }]);
      env.withdrawn.add("p21-cyclist");
      // Any later answer on the idea works its follow-up out again, and nothing is left to check.
      await answer("p21-swimmer", true, { set: uuid() });
      expect((await followUps()).filter((f) => f.open)).toEqual([]);
    });

    it("is skipped when a later answer would have counted it, and is no longer asked for or saved", async () => {
      env.withdrawn.add("p21-cyclist");
      expect((await answer("p21-cyclist", false)).status).toBe(410);
      expect(await rows()).toEqual([]);
      const set = await send({ course: COURSE, topics: ["2.1"], section: "motion-graphs", count: 20, seen: [], account: clerk }, setRoute);
      expect(set.body.items.map((i: { ref: { id: string } }) => i.ref.id)).not.toContain("p21-cyclist");
    });

    it("is never the question that clears an idea", async () => {
      // `p21-cart-readings` is the reserve for this idea. If it's withdrawn, nothing new is left to clear it.
      await answer("p21-train-sign", false);
      await answer("p21-trolley-sign", true, { extra: true });
      await answer("p21-skateboarder", true, { extra: true });
      env.withdrawn.add("p21-cart-readings");
      env.days = 1;
      const nb = (await notebook()).body;
      expect(item(nb, "acceleration-sign")).toMatchObject({ status: "gap", due: DAY2 });
      const set = await send({ course: COURSE, topics: ["2.1"], count: 5, seen: [], review: ["acceleration-sign"], account: clerk }, setRoute);
      expect(set.body.items).toEqual([]);
      expect(set.body.gaps).toMatchObject([{ skill: "acceleration-sign" }]);
    });
  });

  /* ------------------------------ The notebook, guest and account ------------------------------ */

  describe("the notebook for a guest", () => {
    const guestAnswer = (id: string, ok: boolean, offsetDays: number, extra: Record<string, unknown> = {}): GuestAnswer => {
      const at = NOW + offsetDays * 24 * HOUR;
      return { submission: uuid(), set: SET, id, revision: 1, answer: ok ? rightAnswer(id) : wrongAnswer(id), hint: false, at, day: new Date(at).toISOString().slice(0, 10), ...extra };
    };
    // Rows with no student, or with these answers. Other suites may be writing to this database too.
    const totals = async () => {
      const mine = { userId: { $in: [null, new mongoose.Types.ObjectId(student)] } };
      return Promise.all([Attempt, FollowUp, Activity, Settings].map((model: any) => model.collection.countDocuments(mine)));
    };

    it("works out the same as the account's, for the same answers, and stores nothing", async () => {
      const plan = [
        guestAnswer("p21-ball-slope", false, 0),
        guestAnswer("p21-robot", true, 0, { extra: true }),
        guestAnswer("p21-cyclist", false, 0),
        guestAnswer("p21-swimmer", true, 0, { set: uuid() }),
        guestAnswer("p21-fetch", true, 0, { set: uuid() }),
        guestAnswer("p21-drone", true, 1, { set: uuid() }),
        guestAnswer("p21-lift", false, 1, { set: uuid() }),
      ];
      const guest = await send({ course: COURSE, today: DAY2, answers: plan, detail: true }, notebookRoute);
      expect(guest.status).toBe(200);

      // The same answers, in the same order, from an account.
      for (const a of plan) {
        env.days = a.day === DAY2 ? 1 : 0;
        await send(body(a.id, a.answer, { submission: a.submission, set: a.set, extra: a.extra }));
      }
      env.days = 1;
      const account = await notebook({ detail: true });
      expect(account.status).toBe(200);
      expect(guest.body).toEqual(account.body);
      expect(guest.body.items.map((i: { skill: string; status: string }) => [i.skill, i.status])).toEqual([
        ["distance-displacement", "gap"],
        ["signed-area", "cleared"],
      ]);

      // The guest's own copy kept nothing.
      const stored = await totals();
      await send({ course: COURSE, today: DAY2, answers: plan, detail: true }, notebookRoute);
      expect(await totals()).toEqual(stored);
    });

    it("stores nothing at all", async () => {
      const before = await totals();
      const given = guestAnswer("p21-ball-slope", false, 0);
      const res = await send({ course: COURSE, today: DAY1, answers: [given] }, notebookRoute);
      expect(res.status).toBe(200);
      expect(item(res.body)).toMatchObject({ status: "later", due: DAY2 });
      expect(await totals()).toEqual(before);
      expect(await Attempt.exists({ submission: given.submission })).toBeNull();
    });

    it("marks the answers again, and ignores an answer that can't be marked or a question that's gone", async () => {
      const bad = [
        guestAnswer("p21-ball-slope", true, 0, { answer: {} }),
        guestAnswer("p21-swimmer", false, 0, { id: "p21-nope" }),
        guestAnswer("p21-cyclist", false, 0, { revision: 9 }),
      ];
      env.withdrawn.add("p21-swimmer");
      const res = await send({ course: COURSE, today: DAY1, answers: [...bad, guestAnswer("p21-swimmer", false, 0)] }, notebookRoute);
      expect(res.body).toMatchObject({ items: [], evidence: { answered: 0, right: 0 } });
    });

    it("counts a repeated submission once", async () => {
      const once = guestAnswer("p21-ball-slope", false, 0);
      const res = await send({ course: COURSE, today: DAY1, answers: [once, once, { ...once }] }, notebookRoute);
      expect(res.body.evidence).toEqual({ answered: 1, right: 0 });
    });

    it("is built from nothing for a guest with no answers", async () => {
      expect((await send({ course: COURSE, today: DAY1 }, notebookRoute)).body).toEqual({ today: DAY1, items: [], evidence: { answered: 0, right: 0 } });
      expect((await send({ course: COURSE, today: DAY1, answers: [] }, notebookRoute)).body.items).toEqual([]);
    });

    it("refuses what the browser could never have sent", async () => {
      const ok = guestAnswer("p21-ball-slope", false, 0);
      for (const payload of [
        { course: COURSE, today: "yesterday" },
        { course: COURSE, today: DAY1, answers: [{ ...ok, correct: true }] },
        { course: COURSE, today: DAY1, answers: [{ ...ok, submission: "x" }] },
        { course: COURSE, today: DAY1, answers: [{ ...ok, day: "2026-1-1" }] },
        { course: COURSE, today: DAY1, answers: Array.from({ length: 501 }, () => ok) },
        { course: COURSE, today: DAY1, extra: 1 },
      ]) {
        expect((await send(payload, notebookRoute)).status, JSON.stringify(payload).slice(0, 60)).toBe(400);
      }
      expect((await send({ course: "nope", today: DAY1 }, notebookRoute)).status).toBe(404);
    });
  });

  /* ------------------------------------ The test clock ------------------------------------ */

  describe("the test clock route", () => {
    const call = (days?: string) => clockRoute(new Request(`http://${HOST_FOR_CLOCK}/api/practice/clock${days === undefined ? "" : `?days=${days}`}`));
    const HOST_FOR_CLOCK = "localhost:3000";

    it("sets the cookie and sends the student back to the Dashboard while the pilot is on", async () => {
      const res = await call("1");
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("/dashboard");
      expect(res.headers.get("set-cookie")).toContain("ralevel_test_days=1");
      expect(res.headers.get("cache-control")).toBe("no-store");
    });

    it("goes back to today with no days, or days that make no sense", async () => {
      for (const days of [undefined, "0", "-1", "61", "x"]) {
        const res = await call(days);
        expect(res.status).toBe(307);
        expect(res.headers.get("set-cookie") ?? "", String(days)).toMatch(/ralevel_test_days=;|Max-Age=0|expires=/i);
      }
    });

    it("is a 404 and sets nothing while the pilot is off", async () => {
      vi.stubEnv("PHYSICS_9702_PILOT", "");
      const res = await call("1");
      expect(res.status).toBe(404);
      expect(res.headers.get("set-cookie")).toBeNull();
    });

    it("is a 404 in production, even with the pilot switch set", async () => {
      vi.stubEnv("NODE_ENV", "production");
      const res = await call("1");
      expect(res.status).toBe(404);
      expect(res.headers.get("set-cookie")).toBeNull();
    });

    it("is a 404 on a deployment, even with the pilot switch set", async () => {
      vi.stubEnv("VERCEL", "1");
      expect((await call("1")).status).toBe(404);
    });

    it("moves the server's day only while the pilot is on", async () => {
      env.days = 3;
      expect(await (await import("@/lib/study/clock-server")).studyNow().then((d) => d.getTime())).toBe(NOW + 3 * 24 * HOUR);
      vi.stubEnv("PHYSICS_9702_PILOT", "");
      expect((await (await import("@/lib/study/clock-server")).studyNow()).getTime()).toBe(NOW);
    });
  });

  describe("what the library holds", () => {
    it("reads back an account's answers oldest first, and only its own", async () => {
      await answer("p21-ball-slope", false);
      vi.setSystemTime(NOW + 1000);
      await answer("p21-robot", true, { extra: true });
      const other = newSignedIn();
      await send(body("p21-swimmer", rightAnswer("p21-swimmer"), { account: `clerk_${other}` }));
      const entry = (await bank.practiceCourse(COURSE))!;
      expect((await record.readAttempts(student, COURSE)).map((a) => a.question)).toEqual(["p21-ball-slope", "p21-robot"]);
      expect(await record.seenQuestions(student, COURSE)).toEqual(["p21-ball-slope", "p21-robot"]);
      expect(await record.seenQuestions(other, COURSE)).toEqual(["p21-swimmer"]);
      expect(await record.withAccount(student, entry, ["p21-lift"])).toEqual(["p21-ball-slope", "p21-robot", "p21-lift"]);
      expect(await record.withAccount(null, entry, ["p21-lift"])).toEqual(["p21-lift"]);
      expect(questionOf("p21-lift").skill).toBe("distance-displacement");
    });

    it("keeps practising from the device's list when the account can't be read", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(Attempt, "aggregate").mockRejectedValueOnce(new Error("down") as never);
      const entry = (await bank.practiceCourse(COURSE))!;
      expect(await record.withAccount(student, entry, ["p21-lift"])).toEqual(["p21-lift"]);
    });

    it("counts, for staff, ideas that students have run out of questions on, without naming anyone", async () => {
      await answer("p21-ball-slope", false);
      await answer("p21-robot", true, { extra: true });
      await answer("p21-cable-car", true, { extra: true });
      await answer("p21-drone", true, { extra: true });
      env.days = 1;
      await answer("p21-shuttle", false, { set: uuid() });
      const gaps = await notebookLib.contentGaps((await bank.practiceCourse(COURSE))!);
      expect(gaps).toEqual([{ skill: "signed-area", title: expect.any(String), students: 1 }]);
      expect(JSON.stringify(gaps)).not.toContain(student);
    });
  });
});
