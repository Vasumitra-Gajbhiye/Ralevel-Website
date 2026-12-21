import { cachedQuery } from "@/lib/data-cache";
import connectDB from "@/lib/mongodb";
import {
  formatBoardLabel,
  formatLevelLabel,
  formatSubjectLabel,
} from "@/lib/curriculum-labels";
import { topicPath } from "@/lib/curriculum-routes";
import { FLASHCARDS_TAG } from "@/lib/flashcards/types";
import type { StudySubject, StudyCatalogue } from "@/lib/study-catalogue";
import resources2Data from "@/models/resources2Data";
import Topic from "@/models/Topic";
import FlashcardDeck from "@/models/flashcardDeck";

type SubjectRow = Pick<StudySubject, "subject" | "slug" | "notes"> & {
  syllabus?: { title: string; board: string }[];
  pastPapers?: { board: string; year: number | string }[];
};

// Project only public fields. Keep URLs, CMS drafts and lesson bodies out of the search bundle.
export function getStudySubjects() {
  return cachedQuery(
    ["study", "subjects-v2"],
    async () => {
      await connectDB();
      const rows = await resources2Data.aggregate<SubjectRow>([
        { $match: { subject: { $type: "string" }, slug: { $type: "string" } } },
        {
          $project: {
            _id: 0,
            slug: 1,
            subject: 1,
            notes: { $size: { $ifNull: ["$notes", []] } },
            "syllabus.title": 1,
            "syllabus.board": 1,
            "pastPapers.board": 1,
            "pastPapers.year": 1,
          },
        },
        { $sort: { subject: 1 } },
      ]);
      return rows.map(
        ({
          subject,
          slug,
          notes,
          syllabus = [],
          pastPapers = [],
        }): StudySubject => ({
          subject,
          slug,
          notes,
          codes: [
            ...new Set(
              syllabus.flatMap(
                (s) =>
                  s.title
                    ?.match(/\b(?!20[0-9]{2}\b)(?:\d{4}|[A-Z0-9]{3,6})\b/g)
                    ?.filter((code) => /\d/.test(code)) ?? [],
              ),
            ),
          ],
          boards: [...new Set(syllabus.map((s) => s.board).filter(Boolean))],
          papers: pastPapers.map((p) => ({
            board: p.board,
            year: String(p.year),
          })),
        }),
      );
    },
    { revalidate: 3600, tags: ["resources"] },
  );
}

type TopicRow = {
  title: string;
  board: string;
  level: string;
  subject: string;
  code: string;
  chapterSlug: string;
  chapterTitle: string;
  slug: string;
};
export function getStudyTopics() {
  return cachedQuery(
    ["study", "topics"],
    async () => {
      await connectDB();
      const topics = await Topic.find(
        { published: true },
        {
          _id: 0,
          title: 1,
          board: 1,
          level: 1,
          subject: 1,
          code: 1,
          chapterTitle: 1,
          chapterSlug: 1,
          slug: 1,
        },
      )
        .sort({ subject: 1, chapter: 1, topicId: 1 })
        .lean<TopicRow[]>();
      return topics.map((t) => ({
        title: t.title,
        detail: [
          formatSubjectLabel(t.subject),
          formatBoardLabel(t.board),
          formatLevelLabel(t.level),
          t.code,
        ].join(" · "),
        href: topicPath(
          t.board,
          t.level,
          t.subject,
          t.code,
          t.chapterSlug,
          t.slug,
        ),
        keywords: "Notes " + t.chapterTitle,
      }));
    },
    { revalidate: 3600, tags: ["curriculum"] },
  );
}

type DeckRow = {
  subject: string;
  slug: string;
  live: { title: string; topic?: string; level?: string; board?: string };
};
export function getStudyDecks() {
  return cachedQuery(
    ["study", "decks"],
    async () => {
      await connectDB();
      const rows = await FlashcardDeck.find(
        { live: { $ne: null } },
        {
          _id: 0,
          subject: 1,
          slug: 1,
          "live.title": 1,
          "live.topic": 1,
          "live.level": 1,
          "live.board": 1,
        },
      )
        .sort({ "live.title": 1 })
        .lean<DeckRow[]>();
      return rows.map(({ live, subject, slug }) => ({
        title: live.title,
        detail: [
          formatSubjectLabel(subject),
          "Flashcards",
          live.board,
          live.level,
        ]
          .filter(Boolean)
          .join(" · "),
        keywords: live.topic ?? "",
        href: "/flashcards/" + subject + "/" + slug,
      }));
    },
    { revalidate: 3600, tags: [FLASHCARDS_TAG] },
  );
}

export async function getStudyCatalogue(): Promise<StudyCatalogue> {
  const [subjects, topics, decks] = await Promise.all([
    getStudySubjects(),
    getStudyTopics(),
    getStudyDecks(),
  ]);
  return { subjects, topics, decks };
}
