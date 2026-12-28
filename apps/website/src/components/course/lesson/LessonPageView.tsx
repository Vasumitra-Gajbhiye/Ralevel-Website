import CheckLink from "@/components/practice/CheckLink";
import LessonCheck from "@/components/practice/LessonCheck";
import ReturnToQuestion from "@/components/practice/ReturnToQuestion";
import type { ResolvedLesson } from "@/lib/course/adapter";
import { type LessonPage, sectionPages } from "@/lib/course/lessons/pages";
import type { LessonRevision } from "@/lib/course/lessons/types";
import type { PlacedCheck } from "@/lib/course/practice/types";
import { checkAnchor } from "@/lib/course/questions/placed";
import type { LessonView } from "@/lib/course/urls";
import { PiCaretDownBold } from "react-icons/pi";
import type { ReactNode } from "react";
import DoneNext, { type Neighbour } from "../DoneNext";
import RememberLesson from "../RememberLesson";
import ReportIssue from "../ReportIssue";
import SaveSection from "../SaveSection";
import LessonBar from "./LessonBar";
import { PageBody } from "./LessonBlocks";
import LessonFrame, { DraftNote } from "./LessonFrame";
import LessonLinks from "./LessonLinks";
import type { Glossary } from "./LessonMarkdown";
import type { RailProps } from "./LessonRail";

/** One short page of a lesson. Text is rendered on the server and readable without scripts. */
export default function LessonPageView({
  lesson,
  revision,
  page,
  pages,
  checks,
  hrefs,
  rail,
  glossary,
  breadcrumb,
  practiceHref,
  previous,
  next,
  explicitEdition,
}: {
  lesson: ResolvedLesson;
  revision: LessonRevision;
  page: LessonPage;
  /** Every page of the lesson, in order. */
  pages: readonly LessonPage[];
  /** The questions on this page, each with the block it follows. One without a block ends the page. */
  checks: readonly { check: PlacedCheck; after?: string }[];
  hrefs: Record<LessonView, string>;
  rail: RailProps;
  glossary: Glossary;
  breadcrumb: ReactNode;
  practiceHref?: string;
  previous?: Neighbour;
  next: Neighbour & { last?: boolean };
  explicitEdition?: boolean;
}) {
  const section = revision.sections.find((s) => s.id === page.section)!;
  const plan = lesson.sections.find((s) => s.id === page.section)!;
  const body = sectionPages(section, page.sectionTitle).find((p) => p.id === page.id)!;
  const place = { course: lesson.course, topicId: lesson.topicId, revision: section.revision ?? revision.revision };
  const draft = (section.review ?? revision.review).status !== "approved" || checks.some(({ check }) => !check.question.approved);

  // The check that ends the page is open. Those along the way stay folded, so the notes read straight through.
  const end = body.blocks.at(-1)?.block.id;
  const card = ({ question, title }: PlacedCheck, folded: boolean) => (
    <LessonCheck key={question.id} course={lesson.course} question={question} sectionTitle={plan.title} title={title} folded={folded} explicitEdition={explicitEdition} />
  );
  const after: Record<string, ReactNode[]> = {};
  const onward: Record<string, ReactNode> = {};
  for (const { check, after: block } of checks) {
    if (!block) continue;
    (after[block] ??= []).push(card(check, block !== end));
    // An activity hands on to the check straight after it, when that check has words for the invitation.
    if (check.invite && body.blocks.some((b) => b.block.id === block && b.block.kind === "motion-graph")) {
      onward[block] = <CheckLink to={checkAnchor(check.question.id)}>{check.invite}</CheckLink>;
    }
  }
  const last = checks.filter((c) => !c.after);

  return (
    <LessonFrame rail={{ ...rail, page: page.id }}>
      <RememberLesson courseId={rail.courseId} topicId={lesson.topicId} title={lesson.title} page={page.title} />
      {breadcrumb}
      <div className="flex max-w-[42rem] items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-600">
            {page.id !== page.section && `${page.sectionTitle} · `}
            Page {pages.findIndex((p) => p.id === page.id) + 1} of {pages.length}
          </p>
          <h1 className="study-title pt-1.5 !text-2xl sm:!text-3xl">{page.title}</h1>
        </div>
        <SaveSection {...place} section={page.id} sectionTitle={page.title} lessonTitle={`${lesson.topicId} ${lesson.title}`} />
      </div>
      {page.scope && <p className="mt-2 text-base text-slate-600">{page.scope}</p>}
      {draft && <DraftNote />}
      <LessonLinks
        links={[
          { label: "Revision notes", href: `${hrefs.quick}#${page.section}` },
          { label: "Practice", href: practiceHref },
        ]}
      />
      <ReturnToQuestion />
      <div className="contents">
        <LessonBar rail={{ ...rail, page: page.id }} />
      </div>
      <div className="pt-10">
        <PageBody section={section.id} page={body} glossary={glossary} after={after} next={onward} />
      </div>
      {last.length > 0 && <div className="mt-12 space-y-8">{last.map(({ check }) => card(check, false))}</div>}
      <footer className="mt-14 border-t border-slate-200 pt-8">
        <DoneNext courseId={rail.courseId} topicId={lesson.topicId} page={{ id: page.id, all: pages.map((p) => p.id) }} previous={previous} next={next} />
        <div className="mt-8 flex max-w-[42rem] flex-wrap items-start justify-between gap-x-6">
          <details className="group/points text-sm">
            <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 text-slate-600 hover:text-sky-700 [&::-webkit-details-marker]:hidden">
              Syllabus points
              <PiCaretDownBold aria-hidden size={15} className="group-open/points:rotate-180" />
            </summary>
            <ul className="space-y-1.5 pb-2 leading-relaxed text-slate-600">
              {plan.points.map((point) => (
                <li key={point.id} className="flex gap-3">
                  <span className="shrink-0 tabular-nums">{point.id}</span> {point.summary}
                </li>
              ))}
            </ul>
          </details>
          <ReportIssue {...place} section={section.id} sectionTitle={page.title} view="full" />
        </div>
      </footer>
    </LessonFrame>
  );
}
