import "server-only";

import type { AdminSectionKey } from "@/lib/admin-access/sections";
import { canAccessSection } from "@/lib/admin-access/server";
import { authorizeAdminApi } from "@/lib/adminApiAuth";
import { enforceSameOrigin } from "@/lib/csrf";
import { expireDataTags } from "@/lib/data-cache";
import { flashcardIssue } from "@/lib/validation/flashcards";
import type { AuthSession } from "@/types/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { FlashcardError } from "./errors";
import type { DeckActor } from "./service";
import { FLASHCARDS_TAG } from "./types";

export async function deckActor(session: AuthSession): Promise<DeckActor> {
  return {
    userId: session.userData.id,
    name: session.user.name || session.user.email,
    canPublish: await canAccessSection(session.userData.roles, "flashcard-publish"),
    via: "web",
  };
}

export const jsonError = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function authorizeFlashcards(
  req: Request,
  {
    write = false,
    routeKey,
    limit,
    section = "flashcards",
  }: { write?: boolean; routeKey: string; limit?: number; section?: AdminSectionKey },
): Promise<DeckActor | Response> {
  const auth = await authorizeAdminApi(req, {
    section,
    rateLimit: { routeKey: `admin-flashcards-${routeKey}`, ...(limit ? { limit } : {}) },
  });
  if (auth instanceof Response) return auth;
  if (write) {
    const csrfError = enforceSameOrigin(req);
    if (csrfError) return csrfError;
  }
  return deckActor(auth);
}

/** Authorize, validate the body, run, and turn expected failures into messages. */
export async function handleDeckWrite<T extends z.ZodType>(
  req: Request,
  options: {
    routeKey: string;
    section?: AdminSectionKey;
    schema: T;
    run: (input: z.infer<T>, actor: DeckActor) => Promise<unknown>;
    /** Whether this can change what students see. */
    affectsLive?: boolean;
    status?: number;
  },
): Promise<Response> {
  const actor = await authorizeFlashcards(req, {
    write: true,
    routeKey: options.routeKey,
    section: options.section,
  });
  if (actor instanceof Response) return actor;

  const body: unknown = await req.json().catch(() => ({}));
  const parsed = options.schema.safeParse(body);
  if (!parsed.success) return jsonError(flashcardIssue(parsed.error));

  try {
    const result = await options.run(parsed.data, actor);
    // At once, so nobody is given a card with a mistake that was just taken out.
    if (options.affectsLive) expireDataTags(FLASHCARDS_TAG);
    return NextResponse.json(result ?? { ok: true }, { status: options.status ?? 200 });
  } catch (error) {
    return flashcardErrorResponse(error);
  }
}

export function flashcardErrorResponse(error: unknown): Response {
  if (error instanceof FlashcardError) {
    return NextResponse.json(
      { error: error.message, ...(error.code ? { code: error.code } : {}) },
      { status: error.status },
    );
  }
  console.error("Flashcards error:", error);
  return jsonError("Something went wrong", 500);
}
