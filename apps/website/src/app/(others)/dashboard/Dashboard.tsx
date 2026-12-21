"use client";

import {
  ArrowRight,
  Check,
  ChevronRight,
  Layers,
  Plus,
  Settings2,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import SavedSections from "@/components/course/SavedSections";
import { useSavedSections } from "@/components/course/useSavedSections";
import { SubjectIcon, useSaved } from "@/components/study/SubjectGrid";
import { StudyFilter } from "@/components/study/Library";
import { useRecentStudy } from "@/components/study/ResumeStudy";
import { resolveSaved, type SavedLesson } from "@/lib/course/saved";
import { matchesStudyQuery } from "@/lib/study-catalogue";
import { plural } from "@/lib/flashcards/browse";
import type { StudyProgress } from "@/lib/flashcards/stats";
import { nextAction, type DashboardSubject } from "@/lib/study-dashboard";
import WeeklyGoal from "./WeeklyGoal";

type Props = {
  account?: string;
  name: string;
  sitting?: string;
  subjects: DashboardSubject[];
  unmatched: string[];
  savedLessons: SavedLesson[];
  decks: { href: string; title: string; cardCount: number; name: string }[];
  dailyGoal: ReactNode;
  subjectProgress: ReactNode;
  progress: StudyProgress[] | null;
};

const textLink =
  "inline-flex min-h-11 items-center gap-2 text-sm font-medium text-sky-700 hover:underline";
const action =
  "inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800";

export default function Dashboard({
  account,
  name,
  sitting,
  subjects,
  unmatched,
  savedLessons,
  decks,
  progress,
  dailyGoal,
  subjectProgress,
}: Props) {
  const { saved, toggle, failed } = useSaved();
  const { saved: savedDecks } = useSaved("ralevel.savedDecks");
  const { saved: savedSections, toggle: toggleSection, failed: sectionsFailed } = useSavedSections();
  const { last } = useRecentStudy();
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
  const bookmarked = savedDecks.flatMap((href) =>
    decks.filter(
      (d) => d.href === href && !progress?.some((p) => p.href === href),
    ),
  );
  const next = nextAction(progress ?? [], last, bookmarked[0], selected[0]);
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
            <Settings2 size={17} />
            Profile settings
          </Link>
        ) : (
          <Link className={textLink} href="/sign-in?redirect_url=/dashboard">
            Sign in to track flashcard progress <ArrowRight size={16} />
          </Link>
        )}
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="relative isolate flex min-w-0 flex-col items-start justify-center overflow-hidden rounded-3xl bg-gradient-to-br from-sky-50 via-cyan-50 to-sky-200 p-6 sm:px-10 sm:py-8">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 opacity-40 [background-image:radial-gradient(#0e91b5_0.9px,transparent_1px)] [background-size:17px_17px] [mask-image:linear-gradient(115deg,transparent_42%,black)]"
          />
          <p className="flex items-center gap-2 text-sm font-semibold text-sky-800">
            <Sparkles size={17} />
            Up next
          </p>
          <h2 className="mt-3 max-w-full break-words text-2xl font-semibold tracking-tight sm:text-3xl">
            {next.title}
          </h2>
          <p className="mb-5 mt-2 max-w-md text-sm leading-relaxed text-slate-600 sm:text-base">
            {next.detail}
          </p>
          {next.href === "#subjects" ? (
            <button onClick={openPicker} className={action}>
              {next.action}
              <Plus size={17} />
            </button>
          ) : (
            <Link className={action} href={next.href}>
              {next.action}
              <ArrowRight size={17} />
            </Link>
          )}
        </section>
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
          <WeeklyGoal />
        )}
      </div>
      <div className="mt-8 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
        <div className="min-w-0">
          <section id="subjects">
            <div className="mb-3 flex min-h-11 items-center justify-between gap-2">
              <h2 className="study-section">My subjects</h2>
              {selected.length > 0 && (
                <button className={textLink} onClick={openPicker}>
                  <Plus size={16} />
                  Manage
                </button>
              )}
            </div>
            {failed && <p role="status">Your browser is blocking bookmarks.</p>}
            {selected.length ? (
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                {selected.map((s) => {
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
                      {sectionsFor(s.slug).length > 0 && (
                        <SavedSections
                          id={s.slug === firstSaved ? "saved" : undefined}
                          items={sectionsFor(s.slug)}
                          onRemove={toggleSection}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    "mathematics",
                    "physics",
                    "chemistry",
                    "biology",
                    "computer-science",
                    "economics",
                  ]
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
                              <Plus
                                className="text-slate-400 group-hover:text-sky-700"
                                size={17}
                              />
                            </span>
                            {s.subject}
                          </button>
                        ),
                    )}
                </div>
                <button onClick={openPicker} className={textLink + " mt-2"}>
                  All subjects <ArrowRight size={16} />
                </button>
              </>
            )}
            {sectionsFailed && <p role="status" className="mt-3 text-sm text-slate-600">Your browser is blocking saved sections.</p>}
            {unlisted.length > 0 && (
              <div className="mt-4">
                <SavedSections id={firstSaved ? undefined : "saved"} items={unlisted} onRemove={toggleSection} />
              </div>
            )}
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
              <ChevronRight size={16} />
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
                  Continue →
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
                <Layers className="mb-4 text-sky-700" size={24} />
                <h3 className="font-semibold tracking-tight">
                  Start your first deck
                </h3>
                <p className="my-2 text-sm leading-relaxed text-slate-600">
                  {account
                    ? "See how many cards you’ve learned and when they’re due for review."
                    : "Bookmark a deck to keep it here. Sign in to save your ratings and review schedule."}
                </p>
                <Link className={textLink} href="/flashcards">
                  Explore flashcards <ArrowRight size={16} />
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
                  <Check size={17} />
                ) : (
                  <Plus size={17} />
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
