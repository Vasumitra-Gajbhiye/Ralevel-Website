import Link from "next/link";
import { notFound } from "next/navigation";
import { getItem } from "@/lib/course/content/store";
import { latestRevision, liveRevision, statusOf, type Item } from "@/lib/course/content/types";
import { STAFF_BASE } from "@/lib/course/content/staff-urls";
import { cleanFigure } from "@/lib/course/figures/sanitize";
import type { CourseKey } from "@/lib/course/ids";
import type { Actor } from "@/lib/course/content/workflow";
import { Drawing } from "../figures/Picture";
import { DecideBar, HideButton, ShowButton, SubmitFigure } from "./Decide";
import { StatusPill } from "./ui";

export default async function FigureReview({ course, topicId, id, actor, revision }: {
  course: CourseKey; topicId: string; id: string; actor: Actor; revision: number | null;
}) {
  const key = { course, topicId, kind: "figure" as const, ref: id };
  const item = await getItem(key) as Item<"figure"> | null;
  if (!item || item.topicId !== topicId) notFound();
  const target = { ...key, version: item.version };
  const draft = revision === null && item.draft;
  const number = revision ?? latestRevision(item) + Number(!!draft);
  const current = draft || item.revisions.find((r) => r.revision === number);
  if (!current) notFound();
  const { svg, source } = current.body;
  const status = statusOf(item);
  const live = liveRevision(item);
  return (
    <div className="mx-auto max-w-2xl space-y-5 tracking-normal">
      <Link href={STAFF_BASE} className="underline">Back to review</Link>
      <h1 className="text-2xl font-semibold">{source.title}</h1>
      <p>{id} · Version {number} · {source.use === "notes" ? "Notes" : "Question"} · <StatusPill status={status} /></p>
      <p>{source.point}</p>
      <Drawing svg={cleanFigure(svg)} desc={source.desc} />
      <p>{source.desc}</p>
      {source.use === "question" && <p>Check that the drawing hides {source.answer.join(", ")}.</p>}
      {Object.entries(source.numbers).map(([n, why]) => <p key={n}>{n} — {why}</p>)}
      {draft && <SubmitFigure target={target} />}
      {actor.canReview && item.review?.status === "waiting" && item.review.revision === number &&
        <DecideBar target={target} revision={number} own={actor.userId === current.by.userId} visible={!!live} next={STAFF_BASE} />}
      {actor.canReview && live && (status === "hidden" ? <ShowButton target={target} /> : <HideButton target={target} answers={0} />)}
    </div>
  );
}
