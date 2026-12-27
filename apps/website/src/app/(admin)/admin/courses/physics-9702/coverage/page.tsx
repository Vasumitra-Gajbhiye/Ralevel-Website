import { courseSettings } from "@/lib/course/settings";
import Frame, { Filters } from "@/components/course/staff/Frame";
import { plural } from "@/components/course/staff/ui";
import CoveragePoints from "@/components/course/staff/CoveragePoints";
import { COVERAGE_FILTERS, coverageTotals, inFilter, pointCoverage, reviewTime, type CoverageFilter } from "@/lib/course/content/coverage";
import { guardSection } from "@/lib/admin-access/page-guard";
import { openStaffPage } from "@/lib/course/content/staff-page";
import { STAFF_BASE } from "@/lib/course/content/staff-urls";
import { listItems, plannedCourse } from "@/lib/course/content/store";
import { pointKey } from "@/lib/course/ids";
import { countOpenReports } from "@/lib/course/reports-server";
import { getLinkedAssets } from "@/lib/course/server";
import TopicPicker from "./TopicPicker";

export const dynamic = "force-dynamic";
export const metadata = { title: `Coverage | ${courseSettings.name}` };

export default async function CoveragePage({ searchParams }: { searchParams: Promise<{ topic?: string; show?: string }> }) {
  const denied = await guardSection("courses");
  if (denied) return denied;
  const page = await openStaffPage();
  if (page.off) return page.off;
  const { entry, course } = page;
  const query = await searchParams;
  const chapters = entry.edition.chapters;
  const written = courseSettings.topics(entry.edition).filter((t) => t.points.length > 0);
  const topic = courseSettings.topics(entry.edition).find((t) => t.id === query.topic) ?? written[0];
  const filter = (query.show && query.show in COVERAGE_FILTERS ? query.show : "all") as CoverageFilter;
  const stage = chapters.find((c) => c.topics.includes(topic))!.stage;

  const [items, reports, assets] = await Promise.all([
    listItems(course),
    countOpenReports(course),
    getLinkedAssets(course, topic.id).catch(() => null),
  ]);
  const cards = Object.fromEntries(topic.points.map((p) => [p.id, assets?.flashcards[pointKey(course, stage, p.id)] ?? 0]));
  const planned = plannedCourse(entry, items);
  const points = pointCoverage(planned, planned.banks.find((b) => b.topicId === topic.id), items, topic.id, { cards, reports });
  const shown = points.filter((p) => inFilter(p, filter));
  const totals = coverageTotals(points);
  const time = reviewTime(items, topic.id, totals.reviewed);
  const href = (show: CoverageFilter) => `${STAFF_BASE}/coverage?topic=${topic.id}${show === "all" ? "" : `&show=${show}`}`;

  return (
    <Frame
      tab="coverage"
      topicId={topic.id}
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
            {totals.reviewed} checked by someone who didn’t write them, {totals.approved} approved, {totals.written} written.{" "}
            {time.minutes >= 1 && `${plural(Math.round(time.minutes), "minute")} of reviewing so far`}
            {time.perPoint !== null && time.minutes >= 1 ? `, about ${plural(Math.max(1, Math.round(time.perPoint)), "minute")} for each point that’s reviewed.` : time.minutes >= 1 && "."}
          </p>
          <p className="mb-5 text-sm leading-relaxed text-slate-600">
            These counts show which accounts wrote and approved each part. They can’t show whether anyone is a qualified {courseSettings.subjectName} teacher: that is a
            named person’s signature in the teacher review record, and until it is there no point is cleared for students, whatever this page says.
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
          <CoveragePoints points={shown} topicId={topic.id} />
        </>
      )}
    </Frame>
  );
}
