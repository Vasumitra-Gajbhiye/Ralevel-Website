import DueCards from "@/components/flashcards/DueCards";
import SubjectPicker from "@/components/flashcards/SubjectPicker";
import { getFlashcardSubjects } from "@/lib/flashcards/public";
import type { Metadata } from "next";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Flashcards | r/alevel",
  description: "Free A Level flashcards by subject, made and checked by the r/alevel team.",
};

export default async function FlashcardsPage() {
  await connection();
  const subjects = await getFlashcardSubjects();

  return (
    <div className="flex min-h-[70lvh] flex-col items-center px-5 pb-24 sm:px-8 lg:px-12">
      <h1 className="mb-12 mt-32 text-center text-4xl font-bold sm:text-5xl md:text-6xl">
        Flashcards
      </h1>
      <DueCards />
      {subjects.length > 0 ? (
        <SubjectPicker subjects={subjects} />
      ) : (
        <p className="text-slate-500">No decks yet. Check back soon.</p>
      )}
    </div>
  );
}
