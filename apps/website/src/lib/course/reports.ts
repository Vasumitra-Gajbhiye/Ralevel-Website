import { z } from "zod";
import { isSectionId } from "./urls";

// Section-level "Report an issue". Client-safe: no database imports. A report
// carries where the problem is, never who sent it.

export const REPORT_CATEGORIES = ["wrong-answer", "wrong-explanation", "confusing-step", "diagram", "typo"] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const REPORT_LABELS: Record<ReportCategory, string> = {
  "wrong-answer": "Wrong answer",
  "wrong-explanation": "Wrong explanation",
  "confusing-step": "Confusing step",
  diagram: "Diagram",
  typo: "Typo",
};

/** "Wrong answer" only makes sense for a question. */
export const reportCategories = (question: boolean) =>
  REPORT_CATEGORIES.filter((id) => question || id !== "wrong-answer");

export const REPORT_NOTE_MAX = 500;

export const reportInputSchema = z
  .object({
    course: z.string().min(1).max(100),
    topicId: z.string().min(1).max(20),
    section: z.string().refine(isSectionId, "Unknown section"),
    /** The question reported, in which case `revision` is the question's. */
    question: z.string().regex(/^[a-z0-9-]{1,60}$/).optional(),
    revision: z.number().int().min(0).max(100000),
    view: z.enum(["full", "quick"]),
    category: z.enum(REPORT_CATEGORIES),
    note: z.string().trim().max(REPORT_NOTE_MAX).default(""),
    /**
     * The report's own ID, made at random by the sender's browser so that it
     * can keep a receipt before sending. It says nothing about the sender.
     */
    id: z.string().uuid().optional(),
  })
  .strict();

export type ReportInput = z.infer<typeof reportInputSchema>;
