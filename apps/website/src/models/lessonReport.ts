import { REPORT_CATEGORIES } from "@/lib/course/reports";
import mongoose from "mongoose";

// No student identity is stored. autoCreate and autoIndex are off so a deploy
// never creates the collection or an index by itself.
const lessonReportSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true },
    course: { type: String, required: true },
    topicId: { type: String, required: true },
    section: { type: String, required: true },
    question: { type: String },
    revision: { type: Number, required: true },
    view: { type: String, enum: ["full", "quick"], required: true },
    category: { type: String, enum: REPORT_CATEGORIES, required: true },
    note: { type: String, maxlength: 500, default: "" },
    /** Missing on reports sent before staff could close them, which are open. */
    status: { type: String, enum: ["open", "fixed", "dismissed"], default: "open" },
    /** Which staff member closed it, and why. Never anything about the sender. */
    closed: {
      type: new mongoose.Schema(
        { by: { userId: String, name: String }, at: Date, note: String },
        { _id: false },
      ),
      default: undefined,
    },
  },
  { timestamps: true, autoCreate: false, autoIndex: false },
);

export default mongoose.models.LessonReport || mongoose.model("LessonReport", lessonReportSchema);
