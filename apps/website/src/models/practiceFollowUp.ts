import mongoose from "mongoose";

// Which skills a student has missed, so that lists don't read every answer.
// Always worked out again from the answers: see lib/course/practice/record.

const practiceFollowUpSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "UserData", required: true },
    /** Course key with exam years. */
    course: { type: String, required: true },
    skill: { type: String, required: true },
    open: { type: Boolean, required: true },
    /** Local day, as YYYY-MM-DD. */
    due: { type: String, required: true },
    /** How many answers this was worked out from. An older result never replaces a newer one. */
    answers: { type: Number, required: true },
  },
  { versionKey: false },
);

practiceFollowUpSchema.index({ userId: 1, course: 1, skill: 1 }, { unique: true });

export default mongoose.models.PracticeFollowUp || mongoose.model("PracticeFollowUp", practiceFollowUpSchema);
