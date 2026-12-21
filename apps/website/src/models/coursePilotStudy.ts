import { DEVICES, OUTCOMES, PROBLEM_STATUSES } from "@/lib/course/pilot-study";
import mongoose from "mongoose";

// What volunteers did in the student test, for one course, in one document so
// every change is one write. Changed only through lib/course/pilot-study-server.
// There are no names, emails or ages in it. autoCreate and autoIndex are off so
// a deploy never creates the collection by itself.

const { Mixed } = mongoose.Schema.Types;
// `remove` is what a student would take away, which Mongoose also reserves as a method name.
const sub = (fields: Record<string, unknown>) => new mongoose.Schema(fields as never, { _id: false, suppressReservedKeysWarning: true });

const result = sub({ outcome: { type: String, enum: OUTCOMES, required: true }, note: { type: String, default: "" } });

const coursePilotStudySchema = new mongoose.Schema(
  {
    /** The course key, so there is one document for each course. */
    _id: { type: String, required: true },
    version: { type: Number, required: true },
    /** The highest student number given so far, so a number is never reused. */
    lastStudent: { type: Number, default: 0 },
    students: {
      type: [
        sub({
          number: { type: Number, required: true },
          device: { type: String, enum: DEVICES, required: true },
          tasks: { type: [result], required: true },
          remove: { type: String, default: "" },
          at: { type: String, required: true },
        }),
      ],
      default: [],
    },
    problems: {
      type: [
        sub({
          id: { type: String, required: true },
          title: { type: String, required: true },
          serious: { type: Boolean, required: true },
          status: { type: String, enum: PROBLEM_STATUSES, required: true },
          at: { type: String, required: true },
        }),
      ],
      default: [],
    },
    /** `{ decision, note, by, at }` or null. */
    decision: { type: Mixed, default: null },
  },
  { versionKey: false, minimize: false, autoCreate: false, autoIndex: false },
);

export default mongoose.models.CoursePilotStudy || mongoose.model("CoursePilotStudy", coursePilotStudySchema);
