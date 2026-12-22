import { QuestionView, SectionView } from "@/components/course/staff/BodyView";
import { ConfirmButton, DecideBar, HideButton, ReasonButton, RestoreButton, ShowButton, type Target } from "@/components/course/staff/Decide";
import Diff from "@/components/course/staff/Diff";
import PhonePreview from "@/components/course/staff/PhonePreview";
import { Pill, StatusPill, card, onDay, plural, primary, secondary } from "@/components/course/staff/ui";
import { pointCoverage } from "@/lib/course/content/coverage";
import { checkBody, checkContext, glossarySlugs } from "@/lib/course/content/staff";
import { fieldName } from "@/lib/course/content/findings";
import { guardSection } from "@/lib/admin-access/page-guard";
import { openStaffPage } from "@/lib/course/content/staff-page";
import { STAFF_BASE, editHref, itemHref, previewHref } from "@/lib/course/content/staff-urls";
import { getItem, listItems } from "@/lib/course/content/store";
import {
  REASONS,
  hiddenUpTo,
  independentlyReviewed,
  isHidden,
  latestRevision,
  liveRevision,
  reviewersOf,
  revisionOf,
  shownRevision,
  statusOf,
  writerOf,
  type Item,
  type ItemEvent,
  type QuestionBody,
  type Reason,
  type SectionBody,
} from "@/lib/course/content/types";
import { listRows, madeBy, planSection } from "@/lib/course/content/views";
import { questionBanks } from "@/lib/course/questions";
import { REPORT_LABELS } from "@/lib/course/reports";
import { listReports } from "@/lib/course/reports-server";
import PracticeAttempt from "@/models/practiceAttempt";
import { ChevronDown, ChevronLeft, PencilLine, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Review | Physics 9702" };

type Props = {
  params: Promise<{ kind: string; topicId: string; ref: string }>;
  searchParams: Promise<{ revision?: string; with?: string }>;
};

const num = (value: string | undefined) => (value && /^\d{1,4}$/.test(value) ? Number(value) : null);

export default async function ItemPage({ params, searchParams }: Props) {
  const denied = await guardSection("courses");
  if (denied) return denied;
  const page = await openStaffPage();
  if (page.off) return page.off;
  const { entry, actor, course } = page;
  const { kind, topicId, ref } = await params;
  if (kind !== "section" && kind !== "question") notFound();
  const [item, items, query] = await Promise.all([getItem({ course, kind, topicId, ref }), listItems(course), searchParams]);
  if (!item) notFound();

  const status = statusOf(item);
  const latest = latestRevision(item);
  const live = liveRevision(item);
  const shown = shownRevision(item);
  const hidden = isHidden(item);
  const current = revisionOf(item, num(query.revision) ?? latest);
  const bank = questionBanks(course).find((b) => b.topicId === topicId);
  const question = kind === "question" ? ((current?.body ?? item.draft?.body) as QuestionBody | undefined) : undefined;
  const section = kind === "section" ? ref : bank?.skills.find((s) => s.id === question?.skill)?.section;
  const plan = section ? planSection(entry, topicId, section) : undefined;
  const skill = bank?.skills.find((s) => s.id === question?.skill)?.title;
  const title = kind === "question" ? (skill ? skill[0].toUpperCase() + skill.slice(1) : "New question") : (plan?.title ?? ref);

  if (!current) {
    return (
      <Shell title={title} item={item} status={<StatusPill status={status} />}>
        <div className={`${card} px-5 py-8 text-center`}>
          <p className="text-slate-700">{item.draft ? `${item.draft.by.name} has started this, but it hasn’t been sent for review.` : "Nothing has been written here yet."}</p>
          <Link href={editHref(item)} className={`${primary} mt-5`}>
            <PencilLine aria-hidden size={16} />
            {item.draft ? "Continue writing" : "Write it"}
          </Link>
        </div>
      </Shell>
    );
  }

  const revision = current.revision;
  const deciding = item.review?.status === "waiting" && item.review.revision === revision;
  // The version to compare with: the last one someone decided on, or the one asked for.
  const sentBack = item.history.filter((h) => h.type === "changes_requested" && h.revision < revision).at(-1)?.revision ?? 0;
  const liveBefore = item.approvals.filter((a) => a.revision < revision).at(-1)?.revision ?? 0;
  const bases = [...new Set([sentBack, liveBefore].filter(Boolean))].sort((a, b) => b - a);
  const wanted = num(query.with);
  const base = revisionOf(item, wanted && wanted !== revision ? wanted : (bases[0] ?? 0));

  const [glossary, reports, answers] = await Promise.all([
    glossarySlugs(entry, topicId),
    listReports(course, kind === "question" ? { topicId, question: ref } : { topicId, section: ref }).catch(() => []),
    kind === "question" ? PracticeAttempt.countDocuments({ course, question: ref }).catch(() => 0) : 0,
  ]);
  const findings = checkBody(kind, ref, current.body, checkContext(entry, items, topicId, ref, glossary));
  const points = question ? question.points : (plan?.points ?? []);
  const statements = entry.edition.chapters.flatMap((c) => c.topics).find((t) => t.id === topicId)?.points ?? [];
  const rows = listRows(entry, items, new Map());
  const waiting = rows.filter((r) => r.status === "waiting" && r.id !== item._id);
  const here = rows.findIndex((r) => r.id === item._id);
  const nextRow = rows.slice(here + 1).find((r) => waiting.includes(r)) ?? waiting[0];
  const target: Target = { course, kind, topicId, ref, version: item.version };
  const lastRequest = status === "sent_back" || status === "draft" ? item.history.findLast((h) => h.type === "changes_requested") : undefined;
  const mixUps = Object.fromEntries((bank?.misconceptions ?? []).map((m) => [m.id, m.label]));
  // What stops this item counting towards a syllabus point, as the coverage page works it out.
  const parts = pointCoverage(entry, bank, items, topicId).flatMap((p) => p.parts);
  const repeats =
    kind === "question"
      ? [...new Set(parts.flatMap((p) => p.items.flatMap((i) => (i.repeats && i.ref === ref ? [i.repeats.of] : i.repeats?.of === ref ? [i.ref] : []))))].map((about) => ({ about, label: about }))
      : [...new Set(parts.flatMap((p) => (p.state === "repeated" && p.name && p.items[0]?.ref === ref ? [p.name] : [])))].map((about) => ({ about, label: about.replace(/^quick-(\d+)$/, "quick statement $1") }));

  return (
    <Shell
      title={title}
      item={item}
      status={
        <>
          <StatusPill status={status} />
          {hidden && status !== "hidden" && <Pill>Hidden from students</Pill>}
          {shown && !hidden && (shown !== revision || status !== "approved") && (
            <Pill>{live ? `Students have version ${shown}` : "First draft, shown on this local site only"}</Pill>
          )}
        </>
      }
      meta={[
        kind === "question" ? `Question ${ref}` : "Notes and quick revision",
        `Version ${revision}`,
        `${madeBy(current.origin, current.by.name)}, ${onDay(current.at)}`,
      ].join(" · ")}
      action={
        <Link href={editHref(item)} className={status === "sent_back" || status === "draft" ? primary : secondary}>
          <PencilLine aria-hidden size={16} />
          {item.draft ? "Continue editing" : status === "sent_back" ? "Fix it" : "Edit"}
        </Link>
      }
    >
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_387px]">
        <div className="min-w-0 space-y-6">
          {revision !== latest && (
            <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-700">
              This is an older version.{" "}
              <Link href={itemHref(item)} className="font-medium text-sky-700 underline underline-offset-2">
                See version {latest}
              </Link>
            </p>
          )}
          {lastRequest && (
            <Notice title={`${lastRequest.by.name} asked for changes to version ${lastRequest.revision}`}>
              <p>{(lastRequest.reasons ?? []).map((r) => REASONS[r as Reason] ?? r).join(", ")}</p>
              <p className="mt-1 whitespace-pre-wrap">{lastRequest.note}</p>
            </Notice>
          )}
          {reports.length > 0 && (
            <Notice title={`${plural(reports.length, "open report")} from students`}>
              <ul className="space-y-1">
                {reports.slice(0, 5).map((r) => (
                  <li key={r.id}>
                    {REPORT_LABELS[r.category]} on version {r.revision}
                    {r.note && `: “${r.note}”`}
                  </li>
                ))}
              </ul>
              <Link href={`${STAFF_BASE}/reports`} className="mt-1 inline-flex min-h-11 items-center font-medium underline underline-offset-2">
                Open reports
              </Link>
            </Notice>
          )}
          {current.note && (
            <p className="text-[15px] text-slate-700">
              <span className="font-medium text-slate-900">{current.by.name}:</span> {current.note}
            </p>
          )}
          {base && (
            <section className={`${card} p-5 sm:p-6`}>
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="text-lg font-semibold text-slate-900">What changed</h2>
                <p className="text-sm text-slate-500">
                  Compared with version {base.revision}
                  {base.revision === live ? ", which students have" : base.revision === sentBack ? ", which was sent back" : ""}
                  {bases
                    .filter((b) => b !== base.revision)
                    .map((b) => (
                      <Link key={b} href={`${itemHref(item, revision)}&with=${b}`} className="ml-2 text-sky-700 underline underline-offset-2">
                        Compare with version {b}
                      </Link>
                    ))}
                </p>
              </div>
              <Diff before={base.body} after={current.body} />
            </section>
          )}
          <Fold title={kind === "question" ? "Question, answers and solution" : "Notes and quick revision"} open={!base || !deciding}>
            {kind === "question" ? <QuestionView body={current.body as QuestionBody} mixUps={mixUps} /> : <SectionView id={ref} body={current.body as SectionBody} />}
          </Fold>
          <Fold title="History">
            <History item={item} target={target} canReview={actor.canReview} />
          </Fold>
          {!deciding && shown !== null && (
            <div className="flex flex-wrap gap-x-6">
              {!hidden ? <HideButton target={target} answers={answers} /> : actor.canReview && <ShowButton target={target} />}
            </div>
          )}
        </div>
        <aside className="space-y-6">
          <PhonePreview full={previewHref(item, revision)} quick={kind === "section" ? previewHref(item, revision, "quick") : undefined} title={title} />
          <section className="space-y-4 text-sm leading-relaxed text-slate-700">
            <h2 className="font-semibold text-slate-900">Check it against</h2>
            <ul className="space-y-2">
              {points.map((id) => (
                <li key={id} className="flex gap-3">
                  <span className="shrink-0 tabular-nums text-slate-500">{id}</span>
                  {statements.find((p) => p.id === id)?.summary}
                </li>
              ))}
            </ul>
            <p>
              <a href={entry.edition.source.syllabusUrl} target="_blank" rel="noreferrer" className="font-medium text-sky-700 underline underline-offset-2">
                Official syllabus
              </a>
              , {entry.edition.source.version}
            </p>
            {current.source && <p>Source given: {current.source}</p>}
          </section>
          <Evidence findings={findings} current={current} />
          {live !== null && live === revision && !hidden && (
            <Checked item={item} revision={revision}>
              {actor.canReview && writerOf(item, revision) !== actor.userId && (
                <div className="flex flex-col items-start">
                  {!reviewersOf(item, revision).includes(actor.userId) && <ConfirmButton target={target} revision={revision} />}
                  {repeats.map(({ about, label }) => (
                    <ReasonButton key={about} target={target} revision={revision} noteKind={kind === "question" ? "distinct" : "shared"} about={about} label={label} />
                  ))}
                </div>
              )}
            </Checked>
          )}
        </aside>
      </div>
      {deciding &&
        (actor.canReview ? (
          <DecideBar
            target={target}
            revision={revision}
            own={current.by.userId === actor.userId}
            visible={shown !== null && !hidden}
            next={nextRow ? itemHref(nextRow) : STAFF_BASE}
          />
        ) : (
          <p className="mt-8 rounded-2xl border border-slate-200 px-5 py-4 text-sm text-slate-600">Someone who can approve lessons decides on this version.</p>
        ))}
    </Shell>
  );
}

function Shell({ title, item, status, meta, action, children }: { title: string; item: Item; status: ReactNode; meta?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl tracking-normal">
      <Link href={STAFF_BASE} className="inline-flex min-h-11 items-center gap-1 rounded-sm text-sm text-slate-600 hover:text-sky-700">
        <ChevronLeft aria-hidden size={16} />
        Review
      </Link>
      <header className="mb-6 mt-1 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="break-words text-xl font-semibold leading-snug text-slate-900 sm:text-2xl">{title}</h1>
          <p className="mt-1.5 break-words text-sm text-slate-500">{meta ?? (item.kind === "question" ? `Question ${item.ref}` : "Notes and quick revision")}</p>
          <div className="mt-3 flex flex-wrap gap-2">{status}</div>
        </div>
        {action}
      </header>
      {children}
    </div>
  );
}

const Notice = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="rounded-2xl bg-amber-50 px-5 py-4 text-sm leading-relaxed text-amber-950">
    <p className="font-semibold">{title}</p>
    <div className="mt-1">{children}</div>
  </div>
);

function Fold({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className={`group/fold ${card}`}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-5 py-3 text-lg font-semibold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 sm:px-6 [&::-webkit-details-marker]:hidden">
        <h2>{title}</h2>
        <ChevronDown aria-hidden size={18} className="shrink-0 text-slate-400 group-open/fold:rotate-180 motion-safe:transition-transform" />
      </summary>
      <div className="px-5 pb-6 pt-1 sm:px-6">{children}</div>
    </details>
  );
}

function Evidence({ findings, current }: { findings: ReturnType<typeof checkBody>; current: Item["revisions"][number] }) {
  const { blind } = current;
  return (
    <section className="space-y-4 text-sm leading-relaxed text-slate-700">
      <div>
        <h2 className="font-semibold text-slate-900">Automatic checks</h2>
        {findings.length === 0 ? (
          <p className="mt-1">Nothing found. They check numbers, units, maths and links, not whether the Physics is right.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {findings.map((f) => (
              <li key={`${f.field}${f.message}`} className="flex gap-2.5">
                <TriangleAlert aria-hidden size={16} className={`mt-1 shrink-0 ${f.level === "problem" ? "text-rose-600" : "text-amber-600"}`} />
                <span>
                  {f.level === "problem" && <strong className="font-semibold">Must fix. </strong>}
                  {fieldName(f)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {blind && (
        <div>
          <h2 className="font-semibold text-slate-900">Second AI check</h2>
          <p className="mt-1">
            {blind.answer ? `Solved without seeing the answer: ${blind.answer}. ` : ""}
            {blind.working}
          </p>
          {blind.concerns.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {blind.concerns.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-slate-500">It agreed, but two AIs can make the same mistake. Work it out yourself.</p>
        </div>
      )}
    </section>
  );
}

/** Who has checked exactly what students get, and whether any of them didn't write it. */
function Checked({ item, revision, children }: { item: Item; revision: number; children?: ReactNode }) {
  const independent = independentlyReviewed(item);
  const writer = writerOf(item, revision);
  const names = new Map<string, string>();
  for (const a of item.approvals) names.set(a.by.userId, a.by.name);
  for (const n of item.notes ?? []) names.set(n.by.userId, n.by.name);
  const others = reviewersOf(item, revision).filter((id) => id !== writer).map((id) => names.get(id) ?? id);
  const reasons = (item.notes ?? []).filter((n) => n.revision === revision && n.kind !== "independent");
  return (
    <section className="space-y-2 text-sm leading-relaxed text-slate-700">
      <h2 className="font-semibold text-slate-900">Who has checked version {revision}</h2>
      {independent ? (
        <p>Checked by {others.join(" and ")}, who didn’t write it.</p>
      ) : (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-amber-950">
          Only the person who wrote it has approved it. It can’t count as ready for a pilot until someone else checks it.
        </p>
      )}
      {reasons.map((n) => (
        <p key={`${n.kind}${n.about}${n.by.userId}`} className="text-slate-600">
          {n.by.name}, on {n.kind === "distinct" ? `why it differs from ${n.about}` : `why ${n.about} teaches more than one point`}: {n.note}
        </p>
      ))}
      <p className="text-slate-500">This shows two different people were involved. It can’t show that either is a Physics teacher.</p>
      {children}
    </section>
  );
}

const NOTED: Record<string, string> = { independent: "recorded their own check of", distinct: "said why another question differs from", shared: "said why a block teaches two points in" };

const SAID: Record<ItemEvent["type"], (event: ItemEvent) => string> = {
  noted: (e) => `${NOTED[e.note?.split(":")[0] ?? ""] ?? "added a note to"} version ${e.revision}`,
  drafted: () => "started a new version",
  discarded: () => "threw away a draft",
  submitted: (e) => `sent version ${e.revision} for review`,
  changes_requested: (e) => `asked for changes to version ${e.revision}`,
  approved: (e) => `approved version ${e.revision}${e.own ? ", which they wrote" : ""}`,
  restored: (e) => `restored an earlier version as version ${e.revision}`,
  hidden: (e) => `hid version ${e.revision}`,
  shown: (e) => `showed version ${e.revision} again`,
};

function History({ item, target, canReview }: { item: Item; target: Target; canReview: boolean }) {
  const live = liveRevision(item);
  const busy = item.review?.status === "waiting";
  const approved = [...new Set(item.approvals.map((a) => a.revision))].filter((r) => r !== live && r > hiddenUpTo(item)).reverse();
  return (
    <div className="space-y-6 text-sm text-slate-700">
      {approved.length > 0 && (
        <div>
          <h3 className="font-semibold text-slate-900">Earlier approved versions</h3>
          <ul className="mt-1 divide-y divide-slate-100">
            {approved.map((revision) => (
              <li key={revision} className="flex flex-wrap items-center justify-between gap-x-4 py-1">
                <Link href={itemHref(item, revision)} className="inline-flex min-h-11 items-center font-medium text-sky-700 hover:underline">
                  Version {revision}
                </Link>
                {canReview && !busy && <RestoreButton target={target} revision={revision} />}
              </li>
            ))}
          </ul>
          {busy && <p className="mt-1 text-slate-500">Decide on version {item.review!.revision} before restoring one.</p>}
        </div>
      )}
      {item.history.length === 0 ? (
        <p>Nothing has happened to it yet.</p>
      ) : (
        <ol className="space-y-4 border-l border-slate-200 pl-5">
          {[...item.history].reverse().map((event, i) => (
            <li key={i}>
              <p>
                <span className="font-medium text-slate-900">{event.by.name}</span> {SAID[event.type](event)}
                <span className="text-slate-500"> · {onDay(event.at)}</span>
                {event.type !== "drafted" && event.type !== "discarded" && revisionOf(item, event.revision) && (
                  <Link href={itemHref(item, event.revision)} className="ml-2 text-sky-700 underline underline-offset-2">
                    Open<span className="sr-only"> version {event.revision}</span>
                  </Link>
                )}
              </p>
              {!!event.reasons?.length && <p className="text-slate-500">{event.reasons.map((r) => REASONS[r as Reason] ?? r).join(", ")}</p>}
              {event.note && <p className="mt-0.5 whitespace-pre-wrap break-words text-slate-600">{event.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
