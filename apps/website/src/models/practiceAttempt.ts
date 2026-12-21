import { ATTEMPT_KINDS } from "@/lib/course/practice/follow-up";
import mongoose from "mongoose";

// One marked answer in a student's account. Never changed after it is saved.
// Written only by lib/course/practice/record.

const practiceAttemptSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "UserData", required: true },
    /** Made by the browser before sending, so sending it again changes nothing. */
    submission: { type: String, required: true },
    /** The practice set, or "check:" and the lesson section. */
    set: { type: String, required: true },
    /** Course key with exam years. */
    course: { type: String, required: true },
    topicId: { type: String, required: true },
    section: { type: String, required: true },
    skill: { type: String, required: true },
    /** The question's primary syllabus point. */
    point: { type: String, required: true },
    question: { type: String, required: true },
    revision: { type: Number, required: true },
    /** Choice order as shown. */
    order: { type: [String], default: undefined },
    answer: { choice: String, text: String, unit: String, _id: false },
    hint: { type: Boolean, required: true },
    correct: { type: Boolean, required: true },
    marks: { type: Number, required: true },
    misconception: String,
    kind: { type: String, enum: ATTEMPT_KINDS, required: true },
    at: { type: Date, required: true },
    /** The student's local day, as YYYY-MM-DD. */
    day: { type: String, required: true },
  },
  { versionKey: false },
);

practiceAttemptSchema.index({ userId: 1, submission: 1 }, { unique: true });
// Two tabs can't answer one question in one set twice.
practiceAttemptSchema.index({ userId: 1, set: 1, question: 1, revision: 1 }, { unique: true });
practiceAttemptSchema.index({ userId: 1, course: 1, skill: 1, at: 1 });
practiceAttemptSchema.index({ userId: 1, day: 1 });

export default mongoose.models.PracticeAttempt || mongoose.model("PracticeAttempt", practiceAttemptSchema);
