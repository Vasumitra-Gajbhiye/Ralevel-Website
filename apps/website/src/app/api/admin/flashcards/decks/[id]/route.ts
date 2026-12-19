import { authorizeFlashcards, flashcardErrorResponse, handleDeckWrite } from "@/lib/flashcards/api";
import { deleteDeck, getDeck, updateDeck } from "@/lib/flashcards/service";
import { deckUpdateSchema } from "@/lib/validation/flashcards";
import { NextResponse } from "next/server";
import { z } from "zod";

type Context = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Context) {
  const actor = await authorizeFlashcards(req, { routeKey: "read" });
  if (actor instanceof Response) return actor;
  try {
    return NextResponse.json(await getDeck((await params).id));
  } catch (error) {
    return flashcardErrorResponse(error);
  }
}

export async function PATCH(req: Request, { params }: Context) {
  const { id } = await params;
  return handleDeckWrite(req, {
    routeKey: "save",
    schema: deckUpdateSchema,
    run: (input, actor) => updateDeck(id, input, actor),
  });
}

export async function DELETE(req: Request, { params }: Context) {
  const { id } = await params;
  return handleDeckWrite(req, {
    routeKey: "delete",
    schema: z.object({}),
    run: (_input, actor) => deleteDeck(id, actor),
    affectsLive: true,
  });
}
