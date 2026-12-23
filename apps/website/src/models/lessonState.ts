import mongoose from "mongoose";

// One student's reading of one lesson: where they were, whether they marked it
// read, the pages they ticked off, and the ones they saved. None of it counts as practice. Each part
// keeps its own time, so the latest change wins. Written only by
// lib/study/sync-server.

const lessonStateSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "UserData", required: true },
    /** Course key, with exam years when the course has a verified edition. */
    course: { type: String, required: true },
    /** "*" stands for the whole course, and only says when its place was cleared. */
    topicId: { type: String, required: true },
    place: { path: String, title: String, section: String, at: Number, _id: false },
    placeAt: Number,
    read: Boolean,
    readAt: Number,
    /** Pages ticked off, by page ID. A tick taken off stays, marked, for the same reason as below. */
    pages: { type: mongoose.Schema.Types.Mixed, default: undefined },
    /** By section or page ID. Removed ones stay, marked, so an older device can't bring them back. */
    saved: { type: mongoose.Schema.Types.Mixed, default: undefined },
  },
  { versionKey: false },
);

lessonStateSchema.index({ userId: 1, course: 1, topicId: 1 }, { unique: true });

export default mongoose.models.LessonState || mongoose.model("LessonState", lessonStateSchema);
