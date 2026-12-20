import mongoose from "mongoose";

// The agent's one switch, in a single row.

const flashcardAgentControlSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    paused: { type: Boolean, default: false },
    pausedAt: { type: Date, default: null },
    pausedBy: { type: String, default: "" },
    reason: { type: String, default: "" },
  },
  { versionKey: false },
);

export default mongoose.models.FlashcardAgentControl ||
  mongoose.model("FlashcardAgentControl", flashcardAgentControlSchema);
