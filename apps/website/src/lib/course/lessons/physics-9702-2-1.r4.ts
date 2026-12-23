// 2.1 Equations of motion, revision 4. One sentence in one section.
//
// Once each part had a page of its own, "the same line" pointed at a graph two
// pages back. The sentence now says which graph it means and gives the two
// points it needs. Revisions 1 to 3 are kept as they were.

import { EQUATIONS_OF_MOTION_3 as THIRD } from "./physics-9702-2-1.r3";
import type { LessonBlock, LessonRevision } from "./types";

const md = String.raw;

const BEFORE = md`You have used the area. Now use the gradient of the same line. Its velocity goes from $+6$ to $-2\ \text{m s}^{-1}$ in 4 s.`;
const AFTER = md`You have used the area. Now use the gradient. Take the straight-line graph from “Area when the direction changes”: its velocity goes from $+6$ to $-2\ \text{m s}^{-1}$ in 4 s.`;

/** A sentence that isn't there is a mistake here, not a quiet gap. */
function reworded(block: LessonBlock): LessonBlock {
  if (block.id !== "gradient-and-area") return block;
  if (block.kind !== "text" || !block.md.includes(BEFORE)) throw new Error("Revision 3 of motion graphs has no such sentence");
  return { ...block, md: block.md.replace(BEFORE, () => AFTER) };
}

export const EQUATIONS_OF_MOTION_4: LessonRevision = {
  ...THIRD,
  revision: 4,
  sections: THIRD.sections.map((section) => (section.id === "motion-graphs" ? { ...section, blocks: section.blocks.map(reworded) } : section)),
  changes: {
    "motion-graphs": "One sentence in “What the gradient tells you”. It said “the same line”, meaning a graph that is now on an earlier page. It names that graph instead. No number or result has changed.",
  },
};
