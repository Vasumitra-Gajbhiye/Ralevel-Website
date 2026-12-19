import { authorizeFlashcards, flashcardErrorResponse, handleDeckWrite } from "@/lib/flashcards/api";
import { createDeck, DECK_VIEWS, listDecks, type DeckView } from "@/lib/flashcards/service";
import { parsePaginationParams } from "@/lib/pagination";
import { deckInputSchema } from "@/lib/validation/flashcards";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const actor = await authorizeFlashcards(req, { routeKey: "list" });
  if (actor instanceof Response) return actor;

  const params = new URL(req.url).searchParams;
  const view = params.get("view") as DeckView;
  const { page, limit } = parsePaginationParams(params);
  try {
    return NextResponse.json(
      await listDecks({
        q: params.get("q")?.trim().slice(0, 100) ?? "",
        view: DECK_VIEWS.includes(view) ? view : "all",
        page,
        limit,
      }),
    );
  } catch (error) {
    return flashcardErrorResponse(error);
  }
}

/** Create a deck, with or without cards. Always a draft. */
export async function POST(req: Request) {
  return handleDeckWrite(req, {
    routeKey: "create",
    schema: deckInputSchema,
    run: createDeck,
    status: 201,
  });
}
