import Frame, { Filters } from "@/components/course/staff/Frame";
import { Pill, card, plural } from "@/components/course/staff/ui";
import { COVERAGE_FILTERS, coverageTotals, inFilter, LEVEL_LABELS, PART_NAMES as PARTS, pointCoverage, reviewTime, type CoverageFilter, type Level, type Part, type PartState } from "@/lib/course/content/coverage";
import { guardSection } from "@/lib/admin-access/page-guard";
import { openStaffPage } from "@/lib/course/content/staff-page";
import { STAFF_BASE, itemHref, newQuestionHref } from "@/lib/course/content/staff-urls";
import { listItems } from "@/lib/course/content/store";
import { plainLine } from "@/lib/course/content/views";
import { pointKey } from "@/lib/course/ids";
import { questionBanks } from "@/lib/course/questions";
import { countOpenReports } from "@/lib/course/reports-server";
import { getLinkedAssets } from "@/lib/course/server";
import { Check, ChevronDown, Clock, Copy, Minus, RefreshCw, EyeOff } from "lucide-react";
import Link from "next/link";
import TopicPicker from "./TopicPicker";

export const dynamic = "force-dynamic";
export const metadata = { title: "Coverage | Physics 9702" };

const STATES: Record<PartState, { label: string; icon: typeof Check; tone: string }> = {
  ready: { label: "Ready", icon: Check, tone: "text-emerald-700" },
  waiting: { label: "Waiting for review", icon: Clock, tone: "text-sky-700" },
  outdated: { label: "Notes changed since", icon: RefreshCw, tone: "text-amber-700" },
  hidden: { label: "Hidden from students", icon: EyeOff, tone: "text-amber-700" },
  repeated: { label: "Already counted elsewhere", icon: Copy, tone: "text-amber-700" },
  missing: { label: "Missing", icon: Minus, tone: "text-rose-700" },
};
const LEVEL_TONES: Record<Level, string> = {
  pilot: "bg-emerald-50 text-emerald-800",
  reviewed: "bg-sky-50 text-sky-800",
  written: "bg-slate-100 text-slate-700",
  missing: "bg-rose-50 text-rose-800",
};

export default async function CoveragePage({ searchParams }: { searchParams: Promise<{ topic?: string; show?: string }> }) {
  const denied = await guardSection("courses");
  if (denied) return denied;
  const page = await openStaffPage();
  if (page.off) return page.off;
  const { entry, course } = page;
  const query = await searchParams;
  const chapters = entry.edition.chapters;
  const written = chapters.flatMap((c) => c.topics).filter((t) => t.points.length > 0);
  const topic = chapters.flatMap((c) => c.topics).find((t) => t.id === query.topic) ?? written[0];
  const filter = (query.show && query.show in COVERAGE_FILTERS ? query.show : "all") as CoverageFilter;
  const stage = chapters.find((c) => c.topics.includes(topic))!.stage;

  const [items, reports, assets] = await Promise.all([
    listItems(course),
    countOpenReports(course),
    getLinkedAssets(course, topic.id).catch(() => null),
  ]);
  const cards = Object.fromEntries(topic.points.map((p) => [p.id, assets?.flashcards[pointKey(course, stage, p.id)] ?? 0]));
  const points = pointCoverage(entry, questionBanks(course).find((b) => b.topicId === topic.id), items, topic.id, { cards, reports });
  const shown = points.filter((p) => inFilter(p, filter));
  const totals = coverageTotals(points);
  const time = reviewTime(items, topic.id, totals.reviewed);
  const href = (show: CoverageFilter) => `${STAFF_BASE}/coverage?topic=${topic.id}${show === "all" ? "" : `&show=${show}`}`;

  return (
    <Frame
      tab="coverage"
      years={entry.edition.years}
      waiting={items.filter((i) => i.review?.status === "waiting").length}
      reports={[...reports.values()].reduce((a, b) => a + b, 0)}
    >
      <TopicPicker
        current={topic.id}
        stages={entry.edition.stages.map(({ id, label }) => ({
          label,
          topics: chapters
            .filter((c) => c.stage === id)
            .flatMap((c) => c.topics.map((t) => ({ id: t.id, label: `${t.id} ${t.title}${t.points.length ? "" : " (not started)"}` }))),
        }))}
      />
      {points.length === 0 ? (
        <p className="mt-10 text-center text-sm text-slate-600">The syllabus points for {topic.id} haven’t been added yet, so there’s nothing to check.</p>
      ) : (
        <>
          <p className="mb-5 mt-6 text-slate-700">
            <strong className="font-semibold text-slate-900">
              {totals.pilotReady} of {plural(points.length, "syllabus point")} ready for a pilot.
            </strong>{" "}
            {totals.reviewed} reviewed, {totals.written} written.{" "}
            {time.minutes >= 1 && `${plural(Math.round(time.minutes), "minute")} of reviewing so far`}
            {time.perPoint !== null && time.minutes >= 1 ? `, about ${plural(Math.max(1, Math.round(time.perPoint)), "minute")} for each point that’s reviewed.` : time.minutes >= 1 && "."}
          </p>
          <Filters
            label="Show points"
            current={filter}
            options={(Object.keys(COVERAGE_FILTERS) as CoverageFilter[]).map((id) => ({
              id,
              label: COVERAGE_FILTERS[id],
              href: href(id),
              count: points.filter((p) => inFilter(p, id)).length,
            }))}
          />
          {shown.length === 0 && <p className="mt-10 text-center text-sm text-slate-600">No points here.</p>}
          <ul className={`mt-6 divide-y divide-slate-100 ${shown.length ? card : ""}`}>
            {shown.map((point) => {
              const needed = point.parts.filter((p) => p.key !== "cards");
              const done = needed.filter((p) => p.state === "ready").length;
              return (
                <li key={point.id}>
                  <details className="group/point" open={shown.length === 1}>
                    <summary className="flex cursor-pointer list-none items-start gap-4 px-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600 sm:px-5 [&::-webkit-details-marker]:hidden">
                      <span className="w-12 shrink-0 pt-px text-sm font-semibold tabular-nums text-slate-900">{point.id}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-[15px] leading-snug text-slate-800">{point.summary}</span>
                        <span className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                          <Pill className={LEVEL_TONES[point.level]}>{LEVEL_LABELS[point.level]}</Pill>
                          {!point.reviewed && `${done} of ${needed.length} parts approved`}
                          {point.reports > 0 && <Pill className="bg-amber-50 text-amber-900">{plural(point.reports, "report")}</Pill>}
                        </span>
                      </span>
                      <ChevronDown aria-hidden size={18} className="mt-0.5 shrink-0 text-slate-400 group-open/point:rotate-180 motion-safe:transition-transform" />
                    </summary>
                    <ul className="space-y-1 px-4 pb-4 sm:pl-[84px] sm:pr-5">
                      {point.parts.map((part) => (
                        <PartRow key={part.key} part={part} topicId={topic.id} />
                      ))}
                    </ul>
                    {point.reviewed && point.blockers.length > 0 && (
                      <div className="mx-4 mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950 sm:ml-[84px] sm:mr-5">
                        <p className="font-semibold">Before a pilot</p>
                        <ul className="mt-1 list-disc space-y-1 pl-5">
                          {point.blockers.map((b) => (
                            <li key={b}>{b}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </details>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Frame>
  );
}

function PartRow({ part, topicId }: { part: Part; topicId: string }) {
  const { label, icon: Icon, tone } = STATES[part.state];
  const optional = part.key === "cards" && part.state === "missing";
  const count = part.need > 1 ? `${part.have} of ${part.need} ready` : part.key === "cards" && part.have ? plural(part.have, "card") : null;
  return (
    <li className="flex flex-wrap items-center gap-x-4 text-sm">
      <span className="flex min-h-11 min-w-0 flex-1 basis-56 items-center gap-2.5 text-slate-800">
        <Icon aria-hidden size={16} className={`shrink-0 ${optional ? "text-slate-400" : tone}`} />
        <span>
          {PARTS[part.key]}
          <span className="block text-slate-500">
            {optional ? "None linked yet. Not needed to be ready." : [part.state === "missing" && part.written ? "Needs one more" : label, count].filter(Boolean).join(", ")}
          </span>
          {part.text && <span className="block text-slate-500">Counted: “{plainLine(part.text, 140)}”</span>}
          {part.why && <span className="block text-amber-800">{part.why}</span>}
        </span>
      </span>
      <span className="flex flex-wrap gap-x-4">
        {part.items.map((item, i) => (
          <Link
            key={item.ref}
            href={`${itemHref({ ...item, topicId })}${part.block ? `#${part.block}` : ""}`}
            className="inline-flex min-h-11 items-center font-medium text-sky-700 hover:underline"
          >
            {part.items.length > 1 ? `Open ${i + 1}` : "Open"}
            <span className="sr-only">
              , {PARTS[part.key]}, {STATES[item.state].label}
            </span>
          </Link>
        ))}
        {part.state === "missing" && part.key !== "cards" && part.key !== "notes" && part.key !== "example" && (
          <Link href={newQuestionHref(topicId)} className="inline-flex min-h-11 items-center font-medium text-sky-700 hover:underline">
            Write one
          </Link>
        )}
      </span>
    </li>
  );
}
