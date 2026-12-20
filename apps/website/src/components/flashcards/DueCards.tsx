import { plural } from "@/lib/flashcards/browse";
import { countDue } from "@/lib/flashcards/progress";
import { getAuthSession } from "@/lib/getAuthSession";
import Link from "next/link";

/** "24 cards to review · Start", or nothing. */
export default async function DueCards() {
  const due = await getDue();
  if (due === 0) return null;
  return (
    <p className="mb-8 text-slate-600">
      {plural(due, "card")} to review ·{" "}
      <Link href="/flashcards/review" className="font-semibold text-blue-600 hover:underline">
        Start
      </Link>
    </p>
  );
}

async function getDue(): Promise<number> {
  try {
    const session = await getAuthSession();
    return session ? await countDue(session.userData.id) : 0;
  } catch (error) {
    // Browsing decks should still work.
    console.error("Counting due flashcards failed:", error);
    return 0;
  }
}
