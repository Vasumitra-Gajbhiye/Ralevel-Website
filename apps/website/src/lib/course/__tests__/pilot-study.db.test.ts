// Needs a disposable database:
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm exec vitest run src/lib/course/__tests__/pilot-study.db
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { assertTestDatabase } from "../practice/__tests__/db-helpers";
import type { StudyDoc } from "../pilot-study";

const enabled = process.env.RUN_DB_TESTS === "1";
const who = vi.hoisted(() => ({ roles: null as string[] | null }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data-cache", () => ({
  expireDataTags: vi.fn(),
  revalidateDataTags: vi.fn(),
  cachedQuery: (_key: unknown, run: () => unknown) => run(),
}));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));
vi.mock("@/lib/getAuthSession", () => ({
  getAuthSession: async () =>
    who.roles && { userId: "c", user: { email: "a@example.com", name: who.roles[0] }, userData: { id: who.roles[0], roles: who.roles, isOwner: false } },
}));

const KEY = "cambridge/physics/9702/2025-2027";
const tasks = (...outcomes: string[]) => outcomes.map((outcome) => ({ outcome, note: "" }));
const student = { action: "add_student", device: "phone", tasks: tasks("alone", "alone", "not_tried"), remove: "The long intro" };

describe.skipIf(!enabled)("student test route (test database)", () => {
  let route: (req: Request) => Promise<Response>;
  let server: typeof import("../pilot-study-server");
  let studies: mongoose.Collection;
  let reports: mongoose.Collection;

  const send = async (body: unknown, origin = "http://localhost") => {
    const res = await route(
      new Request("http://localhost/api/admin/courses/pilot", { method: "POST", headers: { "content-type": "application/json", origin, host: "localhost" }, body: JSON.stringify(body) }),
    );
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  const act = (version: number, body: Record<string, unknown>) => send({ course: KEY, version, ...body });
  const as = (...roles: string[]) => void (who.roles = roles);
  const stored = () => studies.findOne({ _id: KEY as never }) as unknown as Promise<StudyDoc | null>;

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    assertTestDatabase();
    await (await import("@/lib/mongodb")).default();
    route = (await import("@/app/api/admin/courses/pilot/route")).POST;
    server = await import("../pilot-study-server");
    studies = (await import("@/models/coursePilotStudy")).default.collection;
    reports = mongoose.connection.collection("lessonreports");
  }, 30_000);
  beforeEach(async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    await studies.deleteMany({});
    as("resource_staff");
  });
  afterEach(() => vi.unstubAllEnvs());
  afterAll(async () => {
    if (!enabled) return;
    await studies.deleteMany({});
    await reports.deleteMany({ note: "pilot-study test" });
    await mongoose.disconnect();
  });

  it("isn’t there at all while the pilot is off", async () => {
    vi.stubEnv("PHYSICS_9702_PILOT", "");
    expect((await act(0, student)).status).toBe(404);
  });

  it("refuses visitors, students and other sites", async () => {
    who.roles = null;
    expect((await act(0, student)).status).toBe(403);
    as("user");
    expect((await act(0, student)).status).toBe(403);
    as("resource_staff");
    expect((await send({ course: KEY, version: 0, ...student }, "https://evil.example")).status).toBe(403);
    expect(await stored()).toBeNull();
  });

  it("starts empty and gives each student the next number, never one used before", async () => {
    expect(await server.readStudy(KEY)).toMatchObject({ version: 0, students: [], problems: [], decision: null });
    expect(await act(0, student)).toMatchObject({ status: 200, body: { version: 1 } });
    expect((await act(1, student)).body.version).toBe(2);
    expect((await act(2, { action: "remove_student", number: 2 })).status).toBe(200);
    expect((await act(3, student)).status).toBe(200);
    const doc = await stored();
    expect(doc?.students.map((s) => s.number)).toEqual([1, 3]);
    expect(doc).toMatchObject({ version: 4, lastStudent: 3, students: [{ device: "phone", remove: "The long intro", tasks: [{ outcome: "alone" }, { outcome: "alone" }, { outcome: "not_tried" }] }, {}] });
  });

  it("edits a student on a later day without moving their number or date", async () => {
    await act(0, student);
    const first = (await stored())!.students[0];
    const finished = tasks("alone", "alone", "helped");
    expect((await act(1, { ...student, action: "edit_student", number: 1, tasks: finished })).status).toBe(200);
    expect((await stored())!.students[0]).toMatchObject({ number: 1, at: first.at, tasks: finished });
    expect(await act(2, { ...student, action: "edit_student", number: 7 })).toMatchObject({ status: 404 });
  });

  it("refuses a change made from an old page", async () => {
    await act(0, student);
    expect(await act(0, student)).toMatchObject({ status: 409, body: { code: "stale" } });
    expect(await act(5, { action: "add_problem", title: "x", serious: false })).toMatchObject({ status: 409, body: { code: "stale" } });
    expect((await stored())!.students).toHaveLength(1);
  });

  it("lets only one of two first saves win", async () => {
    const [a, b] = await Promise.all([act(0, student), act(0, student)]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect((await stored())!.students).toHaveLength(1);
  });

  it("keeps problems in the order staff put them and changes their status", async () => {
    let version = 0;
    for (const title of ["Graph is cut off", "Wrong sign", "Slow page"]) await act(version++, { action: "add_problem", title, serious: title === "Wrong sign" });
    const ids = (await stored())!.problems.map((p) => p.id);
    expect((await act(3, { action: "move_problem_up", id: ids[1] })).status).toBe(200);
    expect((await act(4, { action: "set_problem_status", id: ids[1], status: "checked" })).status).toBe(200);
    expect((await act(5, { action: "edit_problem", id: ids[2], title: "Slow page on a phone", serious: true })).status).toBe(200);
    expect((await stored())!.problems.map((p) => [p.title, p.status, p.serious])).toEqual([
      ["Wrong sign", "checked", true],
      ["Graph is cut off", "open", false],
      ["Slow page on a phone", "open", true],
    ]);
    expect((await act(6, { action: "remove_problem", id: ids[0] })).status).toBe(200);
    expect(await act(7, { action: "remove_problem", id: ids[0] })).toMatchObject({ status: 404 });
    expect((await stored())!.problems).toHaveLength(2);
  });

  it("refuses names, long notes and anything it doesn’t know", async () => {
    expect((await act(0, { ...student, name: "Sam" })).status).toBe(400);
    expect((await act(0, { ...student, remove: "x".repeat(301) })).status).toBe(400);
    expect((await act(0, { action: "add_problem", title: " ", serious: false })).status).toBe(400);
    expect((await act(0, { action: "delete_everything" })).status).toBe(400);
    expect(await stored()).toBeNull();
  });

  it("lets only a reviewer record the decision, and refuses to grow before the course is ready", async () => {
    const wait = { action: "decide", decision: "wait", note: "Need five students" };
    expect((await act(0, wait)).status).toBe(403);
    expect(await stored()).toBeNull();

    as("admin");
    expect((await act(0, { action: "decide", decision: "wait", note: " " })).status).toBe(400);
    const grow = await act(0, { action: "decide", decision: "grow", note: "Looks good" });
    expect(grow).toMatchObject({ status: 422, body: { code: "problems" } });
    expect(grow.body.problems).toEqual(expect.arrayContaining([expect.stringMatching(/^Every syllabus point is checked by someone who didn’t write it, with nothing being changed and no open report: 0 of \d+\. This counts accounts, not a Physics teacher’s sign-off$/), "Students can finish each task alone: 0 of 5 students so far"]));
    expect(await stored()).toBeNull();

    expect((await act(0, wait)).status).toBe(200);
    expect((await stored())!.decision).toMatchObject({ decision: "wait", note: "Need five students", by: { userId: "admin", name: "admin" } });
  });

  it("counts the course’s points and open student reports as the coverage page does", async () => {
    const { findEntry } = await import("../registry");
    const entry = findEntry(KEY)!;
    const before = await server.courseReadiness(entry);
    expect(before.coverage.total).toBeGreaterThan(0);
    expect(before.coverage.ready).toBeLessThanOrEqual(before.coverage.total);

    await reports.insertMany([
      { publicId: crypto.randomUUID(), course: KEY, topicId: "2.1", section: "quantities", revision: 1, view: "full", category: "typo", note: "pilot-study test", createdAt: new Date() },
      { publicId: crypto.randomUUID(), course: KEY, topicId: "2.1", section: "quantities", revision: 1, view: "full", category: "typo", note: "pilot-study test", createdAt: new Date(), status: "fixed" },
    ]);
    expect((await server.courseReadiness(entry)).openReports).toBe(before.openReports + 1);
  });
});
