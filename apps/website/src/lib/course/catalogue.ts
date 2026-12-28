import "server-only";

// Public course reads shared by the Notes directory, search, course pages and
// Dashboard. Every list starts from published Topic records. A verified
// edition replaces the plain listing only while its pilot is on.

import { cachedList } from "@/lib/cached-list";
import { cachedQuery } from "@/lib/data-cache";
import { formatBoardLabel, formatLevelLabel, formatSubjectLabel } from "@/lib/curriculum-labels";
import { subjectPath } from "@/lib/curriculum-routes";
import connectDB from "@/lib/mongodb";
import type { StudyLink } from "@/lib/study-catalogue";
import subjectGuide from "@/models/subjectGuide";
import Topic from "@/models/Topic";
import type { AddressOptions } from "./address-options";
import { COURSE_REVALIDATE, LEGACY_TAG } from "./cache";
import { normalizeBoard, normalizeLevel, sortBySyllabusId, yearsLabel } from "./ids";
import { liveCourse, type LiveCourse } from "./content/live";
import { lessonPages } from "./lessons/pages";
import { pilotEntry } from "./pilot";
import { summaries } from "./practice/bank";
import { setupHref } from "./practice/urls";
import { COURSE_ENTRIES, defaultEntry, entryForUrl, type CourseEntry } from "./registry";
import type { SavedLesson } from "./saved";
import { getCourseTree, getLesson } from "./server";
import { courseUrl, lessonUrl } from "./urls";
import {
  courseId,
  editionView,
  publishedLessons,
  publishedView,
  viewChapters,
  type AnchoredSections,
  type CourseSummary,
  type CourseView,
} from "./view";

export type PublishedTopic = {
  title: string;
  board: string;
  level: string;
  subject: string;
  code: string;
  topicId: string;
  chapterSlug: string;
  chapterTitle: string;
  slug: string;
};

/** Every published topic in syllabus order, without bodies. */
export function getPublishedTopics(): Promise<PublishedTopic[]> {
  return cachedList(
    ["course", "published-topics"],
    async () => {
      await connectDB();
      const rows = await Topic.find({ published: true })
        .select("title board level subject code topicId chapterSlug chapterTitle slug -_id")
        .lean<PublishedTopic[]>();
      return sortBySyllabusId(rows, (row) => row.topicId).sort(
        (a, b) => a.subject.localeCompare(b.subject) || a.code.localeCompare(b.code),
      );
    },
    { revalidate: COURSE_REVALIDATE, tags: [LEGACY_TAG] },
  );
}

/**
 * Leaves out a course with reviewed lessons, for `generateStaticParams`. A page
 * made by the build is shown again whenever the site restarts, and could bring
 * back something hidden since. These are made on their first visit instead.
 */
export const withoutReviewed = <T extends { board: string; subject: string; subjectCode: string }>(paths: readonly T[]) =>
  paths.filter((path) => !pilotEntry({ ...path, code: path.subjectCode }));

export async function getCourses(): Promise<CourseSummary[]> {
  const courses = new Map<string, CourseSummary>();
  for (const { board, level, subject, code } of await getPublishedTopics()) {
    const key = [board, level, subject, code].join("/");
    const known = courses.get(key);
    if (known) {
      known.lessons++;
      continue;
    }
    const entry = pilotEntry({ board, subject, code });
    courses.set(key, {
      id: courseId({ board, subject, code }),
      board,
      level,
      subject,
      code,
      title: `${formatSubjectLabel(subject)} ${code}`,
      boardLabel: formatBoardLabel(board),
      levelLabel: formatLevelLabel(level),
      lessons: 1,
      href: subjectPath(board, level, subject, code),
      fullHref: entry && courseUrl(entry, { pathway: "full" }),
      years: entry?.edition.years ?? null,
    });
  }
  return [...courses.values()];
}

/* ------------------------------ Course pages ------------------------------ */

/** Sections that really exist: in a structured lesson, or as headings in the older notes. */
async function anchoredSections(entry: CourseEntry): Promise<AnchoredSections> {
  const live = await liveCourse(entry);
  const written = live.lessons;
  const lessons = await Promise.all(
    live.associations.lessons.map((plan) => getLesson(entry.edition.key, plan.topicId)),
  );
  return Object.fromEntries(
    lessons.flatMap((read) =>
      read?.body
        ? [[
            read.lesson.topicId,
            read.lesson.sections
              .filter((section) => {
                const revision = written.find((l) => l.topicId === read.lesson.topicId);
                return revision
                  ? revision.sections.some((s) => s.id === section.id)
                  : section.legacyHeadings.length > 0;
              })
              .map(({ id, title }) => ({ id, title })),
          ]]
        : [],
    ),
  );
}

export type CourseRoute = { board: string; level: string; subject: string; subjectCode: string };

export type CourseRead =
  | { kind: "course"; view: CourseView; entry: CourseEntry | null; explicitEdition: boolean }
  /** `?syllabus=` names an edition this site doesn't have. Never guess another. */
  | { kind: "unknown-edition"; title: string; defaultHref: string }
  | { kind: "redirect"; href: string }
  | null;

/**
 * Resolves a course URL. `syllabus` is the exam years its address named, if any,
 * and means something only while a verified edition is active.
 */
export async function readCourse(route: CourseRoute, { syllabus }: AddressOptions = {}): Promise<CourseRead> {
  const { board, level, subject, subjectCode: code } = route;
  const active = pilotEntry({ board, subject, code });
  if (!active) {
    const rows = (await getPublishedTopics()).filter(
      (t) => t.board === board && t.level === level && t.subject === subject && t.code === code,
    );
    if (!rows.length) return null;
    const href = subjectPath(board, level, subject, code);
    return {
      kind: "course",
      view: publishedView({ board, level, subject, code, href }, rows),
      entry: null,
      explicitEdition: false,
    };
  }

  const entry = entryForUrl(
    { board: active.edition.board, subject, code },
    syllabus,
  );
  const meaning = normalizeLevel(level);
  if (!meaning) return null;
  const pathway = meaning.kind === "pathway" ? "full" : "as";
  if (!entry) {
    return {
      kind: "unknown-edition",
      title: `${formatSubjectLabel(subject)} ${code}`,
      defaultHref: courseUrl(active, { pathway })!,
    };
  }
  const explicitEdition = syllabus !== undefined;
  const canonical = courseUrl(entry, { explicitEdition, pathway })!;
  // The additional content lives inside the full course.
  if (meaning.kind === "stage" && meaning.stage === "a2") {
    return { kind: "redirect", href: `${courseUrl(entry, { explicitEdition, pathway: "full" })}#additional` };
  }
  if (canonical.split("?")[0] !== subjectPath(board, level, subject, code)) {
    return { kind: "redirect", href: canonical };
  }
  const [tree, anchored, live] = await Promise.all([
    getCourseTree(entry.edition.key, pathway),
    anchoredSections(entry),
    liveCourse(entry),
  ]);
  const interactive = live.lessons.map((lesson) => lesson.topicId);
  return { kind: "course", view: editionView(live, tree, anchored, { explicitEdition, interactive }), entry, explicitEdition };
}

/** Lessons with named sections, for resolving saved sections. Pilot editions only. */
export async function getSavedLessons(): Promise<SavedLesson[]> {
  const entries = new Map<string, CourseEntry>();
  for (const course of await getCourses()) {
    const entry = pilotEntry(course);
    if (entry) entries.set(entry.edition.key, entry);
  }
  const lessons = await Promise.all(
    [...entries.values()].map(async (entry) => {
      const [anchored, live] = await Promise.all([anchoredSections(entry), liveCourse(entry)]);
      const found = await Promise.all(
        Object.entries(anchored).map(async ([topicId, sections]): Promise<SavedLesson[]> => {
          const href = lessonUrl(entry, topicId);
          const title = (await getLesson(entry.edition.key, topicId))?.lesson.title;
          if (!href || !title || !sections.length) return [];
          const revision = live.lessons.find((l) => l.topicId === topicId);
          const pages = revision ? lessonPages(revision, sections) : [];
          return [
            {
              course: entry.edition.key,
              topicId,
              title: `${topicId} ${title}`,
              subject: entry.edition.subject,
              href,
              sections: {
                ...Object.fromEntries(pages.map(({ id, title }) => [id, { title, href: lessonUrl(entry, topicId, { page: id })! }])),
                ...Object.fromEntries(
                  sections.flatMap(({ id, title }) => {
                    const sectionHref = lessonUrl(live, topicId, { section: id });
                    return sectionHref ? [[id, { title, href: sectionHref }]] : [];
                  }),
                ),
              },
            },
          ];
        }),
      );
      return found.flat();
    }),
  );
  return lessons.flat();
}

/** One published lesson, in syllabus order. */
export type CourseLesson = { course: string; topicId: string; title: string; subject: string; href: string };

/**
 * The AS lessons of the verified editions that the dashboard counts and offers next. Pilot editions only.
 * Lessons written for the edition when there are any, otherwise every published lesson.
 */
export async function getCourseLessons(): Promise<CourseLesson[]> {
  const lists = await Promise.all(
    COURSE_ENTRIES.filter((entry) => entry.isDefault && pilotEntry(entry.edition) === entry).map(async (entry) => {
      const { key, subject } = entry.edition;
      const [tree, live] = await Promise.all([getCourseTree(key, "as"), liveCourse(entry)]);
      const view = editionView(entry, tree, {}, { interactive: live.lessons.map((lesson) => lesson.topicId) });
      const topics = viewChapters(view).flatMap((chapter) => chapter.topics);
      // While the course has lessons written for it, those are what comes next and what is counted.
      // Older notes stay on the course page, where they are named as such.
      const written = topics.filter((topic) => topic.interactive);
      return publishedLessons(written.length ? written : topics).map(({ id, title, href }) => ({
        course: key,
        topicId: id,
        title: `${id} ${title}`,
        subject,
        href,
      }));
    }),
  );
  return lists.flat();
}

export type RevisionCourse = {
  id: string;
  title: string;
  detail: string;
  /** Only chapters with something to revise from, in syllabus order. */
  chapters: { id: string; title: string; topics: { id: string; title: string; href: string; sections: string[] }[] }[];
};

/** Every topic with revision notes, by course. Only a lesson written for its course has them. Pilot editions only. */
export async function getRevisionNotes(): Promise<RevisionCourse[]> {
  const courses = await Promise.all(
    COURSE_ENTRIES.filter((entry) => entry.isDefault && pilotEntry(entry.edition) === entry).map(async (entry) => {
      const { key, board, subject, code, years } = entry.edition;
      const [tree, live] = await Promise.all([getCourseTree(key, "as"), liveCourse(entry)]);
      const chapters = viewChapters(editionView(entry, tree)).flatMap(({ id, title, topics }) => {
        const own = publishedLessons(topics).flatMap((topic) => {
          const lesson = live.lessons.find((l) => l.topicId === topic.id);
          const plan = live.associations.lessons.find((l) => l.topicId === topic.id);
          const href = lessonUrl(entry, topic.id, { view: "quick" });
          if (!lesson || !plan || !href) return [];
          const sections = plan.sections.filter((s) => lesson.sections.some((x) => x.id === s.id)).map((s) => s.title);
          return [{ id: topic.id, title: topic.title, href, sections }];
        });
        return own.length ? [{ id, title, topics: own }] : [];
      });
      return {
        id: courseId({ board, subject, code }),
        title: `${formatSubjectLabel(subject)} ${code}`,
        detail: [formatBoardLabel(board), "AS Level", `Exams in ${yearsLabel(years)}`].join(" · "),
        chapters,
      };
    }),
  );
  return courses.filter((course) => course.chapters.length);
}

export type ChapterGuide = {
  introduction: string;
  keyConcepts: { title: string; description: string }[];
  commonMistakes: { mistakeTitle: string; explanation: string }[];
  examinerTips: string[];
  chapterSummary: string;
};

type GuideDoc = { board?: string; subjectName?: string; chapters?: (Partial<ChapterGuide> & { slug?: string })[] };

/**
 * The older chapter guide. Some codes have two documents, so take the
 * fullest copy for the same board and subject.
 */
export function getChapterGuide(course: { board: string; subject: string; code: string }, chapter: { id: string; slug: string }) {
  const entry = defaultEntry({ ...course, board: course.board as CourseEntry["edition"]["board"] });
  const slug = entry?.associations.chapterGuideSlugs[chapter.id] ?? chapter.slug;
  return cachedQuery(
    ["course", "chapter-guide", course.board, course.subject, course.code, slug],
    async (): Promise<ChapterGuide | null> => {
      await connectDB();
      const docs = await subjectGuide
        .find({ examCode: course.code, "chapters.slug": slug }, { board: 1, subjectName: 1, "chapters.$": 1 })
        .sort({ _id: 1 })
        .lean<GuideDoc[]>();
      const guides = docs
        .filter((doc) => !doc.board || normalizeBoard(doc.board) === course.board)
        .filter((doc) => !doc.subjectName || doc.subjectName.toLowerCase() === formatSubjectLabel(course.subject).toLowerCase())
        .flatMap((doc) => doc.chapters ?? [])
        .map((c) => ({
          introduction: c.introduction?.trim() ?? "",
          keyConcepts: (c.keyConcepts ?? []).map(({ title, description }) => ({ title, description })),
          commonMistakes: (c.commonMistakes ?? []).map(({ mistakeTitle, explanation }) => ({ mistakeTitle, explanation })),
          examinerTips: [...(c.examinerTips ?? [])],
          chapterSummary: c.chapterSummary?.trim() ?? "",
        }));
      const size = (guide: ChapterGuide) => JSON.stringify(guide).length;
      return guides.sort((a, b) => size(b) - size(a))[0] ?? null;
    },
    { revalidate: 86400, tags: ["curriculum"] },
  );
}

/* --------------------------------- Search --------------------------------- */

/** Courses, lessons and named lesson sections for the search index. */
export async function getCourseLinks(): Promise<{ courses: StudyLink[]; topics: StudyLink[]; sections: StudyLink[] }> {
  const [courses, topics] = await Promise.all([getCourses(), getPublishedTopics()]);
  const where = (t: PublishedTopic) =>
    [`${formatSubjectLabel(t.subject)} ${t.code}`, formatBoardLabel(t.board), formatLevelLabel(t.level)].join(" · ");
  const sections = await Promise.all(
    courses.map(async (course) => {
      const entry = pilotEntry(course);
      return entry ? sectionLinks(entry) : [];
    }),
  );
  return {
    courses: courses.map((c) => ({
      kind: "course",
      ref: c.code,
      subject: c.subject,
      title: c.title,
      detail: ["Course", c.boardLabel, c.levelLabel].join(" · "),
      href: c.href,
      keywords: "Revision notes lessons",
    })),
    topics: topics.map((t) => ({
      kind: "lesson",
      ref: t.topicId,
      title: t.title,
      detail: [`Lesson ${t.topicId}`, where(t)].join(" · "),
      href: `${subjectPath(t.board, t.level, t.subject, t.code)}/${t.chapterSlug}/${t.slug}`,
      keywords: "Notes " + t.chapterTitle,
    })),
    sections: sections.flat(),
  };
}

async function sectionLinks(entry: CourseEntry): Promise<StudyLink[]> {
  const { subject, code, board, key } = entry.edition;
  const anchored = await anchoredSections(entry);
  const live = await liveCourse(entry);
  const links = await Promise.all(
    live.associations.lessons.map(async (plan) => {
      const lesson = (await getLesson(key, plan.topicId))?.lesson;
      return (lesson?.sections ?? [])
        .filter((section) => anchored[plan.topicId]?.some((s) => s.id === section.id))
        .map((section) => ({ section, planned: plan.sections.find((s) => s.id === section.id) }))
        .map(({ section, planned }): StudyLink => ({
          kind: "section",
          title: section.title,
          ...(planned?.purpose && { purpose: planned.purpose }),
          detail: [`In ${plan.topicId} ${lesson!.title}`, `${formatSubjectLabel(subject)} ${code}`, formatBoardLabel(board), "AS Level"].join(" · "),
          href: lessonUrl(live, plan.topicId, { section: section.id })!,
          keywords: [
            ...section.points.flatMap((point) => [point.id, point.summary]),
            ...(planned?.searchTerms ?? []),
          ].join(" "),
        }));
    }),
  );
  return [...links.flat(), ...practiceLinks(live)];
}

/** "2.1 practice", "9702 questions" and "Physics questions" open practice with the topic chosen. */
function practiceLinks(entry: LiveCourse): StudyLink[] {
  const { subject, code, board, chapters, key } = entry.edition;
  return chapters
    .flatMap((chapter) => chapter.topics)
    .filter((topic) => summaries(entry, [topic.id]).length)
    .map((topic) => ({
      kind: "practice",
      title: `${topic.title} questions`,
      detail: [`Practice ${topic.id}`, `${formatSubjectLabel(subject)} ${code}`, formatBoardLabel(board), "AS Level"].join(" · "),
      href: setupHref({ course: key, topics: [topic.id] }),
      keywords: "practise quiz multiple choice calculations",
    }));
}
