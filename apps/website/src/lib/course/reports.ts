import { z } from "zod";
import { isSectionId } from "./urls";

// Section-level "Report an issue". Client-safe: no database imports. A report
// carries where the problem is, never who sent it.

export const REPORT_CATEGORIES = ["wrong-explanation", "confusing-step", "diagram", "typo"] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const REPORT_LABELS: Record<ReportCategory, string> = {
  "wrong-explanation": "Wrong explanation",
  "confusing-step": "Confusing step",
  diagram: "Diagram",
  typo: "Typo",
};

export const REPORT_NOTE_MAX = 500;

export const reportInputSchema = z
  .object({
    course: z.string().min(1).max(100),
    topicId: z.string().min(1).max(20),
    section: z.string().refine(isSectionId, "Unknown section"),
    revision: z.number().int().min(0).max(100000),
    view: z.enum(["full", "quick"]),
    category: z.enum(REPORT_CATEGORIES),
    note: z.string().trim().max(REPORT_NOTE_MAX).default(""),
  })
  .strict();

export type ReportInput = z.infer<typeof reportInputSchema>;
