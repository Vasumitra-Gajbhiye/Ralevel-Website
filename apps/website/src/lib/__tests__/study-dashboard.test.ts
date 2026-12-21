import { expect, it } from "vitest";
import { nextAction, studyWeek, matchCourse } from "../study-dashboard";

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
