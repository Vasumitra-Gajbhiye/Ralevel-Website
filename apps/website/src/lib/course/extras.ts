import "server-only";

import { getGlossaryTerms } from "@/lib/data/curriculum";
import { getStudySubjects } from "@/lib/data/study";
import { hasFlashcards } from "@/lib/flashcards/public";
import { normalizeBoard } from "./ids";
import { withReturn } from "./return";
import type { CourseView } from "./view";

export type CourseExtra = { href: string; title: string; detail: string; external?: boolean };

/** Material around a course, in reading order. Leaves out anything empty. */
export async function getCourseExtras(view: CourseView): Promise<CourseExtra[]> {
  const base = (view.edition?.pathways[0].href ?? view.href).split("?")[0];
  const [, , board, level] = base.split("/");
  const [terms, subjects, flashcards] = await Promise.all([
    getGlossaryTerms(board, level, view.subject, view.code),
    getStudySubjects(),
    hasFlashcards(view.subject),
  ]);
  const library = subjects.find((s) => s.slug === view.subject);
  const name = view.title.replace(` ${view.code}`, "");
  const extras: CourseExtra[] = [];
  // From a course with its own lessons the library is a side trip, so its links say where to come back to.
  const inLibrary = (href: string) => (view.edition ? withReturn(href, view.href) : href);
  if (terms.length) {
    extras.push({ href: `${base}/glossary`, title: `${name} glossary`, detail: `${terms.length} terms` });
  }
  const papers = library?.papers.filter((p) => normalizeBoard(p.board) === board) ?? [];
  if (papers.length) {
    const query = papers.some((p) => p.year) ? `?board=${encodeURIComponent(papers[0].board)}` : "";
    extras.push({
      href: inLibrary(`/resources/${view.subject}${query}#papers`),
      title: "Past papers",
      detail: `${view.boardLabel} papers and mark schemes`,
    });
  }
  if (flashcards) {
    extras.push({
      href: inLibrary(`/flashcards/${view.subject}`),
      title: `All ${name} flashcards`,
      detail: "Not sorted by syllabus topic",
    });
  }
  if (view.edition) {
    extras.push({
      href: view.edition.syllabusUrl,
      title: "Official syllabus",
      detail: `${view.boardLabel} PDF, ${view.edition.years}`,
      external: true,
    });
  }
  if (library) {
    extras.push({
      href: inLibrary(`/resources/${view.subject}`),
      title: `${name} resources`,
      detail: "Community notes, videos and textbooks",
    });
  }
  return extras;
}
