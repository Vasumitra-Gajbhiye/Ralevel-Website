import { publishAddition, undoAddition } from "@/lib/data/admin/discord-resource-additions";
import { revalidateDataTags } from "@/lib/data-cache";
import { discordActorSchema, runBotWrite } from "@/lib/discord/resourceRoute";
import { NextResponse } from "next/server";
import { z } from "zod";

const actions = new Map([
  ["publish", publishAddition],
  ["undo", undoAddition],
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; action: string }> },
) {
  const { id, action } = await context.params;
  const run = actions.get(action);
  if (!run) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return runBotWrite(req, z.object({ actor: discordActorSchema }), async ({ actor }) => {
    const result = await run(id, actor);
    revalidateDataTags("resources", `resource:${result.slug}`);
    return result;
  });
}
