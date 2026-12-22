// The public records a rehearsal needs, written out in full so a clean
// database always gets the same ones. Nothing here is copied from an account,
// and nothing is a real student's. Pure data: seed.ts does the writing.
//
// The reviewed 2.1 lesson and its questions are NOT here. They live in
// src/lib/course/lessons and src/lib/course/questions and are served from
// there. This file only supplies what those pages look up in the database.

import { createHash } from "node:crypto";

/** Raised whenever a record below changes, so a preflight can tell an old seed from the current one. */
export const FIXTURE_VERSION = 1;

/** The same 24 hex characters for the same label, every time. */
export const fixtureId = (label: string) => createHash("sha256").update(`ralevel-pilot-fixture:${label}`).digest("hex").slice(0, 24);

/** One fixed moment for every record's timestamps. */
export const FIXTURE_DATE = new Date("2026-12-01T00:00:00.000Z");

const course = { board: "cambridge", level: "as-level", subject: "physics", code: "9702" } as const;

const PLACEHOLDER = "_Rehearsal placeholder._ This older page only shows when the pilot is switched off.";

/**
 * The record that gives 2.1 its address. In the pilot the page shows the
 * reviewed lesson from code; this body is what the ordinary site would show.
 * Its headings are the ones the edition's heading map expects.
 */
const LEGACY_2_1 = [
  "# Equations of motion",
  "## Key Quantities",
  "### Definitions and Relationships",
  "## Graphical Representation",
  "### Determining Quantities from Graphs",
  "## Equations of Uniformly Accelerated Motion",
  "### Derivation of Equations",
  "## Free Fall",
  "### Experimental Determination of g",
  "## Motion in Perpendicular Directions",
]
  .map((heading) => `${heading}\n\n${PLACEHOLDER}`)
  .join("\n\n");

export const TOPICS = [
  {
    ...course,
    chapter: "2",
    chapterSlug: "kinematics",
    chapterTitle: "Kinematics",
    topicId: "2.1",
    slug: "equations-of-motion",
    title: "Equations of motion",
    introMarkdown: "",
    detailedNotesMarkdown: LEGACY_2_1,
    quickRevisionMarkdown: "",
    metaDescription: "",
    published: true,
  },
  // One older lesson beside it, standing for the 31 that are not part of the test.
  {
    ...course,
    chapter: "1",
    chapterSlug: "physical-quantities-and-units",
    chapterTitle: "Physical quantities and units",
    topicId: "1.1",
    slug: "physical-quantities",
    title: "Physical quantities",
    introMarkdown: "",
    detailedNotesMarkdown: `## Physical quantities\n\n_Rehearsal placeholder._ This stands for an older lesson that has not been through review. It is here so the course page can be checked with reviewed and older lessons side by side.`,
    quickRevisionMarkdown: "",
    metaDescription: "",
    published: true,
  },
] as const;

/**
 * The glossary words the 2.1 lesson links to, as the site's published Physics
 * glossary has them (copied on 22 December 2026). They are public teaching
 * text, so they belong in the teacher's review like the lesson itself.
 */
const term = (name: string, slug: string, definition: string, chapters: string[], topics: string[]) => ({
  ...course,
  term: name,
  slug,
  definition,
  chapters,
  topics,
});

export const GLOSSARY = [
  term("Displacement", "displacement", "The change in position of an object in a specified direction; a vector quantity.", ["kinematics", "waves"], ["2.1", "7.1"]),
  term("Distance", "distance", "The total length of the path travelled by an object, irrespective of direction.", ["kinematics"], ["2.1"]),
  term("Free fall", "free-fall", "Motion of a body under the influence of gravitational force only.", ["kinematics"], ["2.1"]),
  term("Gradient", "gradient", "The slope of a graph, representing the rate of change of the quantity on the y-axis with respect to the x-axis.", ["kinematics"], ["2.1"]),
  term("Scalar", "scalar", "A physical quantity that has magnitude only and no direction.", ["physical-quantities-and-units", "kinematics"], ["1.4", "2.1"]),
  term("Uniform acceleration", "uniform-acceleration", "Acceleration that remains constant in magnitude and direction.", ["kinematics"], ["2.1"]),
  term("Vector", "vector", "A physical quantity that has both magnitude and direction.", ["physical-quantities-and-units", "kinematics"], ["1.4", "2.1"]),
];

const CAMBRIDGE = "https://www.cambridgeinternational.org/programmes-and-qualifications/";
const PHYSICS_PAGE = `${CAMBRIDGE}cambridge-international-as-and-a-level-physics-9702/`;

const theme = (primary: string, light: string, strong: string, border: string) => ({
  primary,
  primaryDark: primary,
  primaryAccent: primary,
  primaryLight: light,
  primaryText: strong,
  primaryTextStrong: strong,
  borderLight: border,
  borderLighter: border,
  borderLightest: light,
  gradientStart: light,
  gradientMid: "#ffffff",
  gradientEnd: "#ffffff",
});

/**
 * The community library pages search and the course footer point at. Every
 * link goes to Cambridge's own public pages, so nothing a student opens is
 * made up.
 */
export const LIBRARY = [
  {
    subject: "Physics",
    slug: "physics",
    syllabus: [
      {
        title: "Cambridge Int'l AS/A Level Physics (9702) 2025 - 2027 Syllabus",
        board: "CAIE",
        link: "https://www.cambridgeinternational.org/Images/664565-2025-2027-syllabus.pdf",
      },
    ],
    notes: [
      { title: "Cambridge 9702 subject page", source: "Cambridge International", link: PHYSICS_PAGE, tags: ["Official", "Rehearsal sample"] },
      {
        title: "Cambridge 9702 syllabus update notice",
        source: "Cambridge International",
        link: "https://www.cambridgeinternational.org/Images/766563-2025-2027-syllabus-update.pdf",
        tags: ["Official", "Rehearsal sample"],
      },
    ],
    pastPapers: [
      { year: 2025, board: "CAIE", link: `${PHYSICS_PAGE}past-papers/` },
      { year: 2024, board: "CAIE", link: `${PHYSICS_PAGE}past-papers/` },
    ],
    pdfBooks: [],
    books: [],
    youtubeChannel: [],
    youtubePlaylist: [],
    worksheets: [],
    tools: [],
    theme: theme("#E4546E", "#FFF0F3", "#611D29", "#FCE4E9"),
    publishedAt: FIXTURE_DATE,
    hasUnpublishedChanges: false,
  },
  // Kept so the old History papers link can be checked beside Physics.
  {
    subject: "History",
    slug: "history",
    syllabus: [
      {
        title: "Cambridge International AS & A Level History (9489)",
        board: "CAIE",
        link: `${CAMBRIDGE}cambridge-international-as-and-a-level-history-9489/`,
      },
    ],
    notes: [],
    pastPapers: [{ year: 2024, board: "CAIE", link: `${CAMBRIDGE}cambridge-international-as-and-a-level-history-9489/past-papers/` }],
    pdfBooks: [],
    books: [],
    youtubeChannel: [],
    youtubePlaylist: [],
    worksheets: [],
    tools: [],
    theme: theme("#B45309", "#FFFBEB", "#78350F", "#FDE68A"),
    publishedAt: FIXTURE_DATE,
    hasUnpublishedChanges: false,
  },
];

const FIXTURE_AUTHOR = { userId: "rehearsal-fixture", name: "Rehearsal fixture" };

const card = (label: string, question: string, answer: string) => ({
  id: `rehearsal-${label}`,
  type: "basic" as const,
  question,
  answer,
  hint: "",
  explanation: "",
  tags: [] as string[],
});

const WAVE_CARDS = [
  card("wave-1", "What does a progressive wave transfer?", "Energy, without transferring matter"),
  card("wave-2", "Which equation links wave speed, frequency and wavelength?", "$v = f\\lambda$"),
  card("wave-3", "What is the SI unit of frequency?", "The hertz, Hz. One hertz is one oscillation per second."),
];

const waveDetails = {
  title: "Wave basics",
  description: "Rehearsal sample deck. General Physics, not part of 2.1.",
  board: "CAIE",
  level: "AS",
  topic: "Waves",
};

/**
 * One live Physics deck, on Waves. There is deliberately no Kinematics deck:
 * 2.1 must show no topic flashcards, only the general Physics link.
 */
export const DECKS = [
  {
    subject: "physics",
    slug: "wave-basics",
    ...waveDetails,
    cards: WAVE_CARDS,
    cardCount: WAVE_CARDS.length,
    source: "manual" as const,
    status: "published" as const,
    reviewNote: "",
    submittedBy: null,
    submittedAt: null,
    live: { ...waveDetails, cards: WAVE_CARDS, cardCount: WAVE_CARDS.length, publishedAt: FIXTURE_DATE },
    firstPublishedAt: FIXTURE_DATE,
    revision: 1,
    createdBy: FIXTURE_AUTHOR,
    updatedBy: FIXTURE_AUTHOR,
    history: [{ type: "created" as const, by: FIXTURE_AUTHOR, via: "web" as const, note: "Rehearsal fixture", at: FIXTURE_DATE }],
  },
];

/** The lesson the whole rehearsal is about. */
export const PILOT_TOPIC = "2.1";
/** Glossary slugs the fixture supplies. The preflight compares them with the lesson's own links. */
export const GLOSSARY_SLUGS = GLOSSARY.map((entry) => entry.slug);
