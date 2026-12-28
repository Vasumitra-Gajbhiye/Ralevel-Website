"use client";

import ReturnLink from "@/components/course/ReturnLink";
import BackLink from "@/components/flashcards/BackLink";
import { StudyFilter, Choice } from "@/components/study/Library";
import {
  SubjectIcon,
  SaveSubject,
  useSaved,
} from "@/components/study/SubjectGrid";
import { matchesStudyQuery } from "@/lib/study-catalogue";
import type { ResourceGroup, StudyResource } from "@/lib/study-resources";
import { cldThumb } from "@/lib/cloudinary";
import { PiArrowRightBold, PiArrowUpRightBold, PiCardsThree } from "react-icons/pi";
import Image from "next/image";
import Link from "next/link";
import analytics from "@/lib/analytics/browser";
import { useState, useEffect } from "react";

type Props = {
  subject: string;
  slug: string;
  groups: ResourceGroup[];
  flashcards: boolean;
  /** Courses with lessons in syllabus order. */
  courses: { href: string; title: string; detail: string }[];
};

function ResourceRow({
  item,
  section,
  subject,
}: {
  item: StudyResource;
  section: string;
  subject: string;
}) {
  const [failed, setFailed] = useState(false);
  function track() {
    if (section === "notes")
      analytics.capture("resource_link_clicked", {
        resource_type: "notes",
        resource_title: item.title,
        subject,
      });
    if (section === "papers")
      analytics.capture("resource_link_clicked", {
        resource_type: "past_paper",
        paper_year: item.year,
        paper_board: item.board,
        subject,
      });
  }
  return (
    <li>
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={track}
        className="group flex items-center gap-4 rounded-lg px-2 py-4 hover:bg-sky-50"
      >
        {item.image && !failed && (
          <Image
            unoptimized
            src={
              item.image.startsWith("https://")
                ? item.image
                : cldThumb(item.image, 48)
            }
            onError={() => setFailed(true)}
            width={48}
            height={48}
            alt=""
            className="size-12 shrink-0 rounded-lg object-contain"
          />
        )}
        <span className="min-w-0 flex-1 break-words text-sm leading-relaxed">
          <span className="block font-medium text-slate-800 group-hover:text-sky-700">
            {item.title}
          </span>
          {item.detail && (
            <span className="mt-0.5 block text-slate-500">{item.detail}</span>
          )}
        </span>
        <PiArrowUpRightBold aria-hidden size={17} className="shrink-0 text-sky-700" />
      </a>
    </li>
  );
}

function Section({
  group,
  query,
  subject,
}: {
  group: ResourceGroup;
  query: string;
  subject: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [board, setBoard] = useState("");
  const [year, setYear] = useState("");
  const { items, label, id } = group;
  const papers = id === "papers" && items.some((item) => item.year);
  useEffect(() => {
    if (!papers) return;
    const params = new URLSearchParams(window.location.search);
    const board = params.get("board");
    const year = params.get("year");
    if (board && items.some((i) => i.board === board)) setBoard(board);
    if (year && items.some((i) => i.year === year)) setYear(year);
  }, [papers, items]);
  const filtered = items.filter(
    (i) =>
      (!board || board === i.board) &&
      (!year || year === i.year) &&
      matchesStudyQuery([label, i.title, i.detail].join(" "), query),
  );
  if (query && !filtered.length && !board && !year) return null;
  const limit = 6;
  return (
    <section id={id} className="border-b border-slate-200 pb-6">
      <h2 className="mb-2 text-xl font-semibold tracking-tight">
        {label}{" "}
        <span className="ml-1 text-sm font-normal text-slate-500">
          {filtered.length}
        </span>
      </h2>
      {papers && (
        <div className="my-4 grid grid-cols-2 gap-3 sm:flex">
          <Choice
            label="board"
            value={board}
            onChange={setBoard}
            options={[...new Set(items.map((i) => i.board!))].sort()}
          />
          <Choice
            label="year"
            value={year}
            onChange={setYear}
            options={[...new Set(items.map((i) => i.year!))]}
          />
        </div>
      )}
      {filtered.length === 0 && (
        <p role="status" className="text-sm text-slate-600">
          No papers match these filters.{" "}
          <button
            className="text-sky-700 underline"
            onClick={() => {
              setBoard("");
              setYear("");
            }}
          >
            Reset filters
          </button>
        </p>
      )}
      <ul className="divide-y divide-slate-100">
        {(expanded ? filtered : filtered.slice(0, limit)).map((item, index) => (
          <ResourceRow
            key={item.href + index}
            item={item}
            section={id}
            subject={subject}
          />
        ))}
      </ul>
      {filtered.length > limit && (
        <button
          className="min-h-11 rounded-lg px-2 text-sm font-medium text-sky-700 hover:underline"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Show less" : "Show all " + filtered.length}
        </button>
      )}
    </section>
  );
}

export default function ResourceClient({
  slug,
  subject,
  groups,
  flashcards,
  courses,
}: Props) {
  const [query, setQuery] = useState("");
  const { saved, toggle, failed } = useSaved();
  // A streamed route can finish mounting after the browser has tried the fragment.
  useEffect(() => {
    let frame: number;
    function revealSection() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const id = window.location.hash.slice(1);
        if (groups.some((group) => group.id === id))
          document.getElementById(id)?.scrollIntoView({ block: "start" });
      });
    }
    revealSection();
    window.addEventListener("hashchange", revealSection);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", revealSection);
    };
  }, [slug, groups]);
  const shown = groups.filter((g) =>
    g.items.some((i) =>
      matchesStudyQuery([g.label, i.title, i.detail].join(" "), query),
    ),
  );
  return (
    <div className="study-wrap pb-20 pt-9 text-slate-900">
      <ReturnLink className="mb-2" />
      <BackLink href="/resources">All subjects</BackLink>
      <div className="mb-6 mt-4 flex flex-wrap items-center gap-3">
        <SubjectIcon slug={slug} />
        <h1 className="study-title">{subject}</h1>
        <SaveSubject
          subject={subject}
          slug={slug}
          saved={saved}
          toggle={toggle}
        />
        {flashcards && (
          <Link
            href={"/flashcards/" + slug}
            className="flex min-h-11 items-center gap-2 rounded-xl bg-sky-700 px-4 text-sm font-medium text-white hover:bg-sky-800 sm:ml-auto"
          >
            <PiCardsThree aria-hidden size={18} />
            Flashcards
          </Link>
        )}
      </div>
      {failed && <p role="status">Your browser is blocking saved subjects.</p>}
      {courses.map((course) => (
        <Link
          key={course.href}
          href={course.href}
          className="mb-5 flex min-h-12 items-center justify-between gap-3 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900 hover:bg-sky-100"
        >
          <span>
            <span className="font-semibold">{course.title} course</span> ·{" "}
            {course.detail} lessons in syllabus order
          </span>
          <PiArrowRightBold aria-hidden size={17} className="shrink-0" />
        </Link>
      ))}
      <StudyFilter
        query={query}
        setQuery={setQuery}
        placeholder={"Search " + subject + " resources"}
      />
      <div className="mt-8 grid items-start gap-7 md:grid-cols-[220px_minmax(0,1fr)] lg:gap-14">
        <nav
          aria-label="Resource sections"
          className="flex flex-wrap gap-1 text-sm text-slate-600 md:sticky md:top-24 md:flex-col"
        >
          {shown.map((g) => (
            <a
              key={g.id}
              className="rounded-lg bg-sky-50 px-3 py-3 font-medium hover:bg-sky-100 hover:text-sky-800 md:bg-transparent"
              href={"#" + g.id}
            >
              {g.label}
            </a>
          ))}
          <a
            href="https://forms.gle/hAaHLimxKMB5WN4w9"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-3 text-sky-700 hover:underline"
          >
            Contribute a resource <PiArrowUpRightBold aria-hidden size={13} className="inline" />
          </a>
        </nav>
        <div className="space-y-8">
          {!shown.length && (
            <p role="status">
              {query
                ? "No matches. Try another title, source or year."
                : "No resources available yet."}
            </p>
          )}
          {shown.map((group) => (
            <Section
              key={group.id}
              group={group}
              query={query.trim()}
              subject={subject}
            />
          ))}
          <section id="community" className="text-sm text-slate-600">
            Need help with {subject}? Ask on{" "}
            <a
              className="text-sky-700 underline"
              href="https://discord.gg/vS7eTFKZfD"
            >
              Discord
            </a>{" "}
            or{" "}
            <a
              className="text-sky-700 underline"
              href="https://www.reddit.com/r/alevel/"
            >
              Reddit
            </a>
            .
          </section>
        </div>
      </div>
    </div>
  );
}
