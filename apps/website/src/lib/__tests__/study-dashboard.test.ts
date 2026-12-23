import { describe, expect, it } from "vitest";
import type { NotebookItem } from "../course/practice/notebook-types";
import {
  currentSuggestion,
  dueChecks,
  homeTasks,
  matchCourse,
  nextLesson,
  NO_TASK,
  studiedUnpinned,
  studyWeek,
  suggestions,
  type DashboardSubject,
} from "../study-dashboard";

/** The top suggestion, as the Dashboard used to choose a single next step. */
const nextAction = (
  progress: Parameters<typeof suggestions>[0]["progress"],
  recent: { title: string; path: string } | null,
  savedDeck?: { title: string; href: string },
  subject?: DashboardSubject,
) => suggestions({ progress, recent, savedDeck, subject })[0];

const deck = {
  title: "Waves",
  href: "/flashcards/physics/waves",
  subject: "physics",
  learned: 1,
  due: 0,
  total: 4,
  unseen: 3,
  started: true,
  lastReview: 0,
};
const last = { title: "History", path: "/resources/history#papers" };
it("puts all due cards ahead of new ones and recent visits", () => {
  expect(nextAction([deck, { ...deck, due: 2 }], last, deck)).toMatchObject({
    title: "Review 2 flashcards",
    href: "/flashcards/review",
  });
  expect(nextAction([deck], last, undefined).href).toBe(deck.href + "/study");
  expect(nextAction([], last, deck).href).toBe(last.path);
  expect(nextAction([], null, deck).href).toBe(deck.href + "/study");
  expect(
    nextAction(
      [{ ...deck, unseen: 0 }],
      { path: deck.href, title: deck.title },
      undefined,
    ).href,
  ).toBe("/flashcards");
  expect(nextAction([], null, undefined).href).toBe("#subjects");
});
it("uses calendar weeks even over the new year", () => {
  const days = studyWeek(new Date(2027, 0, 3));
  expect(days[0]).toBe("2026-12-28");
  expect(days[6]).toBe("2027-1-3");
  expect(studyWeek(new Date(2027, 0, 4))[0]).toBe("2027-1-4");
});
it("matches profile subject aliases without confusing further maths and maths", () => {
  const subjects = [
    "Further Mathematics",
    "Mathematics",
    "Business",
    "Computer Science",
  ].map((subject) => ({
    subject,
    slug: subject,
    notes: 0,
    papers: [],
    codes: [],
    boards: [],
  }));
  expect(
    matchCourse(subjects, { name: "Business Studies", code: "9609" }),
  ).toBe(subjects[2]);
  expect(
    matchCourse(subjects, {
      name: "Computing / Computer Science",
      code: "9691",
    }),
  ).toBe(subjects[3]);
  expect(matchCourse(subjects, { name: "Maths", code: "9709" })).toBe(
    subjects[1],
  );
});

const idea = (over: Partial<NotebookItem> = {}): NotebookItem => ({
  skill: "signed-area",
  title: "areas on velocity–time graphs",
  topicId: "2.1",
  section: { title: "Motion graphs", href: "/learn/x#motion-graphs" },
  status: "due",
  due: "2026-12-22",
  missedOn: "2026-12-21",
  more: true,
  explain: { title: "Area", href: "/learn/x#area" },
  ...over,
});
const mistakes = (due: NotebookItem[]) => ({ due, today: "2026-12-22", href: "/practice/mistakes" });
const lesson = { title: "2.1 Equations of motion", path: "/learn/x/2-1?syllabus=2025-2027#motion-graphs" };

describe("suggestions", () => {
  it("puts a set left part way first, then due cards, then due mistakes, then the lesson", () => {
    const list = suggestions({
      progress: [{ ...deck, due: 3 }],
      set: { href: "/practice/session?id=a", topic: "2.1", answered: 2, total: 5 },
      mistakes: mistakes([idea()]),
      lesson,
    });
    expect(list.map((s) => s.kind)).toEqual(["set", "cards", "mistakes", "lesson", "deck"]);
  });

  // Until Phase 7.5.5 this read "Check 2 ideas again" with the first idea's mistake as the
  // reason for all of them (audit finding A12). The step now names the first idea, counts the rest.
  it("names the first missed idea with its own reason, and counts the others", () => {
    const [one] = suggestions({ progress: [], mistakes: mistakes([idea()]) });
    expect(one).toMatchObject({ kind: "mistakes", title: "Review areas on velocity–time graphs", href: "/practice/mistakes", action: "Try a new question" });
    expect(one.detail).toBe("You missed a question on areas on velocity–time graphs yesterday. One new question on this idea.");
    const [many] = suggestions({ progress: [], mistakes: mistakes([idea(), idea({ skill: "tangent", title: "tangents" })]) });
    expect(many.title).toBe("Review areas on velocity–time graphs");
    expect(many.action).toBe("Check 2 ideas");
    expect(many.detail).toBe("You missed a question on areas on velocity–time graphs yesterday. 1 other idea due. One new question on each of the 2.");
  });

  // Student-experience audit FLOW-04.
  it("says which question a set opens on, out of its own questions", () => {
    const set = { href: "/practice/session?id=a", topic: "2.1 Equations of motion", answered: 2, total: 5 };
    expect(suggestions({ progress: [], set: { ...set, question: 3 } })[0]).toMatchObject({
      title: "Resume question 3 of 5",
      detail: "Your practice set on 2.1 Equations of motion. You’ve answered 2 of 5.",
      action: "Resume",
      href: "/practice/session?id=a",
    });
    // An older caller that doesn't know the place still gets a true title.
    expect(suggestions({ progress: [], set })[0].title).toBe("Finish your practice set");
  });

  it("builds the due check once, for the dashboard and for Home", () => {
    const items = [idea(), idea({ skill: "tangent", title: "tangents" }), idea({ skill: "later", status: "later" })];
    const notebook = { today: "2026-12-22", items, evidence: { answered: 3, right: 0 } };
    const dash = dueChecks("cambridge/physics/9702/2025-2027", notebook, "dashboard")!;
    const home = dueChecks("cambridge/physics/9702/2025-2027", notebook, "home")!;
    expect(dash.due.map((item) => item.skill)).toEqual(["signed-area", "tangent"]);
    const opened = (href: string) => new URL(href, "http://x").searchParams;
    expect(opened(dash.href).get("review")).toBe("signed-area,tangent");
    expect(opened(home.href).get("review")).toBe("signed-area,tangent");
    expect([opened(dash.href).get("from"), opened(home.href).get("from")]).toEqual(["dashboard", "home"]);
    // The count beside the link is the count of what it opens.
    const [check] = suggestions({ progress: [], mistakes: dash });
    expect(check.scope).toBe("1 other idea due. One new question on each of the 2.");
    expect(suggestions({ progress: [], mistakes: dueChecks("c", { ...notebook, items: [idea()] }, "home") })[0].scope).toBe("One new question on this idea.");
    expect(dueChecks(undefined, notebook, "home")).toBeNull();
    expect(dueChecks("c", null, "home")).toBeNull();
  });

  it("gives Home the dashboard's first task, and puts the other beside it", () => {
    const set = { href: "/practice/session?id=a", topic: "2.1", answered: 2, total: 5, question: 3 };
    const input = { set, mistakes: mistakes([idea()]) };
    const top = suggestions({ progress: [], ...input, lesson });
    const { main, also } = homeTasks(input);
    expect(main).toEqual(top[0]);
    expect(also).toEqual([top[1]]);
    // The first thing shown keeps its place. A check that arrives late is named beside it.
    expect(homeTasks({ mistakes: input.mistakes }, top[1].id)).toMatchObject({ main: { kind: "mistakes" }, also: [] });
    expect(homeTasks(input, top[1].id)).toMatchObject({ main: { kind: "mistakes" }, also: [{ kind: "set" }] });
    expect(homeTasks(input, NO_TASK)).toMatchObject({ main: null, also: [{ kind: "set" }, { kind: "mistakes" }] });
    // Neither a lesson nor a deck is a task here: Home has its own reading link.
    expect(homeTasks({})).toEqual({ main: null, also: [] });
  });

  it("offers a check only for ideas with a new question ready", () => {
    const due = [idea({ status: "gap" }), idea({ skill: "tangent", title: "tangents" }), idea({ skill: "units", status: "later" })];
    const [only] = suggestions({ progress: [], mistakes: mistakes(due) });
    expect(only).toMatchObject({ title: "Review tangents", action: "Try a new question" });
    expect(suggestions({ progress: [], mistakes: mistakes([idea({ status: "gap" })]) }).some((s) => s.kind === "mistakes")).toBe(false);
  });

  it("lets due cards hold a check back for one day and no longer", () => {
    const input = { progress: [{ ...deck, due: 500 }], mistakes: mistakes([idea()]), lesson };
    // The day the check falls due: cards first, the check one quiet switch away.
    const list = suggestions(input);
    expect(list.map((s) => s.kind).slice(0, 2)).toEqual(["cards", "mistakes"]);
    expect(currentSuggestion(list, [list[0].id]).kind).toBe("mistakes");
    expect(suggestions({ ...input, cardsDone: true })[0].kind).toBe("mistakes");
    // Any later day: the check is first, whatever is due in the decks and whether or not they were opened.
    const late = { ...input, mistakes: { ...mistakes([idea()]), today: "2026-12-23" } };
    expect(suggestions(late).map((s) => s.kind).slice(0, 2)).toEqual(["mistakes", "cards"]);
    expect(suggestions({ ...late, mistakes: { ...mistakes([idea({ due: "2026-11-30" })]), today: "2027-01-02" } })[0].kind).toBe("mistakes");
    // A set left part way is still first: it is work already begun.
    const set = { href: "/practice/session?id=a", topic: "2.1", answered: 2, total: 5 };
    expect(suggestions({ ...late, set }).map((s) => s.kind).slice(0, 3)).toEqual(["set", "mistakes", "cards"]);
    // One overdue idea is enough, and the list has each suggestion once.
    const mixed = suggestions({ ...input, mistakes: { ...mistakes([idea(), idea({ skill: "tangent", due: "2026-12-20" })]), today: "2026-12-22" } });
    expect(mixed[0].kind).toBe("mistakes");
    expect(mixed.filter((s) => s.kind === "mistakes")).toHaveLength(1);
  });

  it("offers no mistake suggestion when none are due", () => {
    expect(suggestions({ progress: [], mistakes: mistakes([]) }).some((s) => s.kind === "mistakes")).toBe(false);
    expect(suggestions({ progress: [], mistakes: null }).some((s) => s.kind === "mistakes")).toBe(false);
  });

  it("lets other work take a turn ahead of due cards once the cards were followed", () => {
    const input = { progress: [{ ...deck, due: 3 }], mistakes: mistakes([idea()]), lesson };
    expect(suggestions(input)[0].kind).toBe("cards");
    expect(suggestions({ ...input, cardsDone: true }).map((s) => s.kind).slice(0, 3)).toEqual(["mistakes", "lesson", "cards"]);
  });

  it("is never empty, and keeps ids steady between visits", () => {
    expect(suggestions({ progress: [] })).toHaveLength(1);
    expect(suggestions({ progress: [deck] }).length).toBeGreaterThan(0);
    const input = { progress: [{ ...deck, due: 3 }], mistakes: mistakes([idea()]), lesson };
    expect(suggestions(input).map((s) => s.id)).toEqual(suggestions(input).map((s) => s.id));
    const ids = suggestions(input).map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("does not offer the next lesson when it is the one already being continued", () => {
    const list = suggestions({ progress: [], lesson, next: { title: "2.1", href: "/learn/x/2-1?syllabus=2025-2027", subject: "Physics" } });
    expect(list.filter((s) => s.kind === "next")).toEqual([]);
  });
});

describe("currentSuggestion", () => {
  const list = suggestions({ progress: [{ ...deck, due: 3 }], mistakes: mistakes([idea()]), lesson });
  const [first, second, third] = list;

  it("is the first one not skipped today", () => {
    expect(currentSuggestion(list, [])).toBe(first);
    expect(currentSuggestion(list, [first.id])).toBe(second);
    expect(currentSuggestion(list, [first.id, second.id])).toBe(third);
  });

  it("stays on the one shown, so a visit does not move it", () => {
    expect(currentSuggestion(list, [], second.id)).toBe(second);
    expect(currentSuggestion(list, [second.id], second.id)).toBe(first);
  });

  it("comes round to the one skipped longest ago after the last", () => {
    const all = list.map((s) => s.id);
    expect(currentSuggestion(list, all)).toBe(first);
    expect(currentSuggestion(list, [...all].reverse())).toBe(list.at(-1));
  });
});

describe("nextLesson", () => {
  const lessons = ["1.1", "1.2", "1.3", "2.1"];
  const after = (...read: string[]) => nextLesson(lessons, (l) => read.includes(l));

  it("follows the last lesson read, then goes back for any left out", () => {
    expect(after()).toBe("1.1");
    expect(after("1.1")).toBe("1.2");
    expect(after("1.2")).toBe("1.3");
    expect(after("1.2", "2.1")).toBe("1.1");
    expect(after(...lessons)).toBeUndefined();
  });
});

// Student-experience audit VIS-02: Physics stood under "studying" and again under "Add a subject".
describe("a subject studied but not pinned", () => {
  it("is named once, whether it was practised or saved from, until it is pinned", () => {
    expect(studiedUnpinned({ pinned: [], practised: "physics", saved: ["physics", "history", "history"] })).toEqual(["physics", "history"]);
    expect(studiedUnpinned({ pinned: ["physics"], practised: "physics", saved: ["history"] })).toEqual(["history"]);
  });

  it("is nothing for someone who hasn't studied anything here", () => {
    expect(studiedUnpinned({ pinned: ["biology"], saved: [] })).toEqual([]);
  });
});
