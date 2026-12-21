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
  /** False until a Physics reviewer has approved this revision. */
  approved: boolean;
} & ({ format: "choice"; choices: { id: string; html: string }[] } | { format: "number"; units: UnitId[] });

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
};

export type CheckResult =
  | { valid: true; submission: string; feedback: Feedback }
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
  items: { ref: QuestionRef; section: string; skill: string; seen: Seen }[];
  questions: PublicQuestion[];
  lessons: LessonRef[];
  /** Every question that fits, seen or not. Zero means there are none yet. */
  available: number;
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
  /** The student came from an address with exam years. */
  explicitEdition?: boolean;
};
