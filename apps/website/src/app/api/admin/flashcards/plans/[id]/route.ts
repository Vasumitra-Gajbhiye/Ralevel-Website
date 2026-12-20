import { planUpdateSchema, setPlanActive } from "@/lib/flashcards/agent/plans";
import { handleDeckWrite } from "@/lib/flashcards/api";

/** Pause or resume one plan. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handleDeckWrite(req, {
    routeKey: "plan",
    section: "flashcard-duet",
    schema: planUpdateSchema,
    run: ({ active }) => setPlanActive(id, active),
  });
}
