import type { ResolvedLesson } from "@/lib/course/adapter";
import type { LessonRevision } from "@/lib/course/lessons/types";
import type { LessonView } from "@/lib/course/urls";
import ActiveTime from "@/components/study/ActiveTime";
import TrackLesson from "@/components/course/TrackLesson";
import LessonCheck from "@/components/practice/LessonCheck";
import type { PlacedCheck } from "@/lib/course/practice/types";
import { ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import ReportIssue from "../ReportIssue";
import SaveSection from "../SaveSection";
import LessonBar from "./LessonBar";
import { FullSection, QuickSectionBody } from "./LessonBlocks";
import type { Glossary } from "./LessonMarkdown";
import LessonNotice from "./LessonNotice";
import LessonPosition from "./LessonPosition";
import LessonRail, { type RailProps } from "./LessonRail";

const listed = (names: string[]) => new Intl.ListFormat("en-GB").format(names);

/** The lesson beside its chapter. Text is rendered on the server and readable without scripts. */
export default function LessonReader({
  courseId,
  lesson,
  revision,
  view,
  hrefs,
  rail,
  glossary,
  breadcrumb,
  footer,
  checks = {},
  practiceHref,
  explicitEdition,
}: {
  courseId: string;
  lesson: ResolvedLesson;
  revision: LessonRevision;
  view: LessonView;
  hrefs: Record<LessonView, string>;
  rail: RailProps;
  glossary: Glossary;
  breadcrumb: ReactNode;
  footer: ReactNode;
  /** Questions placed in each section, by section ID. */
  checks?: Record<string, PlacedCheck[]>;
  practiceHref?: string;
  explicitEdition?: boolean;
}) {
  const lessonTitle = `${lesson.topicId} ${lesson.title}`;
  const unchecked = revision.sections.filter((s) => (s.review ?? revision.review).status !== "approved");
  const questions = revision.sections.some((s) => checks[s.id]?.some((c) => !c.question.approved));
  return (
    <LessonPosition courseId={courseId} topicId={lesson.topicId} title={lesson.title} view={view} sections={rail.sections}>
      <div className="mx-auto grid w-full max-w-[1200px] px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-x-14 lg:px-8">
        <aside className="hidden lg:block">
          <div className="sticky top-[97px] max-h-[calc(100dvh-121px)] overflow-y-auto pb-4">
            <LessonRail {...rail} />
          </div>
        </aside>
        <article className="min-w-0 text-[17px] leading-[1.7] text-slate-700 [&_.katex-display>.katex]:text-left [&_.katex-display]:my-3">
          <TrackLesson course={courseId} topic={lesson.topicId} view={view} />
          <ActiveTime place="lesson" course={courseId} topic={lesson.topicId} />
          {breadcrumb}
          <h1 className="study-title">{lesson.title}</h1>
          {view === "full" && revision.opening && (
            <p className="mt-4 max-w-[42rem]">
              <strong className="font-semibold text-slate-900">By the end you can answer this.</strong>{" "}
              {revision.opening}
            </p>
          )}
          <LessonNotice />
          <div className="mt-4 contents">
            <LessonBar view={view} hrefs={hrefs} rail={rail} practiceHref={practiceHref} />
          </div>
          {revision.sections.map((section) => {
            const plan = lesson.sections.find((s) => s.id === section.id);
            if (!plan) return null;
            const ids = section.blocks.map((b) => b.id);
            const last = ids.at(-1);
            const own = view === "full" ? (checks[section.id] ?? []) : [];
            // One that ends the section is open. Those along the way stay folded, so the notes read straight through.
            const inside = own.filter((c) => c.after && c.after !== last && ids.includes(c.after));
            const card = ({ question, title }: PlacedCheck, folded: boolean) => (
              <LessonCheck
                key={question.id}
                course={lesson.course}
                question={question}
                sectionTitle={plan.title}
                title={title}
                folded={folded}
                explicitEdition={explicitEdition}
              />
            );
            const place = { course: lesson.course, topicId: lesson.topicId, revision: section.revision ?? revision.revision };
            return (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="!scroll-mt-40 border-b border-slate-100 py-10 last-of-type:border-0 lg:!scroll-mt-32"
              >
                <div className="mb-5 flex max-w-[42rem] items-start justify-between gap-3">
                  <h2 id={`${section.id}-heading`} tabIndex={-1} className="study-section pt-1.5 focus:!outline-none">
                    {plan.title}
                  </h2>
                  <SaveSection {...place} section={section.id} sectionTitle={plan.title} lessonTitle={lessonTitle} />
                </div>
                {view === "quick" ? (
                  <QuickSectionBody quick={section.quick} glossary={glossary} />
                ) : (
                  <FullSection
                    id={section.id}
                    blocks={section.blocks}
                    glossary={glossary}
                    after={Object.fromEntries(inside.map((c) => [c.after!, card(c, true)]))}
                  />
                )}
                {own.length > inside.length && (
                  <div className="mt-8 space-y-6">{own.filter((c) => !inside.includes(c)).map((c) => card(c, false))}</div>
                )}
                <div className="mt-6 flex max-w-[42rem] flex-wrap items-start justify-between gap-x-6">
                  {view === "full" ? (
                    <details className="group/points text-sm">
                      <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 text-slate-600 hover:text-sky-700 [&::-webkit-details-marker]:hidden">
                        Syllabus points
                        <ChevronDown aria-hidden size={15} className="group-open/points:rotate-180" />
                      </summary>
                      <ul className="space-y-1.5 pb-2 leading-relaxed text-slate-600">
                        {plan.points.map((point) => (
                          <li key={point.id} className="flex gap-3">
                            <span className="shrink-0 tabular-nums">{point.id}</span> {point.summary}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : (
                    <Link
                      href={`${hrefs.full}#${section.id}`}
                      className="inline-flex min-h-11 items-center gap-2 font-medium text-sky-700 hover:underline"
                    >
                      Explain this<span className="sr-only">: {plan.title}</span>
                      <ArrowRight aria-hidden size={17} />
                    </Link>
                  )}
                  <ReportIssue {...place} section={section.id} sectionTitle={plan.title} view={view} />
                </div>
              </section>
            );
          })}
          {(unchecked.length > 0 || questions) && (
            <p className="mt-2 max-w-[42rem] text-sm text-slate-600">
              {unchecked.length === revision.sections.length
                ? "Draft. The notes and questions haven’t been checked by a Physics reviewer yet."
                : unchecked.length
                  ? `A Physics reviewer hasn’t checked ${listed(unchecked.map((s) => lesson.sections.find((p) => p.id === s.id)?.title ?? s.id))} yet.`
                  : "A Physics reviewer has checked these notes, but not all the questions yet."}
            </p>
          )}
          {footer}
        </article>
      </div>
    </LessonPosition>
  );
}
