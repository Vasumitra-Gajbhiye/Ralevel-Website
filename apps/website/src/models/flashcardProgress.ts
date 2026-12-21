import { RATINGS } from "@/lib/flashcards/session";
import mongoose from "mongoose";

// One student's schedule for one card. Written only by lib/flashcards/progress.

const flashcardProgressSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "UserData", required: true },
  deckId: { type: mongoose.Schema.Types.ObjectId, ref: "FlashcardDeck", required: true },
  cardId: { type: String, required: true },

  due: { type: Date, required: true },
  lastReview: { type: Date, required: true },
  /** Days between the two. */
  interval: { type: Number, required: true },

  // Memory state, from ts-fsrs.
  stability: { type: Number, required: true },
  difficulty: { type: Number, required: true },
  reps: { type: Number, required: true },
  lapses: { type: Number, required: true },
  state: { type: Number, required: true },

  /** The rating that set this schedule. Missing on rows saved before it was added. */
  lastRating: { type: String, enum: RATINGS },
});

// Deck first, so deleting a deck can find its rows too.
flashcardProgressSchema.index({ deckId: 1, userId: 1, cardId: 1 }, { unique: true });
flashcardProgressSchema.index({ userId: 1, due: 1 });

export default mongoose.models.FlashcardProgress ||
  mongoose.model("FlashcardProgress", flashcardProgressSchema);
