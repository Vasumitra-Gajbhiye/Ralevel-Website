"use client";

import {
  PiArrowRightBold,
  PiCardsThree,
  PiCaretRightBold,
  PiCheckBold,
  PiGearSix,
  PiPlusBold,
  PiPushPin,
} from "react-icons/pi";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import SavedSections from "@/components/course/SavedSections";
import { useSavedReveal, useSavedSections } from "@/components/course/useSavedSections";
import { useNotebook } from "@/components/practice/useNotebook";
import { SubjectIcon, useSaved } from "@/components/study/SubjectGrid";
import { StudyFilter } from "@/components/study/Library";
import { deckHint, SaveWorkPrompt } from "@/components/study/GuestNote";
import KeepGuestWork from "@/components/study/KeepGuestWork";
import SubjectEvidence from "@/components/study/SubjectEvidence";
import type { Notebook } from "@/lib/course/practice/notebook-types";
import type { CourseLesson } from "@/lib/course/catalogue";
import { resolveSaved, type SavedLesson } from "@/lib/course/saved";
import { matchesStudyQuery } from "@/lib/study-catalogue";
import { plural } from "@/lib/flashcards/browse";
import type { StudyProgress } from "@/lib/flashcards/stats";
import { dueChecks, nextLesson, studiedUnpinned, suggestions, type DashboardSubject } from "@/lib/study-dashboard";
import UpNext, { useSuggestionState } from "./UpNext";
import { useNewDay, useStudyPlan, useWaited } from "./useStudyPlan";
import WeeklyGoal from "./WeeklyGoal";

type Props = {
  account?: string;
  name: string;
  sitting?: string;
  subjects: DashboardSubject[];
  unmatched: string[];
  savedLessons: SavedLesson[];
  /** Published lessons in syllabus order, where the site has a verified course. */
  lessons: CourseLesson[];
  decks: { href: string; title: string; cardCount: number; name: string }[];
  dailyGoal: ReactNode;
  subjectProgress: ReactNode;
  progress: StudyProgress[] | null;
  /** The course with practice, and what the account has missed in it. */
  practice?: { course: string; subject: string; notebook: Notebook | null };
};

const textLink =
  "inline-flex min-h-11 items-center gap-2 text-sm font-medium text-sky-700 hover:underline";
const action =
  "inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800";

/** "2.1 Equations of motion", or how many topics a set covers. */
function topicTitle(lessons: CourseLesson[], course: string | undefined, topics: string[]) {
  if (topics.length !== 1) return `${topics.length} topics`;
  return lessons.find((l) => l.course === course && l.topicId === topics[0])?.title ?? topics[0];
}

export default function Dashboard({
  account,
  name,
  sitting,
  subjects,
  unmatched,
  savedLessons,
  lessons,
  decks,
  progress,
  dailyGoal,
  subjectProgress,
  practice,
}: Props) {
  const { saved, toggle, failed } = useSaved();
  const { saved: savedDecks } = useSaved("ralevel.savedDecks");
  const { saved: savedSections, toggle: toggleSection, failed: sectionsFailed } = useSavedSections();
  const plan = useStudyPlan(practice?.course);
  const { notebook, failed: notebookFailed } = useNotebook(practice?.course, { initial: practice?.notebook });
  const { state: choices, skip, follow } = useSuggestionState(account);
  const waited = useWaited();
  useNewDay();
  const [picker, setPicker] = useState(false);
  const [query, setQuery] = useState("");
  const selected = [
    ...new Set([
      ...saved,
      ...subjects.filter((s) => s.course).map((s) => s.slug),
    ]),
  ].flatMap((slug) => subjects.filter((s) => s.slug === slug));
  const sections = resolveSaved(savedSections ?? [], savedLessons);
  const sectionsFor = (slug: string) => sections.filter((r) => r.subject === slug);
  const unlisted = sections.filter((r) => !selected.some((s) => s.slug === r.subject));
  const firstSaved = selected.find((s) => sectionsFor(s.slug).length)?.slug;
  // The saved lists in the order they are drawn: one for each subject, then sections of other subjects.
  const savedGroups = [...selected.map((s) => sectionsFor(s.slug)), unlisted];
  const revealSaved = useSavedReveal(savedSections ? savedGroups : null);
  const bookmarked = savedDecks.flatMap((href) =>
    decks.filter(
      (d) => d.href === href && !progress?.some((p) => p.href === href),
    ),
  );
  const settled = !!plan && !!choices && !!savedSections && (!practice || !!notebook || notebookFailed || waited);

  const readIn = (lesson: CourseLesson) =>
    Object.hasOwn(plan?.marks[lesson.course.split("/").slice(0, 3).join("/")] ?? {}, lesson.topicId);
  const nameOf = (slug: string) => subjects.find((s) => s.slug === slug)?.subject ?? "";
  // Someone who has practised a subject is studying it, whether or not it's in their list.
  const studying = selected.length ? selected.map((s) => s.slug) : practice && notebook?.evidence.answered ? [practice.subject] : [];
  const next = studying.flatMap((slug) => nextLesson(lessons.filter((l) => l.subject === slug), readIn) ?? [])[0];
  const list = suggestions({
    progress: progress ?? [],
    cardsDone: choices?.cardsDone,
    set: plan?.set && { ...plan.set, topic: topicTitle(lessons, practice?.course, plan.set.topics) },
    mistakes: dueChecks(practice?.course, notebook, "dashboard"),
    lesson: plan?.lesson,
    recent: plan?.recent,
    savedSection: sections.find((s) => !s.removed),
    savedDeck: bookmarked[0],
    next: next && { title: next.title, href: next.href, subject: nameOf(next.subject) },
    subject: selected[0],
  });
  const evidence = (slug: string, title?: string) => {
    const course = lessons.filter((l) => l.subject === slug);
    const own = practice?.subject === slug;
    if (!settled || (!course.length && !own)) return null;
    return <SubjectEvidence read={course.filter(readIn).length} lessons={course.length} notebook={own ? notebook : null} title={title} />;
  };
  // Work in a subject that isn't in the student's list. Before they have a list, it comes first.
  // Subjects studied here that aren't pinned. Shown once, as studied, and never again as one to add.
  const unpinned = studiedUnpinned({
    pinned: selected.map((s) => s.slug),
    practised: settled && practice && (notebook?.evidence.answered || lessons.some((l) => l.subject === practice.subject && readIn(l))) ? practice.subject : undefined,
    saved: unlisted.flatMap((r) => (r.subject ? [r.subject] : [])),
  }).flatMap((slug) => subjects.filter((s) => s.slug === slug));
  const strayEvidence = practice && !selected.some((s) => s.slug === practice.subject) ? evidence(practice.subject, nameOf(practice.subject)) : null;
  const outsideList = (unpinned.length > 0 || unlisted.length > 0) && (
    <div className={`space-y-4 ${selected.length ? "mt-4" : "mb-5"}`}>
      {strayEvidence}
      {unpinned.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {unpinned.map((s) => (
            <button key={s.slug} type="button" className={textLink} onClick={() => toggle(s.slug)}>
              <PiPushPin aria-hidden size={16} />
              Pin {s.subject} to My subjects
            </button>
          ))}
          <p className="basis-full text-sm text-slate-600">
            You’ve studied {unpinned.length === 1 ? "this" : "these"} here. Pinning keeps {unpinned.length === 1 ? "its" : "their"} notes, papers and flashcards in your list.
          </p>
        </div>
      )}
      {unlisted.length > 0 && (
        <SavedSections id={firstSaved ? undefined : "saved"} items={unlisted} onRemove={toggleSection} reveal={revealSaved(selected.length)} />
      )}
    </div>
  );
  const options = subjects.filter((s) => matchesStudyQuery(s.subject, query));
  const openPicker = () => {
    setQuery("");
    setPicker(true);
  };
  return (
    <div className="study-wrap pb-20 pt-7 text-slate-900 sm:pt-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h1 className="study-title break-words">
            {name ? "Welcome back, " + name : "My dashboard"}
          </h1>
          {sitting && (
            <p className="mt-2 text-sm text-slate-600">
              Next exam session · {sitting}
            </p>
          )}
        </div>
        {account ? (
          <Link className={textLink} href="/profile">
            <PiGearSix aria-hidden size={17} />
            Profile settings
          </Link>
        ) : (
          <SaveWorkPrompt practice={!!practice} className={textLink}>
            <PiArrowRightBold aria-hidden size={16} />
          </SaveWorkPrompt>
        )}
      </div>
      <KeepGuestWork className="mb-5" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <UpNext
          suggestions={list}
          settled={settled}
          skipped={choices?.skipped ?? []}
          onSkip={skip}
          onFollow={follow}
          onChooseSubjects={openPicker}
        />
        {account ? (
          (dailyGoal ?? (
            <p
              role="status"
              className="rounded-3xl border border-slate-200 p-6 text-sm text-slate-600"
            >
              Couldn’t load today’s goal. Refresh to try again.
            </p>
          ))
        ) : (
          <WeeklyGoal practice={!!practice} />
        )}
      </div>
      <div className="mt-8 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
        <div className="min-w-0">
          <section id="subjects">
            <div className="mb-3 flex min-h-11 items-center justify-between gap-2">
              <h2 className="study-section">My subjects</h2>
              {selected.length > 0 && (
                <button className={textLink} onClick={openPicker}>
                  <PiPlusBold aria-hidden size={16} />
                  Manage
                </button>
              )}
            </div>
            {failed && <p role="status">Your browser is blocking bookmarks.</p>}
            {selected.length ? (
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                {selected.map((s, index) => {
                  const href = "/resources/" + s.slug;
                  return (
                    <li
                      key={s.slug}
                      className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4"
                    >
                      <Link
                        className="flex min-w-0 flex-1 basis-48 items-center gap-3 font-semibold tracking-tight hover:text-sky-700"
                        href={href}
                      >
                        <SubjectIcon slug={s.slug} />
                        <span>
                          {s.subject}
                          {s.course && (
                            <span className="mt-1 block text-xs font-normal tracking-normal text-slate-500">
                              {s.course}
                            </span>
                          )}
                        </span>
                      </Link>
                      <div className="flex flex-wrap gap-x-4">
                        {(s.courseHref || s.notes) && (
                          <Link
                            href={s.courseHref ?? href + "#notes"}
                            className={textLink}
                          >
                            Notes
                          </Link>
                        )}
                        {s.papers && (
                          <Link href={href + "#papers"} className={textLink}>
                            Past papers
                          </Link>
                        )}
                        {s.decks && (
                          <Link
                            href={"/flashcards/" + s.slug}
                            className={textLink}
                          >
                            Flashcards
                          </Link>
                        )}
                        {!s.courseHref && !s.notes && !s.papers && !s.decks && (
                          <Link href={href} className={textLink}>
                            Resources
                          </Link>
                        )}
                      </div>
                      {evidence(s.slug)}
                      {sectionsFor(s.slug).length > 0 && (
                        <SavedSections
                          id={s.slug === firstSaved ? "saved" : undefined}
                          items={sectionsFor(s.slug)}
                          onRemove={toggleSection}
                          reveal={revealSaved(index)}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <>
                {outsideList}
                {outsideList && <h3 className="mb-3 mt-8 text-sm font-semibold text-slate-700">Add another subject</h3>}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    "mathematics",
                    "physics",
                    "chemistry",
                    "biology",
                    "computer-science",
                    "economics",
                  ]
                    .filter((slug) => !unpinned.some((s) => s.slug === slug))
                    .map((slug) => subjects.find((s) => s.slug === slug))
                    .map(
                      (s) =>
                        s && (
                          <button
                            key={s.slug}
                            onClick={() => toggle(s.slug)}
                            aria-label={"Pin " + s.subject}
                            className="group flex flex-col items-start gap-3 rounded-2xl border border-slate-200 p-4 text-left text-sm font-medium tracking-tight hover:border-sky-300 hover:shadow-sm"
                          >
                            <span className="flex w-full items-center justify-between">
                              <SubjectIcon slug={s.slug} />
                              <PiPlusBold
                                className="text-slate-400 group-hover:text-sky-700"
                                size={17}
                                aria-hidden
                              />
                            </span>
                            {s.subject}
                          </button>
                        ),
                    )}
                </div>
                <button onClick={openPicker} className={textLink + " mt-2"}>
                  All subjects <PiArrowRightBold aria-hidden size={16} />
                </button>
              </>
            )}
            {sectionsFailed && <p role="status" className="mt-3 text-sm text-slate-600">Your browser is blocking saved sections.</p>}
            {selected.length > 0 && outsideList}
            {unmatched.length > 0 && (
              <p className="mt-3 text-sm text-slate-600">
                No resources yet for {unmatched.join(", ")}.
              </p>
            )}
          </section>
          {subjectProgress}
        </div>
        <section className="min-w-0">
          <div className="mb-3 flex min-h-11 items-center justify-between gap-2">
            <h2 className="study-section">Flashcards</h2>
            <Link className={textLink} href="/flashcards">
              Library
              <PiCaretRightBold aria-hidden size={16} />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            {!progress && (
              <p role="status" className="p-5 text-sm text-slate-600">
                Couldn’t load your progress. Refresh to try again.
              </p>
            )}
            {progress?.map((deck) => (
              <Link
                key={deck.href}
                href={deck.href + "/study"}
                className="block break-words p-5 hover:text-sky-700"
              >
                <h3 className="font-semibold tracking-tight">{deck.title}</h3>
                <span className="text-sm font-medium text-sky-700">
                  Continue <PiArrowRightBold aria-hidden size={13} className="inline" />
                </span>
                <p className="my-2 flex justify-between gap-2 text-sm text-slate-600">
                  {deck.learned} of {deck.total} learned{" "}
                  <span>{deck.due} due</span>
                </p>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-cyan-500"
                    style={{ width: (100 * deck.learned) / deck.total + "%" }}
                  />
                </div>
              </Link>
            ))}
            {bookmarked.map((deck) => (
              <Link
                key={deck.href}
                href={deck.href}
                className="block p-5 hover:text-sky-700"
              >
                <h3 className="font-semibold tracking-tight">{deck.title}</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {deck.name} · {plural(deck.cardCount, "card")} · Saved
                </p>
              </Link>
            ))}
            {progress?.length === 0 && !bookmarked.length && (
              <div className="p-5">
                <PiCardsThree aria-hidden className="mb-4 text-sky-700" size={24} />
                <h3 className="font-semibold tracking-tight">
                  Start your first deck
                </h3>
                <p className="my-2 text-sm leading-relaxed text-slate-600">
                  {deckHint(!!account)}
                </p>
                <Link className={textLink} href="/flashcards">
                  Explore flashcards <PiArrowRightBold aria-hidden size={16} />
                </Link>
              </div>
            )}
          </div>
        </section>
      </div>
      <Dialog open={picker} onOpenChange={setPicker}>
        <DialogContent className="w-[calc(100%-2rem)] gap-3 rounded-2xl p-5 tracking-normal sm:rounded-2xl">
          <DialogTitle>My subjects</DialogTitle>
          <DialogDescription>
            Pin subjects on this device.
            {account && (
              <>
                {" "}
                Edit your exam subjects in{" "}
                <Link href="/profile" className="text-sky-700 underline">
                  profile settings
                </Link>
                .
              </>
            )}
          </DialogDescription>
          <StudyFilter
            placeholder="Search subjects"
            query={query}
            setQuery={setQuery}
          />
          <div className="h-[40dvh] overflow-y-auto">
            {options.map((s) => (
              <button
                key={s.slug}
                disabled={!!s.course}
                aria-pressed={!!s.course || saved.includes(s.slug)}
                className="mb-1 flex min-h-12 w-full items-center justify-between rounded-xl px-3 text-sm hover:bg-slate-50 aria-pressed:bg-sky-50 aria-pressed:text-sky-800"
                onClick={() => toggle(s.slug)}
              >
                {s.subject}
                {s.course ? (
                  <span className="text-xs">Profile</span>
                ) : saved.includes(s.slug) ? (
                  <PiCheckBold aria-hidden size={17} />
                ) : (
                  <PiPlusBold aria-hidden size={17} />
                )}
              </button>
            ))}
            {!options.length && (
              <p role="status" className="p-3 text-sm">
                No matching subjects.
              </p>
            )}
          </div>
          <DialogClose className={action}>Done</DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  );
}
