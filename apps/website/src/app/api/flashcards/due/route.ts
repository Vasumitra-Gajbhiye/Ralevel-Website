import { countDue } from "@/lib/flashcards/progress";
import { getAuthSession } from "@/lib/getAuthSession";
import { personalJson } from "@/lib/personal";

export const dynamic = "force-dynamic";

/** How many of the signed-in student's cards are due. */
export async function GET() {
  try {
    const session = await getAuthSession();
    if (!session) return personalJson({ error: "Sign in first" }, 401);
    return personalJson({ due: await countDue(session.userData.id) });
  } catch (error) {
    console.error("Counting due flashcards failed:", error);
    return personalJson({ error: "Something went wrong" }, 500);
  }
}
