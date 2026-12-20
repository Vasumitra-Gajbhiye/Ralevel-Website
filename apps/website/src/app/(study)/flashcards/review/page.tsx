import { EndPage } from "@/components/flashcards/EndScreen";
import StudyScreen from "@/components/flashcards/StudyScreen";
import { getReviewCards } from "@/lib/flashcards/progress";
import { getAuthSession } from "@/lib/getAuthSession";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Review flashcards | r/alevel",
  robots: { index: false },
};

const EXIT = { href: "/flashcards", label: "Back to flashcards" };

/** Due cards from every deck the student has studied. */
export default async function ReviewPage() {
  const session = await getAuthSession();
  if (!session) redirect("/sign-in?redirect_url=/flashcards/review");
  const cards = await getReviewCards(session.userData.id);
  if (cards.length === 0) {
    return <EndPage title="You're all caught up" detail="No cards are due for review." exit={EXIT} />;
  }
  return <StudyScreen title="Review" cards={cards} exit={EXIT} signedIn again={null} />;
}
