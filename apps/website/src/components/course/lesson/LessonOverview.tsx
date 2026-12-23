import type { LessonView } from "@/lib/course/urls";
import type { ReactNode } from "react";
import RememberLesson from "../RememberLesson";
import LessonBar from "./LessonBar";
import LessonFrame, { DraftNote } from "./LessonFrame";
import LessonLinks from "./LessonLinks";
import LessonPages from "./LessonPages";
import type { RailProps } from "./LessonRail";
import MovedLinks from "./MovedLinks";

/**
 * A lesson's own page: what it is for, one button to start or carry on, and
 * every page it has with the ones already done ticked off.
 */
export default function LessonOverview({
  title,
  opening,
  draft,
  hrefs,
  rail,
  moved,
  breadcrumb,
  practice,
  practiceHref,
  next,
}: {
  title: string;
  /** A question the student can answer by the end. */
  opening: string;
  draft: boolean;
  hrefs: Record<LessonView, string>;
  rail: RailProps;
  /** Where links to one explanation lead, from when the lesson was a single page. */
  moved: Record<string, string>;
  breadcrumb: ReactNode;
  /** Starts a set on the whole lesson, when it has questions. */
  practice?: ReactNode;
  practiceHref?: string;
  next?: { id: string; title: string; href: string };
}) {
  return (
    <LessonFrame rail={rail}>
      <RememberLesson courseId={rail.courseId} topicId={rail.topicId} title={title} overview />
      {breadcrumb}
      <h1 className="study-title">{title}</h1>
      {draft && <DraftNote />}
      {opening && (
        <p className="mt-6 max-w-[42rem]">
          <strong className="font-semibold text-slate-900">By the end you can answer this.</strong> {opening}
        </p>
      )}
      <LessonLinks
        links={[
          { label: "Quick revision", href: hrefs.quick },
          { label: "Practice", href: practiceHref },
        ]}
      />
      <MovedLinks moved={moved} />
      <div className="contents">
        <LessonBar rail={rail} />
      </div>
      <LessonPages {...rail} sections={rail.sections ?? []} practice={practice} next={next} />
    </LessonFrame>
  );
}
