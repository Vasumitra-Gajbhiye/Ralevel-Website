import mongoose from "mongoose";

// The SVG behind each diagram the agent saved, so a later run can fix it.

const flashcardDiagramSchema = new mongoose.Schema(
  {
    /** The image as cards use it: /flashcard_images/<name>.png */
    path: { type: String, required: true, unique: true },
    svg: { type: String, required: true },
    runId: { type: String, required: true },
    createdAt: { type: Date, required: true },
  },
  { versionKey: false },
);

export default mongoose.models.FlashcardDiagram ||
  mongoose.model("FlashcardDiagram", flashcardDiagramSchema);
