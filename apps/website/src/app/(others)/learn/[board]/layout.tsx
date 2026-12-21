import { BOARD_SLUGS, isValidBoardSlug } from "@/lib/boards";
import { notFound } from "next/navigation";

// Leave dynamicParams on: turning it off here also blocks every nested course
// and lesson that wasn't known at build time. Unknown boards 404 below.
export function generateStaticParams() {
  return BOARD_SLUGS.map((board) => ({ board }));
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
