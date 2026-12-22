import type { CourseKey } from "../ids";
import type { Review } from "../types";

// A lesson revision: ordered sections of typed blocks, written once and shown
// as full notes or quick revision. Text is Markdown with $maths$. A glossary
// term is written [displacement](glossary:displacement).

export type FigureId = "journey" | "three-graphs" | "secant-tangent" | "free-fall-apparatus" | "projectile" | "area-split" | "launch";

/** Straight-line velocity change. Velocities in m/s, duration in seconds. */
export type MotionGraph = { start: number; end: number; duration: number };

/** A question to answer before the graph can be changed. */
export type GraphPrediction = {
  /** The motion in words, before anything is changed. */
  intro: string;
  question: string;
  /** One of the choices, in metres. */
  answer: number;
  /** Each wrong choice is a real mix-up, so each has its own reply. */
  choices: readonly { value: number; reply: string }[];
  /** What to try next. Setting the end velocity to `end` shows `done`. */
  next: { end: number; prompt: string; done: string };
};

export type Step = { title: string; md: string };

/**
 * A task to do on paper before the steps are shown, for a syllabus point that
 * asks a student to produce something: a sketch, a derivation, a method.
 * Choosing an answer can't show that. It is never marked, nothing written is
 * sent or saved, and it never counts towards clearing a missed idea.
 */
export type WriteFirst = {
  /** What to write or draw. */
  prompt: string;
  /** What a good answer has, for the student to compare with their own. */
  check: readonly string[];
};

/** `id` is a stable anchor inside the section, for links to one exact explanation. */
export type LessonBlock = { id?: string } & (
  | { kind: "text"; md: string }
  | { kind: "formula"; tex: string; condition: string }
  | { kind: "trap"; title: string; md: string }
  | { kind: "steps"; title: string; md?: string; steps: readonly Step[]; write?: WriteFirst }
  | { kind: "example"; title: string; question: string; graph?: MotionGraph; steps: readonly Step[]; answer: string }
  | { kind: "figure"; figure: FigureId; caption: string }
  | { kind: "motion-graph"; graph: MotionGraph; prediction: GraphPrediction }
);

export type QuickSection = {
  /** Relationships with their conditions and units. */
  points: readonly string[];
  trap: string;
  recall: { prompt: string; answer: string };
};

export type LessonRevisionSection = {
  /** A section ID from the lesson plan. */
  id: string;
  blocks: readonly LessonBlock[];
  quick: QuickSection;
  /** Each section is reviewed by itself. Missing in the first drafts. */
  revision?: number;
  review?: Review;
};

export type LessonRevision = {
  course: CourseKey;
  topicId: string;
  /** The newest revision among its sections. Saved sections and reports keep the section's own. */
  revision: number;
  /** A question the student can answer by the end. */
  opening: string;
  sections: readonly LessonRevisionSection[];
  review: Review;
  /** What this revision changed in each section, by section ID, for the reviewer. */
  changes?: Readonly<Record<string, string>>;
};
