import { handleDeckWrite } from "@/lib/flashcards/api";
import { addCards } from "@/lib/flashcards/service";
import { addCardsSchema } from "@/lib/validation/flashcards";

/** Add cards to the end of a deck's working copy. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handleDeckWrite(req, {
    routeKey: "add-cards",
    schema: addCardsSchema,
    run: (input, actor) => addCards(id, input, actor),
  });
}
