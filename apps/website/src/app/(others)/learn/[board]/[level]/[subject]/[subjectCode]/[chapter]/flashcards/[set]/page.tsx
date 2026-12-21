import connectDB from "@/lib/mongodb";
import Topic from "@/models/Topic";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Flashcards from "./pageClient";

type Props = {
  params: Promise<{
    board: string;
    level: string;
    subject: string;
    subjectCode: string;
    chapter: string;
    set: string;
  }>;
};

type Card = { id: string; question: string; answer: string; hint?: string; tags?: string[] };
type SetDoc = { title: string; flashcards?: { cards?: Card[] } };

async function loadSet(params: Props["params"]) {
  const { board, level, subject, subjectCode, chapter, set } = await params;
  await connectDB();
  const doc = await Topic.findOne({
    board,
    level,
    subject,
    code: subjectCode,
    chapterSlug: chapter,
    slug: set,
    published: true,
  })
    .select("title flashcards.cards -_id")
    .lean<SetDoc>();
  const cards = (doc?.flashcards?.cards ?? []).map((c) => ({
    id: String(c.id),
    question: c.question,
    answer: c.answer,
    ...(c.hint ? { hint: c.hint } : {}),
    ...(c.tags?.length ? { tags: [...c.tags] } : {}),
  }));
  return doc && cards.length ? { title: doc.title, cards } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await loadSet(params);
  return {
    title: `Flashcards · ${found?.title ?? "Topic"} | r/alevel`,
    robots: { index: false, follow: true },
  };
}

export default async function FlashcardSet({ params }: Props) {
  const found = await loadSet(params);
  if (!found) notFound();
  return <Flashcards flashData={{ cards: found.cards }} title={found.title} />;
}
