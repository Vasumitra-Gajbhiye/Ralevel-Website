import mongoose from "mongoose";

// One run of the flashcards agent: a single chat or routine in Claude Duet.

const flashcardRunSchema = new mongoose.Schema(
  {
    /** "run_" and 12 characters. */
    _id: { type: String, required: true },
    startedAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
    stoppedAt: { type: Date, default: null },
    stopReason: { type: String, default: "" },
    /** Plan work only. Cards a person asks for in a chat don't count. */
    cardsWritten: { type: Number, default: 0 },
    cardsChecked: { type: Number, default: 0 },
    outlines: { type: Number, default: 0 },
    /** Decks whose answers this run has read, so it can't blind-check them. */
    seenDecks: { type: [String], default: [] },
  },
  { versionKey: false },
);

flashcardRunSchema.index({ startedAt: -1 });

export default mongoose.models.FlashcardRun || mongoose.model("FlashcardRun", flashcardRunSchema);
