import StartCard from "@/components/course/StartCard";
import UnknownEdition from "@/components/course/UnknownEdition";
import SubjectBreadcrumb from "@/components/curriculum/SubjectBreadcrumb";
import type { AddressOptions } from "@/lib/course/address-options";
import { getChapterGuide, readCourse, withoutReviewed, type CourseRoute } from "@/lib/course/catalogue";
import { liveCourse } from "@/lib/course/content/live";
import { summaries } from "@/lib/course/practice/bank";
import { setupHref } from "@/lib/course/practice/urls";
import { chapterUrl, FULL_COURSE_LEVEL } from "@/lib/course/urls";
import { chapterInView, publishedLessons } from "@/lib/course/view";
import { getChapterPathsForStaticParams } from "@/lib/data/curriculum";
import { countChapterMcqs } from "@/lib/data/mcq";
import { getChapterCardTopics } from "@/lib/data/topic-cards";
import {
  PiArrowLeftBold,
  PiArrowRightBold,
  PiCaretDownBold,
  PiCaretRightBold,
} from "react-icons/pi";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";

export const revalidate = 86400;

export async function generateStaticParams() {
  return withoutReviewed(await getChapterPathsForStaticParams());
}

type Props = {
  params: Promise<CourseRoute & { chapter: string }>;
  /** From the page's twin under /learn/with. */
  options?: AddressOptions;
};

export async function generateMetadata({ params, options }: Props): Promise<Metadata> {
  const route = await params;
  const course = await readCourse(route, options);
  const found = course?.kind === "course" && chapterInView(course.view, route.chapter);
  if (!found) return { title: "Chapter not found | r/alevel", robots: { index: false } };
  const { chapter } = found;
  const title = `${chapter.title} · ${course.view.title} ${course.view.levelLabel} notes | r/alevel`;
  return {
    title,
    description: `${course.view.boardLabel} ${course.view.title} chapter ${chapter.id}: ${chapter.topics.map((t) => t.title).join(", ")}.`,
    alternates: { canonical: chapter.href! },
  };
}

export default async function ChapterPage({ params, options }: Props) {
  const route = await params;
  const { board, level, subject, subjectCode, chapter: slug } = route;
  const course = await readCourse(route, options);
  if (!course) notFound();
  if (course.kind === "unknown-edition") return <UnknownEdition {...course} />;
  if (course.kind === "redirect") notFound();

  const { view, entry, explicitEdition } = course;
  const found = chapterInView(view, slug);
  if (!found) notFound();
  const { chapter, previous, next } = found;
  // A chapter has one address, whichever level the student came from.
  if (entry && level === FULL_COURSE_LEVEL) redirect(chapterUrl(entry, chapter.id, { explicitEdition })!);

  const lessons = chapter.topics.filter((topic) => topic.href);
  const [guide, mcqs, cards] = await Promise.all([
    getChapterGuide({ board, subject, code: subjectCode }, { id: chapter.id, slug }),
    // This course has its own question sets instead.
    entry ? 0 : countChapterMcqs({ board, level, subject, subjectCode, chapter: slug }),
    entry ? [] : getChapterCardTopics(board, level, subject, subjectCode, slug),
  ]);
  // Topics here with their own reviewable questions.
  const live = entry && (await liveCourse(entry));
  const practised = live ? chapter.topics.map((t) => t.id).filter((id) => summaries(live, [id]).length) : [];
  // One written lesson: say what it is for, and invite the student in once.
  const only = lessons.length === 1 && lessons[0].interactive ? lessons[0] : null;
  const goal = only && live?.lessons.find((l) => l.topicId === only.id)?.opening;
  return (
    <div className="study-wrap pb-20 pt-6 text-slate-900 sm:pt-8">
      <SubjectBreadcrumb {...route} chapter={undefined} subjectHref={view.href} currentPage={chapter.title} />
      <div className="max-w-3xl">
        <p className="mt-5 text-sm font-medium text-sky-700">Chapter {chapter.id}</p>
        <h1 className="study-title mt-1">{chapter.title}</h1>
        {guide?.introduction && <p className="mt-3 leading-relaxed text-slate-600">{guide.introduction}</p>}
        {goal && (
          <p className="mt-3 leading-relaxed text-slate-600">
            <strong className="font-semibold text-slate-900">By the end you can answer this.</strong> {goal}
          </p>
        )}

        <div className="mt-7">
          <StartCard courseId={view.id} lessons={publishedLessons(chapter.topics)} />
        </div>

        <section aria-labelledby="lessons" className="mt-9">
          <h2 id="lessons" className="study-section mb-3">
            {only ? "Sections" : lessons.length === 1 ? "In this lesson" : "Lessons"}
          </h2>
          <ol className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            {lessons.map((topic) => (
              <li key={topic.id} className="p-2">
                {/* The button above already opens the only lesson. */}
                {!only && (
                  <Link
                    href={topic.href!}
                    className="group flex min-h-12 items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-sky-50"
                  >
                    <span className="w-9 shrink-0 text-sm tabular-nums text-sky-700">{topic.id}</span>
                    <span className="min-w-0 flex-1 break-words font-medium group-hover:text-sky-700">{topic.title}</span>
                    <PiCaretRightBold aria-hidden size={17} className="shrink-0 text-slate-400 group-hover:text-sky-700" />
                  </Link>
                )}
                {topic.sections.length > 0 && (
                  <ul className="pb-1">
                    {topic.sections.map((section) => (
                      <li key={section.href}>
                        <Link
                          href={section.href}
                          className={
                            "flex min-h-11 items-center rounded-xl py-2 pr-3 hover:bg-sky-50 hover:text-sky-700 " +
                            (only ? "justify-between gap-3 pl-3 font-medium text-slate-800" : "pl-[60px] text-sm text-slate-600")
                          }
                        >
                          {section.title}
                          {only && <PiCaretRightBold aria-hidden size={17} className="shrink-0 text-slate-400" />}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </section>

        {(mcqs > 0 || practised.length > 0 || cards.length > 0) && (
          <div className="mt-4 flex flex-wrap gap-x-6">
            {mcqs > 0 && (
              <PracticeLink href={`${chapter.href}/practice/topic-mcq-questions/set-1`}>
                Practise multiple choice questions
              </PracticeLink>
            )}
            {practised.length > 0 && (
              <PracticeLink href={setupHref({ course: entry!.edition.key, topics: practised, explicitEdition })}>
                Practice questions
              </PracticeLink>
            )}
            {cards.length > 0 && <PracticeLink href={`${chapter.href}/flashcards`}>Chapter flashcards</PracticeLink>}
          </div>
        )}

        {guide && (
          <div className="mt-10 space-y-3">
            {guide.keyConcepts.length > 0 && (
              <Fold title="Key ideas" count={guide.keyConcepts.length}>
                <dl className="divide-y divide-slate-100">
                  {guide.keyConcepts.map((concept) => (
                    <div key={concept.title} className="py-3">
                      <dt className="font-medium text-slate-900">{concept.title}</dt>
                      <dd className="mt-1 text-slate-600">{concept.description}</dd>
                    </div>
                  ))}
                </dl>
              </Fold>
            )}
            {guide.commonMistakes.length > 0 && (
              <Fold title="Common mistakes" count={guide.commonMistakes.length}>
                <dl className="divide-y divide-slate-100">
                  {guide.commonMistakes.map((mistake) => (
                    <div key={mistake.mistakeTitle} className="py-3">
                      <dt className="font-medium text-slate-900">{mistake.mistakeTitle}</dt>
                      <dd className="mt-1 text-slate-600">{mistake.explanation}</dd>
                    </div>
                  ))}
                </dl>
              </Fold>
            )}
            {guide.examinerTips.length > 0 && (
              <Fold title="Exam tips" count={guide.examinerTips.length}>
                <ul className="list-disc space-y-2 py-2 pl-5 text-slate-600 marker:text-cyan-500">
                  {guide.examinerTips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </Fold>
            )}
            {guide.chapterSummary && (
              <Fold title="Summary">
                <p className="py-2 leading-relaxed text-slate-600">{guide.chapterSummary}</p>
              </Fold>
            )}
          </div>
        )}

        {(previous || next) && (
          <nav
            aria-label="Chapters"
            className="mt-12 flex flex-wrap justify-between gap-x-6 border-t border-slate-200 pt-4 text-sm font-medium text-sky-700"
          >
            {previous ? (
              <Link href={previous.href!} className="flex min-h-11 items-center hover:underline">
                <PiArrowLeftBold aria-hidden size={14} className="mr-1 inline" />
                {previous.id} {previous.title}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={next.href!} className="ml-auto flex min-h-11 items-center hover:underline">
                {next.id} {next.title}
                <PiArrowRightBold aria-hidden size={14} className="ml-1 inline" />
              </Link>
            )}
          </nav>
        )}
      </div>
    </div>
  );
}

function PracticeLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-sky-700 hover:underline">
      {children}
      <PiCaretRightBold size={16} aria-hidden />
    </Link>
  );
}

function Fold({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <details className="group rounded-2xl border border-slate-200">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-5 font-semibold tracking-tight hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
        <h2>{title}</h2>
        {count !== undefined && <span className="text-sm font-normal text-slate-500">{count}</span>}
        <PiCaretDownBold
          aria-hidden
          size={18}
          className="ml-auto text-slate-400 group-open:rotate-180 motion-safe:transition-transform"
        />
      </summary>
      <div className="px-5 pb-4">{children}</div>
    </details>
  );
}
