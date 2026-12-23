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
  /**
   * The words that open the calculation of the two areas, such as “Where did
   * 9 and 1 come from?”. The sums themselves are worked out from the graph.
   * Left out, no calculation is offered.
   */
  working?: string;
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
  /**
   * Starts one part of a section: something a student can do and then stop.
   * Every block up to the next goal belongs to it. `scope` says how big it is
   * in plain words, never in minutes. `done` says what the part covered. It is
   * shown where the part ends and never claims the student understood it.
   * A goal needs an `id`, so the list of parts and a saved place can point at it.
   */
  | { kind: "goal"; title: string; scope?: string; done?: string }
  /**
   * A question to think about before the notes answer it. Nothing is typed,
   * marked or saved, and opening the answer counts for nothing.
   */
  | { kind: "ask"; prompt: string; answer: string }
);

/** One part of a section, for the list of parts and for a saved place. */
export type SectionGoal = { id: string; title: string };

type GoalBlock = Extract<LessonBlock, { kind: "goal" }>;

/**
 * A section's blocks, split where each part starts. `index` is the block's
 * place in the section. A section written before goals is one group without a
 * goal, and reads exactly as it did.
 */
export function goalGroups(blocks: readonly LessonBlock[]) {
  const groups: { goal?: GoalBlock & { id: string }; blocks: { block: LessonBlock; index: number }[] }[] = [];
  blocks.forEach((block, index) => {
    if (block.kind === "goal" && block.id) groups.push({ goal: { ...block, id: block.id }, blocks: [] });
    // A goal without an ID can't be linked to, so it is left out and its blocks join the part before.
    else if (block.kind !== "goal") (groups.at(-1) ?? groups[groups.push({ blocks: [] }) - 1]).blocks.push({ block, index });
  });
  return groups.filter((group) => group.goal || group.blocks.length);
}

/** The parts a section is divided into, in order. Empty for a section written before goals. */
export const sectionGoals = (blocks: readonly LessonBlock[]): SectionGoal[] =>
  blocks.flatMap((block) => (block.kind === "goal" && block.id ? [{ id: block.id, title: block.title }] : []));

export type QuickSection = {
  /** Relationships with their conditions and units. */
  points: readonly string[];
  trap: string;
  recall: { prompt: string; answer: string };
  /** One figure to revise from, so a relationship that is really a picture doesn't need the full notes. */
  figure?: { figure: FigureId; caption: string };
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
