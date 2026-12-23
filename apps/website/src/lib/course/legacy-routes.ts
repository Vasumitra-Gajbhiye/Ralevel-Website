// The legacy route matrix: every study route that exists before
// the pilot changes links, what powers it, and what may happen to it. A test checks
// that every page under /learn is listed, so a new route cannot skip review.
//
// Decisions:
// - keep: canonical, stays at this URL.
// - redirect-when-equivalent: may redirect only once the destination does the
//   same job. Never redirect a whole nested tree.
// - replace: keep the URL, replace sample content with a working scoped view
//   or an honest availability state.
// - exclude-from-pilot: keeps working for other subjects, but pilot pages must
//   not link to it. Practice pages redirect to /practice there.

export type RouteDecision = "keep" | "redirect-when-equivalent" | "replace" | "exclude-from-pilot";

export type LegacyRoute = {
  pattern: string;
  /** Page file under src/app, so tests can confirm it exists. */
  file: string;
  data: string;
  /** Known problems. Empty when none. */
  issues: readonly string[];
  decision: RouteDecision;
  /** The phase that owns the change. */
  phase: number;
};

const LEARN = "(others)/learn/[board]/[level]/[subject]/[subjectCode]";

// The old /learn index now redirects to /notes in next.config.mjs. Its nested
// routes never do.
export const LEGACY_ROUTES: readonly LegacyRoute[] = [
  {
    pattern: "/learn/[board]",
    file: "(others)/learn/[board]/page.tsx",
    data: "Board list with published courses; noindex when a board has none",
    issues: [],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]",
    file: "(others)/learn/[board]/[level]/page.tsx",
    data: "Published courses for the level; noindex when empty, 404 when unknown",
    issues: [],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]",
    file: "(others)/learn/[board]/[level]/[subject]/page.tsx",
    data: "Redirects to the course when only one matches, otherwise 404",
    issues: [],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]",
    file: `${LEARN}/page.tsx`,
    data: "Verified edition tree while the pilot is on, otherwise published Topic rows",
    issues: [],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/glossary",
    file: `${LEARN}/glossary/page.tsx`,
    data: "Glossary model, filtered live on the page; 404 when the course has no terms",
    issues: ["Definitions not reviewed"],
    decision: "keep",
    phase: 3,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]",
    file: `${LEARN}/[chapter]/page.tsx`,
    data: "Course view, plus the legacy subjectGuide through the reviewed slug map",
    issues: ["Duplicate guide documents for 9702; the fullest copy is shown", "Guide text not reviewed"],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/[topic]",
    file: `${LEARN}/[chapter]/[topic]/page.tsx`,
    data: "Topic detailedNotesMarkdown",
    issues: ["Reads only part of the Topic body"],
    decision: "keep",
    phase: 3,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/[topic]/[page]",
    file: `${LEARN}/[chapter]/[topic]/[page]/page.tsx`,
    data: "One page of a lesson written for its course; 404 for older notes, which are a single page",
    issues: [],
    decision: "keep",
    phase: 7,
  },
  ...(
    [
      ["mcq-practice", "Published Topic, honest 'not published yet' state; opens /practice when the topic has questions"],
      ["theory-practice", "Published Topic, honest 'not published yet' state"],
      ["solved-questions", "Published Topic, honest 'not published yet' state"],
      ["diagrams", "Published Topic, honest 'not published yet' state"],
      ["flashcards", "Published Topic and its legacy card count; links to the card set when it has cards"],
    ] as const
  ).map(([sub, data]) => ({
    pattern: `/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/[topic]/${sub}`,
    file: `${LEARN}/[chapter]/[topic]/${sub}/page.tsx`,
    data,
    issues: [],
    decision: "keep" as const,
    phase: 2,
  })),
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/[topic]/flashcards/[set]",
    file: `${LEARN}/[chapter]/[topic]/flashcards/[set]/page.tsx`,
    data: "None, redirects to the topic flashcards page",
    issues: [],
    decision: "keep",
    phase: 2,
  },
  ...(
    [
      ["solved-questions", "Published chapter topics, honest 'not published yet' state"],
      ["diagrams-explained", "Published chapter topics, honest 'not published yet' state"],
    ] as const
  ).map(([sub, data]) => ({
    pattern: `/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/${sub}`,
    file: `${LEARN}/[chapter]/${sub}/page.tsx`,
    data,
    issues: [],
    decision: "keep" as const,
    phase: 2,
  })),
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/flashcards",
    file: `${LEARN}/[chapter]/flashcards/page.tsx`,
    data: "Published topics with legacy Topic.flashcards (counts only), separate from the live deck library",
    issues: [],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/flashcards/[set]",
    file: `${LEARN}/[chapter]/flashcards/[set]/page.tsx`,
    data: "Legacy Topic.flashcards of one published topic; 404 when none",
    issues: [],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/practice/topic-mcq-questions",
    file: `${LEARN}/[chapter]/practice/topic-mcq-questions/page.tsx`,
    data: "Hardcoded set list",
    issues: [],
    decision: "exclude-from-pilot",
    phase: 4,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/practice/topic-mcq-questions/[set]",
    file: `${LEARN}/[chapter]/practice/topic-mcq-questions/[set]/page.tsx`,
    data: "Chapter calculation MCQs",
    issues: ["Falls back to demo Waves questions on empty or error", "Ignores the set", "Positional question IDs"],
    decision: "exclude-from-pilot",
    phase: 4,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/practice/theory-topic-questions",
    file: `${LEARN}/[chapter]/practice/theory-topic-questions/page.tsx`,
    data: "Hardcoded set list",
    issues: [],
    decision: "exclude-from-pilot",
    phase: 4,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/practice/theory-topic-questions/[set]",
    file: `${LEARN}/[chapter]/practice/theory-topic-questions/[set]/page.tsx`,
    data: "Fully mock questions and marking",
    issues: ["Ignores every param"],
    decision: "exclude-from-pilot",
    phase: 4,
  },
  {
    pattern: "/notes",
    file: "(others)/notes/page.tsx",
    data: "Courses matched to the profile, lesson search, community notes by subject",
    issues: [],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/revision-notes",
    file: "(others)/revision-notes/page.tsx",
    data: "Topics with revision notes, by course and chapter; says so when there are none",
    issues: [],
    decision: "keep",
    phase: 7,
  },
  {
    pattern: "/practice",
    file: "(others)/practice/page.tsx",
    data: "Question banks in the repository; redirects to /mcq-practice while no course has one",
    issues: ["Questions not reviewed"],
    decision: "keep",
    phase: 4,
  },
  {
    pattern: "/practice/session",
    file: "(others)/practice/session/page.tsx",
    data: "Question banks in the repository, with answers saved on the student's device",
    issues: ["Questions not reviewed"],
    decision: "keep",
    phase: 4,
  },
  {
    pattern: "/mcq-practice",
    file: "(others)/mcq-practice/page.tsx",
    data: "Static subject sets",
    issues: [],
    decision: "exclude-from-pilot",
    phase: 4,
  },
  {
    pattern: "/theory-practice",
    file: "(others)/theory-practice/page.tsx",
    data: "Static subject sets",
    issues: [],
    decision: "exclude-from-pilot",
    phase: 4,
  },
];

/** Whether a pilot page may link to a route matching this pattern. */
export function pilotMayLinkTo(pattern: string): boolean {
  const route = LEGACY_ROUTES.find((r) => r.pattern === pattern);
  return !!route && route.decision === "keep";
}
