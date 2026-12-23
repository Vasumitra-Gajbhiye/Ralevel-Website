// A guest's requests touch no database: they store nothing. The routes still import the account code, so the connection is replaced with one that fails if used.
import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { questionBanks } from "../../questions";
import { secretKeys } from "./helpers";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({ connect: vi.fn(async () => { throw new Error("A guest's request must not use the database"); }) }));
vi.mock("@/lib/mongodb", () => ({ default: db.connect }));
vi.mock("@/lib/getAuthSession", () => ({ getAuthSession: async () => null }));
const limited = vi.hoisted(() => ({ enforceRateLimit: vi.fn<() => Promise<Response | null>>(async () => null) }));
vi.mock("@/lib/rateLimit", () => limited);
vi.mock("@/lib/course/content/live", async () => (await import("../../content/__tests__/helpers")).mockLive("cambridge/physics/9702/2025-2027"));

import { POST as checkRoute } from "@/app/api/practice/check/route";
import { POST as questionsRoute } from "@/app/api/practice/questions/route";
import { POST as setRoute } from "@/app/api/practice/set/route";
import { POST as similarRoute } from "@/app/api/practice/similar/route";

const COURSE = "cambridge/physics/9702/2025-2027";
const HOST = "localhost:3000";
const SUBMISSION = "6f1b1f2e-3d4c-4e5f-8a9b-0c1d2e3f4a5b";
const [bank] = questionBanks(COURSE);
const secrets = bank.questions.flatMap((q) => [q.right, ...(q.format === "choice" ? q.choices.flatMap((c) => c.reply ?? []) : q.slips.map((s) => s.reply))]).filter((t) => t.length >= 20);

type Route = typeof setRoute;
async function call(route: Route, payload: unknown, { origin = `http://${HOST}`, raw }: { origin?: string | null; raw?: string } = {}) {
  const res = await route(
    new Request(`http://${HOST}/api/practice/x`, {
      method: "POST",
      headers: { "Content-Type": "application/json", host: HOST, ...(origin ? { origin } : {}) },
      body: raw ?? JSON.stringify(payload),
    }),
  );
  const text = await res.text();
  return { status: res.status, text, body: JSON.parse(text), headers: res.headers };
}

const set = (extra = {}) => ({ course: COURSE, topics: ["2.1"], count: 5, seen: [], ...extra });
const mark = (extra = {}) => ({ course: COURSE, id: "p21-cyclist", revision: 1, answer: { text: "5", unit: "m/s" }, submission: SUBMISSION, seen: [], current: [], ...extra });

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("PHYSICS_9702_PILOT", "local");
  limited.enforceRateLimit.mockClear();
  db.connect.mockClear();
});
afterEach(() => {
  expect(db.connect).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
});

describe("pilot off", () => {
  it.each([
    ["set", setRoute, set()],
    ["check", checkRoute, mark()],
    ["questions", questionsRoute, { course: COURSE, topics: ["2.1"], refs: [{ id: "p21-swimmer", revision: 1 }] }],
    ["similar", similarRoute, { course: COURSE, id: "p21-swimmer", seen: [], current: [] }],
  ] as const)("%s is a 404, whatever else is wrong with the request", async (_, route, payload) => {
    vi.stubEnv("PHYSICS_9702_PILOT", "");
    for (const request of [await call(route, payload), await call(route, payload, { origin: null }), await call(route, { nonsense: true })]) {
      expect(request.status).toBe(404);
      expect(request.body).toEqual({ error: "Not found" });
    }
    expect(limited.enforceRateLimit).not.toHaveBeenCalled();
  });

  it("is a 404 on the live site once it is switched off", async () => {
    vi.stubEnv("NODE_ENV", "production").stubEnv("PHYSICS_9702_PILOT", "off");
    expect((await call(setRoute, set())).status).toBe(404);
  });
});

describe("an unknown course or unreadable body", () => {
  it("is a 404, not an error page", async () => {
    for (const payload of [set({ course: "cambridge/physics/9702/2028-2030" }), set({ course: "nonsense" }), set({ course: 7 }), null, [], "text", {}]) {
      expect((await call(setRoute, payload)).status, JSON.stringify(payload)).toBe(404);
    }
    expect((await call(setRoute, null, { raw: "{not json" })).status).toBe(404);
    expect((await call(setRoute, null, { raw: "" })).status).toBe(404);
  });
});

describe("same-origin", () => {
  it("is a 403 without an Origin header, or with another origin", async () => {
    expect((await call(setRoute, set(), { origin: null })).status).toBe(403);
    expect((await call(setRoute, set(), { origin: "https://evil.example" })).status).toBe(403);
    expect((await call(setRoute, set(), { origin: "http://localhost:3001" })).status).toBe(403);
    expect((await call(setRoute, set(), { origin: "null" })).status).toBe(403);
    expect((await call(checkRoute, mark(), { origin: null })).status).toBe(403);
    expect(limited.enforceRateLimit).not.toHaveBeenCalled();
  });

  it("is checked before the body is", async () => {
    expect((await call(setRoute, set({ count: 0 }), { origin: null })).status).toBe(403);
  });
});

describe("rate limit", () => {
  it("is applied after the origin check, and its answer is returned as it is", async () => {
    limited.enforceRateLimit.mockResolvedValueOnce(NextResponse.json({ error: "Too many requests" }, { status: 429 }));
    const res = await call(setRoute, set());
    expect(res.status).toBe(429);
    expect(limited.enforceRateLimit).toHaveBeenCalledWith(expect.anything(), "practice", expect.objectContaining({ limit: expect.any(Number) }));
  });
});

describe("bad bodies", () => {
  it.each([
    ["no count", { count: undefined }],
    ["count 0", { count: 0 }],
    ["count 21", { count: 21 }],
    ["fractional count", { count: 2.5 }],
    ["string count", { count: "5" }],
    ["no topics", { topics: [] }],
    ["a topic that isn't a number", { topics: ["abc"] }],
    ["a topic with a path", { topics: ["../2.1"] }],
    ["too many topics", { topics: Array.from({ length: 41 }, () => "2.1") }],
    ["a bad section", { section: "Not A Section" }],
    ["seen not a list", { seen: "p21-a" }],
    ["too many seen", { seen: Array.from({ length: 401 }, () => "p21-a") }],
    ["a seen ID with capitals", { seen: ["P21-A"] }],
    ["a script in seen", { seen: ["<script>"] }],
    ["an unknown key", { extra: 1 }],
    ["a bad flag", { repeats: "yes" }],
    ["like not a list", { like: "p21-a" }],
  ])("set rejects %s with 400", async (_, change) => {
    const res = await call(setRoute, set(change));
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Invalid request" });
  });

  it.each([
    ["an unknown key in the answer", { answer: { text: "5", extra: 1 } }],
    ["an unknown key", { extra: 1 }],
    ["a missing submission", { submission: undefined }],
    ["a submission that isn't a UUID", { submission: "abc" }],
    ["revision 0", { revision: 0 }],
    ["a fractional revision", { revision: 1.5 }],
    ["a huge revision", { revision: 1e9 }],
    ["a bad ID", { id: "Bad ID" }],
    ["too long a text", { answer: { text: "1".repeat(81) } }],
    ["a unit that's too long", { answer: { text: "5", unit: "x".repeat(13) } }],
    ["a choice that's too long", { answer: { choice: "abcde" } }],
    ["a number as the text", { answer: { text: 5 } }],
    ["no answer", { answer: undefined }],
    ["no seen list", { seen: undefined }],
  ])("check rejects %s with 400", async (_, change) => {
    expect((await call(checkRoute, mark(change))).status).toBe(400);
  });

  it("questions and similar reject bad bodies too", async () => {
    const ref = { id: "p21-swimmer", revision: 1 };
    const body = { course: COURSE, topics: ["2.1"] };
    for (const payload of [{ ...body, refs: [] }, { ...body }, { ...body, refs: [{ ...ref, extra: 1 }] }, { ...body, refs: [{ ...ref, order: ["a", "b", "c", "d", "a", "b", "c"] }] }, { ...body, refs: Array.from({ length: 61 }, () => ref) }, { ...body, refs: [ref], topics: Array.from({ length: 41 }, () => "2.1") }]) {
      expect((await call(questionsRoute, payload)).status, JSON.stringify(payload).slice(0, 80)).toBe(400);
    }
    for (const payload of [{ course: COURSE, seen: [], current: [] }, { course: COURSE, id: "p21-swimmer", seen: [] }, { course: COURSE, id: "p21-swimmer", seen: [], current: [], extra: 1 }]) {
      expect((await call(similarRoute, payload)).status).toBe(400);
    }
  });
});

describe("a new set", () => {
  it("answers 200 without caching, within the size asked", async () => {
    const res = await call(setRoute, set({ count: 3 }));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.body.items).toHaveLength(3);
    expect(res.body.questions).toHaveLength(3);
    expect(res.body.lessons[0]).toMatchObject({ topicId: "2.1" });
  });

  it("answers 200 with an empty set when nothing is new", async () => {
    const res = await call(setRoute, set({ seen: bank.questions.map((q) => q.id) }));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], questions: [], available: expect.any(Number) });
  });

  it("carries no answer data, in keys or text", async () => {
    for (const payload of [set({ count: 20 }), set({ count: 20, section: "free-fall" }), set({ like: ["p21-cyclist"] })]) {
      const res = await call(setRoute, payload);
      expect(res.status).toBe(200);
      expect(secretKeys(res.body)).toEqual([]);
      for (const secret of secrets) expect(res.text).not.toContain(secret);
    }
  });
});

describe("marking", () => {
  it("answers 200 for a marked answer", async () => {
    const right = await call(checkRoute, mark());
    expect(right.status).toBe(200);
    expect(right.headers.get("cache-control")).toBe("no-store");
    expect(right.body).toMatchObject({ valid: true, submission: SUBMISSION, feedback: { correct: true } });
    const wrong = await call(checkRoute, mark({ answer: { text: "10", unit: "m/s" } }));
    expect(wrong.body).toMatchObject({ valid: true, feedback: { correct: false, misconception: { id: "distance-as-displacement" } } });
  });

  it("answers 422 for an answer that can't be marked, so it never counts", async () => {
    for (const answer of [{}, { text: "5" }, { text: "2+2", unit: "m/s" }, { text: "5", unit: "kg" }, { text: "5 km", unit: "m/s" }]) {
      const res = await call(checkRoute, mark({ answer }));
      expect(res.status, JSON.stringify(answer)).toBe(422);
      expect(res.body).toMatchObject({ valid: false, message: expect.any(String) });
      expect(res.body).not.toHaveProperty("feedback");
    }
    const choice = await call(checkRoute, mark({ id: "p21-swimmer", answer: {} }));
    expect(choice).toMatchObject({ status: 422, body: { field: "choice" } });
  });

  it("answers 410 for a revision or question that doesn't exist", async () => {
    for (const change of [{ revision: 99 }, { id: "p21-nope" }]) {
      const res = await call(checkRoute, mark(change));
      expect(res.status).toBe(410);
      expect(res.body).toEqual({ error: "This question has been withdrawn" });
    }
  });

  it("gives an identical body when the same submission is sent again", async () => {
    for (const payload of [mark(), mark({ answer: { text: "10", unit: "m/s" } }), mark({ id: "p21-swimmer", answer: { choice: "a" } }), mark({ answer: {} })]) {
      const first = await call(checkRoute, payload);
      const again = await call(checkRoute, payload);
      expect(again.status).toBe(first.status);
      expect(again.text).toBe(first.text);
    }
  });

  it("gives the same marking whichever submission ID is used, and echoes it", async () => {
    const other = "11111111-2222-4333-8444-555555555555";
    const a = await call(checkRoute, mark());
    const b = await call(checkRoute, mark({ submission: other }));
    expect(b.body.submission).toBe(other);
    expect(b.body.feedback).toEqual(a.body.feedback);
  });
});

// Audit finding A01, through the route a set, a lesson's question and a later-day check all use.
describe("the marking contract, as a browser meets it", () => {
  const PROBES: [id: string, unit: string, accept: string[], reject: string[]][] = [
    ["cyclist-brakes", "m", ["20", "20.25"], ["20.55"]],
    ["kicked-ball", "m/s", ["17", "17.3", "17.32"], ["17.66"]],
    ["bench", "m", ["1.01", "1.010"], ["1.014"]],
    ["return-time", "m/s", ["14.7", "14.715"], ["14.76"]],
    ["cyclist", "m/s", ["5", "5.0", "5e0"], ["5.05"]],
    ["stone-later", "m/s", ["−4.62", "-4.6"], ["+4.62", "4.62"]],
  ];
  const ask = (id: string, text: string, unit: string, revision = 2) => call(checkRoute, mark({ id: `p21-${id}`, revision, answer: { text, unit } }));

  it.each(PROBES)("%s", async (id, unit, accept, reject) => {
    for (const text of accept) expect((await ask(id, text, unit)).body, text).toMatchObject({ valid: true, feedback: { correct: true } });
    for (const text of reject) expect((await ask(id, text, unit)).body, text).toMatchObject({ valid: true, feedback: { correct: false } });
  });

  it("a new set, a lesson and a later-day check all ask the revision that states the rule", async () => {
    const current = (id: string) => Math.max(...bank.questions.filter((q) => q.id === id).map((q) => q.revision));
    const numeric = new Set(bank.questions.filter((q) => q.format === "number").map((q) => q.id));
    expect(numeric.size).toBe(22);
    for (let i = 0; i < 12; i++) {
      const res = await call(setRoute, set({ count: 10 }));
      for (const { ref } of res.body.items as { ref: { id: string; revision: number } }[]) {
        // Choice questions have one revision, but for the one whose prompt was corrected (EDU-02).
        expect(ref.revision, ref.id).toBe(numeric.has(ref.id) || ref.id === "p21-train-sign" ? 2 : 1);
        expect(ref.revision).toBe(current(ref.id));
      }
    }
    // The question at the end of the Projectiles section, as the lesson page would fetch it.
    const placed = await call(questionsRoute, { course: COURSE, topics: ["2.1"], refs: [{ id: "p21-kicked-ball", revision: 2 }] });
    expect(placed.body.questions).toMatchObject([{ id: "p21-kicked-ball", revision: 2, format: "number" }]);
    const review = await call(setRoute, set({ review: ["choose-equation"] }));
    expect(review.body.items).toMatchObject([{ ref: { id: "p21-cyclist-brakes", revision: 2 } }]);
  });

  it("staff see the same marking in a preview as a student gets", async () => {
    const { respondTo } = await import("../bank");
    const { COURSE_ENTRIES } = await import("../../registry");
    const entry = COURSE_ENTRIES.find((e) => e.edition.key === COURSE)!;
    for (const [id, unit, accept, reject] of PROBES) {
      const question = bank.questions.find((q) => q.id === `p21-${id}` && q.revision === 2)!;
      for (const text of [...accept, ...reject, "abc", ""]) {
        const student = (await ask(id, text, unit)).body;
        const preview = respondTo(entry, { bank, question }, { answer: { text, unit }, submission: SUBMISSION, seen: [], current: [] }, []);
        expect(preview.valid, `${id} ${text}`).toBe(student.valid);
        if (preview.valid) expect([preview.feedback.correct, preview.feedback.reply, preview.feedback.answer]).toEqual([student.feedback.correct, student.feedback.reply, student.feedback.answer]);
        else expect(preview).toMatchObject({ field: student.field, message: student.message });
      }
    }
  });

  it("refuses what can't be marked with the words the browser shows, and never counts it", async () => {
    const { unmarkable } = await import("../unmarkable");
    for (const answer of [{ text: "abc", unit: "m" }, { text: "20.25" }, { text: "20.25 m", unit: "s" }, { text: "", unit: "m" }]) {
      const res = await ask("cyclist-brakes", answer.text, answer.unit ?? "");
      expect(res.status).toBe(422);
      const question = bank.questions.find((q) => q.id === "p21-cyclist-brakes" && q.revision === 2)!;
      expect(res.body).toEqual({ valid: false, ...unmarkable(question as never, { text: answer.text, unit: answer.unit ?? "" }) });
    }
    // Too few figures is the one refusal only the server can make. It gives no number away.
    const one = await ask("cyclist-brakes", "2e1", "m");
    expect(one).toMatchObject({ status: 422, body: { field: "text", message: "Give at least 2 significant figures." } });
    const two = await ask("return-time", "15", "m/s");
    expect(two).toMatchObject({ status: 422, body: { field: "text", message: "Give at least 3 significant figures." } });
  });

  it("keeps the older revision for sets made before the rule, marked as it was", async () => {
    expect((await ask("cyclist-brakes", "20.55", "m", 1)).body).toMatchObject({ valid: true, feedback: { correct: true } });
    expect((await ask("cyclist-brakes", "20.55", "m", 2)).body).toMatchObject({ valid: true, feedback: { correct: false } });
  });
});

describe("saved sets", () => {
  it("returns the exact questions, in the order asked", async () => {
    const refs = [{ id: "p21-swimmer", revision: 1, order: ["d", "c", "b", "a"] }, { id: "p21-cyclist", revision: 1 }];
    const res = await call(questionsRoute, { course: COURSE, topics: ["2.1"], refs });
    expect(res.status).toBe(200);
    expect(res.body.questions.map((q: { id: string }) => q.id)).toEqual(["p21-swimmer", "p21-cyclist"]);
    expect(res.body.questions[0].choices.map((c: { id: string }) => c.id)).toEqual(["d", "c", "b", "a"]);
    expect(secretKeys(res.body)).toEqual([]);
    for (const secret of secrets) expect(res.text).not.toContain(secret);
  });

  it("says so, instead of failing, when a question has gone", async () => {
    const res = await call(questionsRoute, { course: COURSE, topics: ["2.1"], refs: [{ id: "p21-swimmer", revision: 9 }, { id: "p21-cyclist", revision: 1 }] });
    expect(res.status).toBe(200);
    expect(res.body.questions[0]).toEqual({ id: "p21-swimmer", revision: 9, withdrawn: true });
    expect(res.body.questions[1]).toMatchObject({ id: "p21-cyclist" });
  });
});

describe("a similar question", () => {
  it("answers 200 with one new question on the same idea and no answer data", async () => {
    const res = await call(similarRoute, { course: COURSE, id: "p21-cyclist", seen: [], current: ["p21-cyclist"] });
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({ skill: "distance-displacement" });
    expect(res.body.items[0].ref.id).not.toBe("p21-cyclist");
    expect(secretKeys(res.body)).toEqual([]);
    for (const secret of secrets) expect(res.text).not.toContain(secret);
  });

  it("answers 200 with nothing when no other question fits", async () => {
    const all = bank.questions.map((q) => q.id);
    const res = await call(similarRoute, { course: COURSE, id: "p21-cyclist", seen: [], current: all });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], questions: [], lessons: [], available: 0 });
    expect((await call(similarRoute, { course: COURSE, id: "unknown", seen: [], current: [] })).body.items).toEqual([]);
  });
});
