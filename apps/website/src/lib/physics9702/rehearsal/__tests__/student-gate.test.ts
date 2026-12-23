import { describe, expect, it, vi } from "vitest";
import { evaluate, type Facts } from "../checks";
import { manifestOf } from "../manifest";
import { compareManifest } from "../preflight";
import { printStudentGate, studentGate } from "../student-gate";

const SECTIONS = ["quantities", "motion-graphs", "equations", "free-fall", "projectiles"];

/** Everything the site can see is in place: approved, independently checked, no report, no old answer. */
const eligible = (): Facts => ({
  database: "ralevel_pilot",
  analytics: { live: false, reason: "pilot-rehearsal" },
  analyticsWorstCase: { live: false, reason: "pilot-rehearsal" },
  redisEnabled: false,
  pilot: { examYear2027: true, examYear2028: false, years: "2025-2027" },
  route: { expected: "as-level/kinematics/equations-of-motion", found: true },
  lessons: ["1.1", "2.1"],
  lesson: { planned: SECTIONS, served: SECTIONS.map((id) => ({ id, revision: 2, approved: true })) },
  questions: { current: 50, approved: 50, withdrawn: 0, skills: 14, skillsWithoutOrdinary: [], skillsWithoutReserve: [], lessonChecksMissing: [], numeric: 22, oldMarking: [], smaller: 2, smallerDrafts: [] },
  overrides: [],
  glossary: { needed: ["displacement"], missing: [] },
  library: { physicsPapers: 2, physicsSyllabus: true, history: true },
  decks: { physicsLive: 1, mappedToLesson: 0 },
  accounts: [
    { key: "a", found: true, open: 3, cleared: 0, expect: { open: 3, cleared: 0 }, foreignRows: 0 },
    { key: "b", found: true, open: 0, cleared: 1, expect: { open: 0, cleared: 1 }, foreignRows: 0 },
  ],
  otherAccounts: 0,
  staff: { writers: 1, reviewers: 2 },
  indexes: [{ collection: "practiceattempts", missing: [] }],
  points: { total: 9, written: 9, approved: 9, reviewed: 9, pilotReady: 9, openReports: 0, blocked: [], notWritten: [], countedTwice: [] },
  reports: { open: 0, closed: 0 },
  olderRevisions: { answers: 0, questions: [] },
  fixture: { version: 3, differing: [] },
});

const list = manifestOf("2025-2027", [{ id: "quantities", revision: 2, body: { a: 1 } }], [{ id: "p21-robot", revision: 2, body: { answer: 4 } }]);

const gate = (change: (facts: Facts) => void = () => {}) => {
  const facts = eligible();
  change(facts);
  const rows = studentGate(facts, evaluate(facts), list);
  return { rows, find: (id: string) => rows.find((r) => r.id === id)!, blocked: rows.filter((r) => r.status === "blocked").map((r) => r.id) };
};

describe("the student gate", () => {
  it("never says go, even with everything the site can see in place", () => {
    const { rows, blocked } = gate();
    expect(blocked).toEqual([]);
    const pending = rows.filter((r) => r.status === "pending").map((r) => r.id);
    expect(pending).toEqual(["session", "teacher", "marking-policy", "written-tasks", "consent", "protocol", "browser"]);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(printStudentGate(rows)).toBe(2);
    expect(log.mock.calls.flat().join("\n")).toContain("This command never clears a student session");
    log.mockRestore();
  });

  it("takes no account, role or count as a teacher's review", () => {
    const { find } = gate((f) => (f.staff = { writers: 5, reviewers: 5 }));
    expect(find("teacher")).toMatchObject({ status: "pending" });
    expect(find("teacher").detail).toContain(`digest ${list.digest}`);
    expect(find("teacher").detail).toContain("An admin or head account approving in the site is not this");
  });

  it("is blocked by the drafts the internal QA check lets through", () => {
    const { blocked, find, rows } = gate((f) => {
      f.lesson = { planned: SECTIONS, served: SECTIONS.map((id) => ({ id, revision: 2, approved: false })) };
      f.questions = { ...f.questions!, approved: 0 };
      f.points = { ...f.points, approved: 0, reviewed: 0, pilotReady: 0, blocked: ["2.1.1 (Explanation: written, not approved)"] };
    });
    // The same facts fail nothing in the internal check.
    const facts = eligible();
    facts.lesson = { planned: SECTIONS, served: SECTIONS.map((id) => ({ id, revision: 2, approved: false })) };
    facts.questions = { ...facts.questions!, approved: 0 };
    expect(evaluate(facts).filter((r) => r.status === "fail")).toEqual([]);
    expect(blocked).toEqual(["sections", "questions", "points"]);
    expect(find("sections").detail).toContain("quantities r2");
    expect(find("questions").detail).toBe("50 of 50 are unapproved drafts.");
    expect(find("points").detail).toBe("0 of 9. Not ready: 2.1.1. The staff coverage page says why for each.");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(printStudentGate(rows)).toBe(1);
    log.mockRestore();
  });

  it.each<[string, (f: Facts) => void, string]>([
    ["approved only by its writer", (f) => (f.points = { ...f.points, reviewed: 8, pilotReady: 8, blocked: ["2.1.1 (Approved only by whoever wrote it: p21-cyclist.)"] }), "points"],
    ["an open report", (f) => ((f.reports = { open: 1, closed: 0 }), (f.points = { ...f.points, pilotReady: 8, openReports: 1, blocked: ["2.1.1 (1 open report from students.)"] })), "reports"],
    ["an open report the coverage count has not seen", (f) => (f.reports = { open: 1, closed: 0 }), "reports"],
    ["a section that is not served", (f) => (f.lesson = { planned: SECTIONS, served: f.lesson!.served.slice(1) }), "sections"],
    ["no lesson at all", (f) => (f.lesson = null), "sections"],
    ["no questions", (f) => (f.questions = null), "questions"],
    // A smaller step is not a question, so no other row would notice it.
    ["an unreviewed smaller step", (f) => (f.questions = { ...f.questions!, smallerDrafts: ["acceleration-sign"] }), "smaller"],
    ["an old marking rule", (f) => (f.questions = { ...f.questions!, oldMarking: ["p21-bench"] }), "marking"],
    ["an answer marked against a replaced version", (f) => (f.olderRevisions = { answers: 2, questions: ["p21-bench"] }), "older-revisions"],
    ["no syllabus points", (f) => (f.points = { ...f.points, total: 0, pilotReady: 0 }), "points"],
  ])("is blocked by %s", (_name, change, id) => {
    expect(gate(change).blocked).toContain(id);
  });

  it("is blocked when the internal check fails, and names what failed", () => {
    const { find } = gate((f) => (f.analytics = { live: true, reason: "production" }));
    expect(find("qa").status).toBe("blocked");
    expect(find("qa").detail).toMatch(/^Failed: /);
  });

  it("reads the running site's own settings, and never assumes them", () => {
    const facts = eligible();
    const site = (status: "pass" | "warn") => ({ id: "site-session", title: "x", status, detail: "What the site said." });
    expect(studentGate(facts, [], list).find((r) => r.id === "session")).toMatchObject({ status: "pending", detail: expect.stringContaining("Add --url") });
    expect(studentGate(facts, [site("pass")], list).find((r) => r.id === "session")).toMatchObject({ status: "met", detail: "What the site said." });
    expect(studentGate(facts, [site("warn")], list).find((r) => r.id === "session")).toMatchObject({ status: "pending", detail: expect.stringContaining("owner's written decision") });
  });

  it("leaves another account for a person to confirm, never passing it", () => {
    expect(gate((f) => (f.otherAccounts = 2)).find("accounts")).toMatchObject({ status: "pending" });
    expect(gate().find("accounts").status).toBe("met");
  });
});

describe("the version list", () => {
  const sections = [
    { id: "quantities", revision: 2, body: { blocks: ["a"] } },
    { id: "equations", revision: 2, body: { blocks: ["b"] } },
  ];
  const questions = [{ id: "p21-robot", revision: 2, body: { answer: 4, marking: { rule: "exact" } } }];
  const now = manifestOf("2025-2027", sections, questions);

  it("is the same whatever order things are read in, and holds no text or approval", () => {
    expect(manifestOf("2025-2027", [...sections].reverse(), questions)).toEqual(now);
    const text = JSON.stringify(now);
    expect(text).not.toContain("blocks");
    expect(text).not.toMatch(/"approv|"review|"teacher|"by"/);
    expect(now.what).toContain("not evidence that anyone reviewed or approved");
    expect(now.items.map((i) => i.id)).toEqual(["question:p21-robot", "section:equations", "section:quantities"]);
  });

  it("changes when a word, a mark or a version number changes", () => {
    const word = manifestOf("2025-2027", [{ ...sections[0], body: { blocks: ["a."] } }, sections[1]], questions);
    const mark = manifestOf("2025-2027", sections, [{ ...questions[0], body: { answer: 4, marking: { rule: "sf", figures: 2 } } }]);
    const version = manifestOf("2025-2027", sections, [{ ...questions[0], revision: 3 }]);
    const step = (reply: string) => manifestOf("2025-2027", sections, questions, [{ id: "acceleration-sign", revision: 1, body: { choices: [{ reply }] } }]);
    expect(new Set([now.digest, step("a").digest, step("b").digest]).size).toBe(3);
    expect(new Set([now.digest, word.digest, mark.digest, version.digest]).size).toBe(4);
  });

  it("passes only for exactly the listed versions, and names what changed", () => {
    expect(compareManifest(JSON.stringify(now), now)).toMatchObject({ status: "pass", detail: expect.stringContaining("It approves nothing") });
    // Saved with the package manager's own lines before it.
    expect(compareManifest(`\n> ralevel@0.1.0 pilot:manifest /path\n> pnpm exec tsx\n\n${JSON.stringify(now, null, 2)}\n`, now).status).toBe("pass");
    const later = manifestOf("2025-2027", [{ ...sections[0], revision: 3, body: { blocks: ["new"] } }], [...questions, { id: "p21-new", revision: 1, body: {} }]);
    const result = compareManifest(JSON.stringify(now), later);
    expect(result.status).toBe("fail");
    expect(result.detail).toContain("Changed or new: p21-new, quantities.");
    expect(result.detail).toContain("No longer served: equations.");
    expect(result.detail).toContain("does not cover these");
  });

  it("refuses a file that is not a version list", () => {
    for (const text of ["", "{", "[]", '{"digest":1,"items":[]}', '{"digest":"x"}', '{"approved":true}']) {
      expect(compareManifest(text, now), text).toMatchObject({ status: "fail", detail: expect.stringContaining("isn’t a version list") });
    }
  });
});
