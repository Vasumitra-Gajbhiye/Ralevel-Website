// A lesson as a list of short pages. Each part of a section is a page of its
// own, with its own address, so a student can finish one and tick it off. A
// section that isn't divided into parts is one page. Pure and client-safe.

import { checkAnchor } from "../questions/placed";
import { type CourseEntry } from "../registry";
import { lessonUrl } from "../urls";
import { goalGroups, type LessonRevision, type LessonRevisionSection } from "./types";

export type LessonPage = {
  /** Part of the page's address, and what its tick is kept under. */
  id: string;
  title: string;
  /** How big it is, in plain words. */
  scope?: string;
  section: string;
  sectionTitle: string;
};

/** A section's pages with the blocks on each. A block keeps its place in the section. */
export function sectionPages(section: Pick<LessonRevisionSection, "id" | "blocks">, title: string) {
  const groups = goalGroups(section.blocks);
  if (!groups.some((g) => g.goal)) return [{ id: section.id, title, scope: undefined, done: undefined, blocks: groups.flatMap((g) => g.blocks) }];
  const pages = groups.flatMap(({ goal, blocks }) => (goal ? [{ id: goal.id, title: goal.title, scope: goal.scope, done: goal.done, blocks }] : []));
  // The checks stop anything being written before the first part. If something is, it opens the first page.
  const before = groups.flatMap((g) => (g.goal ? [] : g.blocks));
  return before.length ? [{ ...pages[0], blocks: [...before, ...pages[0].blocks] }, ...pages.slice(1)] : pages;
}

type Titles = readonly { id: string; title: string }[];

/** Every page of a lesson, in reading order. `plan` names its sections. */
export function lessonPages(revision: Pick<LessonRevision, "sections">, plan: Titles): LessonPage[] {
  return revision.sections.flatMap((section) => {
    const title = plan.find((s) => s.id === section.id)?.title;
    if (title === undefined) return [];
    return sectionPages(section, title).map(({ id, title: name, scope }) => ({ id, title: name, ...(scope && { scope }), section: section.id, sectionTitle: title }));
  });
}

/** The page each linkable explanation is on, by its anchor. A page's own ID is included. */
export function anchorPages(revision: Pick<LessonRevision, "sections">): Record<string, string> {
  return Object.fromEntries(
    revision.sections.flatMap((section) =>
      sectionPages(section, "").flatMap((page) => [[page.id, page.id], ...page.blocks.flatMap(({ block }) => (block.id ? [[block.id, page.id]] : []))]),
    ),
  );
}

type Served = CourseEntry & { lessons?: readonly Pick<LessonRevision, "topicId" | "sections">[] };

/**
 * The address of one explanation: the page it is on, at its place. A whole
 * section opens its first page. Falls back to the lesson, which knows how to
 * send an older address on.
 */
export function explanationUrl(entry: Served, topicId: string, anchor: string, explicitEdition = false): string {
  const revision = entry.lessons?.find((l) => l.topicId === topicId);
  const section = revision?.sections.find((s) => s.id === anchor);
  const page = section ? sectionPages(section, "")[0].id : revision && anchorPages(revision)[anchor];
  const base = lessonUrl(entry, topicId, { explicitEdition, page })!;
  return page && (section || page === anchor) ? base : `${base}#${anchor}`;
}

/** Where every link written before lessons had pages now leads, by its anchor. */
export function movedAnchors(revision: Pick<LessonRevision, "sections">, checks: Record<string, string>, href: (page: string) => string): Record<string, string> {
  const pages = anchorPages(revision);
  return Object.fromEntries([
    ...Object.entries(pages).map(([anchor, page]) => [anchor, anchor === page ? href(page) : `${href(page)}#${anchor}`]),
    ...Object.entries(checks).map(([question, page]) => [checkAnchor(question), `${href(page)}#${checkAnchor(question)}`]),
  ]);
}

/** Addresses under a lesson that already mean something else, so no page can take one. */
export const TAKEN_ADDRESSES: readonly string[] = ["diagrams", "flashcards", "mcq-practice", "solved-questions", "theory-practice"];
