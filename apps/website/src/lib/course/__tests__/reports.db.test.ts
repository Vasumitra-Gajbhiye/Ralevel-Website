// Report route against the local test Mongo (docker, port 27028).
// Opt-in:
//   RUN_DB_TESTS=1 pnpm exec vitest run src/lib/course/__tests__/reports
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const enabled = process.env.RUN_DB_TESTS === "1";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data-cache", () => ({ cachedQuery: (_key: string[], fn: () => Promise<unknown>) => fn() }));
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
    await db.collection("reportwithdrawals").deleteMany({});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  afterAll(async () => {
    if (!db) return;
    await db.collection("lessonreports").deleteMany({});
    await db.collection("reportwithdrawals").deleteMany({});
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

  it("says whether the report is gone, and how many it removed", async () => {
    const { id } = await (await route.POST(request("POST", body()))).json();
    expect(await (await route.DELETE(request("DELETE", { id }))).json()).toEqual({ ok: true, removed: 1, gone: true });
    expect(await (await route.DELETE(request("DELETE", { id }))).json()).toEqual({ ok: true, removed: 0, gone: true });
  });

  it("stores nothing when reports are off, whatever the page shows, and still withdraws an earlier one", async () => {
    const { id } = await (await route.POST(request("POST", body()))).json();
    vi.stubEnv("PILOT_REPORTS", "off");
    const refused = await route.POST(request("POST", body({ note: "Typed by hand into the API" })));
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ code: "reports-off" });
    expect(await count()).toBe(1);
    expect((await route.DELETE(request("DELETE", { id }))).status).toBe(200);
    expect(await count()).toBe(0);
  });

  it("is off for a rehearsal database unless receipts were asked for", async () => {
    // Only the setting the route reads: the connection stays on the test database.
    vi.stubEnv("MONGODB_URI", "mongodb://127.0.0.1:27028/ralevel_pilot_wave1");
    expect((await route.POST(request("POST", body()))).status).toBe(403);
    vi.stubEnv("PILOT_REPORTS", "on");
    expect((await route.POST(request("POST", body()))).status).toBe(403);
    expect(await count()).toBe(0);
    vi.stubEnv("PILOT_REPORTS", "receipts");
    // With receipts on, a report with no ID from its sender could never be withdrawn by them. It is refused.
    const bare = await route.POST(request("POST", body()));
    expect([bare.status, (await bare.json()).code]).toEqual([400, "receipt-needed"]);
    expect(await count()).toBe(0);
    const id = crypto.randomUUID();
    const kept = await route.POST(request("POST", body({ id })));
    expect([kept.status, await kept.json()]).toEqual([201, { id }]);
    expect(await db.collection("lessonreports").find({}).toArray()).toMatchObject([{ publicId: id, note: "Missing sign" }]);
    for (const wrong of ["nope", "", 5, null]) expect((await route.POST(request("POST", body({ id: wrong })))).status).toBe(400);
    expect(await count()).toBe(1);
  });

  it("withdraws one browser's reports and leaves another's, with staff's record of it", async () => {
    const mine = [await (await route.POST(request("POST", body()))).json(), await (await route.POST(request("POST", body({ category: "diagram" })))).json()];
    const theirs = await (await route.POST(request("POST", body({ note: "Someone else" })))).json();
    await db.collection("lessonreports").updateOne({ publicId: theirs.id }, { $set: { status: "resolved" } });
    for (const { id } of mine) expect(await (await route.DELETE(request("DELETE", { id }))).json()).toMatchObject({ gone: true, removed: 1 });
    expect(await db.collection("lessonreports").find({}).toArray()).toMatchObject([{ publicId: theirs.id, status: "resolved", note: "Someone else" }]);
  });

  describe("a report whose sender made its ID (a rehearsal with receipts)", () => {
    const post = async (payload: Record<string, unknown>) => {
      const res = await route.POST(request("POST", body(payload)));
      return { status: res.status, ...((await res.json()) as { id?: string; code?: string; already?: boolean }) };
    };
    const del = async (payload: unknown) => (await route.DELETE(request("DELETE", payload))).json() as Promise<{ ok: boolean; removed: number; gone: unknown; left?: string[] }>;

    beforeEach(() => {
      vi.stubEnv("PILOT_REPORTS", "receipts");
    });

    it("stores one request once, however many times it is sent", async () => {
      const id = crypto.randomUUID();
      expect(await post({ id })).toEqual({ status: 201, id });
      // The answer was lost, so the browser sent it again, this time with other words.
      expect(await post({ id, note: "Second wording" })).toEqual({ status: 200, id, already: true });
      expect(await db.collection("lessonreports").find({}).toArray()).toMatchObject([{ publicId: id, note: "Missing sign" }]);
    });

    it("stores one copy of the same request sent eight times at the same moment", async () => {
      const id = crypto.randomUUID();
      const answers = await Promise.all(Array.from({ length: 8 }, () => post({ id })));
      expect(answers.map((a) => a.status).sort()).toEqual([200, 200, 200, 200, 200, 200, 200, 201]);
      expect(answers.every((a) => a.id === id)).toBe(true);
      expect(await count()).toBe(1);
      expect(await del({ id })).toEqual({ ok: true, removed: 1, gone: true });
      expect(await count()).toBe(0);
    });

    it("treats an ID in capitals as the same report", async () => {
      const id = crypto.randomUUID();
      await post({ id: id.toUpperCase() });
      expect((await post({ id })).already).toBe(true);
      expect(await del({ id: id.toUpperCase() })).toMatchObject({ removed: 1, gone: true });
      expect(await count()).toBe(0);
    });

    it("refuses a report that arrives after its sender withdrew it", async () => {
      // The request was still on its way when the browser, with no answer, asked for it to be deleted.
      const id = crypto.randomUUID();
      expect(await del({ id })).toEqual({ ok: true, removed: 0, gone: true });
      expect(await post({ id })).toMatchObject({ status: 409, code: "withdrawn" });
      expect(await count()).toBe(0);
      // What is kept about the withdrawal is the ID and a time, and nothing from the report.
      const marks = await db.collection("reportwithdrawals").find({}).toArray();
      expect(marks.map((m) => Object.keys(m).sort())).toEqual([["_id", "at", "publicId"]]);
      expect(marks[0].publicId).toBe(id);
    });

    it("leaves nothing behind whichever of a send and its withdrawal lands first", async () => {
      for (let round = 0; round < 40; round++) {
        const id = crypto.randomUUID();
        const order = round % 2 ? [() => post({ id }), () => del({ id })] : [() => del({ id }), () => post({ id })];
        await Promise.all(order.map((run) => run()));
        expect(await db.collection("lessonreports").countDocuments({ publicId: id }), `round ${round}`).toBe(0);
        expect((await post({ id })).status).toBe(409);
      }
      expect(await count()).toBe(0);
    });

    // Found by the second review's critical read: the state left if the site stops between storing a late report and clearing it.
    it("clears a withdrawn report that was left stored, at the next withdrawal of anything", async () => {
      const stray = crypto.randomUUID();
      const other = crypto.randomUUID();
      expect(await post({ id: other })).toMatchObject({ status: 201 });
      await db.collection("reportwithdrawals").insertOne({ publicId: stray, at: new Date() });
      await db.collection("lessonreports").insertOne({ publicId: stray, section: "motion-graphs", category: "typo", note: "left behind", status: "open" });
      expect(await count()).toBe(2);
      expect(await del({ id: crypto.randomUUID() })).toEqual({ ok: true, removed: 0, gone: true });
      expect((await db.collection("lessonreports").find({}).toArray()).map((r) => r.publicId)).toEqual([other]);
    });

    it("withdraws many at once, names each one that is gone, and is the same when asked twice", async () => {
      const mine = Array.from({ length: 60 }, () => crypto.randomUUID());
      const theirs = crypto.randomUUID();
      for (const id of [...mine, theirs]) expect((await post({ id })).status).toBe(201);
      const never = crypto.randomUUID();
      const first = await del({ ids: [...mine.slice(0, 50), never] });
      expect(first).toMatchObject({ ok: true, removed: 50, left: [] });
      expect(new Set(first.gone as string[])).toEqual(new Set([...mine.slice(0, 50), never]));
      expect(await count()).toBe(11);
      expect(await del({ ids: mine })).toMatchObject({ ok: true, removed: 10 });
      expect(await del({ ids: mine })).toMatchObject({ ok: true, removed: 0 });
      expect(await db.collection("lessonreports").find({}).toArray()).toMatchObject([{ publicId: theirs }]);
      for (const bad of [{ ids: [] }, { ids: ["nope"] }, { ids: Array.from({ length: 101 }, () => crypto.randomUUID()) }, { id: mine[0], ids: mine }, {}]) {
        expect((await route.DELETE(request("DELETE", bad))).status, JSON.stringify(bad).slice(0, 40)).toBe(400);
      }
    });

    // The mark used to be deleted after a day, which left a copy arriving later than that free to be stored.
    it("keeps a withdrawal for as long as the database lasts, so a copy is refused however late it arrives", async () => {
      const old = crypto.randomUUID();
      await db.collection("reportwithdrawals").insertOne({ publicId: old, at: new Date(Date.now() - 400 * 24 * 60 * 60 * 1000) });
      const id = crypto.randomUUID();
      await del({ id });
      expect((await db.collection("reportwithdrawals").find({}).toArray()).map((m) => m.publicId).sort()).toEqual([id, old].sort());
      expect(await post({ id: old })).toMatchObject({ status: 409, code: "withdrawn" });
      expect(await count()).toBe(0);
    });
  });

  describe("the whole life of a guest's reports, with the page's own code against the route", () => {
    type Site = { online: boolean; loseAnswers: boolean; calls: string[] };
    /** A browser profile: its own storage, talking to the one route. Answers can be lost on the way back. */
    const profile = async () => {
      const { memory } = await import("./receipt-store");
      const { sendReport } = await import("../report-send");
      const { loadReceipts, dropReceipt, readReceipts } = await import("../report-policy");
      const { removeStudyData, sendWithdrawals } = await import("@/lib/physics9702/rehearsal/browser");
      const store = memory();
      const site: Site = { online: true, loseAnswers: false, calls: [] };
      const fetcher = (async (_url: string, init: RequestInit) => {
        if (!site.online) throw new TypeError("Failed to fetch");
        const method = init.method as "POST" | "DELETE";
        site.calls.push(method);
        const res = await route[method](request(method, JSON.parse(String(init.body))));
        if (site.loseAnswers) throw new TypeError("Failed to fetch");
        return res;
      }) as unknown as typeof fetch;
      let work = 1;
      let pending: string | null = null;
      return {
        store,
        site,
        work: () => work,
        receipts: () => readReceipts(store),
        send: async (note: string) => {
          const result = await sendReport(body({ note }) as never, { receipts: true, pending, store, request: fetcher });
          pending = result.kind === "unsure" ? result.id : null;
          return result.kind;
        },
        remove: () =>
          removeStudyData({
            receipts: () => loadReceipts(store),
            drop: (id) => dropReceipt(id, store),
            send: (ids) => sendWithdrawals(ids, fetcher),
            clear: () => void (work = 0),
          }),
      };
    };
    const notes = async () => (await db.collection("lessonreports").find({}).toArray()).map((r) => r.note as string).sort();

    beforeEach(() => {
      vi.stubEnv("PILOT_REPORTS", "receipts");
    });

    it("sends 51: fifty are stored with receipts, the last is not sent, and removal leaves none", async () => {
      const a = await profile();
      const kinds = [];
      for (let n = 1; n <= 51; n++) kinds.push(await a.send(`A ${n}`));
      expect(kinds.filter((k) => k === "sent")).toHaveLength(50);
      expect(kinds[50]).toBe("full");
      // Every report in the database has its receipt in the browser, and the other way round.
      const stored = (await db.collection("lessonreports").find({}).toArray()).map((r) => r.publicId as string).sort();
      expect(stored).toHaveLength(50);
      expect(a.receipts().map((r) => r.id).sort()).toEqual(stored);
      expect(await a.remove()).toEqual({ kind: "removed", withdrawn: 50 });
      expect(await count()).toBe(0);
      expect(a.work()).toBe(0);
    });

    it("can still withdraw a report the database took when the answer never came back", async () => {
      const a = await profile();
      a.site.loseAnswers = true;
      expect(await a.send("Stored, answer lost")).toBe("unsure");
      expect(await notes()).toEqual(["Stored, answer lost"]);
      expect(a.receipts()).toMatchObject([{ sent: false }]);
      a.site.loseAnswers = false;
      expect(await a.remove()).toEqual({ kind: "removed", withdrawn: 1 });
      expect(await count()).toBe(0);
    });

    it("on a retry replaces the report that had no answer, and never leaves two", async () => {
      const a = await profile();
      a.site.loseAnswers = true;
      expect(await a.send("First wording")).toBe("unsure");
      // Still no answers: the earlier one can't be confirmed gone, so nothing new is sent. It was in fact deleted.
      expect(await a.send("Second wording")).toBe("unsure");
      expect(a.receipts()).toHaveLength(1);
      a.site.loseAnswers = false;
      expect(await a.send("Third wording")).toBe("sent");
      expect(await notes()).toEqual(["Third wording"]);
      expect(a.receipts()).toMatchObject([{ sent: true }]);
      expect(await a.remove()).toMatchObject({ kind: "removed", withdrawn: 1 });
      expect(await count()).toBe(0);
    });

    it("keeps everything while offline, finishes when back, and never touches the other profile's reports", async () => {
      const [a, b] = [await profile(), await profile()];
      for (const n of [1, 2, 3]) await a.send(`A ${n}`);
      await b.send("B 1");
      a.site.online = false;
      expect(await a.remove()).toMatchObject({ kind: "kept", withdrawn: 0 });
      expect([a.work(), a.receipts().length, await count()]).toEqual([1, 3, 4]);
      a.site.online = true;
      expect(await a.remove()).toEqual({ kind: "removed", withdrawn: 3 });
      expect(await notes()).toEqual(["B 1"]);
      expect(b.receipts()).toHaveLength(1);
      // Asking again does nothing and harms nothing.
      expect(await a.remove()).toEqual({ kind: "removed", withdrawn: 0 });
      expect(await notes()).toEqual(["B 1"]);
      expect(await b.remove()).toEqual({ kind: "removed", withdrawn: 1 });
      expect(await count()).toBe(0);
    });

    it("sends nothing at all from a browser that can't keep a receipt", async () => {
      const a = await profile();
      a.store.faults.failSet = true;
      expect(await a.send("Never leaves")).toBe("no-receipt");
      expect(a.site.calls).toEqual([]);
      expect(await count()).toBe(0);
    });

    it("stores nothing once reports are switched off, and still withdraws what was sent before", async () => {
      const a = await profile();
      await a.send("Before");
      vi.stubEnv("PILOT_REPORTS", "off");
      expect(await a.send("After")).toBe("off");
      expect(a.receipts()).toHaveLength(1);
      expect(await a.remove()).toEqual({ kind: "removed", withdrawn: 1 });
      expect(await count()).toBe(0);
    });
  });
});
