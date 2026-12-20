import mongoose from "mongoose";

// One piece of work that a run leases: a topic to write, an outline to submit,
// or a deck to revise. The fixed key and its unique index settle which run gets it.

export const TASK_KINDS = ["write", "outline", "revise"] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

const flashcardTaskSchema = new mongoose.Schema(
  {
    /**
     * "write:<planId>:<topicId>", "outline:<planId>", "revise:<deckId>:<time>"
     * for one request for changes, or "fix:<deckId>" for failed checks.
     */
    key: { type: String, required: true },
    kind: { type: String, enum: TASK_KINDS, required: true },
    /** Empty when revising a deck that isn't part of a plan. */
    planId: { type: String, default: "" },
    topicId: { type: String, default: "" },
    /** Only for revising. A topic's deck is found by the link on the deck. */
    deckId: { type: String, default: "" },
    /** The last run to hold it. Stays after the lease ends, until another takes over. */
    runId: { type: String, default: "" },
    leaseUntil: { type: Date, default: null },
    state: { type: String, enum: ["open", "done"], default: "open" },
    /** Points an existing card already tests. */
    covered: {
      type: [
        new mongoose.Schema(
          { pointId: { type: String, required: true }, cardId: { type: String, required: true } },
          { _id: false },
        ),
      ],
      default: [],
    },
    /** Points that get no more cards, and why. */
    skipped: {
      type: [
        new mongoose.Schema(
          { pointId: { type: String, required: true }, reason: { type: String, required: true } },
          { _id: false },
        ),
      ],
      default: [],
    },
    notes: { type: String, default: "" },
  },
  { timestamps: true },
);

flashcardTaskSchema.index({ key: 1 }, { unique: true });
flashcardTaskSchema.index({ state: 1, updatedAt: 1 });
flashcardTaskSchema.index({ runId: 1 });

export default mongoose.models.FlashcardTask ||
  mongoose.model("FlashcardTask", flashcardTaskSchema);
