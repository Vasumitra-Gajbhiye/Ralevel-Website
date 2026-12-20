import { DECK_EVENTS, DECK_STATUSES } from "@/lib/flashcards/types";
import { DECK_SOURCES } from "@/lib/validation/flashcards";
import mongoose from "mongoose";

// One deck of flashcards. The top level is the working copy staff edit;
// `live` is the approved snapshot students see, so edits to a live deck stay
// hidden until they're published.

const cardSchema = new mongoose.Schema(
  {
    /** Permanent: student progress points at it. */
    id: { type: String, required: true },
    type: { type: String, enum: ["basic", "cloze"], required: true },
    question: { type: String },
    answer: { type: String },
    hint: { type: String },
    text: { type: String },
    explanation: { type: String, default: "" },
    tags: { type: [String], default: [] },
  },
  { _id: false },
);

const personSchema = new mongoose.Schema(
  { userId: { type: String, required: true }, name: { type: String, required: true } },
  { _id: false },
);

const eventSchema = new mongoose.Schema(
  {
    type: { type: String, enum: DECK_EVENTS, required: true },
    by: { type: personSchema, required: true },
    via: { type: String, enum: ["web", "mcp"], default: "web" },
    note: { type: String, default: "" },
    at: { type: Date, required: true },
  },
  { _id: false },
);

const details = {
  title: { type: String, required: true },
  description: { type: String, default: "" },
  board: { type: String, default: "" },
  level: { type: String, default: "" },
  topic: { type: String, default: "" },
};

const liveSchema = new mongoose.Schema(
  {
    ...details,
    cards: { type: [cardSchema], required: true },
    cardCount: { type: Number, required: true },
    publishedAt: { type: Date, required: true },
  },
  { _id: false },
);

const flashcardDeckSchema = new mongoose.Schema(
  {
    /** Slug of a /resources subject. Fixed while the deck is live. */
    subject: { type: String, required: true },
    slug: { type: String, required: true },
    ...details,
    cards: { type: [cardSchema], default: [] },
    cardCount: { type: Number, default: 0 },
    source: { type: String, enum: DECK_SOURCES, default: "manual" },

    status: { type: String, enum: DECK_STATUSES, default: "draft" },
    reviewNote: { type: String, default: "" },
    submittedBy: { type: personSchema, default: null },
    submittedAt: { type: Date, default: null },

    live: { type: liveSchema, default: null },
    firstPublishedAt: { type: Date, default: null },
    /** For the agent only. Never copied to `live`. */
    duet: {
      type: new mongoose.Schema(
        {
          /** The plan topic it made this deck for. */
          planId: { type: String },
          topicId: { type: String },
          /** Someone asked for it to be sent for review once its checks pass. */
          submitWhenChecked: { type: Boolean },
        },
        { _id: false },
      ),
    },

    /** Goes up on every change, so stale saves and approvals are refused. */
    revision: { type: Number, default: 0 },
    createdBy: { type: personSchema, required: true },
    updatedBy: { type: personSchema, required: true },
    /** The last 50 events, oldest first. */
    history: { type: [eventSchema], default: [] },
  },
  { timestamps: true },
);

flashcardDeckSchema.index({ subject: 1, slug: 1 }, { unique: true });
flashcardDeckSchema.index({ status: 1, updatedAt: -1 });
flashcardDeckSchema.index({ updatedAt: -1 });
// One deck per plan topic, even if two calls create it at once.
flashcardDeckSchema.index(
  { "duet.planId": 1, "duet.topicId": 1 },
  { unique: true, partialFilterExpression: { "duet.planId": { $exists: true } } },
);

export default mongoose.models.FlashcardDeck ||
  mongoose.model("FlashcardDeck", flashcardDeckSchema);
