import { describe, expect, it } from "vitest";
import type { NotebookItem } from "../course/practice/notebook-types";
import { currentSuggestion, matchCourse, nextLesson, studyWeek, suggestions, type DashboardSubject } from "../study-dashboard";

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

  it("names one missed idea, or counts several", () => {
    const [one] = suggestions({ progress: [], mistakes: mistakes([idea()]) });
    expect(one).toMatchObject({ kind: "mistakes", title: "Areas on velocity–time graphs", href: "/practice/mistakes" });
    expect(one.detail).toBe("You missed a question on areas on velocity–time graphs yesterday. Here’s a new question on the same idea.");
    const [many] = suggestions({ progress: [], mistakes: mistakes([idea(), idea({ skill: "tangent", title: "tangents" })]) });
    expect(many.title).toBe("Check 2 ideas again");
    expect(many.detail).toContain("one new question on each idea");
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
