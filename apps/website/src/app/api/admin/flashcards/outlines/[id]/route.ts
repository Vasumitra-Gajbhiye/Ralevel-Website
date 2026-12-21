import { outlineReviewSchema, reviewOutline } from "@/lib/flashcards/agent/outlines";
import { handleDeckWrite } from "@/lib/flashcards/api";

/** Approve a syllabus outline, or send it back with a note. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handleDeckWrite(req, {
    routeKey: "outline",
    section: "flashcard-duet",
    schema: outlineReviewSchema,
    run: (input, actor) => reviewOutline(id, input, actor),
    // Approving shows the outline's coverage on students' My study pages.
    affectsLive: true,
  });
}
