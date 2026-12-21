import { DAILY_GOALS, DEFAULT_GOAL } from "@/lib/study/goals";
import mongoose from "mongoose";

// One student's study settings. Kept out of UserData so that model isn't
// touched. Written only by lib/study/settings.

const studySettingsSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "UserData",
    required: true,
  },
  /** Cards a day. */
  dailyGoal: { type: Number, enum: DAILY_GOALS, default: DEFAULT_GOAL },
  /** IANA time zone from the browser. Days follow it. */
  timeZone: { type: String, default: "UTC" },
});

studySettingsSchema.index({ userId: 1 }, { unique: true });

export default mongoose.models.StudySettings ||
  mongoose.model("StudySettings", studySettingsSchema);
