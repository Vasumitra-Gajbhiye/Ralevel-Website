import Frame from "@/components/course/staff/Frame";
import { Pill, card, primary, secondary } from "@/components/course/staff/ui";
import { guardSection } from "@/lib/admin-access/page-guard";
import { board, configure, wantedList } from "@/lib/course/content/authoring/jobs";
import { finished, progress } from "@/lib/course/content/authoring/queue";
import { topics } from "@/lib/course/content/authoring/topics";
import { freshCourse } from "@/lib/course/content/live";
import { openStaffPage } from "@/lib/course/content/staff-page";
import { STAFF_BASE } from "@/lib/course/content/staff-urls";
import { listItems } from "@/lib/course/content/store";
import { countOpenReports } from "@/lib/course/reports-server";
import { revalidatePath } from "next/cache";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: "Writing queue | Physics 9702" };

async function update(form: FormData) {
  "use server";
  if (await guardSection("course-review")) return;
  const page = await openStaffPage();
  if (page.off || !page.actor.canReview) return;
  const action = form.get("action");
  if (action === "pause" || action === "resume") {
    await configure({ paused: action === "pause" }, page.actor.userId);
  } else if (action === "save") {
    await configure({ topics: topics.filter(t => form.getAll("topic").includes(t.id) && t.points.length).map(t => t.id) }, page.actor.userId);
  }
  revalidatePath(STAFF_BASE + "/queue");
}

export default async function QueuePage() {
  const denied = await guardSection("course-review");
  if (denied) return denied;
  const page = await openStaffPage();
  if (page.off) return page.off;
  const [queue, items, wanted, reports, student] = await Promise.all([
    board(), listItems(page.course), wantedList(), countOpenReports(page.course), freshCourse(page.entry),
  ]);
  const live = new Set(student.lessons.filter(l => l.review.status === "approved").map(l => l.topicId));
  const done = topics.filter(t => finished(t.id, items, live.has(t.id)));
  const todo = topics.filter(t => !done.includes(t));
  return (
    <Frame tab="queue" years={page.entry.edition.years} waiting={items.filter(i => i.review?.status === "waiting").length}
      reports={[...reports.values()].reduce((a, b) => a + b, 0)}>
      <form action={update} className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">Writing is {queue.paused ? "paused" : "on"}</h2>
        <button className={secondary} name="action" value={queue.paused ? "resume" : "pause"}>
          {queue.paused ? "Resume writing" : "Pause all writing"}
        </button>
      </form>
      <p className="my-4 text-sm text-slate-600">Choose AS topics with syllabus points. Saving the queue releases current tasks. A reviewer must approve the plan before writing starts on sections.</p>
      <form action={update}>
        <ul className={card + " mb-4 divide-y divide-slate-100 px-4 text-sm"}>
          {todo.map(t => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" name="topic" className="size-5 accent-sky-700" value={t.id}
                  disabled={!t.points.length} defaultChecked={queue.topics.includes(t.id)} />
                {t.id} {t.title}
                {live.has(t.id) && <Pill className="bg-emerald-50 text-emerald-800">Live</Pill>}
              </label>
              {t.points.length ? <Link href={STAFF_BASE + "?topic=" + t.id} className="text-sky-700 underline">
                {progress(t.id, items).label}
              </Link> : <span className="text-slate-500">Awaiting syllabus points</span>}
            </li>
          ))}
        </ul>
        {/* A finished topic keeps its tick, so sending something back puts it straight in line again. */}
        {done.filter(t => queue.topics.includes(t.id)).map(t => <input key={t.id} type="hidden" name="topic" value={t.id} />)}
        <button name="action" value="save" className={primary}>Save queue</button>
      </form>
      {!!done.length && <section className="mt-8">
        <h2 className="font-semibold">Done</h2>
        <p className="mt-1 text-sm text-slate-600">Students have these, and nothing is left to write. Sending something back returns the topic to the list above.</p>
        <ul className={card + " mt-3 divide-y divide-slate-100 px-4 text-sm"}>
          {done.map(t => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="flex min-h-11 items-center gap-3">
                {t.id} {t.title}
                <Pill className="bg-emerald-50 text-emerald-800">Live</Pill>
              </span>
              <Link href={STAFF_BASE + "?show=approved&topic=" + t.id} className="text-sky-700 underline">Open</Link>
            </li>
          ))}
        </ul>
      </section>}
      {!!wanted.length && <section className="mt-8">
        <h2 className="font-semibold">Widgets requested</h2>
        <ul>{wanted.map(r => <li className="my-2 break-words text-sm" key={r.checkId}>{r.itemId} · {r.wanted}</li>)}</ul>
      </section>}
    </Frame>
  );
}
