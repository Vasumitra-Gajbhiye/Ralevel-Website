import { handleDeckWrite } from "@/lib/flashcards/api";
import { runDeckAction } from "@/lib/flashcards/service";
import { deckActionSchema } from "@/lib/validation/flashcards";

/** Submit, withdraw, request changes, publish, unpublish or discard edits. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handleDeckWrite(req, {
    routeKey: "action",
    schema: deckActionSchema,
    run: (input, actor) => runDeckAction(id, input, actor),
    affectsLive: true,
  });
}
