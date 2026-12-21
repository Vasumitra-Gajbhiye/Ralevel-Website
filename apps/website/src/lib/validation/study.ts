import { z } from "zod";

/** PUT /api/study/goal. The goals are DAILY_GOALS in lib/study/goals. */
export const goalInputSchema = z
  .object({
    goal: z.union([z.literal(10), z.literal(20), z.literal(50), z.literal(100)]),
    timeZone: z.string().max(64).optional(),
  })
  .strict();

export type GoalInput = z.infer<typeof goalInputSchema>;
