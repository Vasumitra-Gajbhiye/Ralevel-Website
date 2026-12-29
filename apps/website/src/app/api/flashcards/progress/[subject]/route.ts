import { getSubjectCardIds, getSubjectDecks } from "@/lib/flashcards/public";
import { getSubjectProgress } from "@/lib/flashcards/stats";
import { getAuthSession } from "@/lib/getAuthSession";
import { personalJson } from "@/lib/personal";

export const dynamic = "force-dynamic";

/** The signed-in student's started decks in one subject, by deck slug. */
export async function GET(_req: Request, { params }: { params: Promise<{ subject: string }> }) {
  try {
    const session = await getAuthSession();
    if (!session) return personalJson({ error: "Sign in first" }, 401);
    const { subject } = await params;
    if (!(await getSubjectDecks(subject))) return personalJson({ error: "Not found" }, 404);
    return personalJson(await getSubjectProgress(session.userData.id, await getSubjectCardIds(subject)));
  } catch (error) {
    console.error("Loading subject progress failed:", error);
    return personalJson({ error: "Something went wrong" }, 500);
  }
}
