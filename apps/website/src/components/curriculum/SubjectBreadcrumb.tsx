import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { formatChapterLabel, formatSubjectLabel } from "@/lib/curriculum-labels";
import { chapterPath, subjectPath } from "@/lib/curriculum-routes";
import Link from "next/link";
import { Fragment } from "react";

type BreadcrumbSegment = {
  label: string;
  href?: string;
};

type SubjectBreadcrumbProps = {
  board: string;
  level: string;
  subject: string;
  subjectCode: string;
  /** The course page, when it carries exam years in its address. */
  subjectHref?: string;
  chapter?: { slug: string; title?: string; href?: string };
  /** The topic a page belongs to, when the page is one of several. */
  topic?: { label: string; href: string };
  currentPage: string;
  className?: string;
};

export function getSubjectBreadcrumbSegments({
  board,
  level,
  subject,
  subjectCode,
  subjectHref = subjectPath(board, level, subject, subjectCode),
  chapter,
  topic,
  currentPage,
}: Omit<SubjectBreadcrumbProps, "className">): BreadcrumbSegment[] {
  const subjectLabel = `${formatSubjectLabel(subject)} ${subjectCode}`;

  // The course already names its board and level, so nobody picks them twice.
  const segments: BreadcrumbSegment[] = [{ label: "Revision notes", href: "/notes" }];

  if (chapter) {
    segments.push({ label: subjectLabel, href: subjectHref });
    segments.push({
      label: chapter.title ?? formatChapterLabel(chapter.slug),
      href: chapter.href ?? chapterPath(board, level, subject, subjectCode, chapter.slug),
    });
  } else if (currentPage !== subjectLabel) {
    segments.push({ label: subjectLabel, href: subjectHref });
  }

  if (topic) segments.push(topic);
  segments.push({ label: currentPage });

  return segments;
}

export default function SubjectBreadcrumb(props: SubjectBreadcrumbProps) {
  const segments = getSubjectBreadcrumbSegments(props);

  return (
    <Breadcrumb className={props.className}>
      <BreadcrumbList>
        {segments.map((segment, index) => {
          const isLast = index === segments.length - 1;

          return (
            <Fragment key={`${segment.label}-${index}`}>
              {index > 0 ? <BreadcrumbSeparator /> : null}
              <BreadcrumbItem>
                {isLast || !segment.href ? (
                  <BreadcrumbPage>{segment.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={segment.href}>{segment.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
