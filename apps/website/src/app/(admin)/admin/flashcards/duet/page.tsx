import { guardSection } from "@/lib/admin-access/page-guard";
import { listOutlines } from "@/lib/flashcards/agent/outlines";
import OutlineList from "./OutlineList";

export const metadata = { title: "Duet | Admin" };

export default async function DuetPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string }>;
}) {
  const denied = await guardSection("flashcard-duet");
  if (denied) return denied;

  const { open } = await searchParams;
  return <OutlineList outlines={await listOutlines(open)} />;
}
