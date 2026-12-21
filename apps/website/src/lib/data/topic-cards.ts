import { sortBySyllabusId } from "@/lib/course/ids";
import { cachedQuery } from "@/lib/data-cache";
import connectDB from "@/lib/mongodb";
import Topic from "@/models/Topic";

export type TopicCardCount = {
  title: string;
  slug: string;
  topicId: string;
  cards: number;
};

/**
 * Published topics in a chapter that carry legacy flashcards, with the real
 * card count. Only counts leave the database, never the card bodies.
 */
export async function getChapterCardTopics(
  board: string,
  level: string,
  subject: string,
  subjectCode: string,
  chapter: string,
) {
  return cachedQuery(
    ["curriculum", "chapter-cards", board, level, subject, subjectCode, chapter],
    async () => {
      await connectDB();
      const rows = await Topic.aggregate<TopicCardCount>([
        {
          $match: {
            board,
            level,
            subject,
            code: String(subjectCode),
            chapterSlug: chapter,
            published: true,
          },
        },
        {
          $project: {
            _id: 0,
            title: 1,
            slug: 1,
            topicId: 1,
            cards: {
              $size: {
                $cond: [{ $isArray: "$flashcards.cards" }, "$flashcards.cards", []],
              },
            },
          },
        },
        { $match: { cards: { $gt: 0 } } },
      ]);
      return sortBySyllabusId(rows, (row) => row.topicId);
    },
    { revalidate: 86400, tags: ["curriculum"] },
  );
}
