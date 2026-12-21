// Report route against the local test Mongo (docker, port 27028).
// Opt-in:
//   RUN_DB_TESTS=1 pnpm exec vitest run src/lib/course/__tests__/reports
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const enabled = process.env.RUN_DB_TESTS === "1";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));

const COURSE = "cambridge/physics/9702/2025-2027";
const HOST = "localhost:3000";

describe.skipIf(!enabled)("lesson report route (test database)", () => {
  let route: typeof import("@/app/api/learn/reports/route");
  let db: mongoose.mongo.Db;

  const body = (extra: Record<string, unknown> = {}) => ({
    course: COURSE,
    topicId: "2.1",
    section: "motion-graphs",
    revision: 1,
    view: "full",
    category: "typo",
    note: "Missing sign",
    ...extra,
  });

  const request = (method: "POST" | "DELETE", payload: unknown, origin: string | null = `http://${HOST}`) =>
    new Request(`http://${HOST}/api/learn/reports`, {
      method,
      headers: { "Content-Type": "application/json", host: HOST, ...(origin ? { origin } : {}) },
      body: JSON.stringify(payload),
    });

  const count = () => db.collection("lessonreports").countDocuments();

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    const connect = (await import("@/lib/mongodb")).default;
    await connect();
    db = mongoose.connection.db!;
    route = await import("@/app/api/learn/reports/route");
  });

  beforeEach(async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    await db.collection("lessonreports").deleteMany({});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  afterAll(async () => {
    if (!db) return;
    await db.collection("lessonreports").deleteMany({});
    await mongoose.disconnect();
  });

  it("is a 404 and writes nothing while the pilot is off", async () => {
    vi.stubEnv("PHYSICS_9702_PILOT", undefined);
    expect((await route.POST(request("POST", body()))).status).toBe(404);
    expect((await route.DELETE(request("DELETE", { id: crypto.randomUUID() }))).status).toBe(404);
    expect(await count()).toBe(0);
  });

  it("rejects a cross-origin request", async () => {
    expect((await route.POST(request("POST", body(), "https://evil.example"))).status).toBe(403);
    expect((await route.POST(request("POST", body(), null))).status).toBe(403);
    expect(await count()).toBe(0);
  });

  it("rejects a section the lesson does not have", async () => {
    expect((await route.POST(request("POST", body({ section: "not-a-section" })))).status).toBe(400);
    expect((await route.POST(request("POST", body({ topicId: "9.9" })))).status).toBe(400);
    expect(await count()).toBe(0);
  });

  it("stores a valid report with no identity", async () => {
    const res = await route.POST(request("POST", body()));
    expect(res.status).toBe(201);
    const { id } = await res.json();
    const rows = await db.collection("lessonreports").find({}).toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ publicId: id, section: "motion-graphs", category: "typo", revision: 1, status: "open" });
    expect(Object.keys(rows[0]).sort()).toEqual(
      ["__v", "_id", "category", "course", "createdAt", "note", "publicId", "revision", "section", "status", "topicId", "updatedAt", "view"].sort(),
    );
  });

  it("stores a report on one question, and only for a revision that exists", async () => {
    const question = { question: "p21-robot", category: "wrong-answer" };
    expect((await route.POST(request("POST", body(question)))).status).toBe(201);
    expect(await db.collection("lessonreports").find({}).toArray()).toMatchObject([question]);
    for (const wrong of [{ question: "p21-nothing" }, { question: "p21-robot", revision: 99 }, { question: "../x" }]) {
      expect((await route.POST(request("POST", body(wrong)))).status, JSON.stringify(wrong)).toBe(400);
    }
    expect(await count()).toBe(1);
  });

  it("deletes only the named report, and is fine when it is gone", async () => {
    const first = await (await route.POST(request("POST", body()))).json();
    const second = await (await route.POST(request("POST", body({ category: "diagram" })))).json();
    expect((await route.DELETE(request("DELETE", { id: first.id }))).status).toBe(200);
    expect(await db.collection("lessonreports").find({}).toArray()).toMatchObject([{ publicId: second.id }]);
    expect((await route.DELETE(request("DELETE", { id: first.id }))).status).toBe(200);
    expect((await route.DELETE(request("DELETE", { id: "nope" }))).status).toBe(400);
    expect(await count()).toBe(1);
  });
});
