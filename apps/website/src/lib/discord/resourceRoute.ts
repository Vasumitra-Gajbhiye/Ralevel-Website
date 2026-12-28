import { AdditionError } from "@/lib/data/admin/discord-resource-additions";
import { isBotRequest } from "@/lib/discord/botAuth";
import { enforceRateLimit } from "@/lib/rateLimit";
import { ChangeRequestError } from "@/lib/resource-cms/requests/errors";
import { NextResponse } from "next/server";
import { z } from "zod";

/** The bot has already checked this person's Discord roles. */
export const discordActorSchema = z.object({
  id: z.string().regex(/^\d{5,25}$/),
  username: z.string().trim().min(1).max(64),
});

export const refuseUnlessBot = (req: Request) =>
  isBotRequest(req) ? null : NextResponse.json({ error: "Unauthorized" }, { status: 401 });

/** Runs a write sent by the bot. Every failure becomes `{ error }`, ready to show in Discord. */
export async function runBotWrite<T extends z.ZodType<{ actor: { id: string } }>, R>(
  req: Request,
  schema: T,
  run: (data: z.infer<T>) => Promise<R>,
): Promise<Response> {
  const refused = refuseUnlessBot(req);
  if (refused) return refused;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "That request wasn't valid." }, { status: 400 });
  }

  const limited = await enforceRateLimit(
    req,
    "discord-resources",
    { limit: 30, windowSec: 60 },
    parsed.data.actor.id,
  );
  if (limited) return limited;

  try {
    return NextResponse.json(await run(parsed.data));
  } catch (error) {
    if (error instanceof AdditionError || error instanceof ChangeRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[discord-resources]", error);
    return NextResponse.json({ error: "Something went wrong on the website." }, { status: 500 });
  }
}
