import CourseExtras from "@/components/course/CourseExtras";
import CourseOutline from "@/components/course/CourseOutline";
import EditionPicker from "@/components/course/EditionPicker";
import StartCard from "@/components/course/StartCard";
import UnknownEdition from "@/components/course/UnknownEdition";
import SubjectBreadcrumb from "@/components/curriculum/SubjectBreadcrumb";
import MistakesLink from "@/components/practice/MistakesLink";
import type { AddressOptions } from "@/lib/course/address-options";
import { readCourse, withoutReviewed, type CourseRoute } from "@/lib/course/catalogue";
import { practiceEntry } from "@/lib/course/practice/bank";
import { publishedLessons, publishedLine, viewChapters, type CourseView } from "@/lib/course/view";
import { getSubjectPathsForStaticParams } from "@/lib/data/curriculum";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

export const revalidate = 86400;

export async function generateStaticParams() {
  return withoutReviewed(await getSubjectPathsForStaticParams());
}

type Props = {
  params: Promise<CourseRoute>;
  /** From the page's twin under /learn/with. Reading the query here would build this page for every visit. */
  options?: AddressOptions;
};

export async function generateMetadata({ params, options }: Props): Promise<Metadata> {
  const course = await readCourse(await params, options);
  if (course?.kind !== "course") return { title: "Course not found | r/alevel", robots: { index: false } };
  const { view } = course;
  const title = `${view.title} ${view.levelLabel} revision notes | r/alevel`;
  const description = `Free ${view.boardLabel} ${view.levelLabel} ${view.title} notes in syllabus order. ${view.lessons} lessons by chapter.`;
  return { title, description, alternates: { canonical: view.href }, openGraph: { title, description, url: view.href } };
}

export default async function CoursePage({ params, options }: Props) {
  const route = await params;
  const course = await readCourse(route, options);
  if (!course) notFound();
  if (course.kind === "redirect") redirect(course.href);
  if (course.kind === "unknown-edition") return <UnknownEdition {...course} />;

  const { view } = course;
  const { edition } = view;
  const topics = viewChapters(view).flatMap((c) => c.topics);
  // Lessons written for this edition come first. Older notes stay in the syllabus list below.
  const written = publishedLessons(topics.filter((t) => t.interactive));
  return (
    <div className="study-wrap pb-20 pt-6 text-slate-900 sm:pt-8">
      <SubjectBreadcrumb {...route} currentPage={view.title} />
      <div className="mb-7 mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="study-title">{view.title}</h1>
          <p className="mt-2 text-slate-600">
            {view.boardLabel} · {view.levelLabel}
          </p>
        </div>
        {edition && <EditionPicker courseId={view.id} edition={edition} />}
      </div>
      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {edition && written.length ? (
            <StartCard
              courseId={view.id}
              lessons={written}
              scope={[view.levelLabel, `Exams in ${edition.years}`, `${written.length} interactive topic${written.length === 1 ? "" : "s"}`]}
            />
          ) : (
            <StartCard courseId={view.id} lessons={publishedLessons(topics)} />
          )}
          {course.entry && practiceEntry(course.entry.edition.key) && (
            <MistakesLink course={course.entry.edition.key} className="mt-4" />
          )}
          <div className="mt-8">
            <CourseOutline courseId={view.id} stages={view.stages} />
          </div>
          <NotCovered view={view} />
          <p className="mt-4 text-sm text-slate-500">{publishedLine(view)}</p>
          {edition && <Practicals edition={edition} />}
        </div>
        <CourseExtras view={view} />
      </div>
    </div>
  );
}

/** Chapters with no lesson yet, named so students know they exist. */
function NotCovered({ view }: { view: CourseView }) {
  const stages = view.stages
    .map((stage) => ({ ...stage, missing: stage.chapters.filter((c) => !c.topics.some((topic) => topic.href)) }))
    .filter((stage) => stage.missing.length > 0);
  return stages.map(({ id, label, missing }) => (
    <section key={id} id={id === "a2" ? "additional" : undefined} className="mt-8">
      <h3 className="mb-2 text-sm font-semibold text-slate-600">{label}</h3>
      <div className="rounded-2xl border border-slate-200 p-5">
        <p className="text-slate-700">
          {missing.length === 1
            ? "We don’t have lessons for this chapter yet."
            : `We don’t have lessons for these ${missing.length} chapters yet.`}
        </p>
        <ol className="mt-3 grid gap-x-6 text-sm text-slate-600 sm:grid-cols-2">
          {missing.map((chapter) => (
            <li key={chapter.id} className="flex gap-3 py-1.5">
              <span className="w-6 shrink-0 tabular-nums text-slate-500">{chapter.id}</span>
              {chapter.title}
            </li>
          ))}
        </ol>
      </div>
    </section>
  ));
}

function Practicals({ edition }: { edition: NonNullable<CourseView["edition"]> }) {
  return (
    <section aria-labelledby="practical" className="mt-10">
      <h2 id="practical" className="study-section">
        Practical skills
      </h2>
      <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">
        {edition.practicals.map(({ paper, title }) => (
          <li key={paper} className="px-5 py-4">
            <span className="block font-medium text-slate-800">{title}</span>
            <span className="block text-sm text-slate-500">{paper}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-slate-600">
        We don’t have practical lessons yet. The{" "}
        <a href={edition.syllabusUrl} target="_blank" rel="noopener noreferrer" className="text-sky-700 underline">
          official syllabus
        </a>{" "}
        lists the skills you’ll be marked on.
      </p>
    </section>
  );
}
