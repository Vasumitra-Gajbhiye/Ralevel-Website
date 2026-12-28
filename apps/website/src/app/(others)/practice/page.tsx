import PracticeSetup, { type SetupCourse } from "@/components/practice/PracticeSetup";
import { liveCourse } from "@/lib/course/content/live";
import { practiceEntries, summaries } from "@/lib/course/practice/bank";
import { readPracticeParams, type Params } from "@/lib/course/practice/request";
import { yearsLabel } from "@/lib/course/view";
import { lessonUrl } from "@/lib/course/urls";
import { formatBoardLabel, formatSubjectLabel } from "@/lib/curriculum-labels";
import { PiArrowRightBold } from "react-icons/pi";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

export const metadata = {
  title: "Practice | r/alevel",
  description: "Short sets of A Level questions with hints, feedback and worked solutions.",
  robots: { index: false },
};

const OTHERS = [
  { href: "/mcq-practice", title: "Quick quizzes", detail: "Multiple choice, by subject" },
  { href: "/theory-practice", title: "Written answers", detail: "Compare yours with a model answer" },
];

export default async function PracticePage({ searchParams }: { searchParams: Promise<Params> }) {
  const entries = practiceEntries();
  // Without reviewed questions the older quizzes are still the practice page.
  if (!entries.length) redirect("/mcq-practice");
  const request = readPracticeParams(await searchParams);
  if (!request) notFound();
  const { entry, explicitEdition } = request;
  const { edition } = entry;
  const live = await liveCourse(entry);
  const questions = summaries(live);
  const course: SetupCourse = {
    key: edition.key,
    title: `${formatSubjectLabel(edition.subject)} ${edition.code}`,
    detail: `${formatBoardLabel(edition.board)} · AS Level · ${yearsLabel(edition.years)} exams`,
    explicitEdition,
    topics: edition.chapters
      .flatMap((chapter) => chapter.topics)
      .filter((topic) => questions.some((q) => q.topicId === topic.id))
      .map((topic) => ({
        id: topic.id,
        title: topic.title,
        sections: (live.associations.lessons.find((l) => l.topicId === topic.id)?.sections ?? []).map(({ id, title }) => ({
          id,
          title,
        })),
        questions: questions.filter((q) => q.topicId === topic.id),
      })),
  };
  // A topic someone followed a link to, but that has no questions.
  const missing = request.topics
    .filter((id) => !course.topics.some((topic) => topic.id === id))
    .map((id) => ({
      id,
      title: edition.chapters.flatMap((c) => c.topics).find((t) => t.id === id)!.title,
      href: lessonUrl(live, id, { explicitEdition }),
    }));

  return (
    <div className="mx-auto w-full max-w-[46rem] px-5 pb-20 pt-8 text-slate-700 sm:px-6 sm:pt-10">
      <h1 className="study-title">Practice</h1>
      <p className="mt-2 text-slate-600">Short sets with hints, feedback and worked solutions.</p>
      <PracticeSetup course={course} missing={missing} initial={request.topics} />
      <section aria-labelledby="others" className="mt-14">
        <h2 id="others" className="study-section">
          Other subjects
        </h2>
        <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {OTHERS.map(({ href, title, detail }) => (
            <li key={href}>
              <Link href={href} className="group flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3 hover:bg-sky-50 sm:px-5">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-slate-900 group-hover:text-sky-700">{title}</span>
                  <span className="block text-sm text-slate-600">{detail}</span>
                </span>
                <PiArrowRightBold aria-hidden size={17} className="shrink-0 text-slate-400 group-hover:text-sky-700" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
