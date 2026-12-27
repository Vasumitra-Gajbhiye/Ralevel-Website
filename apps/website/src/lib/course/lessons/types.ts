import type { CourseKey } from "../ids";
import type { Review } from "../types";
import type { FigureId, LessonDrawing } from "./blocks/figure";
import type { LessonBlock } from "./blocks";

// A lesson revision: ordered sections of typed blocks, written once and shown
// as full notes or quick revision. Text is Markdown with $maths$. A glossary
// term is written [displacement](glossary:displacement).

export type { LessonBlock, FigureId };
export type { Step, MotionGraph } from "./blocks/shared";
export type { GraphPrediction } from "./blocks/motion-graph";
export type { WriteFirst } from "./blocks/steps";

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
  figure?: { figure: LessonDrawing; caption: string };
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
