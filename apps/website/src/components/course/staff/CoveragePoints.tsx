import { LEVEL_LABELS, PART_NAMES, type Level, type Part, type PartState, type PointCoverage } from "@/lib/course/content/coverage";
import { plainLine } from "@/lib/course/content/plain";
import { itemHref, newQuestionHref } from "@/lib/course/content/staff-urls";
import { Check, ChevronDown, Clock, Copy, EyeOff, Minus, RefreshCw } from "lucide-react";
import Link from "next/link";
import { Pill, card, plural } from "./ui";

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
  approved: "bg-indigo-50 text-indigo-800",
  written: "bg-slate-100 text-slate-700",
  missing: "bg-rose-50 text-rose-800",
};

/** Each syllabus point, how far it has got, and what stops it going further. */
export default function CoveragePoints({ points, topicId }: { points: readonly PointCoverage[]; topicId: string }) {
  return (
    <ul className={`mt-6 divide-y divide-slate-100 ${points.length ? card : ""}`}>
      {points.map((point) => {
        const needed = point.parts.filter((p) => p.key !== "cards");
        const done = needed.filter((p) => p.state === "ready").length;
        return (
          <li key={point.id}>
            <details className="group/point" open={points.length === 1}>
              <summary className="flex cursor-pointer list-none items-start gap-4 px-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600 sm:px-5 [&::-webkit-details-marker]:hidden">
                <span className="w-12 shrink-0 pt-px text-sm font-semibold tabular-nums text-slate-900">{point.id}</span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-[15px] leading-snug text-slate-800">{point.summary}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                    <Pill className={LEVEL_TONES[point.level]}>{LEVEL_LABELS[point.level]}</Pill>
                    {!point.approved && `${done} of ${needed.length} parts approved`}
                    {point.reports > 0 && <Pill className="bg-amber-50 text-amber-900">{plural(point.reports, "report")}</Pill>}
                  </span>
                </span>
                <ChevronDown aria-hidden size={18} className="mt-0.5 shrink-0 text-slate-400 group-open/point:rotate-180 motion-safe:transition-transform" />
              </summary>
              <ul className="space-y-1 px-4 pb-4 sm:pl-[84px] sm:pr-5">
                {point.parts.map((part) => (
                  <PartRow key={part.key} part={part} topicId={topicId} />
                ))}
              </ul>
              {point.approved && point.blockers.length > 0 && (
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
  );
}

function PartRow({ part, topicId }: { part: Part; topicId: string }) {
  const { label, icon: Icon, tone } = STATES[part.state];
  const optional = part.key === "cards" && part.state === "missing";
  const count = part.need > 1 ? `${part.have} that count, ${part.need} needed` : part.key === "cards" && part.have ? plural(part.have, "card") : null;
  return (
    <li className="flex flex-wrap items-center gap-x-4 text-sm">
      <span className="flex min-h-11 min-w-0 flex-1 basis-56 items-center gap-2.5 text-slate-800">
        <Icon aria-hidden size={16} className={`shrink-0 ${optional ? "text-slate-400" : tone}`} />
        <span>
          {PART_NAMES[part.key]}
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
              , {PART_NAMES[part.key]}, {STATES[item.state].label}
            </span>
          </Link>
        ))}
        {part.state === "missing" && part.key !== "cards" && part.key !== "notes" && part.key !== "example" && part.key !== "quick" && part.key !== "write" && (
          <Link href={newQuestionHref(topicId)} className="inline-flex min-h-11 items-center font-medium text-sky-700 hover:underline">
            Write one
          </Link>
        )}
      </span>
    </li>
  );
}
