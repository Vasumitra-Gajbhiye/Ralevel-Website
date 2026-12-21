import SubjectBreadcrumb from "@/components/curriculum/SubjectBreadcrumb";
import { chapterPath, topicPath } from "@/lib/curriculum-routes";
import { formatSubjectLabel } from "@/lib/curriculum-labels";
import Link from "next/link";
import type { ReactNode } from "react";

export const PRIMARY_LINK =
  "inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800";

type Props = {
  board: string;
  level: string;
  subject: string;
  subjectCode: string;
  chapter: { slug: string; title?: string };
  topic?: { slug: string; title: string; topicId: string };
  heading: string;
  body: string;
  /** Short label for the breadcrumb's current page. Defaults to the heading. */
  currentPage?: string;
  children?: ReactNode;
};

/** An honest empty state: says what is missing and where the real content is. */
export default function NotAvailableYet({
  board,
  level,
  subject,
  subjectCode,
  chapter,
  topic,
  heading,
  body,
  currentPage,
  children,
}: Props) {
  const primary = topic
    ? {
        href: topicPath(board, level, subject, subjectCode, chapter.slug, topic.slug),
        label: "Read the notes",
      }
    : {
        href: chapterPath(board, level, subject, subjectCode, chapter.slug),
        label: "Back to the chapter",
      };

  return (
    <div className="study-wrap py-10">
      <div className="max-w-3xl">
        <SubjectBreadcrumb
          className="mb-6"
          board={board}
          level={level}
          subject={subject}
          subjectCode={subjectCode}
          chapter={chapter}
          currentPage={currentPage ?? heading}
        />
        <h1 className="study-title">{heading}</h1>
        <p className="mt-3 text-slate-600">{body}</p>
        {children}
        <div className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Link href={primary.href} className={PRIMARY_LINK}>
            {primary.label}
          </Link>
          <Link
            href={`/resources/${subject}`}
            className="inline-flex min-h-12 items-center text-sm font-medium text-sky-700 hover:underline"
          >
            {formatSubjectLabel(subject)} resources
          </Link>
        </div>
      </div>
    </div>
  );
}
