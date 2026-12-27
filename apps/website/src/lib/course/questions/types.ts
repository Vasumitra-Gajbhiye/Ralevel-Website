import type { FigureRef } from "../content/figure";
import type { MotionChart } from "../chart";
import type { CourseKey } from "../ids";
import type { MotionGraph } from "../lessons/types";
import type { UnitId } from "../practice/units";
import type { Review } from "../types";

// Question revisions. They hold the answers, so they stay on the server. A
// student's browser only ever gets the projections in `practice/types`. Text
// is Markdown with $maths$.

/** One idea, practised by several different questions. */
export type Skill = {
  id: string;
  /** A section of the lesson plan. */
  section: string;
  /** Finishes "Practise …". */
  title: string;
};

/** A mix-up a wrong answer shows. Two questions share one only when both really test it. */
export type Misconception = {
  id: string;
  /** Finishes "They came from the same mix-up: …". */
  label: string;
  /** Finishes "You …", to say what happened on another day. */
  said: string;
};

/** Where the notes explain it. `block` is an ID inside the section. */
export type Explanation = { section: string; block: string; title: string };

type Base = {
  /** Never reused, and says nothing about the answer. */
  id: string;
  /** Goes up with every change to the text, answer or marking. */
  revision: number;
  course: CourseKey;
  topicId: string;
  skill: string;
  /** Primary point first. Reporting uses only that one. */
  points: readonly [string, ...string[]];
  difficulty: 1 | 2 | 3;
  marks: number;
  prompt: string;
  graph?: MotionGraph;
  /** A graph with its own shape and scales, to read values from. Never together with `graph`. */
  chart?: MotionChart;
  picture?: FigureRef;
  /** What to mark on the graph or chart once the question has been answered. */
  reveal?: "area" | "gradient";
  /** Points the way without giving the answer. */
  hint: string;
  /** Why the right answer is right, in a sentence or two. */
  right: string;
  solution: readonly { title: string; md: string }[];
  explain: Explanation;
  review: Review;
  /** Set to take a flawed question out. Its answers stop counting. */
  withdrawn?: { reason: string; at: string };
};

export type Choice = {
  id: "a" | "b" | "c" | "d";
  /** With a chart, the same shape in words, for anyone who can’t see it. */
  md: string;
  /** Shown instead of the words. All four choices have one, or none. */
  chart?: MotionChart;
  picture?: FigureRef;
  /** What to say to a student who chose it. Missing on the right answer. */
  reply?: string;
  misconception?: string;
};

export type ChoiceQuestion = Base & {
  format: "choice";
  answer: Choice["id"];
  choices: readonly [Choice, Choice, Choice, Choice];
  /** Choices with a natural order, such as numbers, are never shuffled. */
  ordered?: boolean;
};

/**
 * How a typed number is marked. Never a blanket percentage.
 *
 * `exact`: the answer comes from a calculation. The value itself is right, and
 * so is a correct rounding of it that keeps at least two significant figures
 * (see `practice/precision.ts`). Nothing else is.
 *
 * `measured`: the answer is read from a graph or an instrument, so any value
 * within `range` of it is right. The reason says what limits the reading, and
 * the reviewer checks it.
 */
export type Marking = { rule: "exact" } | { rule: "measured"; /** In the answer's unit. */ range: number; reason: string };

export type NumberQuestion = Base & {
  format: "number";
  answer: {
    value: number;
    unit: UnitId;
    /** Every new revision has one. */
    marking?: Marking;
    /**
     * Revisions written before the marking contract: the largest difference
     * marked right, in `unit`. Kept only so an answer given to an old revision
     * is still marked as it was. Never on a new revision.
     */
    tolerance?: number;
    /** Fewest significant figures. Say so in the prompt. */
    figures?: number;
    /** As shown to the student. */
    md: string;
  };
  /** Offered to the student, including `answer.unit` and believable wrong ones. */
  units: readonly UnitId[];
  /**
   * Wrong values that each show a known mix-up, in `answer.unit`. A slip never
   * marks anything right, so it may match a range: `tolerance`, or a correct
   * rounding of its value when there is none.
   */
  slips: readonly { value: number; tolerance?: number; reply: string; misconception?: string }[];
  /** For any other wrong value. */
  otherwise: string;
};

export type Question = ChoiceQuestion | NumberQuestion;

/** One question placed in a lesson, straight after the part it checks. */
export type LessonCheck = {
  /** Page to end when no exact block is named. */
  part?: string;
  question: string;
  /** The block it follows. Without one, or if that block has gone, it ends the section. */
  after?: string;
  /**
   * Where it goes instead once the section reaches this revision. A section
   * served at an older revision keeps `after`, so moving a check for a new
   * draft never moves it in notes that were written, or approved, around the
   * old place.
   */
  from?: { revision: number; after: string };
  /** Finishes “Quick check: …”. */
  title: string;
  /** What an activity just before it says to send a student on to it, such as “Try the robot graph”. */
  invite?: string;
};

/**
 * One small comparison on the way to a skill, offered after a second miss on
 * it. It is not a question: it is never picked, marked, counted or saved.
 */
export type SmallerStep = {
  /** Goes up with every change to the text. */
  revision: number;
  prompt: string;
  /** Each has something to say back. Exactly one is right. */
  choices: readonly { md: string; reply: string; right?: true }[];
  review: Review;
};

export type QuestionBank = {
  course: CourseKey;
  topicId: string;
  skills: readonly Skill[];
  misconceptions: readonly Misconception[];
  /** Questions shown inside a lesson, by section ID, in reading order. */
  checks: Readonly<Record<string, readonly LessonCheck[]>>;
  /**
   * One question for each skill, by skill ID, kept back for the check on a
   * later day. It never appears in an ordinary set, so it is new when needed.
   */
  reserves: Readonly<Record<string, string>>;
  /** A smaller step for a skill, by skill ID, for a student who has missed it twice. Not every skill has one. */
  smaller?: Readonly<Record<string, SmallerStep>>;
  /** Every revision still needed by a saved session. The highest is the current one. */
  questions: readonly Question[];
  /** What a later revision changed, by "id@revision", for the reviewer. */
  notes?: Readonly<Record<string, string>>;
};
