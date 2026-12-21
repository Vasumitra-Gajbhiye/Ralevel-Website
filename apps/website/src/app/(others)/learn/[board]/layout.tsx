import { isValidBoardSlug } from "@/lib/boards";
import { getPublishedCurriculumPaths } from "@/lib/data/curriculum";
import { notFound } from "next/navigation";

// Only boards with a course are built ahead, so only they reach the sitemap.
// Leave dynamicParams on: turning it off here also blocks every nested course
// and lesson that wasn't known at build time. Unknown boards 404 below.
export async function generateStaticParams() {
  const paths = await getPublishedCurriculumPaths();
  return [...new Set(paths.map(({ board }) => board))].map((board) => ({ board }));
}

export default async function BoardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ board: string }>;
}) {
  const { board } = await params;
  if (!isValidBoardSlug(board)) notFound();
  return children;
}
