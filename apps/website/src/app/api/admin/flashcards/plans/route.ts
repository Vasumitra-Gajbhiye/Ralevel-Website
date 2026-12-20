import { createPlan, planInputSchema } from "@/lib/flashcards/agent/plans";
import { handleDeckWrite } from "@/lib/flashcards/api";

/** Add a syllabus for Duet to work through. */
export async function POST(req: Request) {
  return handleDeckWrite(req, {
    routeKey: "plan",
    section: "flashcard-duet",
    schema: planInputSchema,
    run: createPlan,
    status: 201,
  });
}
