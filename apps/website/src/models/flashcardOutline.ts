import { FLASHCARD_BOARDS, FLASHCARD_LEVELS } from "@/lib/validation/flashcards";
import mongoose from "mongoose";

// A syllabus as the agent read it: topics and the points under them. Cards can
// only be written against one that a person has approved.

export const OUTLINE_STATUSES = ["pending", "approved", "changes_requested"] as const;
export type OutlineStatus = (typeof OUTLINE_STATUSES)[number];

const pointSchema = new mongoose.Schema(
  {
    /** The syllabus's own number, such as 7.1.2. */
    id: { type: String, required: true },
    text: { type: String, required: true },
    /** Subheading within the topic. */
    group: { type: String, default: "" },
  },
  { _id: false },
);

const topicSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    points: { type: [pointSchema], required: true },
  },
  { _id: false },
);

const flashcardOutlineSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true },
    board: { type: String, enum: FLASHCARD_BOARDS, required: true },
    level: { type: String, enum: FLASHCARD_LEVELS, required: true },
    /** Syllabus code. Edexcel's UK and International syllabuses differ only here. */
    code: { type: String, required: true },
    years: { type: String, required: true },
    sourceUrl: { type: String, required: true },
    topics: { type: [topicSchema], required: true },

    status: { type: String, enum: OUTLINE_STATUSES, default: "pending" },
    /** What to fix, when it was sent back. */
    note: { type: String, default: "" },
    /** Goes up each time it's submitted, so nobody approves a version they didn't see. */
    revision: { type: Number, default: 0 },
    runId: { type: String, required: true },
    reviewedBy: {
      type: new mongoose.Schema(
        { userId: { type: String, required: true }, name: { type: String, required: true } },
        { _id: false },
      ),
      default: null,
    },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

flashcardOutlineSchema.index({ subject: 1, board: 1, level: 1, code: 1 }, { unique: true });
flashcardOutlineSchema.index({ status: 1, updatedAt: -1 });

export default mongoose.models.FlashcardOutline ||
  mongoose.model("FlashcardOutline", flashcardOutlineSchema);
