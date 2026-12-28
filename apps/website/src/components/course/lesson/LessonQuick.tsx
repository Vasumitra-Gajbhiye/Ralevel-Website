import QuickPractice from "@/components/practice/QuickPractice";
import type { ResolvedLesson } from "@/lib/course/adapter";
import type { LessonRevision } from "@/lib/course/lessons/types";
import type { LessonView } from "@/lib/course/urls";
import { PiArrowRightBold } from "react-icons/pi";
import Link from "next/link";
import type { ReactNode } from "react";
import ReportIssue from "../ReportIssue";
import SaveSection from "../SaveSection";
import LessonBar from "./LessonBar";
import { QuickSectionBody } from "./LessonBlocks";
import LessonFrame, { DraftNote } from "./LessonFrame";
import type { Glossary } from "./LessonMarkdown";
import LessonLinks from "./LessonLinks";
import LessonNotice from "./LessonNotice";
import LessonPosition from "./LessonPosition";
import type { RailProps } from "./LessonRail";

/** A topic's revision notes: the whole lesson in brief, on one page. */
export default function LessonQuick({
  lesson,
  revision,
  hrefs,
  rail,
  glossary,
  breadcrumb,
  footer,
  pool,
  practiceHref,
  explicitEdition,
}: {
  lesson: ResolvedLesson;
  revision: LessonRevision;
  hrefs: Record<LessonView, string>;
  rail: RailProps;
  glossary: Glossary;
  breadcrumb: ReactNode;
  footer: ReactNode;
  /** The questions an ordinary set on each section can use, by section ID. Only their IDs. */
  pool: Record<string, string[]>;
  practiceHref?: string;
  explicitEdition?: boolean;
}) {
  const lessonTitle = `${lesson.topicId} ${lesson.title}`;
  const shown = revision.sections.flatMap((section) => {
    const plan = lesson.sections.find((s) => s.id === section.id);
    return plan ? [{ section, plan }] : [];
  });
  return (
    <LessonPosition courseId={rail.courseId} topicId={lesson.topicId} title={lesson.title} sections={shown.map(({ plan }) => plan)}>
      <LessonFrame rail={{ ...rail, quick: true }}>
        {breadcrumb}
        <p className="text-sm text-slate-600">{lessonTitle}</p>
        <h1 className="study-title pt-1.5">Revision notes</h1>
        {shown.some(({ section }) => (section.review ?? revision.review).status !== "approved") && <DraftNote />}
        <LessonLinks
          links={[
            { label: "Notes", href: hrefs.full },
            { label: "Practice", href: practiceHref },
          ]}
        />
        <LessonNotice />
        <div className="contents">
          <LessonBar rail={{ ...rail, quick: true }} />
        </div>
        {shown.map(({ section, plan }, number) => {
          const place = { course: lesson.course, topicId: lesson.topicId, revision: section.revision ?? revision.revision };
          return (
            <section
              key={section.id}
              id={section.id}
              aria-labelledby={`${section.id}-heading`}
              className="!scroll-mt-40 border-b border-slate-100 py-10 last-of-type:border-0 lg:!scroll-mt-28"
            >
              <div className="mb-5 flex max-w-[42rem] items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-slate-600">
                    Section {number + 1} of {shown.length}
                  </p>
                  <h2 id={`${section.id}-heading`} tabIndex={-1} className="study-section pt-0.5 focus:!outline-none">
                    {plan.title}
                  </h2>
                </div>
                <SaveSection {...place} section={section.id} sectionTitle={plan.title} lessonTitle={lessonTitle} />
              </div>
              <QuickSectionBody quick={section.quick} glossary={glossary} />
              <QuickPractice
                scope={{ course: lesson.course, topic: lesson.topicId, section: section.id, explicitEdition }}
                questions={pool[section.id] ?? []}
                title={plan.title}
                topicTitle={lessonTitle}
              />
              <div className="mt-6 flex max-w-[42rem] flex-wrap items-start justify-between gap-x-6">
                <Link href={`${hrefs.full}#${section.id}`} className="inline-flex min-h-11 items-center gap-2 font-medium text-sky-700 hover:underline">
                  Explain this<span className="sr-only">: {plan.title}</span>
                  <PiArrowRightBold aria-hidden size={17} />
                </Link>
                <ReportIssue {...place} section={section.id} sectionTitle={plan.title} view="quick" />
              </div>
            </section>
          );
        })}
        {footer}
      </LessonFrame>
    </LessonPosition>
  );
}
