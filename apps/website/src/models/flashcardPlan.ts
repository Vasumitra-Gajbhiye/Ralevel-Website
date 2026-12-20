import { FLASHCARD_BOARDS, FLASHCARD_LEVELS } from "@/lib/validation/flashcards";
import mongoose from "mongoose";

// A syllabus the agent should write decks for, one per topic, on its routine.
// Its outline is the one with the same four fields.

const flashcardPlanSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true },
    board: { type: String, enum: FLASHCARD_BOARDS, required: true },
    level: { type: String, enum: FLASHCARD_LEVELS, required: true },
    code: { type: String, required: true },
    /** Average cards per syllabus point. Every point gets at least one. */
    cardsPerPoint: { type: Number, min: 1, max: 5, default: 2 },
    active: { type: Boolean, default: true },
    createdBy: {
      type: new mongoose.Schema(
        { userId: { type: String, required: true }, name: { type: String, required: true } },
        { _id: false },
      ),
      required: true,
    },
  },
  { timestamps: true },
);

flashcardPlanSchema.index({ subject: 1, board: 1, level: 1, code: 1 }, { unique: true });

export default mongoose.models.FlashcardPlan ||
  mongoose.model("FlashcardPlan", flashcardPlanSchema);
