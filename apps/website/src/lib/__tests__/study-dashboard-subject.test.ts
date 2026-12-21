import { describe, expect, it } from "vitest";
import { suggestions, type DashboardSubject } from "../study-dashboard";

const nextAction = (
  progress: Parameters<typeof suggestions>[0]["progress"],
  recent: { title: string; path: string } | null,
  savedDeck?: { title: string; href: string },
  subject?: DashboardSubject,
) => suggestions({ progress, recent, savedDeck, subject })[0];

const subject = (over: Partial<DashboardSubject> = {}): DashboardSubject => ({
  slug: "physics",
  subject: "Physics",
  course: "9702",
  notes: false,
  papers: false,
  decks: false,
  ...over,
});

describe("nextAction for a chosen subject", () => {
  it("opens the course page when the site has one, ahead of the notes list", () => {
    const action = nextAction([], null, undefined, subject({ notes: true, courseHref: "/learn/cambridge/as-level/physics/9702" }));
    expect(action).toMatchObject({ title: "Physics revision notes", href: "/learn/cambridge/as-level/physics/9702", action: "Open notes" });
  });

  it("falls back to notes, then papers, then the subject library", () => {
    expect(nextAction([], null, undefined, subject({ notes: true, papers: true })).href).toBe("/resources/physics#notes");
    expect(nextAction([], null, undefined, subject({ papers: true })).href).toBe("/resources/physics#papers");
    expect(nextAction([], null, undefined, subject()).href).toBe("/resources/physics");
  });

  it("still puts due cards and a saved deck before the course", () => {
    const withCourse = subject({ courseHref: "/learn/cambridge/as-level/physics/9702" });
    const saved = { title: "Waves", href: "/flashcards/physics/waves" };
    expect(nextAction([], null, saved, withCourse).href).toBe("/flashcards/physics/waves/study");
  });
});
