import StudyAllLink from "@/components/flashcards/StudyAllLink";
import { progressLine } from "@/lib/flashcards/browse";
import { getDeckProgress, type DeckProgress as Progress } from "@/lib/flashcards/stats";
import type { LiveDeck } from "@/lib/flashcards/types";
import { getAuthSession } from "@/lib/getAuthSession";
import Link from "next/link";

/** Study (or Continue) and Study all. Also the fallback while progress loads. */
export function StudyButtons({ href, started = false }: { href: string; started?: boolean }) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3 sm:gap-6">
      <Link
        href={`${href}/study`}
        className="inline-flex h-12 items-center rounded-xl bg-sky-700 px-7 font-semibold text-white transition hover:bg-sky-800"
      >
        {started ? "Continue" : "Study"}
      </Link>
      <StudyAllLink href={`${href}/study?all=1`} />
    </div>
  );
}

/** The signed-in student's progress in this deck, with the study buttons. */
export default async function DeckProgress({
  deck,
  href,
}: {
  deck: Pick<LiveDeck, "id" | "cards">;
  href: string;
}) {
  const progress = await load(deck);
  return (
    <>
      {progress?.started && (
        <p className="mt-4 text-sm font-medium text-slate-700">{progressLine(progress)}</p>
      )}
      <StudyButtons href={href} started={progress?.started} />
    </>
  );
}

async function load(deck: Pick<LiveDeck, "id" | "cards">): Promise<Progress | null> {
  try {
    const session = await getAuthSession();
    return session ? await getDeckProgress(session.userData.id, deck) : null;
  } catch (error) {
    // The deck should still open.
    console.error("Loading deck progress failed:", error);
    return null;
  }
}
