import mongoose from "mongoose";

// How much a student studied on one day of their own calendar. Generic: each
// kind of content adds a key to `counts`. Written only by lib/study/activity.

const studyActivitySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "UserData",
    required: true,
  },
  /** The student's local day, as YYYY-MM-DD. */
  day: { type: String, required: true },
  counts: {
    /** Flashcard ratings that moved a card's schedule. */
    cards: { type: Number, default: 0 },
    /** New practice questions answered. Never part of the card goal. */
    questions: { type: Number },
  },
  updatedAt: { type: Date, required: true },
});

// Upserts, today's row and the streak walk (covered, newest first).
studyActivitySchema.index({ userId: 1, day: -1 }, { unique: true });

export default mongoose.models.StudyActivity ||
  mongoose.model("StudyActivity", studyActivitySchema);
