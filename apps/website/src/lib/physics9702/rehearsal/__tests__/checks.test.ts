import { describe, expect, it } from "vitest";
import { evaluate, passed, type Facts } from "../checks";

const SECTIONS = ["quantities", "motion-graphs", "equations", "free-fall", "projectiles"];

/** A rehearsal with everything in place. */
const ready = (): Facts => ({
  database: "ralevel_pilot",
  analytics: { live: false, reason: "pilot-rehearsal" },
  analyticsWorstCase: { live: false, reason: "pilot-rehearsal" },
  redisEnabled: false,
  pilot: { examYear2027: true, examYear2028: false, years: "2025-2027" },
  route: { expected: "as-level/kinematics/equations-of-motion", found: true },
  lessons: ["1.1", "2.1"],
  lesson: { planned: SECTIONS, served: SECTIONS.map((id) => ({ id, revision: 1, approved: false })) },
  questions: { current: 50, approved: 0, withdrawn: 0, skills: 14, skillsWithoutOrdinary: [], skillsWithoutReserve: [], lessonChecksMissing: [], numeric: 22, oldMarking: [], smaller: 2, smallerDrafts: [] },
  overrides: [],
  glossary: { needed: ["displacement", "gradient"], missing: [] },
  library: { physicsPapers: 2, physicsSyllabus: true, history: true },
  decks: { physicsLive: 1, mappedToLesson: 0 },
  accounts: [
    { key: "a", found: true, open: 3, cleared: 0, expect: { open: 3, cleared: 0 }, foreignRows: 0 },
    { key: "b", found: true, open: 0, cleared: 1, expect: { open: 0, cleared: 1 }, foreignRows: 0 },
  ],
  otherAccounts: 0,
  staff: { writers: 0, reviewers: 0 },
  indexes: [{ collection: "practiceattempts", missing: [] }],
  points: {
    total: 9,
    written: 8,
    approved: 0,
    reviewed: 0,
    pilotReady: 0,
    openReports: 0,
    blocked: ["2.1.1 (Explanation: written, not approved)"],
    notWritten: ["2.1.2 (Quick revision statement: missing)"],
    countedTwice: ["2.1.3 (p21-drone looks like p21-robot.)"],
  },
  reports: { open: 0, closed: 0 },
  olderRevisions: { answers: 0, questions: [] },
  fixture: { version: 2, differing: [] },
});

const run = (change: (facts: Facts) => void) => {
  const facts = ready();
  change(facts);
  const results = evaluate(facts);
  return { results, failed: results.filter((r) => r.status === "fail"), find: (id: string) => results.find((r) => r.id === id)! };
};

describe("a rehearsal that is ready", () => {
  it("passes, and still says what a person must read", () => {
    const { results, failed } = run(() => {});
    expect(failed).toEqual([]);
    expect(passed(results)).toBe(true);
    // Unreviewed drafts, no staff account and the browser are notes, never passes.
    expect(results.filter((r) => r.status === "warn").map((r) => r.id)).toEqual(["lesson-review", "question-review", "points", "staff", "browser"]);
    expect(results.map((r) => r.id)).toEqual(expect.arrayContaining(["reports", "older-revisions"]));
  });

  it("never calls unreviewed material approved", () => {
    const { find } = run(() => {});
    expect(find("lesson-review").detail).toMatch(/5 of 5 are unreviewed drafts.*Not for students/);
    expect(find("question-review").detail).toMatch(/50 of 50 are unreviewed drafts.*Not for students/);
  });

  it("points at the page that checks a participant's browser", () => {
    expect(run(() => {}).find("browser").detail).toContain("/practice/rehearsal-check");
  });
});

describe("a missing prerequisite is named, never an empty trial", () => {
  const cases: [string, (f: Facts) => void, string, RegExp][] = [
    ["the lesson's address", (f) => (f.route.found = false), "route", /Missing fixture: no published Topic record matches as-level\/kinematics\/equations-of-motion.*pnpm pilot:seed/],
    ["the older neighbour", (f) => (f.lessons = ["2.1"]), "neighbour", /Missing fixture: no older lesson beside 2\.1.*pnpm pilot:seed/],
    ["a glossary word", (f) => (f.glossary.missing = ["gradient"]), "glossary", /Missing fixture: no glossary entry for gradient.*pnpm pilot:seed/],
    ["the Physics library row", (f) => (f.library = { physicsPapers: 0, physicsSyllabus: false, history: true }), "library", /Missing fixture: the Physics library row with its 9702 syllabus, Physics past papers\..*pnpm pilot:seed/],
    ["the History library row", (f) => (f.library.history = false), "library", /Missing fixture: the History library row/],
    ["the general deck", (f) => (f.decks.physicsLive = 0), "decks", /Missing fixture: no live Physics deck.*pnpm pilot:seed/],
    ["a synthetic student", (f) => (f.accounts[0].found = false), "account-a", /Missing fixture: synthetic student A.*pnpm pilot:seed/],
    ["an index", (f) => (f.indexes = [{ collection: "practiceattempts", missing: ["userId+submission"] }]), "indexes", /Missing: practiceattempts \(userId\+submission\).*saved twice/],
    ["a changed record", (f) => (f.fixture.differing = ["topic:2.1"]), "fixture", /missing or differ from this version: topic:2\.1.*pnpm pilot:seed/],
  ];
  it.each(cases)("%s", (_, change, id, message) => {
    const { failed, find, results } = run(change);
    expect(failed.map((r) => r.id)).toEqual([id]);
    expect(find(id).detail).toMatch(message);
    expect(passed(results)).toBe(false);
  });

  it("the command it gives names the database that was checked", () => {
    const { find } = run((f) => {
      f.database = "ralevel_pilot_wave1";
      f.route.found = false;
    });
    expect(find("route").detail).toContain("pnpm pilot:seed --db ralevel_pilot_wave1 --disposable");
  });

  it("an empty database fails on every fixture at once, each by name", () => {
    const { failed } = run((f) => {
      f.route.found = false;
      f.lessons = [];
      f.glossary.missing = [...f.glossary.needed];
      f.library = { physicsPapers: 0, physicsSyllabus: false, history: false };
      f.decks.physicsLive = 0;
      f.accounts.forEach((a) => Object.assign(a, { found: false, open: 0, cleared: 0 }));
      f.indexes = [{ collection: "practiceattempts", missing: ["userId+submission"] }];
      f.fixture.differing = ["topic:2.1"];
    });
    expect(failed.map((r) => r.id)).toEqual(["route", "neighbour", "glossary", "library", "decks", "account-a", "account-b", "indexes", "fixture"]);
    expect(failed.every((r) => /Missing|missing/.test(r.detail))).toBe(true);
  });
});

describe("privacy and scope", () => {
  it("fails when reporting would be on", () => {
    const { find } = run((f) => (f.analytics = { live: true, reason: "dev-opt-in" }));
    expect(find("analytics")).toMatchObject({ status: "fail", detail: expect.stringContaining("Do not start") });
  });

  it("fails when a token and the developer switch together would turn reporting on", () => {
    expect(run((f) => (f.analyticsWorstCase = { live: true, reason: "dev-opt-in" })).find("analytics").status).toBe("fail");
  });

  it("fails when the cache is shared with another database", () => {
    expect(run((f) => (f.redisEnabled = true)).find("cache").status).toBe("fail");
  });

  it("fails when the pilot is off, or answers for another exam year", () => {
    expect(run((f) => (f.pilot.examYear2027 = false)).find("year")).toMatchObject({ status: "fail", detail: expect.stringContaining("switch is off") });
    expect(run((f) => (f.pilot.examYear2028 = true)).find("year").status).toBe("fail");
    expect(run((f) => (f.pilot.years = "2028-2030")).find("year").status).toBe("fail");
  });

  it("stops when one student's rows carry another's answers", () => {
    const { find } = run((f) => (f.accounts[1].foreignRows = 2));
    expect(find("account-b")).toMatchObject({ status: "fail", detail: expect.stringContaining("accounts are not separate") });
  });

  it("fails when a history no longer gives the expected follow-ups", () => {
    const { find } = run((f) => (f.accounts[0].open = 2));
    expect(find("account-a").detail).toMatch(/Has 2 to check again and 0 cleared, expected 3 and 0/);
  });

  it("notes accounts that are not the fixture's", () => {
    expect(run((f) => (f.otherAccounts = 1)).find("other-accounts").status).toBe("warn");
  });
});

describe("what is served", () => {
  it("fails when no lesson or no questions would be served", () => {
    expect(run((f) => (f.lesson = null)).find("lesson").status).toBe("fail");
    expect(run((f) => (f.questions = null)).find("questions").status).toBe("fail");
  });

  it("fails when a planned section is hidden or missing", () => {
    const { find } = run((f) => (f.lesson!.served = f.lesson!.served.filter((s) => s.id !== "free-fall")));
    expect(find("lesson")).toMatchObject({ status: "fail", detail: expect.stringContaining("Not served: free-fall") });
  });

  it("fails when an idea can't be practised or asked again, or a lesson question is gone", () => {
    const { find } = run((f) => {
      f.questions!.skillsWithoutOrdinary = ["read-gradient"];
      f.questions!.skillsWithoutReserve = ["area-displacement"];
      f.questions!.lessonChecksMissing = ["km-graph-01"];
    });
    expect(find("questions").detail).toBe(
      "read-gradient has no ordinary question, area-displacement has no question kept back for a later day, the lesson's question km-graph-01 is not served.",
    );
  });

  it("fails when a typed-number question is still marked within a range", () => {
    expect(run(() => {}).find("marking")).toMatchObject({ status: "pass", detail: expect.stringContaining("All 22") });
    const { find: look } = run((f) => (f.questions!.smallerDrafts = ["signed-area"]));
    expect(look("smaller-review")).toMatchObject({ status: "warn", detail: expect.stringContaining("signed-area") });
    const { find, results } = run((f) => (f.questions!.oldMarking = ["p21-cyclist-brakes", "p21-bench"]));
    expect(find("marking")).toMatchObject({ status: "fail", detail: expect.stringContaining("2 of 22") });
    expect(find("marking").detail).toContain("p21-cyclist-brakes, p21-bench");
    expect(results.some((r) => r.status === "fail")).toBe(true);
  });

  it("never calls a point ready for a pilot until all of them are, and says what is short", () => {
    const { find } = run(() => {});
    expect(find("points")).toMatchObject({ status: "warn" });
    expect(find("points").detail).toBe(
      "0 of 9 ready for a pilot. 0 checked by someone who didn’t write them, 0 approved, 8 written. Not all written: 2.1.2 (Quick revision statement: missing) Counted twice: 2.1.3 (p21-drone looks like p21-robot.) Fine for internal QA. Not for students.",
    );
    const done = run((f) => (f.points = { ...f.points, written: 9, approved: 9, reviewed: 9, pilotReady: 9, blocked: [], notWritten: [], countedTwice: [] }));
    expect(done.find("points")).toMatchObject({ status: "pass", detail: expect.stringContaining("not that either belongs to a Physics teacher") });
    // Reviewed is not enough.
    expect(run((f) => (f.points = { ...f.points, written: 9, approved: 9, reviewed: 9, pilotReady: 8 })).find("points").status).toBe("warn");
    // Approved by its own writer is less than reviewed, and the line keeps the two apart.
    expect(run((f) => (f.points = { ...f.points, written: 9, approved: 9, reviewed: 0 })).find("points").detail).toContain("0 checked by someone who didn’t write them, 9 approved");
  });

  it("reports open student reports, which the audit found it could not see", () => {
    expect(run(() => {}).find("reports")).toMatchObject({ status: "pass", detail: "None open, and none held." });
    const open = run((f) => (f.reports = { open: 1, closed: 2 })).find("reports");
    expect(open).toMatchObject({ status: "warn" });
    expect(open.detail).toContain("1 open and 2 closed");
    expect(open.detail).toContain("blocks its syllabus point on the staff page and here alike");
    expect(run((f) => (f.reports = { open: 0, closed: 2 })).find("reports").detail).toContain("2 closed and still held");
  });

  it("names saved answers marked against a version that has been replaced", () => {
    expect(run(() => {}).find("older-revisions").status).toBe("pass");
    const old = run((f) => (f.olderRevisions = { answers: 3, questions: ["p21-bench", "p21-cyclist"] })).find("older-revisions");
    expect(old).toMatchObject({ status: "warn", detail: expect.stringContaining("p21-bench, p21-cyclist") });
  });

  it("names the stored versions when staff have changed something", () => {
    const { find } = run((f) => (f.overrides = [{ id: "cambridge/physics/9702/2025-2027:section:2.1:equations", live: 2, latest: 3, hidden: false }]));
    expect(find("overrides")).toMatchObject({ status: "pass", detail: expect.stringContaining("equations (live 2, latest 3)") });
  });

  it("says approved only when every item is", () => {
    const { find } = run((f) => {
      f.lesson!.served.forEach((s) => (s.approved = true));
      f.questions!.approved = 50;
    });
    expect(find("lesson-review")).toMatchObject({ status: "pass", detail: "All approved." });
    expect(find("question-review")).toMatchObject({ status: "pass", detail: "All approved." });
  });
});
