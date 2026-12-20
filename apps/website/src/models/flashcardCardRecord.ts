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

const verdictSchema = new mongoose.Schema(
  {
    check: { type: String, required: true },
    passed: { type: Boolean, required: true },
    note: { type: String, default: "" },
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

    /** The run checking the card now, and the version it was shown. */
    claim: {
      type: new mongoose.Schema(
        {
          runId: { type: String, required: true },
          hash: { type: String, required: true },
          until: { type: Date, required: true },
        },
        { _id: false },
      ),
    },
    /** What that run answered before it saw the stored answer. */
    answer: {
      type: new mongoose.Schema(
        {
          runId: { type: String, required: true },
          hash: { type: String, required: true },
          text: { type: String, required: true },
          at: { type: Date, required: true },
        },
        { _id: false },
      ),
    },
    /** The latest result. It only counts while `hash` is the card's version. */
    check: {
      type: new mongoose.Schema(
        {
          runId: { type: String, required: true },
          hash: { type: String, required: true },
          passed: { type: Boolean, required: true },
          verdicts: { type: [verdictSchema], required: true },
          at: { type: Date, required: true },
        },
        { _id: false },
      ),
    },
    /** Runs that have been shown the answer in a check, so can't check it again. */
    readers: { type: [String], default: [] },
    /** Failed checks in a row. */
    failures: { type: Number, default: 0 },
    /** Why the agent or server took the card out. Only counts once it's gone. */
    dropped: { type: String, default: "" },
  },
  { versionKey: false },
);

flashcardCardRecordSchema.index({ deckId: 1, cardId: 1 }, { unique: true });
flashcardCardRecordSchema.index({ "claim.runId": 1 }, { sparse: true });

export default mongoose.models.FlashcardCardRecord ||
  mongoose.model("FlashcardCardRecord", flashcardCardRecordSchema);
