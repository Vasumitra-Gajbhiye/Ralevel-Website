import { PiArrowLeftBold } from "react-icons/pi";
import { LinkList } from "@/components/study/Library";
import { getBoardBySlug, levelToSlug } from "@/lib/boards";
import { getCourses } from "@/lib/course/catalogue";
import { levelPath } from "@/lib/curriculum-routes";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 86400;

type Props = { params: Promise<{ board: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { board: slug } = await params;
  const board = getBoardBySlug(slug);
  // The layout answers 404 too, but this runs beside it.
  if (!board) notFound();
  const covered = (await getCourses()).some((course) => course.board === slug);
  return {
    title: `${board.name} revision notes | r/alevel`,
    robots: covered ? undefined : { index: false, follow: true },
  };
}

export default async function BoardPage({ params }: Props) {
  const board = getBoardBySlug((await params).board);
  if (!board) notFound();
  const courses = (await getCourses()).filter((course) => course.board === board.slug);
  return (
    <div className="study-wrap py-10">
      <Link href="/notes" className="inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline">
        <PiArrowLeftBold aria-hidden size={14} className="mr-1 inline" />
        Notes
      </Link>
      <h1 className="study-title mt-2">{board.name}</h1>
      <div className="mt-7 max-w-3xl">
        <LinkList
          items={board.levels.map((level) => {
            const slug = levelToSlug(level);
            const found = courses.filter((c) => c.level === slug || (slug === "a2-level" && c.fullHref));
            return {
              title: level,
              detail: found.length ? found.map((c) => c.title).join(", ") : "No lessons yet",
              href: levelPath(board.slug, slug),
            };
          })}
        />
      </div>
    </div>
  );
}
