// The legacy route matrix: every study route that exists before Phase 2
// changes links, what powers it, and what may happen to it. A test checks
// that every page under /learn is listed, so a new route cannot skip review.
//
// Decisions:
// - keep: canonical, stays at this URL.
// - redirect-when-equivalent: may redirect only once the destination does the
//   same job. Never redirect a whole nested tree.
// - replace: keep the URL, replace sample content with a working scoped view
//   or an honest availability state.
// - exclude-from-pilot: keeps working for other subjects, but pilot pages must
//   not link to it.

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
const SAMPLE = "Hardcoded sample content, the same for every topic";
const SOFT_404 = "Unknown params render a 200 page instead of a 404";

export const LEGACY_ROUTES: readonly LegacyRoute[] = [
  {
    pattern: "/learn",
    file: "(others)/learn/page.tsx",
    data: "Study catalogue (resources, Topic, decks)",
    issues: ["Duplicates /notes", "Derives subject URLs by slicing strings"],
    decision: "redirect-when-equivalent",
    phase: 2,
  },
  {
    pattern: "/learn/[board]",
    file: "(others)/learn/[board]/page.tsx",
    data: "Hardcoded board list",
    issues: [],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]",
    file: "(others)/learn/[board]/[level]/page.tsx",
    data: "Published Topic subjects for the level",
    issues: [SOFT_404],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]",
    file: "(others)/learn/[board]/[level]/[subject]/page.tsx",
    data: "None, a 'Subject home' stub",
    issues: ["Nothing links here", SOFT_404],
    decision: "redirect-when-equivalent",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]",
    file: `${LEARN}/page.tsx`,
    data: "Published Topic list",
    issues: ["Sorted topic IDs as strings until Phase 1", SOFT_404],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/glossary",
    file: `${LEARN}/glossary/page.tsx`,
    data: "Glossary model",
    issues: ["No inbound links", "Physics copy shown for every subject"],
    decision: "keep",
    phase: 3,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]",
    file: `${LEARN}/[chapter]/page.tsx`,
    data: "Legacy subjectGuide, matched by exam code and chapter slug only",
    issues: [
      "Guide slugs disagree with Topic slugs (d-c-circuits vs dc-circuits)",
      "Duplicate guide documents for 9702",
      "Links to sample practice pages",
    ],
    decision: "keep",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/[topic]",
    file: `${LEARN}/[chapter]/[topic]/page.tsx`,
    data: "Topic detailedNotesMarkdown",
    issues: ["Reads only part of the Topic body", SOFT_404, "No per-topic metadata"],
    decision: "keep",
    phase: 3,
  },
  ...(
    [
      ["mcq-practice", "Hardcoded placeholder sets"],
      ["theory-practice", "Hardcoded placeholder sets"],
      ["solved-questions", SAMPLE],
      ["diagrams", SAMPLE],
      ["flashcards", "Dummy flashcard sets"],
    ] as const
  ).map(([sub, data]) => ({
    pattern: `/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/[topic]/${sub}`,
    file: `${LEARN}/[chapter]/[topic]/${sub}/page.tsx`,
    data,
    issues: [SOFT_404],
    decision: "replace" as const,
    phase: 2,
  })),
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/[topic]/flashcards/[set]",
    file: `${LEARN}/[chapter]/[topic]/flashcards/[set]/page.tsx`,
    data: "Dummy flashcard sets",
    issues: ["Renders demo cards for any topic", "Sets list links resolve to the wrong path"],
    decision: "replace",
    phase: 2,
  },
  ...(
    [
      ["solved-questions", SAMPLE],
      ["diagrams-explained", "Hardcoded Physics wave example"],
    ] as const
  ).map(([sub, data]) => ({
    pattern: `/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/${sub}`,
    file: `${LEARN}/[chapter]/${sub}/page.tsx`,
    data,
    issues: ["Does not validate the chapter"],
    decision: "replace" as const,
    phase: 2,
  })),
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/flashcards",
    file: `${LEARN}/[chapter]/flashcards/page.tsx`,
    data: "Legacy Topic.flashcards, separate from the live deck library",
    issues: ["Does not validate the chapter"],
    decision: "replace",
    phase: 2,
  },
  {
    pattern: "/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/flashcards/[set]",
    file: `${LEARN}/[chapter]/flashcards/[set]/page.tsx`,
    data: "Legacy Topic.flashcards",
    issues: ["Unknown set throws a server error instead of a 404"],
    decision: "replace",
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
    data: "Study subjects and Topic search",
    issues: ["Search omits named lesson sections"],
    decision: "keep",
    phase: 2,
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
