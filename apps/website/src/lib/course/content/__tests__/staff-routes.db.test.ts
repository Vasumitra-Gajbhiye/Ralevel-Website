// Needs a disposable database:
//   MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm exec vitest run src/lib/course/content/__tests__/staff-routes
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { assertTestDatabase } from "../../practice/__tests__/db-helpers";
import type { Item, QuestionBody } from "../types";

const enabled = process.env.RUN_DB_TESTS === "1";
const who = vi.hoisted(() => ({ roles: null as string[] | null }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data-cache", () => ({
  expireDataTags: vi.fn(),
  revalidateDataTags: vi.fn(),
  cachedQuery: (_key: unknown, run: () => unknown) => run(),
}));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));
vi.mock("@/lib/data/curriculum", () => ({ getGlossaryTerms: async () => Promise.reject(new Error("no glossary")) }));
vi.mock("@/lib/getAuthSession", () => ({
  getAuthSession: async () =>
    who.roles && { userId: "c", user: { email: "a@example.com", name: who.roles[0] }, userData: { id: who.roles[0], roles: who.roles, isOwner: false } },
}));

const KEY = "cambridge/physics/9702/2025-2027";
const REF = "p21-swimmer";
const base = { course: KEY, kind: "question", topicId: "2.1", ref: REF };

type Route = "items" | "preview" | "reports" | "drafts";

describe.skipIf(!enabled)("staff routes (test database)", () => {
  const routes = {} as Record<Route, (req: Request) => Promise<Response>>;
  let items: mongoose.Collection;
  let reports: mongoose.Collection;

  const send = async (route: Route, body: unknown, origin = "http://localhost") => {
    const res = await routes[route](
      new Request(`http://localhost/api/admin/courses/${route}`, { method: "POST", headers: { "content-type": "application/json", origin, host: "localhost" }, body: JSON.stringify(body) }),
    );
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  const as = (...roles: string[]) => void (who.roles = roles);
  const stored = () => items.findOne({ ref: REF }) as unknown as Promise<Item>;
  const approve = (version: number, revision: number) => send("items", { ...base, version, action: "approve", revision, checked: true, seconds: 90 });

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    assertTestDatabase();
    await (await import("@/lib/mongodb")).default();
    routes.items = (await import("@/app/api/admin/courses/items/route")).POST;
    routes.preview = (await import("@/app/api/admin/courses/preview/route")).POST;
    routes.reports = (await import("@/app/api/admin/courses/reports/route")).POST;
    routes.drafts = (await import("@/app/api/admin/courses/drafts/route")).POST;
    items = mongoose.connection.collection("courseitems");
    reports = mongoose.connection.collection("lessonreports");
  }, 30_000);
  beforeEach(async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    await items.deleteMany({});
  });
  afterEach(() => vi.unstubAllEnvs());
  afterAll(async () => {
    if (!enabled) return;
    await items.deleteMany({});
    await mongoose.disconnect();
  });

  it("isn’t there at all while the pilot is off", async () => {
    vi.stubEnv("PHYSICS_9702_PILOT", "");
    as("owner");
    for (const route of ["items", "preview", "reports", "drafts"] as const) expect((await send(route, base)).status).toBe(404);
  });

  it("refuses visitors, students and other sites", async () => {
    who.roles = null;
    expect((await approve(0, 1)).status).toBe(403);
    as("user");
    expect((await approve(0, 1)).status).toBe(403);
    as("owner");
    expect((await send("items", { ...base, version: 0, action: "approve", revision: 1, checked: true }, "https://evil.example")).status).toBe(403);
    expect(await stored()).toBeNull();
  });

  it("lets writers write and hide, and only reviewers decide what students get", async () => {
    as("admin");
    expect((await approve(0, 1)).status).toBe(200);
    const first = (await stored()).revisions[0].body as QuestionBody;

    as("resource_staff");
    expect((await send("items", { ...base, version: 1, action: "submit", body: { ...first, hint: "Where do they finish?" }, note: "New hint" })).status).toBe(200);
    expect((await approve(2, 2)).status).toBe(403);
    for (const action of [
      { action: "request_changes", revision: 2, reasons: ["typo"], note: "x" },
      { action: "restore", revision: 1, note: "x" },
    ]) {
      expect((await send("items", { ...base, version: 2, ...action })).status).toBe(403);
    }
    expect((await send("items", { ...base, version: 2, action: "hide", reason: "Wrong" })).status).toBe(200);
    expect((await send("items", { ...base, version: 3, action: "show", note: "x" })).status).toBe(403);
    expect((await send("drafts", { course: KEY, action: "pause" })).status).toBe(403);
    expect((await stored()).approvals).toHaveLength(1);
  });

  it("needs every check confirmed, the newest page and a body that passes the checks", async () => {
    as("admin");
    expect((await send("items", { ...base, version: 0, action: "approve", revision: 1 })).status).toBe(400);
    expect((await approve(0, 1)).status).toBe(200);
    expect(await approve(0, 1)).toMatchObject({ status: 409, body: { code: "stale" } });
    const body = (await stored()).revisions[0].body as QuestionBody;
    const broken = await send("items", { ...base, version: 1, action: "submit", body: { ...body, prompt: "What is $x?" }, note: "x" });
    expect(broken).toMatchObject({ status: 422, body: { code: "problems" } });
    expect((await send("items", { ...base, version: 1, action: "submit", body: { ...body, review: { status: "approved" } }, note: "x" })).status).toBe(422);
    expect((await stored()).revisions).toHaveLength(1);
  });

  it("checks a version again when it is approved, and keeps a question under its own topic", async () => {
    as("admin");
    const save = { ...base, version: 0, action: "save", body: { prompt: "Half", points: "2.1.1" } };
    expect((await send("items", save)).status).toBe(200);
    // The list still opens with a draft like that in it.
    const { listItems } = await import("../store");
    const { listRows } = await import("../views");
    const { findEntry } = await import("../../registry");
    expect(listRows(findEntry(KEY)!, await listItems(KEY), new Map()).find((r) => r.ref === REF)?.points).toEqual([]);
    expect(await send("items", { ...base, topicId: "2.2", version: 1, action: "discard" })).toMatchObject({ status: 409, body: { error: "That question belongs to 2.1." } });

    // Its link to the notes stopped working after it was sent.
    await items.updateOne({ ref: REF }, { $set: { "revisions.0.body.explain.block": "gone" } });
    expect(await approve(1, 1)).toMatchObject({ status: 422, body: { code: "problems" } });
    expect((await stored()).approvals).toHaveLength(0);
  });

  // Every control in one run, each step checked against what a student is actually served.
  it("serves students exactly what each staff decision leaves them, from approval to restore", async () => {
    const { liveCourse } = await import("../live");
    const { findEntry } = await import("../../registry");
    const served = async () =>
      (await liveCourse(findEntry(KEY)!)).banks
        .flatMap((b) => b.questions)
        .filter((q) => q.id === REF)
        .map((q) => [q.revision, q.review.status, !!q.withdrawn, q.hint ?? ""]);

    expect(await served()).toEqual([[1, "unverified", false, expect.any(String)]]);
    as("admin");
    expect((await approve(0, 1)).status).toBe(200);
    const first = (await stored()).revisions[0].body as QuestionBody;
    const hint = first.hint ?? "";
    expect(await served()).toEqual([[1, "approved", false, hint]]);

    // A writer's edit waits: students keep the approved text, and a page opened before it can't approve it.
    as("resource_staff");
    expect((await send("items", { ...base, version: 1, action: "submit", body: { ...first, hint: "Second hint" }, note: "New hint" })).status).toBe(200);
    expect(await served()).toEqual([[1, "approved", false, hint]]);
    as("admin");
    expect(await approve(1, 2)).toMatchObject({ status: 409, body: { code: "stale" } });
    expect(await served()).toEqual([[1, "approved", false, hint]]);

    // Sent back: still nothing new for students.
    expect((await send("items", { ...base, version: 2, action: "request_changes", revision: 2, reasons: ["typo"], note: "Fix it" })).status).toBe(200);
    expect(await approve(3, 2)).toMatchObject({ status: 409 });
    expect(await served()).toEqual([[1, "approved", false, hint]]);

    // Sent again and approved: students get it, and the older one stays findable for old answers.
    as("resource_staff");
    expect((await send("items", { ...base, version: 3, action: "submit", body: { ...first, hint: "Third hint" }, note: "Again" })).status).toBe(200);
    as("admin");
    expect((await approve(4, 3)).status).toBe(200);
    expect(await served()).toEqual([[1, "approved", false, hint], [3, "approved", false, "Third hint"]]);

    // Hidden by a writer: withdrawn at once. Only a reviewer can show it again.
    as("resource_staff");
    expect((await send("items", { ...base, version: 5, action: "hide", reason: "Wrong" })).status).toBe(200);
    expect((await served()).map((q) => q[2])).toEqual([true, true]);
    expect((await send("items", { ...base, version: 6, action: "show", note: "Fine" })).status).toBe(403);
    expect((await served()).map((q) => q[2])).toEqual([true, true]);
    as("admin");
    // What was hidden can't be brought back by restoring it.
    expect((await send("items", { ...base, version: 6, action: "restore", revision: 1, note: "Back" })).status).not.toBe(200);
    expect((await served()).map((q) => q[2])).toEqual([true, true]);
    expect((await send("items", { ...base, version: 6, action: "show", note: "Checked again" })).status).toBe(200);
    expect(await served()).toEqual([[1, "approved", false, hint], [3, "approved", false, "Third hint"]]);

    // Restored: the first text again, as a new revision, with the record of every step kept.
    expect((await send("items", { ...base, version: 7, action: "restore", revision: 1, note: "Back to the first" })).status).toBe(200);
    expect((await served()).at(-1)).toEqual([4, "approved", false, hint]);
    const item = await stored();
    expect(item.revisions.map((r) => r.revision)).toEqual([1, 2, 3, 4]);
    expect(item.approvals.map((a) => a.revision)).toEqual([1, 3, 4]);
  });

  // Phase 7.5.3: an approval by whoever wrote the text is not independent evidence.
  it("records a second reviewer's check of the exact version, and never the writer's own", async () => {
    as("admin");
    expect((await approve(0, 1)).status).toBe(200);
    const first = (await stored()).revisions[0].body as QuestionBody;
    expect((await send("items", { ...base, version: 1, action: "submit", body: { ...first, hint: "Where do they finish?" }, note: "New hint" })).status).toBe(200);
    expect((await approve(2, 2)).status).toBe(200);
    const { independentlyReviewed } = await import("../types");
    expect(independentlyReviewed(await stored())).toBe(false);

    const check = (version: number, more: Record<string, unknown> = {}) => send("items", { ...base, version, action: "note", noteKind: "independent", revision: 2, checked: true, seconds: 240, ...more });
    expect(await check(3)).toMatchObject({ status: 403, body: { error: "You wrote this version. Someone else has to check it." } });
    as("resource_staff");
    expect((await check(3)).status).toBe(403);
    as("owner");
    expect((await check(3, { checked: undefined })).status).toBe(400);
    expect(await check(3, { revision: 1 })).toMatchObject({ status: 409, body: { code: "stale" } });
    expect((await check(3)).status).toBe(200);
    const row = await stored();
    expect(row.notes).toMatchObject([{ revision: 2, kind: "independent", by: { userId: "owner" }, seconds: 240 }]);
    expect(row.version).toBe(4);
    expect(independentlyReviewed(row)).toBe(true);
    expect(await check(4)).toMatchObject({ status: 409 });
    // Students still get the same version: a check changes nothing they see.
    expect(row.approvals.map((a) => a.revision)).toEqual([1, 2]);
  });

  it("ties a reason for counting a look-alike to both questions' versions", async () => {
    const drone = { ...base, ref: "p21-drone" };
    const robot = { ...base, ref: "p21-robot" };
    const reason = "The drone starts backwards, so the student must decide which area is negative.";
    as("admin");
    expect((await send("items", { ...drone, version: 0, action: "approve", revision: 2, checked: true })).status).toBe(200);
    as("owner");
    const note = (more: Record<string, unknown> = {}) => send("items", { ...drone, version: 1, action: "note", noteKind: "distinct", revision: 2, about: "p21-robot", note: reason, ...more });
    // The other question isn't one students get yet.
    expect(await note()).toMatchObject({ status: 422 });
    as("admin");
    expect((await send("items", { ...robot, version: 0, action: "approve", revision: 1, checked: true })).status).toBe(200);
    as("owner");
    expect((await note({ about: "p21-nope" })).status).toBe(422);
    expect((await note({ note: "It differs." })).status).toBe(422);
    expect((await note({ noteKind: "shared", about: "starting-backwards" })).status).toBe(422);
    expect((await note()).status).toBe(200);
    const row = (await items.findOne({ ref: "p21-drone" })) as unknown as Item;
    expect(row.notes).toMatchObject([{ revision: 2, kind: "distinct", about: "p21-robot", aboutRevision: 1, note: reason, by: { userId: "owner" } }]);
  });

  it("takes a reason for a shared block only when the block is in that version of the section", async () => {
    const section = { course: KEY, kind: "section", topicId: "2.1", ref: "motion-graphs" };
    const reason = "Its first step finds the gradient and its third finds each area.";
    // The version students get: the newest one written in code.
    const revision = 4;
    as("admin");
    expect((await send("items", { ...section, version: 0, action: "approve", revision, checked: true })).status).toBe(200);
    as("owner");
    const note = (about: string) => send("items", { ...section, version: 1, action: "note", noteKind: "shared", revision, about, note: reason });
    expect((await note("no-such-block")).status).toBe(422);
    expect((await note("quick-99")).status).toBe(422);
    expect((await note("starting-backwards")).status).toBe(200);
    const row = (await items.findOne({ ref: "motion-graphs" })) as unknown as Item;
    expect(row.notes).toMatchObject([{ kind: "shared", about: "starting-backwards", revision }]);
    expect((await send("items", { ...section, version: 2, action: "note", noteKind: "shared", revision, about: "quick-2", note: reason })).status).toBe(200);
    // A reason given for the version before it is refused as out of date.
    expect((await send("items", { ...section, version: 3, action: "note", noteKind: "shared", revision: 1, about: "quick-2", note: reason })).status).toBe(409);
  });

  it("saves an unfinished draft, but only marks a finished one in the preview", async () => {
    as("resource_staff");
    expect((await send("items", { ...base, version: 0, action: "save", body: { prompt: "Half" } })).status).toBe(200);
    const ask = { course: KEY, topicId: "2.1", ref: REF, answer: { choice: "b" } };
    expect((await send("preview", { ...ask, revision: 0 })).status).toBe(404);
    expect(await send("preview", { ...ask, revision: 1 })).toMatchObject({ status: 200, body: { valid: true, feedback: { correct: true } } });
  });

  it("closes a report once, with a reason, and opens it again", async () => {
    const id = crypto.randomUUID();
    await reports.insertOne({ publicId: id, course: KEY, topicId: "2.1", section: "quantities", question: REF, revision: 1, view: "full", category: "typo", note: "", createdAt: new Date() });
    as("resource_staff");
    expect((await send("reports", { course: KEY, id, status: "dismissed", note: " " })).status).toBe(400);
    expect((await send("reports", { course: KEY, id, status: "dismissed", note: "It is right" })).status).toBe(200);
    expect((await send("reports", { course: KEY, id, status: "fixed" })).status).toBe(409);
    expect((await send("reports", { course: KEY, id, status: "open" })).status).toBe(200);
    const { countOpenReports } = await import("../../reports-server");
    expect((await countOpenReports(KEY)).get(`question/2.1/${REF}`)).toBeGreaterThan(0);
    await reports.deleteOne({ publicId: id });
  });
});
