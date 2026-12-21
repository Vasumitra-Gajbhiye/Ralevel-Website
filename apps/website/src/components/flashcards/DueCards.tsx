import { plural } from "@/lib/flashcards/browse";
import { countDue } from "@/lib/flashcards/progress";
import { getAuthSession } from "@/lib/getAuthSession";
import Link from "next/link";

/** "24 cards due for review Start", or nothing. */
export default async function DueCards() {
  const due = await getDue();
  if (due === 0) return null;
  return (
    <p className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-cyan-200 bg-cyan-50 p-5 text-slate-800">
      {plural(due, "card")} due for review{" "}
      <Link
        href="/flashcards/review"
        className="shrink-0 rounded-xl bg-sky-700 px-4 py-3 text-sm font-medium text-white hover:bg-sky-800"
      >
        Review now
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
