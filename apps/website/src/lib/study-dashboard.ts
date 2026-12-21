import type { StudyProgress } from "./flashcards/stats";
import { plural } from "./flashcards/browse";
import { normalizeStudyQuery, type StudySubject } from "./study-catalogue";

export type DashboardSubject = Pick<StudySubject, "slug" | "subject"> & {
  course: string;
  notes: boolean;
  papers: boolean;
  decks: boolean;
  /** The matched course's page, when the site has one. */
  courseHref?: string;
};

export function matchCourse(
  subjects: StudySubject[],
  course: { name: string; code: string },
) {
  const name = normalizeStudyQuery(course.name.split(" (")[0])
    .replace("computing computer science", "computer science")
    .replace("business studies", "business")
    .replace("literature in english", "english literature")
    .replace("art design", "art and design");
  return (
    subjects.find((s) => normalizeStudyQuery(s.subject) === name) ??
    subjects.find((s) =>
      course.code.split("/").some((code) => s.codes.includes(code)),
    )
  );
}

export function nextAction(
  progress: StudyProgress[],
  last: { title: string; path: string } | null,
  savedDeck: { title: string; href: string } | undefined,
  subject?: DashboardSubject,
) {
  const due = progress.reduce((sum, deck) => sum + deck.due, 0);
  if (due)
    return {
      title: `Review ${plural(due, "flashcard")}`,
      detail: "These cards are due for another look.",
      href: "/flashcards/review",
      action: "Start review",
    };
  const pending = progress.find((d) => d.unseen);
  if (pending)
    return {
      title: pending.title,
      detail: `${plural(pending.unseen, "new card")} left in this deck.`,
      href: pending.href + "/study",
      action: "Continue deck",
    };
  if (last && !progress.some((d) => d.href === last.path))
    return {
      title: last.title,
      detail: "Pick up where you left off.",
      href: last.path,
      action: "Continue studying",
    };
  if (savedDeck)
    return {
      title: savedDeck.title,
      detail: "Start a deck from your saved flashcards.",
      href: savedDeck.href + "/study",
      action: "Study cards",
    };
  if (subject) {
    const path = "/resources/" + subject.slug;
    if (subject.courseHref)
      return {
        title: subject.subject + " revision notes",
        detail: "Choose a topic and recall the key ideas before you read.",
        href: subject.courseHref,
        action: "Open notes",
      };
    if (subject.notes)
      return {
        title: subject.subject + " revision notes",
        detail: "Choose a topic and recall the key ideas before you read.",
        href: path + "#notes",
        action: "Open notes",
      };
    if (subject.papers)
      return {
        title: subject.subject + " past papers",
        detail: "Try one question before checking the mark scheme.",
        href: path + "#papers",
        action: "Find a paper",
      };
    return {
      title: subject.subject,
      detail: "Choose a resource from your subject library.",
      href: path,
      action: "Open resources",
    };
  }
  if (progress.length)
    return {
      title: "You’re up to date",
      detail: "No flashcards are due. Choose a new deck to study.",
      href: "/flashcards",
      action: "Browse decks",
    };
  return {
    title: "What are you studying?",
    detail:
      "Choose your subjects for quick access to notes, papers and flashcards.",
    href: "#subjects",
    action: "Choose subjects",
  };
}

// The student's local week, Monday to Sunday, including across DST changes.
export function localDay(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}
export function studyWeek(now: Date) {
  const monday = now.getDate() - ((now.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, i) =>
    localDay(new Date(now.getFullYear(), now.getMonth(), monday + i)),
  );
}
