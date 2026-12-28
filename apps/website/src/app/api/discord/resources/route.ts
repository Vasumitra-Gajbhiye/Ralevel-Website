import { listResourceSubjects, prepareAddition } from "@/lib/data/admin/discord-resource-additions";
import { discordActorSchema, refuseUnlessBot, runBotWrite } from "@/lib/discord/resourceRoute";
import { CMS_SECTIONS } from "@/lib/resource-cms/diff";
import { NextResponse } from "next/server";
import { z } from "zod";

const prepareSchema = z.object({
  slug: z.string().min(1).max(100),
  section: z.enum(CMS_SECTIONS),
  values: z.record(z.string(), z.string().max(2000)),
  actor: discordActorSchema,
});

/** Subjects for the command's autocomplete. Called by the bot only. */
export async function GET(req: Request) {
  const refused = refuseUnlessBot(req);
  if (refused) return refused;
  return NextResponse.json({ subjects: await listResourceSubjects() });
}

/** Checks a resource and returns the preview. Nothing is live yet. */
export async function POST(req: Request) {
  return runBotWrite(req, prepareSchema, prepareAddition);
}
