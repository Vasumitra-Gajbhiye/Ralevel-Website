import type { ResolvedLesson } from "@/lib/course/adapter";
import { goalGroups, type LessonRevision } from "@/lib/course/lessons/types";
import { checkAnchor, checkPlace, placeOf } from "@/lib/course/questions/placed";
import type { LessonView } from "@/lib/course/urls";
import ActiveTime from "@/components/study/ActiveTime";
import TrackLesson from "@/components/course/TrackLesson";
import CheckTally from "@/components/practice/CheckTally";
import LessonCheck from "@/components/practice/LessonCheck";
import QuickPractice from "@/components/practice/QuickPractice";
import ReturnToQuestion from "@/components/practice/ReturnToQuestion";
import type { PlacedCheck } from "@/lib/course/practice/types";
import { ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import CheckLink from "@/components/practice/CheckLink";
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
  pool = {},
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
  /** The questions an ordinary set on each section can use, by section ID. Only their IDs. */
  pool?: Record<string, string[]>;
  practiceHref?: string;
  explicitEdition?: boolean;
}) {
  const lessonTitle = `${lesson.topicId} ${lesson.title}`;
  const unchecked = revision.sections.filter((s) => (s.review ?? revision.review).status !== "approved");
  const questions = revision.sections.some((s) => checks[s.id]?.some((c) => !c.question.approved));
  const shown = revision.sections.flatMap((section) => {
    const plan = lesson.sections.find((s) => s.id === section.id);
    return plan ? [{ section, plan }] : [];
  });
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
          {(unchecked.length > 0 || questions) && (
            // Said before the teaching, not only after it. What exactly is unchecked is at the end.
            <p className="mt-2 inline-flex rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-950">
              Draft. Not yet checked by a Physics reviewer.
            </p>
          )}
          {view === "full" && revision.opening && (
            <p className="mt-4 max-w-[42rem]">
              <strong className="font-semibold text-slate-900">By the end you can answer this.</strong>{" "}
              {revision.opening}
            </p>
          )}
          <LessonNotice />
          <ReturnToQuestion />
          <div className="mt-4 contents">
            <LessonBar view={view} hrefs={hrefs} rail={rail} practiceHref={practiceHref} />
          </div>
          {shown.map(({ section, plan }, number) => {
            const place = { course: lesson.course, topicId: lesson.topicId, revision: section.revision ?? revision.revision };
            const ids = section.blocks.map((b) => b.id);
            const groups = goalGroups(section.blocks);
            const parts = groups.some((g) => g.goal);
            // A part's own check, at its end, is open. So is one that ends a section without parts.
            // Those along the way stay folded, so the notes read straight through.
            const ends = parts ? groups.map((g) => g.blocks.at(-1)?.block.id) : [ids.at(-1)];
            const own = (view === "full" ? (checks[section.id] ?? []) : []).map((check) => ({ check, at: placeOf(check, place.revision, ids) }));
            const inside = own.filter(({ at }) => at && (parts || !ends.includes(at)));
            const card = ({ question, title }: PlacedCheck, folded: boolean) => (
              <LessonCheck
                key={question.id}
                course={lesson.course}
                question={question}
                sectionTitle={plan.title}
                title={title}
                folded={folded}
                deep={parts}
                explicitEdition={explicitEdition}
              />
            );
            const after: Record<string, ReactNode[]> = {};
            for (const { check, at } of inside) (after[at!] ??= []).push(card(check, !ends.includes(at)));
            // An activity hands on to the check straight after it, when that check has words for the invitation.
            const invited = inside.flatMap(({ check, at }) =>
              check.invite && section.blocks.some((b) => b.id === at && b.kind === "motion-graph")
                ? [[at!, <CheckLink key={check.question.id} to={checkAnchor(check.question.id)}>{check.invite}</CheckLink>] as const]
                : [],
            );
            const following = shown[number + 1]?.plan;
            return (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`${section.id}-heading`}
                className="!scroll-mt-40 border-b border-slate-100 py-10 last-of-type:border-0 lg:!scroll-mt-32"
              >
                <div className="mb-5 flex max-w-[42rem] items-start justify-between gap-3">
                  <div className="min-w-0">
                    {/* Where this is in the lesson. A place, never a share of it done. */}
                    <p className="text-sm text-slate-600">
                      Section {number + 1} of {shown.length}
                      {view === "full" && parts && ` · ${groups.filter((g) => g.goal).length} parts`}
                    </p>
                    <h2 id={`${section.id}-heading`} tabIndex={-1} className="study-section pt-0.5 focus:!outline-none">
                      {plan.title}
                    </h2>
                    {view === "full" && own.length > 0 && (
                      <CheckTally
                        checks={own.map(({ check: { question } }) => ({ place: checkPlace(lesson.course, question), id: question.id, revision: question.revision }))}
                      />
                    )}
                  </div>
                  <SaveSection {...place} section={section.id} sectionTitle={plan.title} lessonTitle={lessonTitle} />
                </div>
                {view === "quick" ? (
                  <>
                    <QuickSectionBody quick={section.quick} glossary={glossary} />
                    <QuickPractice
                      scope={{ course: lesson.course, topic: lesson.topicId, section: section.id, explicitEdition }}
                      questions={pool[section.id] ?? []}
                      title={plan.title}
                      topicTitle={lessonTitle}
                    />
                  </>
                ) : (
                  <FullSection
                    id={section.id}
                    blocks={section.blocks}
                    glossary={glossary}
                    after={after}
                    next={Object.fromEntries(invited)}
                    nextSection={following && { id: following.id, title: following.title }}
                  />
                )}
                {own.length > inside.length && (
                  <div className="mt-8 space-y-6">{own.filter((c) => !inside.includes(c)).map(({ check }) => card(check, false))}</div>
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
