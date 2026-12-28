import type { ComponentType } from "react";
import {
  AboutSkeleton,
  ApplySkeleton,
  ArticleSkeleton,
  AuthorSkeleton,
  AuthorsSkeleton,
  BlogsSkeleton,
  FormSkeleton,
  LegalSkeleton,
  ScholarshipSkeleton,
  TeamSkeleton,
} from "./community";
import {
  ChapterSkeleton,
  CourseSkeleton,
  DeckSkeleton,
  FlashcardsSkeleton,
  HomeSkeleton,
  LessonSkeleton,
  LinksSkeleton,
  NotesSkeleton,
  PracticeSkeleton,
  QuestionSkeleton,
  RevisionNotesSkeleton,
  SubjectDecksSkeleton,
  SubjectSkeleton,
  SubjectsSkeleton,
} from "./study";

/**
 * The pages RouteSkeleton draws an outline for. The first match wins, and `*` is any one part of the address.
 * A page with its own loading.tsx must not be here as well. Everything else has the bar at the top of the window.
 */
const ROUTES: [path: string, outline: ComponentType | null][] = [
  ["/", HomeSkeleton],
  ["/about", AboutSkeleton],
  ["/team", TeamSkeleton],
  ["/past-papers", SubjectsSkeleton],
  ["/notes", NotesSkeleton],
  ["/resources", SubjectsSkeleton],
  ["/resources/*", SubjectSkeleton],

  ["/mcq-practice", PracticeSkeleton],
  ["/theory-practice", PracticeSkeleton],
  ["/practice", PracticeSkeleton],
  ["/revision-notes", RevisionNotesSkeleton],
  ["/practice/mistakes", PracticeSkeleton],
  ["/practice/session", QuestionSkeleton],

  ["/flashcards", FlashcardsSkeleton],
  // Every subject has decks, and this one address among them is a sitting with its own loading.tsx.
  ["/flashcards/review", null],
  ["/flashcards/*", SubjectDecksSkeleton],
  ["/flashcards/*/*", DeckSkeleton],

  // /learn/board/level/subject/code/chapter/topic/page
  ["/learn/*", LinksSkeleton],
  ["/learn/*/*", LinksSkeleton],
  ["/learn/*/*/*/*", CourseSkeleton],
  ["/learn/*/*/*/*/glossary", LinksSkeleton],
  ["/learn/*/*/*/*/*", ChapterSkeleton],
  ["/learn/*/*/*/*/*/flashcards", LinksSkeleton],
  ["/learn/*/*/*/*/*/flashcards/*", QuestionSkeleton],
  ["/learn/*/*/*/*/*/solved-questions", LinksSkeleton],
  ["/learn/*/*/*/*/*/diagrams-explained", LinksSkeleton],
  ["/learn/*/*/*/*/*/practice/*", LinksSkeleton],
  ["/learn/*/*/*/*/*/practice/*/*", QuestionSkeleton],
  ["/learn/*/*/*/*/*/*", LessonSkeleton],
  ["/learn/*/*/*/*/*/*/*", LessonSkeleton],

  ["/blogs", BlogsSkeleton],
  ["/blogs/page/*", BlogsSkeleton],
  ["/blogs/*", ArticleSkeleton],
  ["/blogs/v2/*", ArticleSkeleton],
  ["/author", AuthorsSkeleton],
  ["/author/page/*", AuthorsSkeleton],
  ["/author/*", AuthorSkeleton],
  ["/author/*/page/*", AuthorSkeleton],
  // Its own loading.tsx.
  ["/scholarships/saved", null],
  ["/scholarships/universities", null],
  ["/scholarships/*", ScholarshipSkeleton],
  ["/scholarships/universities/*", ScholarshipSkeleton],
  ["/apply", ApplySkeleton],
  ["/apply/*", FormSkeleton],
  ["/ban-appeal", FormSkeleton],
  ["/discord-appeal-form", FormSkeleton],
  ["/minecraft-funding", ApplySkeleton],
  ["/legal/*", LegalSkeleton],
  ["/legal/*/*", LegalSkeleton],
];

const parts = (path: string) => path.split("/").filter(Boolean);

const matches = (pattern: string, path: string) => {
  const [want, have] = [parts(pattern), parts(path)];
  return want.length === have.length && want.every((part, i) => part === "*" || part === have[i]);
};

/** A lesson's address up to its topic. Its pages share the list beside them, which should stay put. */
const topicOf = (path: string) => (parts(path)[0] === "learn" && parts(path).length > 6 ? parts(path).slice(0, 7).join("/") : null);

/** The outline to show while `to` loads, or null to leave the page the student is on. */
export function skeletonFor(to: string, from: string): ComponentType | null {
  if (to === from || (topicOf(to) && topicOf(to) === topicOf(from))) return null;
  return ROUTES.find(([pattern]) => matches(pattern, to))?.[1] ?? null;
}
