import { ITEM_KINDS, NOTE_KINDS } from "@/lib/course/content/types";
import mongoose from "mongoose";

// One lesson section or question with its revisions, approvals and history in
// a single document, so every decision is one write. Changed only through
// lib/course/content/store. autoCreate and autoIndex are off so a deploy never
// creates the collection by itself. Reads go by _id or a whole course.

const { Mixed } = mongoose.Schema.Types;
const person = { _id: false, userId: { type: String, required: true }, name: { type: String, required: true } };
const list = (fields: Record<string, unknown>) => ({ type: [new mongoose.Schema(fields as never, { _id: false })], default: [] });

const courseItemSchema = new mongoose.Schema(
  {
    /** Course key, kind and ref, so an item can't exist twice. */
    _id: { type: String, required: true },
    course: { type: String, required: true },
    topicId: { type: String, required: true },
    kind: { type: String, enum: ITEM_KINDS, required: true },
    ref: { type: String, required: true },
    version: { type: Number, required: true },
    revisions: list({
      revision: { type: Number, required: true },
      body: { type: Mixed, required: true },
      by: person,
      at: { type: Date, required: true },
      origin: { type: String, enum: ["code", "person", "ai"], required: true },
      note: { type: String, default: "" },
      source: { type: String, default: "" },
      restores: Number,
      blind: Mixed,
    }),
    review: { type: Mixed, default: null },
    approvals: list({ revision: { type: Number, required: true }, by: person, at: { type: Date, required: true } }),
    draft: { type: Mixed, default: null },
    hidden: list({ revision: { type: Number, required: true }, reason: String, by: person, at: { type: Date, required: true } }),
    history: list({
      type: { type: String, required: true },
      revision: { type: Number, required: true },
      by: person,
      at: { type: Date, required: true },
      note: String,
      reasons: { type: [String], default: undefined },
      previous: Number,
      seconds: Number,
      own: Boolean,
    }),
    /** Reviewers' notes about one exact revision. Absent on items saved before they existed. */
    notes: list({
      revision: { type: Number, required: true },
      kind: { type: String, enum: NOTE_KINDS, required: true },
      about: String,
      aboutRevision: Number,
      note: { type: String, default: "" },
      by: person,
      at: { type: Date, required: true },
      seconds: Number,
    }),
  },
  { versionKey: false, minimize: false, autoCreate: false, autoIndex: false },
);

courseItemSchema.index({ course: 1 });

export default mongoose.models.CourseItem || mongoose.model("CourseItem", courseItemSchema);
