import type { FigureRef } from "../content/figure";
import type { MotionChart } from "../chart";
import type { MotionGraph } from "../lessons/types";
import type { UnitId } from "./units";

// What a student's browser gets. Text is HTML made on the server from our own
// Markdown. Nothing here says which answer is right until it has been checked.

/** One exact question. A set keeps these, so later edits never change it. */
export type QuestionRef = {
  id: string;
  revision: number;
  /** Choice IDs in the order shown. */
  order?: string[];
};

export type PublicQuestion = QuestionRef & {
  topicId: string;
  /** Lesson section ID. */
  section: string;
  skill: string;
  prompt: string;
  hint: string;
  graph?: MotionGraph;
  picture?: FigureRef;
  chart?: MotionChart;
  /** False until a Physics reviewer has approved this revision. */
  approved: boolean;
} & ({ format: "choice"; choices: { id: string; html: string; picture?: FigureRef; chart?: MotionChart }[] } | { format: "number"; units: UnitId[] });

/** A question inside a lesson, and the block it follows. */
export type PlacedCheck = { question: PublicQuestion; part?: string; after?: string; from?: { revision: number; after: string }; title: string; invite?: string };

/** A question taken out after a set was made. */
export type WithdrawnQuestion = { id: string; revision: number; withdrawn: true };

/** The parts of a question that let a page count and choose, without its text. */
export type QuestionSummary = {
  id: string;
  revision: number;
  topicId: string;
  section: string;
  skill: string;
  format: "choice" | "number";
  /** Shown inside the lesson. */
  check: boolean;
  /** Kept back for the check on a later day. Never in an ordinary set. */
  reserve: boolean;
};

export type AnswerInput = { choice?: string; text?: string; unit?: string };

export type Feedback = {
  correct: boolean;
  /** About the answer actually given. */
  reply: string;
  /** The right answer. */
  answer: string;
  /** The right choice's ID, when there are choices. */
  answerChoice?: string;
  solution: { title: string; html: string }[];
  explain: { title: string; href: string };
  /** What to mark on the question's graph. */
  reveal?: "area" | "gradient";
  skill: { id: string; title: string };
  misconception?: { id: string; label: string };
  /** Whether another question on the same idea is ready, and if it's new. */
  similar: Seen | null;
  /** After a miss, whether a new question will be left for the check on a later day. */
  later: boolean;
  /** After a miss, one smaller comparison on the same idea, when there is one students may see. */
  smaller?: { prompt: string; choices: { html: string; reply: string; right: boolean }[] };
};

/** What an account already holds for a question, when it isn't the answer just sent. */
export type RecordedAttempt = { submission: string; answer: AnswerInput; hint: boolean; at: number };

export type CheckResult =
  | {
      valid: true;
      submission: string;
      feedback: Feedback;
      /** Only for an account: whether the answer is safely stored there. */
      saved?: boolean;
      /** The question was already answered elsewhere. `feedback` is about that answer. */
      recorded?: RecordedAttempt;
    }
  /** The answer can't be marked yet. Never an attempt. */
  | { valid: false; field: "choice" | "text" | "unit"; message: string };

/** How a question reached the student. Only `new` counts as a first attempt. */
export type Seen = "new" | "repeat";

export type LessonRef = {
  topicId: string;
  title: string;
  href: string;
  /** Section titles by ID. */
  sections: Record<string, string>;
};

export type SetResponse = {
  items: { ref: QuestionRef; section: string; skill: string; seen: Seen; review?: true }[];
  questions: PublicQuestion[];
  lessons: LessonRef[];
  /** Every question that fits, seen or not. Zero means there are none yet. */
  available: number;
  /** Ideas to check again that have no new question left, and where the notes explain them. */
  gaps?: { skill: string; title: string; explain: { title: string; href: string } }[];
};

export type SetRequest = {
  course: string;
  topics: string[];
  section?: string;
  count: number;
  /** Questions answered on this device, oldest first. */
  seen: string[];
  /** Offer questions seen before. Only when the student asks for them. */
  repeats?: boolean;
  /** Practise the same ideas as these questions. */
  like?: string[];
  /** Check these missed ideas again, with one new question on each. */
  review?: string[];
  /** Before the check is due. Leaves the question kept back for it. */
  early?: boolean;
  /** The signed-in student's ID, so nothing is mixed up after switching account. */
  account?: string;
  /** The student came from an address with exam years. */
  explicitEdition?: boolean;
};
