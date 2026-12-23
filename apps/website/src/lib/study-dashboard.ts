import { lessonPathOf } from "./course/reading";
import type { StudyProgress } from "./flashcards/stats";
import { nextCheck, type Notebook, type NotebookItem } from "./course/practice/notebook-types";
import { MAX_REVIEW } from "./course/practice/pick";
import { type Origin, reviewHref } from "./course/practice/urls";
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

export type Suggestion = {
  /** Steady between visits, so a skipped one stays skipped for the day. */
  id: string;
  /** For counting which suggestions help. Says nothing about the student. */
  kind: "set" | "cards" | "mistakes" | "lesson" | "deck" | "recent" | "saved" | "next" | "subject" | "none";
  title: string;
  /** Why it is here. */
  detail: string;
  href: string;
  action: string;
  /** For a check that is due: how many ideas, and what opens. Said beside it when something else leads. */
  scope?: string;
};

export type SuggestionInput = {
  progress: readonly StudyProgress[];
  /** A practice set left part way through. */
  set?: { href: string; topic: string; answered: number; total: number; question?: number } | null;
  /** Missed ideas whose check is due, most overdue first. */
  mistakes?: { due: readonly NotebookItem[]; today: string; href: string } | null;
  /** The last lesson opened, unless the student has done it. */
  lesson?: { title: string; path: string; section?: string } | null;
  /** The last other page opened. */
  recent?: { title: string; path: string } | null;
  savedSection?: { title: string; lesson: string; href: string };
  savedDeck?: { title: string; href: string };
  /** The next lesson not done, in one of the student's subjects. */
  next?: { title: string; href: string; subject: string };
  subject?: DashboardSubject;
  /** Due cards were already followed on this visit, so other work gets a turn. */
  cardsDone?: boolean;
};

/**
 * What to do next, best first. Never empty. Work the student left part way
 * comes first, then what is due, then new things.
 */
export function suggestions(input: SuggestionInput): Suggestion[] {
  const { progress, set, mistakes, lesson, recent, savedSection, savedDeck, next, subject } = input;
  const list: Suggestion[] = [];

  if (set) {
    list.push({
      id: "set:" + set.href,
      kind: "set",
      // The question it opens on, so the same set reads the same wherever it is offered.
      title: set.question ? `Resume question ${set.question} of ${set.total}` : "Finish your practice set",
      detail: `Your practice set on ${set.topic}. You’ve answered ${set.answered} of ${set.total}.`,
      href: set.href,
      action: "Resume",
    });
  }

  const due = progress.reduce((sum, deck) => sum + deck.due, 0);
  const cards: Suggestion[] = due
    ? [
        {
          id: "cards",
          kind: "cards",
          title: `Review ${plural(due, "flashcard")}`,
          detail: "These cards are due for another look.",
          href: "/flashcards/review",
          action: "Start review",
        },
      ]
    : [];
  const check = mistakes && nextCheck(mistakes.due, mistakes.today);
  const review: Suggestion[] =
    mistakes && check
      ? [
          {
            id: "mistakes",
            kind: "mistakes",
            // The first idea by name, with its own reason. The others are counted, never explained by it.
            title: check.title,
            detail: [check.why, check.scope && `${check.scope}.`, check.opens].filter(Boolean).join(" "),
            href: mistakes.href,
            action: check.action,
            scope: [check.scope && `${check.scope}.`, check.opens].filter(Boolean).join(" "),
          },
        ]
      : [];
  // Due cards go first on the day a check falls due. A check left from an earlier day goes
  // ahead of them, so a pile of cards can hold a missed idea back for one day and no longer.
  const overdue = !!mistakes && !!check && check.batch.some((item) => item.due < mistakes.today);
  if (overdue) list.push(...review);
  if (!input.cardsDone) list.push(...cards);
  if (!overdue) list.push(...review);

  if (lesson) {
    list.push({
      // The lesson, not the page, so moving on a page never brings a skipped one back.
      id: "lesson:" + lessonPathOf(lesson.path),
      kind: "lesson",
      title: lesson.title,
      detail: lesson.section ? `Pick up at “${lesson.section}”.` : "Pick up where you left off.",
      href: lesson.path,
      action: "Continue reading",
    });
  }
  if (input.cardsDone) list.push(...cards);

  const pending = progress.find((d) => d.unseen);
  if (pending) {
    list.push({
      id: "deck:" + pending.href,
      kind: "deck",
      title: pending.title,
      detail: `${plural(pending.unseen, "new card")} left in this deck.`,
      href: pending.href + "/study",
      action: "Continue deck",
    });
  }
  if (recent && !progress.some((d) => d.href === recent.path)) {
    list.push({
      id: "recent:" + recent.path,
      kind: "recent",
      title: recent.title,
      detail: "Pick up where you left off.",
      href: recent.path,
      action: "Continue studying",
    });
  }
  if (savedSection) {
    list.push({
      id: "saved:" + savedSection.href,
      kind: "saved",
      title: savedSection.title,
      detail: `You saved this from ${savedSection.lesson}.`,
      href: savedSection.href,
      action: "Open section",
    });
  }
  if (savedDeck) {
    list.push({
      id: "saved:" + savedDeck.href,
      kind: "saved",
      title: savedDeck.title,
      detail: "Start a deck from your saved flashcards.",
      href: savedDeck.href + "/study",
      action: "Study cards",
    });
  }
  if (next && (!lesson || lessonPathOf(next.href) !== lessonPathOf(lesson.path))) {
    list.push({
      id: "next:" + next.href,
      kind: "next",
      title: next.title,
      detail: `The next ${next.subject} lesson you haven’t done.`,
      href: next.href,
      action: "Open lesson",
    });
  } else if (subject && !next) list.push(subjectSuggestion(subject));

  if (list.length) return list;
  if (progress.length) {
    return [
      {
        id: "up-to-date",
        kind: "none",
        title: "You’re up to date",
        detail: "No flashcards are due. Choose a new deck to study.",
        href: "/flashcards",
        action: "Browse decks",
      },
    ];
  }
  return [
    {
      id: "subjects",
      kind: "none",
      title: "What are you studying?",
      detail: "Choose your subjects for quick access to notes, papers and flashcards.",
      href: "#subjects",
      action: "Choose subjects",
    },
  ];
}

function subjectSuggestion(subject: DashboardSubject): Suggestion {
  const path = "/resources/" + subject.slug;
  const shared = { id: "subject:" + subject.slug, kind: "subject" } as const;
  if (subject.courseHref || subject.notes) {
    return {
      ...shared,
      title: subject.subject + " revision notes",
      detail: "Choose a topic and recall the key ideas before you read.",
      href: subject.courseHref ?? path + "#notes",
      action: "Open notes",
    };
  }
  if (subject.papers) {
    return {
      ...shared,
      title: subject.subject + " past papers",
      detail: "Try one question before checking the mark scheme.",
      href: path + "#papers",
      action: "Find a paper",
    };
  }
  return {
    ...shared,
    title: subject.subject,
    detail: "Choose a resource from your subject library.",
    href: path,
    action: "Open resources",
  };
}

/**
 * The checks that are due, as a suggestion needs them. The address opens one
 * sitting. Every idea due is passed on, so the suggestion can count them.
 */
export function dueChecks(course: string | undefined, notebook: Notebook | null, from: Origin): SuggestionInput["mistakes"] {
  if (!course || !notebook) return null;
  const due = notebook.items.filter((item) => item.status === "due");
  const sitting = due.slice(0, MAX_REVIEW);
  return {
    due,
    today: notebook.today,
    href: reviewHref({
      course,
      topics: [...new Set(sitting.map((item) => item.topicId))],
      review: sitting.map((item) => item.skill),
      from,
    }),
  };
}

/**
 * The one task the home page offers, from the same ranking as the dashboard:
 * a set left part way, then a check that is due. `shown` is what is already
 * on the screen. It stays where it is, and anything that arrives later goes
 * beside it as `also`.
 */
export function homeTasks(input: Pick<SuggestionInput, "set" | "mistakes">, shown?: string) {
  const list = suggestions({ progress: [], ...input }).filter((s) => s.kind === "set" || s.kind === "mistakes");
  const main = shown === NO_TASK ? null : (list.find((s) => s.id === shown) ?? list[0] ?? null);
  return { main, also: list.filter((s) => s !== main) };
}

/** What `homeTasks` is told was shown when there was no task to offer. */
export const NO_TASK = "none";

/** Subjects a student has practised, read or saved from here without pinning them. Each once, practised first. */
export function studiedUnpinned({ pinned, practised, saved }: { pinned: readonly string[]; practised?: string; saved: readonly string[] }) {
  return [...new Set([...(practised ? [practised] : []), ...saved])].filter((slug) => !pinned.includes(slug));
}

/** The first unread lesson after the last one marked read, or the first left unread before it. */
export function nextLesson<T>(lessons: readonly T[], isRead: (lesson: T) => boolean): T | undefined {
  const last = lessons.findLastIndex(isRead);
  return lessons.slice(last + 1).find((l) => !isRead(l)) ?? lessons.find((l) => !isRead(l));
}

/** The first suggestion not skipped today. After the last, they come round again. */
export function currentSuggestion(list: readonly Suggestion[], skipped: readonly string[], shown?: string): Suggestion {
  return (
    list.find((s) => s.id === shown && !skipped.includes(s.id)) ??
    list.find((s) => !skipped.includes(s.id)) ??
    [...list].sort((a, b) => skipped.indexOf(a.id) - skipped.indexOf(b.id))[0]
  );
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
