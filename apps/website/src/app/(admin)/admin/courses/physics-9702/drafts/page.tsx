import TopicPicker from "../coverage/TopicPicker";
import { courseSettings } from "@/lib/course/settings";
import { CancelButton, PauseButton, RetryButton, StartJob } from "@/components/course/staff/DraftJobs";
import Frame from "@/components/course/staff/Frame";
import { Pill, card, onDay, plural } from "@/components/course/staff/ui";
import { MAX_WAITING, type DraftJob, type DraftTask, type TaskState } from "@/lib/course/content/draft-types";
import { costLine, dollars } from "@/lib/course/content/budget";
import { draftControl, listJobs, paidDayLimit, paidRates } from "@/lib/course/content/drafts";
import { RECORDED } from "@/lib/course/content/recordings";
import { guardSection } from "@/lib/admin-access/page-guard";
import { openStaffPage } from "@/lib/course/content/staff-page";
import { itemHref, newQuestionHref } from "@/lib/course/content/staff-urls";
import { listItems, plannedCourse } from "@/lib/course/content/store";
import { isHidden, liveRevision, revisionOf } from "@/lib/course/content/types";
import { planSection } from "@/lib/course/content/views";
import { countOpenReports } from "@/lib/course/reports-server";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: `AI drafts | ${courseSettings.name}` };

const STATE: Record<TaskState, { label: string; tone?: string }> = {
  draft: { label: "Being written" },
  check: { label: "Being checked", tone: "bg-sky-50 text-sky-800" },
  done: { label: "Sent for review", tone: "bg-emerald-50 text-emerald-800" },
  held: { label: "Needs a person", tone: "bg-amber-50 text-amber-900" },
  cancelled: { label: "Stopped" },
};

export default async function DraftsPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const denied = await guardSection("courses");
  if (denied) return denied;
  const page = await openStaffPage();
  if (page.off) return page.off;
  const { entry, actor, course } = page;
  const [items, reports, jobs, control] = await Promise.all([listItems(course), countOpenReports(course), listJobs(course), draftControl()]);
  const backlog = items.filter((i) => i.review?.status === "waiting" && revisionOf(i, i.review.revision)?.origin === "ai").length;
  const planned = plannedCourse(entry, items);
  const topics = courseSettings.asTopics(entry.edition);
  const { topic } = await searchParams;
  const topicId = topics.find((t) => t.id === topic)?.id ?? courseSettings.model.topicId;
  const selected = jobs.filter((job) => job.topicId === topicId);
  const bank = planned.banks.find((b) => b.topicId === topicId);
  const model = topicId === courseSettings.model.topicId;
  const sections = (planned.associations.lessons.find((l) => l.topicId === topicId)?.sections ?? []).map(({ id, title }) => {
      const notes = items.find((i) => i.kind === "section" && i.topicId === topicId && i.ref === id);
      return {
        id,
        title,
        approved: !!notes && !!liveRevision(notes) && !isHidden(notes),
        skills: (bank?.skills ?? []).filter((s) => s.section === id).map((s) => ({ id: s.id, title: s.title })),
      };
    });
  const skillTitle = (id?: string) => bank?.skills.find((s) => s.id === id)?.title;
  const rates = paidRates();
  const day = paidDayLimit();

  return (
    <Frame
      tab="drafts"
      topicId={topicId}
      years={entry.edition.years}
      waiting={items.filter((i) => i.review?.status === "waiting").length}
      reports={[...reports.values()].reduce((a, b) => a + b, 0)}
    >
      <TopicPicker current={topicId} stages={[{ label: "AS Level", topics: topics.map((t) => ({ id: t.id, label: `${t.id} ${t.title}` })) }]} />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="max-w-xl text-sm leading-relaxed text-slate-600">
          AI writes a draft, our checks look at it, then a second AI solves it without seeing the answer. A person always decides what students get.
        </p>
        {actor.canReview && <PauseButton course={course} paused={control.paused} />}
      </div>
      {control.paused && (
        <p className="mt-4 rounded-2xl bg-amber-50 px-5 py-4 text-sm text-amber-950">
          <span className="font-semibold">Drafting is paused</span>
          {control.pausedBy && ` by ${control.pausedBy}`}
          {control.reason && `. ${control.reason}`}
        </p>
      )}
      {!bank || !sections.length ? <p className="mt-6">Approve a plan for this topic first.</p> :
        !model && !rates ? <p className="mt-6">Paid drafting is off. Recorded practice runs are available for {courseSettings.model.topicId}.</p> :
        actor.canReview ? (
        !control.paused && (
          <div className="mt-6">
            <StartJob
              course={course}
              topicId={topicId}
              sections={sections}
              key={topicId}
              recorded={model ? RECORDED : undefined}
              busy={jobs.some((j) => j.status === "running")}
              full={backlog >= MAX_WAITING}
              paid={rates !== null}
            />
            <p className="mt-3 max-w-xl text-sm text-slate-600">
              {rates
                ? `Each job stops at ${dollars(rates.limitMicros)}, and all paid jobs together at ${dollars(day ?? rates.limitMicros)} in any 24 hours. The cost shown is worked out here from what was sent and returned. The provider’s bill is the real figure.`
                : "Paid drafting is switched off: no spending limit has been set. Practice runs still work and use no AI."}
            </p>
          </div>
        )
      ) : (
        <p className="mt-6 text-sm text-slate-600">Someone who can approve lessons starts these.</p>
      )}

      <h2 className="mb-3 mt-10 font-semibold text-slate-900">
        Jobs{backlog > 0 && <span className="ml-2 text-sm font-normal text-slate-500">{plural(backlog, "AI draft")} waiting for a reviewer</span>}
      </h2>
      {selected.length === 0 ? (
        <p className="text-sm text-slate-600">None yet.</p>
      ) : (
        <ul className="space-y-4">
          {selected.map((job) => (
            <li key={job._id} className={`${card} px-5 py-4`}>
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                <div className="min-w-0">
                  <h3 className="font-semibold text-slate-900">
                    {job.kind === "notes" ? "New notes" : plural(job.tasks.length, "question")} for {planSection(planned, job.topicId, job.section)?.title}
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {job.rehearsal ? "Practice run, no AI used" : "Claude Duet"} · {onDay(job.at)} · {job.steps} of {plural(job.maxSteps, "step")} used
                  </p>
                  <p className="mt-0.5 text-sm text-slate-500">{costLine(job) ?? (job.rehearsal ? "" : "No cost was recorded for this job.")}</p>
                </div>
                {job.status === "running" && actor.canReview && <CancelButton course={course} jobId={job._id} />}
              </div>
              <ul className="mt-3 divide-y divide-slate-100">
                {job.tasks.map((task) => (
                  <Task key={task.id} job={job} task={task} title={skillTitle(task.skill)} canReview={actor.canReview} course={course} paused={control.paused} />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Frame>
  );
}

function Task({ job, task, title, canReview, course, paused }: { job: DraftJob; task: DraftTask; title?: string; canReview: boolean; course: string; paused: boolean }) {
  const { label, tone } = STATE[task.state];
  const kind = job.kind === "notes" ? "section" : "question";
  return (
    <li className="py-2 text-sm">
      <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1">
        <span className="min-w-0 flex-1 basis-48 break-words text-slate-800">{title ? `Practise ${title}` : "Full notes and quick revision"}</span>
        <Pill className={tone}>{label}</Pill>
        {task.state === "done" && (
          <Link href={itemHref({ kind, topicId: job.topicId, ref: task.ref })} className="inline-flex min-h-11 items-center font-medium text-sky-700 hover:underline">
            Open<span className="sr-only"> {title}</span>
          </Link>
        )}
      </div>
      {task.state === "held" && (
        <div className="flex flex-wrap items-center gap-x-5">
          {canReview && !paused && <RetryButton course={course} jobId={job._id} taskId={task.id} />}
          {task.skill && (
            <Link href={newQuestionHref(job.topicId, task.skill)} className="inline-flex min-h-11 items-center font-medium text-sky-700 hover:underline">
              Write it yourself
            </Link>
          )}
        </div>
      )}
      {task.log.length > 0 && (
        <details className="group/log">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-slate-600 hover:text-sky-700">What was wrong along the way</summary>
          <ol className="list-decimal space-y-2 pb-2 pl-5 text-slate-600">
            {[...Map.groupBy(task.log, (entry) => entry.message)].map(([message, times]) => (
              <li key={message} className="break-words">
                {message}
                {times.length > 1 && ` (${times.length} times)`}
              </li>
            ))}
          </ol>
        </details>
      )}
    </li>
  );
}
