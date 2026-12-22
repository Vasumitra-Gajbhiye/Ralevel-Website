import mongoose from "mongoose";

// A report ID that was asked to be withdrawn, and when. Nothing else: no
// report text, no place, nothing about who asked. It exists so that a report
// whose request was still on its way when its sender withdrew it is refused
// when it arrives, however late. Written by the pilot's withdraw route and the
// operator's command, and kept for as long as the database: it goes when a
// rehearsal's database is reset.
const reportWithdrawalSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true },
    at: { type: Date, required: true },
  },
  { autoCreate: false, autoIndex: false, versionKey: false },
);

export default mongoose.models.ReportWithdrawal || mongoose.model("ReportWithdrawal", reportWithdrawalSchema);
