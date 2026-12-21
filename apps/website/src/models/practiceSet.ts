import mongoose from "mongoose";

// Where a student is in a practice set. How each question was answered is in
// PracticeAttempt, never here. Written only by lib/study/sync-server.

const practiceSetSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "UserData", required: true },
    id: { type: String, required: true },
    course: { type: String, required: true },
    /** The set as checked by lib/study/sync, without answers. */
    state: { type: mongoose.Schema.Types.Mixed, required: true },
    updatedAt: { type: Date, required: true },
  },
  { versionKey: false, minimize: false },
);

practiceSetSchema.index({ userId: 1, id: 1 }, { unique: true });
practiceSetSchema.index({ userId: 1, updatedAt: -1 });

export default mongoose.models.PracticeSet || mongoose.model("PracticeSet", practiceSetSchema);
