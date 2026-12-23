import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { questionBanks } from "../../questions";
import type { ChoiceQuestion, NumberQuestion, Question, QuestionBank } from "../../questions/types";
import { findEntry } from "../../registry";
import { seedCourse } from "../../content/__tests__/helpers";
import { checkRefs } from "../../questions/placed";
import { allSummaries, check, currentQuestions, lessonRefs, makeSet, makeSimilar, practiceEntries, practiceEntry, readQuestions, sectionChecks, summaries, toPublic } from "../bank";
import { seeded, secretKeys } from "./helpers";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb", () => ({ default: async () => { throw new Error("No database in this suite"); } }));
vi.mock("@/lib/course/content/live", async () => (await import("../../content/__tests__/helpers")).mockLive("cambridge/physics/9702/2025-2027"));

const KEY = "cambridge/physics/9702/2025-2027";
const registered = findEntry(KEY)!;
const entry = seedCourse(KEY);
const [real] = questionBanks(KEY);
const swimmer = real.questions.find((q) => q.id === "p21-swimmer") as ChoiceQuestion;
const cyclist = real.questions.find((q) => q.id === "p21-cyclist") as NumberQuestion;

const pilot = (on: boolean) => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("PHYSICS_9702_PILOT", on ? "local" : "");
};
beforeEach(() => pilot(true));
afterEach(() => vi.unstubAllEnvs());

const bankOf = (...questions: Question[]): QuestionBank => ({ ...real, checks: {}, questions });
const input = (id: string, revision: number, answer: object, extra = {}) => ({ id, revision, answer, submission: "11111111-1111-4111-8111-111111111111", seen: [], current: [], ...extra });
/** The text of everything that gives an answer away. */
const secretText = (q: Question) =>
  [q.right, ...q.solution.map((s) => s.md), ...(q.format === "choice" ? q.choices.flatMap((c) => c.reply ?? []) : [q.otherwise, ...q.slips.map((s) => s.reply)])].filter((text) => text.length >= 20);

describe("which editions have practice", () => {
  it("has none while the pilot is off", () => {
    pilot(false);
    expect(practiceEntry(KEY)).toBeNull();
    expect(practiceEntries()).toEqual([]);
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    vi.stubEnv("PHYSICS_9702_PILOT", "off");
    vi.stubEnv("NODE_ENV", "production");
    expect(practiceEntry(KEY)).toBeNull();
    vi.stubEnv("PHYSICS_9702_PILOT", "local");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", "1");
    expect(practiceEntry(KEY)).toBeNull();
  });

  it("is on for the verified edition while the pilot is on", () => {
    expect(practiceEntry(KEY)).toBe(registered);
    expect(practiceEntries()).toEqual([registered]);
  });

  it("never serves another edition, or an unknown course", () => {
    expect(practiceEntry("cambridge/physics/9702/2028-2030")).toBeNull();
    expect(practiceEntry("cambridge/chemistry/9701/2025-2027")).toBeNull();
    expect(practiceEntry("")).toBeNull();
    expect(questionBanks("cambridge/physics/9702/2028-2030")).toEqual([]);
  });
});

describe("what a student's browser gets", () => {
  const all = real.questions.map((q) => toPublic(real, q));

  it("has the same fields for every question and no marking data", () => {
    for (const p of all) {
      expect(secretKeys(p), p.id).toEqual([]);
      const common = ["approved", "format", "hint", "id", "prompt", "revision", "section", "skill", "topicId"];
      const extra = p.format === "choice" ? ["choices", "order"] : ["units"];
      expect(Object.keys(p).filter((k) => k !== "graph" && k !== "chart").sort(), p.id).toEqual([...common, ...extra].sort());
      if (p.format === "choice") expect(p.choices.every((c) => ["html,id", "chart,html,id"].includes(Object.keys(c).sort().join())), p.id).toBe(true);
    }
  });

  it("never carries the text of a reply, explanation or solution", () => {
    for (const q of real.questions) {
      const json = JSON.stringify(toPublic(real, q));
      for (const secret of secretText(q)) {
        expect(json, `${q.id}: ${secret.slice(0, 40)}`).not.toContain(secret);
        expect(json, `${q.id} html`).not.toContain(JSON.stringify(secret).slice(1, -1));
      }
    }
  });

  it("is not marked approved while unreviewed", () => {
    expect(all.every((p) => !p.approved)).toBe(true);
  });

  it("is the same for set responses, similar questions and saved sets", () => {
    const set = makeSet(entry, { topics: ["2.1"], count: 20, seen: [] }, seeded(1));
    const similar = makeSimilar(entry, { id: "p21-swimmer", seen: [], current: [] }, seeded(1));
    const saved = readQuestions(entry, set.items.map((i) => i.ref));
    for (const response of [set, similar, saved]) expect(secretKeys(response)).toEqual([]);
    for (const q of set.questions) {
      const json = JSON.stringify(q);
      for (const secret of secretText(real.questions.find((x) => x.id === q.id)!)) expect(json).not.toContain(secret);
    }
  });

  it("gives choices in the order asked, and the order back", () => {
    const shown = toPublic(real, swimmer, ["d", "c", "b", "a"]);
    expect(shown).toMatchObject({ order: ["d", "c", "b", "a"] });
    expect(shown.format === "choice" && shown.choices.map((c) => c.id)).toEqual(["d", "c", "b", "a"]);
  });

  it("ignores an order that doesn't match the choices exactly", () => {
    for (const order of [[], ["a"], ["a", "b", "c"], ["a", "a", "b", "c"], ["a", "b", "c", "e"], ["a", "b", "c", "d", "d"], ["A", "B", "C", "D"], undefined]) {
      const shown = toPublic(real, swimmer, order);
      expect(shown.format === "choice" && shown.choices.map((c) => c.id), JSON.stringify(order)).toEqual(["a", "b", "c", "d"]);
    }
  });

  it("has no choices or order for a number question", () => {
    const shown = toPublic(real, cyclist, ["d", "c", "b", "a"]);
    expect(shown).not.toHaveProperty("order");
    expect(shown).toMatchObject({ format: "number", units: cyclist.units });
  });

  it("turns Markdown and maths into HTML, and drops raw HTML", () => {
    const sneaky: NumberQuestion = { ...cyclist, prompt: 'Find $v^2$ <script>alert(1)</script><img src=x onerror="alert(1)">' };
    const { prompt } = toPublic(real, sneaky);
    expect(prompt).toContain("katex");
    expect(prompt).not.toMatch(/<script|<img|onerror/i);
  });
});

describe("which questions are current", () => {
  const old = { ...swimmer, revision: 1 };
  const next = { ...swimmer, revision: 2, answer: "c" as const };

  it("is the newest revision of each question", () => {
    expect(currentQuestions(bankOf(old, cyclist, next)).map((q) => `${q.id}@${q.revision}`)).toEqual(["p21-swimmer@2", "p21-cyclist@1"]);
    expect(currentQuestions(bankOf(next, old)).map((q) => q.revision)).toEqual([2]);
  });

  it("leaves out a question whose newest revision is withdrawn", () => {
    const gone = { ...next, withdrawn: { reason: "wrong", at: "2026-12-21" } };
    expect(currentQuestions(bankOf(old, gone, cyclist)).map((q) => q.id)).toEqual(["p21-cyclist"]);
    expect(summaries(entry, undefined, [bankOf(old, gone, cyclist)]).map((q) => q.id)).toEqual(["p21-cyclist"]);
  });

  it("describes each question without its text, and flags the lesson checks and the reserves", () => {
    const everything = allSummaries(entry, ["2.1"]);
    expect(everything).toHaveLength(currentQuestions(real).length);
    expect(everything.filter((q) => q.check).map((q) => q.id).sort()).toEqual(checkRefs(real).sort());
    expect(everything.filter((q) => q.reserve).map((q) => q.id).sort()).toEqual(Object.values(real.reserves).sort());
    expect(secretKeys(everything)).toEqual([]);
    expect(allSummaries(entry, ["9.9"])).toEqual([]);
    expect(Object.keys(everything[0]).sort()).toEqual(["check", "format", "id", "reserve", "revision", "section", "skill", "topicId"]);
  });

  it("leaves the questions kept back for later out of every ordinary count", () => {
    const list = summaries(entry, ["2.1"]);
    const reserved = Object.values(real.reserves);
    expect(list.some((q) => q.reserve)).toBe(false);
    expect(list.map((q) => q.id).filter((id) => reserved.includes(id))).toEqual([]);
    expect(list).toHaveLength(currentQuestions(real).length - reserved.length);
    expect(allSummaries(entry, ["2.1"])).toHaveLength(currentQuestions(real).length);
    expect(summaries(entry, ["9.9"])).toEqual([]);
  });

  it("has one reserve for each idea, and never a lesson check", () => {
    const reserved = Object.entries(real.reserves);
    expect(reserved.map(([skill]) => skill).sort()).toEqual(real.skills.map((s) => s.id).sort());
    const byId = new Map(real.questions.map((q) => [q.id, q]));
    for (const [skill, id] of reserved) {
      expect(byId.get(id)?.skill, id).toBe(skill);
      expect(checkRefs(real)).not.toContain(id);
    }
  });
});

describe("a withdrawn revision", () => {
  const rev1 = { ...swimmer, revision: 1 };
  const rev2 = { ...swimmer, revision: 2, withdrawn: { reason: "wrong answer", at: "2026-12-21" } };
  const banks = [bankOf(rev1, rev2, cyclist)];

  it("reads as withdrawn, and so do the revisions before it", () => {
    const read = readQuestions(entry, [{ id: "p21-swimmer", revision: 2 }, { id: "p21-swimmer", revision: 1 }, { id: "p21-cyclist", revision: 1 }], banks);
    expect(read[0]).toEqual({ id: "p21-swimmer", revision: 2, withdrawn: true });
    expect(read[1]).toEqual({ id: "p21-swimmer", revision: 1, withdrawn: true });
    expect(read[2]).toMatchObject({ id: "p21-cyclist", format: "number" });
  });

  it("isn't picked, for a set or a similar question", () => {
    for (let seed = 1; seed < 30; seed++) {
      const set = makeSet(entry, { topics: ["2.1"], count: 20, seen: [] }, seeded(seed), banks);
      expect(set.items.map((i) => i.ref.id)).toEqual(["p21-cyclist"]);
      expect(makeSimilar(entry, { id: "p21-cyclist", seen: [], current: [] }, seeded(seed), banks).items).toEqual([]);
    }
  });

  it("can't be checked, however it was answered", () => {
    expect(check(entry, input("p21-swimmer", 2, { choice: "b" }), banks)).toBeNull();
    expect(check(entry, input("p21-swimmer", 1, { choice: "b" }), banks)).toBeNull();
    expect(check(entry, input("p21-swimmer", 2, {}), banks)).toBeNull();
  });

  it("doesn't take the one before it down when only an earlier revision was withdrawn", () => {
    const fixed = [bankOf({ ...swimmer, revision: 1, withdrawn: { reason: "typo", at: "2026-12-21" } }, { ...swimmer, revision: 2 })];
    expect(readQuestions(entry, [{ id: "p21-swimmer", revision: 1 }, { id: "p21-swimmer", revision: 2 }], fixed).map((q) => "withdrawn" in q)).toEqual([true, false]);
    expect(check(entry, input("p21-swimmer", 2, { choice: "b" }), fixed)).toMatchObject({ valid: true });
    expect(check(entry, input("p21-swimmer", 1, { choice: "b" }), fixed)).toBeNull();
    expect(summaries(entry, undefined, fixed).map((q) => q.revision)).toEqual([2]);
  });

  it("reads an unknown revision or question as withdrawn", () => {
    expect(readQuestions(entry, [{ id: "p21-swimmer", revision: 99 }, { id: "nope", revision: 1 }], banks)).toEqual([
      { id: "p21-swimmer", revision: 99, withdrawn: true },
      { id: "nope", revision: 1, withdrawn: true },
    ]);
    expect(check(entry, input("nope", 1, { choice: "a" }), banks)).toBeNull();
  });

  it("leaves a lesson without its check", () => {
    const check = { ...bankOf(rev1, rev2), checks: { quantities: [{ question: "p21-swimmer", title: "Average velocity" }] } };
    expect(sectionChecks(entry, "2.1", "quantities").map((c) => c.question.id)).toEqual(["p21-swimmer"]);
    expect(sectionChecks(entry, "2.1", "nowhere")).toEqual([]);
    expect(sectionChecks(entry, "9.9", "quantities")).toEqual([]);
    expect(sectionChecks({ ...entry, banks: [check] }, "2.1", "quantities")).toEqual([]);
    expect(currentQuestions(check)).toEqual([]);
  });
});

describe("an old revision", () => {
  const rev1 = { ...swimmer, revision: 1, answer: "b" as const };
  const rev2 = { ...swimmer, revision: 2, answer: "c" as const };
  const banks = [bankOf(rev1, rev2)];

  it("is still marked by its own answer after a newer one exists", () => {
    expect(check(entry, input("p21-swimmer", 1, { choice: "b" }), banks)).toMatchObject({ valid: true, feedback: { correct: true, answerChoice: "b" } });
    expect(check(entry, input("p21-swimmer", 1, { choice: "c" }), banks)).toMatchObject({ valid: true, feedback: { correct: false } });
    expect(check(entry, input("p21-swimmer", 2, { choice: "c" }), banks)).toMatchObject({ valid: true, feedback: { correct: true, answerChoice: "c" } });
    expect(check(entry, input("p21-swimmer", 2, { choice: "b" }), banks)).toMatchObject({ valid: true, feedback: { correct: false } });
  });

  it("is still read as it was, while new sets use the newest", () => {
    const text = (n: number) => (readQuestions(entry, [{ id: "p21-swimmer", revision: n }], [bankOf({ ...rev1, prompt: "OLD" }, { ...rev2, prompt: "NEW" })])[0] as { prompt: string }).prompt;
    expect(text(1)).toContain("OLD");
    expect(text(2)).toContain("NEW");
    expect(summaries(entry, undefined, banks)).toMatchObject([{ id: "p21-swimmer", revision: 2 }]);
    expect(makeSet(entry, { topics: ["2.1"], count: 5, seen: [] }, seeded(1), banks).items[0].ref.revision).toBe(2);
  });
});

describe("check", () => {
  it("returns the same result for the same submission, every time", () => {
    const first = check(entry, input("p21-cyclist", 1, { text: "5", unit: "m/s" }));
    expect(check(entry, input("p21-cyclist", 1, { text: "5", unit: "m/s" }))).toEqual(first);
    expect(first).toMatchObject({ valid: true, submission: "11111111-1111-4111-8111-111111111111", feedback: { correct: true } });
  });

  it("gives an invalid answer back as invalid, with nothing that marks it", () => {
    for (const answer of [{}, { text: "5" }, { text: "abc", unit: "m/s" }, { text: "5", unit: "kg" }]) {
      const result = check(entry, input("p21-cyclist", 1, answer));
      expect(result, JSON.stringify(answer)).toMatchObject({ valid: false });
      expect(result).not.toHaveProperty("feedback");
      expect(result).not.toHaveProperty("submission");
    }
    expect(check(entry, input("p21-swimmer", 1, {}))).toMatchObject({ valid: false, field: "choice" });
  });

  it("explains a wrong answer with the exact reply, mix-up, solution and lesson", () => {
    const result = check(entry, input("p21-cyclist", 1, { text: "10", unit: "m/s" }));
    expect(result).toMatchObject({
      valid: true,
      feedback: {
        correct: false,
        misconception: { id: "distance-as-displacement" },
        skill: { id: "distance-displacement" },
        explain: { title: cyclist.explain.title },
      },
    });
    if (!result?.valid) throw new Error("expected feedback");
    expect(result.feedback.reply).toContain("average");
    expect(result.feedback.solution).toHaveLength(cyclist.solution.length);
    expect(result.feedback.explain.href).toMatch(new RegExp(`^/.+#${cyclist.explain.block}$`));
    expect(result.feedback.misconception).toEqual({ id: "distance-as-displacement", label: real.misconceptions.find((m) => m.id === "distance-as-displacement")!.label });
  });

  it("shows the right answer only after marking", () => {
    const result = check(entry, input("p21-swimmer", 1, { choice: "a" }));
    expect(result).toMatchObject({ valid: true, feedback: { correct: false, answerChoice: "b" } });
    expect(JSON.stringify(result)).toContain("0.60");
  });

  it("says whether another question is ready", () => {
    const fresh = check(entry, input("p21-cyclist", 1, { text: "5", unit: "m/s" }));
    expect(fresh).toMatchObject({ feedback: { similar: "new" } });
    const sameIdea = real.questions.filter((q) => q.skill === cyclist.skill).map((q) => q.id);
    const spent = check(entry, input("p21-cyclist", 1, { text: "5", unit: "m/s" }, { seen: sameIdea, current: [] }));
    expect(spent).toMatchObject({ feedback: { similar: "repeat" } });
    const none = check(entry, input("p21-cyclist", 1, { text: "5", unit: "m/s" }, { seen: [], current: sameIdea }));
    expect(none).toMatchObject({ feedback: { similar: null } });
  });
});

describe("a set that checks missed ideas again", () => {
  /** The question kept back for this idea, whichever one that is. */
  const KEPT = real.reserves["signed-area"];
  const skillOf = (id: string) => real.questions.find((q) => q.id === id)!.skill;
  const idsOfSkill = (skill: string) => real.questions.filter((q) => q.skill === skill).map((q) => q.id);
  const review = (skills: string[], extra = {}) => makeSet(entry, { topics: ["2.1"], count: 5, seen: [], review: skills, ...extra }, seeded(1));

  it("has one new question for each idea, the one kept back first, marked as a review", () => {
    const set = review(["signed-area", "tangent"]);
    expect(set.items.map((i) => i.ref.id)).toEqual([KEPT, "p21-ramp-trolley"]);
    expect(set.items.map((i) => i.skill)).toEqual(["signed-area", "tangent"]);
    expect(set.items.every((i) => i.review === true && i.seen === "new")).toBe(true);
    expect(set.questions.map((q) => q.id)).toEqual([KEPT, "p21-ramp-trolley"]);
    expect(set.gaps).toEqual([]);
    expect(set.available).toBe(2);
    // `review: true` on an item only says why it is there.
    expect(secretKeys(set.questions)).toEqual([]);
    expect(secretKeys({ ...set, items: set.items.map(({ review: _, ...item }) => item) })).toEqual([]);
  });

  it("is a different question from every one already answered on the idea", () => {
    for (const skill of real.skills.map((s) => s.id)) {
      const own = idsOfSkill(skill);
      const [seenOne] = own;
      const set = review([skill], { seen: [seenOne] });
      expect(set.items.map((i) => i.ref.id), skill).toHaveLength(1);
      expect(set.items[0].ref.id).not.toBe(seenOne);
      expect(skillOf(set.items[0].ref.id)).toBe(skill);
    }
  });

  it("uses the reserve for every idea in the bank", () => {
    const set = review(real.skills.map((s) => s.id), { count: 20 });
    expect(set.items.map((i) => i.ref.id).sort()).toEqual(Object.values(real.reserves).sort());
  });

  it("falls back to an ordinary question once the one kept back was answered", () => {
    const set = review(["signed-area"], { seen: [KEPT] });
    expect(set.items).toHaveLength(1);
    expect(set.items[0].ref.id).not.toBe(KEPT);
    expect(skillOf(set.items[0].ref.id)).toBe("signed-area");
    expect(set.gaps).toEqual([]);
  });

  it("names a gap, with where the notes explain it, when no new question is left", () => {
    const set = review(["signed-area", "tangent"], { seen: idsOfSkill("signed-area") });
    expect(set.items.map((i) => i.skill)).toEqual(["tangent"]);
    expect(set.gaps).toEqual([{ skill: "signed-area", title: expect.any(String), explain: { title: expect.any(String), href: expect.stringContaining("#") } }]);
    expect(set.available).toBe(2);
    const none = review(["signed-area"], { seen: idsOfSkill("signed-area") });
    expect(none).toMatchObject({ items: [], questions: [] });
    expect(none.gaps).toHaveLength(1);
  });

  it("has no gap merely because the check is early and only the reserve is new", () => {
    const own = idsOfSkill("signed-area").filter((id) => id !== KEPT);
    const early = review(["signed-area"], { seen: own, early: true });
    expect(early.items).toEqual([]);
    expect(early.gaps).toEqual([]);
    // Once it is due, the reserve is the question.
    expect(review(["signed-area"], { seen: own }).items.map((i) => i.ref.id)).toEqual([KEPT]);
  });

  it("practises early with ordinary questions, never the reserve", () => {
    const set = review(["signed-area", "tangent", "convert-units"], { early: true });
    expect(set.items).toHaveLength(3);
    expect(set.items.map((i) => i.ref.id).filter((id) => Object.values(real.reserves).includes(id))).toEqual([]);
    expect(set.gaps).toEqual([]);
  });

  it("is a gap early too when nothing at all is new", () => {
    const set = review(["signed-area"], { seen: idsOfSkill("signed-area"), early: true });
    expect(set.items).toEqual([]);
    expect(set.gaps).toHaveLength(1);
  });

  it("ignores ideas the course doesn't have", () => {
    expect(review(["nope"])).toMatchObject({ items: [], questions: [], gaps: [], available: 0 });
    const mixed = review(["nope", "signed-area", "also-nope"]);
    expect(mixed.items.map((i) => i.ref.id)).toEqual([KEPT]);
    expect(mixed.gaps).toEqual([]);
    expect(mixed.available).toBe(1);
    expect(review([])).toMatchObject({ items: [], gaps: [], available: 0 });
  });

  it("counts an idea listed twice once", () => {
    const set = review(["signed-area", "signed-area"]);
    expect(set.available).toBe(1);
    expect(set.gaps).toEqual([]);
    const gap = review(["signed-area", "signed-area"], { seen: idsOfSkill("signed-area") });
    expect(gap.gaps).toHaveLength(1);
  });

  // Phase 7.5.5, audit A13: an honest repeat for an idea with nothing new left.
  it("gives a repeat only when asked and only when nothing is new, and never calls it a check", () => {
    const seen = idsOfSkill("signed-area");
    const set = review(["signed-area"], { seen, repeats: true });
    expect(set.items).toHaveLength(1);
    // The one answered longest ago.
    expect(set.items[0]).toMatchObject({ ref: { id: seen[0] }, skill: "signed-area", seen: "repeat" });
    expect(set.items[0]).not.toHaveProperty("review");
    expect(set.questions.map((q) => q.id)).toEqual([seen[0]]);
    expect(secretKeys(set)).toEqual([]);
    // With one question still new, asking for repeats gives the new one, as a check.
    const fresh = review(["signed-area"], { seen: seen.filter((id) => id !== KEPT), repeats: true });
    expect(fresh.items).toMatchObject([{ ref: { id: KEPT }, seen: "new", review: true }]);
  });

  it("mixes a check and a repeat by idea, and marks only the new question as a check", () => {
    const set = review(["signed-area", "tangent"], { seen: idsOfSkill("signed-area"), repeats: true });
    expect(set.items.map((i) => [i.skill, i.seen, i.review])).toEqual([
      ["signed-area", "repeat", undefined],
      ["tangent", "new", true],
    ]);
  });

  it("stops at the count", () => {
    expect(review(["signed-area", "tangent", "convert-units"], { count: 2 }).items).toHaveLength(2);
  });

  it("only looks at the topics asked for", () => {
    expect(makeSet(entry, { topics: ["2.2"], count: 5, seen: [], review: ["signed-area"] }, seeded(1))).toMatchObject({ items: [], gaps: [], available: 0 });
  });

  it("leaves a withdrawn question out", () => {
    // Newer than every revision the bank has, so it is the one a set would use.
    const gone = { ...(real.questions.find((q) => q.id === KEPT) as Question), revision: 9, withdrawn: { reason: "wrong", at: "2026-12-21" } };
    const banks = [{ ...real, questions: [...real.questions, gone] }];
    const set = makeSet(entry, { topics: ["2.1"], count: 5, seen: [], review: ["signed-area"] }, seeded(1), banks);
    expect(set.items.map((i) => i.ref.id)).not.toContain(KEPT);
    expect(set.items).toHaveLength(1);
  });

  it("is never used for an ordinary set, similar question or lesson check", () => {
    const kept = Object.values(real.reserves);
    for (let seed = 1; seed <= 30; seed++) {
      expect(makeSet(entry, { topics: ["2.1"], count: 20, seen: [] }, seeded(seed)).items.map((i) => i.ref.id).filter((id) => kept.includes(id))).toEqual([]);
      expect(makeSet(entry, { topics: ["2.1"], count: 20, seen: ["p21-cyclist"], like: ["p21-cyclist"] }, seeded(seed)).items.map((i) => i.ref.id).filter((id) => kept.includes(id))).toEqual([]);
      const similar = makeSimilar(entry, { id: "p21-cyclist", seen: [], current: ["p21-cyclist"] }, seeded(seed));
      expect(similar.items.map((i) => i.ref.id).filter((id) => kept.includes(id))).toEqual([]);
    }
    for (const section of Object.keys(real.checks)) for (const { question } of sectionChecks(entry, "2.1", section)) expect(kept).not.toContain(question.id);
  });
});

describe("a new set", () => {
  it("pins each question's revision and choice order", () => {
    const set = makeSet(entry, { topics: ["2.1"], count: 20, seen: [] }, seeded(4));
    expect(set.items).toHaveLength(set.questions.length);
    for (const item of set.items) {
      // The newest revision: number questions have a second one, marked by the marking contract.
      // One choice question has a second too: its prompt now states its assumption (EDU-02).
      const q = real.questions.filter((x) => x.id === item.ref.id).sort((a, b) => b.revision - a.revision)[0];
      expect(item.ref.revision).toBe(q.revision);
      expect(item.ref.revision).toBe(q.format === "number" || q.id === "p21-train-sign" ? 2 : 1);
      if (q.format === "number") expect(item.ref).not.toHaveProperty("order");
      else if (q.ordered) expect(item.ref.order).toEqual(q.choices.map((c) => c.id));
      else expect([...item.ref.order!].sort()).toEqual(["a", "b", "c", "d"]);
      const shown = set.questions.find((x) => x.id === item.ref.id)!;
      if (shown.format === "choice") expect(shown.order).toEqual(item.ref.order);
    }
  });

  it("is never longer than asked for or padded, and can be empty", () => {
    expect(makeSet(entry, { topics: ["2.1"], count: 5, seen: [] }, seeded(1)).items).toHaveLength(5);
    expect(makeSet(entry, { topics: ["2.1"], count: 5, seen: [] }, seeded(1)).available).toBe(summaries(entry, ["2.1"]).length);
    expect(makeSet(entry, { topics: ["2.1"], count: 5, seen: real.questions.map((q) => q.id) }, seeded(1))).toMatchObject({ items: [], questions: [] });
    expect(makeSet(entry, { topics: ["2.2"], count: 5, seen: [] }, seeded(1)).items).toEqual([]);
  });

  it("keeps to one section when asked", () => {
    const set = makeSet(entry, { topics: ["2.1"], count: 20, seen: [], section: "free-fall" }, seeded(1));
    expect(set.items.length).toBeGreaterThan(0);
    expect(new Set(set.items.map((i) => i.section))).toEqual(new Set(["free-fall"]));
  });

  it("practises the ideas of missed questions with new ones", () => {
    const set = makeSet(entry, { topics: ["2.1"], count: 5, seen: ["p21-cyclist"], like: ["p21-cyclist"] }, seeded(1));
    expect(new Set(set.items.map((i) => i.skill))).toEqual(new Set(["distance-displacement"]));
    expect(set.items.map((i) => i.ref.id)).not.toContain("p21-cyclist");
  });

  it("links to the lessons of the topics, and only real ones", () => {
    const set = makeSet(entry, { topics: ["2.1"], count: 3, seen: [] }, seeded(1));
    expect(set.lessons).toEqual([{ topicId: "2.1", title: "Equations of motion", href: expect.stringContaining("/"), sections: expect.objectContaining({ quantities: expect.any(String) }) }]);
    expect(Object.keys(set.lessons[0].sections)).toEqual(real.skills.map((s) => s.section).filter((s, i, all) => all.indexOf(s) === i));
    expect(lessonRefs(entry, ["2.1", "9.9", "2.1.1"])).toHaveLength(1);
    expect(lessonRefs(entry, ["2.1"], true)[0].href).toContain("2025-2027");
    expect(lessonRefs(entry, ["2.1"], false)[0].href).not.toContain("2025-2027");
  });

  it("offers a similar question that isn't in the set", () => {
    const set = makeSimilar(entry, { id: "p21-cyclist", seen: [], current: ["p21-cyclist", "p21-lift"] }, seeded(1));
    expect(set.items).toHaveLength(1);
    expect(set.items[0].skill).toBe("distance-displacement");
    expect(["p21-cyclist", "p21-lift"]).not.toContain(set.items[0].ref.id);
    expect(set.lessons.map((l) => l.topicId)).toEqual(["2.1"]);
  });

  it("offers nothing when no other question covers the idea", () => {
    const lone = [bankOf(cyclist)];
    expect(makeSimilar(entry, { id: "p21-cyclist", seen: [], current: [] }, seeded(1), lone)).toMatchObject({ items: [], questions: [], lessons: [], available: 0 });
  });
});
