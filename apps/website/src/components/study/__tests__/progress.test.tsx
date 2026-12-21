import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import TodaySummary from "@/components/flashcards/TodaySummary";
import SubjectsSection from "../SubjectsSection";
import TodaySection from "../TodaySection";

const today = {
  goal: 20,
  doneToday: 12,
  streak: 3,
  studiedToday: true,
  timeZone: "UTC",
};

it("shows the same goal and streak on the dashboard and after a session", () => {
  const dashboard = renderToStaticMarkup(
    createElement(TodaySection, {
      today,
      now: new Date("2026-01-01T12:00Z"),
      nextDue: new Date("2026-01-02T12:00Z"),
    }),
  );
  const summary = renderToStaticMarkup(
    createElement(TodaySummary, {
      today: { ...today, dueNow: 4, nextDue: null },
    }),
  );
  for (const html of [dashboard, summary]) {
    expect(html).toContain("12 of 20 today");
    // Dashboard names it a study streak, because practice counts as well as cards.
    expect(html).toMatch(/3-day (study )?streak/);
  }
  expect(dashboard).toContain("3-day study streak");
  expect(dashboard).toContain("Next cards due tomorrow");
  expect(dashboard).toContain("Change goal");
  expect(summary).toContain('href="/flashcards/review"');
});

it("keeps subject totals visible with or without an outline", () => {
  const subjects = [{ slug: "physics", name: "Physics", decks: 2, learned: 8 }];
  const line = {
    outlineId: "1",
    label: "CAIE 9702 AS",
    learnedPoints: 1,
    totalPoints: 4,
  };
  const render = (coverage: Record<string, (typeof line)[]>) =>
    renderToStaticMarkup(
      createElement(SubjectsSection, { subjects, coverage }),
    );
  expect(render({})).toContain("8 cards learned");
  expect(render({})).not.toContain("progressbar");
  expect(render({ physics: [line] })).toContain(
    "25% of syllabus points learned",
  );
});
