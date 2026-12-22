import mongoose from "mongoose";

// One small batch of AI drafts for a lesson section, with every task and what
// went wrong. Changed only through lib/course/content/drafts, which checks
// `version` on every write. autoCreate and autoIndex are off so a deploy never
// creates the collection by itself.

const { Mixed } = mongoose.Schema.Types;

const courseDraftJobSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    course: { type: String, required: true },
    version: { type: Number, required: true },
    topicId: { type: String, required: true },
    section: { type: String, required: true },
    kind: { type: String, enum: ["questions", "notes"], required: true },
    brief: { type: Mixed, required: true },
    rehearsal: { type: Boolean, default: false },
    status: { type: String, enum: ["running", "finished", "cancelled"], required: true },
    steps: { type: Number, required: true },
    maxSteps: { type: Number, required: true },
    /** The spending limit and the cost of each step. See lib/course/content/budget. */
    budget: { type: Mixed, default: undefined },
    tasks: { type: [Mixed], required: true } as never,
    by: { type: Mixed, required: true },
    at: { type: Date, required: true },
    endedAt: { type: Date, default: null },
  },
  { versionKey: false, minimize: false, autoCreate: false, autoIndex: false },
);

export default mongoose.models.CourseDraftJob || mongoose.model("CourseDraftJob", courseDraftJobSchema);
