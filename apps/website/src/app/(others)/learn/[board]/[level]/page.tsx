import { PiArrowLeftBold } from "react-icons/pi";
import { LinkList } from "@/components/study/Library";
import { getBoardBySlug, levelToSlug } from "@/lib/boards";
import { getCourses } from "@/lib/course/catalogue";
import { FULL_COURSE_LEVEL } from "@/lib/course/urls";
import { formatLevelLabel } from "@/lib/curriculum-labels";
import { boardPath } from "@/lib/curriculum-routes";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 86400;

// Built on the first visit and then kept. Without this, Next builds the page again for every visit.
export const generateStaticParams = () => [];

type Props = { params: Promise<{ board: string; level: string }> };

async function read(params: Props["params"]) {
  const { board: slug, level } = await params;
  const board = getBoardBySlug(slug);
  if (!board) return null;
  // Cambridge's A2 content is taught inside the full A Level course.
  const full = level === "a2-level" || level === FULL_COURSE_LEVEL;
  const courses = (await getCourses())
    .filter((c) => c.board === slug && (c.level === level || (full && c.fullHref)))
    .map((c) => ({
      title: c.title,
      detail: `${c.boardLabel} · ${c.level === level ? c.levelLabel : "Full A Level"}`,
      href: c.level === level ? c.href : c.fullHref!,
    }));
  const known = board.levels.some((name) => levelToSlug(name) === level);
  if (!known && !courses.length) return null;
  return { board, name: formatLevelLabel(level), courses };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await read(params);
  if (!page) return { title: "Level not found | r/alevel", robots: { index: false } };
  return {
    title: `${page.board.name} ${page.name} revision notes | r/alevel`,
    robots: page.courses.length ? undefined : { index: false, follow: true },
  };
}

export default async function LevelPage({ params }: Props) {
  const page = await read(params);
  if (!page) notFound();
  const { board, name, courses } = page;
  return (
    <div className="study-wrap py-10">
      <Link
        href={boardPath(board.slug)}
        className="inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline"
      >
        <PiArrowLeftBold aria-hidden size={14} className="mr-1 inline" />
        {board.name}
      </Link>
      <h1 className="study-title mt-2">
        {board.name} {name}
      </h1>
      <div className="mt-7 max-w-3xl">
        {courses.length ? (
          <LinkList items={courses} />
        ) : (
          <div className="rounded-2xl bg-slate-50 p-6 text-slate-600">
            <p>
              We don’t have lessons for {board.name} {name} yet.
            </p>
            <p className="mt-2">
              The{" "}
              <Link href="/notes" className="font-medium text-sky-700 underline">
                notes page
              </Link>{" "}
              lists community notes by subject, for every board.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
