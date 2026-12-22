// The rehearsal fixture, against the local test Mongo (docker, port 27028) in
// a database of its own that this file makes and removes. Opt-in:
//   RUN_DB_TESTS=1 pnpm exec vitest run src/lib/physics9702/rehearsal
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ACCOUNTS, COURSE } from "../accounts";
import { evaluate } from "../checks";
import { fixtureId, GLOSSARY, PILOT_TOPIC } from "../content";
import { rehearsalEnv } from "../env";
import { rehearsalUri } from "../target";

const enabled = process.env.RUN_DB_TESTS === "1";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn, revalidateTag: () => {}, revalidatePath: () => {} }));

const DB = "ralevel_pilot_vitest";
const target = { db: DB, uri: rehearsalUri(DB) };
const [A, B] = ACCOUNTS;

describe.skipIf(!enabled)("the rehearsal fixture (its own disposable database)", () => {
  let seed: typeof import("../seed");
  let preflight: typeof import("../preflight");
  let mongoose: typeof import("mongoose");
  let first: Awaited<ReturnType<typeof seed.seedRehearsal>>;

  beforeAll(async () => {
    for (const [name, value] of Object.entries(rehearsalEnv(target))) vi.stubEnv(name, value);
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    seed = await import("../seed");
    preflight = await import("../preflight");
    mongoose = (await import("mongoose")).default;
    first = await seed.seedRehearsal(target, { reset: true });
  }, 60_000);

  afterAll(async () => {
    // Only the database this file made, and only once the connection is known to be it.
    if (mongoose?.connection.readyState === 1 && mongoose.connection.name === DB) await mongoose.connection.dropDatabase();
    await mongoose?.disconnect();
    vi.unstubAllEnvs();
  });

  const db = () => mongoose.connection.db!;
  const oid = (id: string) => new mongoose.Types.ObjectId(id);

  it("writes only to the database it was given", () => {
    expect(mongoose.connection.name).toBe(DB);
    expect(mongoose.connection.host).toBe("127.0.0.1");
    expect(mongoose.connection.port).toBe(27028);
    expect(first.database).toBe(DB);
  });

  it("refuses when the environment names any other database", async () => {
    await expect(seed.connectRehearsal({ db: DB, uri: "mongodb://127.0.0.1:27028/ralevel_test" })).rejects.toThrow(/Nothing was read or written/);
    await expect(seed.connectRehearsal({ db: "ralevel_pilot_other", uri: rehearsalUri("ralevel_pilot_other") })).rejects.toThrow(/Nothing was read or written/);
  });

  it("builds the minimal course, two students and nothing else", () => {
    expect(first.counts).toEqual({
      topics: 2,
      glossaries: GLOSSARY.length,
      resources2datas: 2,
      flashcarddecks: 1,
      userdatas: 2,
      studysettings: 2,
      practiceattempts: 9,
      practicefollowups: 4,
      lessonstates: 2,
      studyactivities: 3,
    });
  });

  it("holds nobody real", async () => {
    const people = await db().collection("userdatas").find({}).toArray();
    expect(people.map((p) => p.email).sort()).toEqual(ACCOUNTS.map((a) => a.email).sort());
    for (const person of people) {
      expect(person.email).toMatch(/@rehearsal\.invalid$/);
      expect(person.name).toMatch(/^Synthetic student [AB]$/);
      expect(person.roles).toEqual([]);
      expect(person.receiveEmails).toBe(false);
    }
  });

  it("gives the same records when run again", async () => {
    const before = await db().collection("practiceattempts").find({}).project({ _id: 1 }).toArray();
    const second = await seed.seedRehearsal(target);
    expect(second.counts).toEqual(first.counts);
    expect(second.digest).toBe(first.digest);
    // The same rows, not new ones beside them.
    const after = await db().collection("practiceattempts").find({}).project({ _id: 1 }).toArray();
    expect(after.map((r) => String(r._id)).sort()).toEqual(before.map((r) => String(r._id)).sort());
  });

  it("gives the same records from a clean start", async () => {
    const again = await seed.seedRehearsal(target, { reset: true });
    expect(again.counts).toEqual(first.counts);
    expect(again.digest).toBe(first.digest);
  });

  it("passes its own preflight, with the unreviewed drafts noted", async () => {
    const facts = await preflight.collectFacts(target);
    const results = evaluate(facts);
    expect(results.filter((r) => r.status === "fail")).toEqual([]);
    expect(facts.lessons).toEqual(["1.1", "2.1"]);
    expect(facts.lesson?.served.map((s) => s.id)).toEqual(facts.lesson?.planned);
    expect(facts.overrides).toEqual([]);
    expect(facts.otherAccounts).toBe(0);
    expect(results.find((r) => r.id === "question-review")?.status).toBe("warn");
  });

  it("a preflight changes nothing", async () => {
    const before = await seed.fixtureState();
    const collections = (await db().listCollections().toArray()).map((c) => c.name).sort();
    await preflight.collectFacts(target);
    expect(await seed.fixtureState()).toEqual(before);
    expect((await db().listCollections().toArray()).map((c) => c.name).sort()).toEqual(collections);
  });

  describe("the two students, through the code the site reads with", () => {
    const notebookOf = async (id: string) => {
      const { practiceCourse } = await import("@/lib/course/practice/bank");
      const { accountNotebook } = await import("@/lib/course/practice/notebook");
      const live = (await practiceCourse(COURSE))!;
      // Any day after both histories end.
      return accountNotebook(id, live, { today: "2026-12-10", detail: true });
    };

    it("A has three ideas to check again and none cleared", async () => {
      const { items } = await notebookOf(A.id);
      expect(items.filter((i) => i.status !== "cleared")).toHaveLength(3);
      expect(items.filter((i) => i.status === "cleared")).toHaveLength(0);
    });

    it("B has one idea, cleared on a later day", async () => {
      const { items } = await notebookOf(B.id);
      expect(items.map((i) => i.status)).toEqual(["cleared"]);
    });

    it("neither sees the other's sets, lesson answers, saved sections or place", async () => {
      const { readSnapshot } = await import("@/lib/study/sync-server");
      const [a, b] = await Promise.all([readSnapshot(A.id), readSnapshot(B.id)]);
      const text = (value: unknown) => JSON.stringify(value);
      // Each is shown exactly the questions their own stored answers name.
      for (const [account, snapshot] of [[A, a], [B, b]] as const) {
        const own = await db().collection("practiceattempts").distinct("question", { userId: oid(account.id) });
        expect(Object.keys(snapshot.seen).sort(), account.key).toEqual(own.sort());
      }
      expect(Object.keys(a.seen)).toHaveLength(7);
      expect(Object.keys(b.seen)).toHaveLength(2);
      expect(text(a)).toContain("rehearsal-a-");
      expect(text(a)).not.toContain("rehearsal-b-");
      expect(text(b)).not.toContain("rehearsal-a-");
      expect(a.saved.map((s) => s.section)).toEqual(["motion-graphs"]);
      expect(b.saved).toEqual([]);
      expect(Object.keys(a.checks)).toHaveLength(1);
      expect(b.checks).toEqual({});
      // Only B marked the lesson read.
      expect(text(a.marks)).not.toContain(PILOT_TOPIC);
      expect(text(b.marks)).toContain(PILOT_TOPIC);
    });

    it("every stored row belongs to exactly one of them", async () => {
      for (const name of ["practiceattempts", "practicefollowups", "lessonstates", "studyactivities", "studysettings"]) {
        const owners = await db().collection(name).distinct("userId");
        expect(owners.map(String).sort(), name).toEqual([A.id, B.id].sort());
      }
      for (const [mine, theirs] of [[A, B], [B, A]]) {
        const crossed = await db().collection("practiceattempts").countDocuments({ userId: oid(mine.id), submission: new RegExp(`^rehearsal-${theirs.key}-`) });
        expect(crossed).toBe(0);
      }
    });
  });

  describe("a missing prerequisite", () => {
    it("is named, and seeding again puts it back", async () => {
      await db().collection("topics").deleteOne({ _id: oid(fixtureId(`topic:${PILOT_TOPIC}`)) });
      await db().collection("glossaries").deleteOne({ _id: oid(fixtureId("glossary:gradient")) });
      const failed = evaluate(await preflight.collectFacts(target)).filter((r) => r.status === "fail");
      expect(failed.map((r) => r.id)).toEqual(["route", "glossary", "fixture"]);
      expect(failed[0].detail).toMatch(/Missing fixture: no published Topic record matches as-level\/kinematics\/equations-of-motion/);
      expect(failed[1].detail).toMatch(/no glossary entry for gradient/);
      expect(failed[2].detail).toMatch(/topic:2\.1, glossary:gradient/);

      const again = await seed.seedRehearsal(target);
      expect(again.digest).toBe(first.digest);
      expect(evaluate(await preflight.collectFacts(target)).filter((r) => r.status === "fail")).toEqual([]);
    });

    it("someone else's record in the fixture's place stops the seed", async () => {
      const id = oid(fixtureId("account:a"));
      await db().collection("userdatas").deleteOne({ _id: id });
      await db().collection("userdatas").insertOne({ name: "Synthetic stray", email: A.email, roles: [] });
      await expect(seed.seedRehearsal(target)).rejects.toThrow(/already has a different record.*--reset/);
      const clean = await seed.seedRehearsal(target, { reset: true });
      expect(clean.digest).toBe(first.digest);
    });
  });
});
