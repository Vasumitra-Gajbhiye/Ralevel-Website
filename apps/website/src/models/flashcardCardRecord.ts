import mongoose from "mongoose";

// What the agent did to one card. Kept apart from decks, so nothing here can
// reach students. Work out a card's state with lib/flashcards/agent/records.

const writeSchema = new mongoose.Schema(
  {
    /** cardVersion() of what was written. */
    hash: { type: String, required: true },
    runId: { type: String, required: true },
    outlineId: { type: String, required: true },
    /** Syllabus points the card covers. */
    points: { type: [String], required: true },
    at: { type: Date, required: true },
  },
  { _id: false },
);

const flashcardCardRecordSchema = new mongoose.Schema(
  {
    deckId: { type: String, required: true },
    cardId: { type: String, required: true },
    /** True when the agent made the card, false when it edited a staff card. */
    created: { type: Boolean, required: true },
    /** For a staff card, its version before the agent first touched it. */
    baseHash: { type: String, default: "" },
    /**
     * The last 20 versions the agent wrote, oldest first. Saved before the deck
     * is, so the newest may never have reached it.
     */
    writes: { type: [writeSchema], required: true },
  },
  { versionKey: false },
);

flashcardCardRecordSchema.index({ deckId: 1, cardId: 1 }, { unique: true });

export default mongoose.models.FlashcardCardRecord ||
  mongoose.model("FlashcardCardRecord", flashcardCardRecordSchema);
