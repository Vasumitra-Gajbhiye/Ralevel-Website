import { pauseSchema } from "@/lib/flashcards/agent/plans";
import { setPaused } from "@/lib/flashcards/agent/runs";
import { handleDeckWrite } from "@/lib/flashcards/api";

/** Pause or resume every Duet run. */
export async function POST(req: Request) {
  return handleDeckWrite(req, {
    routeKey: "pause",
    section: "flashcard-duet",
    schema: pauseSchema,
    run: ({ paused }, actor) => setPaused(paused, actor.name),
  });
}
