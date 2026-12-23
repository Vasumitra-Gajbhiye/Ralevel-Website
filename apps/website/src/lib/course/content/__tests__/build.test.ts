import { describe, expect, it, vi } from "vitest";
import { questionBanks } from "../../questions";
import type { Question } from "../../questions/types";
import { findEntry } from "../../registry";
import { buildLive, servedRevisions, type ItemState } from "../build";
import { itemId, seedItems } from "../seeds";
import { isHidden, shownRevision, type Item, type Origin, type QuestionBody } from "../types";
import { hideItem, showItem } from "../workflow";
import { currentQuestions } from "../../practice/bank";
import { ann, at, reviewer, seedCourse, writer } from "./helpers";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb", () => ({ default: async () => {} }));

const KEY = "cambridge/physics/9702/2025-2027" as const;
const entry = findEntry(KEY)!;
const ID = "p21-cyclist";
const seeds = seedItems(KEY);
const seed = seeds.find((i) => i.kind === "question" && i.ref === ID)!;
const original = seed.revisions[0].body as QuestionBody;
const plan = entry.associations.lessons.find((l) => l.topicId === "2.1")!;
const firstSection = seeds.find((i) => i.kind === "section" && i.ref === plan.sections[0].id)!;

const rev = (revision: number, origin: Origin = "person") => ({
  revision,
  body: { ...original, prompt: `Prompt ${revision}`, sum: "(600-200)/80" } as QuestionBody,
  by: ann,
  at: at(revision),
  origin,
  note: "",
  source: "",
});
const ok = (...revisions: number[]) => revisions.map((revision) => ({ revision, by: ann, at: at(revision) }));
const hide = (revision: number, reason = "wrong") => ({ revision, reason, by: ann, at: at(99) });

function course(patch: Partial<Item>, { drafts = false, base = seed }: { drafts?: boolean; base?: Item } = {}) {
  const items = seeds.map((i) => (i._id === base._id ? { ...base, ...patch } : i));
  const body = (item: ItemState, revision: number) => items.find((i) => i._id === item._id)!.revisions.find((r) => r.revision === revision)!.body;
  return buildLive(entry, questionBanks(KEY), items, body, { drafts });
}
const served = (live: ReturnType<typeof course>): Question[] => live.banks.flatMap((b) => b.questions).filter((q) => q.id === ID);
const numbers = (live: ReturnType<typeof course>) => served(live).map((q) => q.revision);

const state = (revisions: [number, Origin][], approved: number[] = []): ItemState => ({
  ...seed,
  revisions: revisions.map(([revision, origin]) => ({ revision, origin, at: at(revision) })),
  approvals: ok(...approved),
  hidden: [],
});

describe("servedRevisions", () => {
  it("is every approved revision, oldest first", () => {
    expect(servedRevisions(state([[1, "code"], [2, "person"], [3, "person"]], [3, 1]), false)).toEqual([1, 3]);
  });

  it("never has an unapproved edit or AI revision, with drafts on or off", () => {
    const item = state([[1, "code"], [2, "person"], [3, "ai"]]);
    expect(servedRevisions(item, false)).toEqual([]);
    expect(servedRevisions(item, true)).toEqual([1]);
  });

  it("adds only our first draft while drafts are on, once", () => {
    expect(servedRevisions(state([[1, "code"]], [1]), true)).toEqual([1]);
    expect(servedRevisions(state([[1, "person"]]), true)).toEqual([]);
    expect(servedRevisions(state([[1, "code"], [2, "person"]], [2]), true)).toEqual([1, 2]);
  });
});

describe("a course with nothing reviewed", () => {
  it("serves no question and no lesson with drafts off", () => {
    const live = seedCourse(KEY, { drafts: false });
    expect(live.banks.flatMap((b) => b.questions)).toEqual([]);
    expect(live.lessons).toEqual([]);
  });

  it("serves only our first drafts with drafts on, none of them approved", () => {
    const live = seedCourse(KEY);
    const all = live.banks.flatMap((b) => b.questions);
    // Every revision written in the code: one for each choice question, and two for each
    // number question, so a set started on the first is still marked by it. One choice
    // question has a second as well, with its assumption stated (EDU-02).
    const written = questionBanks(KEY).flatMap((b) => b.questions);
    expect(all.map((q) => `${q.id}@${q.revision}`).sort()).toEqual(written.map((q) => `${q.id}@${q.revision}`).sort());
    expect(new Set(all.map((q) => q.id)).size).toBe(written.filter((q) => q.revision === 1).length);
    expect(all.every((q) => q.review.status !== "approved")).toBe(true);
    expect(all.filter((q) => q.revision > 1).every((q) => (q.format === "number" || q.id === "p21-train-sign") && q.revision === 2)).toBe(true);
    expect(live.lessons.map((l) => l.topicId)).toEqual(["2.1"]);
    expect(live.lessons[0].review.status).not.toBe("approved");
  });

  it("keeps the bank's skills, checks and reserves", () => {
    const [frame] = questionBanks(KEY);
    const [bank] = seedCourse(KEY).banks;
    expect({ ...bank, questions: [] }).toEqual({ ...frame, questions: [] });
  });
});

describe("questions", () => {
  it("never serves an edit or an AI revision before a person approves it", () => {
    const revisions = [rev(1, "code"), rev(2, "person"), rev(3, "ai")];
    expect(numbers(course({ revisions }))).toEqual([]);
    expect(numbers(course({ revisions }, { drafts: true }))).toEqual([1]);
    expect(numbers(course({ revisions, approvals: ok(1) }))).toEqual([1]);
  });

  it("serves a revision, with the approver's name, once it is approved", () => {
    const [q] = served(course({ revisions: [rev(1), rev(2)], approvals: ok(2) }));
    expect(q).toMatchObject({ id: ID, revision: 2, course: KEY, topicId: "2.1", prompt: "Prompt 2", review: { status: "approved", reviewer: "Ann", reference: "Revision 2" } });
    expect(q).not.toHaveProperty("withdrawn");
  });

  it("marks a hidden revision as withdrawn, and every older one", () => {
    const live = course({ revisions: [rev(1), rev(2), rev(3)], approvals: ok(1, 2, 3), hidden: [hide(2, "mistake")] });
    expect(numbers(live)).toEqual([1, 2, 3]);
    const [one, two, three] = served(live);
    expect(one.withdrawn).toMatchObject({ reason: "mistake" });
    expect(two.withdrawn).toEqual({ reason: "mistake", at: at(99).toISOString() });
    expect(three).not.toHaveProperty("withdrawn");
  });

  it("withdraws everything when the newest is hidden", () => {
    const live = course({ revisions: [rev(1), rev(2)], approvals: ok(1, 2), hidden: [hide(2)] });
    expect(served(live).every((q) => q.withdrawn)).toBe(true);
  });

  it("withdraws our first draft when it is hidden", () => {
    const [q] = served(course({ hidden: [hide(1, "bad")] }, { drafts: true }));
    expect(q.withdrawn).toMatchObject({ reason: "bad" });
  });

  it("makes a restored revision the current one, with the older approved ones still findable", () => {
    const restored = { ...rev(3), body: rev(1).body, restores: 1 };
    const live = course({ revisions: [rev(1), rev(2), restored], approvals: ok(1, 2, 3) });
    const qs = served(live);
    expect(qs.map((q) => q.revision)).toEqual([1, 2, 3]);
    expect(Math.max(...numbers(live))).toBe(3);
    expect(qs.map((q) => q.prompt)).toEqual(["Prompt 1", "Prompt 2", "Prompt 1"]);
    expect(qs.some((q) => q.withdrawn)).toBe(false);
  });

  it("never lets the staff-only sum reach a bank", () => {
    const live = course({ revisions: [rev(1)], approvals: ok(1) });
    expect(served(live)[0]).not.toHaveProperty("sum");
    expect(JSON.stringify(live.banks)).not.toMatch(/"sum":/);
    expect(JSON.stringify(live)).not.toContain("(600-200)/80");
  });

  it("leaves every other question as it was", () => {
    const ids = (live: ReturnType<typeof course>) => live.banks.flatMap((b) => b.questions.filter((q) => q.id !== ID).map((q) => `${q.id}@${q.revision}`)).sort();
    expect(ids(course({ revisions: [rev(1)], approvals: ok(1) }, { drafts: true }))).toEqual(ids(seedCourse(KEY)));
  });
});

describe("lessons", () => {
  const others = plan.sections.slice(1).length;
  /** Hides everything written so far, however many revisions the code has. */
  const hideAll = (item: Item) => hide(item.revisions.length);

  it("leaves a hidden section out of the lesson", () => {
    const live = course({ hidden: [hideAll(firstSection)] }, { drafts: true, base: firstSection });
    expect(live.lessons[0].sections.map((s) => s.id)).toEqual(plan.sections.slice(1).filter((s) => seeds.some((i) => i.ref === s.id && i.revisions.length)).map((s) => s.id));
    expect(live.lessons[0].sections).toHaveLength(seedCourse(KEY).lessons[0].sections.length - 1);
    expect(others).toBeGreaterThan(0);
  });

  it("brings the section back with a newer approved revision", () => {
    const section = firstSection.revisions[0];
    const next = { ...section, revision: 2, origin: "person" as const, at: at(2) };
    const live = course({ revisions: [section, next], approvals: ok(2), hidden: [hide(1)] }, { drafts: true, base: firstSection });
    const found = live.lessons[0].sections.find((s) => s.id === firstSection.ref)!;
    expect(found.revision).toBe(2);
    expect(found.review?.status).toBe("approved");
  });

  it("serves only an approved section with drafts off, as approved", () => {
    const live = course({ approvals: ok(1) }, { base: firstSection });
    expect(live.lessons).toHaveLength(1);
    expect(live.lessons[0].sections.map((s) => s.id)).toEqual([firstSection.ref]);
    expect(live.lessons[0].review.status).toBe("approved");
    expect(live.lessons[0].revision).toBe(1);
  });

  it("is not approved while any section in it isn't", () => {
    expect(seedCourse(KEY).lessons[0].sections.every((s) => s.review?.status !== "approved")).toBe(true);
    const live = course({ approvals: ok(1) }, { base: firstSection, drafts: true });
    expect(live.lessons[0].review.status).not.toBe("approved");
  });

  it("has no lesson when every section is hidden", () => {
    const written = seeds.filter((i) => i.kind === "section" && i.topicId === "2.1" && i.revisions.length);
    const items = seeds.map((i) => (written.includes(i) ? { ...i, hidden: [hideAll(i)] } : i));
    const live = buildLive(entry, questionBanks(KEY), items, (item, r) => items.find((i) => i._id === item._id)!.revisions.find((x) => x.revision === r)!.body, { drafts: true });
    expect(live.lessons).toEqual([]);
  });

  it("takes a section's ids from the plan", () => {
    expect(itemId(KEY, "section", firstSection.ref, "2.1")).toBe(firstSection._id);
  });
});

// Phase 7.5.6b. Found by the test of what each page shows after a withdrawal
// (audit A15): since 7.5.2 and 7.5.3b the code holds two drafts of 22 questions
// and of every lesson section, students are given the newer, and hiding one
// took out the older. Staff were told "Hidden" while students still had it.
describe("withdrawing something the code holds two drafts of", () => {
  const current = (live: ReturnType<typeof course>) => live.banks.flatMap(currentQuestions).filter((q) => q.id === ID);

  it("has two drafts of this question and of this section to begin with", () => {
    expect(seed.revisions.map((r) => [r.revision, r.origin])).toEqual([[1, "code"], [2, "code"]]);
    expect(firstSection.revisions.length).toBeGreaterThanOrEqual(2);
    expect(firstSection.revisions.every((r) => r.origin === "code")).toBe(true);
  });

  it("names the newer draft as what students get, which is what they are given", () => {
    expect(shownRevision(seed)).toBe(2);
    expect(current(course({}, { drafts: true }))).toMatchObject([{ revision: 2 }]);
    expect(shownRevision(firstSection)).toBe(firstSection.revisions.length);
    expect(course({}, { drafts: true }).lessons[0].sections[0].revision).toBe(firstSection.revisions.length);
  });

  it("takes the question away from students when staff hide it", () => {
    const hidden = hideItem(seed, writer, { reason: "The answer is wrong." }, at(5));
    expect(hidden.hidden).toMatchObject([{ revision: 2, reason: "The answer is wrong." }]);
    expect(isHidden(hidden)).toBe(true);
    const live = course({ hidden: hidden.hidden }, { drafts: true });
    expect(current(live)).toEqual([]);
    // Both drafts are kept for anyone who already answered one, each marked as withdrawn.
    expect(served(live).map((q) => [q.revision, !!q.withdrawn])).toEqual([[1, true], [2, true]]);
  });

  it("takes the section out of the lesson when staff hide it", () => {
    const hidden = hideItem(firstSection, writer, { reason: "A graph is wrong." }, at(5));
    expect(hidden.hidden).toMatchObject([{ revision: firstSection.revisions.length }]);
    const live = course({ hidden: hidden.hidden }, { drafts: true, base: firstSection });
    expect(live.lessons[0].sections.map((s) => s.id)).not.toContain(firstSection.ref);
    expect(live.lessons[0].sections).toHaveLength(seedCourse(KEY).lessons[0].sections.length - 1);
  });

  it("gives both back when a reviewer shows them again", () => {
    const shown = showItem(hideItem(seed, writer, { reason: "x" }, at(5)), reviewer, { note: "It was right." }, at(6));
    expect(isHidden(shown)).toBe(false);
    expect(current(course({ hidden: shown.hidden }, { drafts: true }))).toMatchObject([{ revision: 2 }]);
  });

  it("still names the one draft of an item that has only one, and the last approval once there is one", () => {
    const single = seeds.find((i) => i.kind === "question" && i.revisions.length === 1)!;
    expect(shownRevision(single)).toBe(1);
    expect(shownRevision({ ...seed, approvals: ok(2) })).toBe(2);
    expect(shownRevision({ ...seed, revisions: [...seed.revisions, rev(3)], approvals: ok(2, 3) })).toBe(3);
    expect(shownRevision({ revisions: [], approvals: [] })).toBeNull();
  });
});
