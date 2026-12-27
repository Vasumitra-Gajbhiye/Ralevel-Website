import { z } from "zod";
import { id, text } from "../lessons/blocks/shared";

const syllabusId = z.string().regex(/^\d+(\.\d+)+$/);
const revision = z.number().int().positive();
const part = z.strictObject({
  id, // The goal ID, also the page address.
  title: text(120),
  scope: text(200).optional(),
  done: text(400).optional(),
});
const section = z.strictObject({
  id,
  title: text(200),
  points: z.array(syllabusId).min(1),
  searchTerms: z.array(text(400)).optional(),
  purpose: text(400).optional(),
  parts: z.array(part).min(1),
});
const evidence = z.strictObject({
  section: id,
  explain: id,
  example: id,
  quick: z.array(text(400)).min(1),
  write: id.optional(),
});
const check = z.strictObject({
  question: id,
  title: text(200),
  invite: text(200).optional(),
  // New plans can name the part before its blocks exist. Legacy placements
  // use a block anchor, with a possible move at a particular section revision.
  part: id.optional(),
  after: id.optional(),
  from: z.strictObject({ revision, after: id }).optional(),
});
const review = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("unverified"), note: text(2000).optional() }),
  z.strictObject({ status: z.literal("source-checked"), source: text(1000), note: text(2000).optional() }),
  z.strictObject({ status: z.literal("approved"), reviewer: text(200), at: text(100), reference: text(1000) }),
]);
const smaller = z.strictObject({
  revision,
  prompt: text(4000),
  choices: z.array(z.strictObject({ md: text(1000), reply: text(2000), right: z.literal(true).optional() })).min(2),
  review,
});

/** One topic's outline and question bank frame. Approval belongs to the item. */
export const topicPlanSchema = z.strictObject({
  topicId: syllabusId,
  points: z.array(z.strictObject({ id: syllabusId, summary: text(1000) })).min(1),
  sections: z.array(section).min(1),
  evidence: z.record(syllabusId, evidence).optional(),
  skills: z.array(z.strictObject({ id, section: id, title: text(200) })).min(1),
  misconceptions: z.array(z.strictObject({ id, label: text(400), said: text(400) })),
  checks: z.record(id, z.array(check)), // By section.
  reserves: z.record(id, id), // By skill.
  smaller: z.record(id, smaller).optional(), // By skill.
});

export type TopicPlan = z.infer<typeof topicPlanSchema>;
