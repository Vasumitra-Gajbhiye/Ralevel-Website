import { courseSettings } from "@/lib/course/settings";
import { guardSection } from "@/lib/admin-access/page-guard";
import type { CourseTree } from "@/lib/course/adapter";
import { isPathway, type CourseKey, type Pathway } from "@/lib/course/ids";
import { LEGACY_ROUTES, type RouteDecision } from "@/lib/course/legacy-routes";
import TopicPicker from "../coverage/TopicPicker";
import { freshCourse } from "@/lib/course/content/live";
import { findEntry } from "@/lib/course/registry";
import type { CourseReport, IssueKind } from "@/lib/course/report";
import { getAvailability, getCourseReport, getCourseTree } from "@/lib/course/server";
import { STAFF_BASE } from "@/lib/course/content/staff-urls";
import { chapterUrl, courseUrl, lessonUrl } from "@/lib/course/urls";
import { physicsPilotEnabled } from "@/lib/physics9702/pilot";
import Link from "next/link";
import { Disclosure, Section, StatusPill, linkClass, mutedLinkClass, plural } from "./parts";

export const dynamic = "force-dynamic";
export const metadata = { title: `${courseSettings.name} course map | Admin` };

const KEY: CourseKey = courseSettings.key;

const PATHWAYS: { id: Pathway; label: string }[] = [
  { id: "as", label: "AS Level" },
  { id: "a2", label: "A Level additional" },
  { id: "full", label: "Full A Level" },
];

const ISSUE_LABEL: Record<IssueKind, string> = {
  "review-pending": "Awaiting review",
  "point-unknown": "Unknown points",
  "route-without-lesson": "Route with no published lesson",
  "legacy-topic-unmatched": "Legacy topics without a route",
  "heading-unmapped": "Unmapped lesson headings",
  "point-uncovered": "Points no section teaches",
  "quick-revision-missing": "Missing quick revision",
  "guide-slug-mismatch": "Chapter guide slug mismatch",
  "guide-chapter-unknown": "Guide chapters outside this edition",
  "guide-duplicate": "Duplicate chapter guides",
  "snapshot-stale": "Stale flashcard snapshots",
  "outline-not-snapshotted": "Flashcard outlines not frozen",
  "questions-unmapped": "Questions without a reviewed mapping",
  "topic-without-lesson": "Topics with no lesson",
  "points-not-transcribed": "Points not transcribed",
};

/** Long lists stay closed; everything else is a review task or a data error. */
const CLOSED_KINDS = new Set<IssueKind>(["topic-without-lesson", "points-not-transcribed"]);

const DECISIONS: { id: RouteDecision; label: string }[] = [
  { id: "keep", label: "Keep" },
  { id: "redirect-when-equivalent", label: "Redirect when equivalent" },
  { id: "replace", label: "Replace sample content" },
  { id: "exclude-from-pilot", label: "Keep out of the pilot" },
];

const POINTS_STATUS = { unverified: "unverified", "source-checked": "source-checked", approved: "approved" } as const;

const muted = "text-sm text-slate-500";

export default async function Physics9702CoursePage({
  searchParams,
}: {
  searchParams: Promise<{ pathway?: string; topic?: string }>;
}) {
  const denied = await guardSection("courses");
  if (denied) return denied;

  const pilotOn = physicsPilotEnabled(courseSettings.pilot);
  if (!pilotOn) {
    return (
      <div className="mx-auto max-w-4xl space-y-2 tracking-normal">
        <h1 className="text-xl font-semibold text-slate-900">Course map is off here</h1>
        <p className="text-sm text-slate-500">
          {courseSettings.name} is switched off on this copy of the site. On a development copy, start it with {courseSettings.pilotSwitch}=local.
        </p>
      </div>
    );
  }

  const base = findEntry(KEY);
  if (!base) throw new Error(`Unknown course edition ${KEY}`);
  const entry = await freshCourse(base);
  const { edition } = entry;

  const { pathway: raw, topic } = await searchParams;
  const pathway: Pathway = isPathway(raw) ? raw : "as";

  const [availability, tree, report] = await Promise.all([
    getAvailability(KEY),
    getCourseTree(KEY, pathway),
    getCourseReport(KEY),
  ]);

  const board = edition.board.charAt(0).toUpperCase() + edition.board.slice(1);
  const topics = courseSettings.asTopics(edition);
  const topicId = topics.find((t) => t.id === topic)?.id ?? courseSettings.model.topicId;
  const lessons = report.lessons.filter((l) => l.topicId === topicId);
  const section = lessons[0]?.sections[0]?.id;
  const urlExamples = [
    { label: "Lesson", href: lessonUrl(entry, topicId), link: true },
    { label: "Quick revision at a section", href: lessonUrl(entry, topicId, { view: "quick", section }) },
    { label: "Explicit edition", href: lessonUrl(entry, topicId, { explicitEdition: true }) },
    { label: "Course", href: courseUrl(entry), link: true },
    { label: "Chapter", href: chapterUrl(entry, topicId.split(".")[0]) },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-8 tracking-normal">
      <header className="space-y-1">
        <Link href={STAFF_BASE} className={`text-sm ${mutedLinkClass}`}>
          {courseSettings.name}
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">{courseSettings.name} course map</h1>
        <p className={muted}>
          {board} · {edition.years.replace("-", "–")} exam years · {edition.source.version}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-sm">
          <StatusPill status={edition.structureReview.status} />
          <a href={edition.source.syllabusUrl} target="_blank" rel="noreferrer" className={linkClass}>
            Official syllabus
          </a>
          {edition.source.updateUrl && (
            <a href={edition.source.updateUrl} target="_blank" rel="noreferrer" className={linkClass}>
              Update notice
            </a>
          )}
        </div>
      </header>

      <Section title="Availability">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
          <Stat label="Lessons published" value={`${availability.lessons} of ${availability.topics}`} hint="topics" />
          <Stat label="Planned lesson sections" value={availability.plannedSections} />
          <Stat label="Transcribed syllabus points" value={availability.transcribedPoints} />
          <Stat
            label="Verified questions"
            value={availability.verifiedQuestions}
            hint={availability.verifiedQuestions === 0 ? "No question has a reviewed mapping yet" : undefined}
          />
          <Stat
            label="Flashcard-linked points"
            value={availability.flashcardPoints}
            hint={availability.flashcardPoints === 0 ? "No frozen outline links cards to a point yet" : undefined}
          />
        </dl>
      </Section>

      <Section title="Syllabus tree">
        <nav aria-label="Pathway" className="flex flex-wrap gap-2">
          {PATHWAYS.map((p) => {
            const active = p.id === pathway;
            return (
              <Link
                key={p.id}
                href={`?pathway=${p.id}&topic=${topicId}`}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2 ${
                  active
                    ? "border border-cyan-200 bg-cyan-50 font-medium text-cyan-900"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {p.label}
              </Link>
            );
          })}
        </nav>
        <TopicPicker current={topicId} stages={[{ label: "AS Level", topics: topics.map((t) => ({ id: t.id, label: `${t.id} ${t.title}` })) }]} />
        <Tree tree={tree} topicId={topicId} />
      </Section>

      <Section
        title={`${topicId} lesson map`}
        intro="How the planned sections, syllabus points and legacy headings line up."
      >
        {lessons.length === 0 ? (
          <p className={muted}>No plan for this topic yet.</p>
        ) : (
          <div className="space-y-6">
            {lessons.map((lesson) => (
              <LessonMap key={lesson.topicId} lesson={lesson} />
            ))}
          </div>
        )}
      </Section>

      <Section title="Mapping issues">
        <Issues report={report} />
      </Section>

      <Section
        title="URL contract"
        intro="Paths come from frozen route slugs, never titles. ?syllabus= appears only for a non-default or explicitly chosen edition."
      >
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {urlExamples.map(({ label, href, link }) => (
            <li key={label} className="space-y-0.5 px-4 py-3">
              <p className="text-xs font-medium text-slate-500">{label}</p>
              {href === null ? (
                <p className={muted}>No route</p>
              ) : link ? (
                <Link href={href} className={`break-all font-mono text-xs ${linkClass}`}>
                  {href}
                </Link>
              ) : (
                <code className="block break-all font-mono text-xs text-slate-800">{href}</code>
              )}
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="Legacy route matrix"
        intro="Every study route that exists before links change, and what may happen to it."
      >
        <div className="space-y-3">
          {DECISIONS.map(({ id, label }) => {
            const routes = LEGACY_ROUTES.filter((r) => r.decision === id);
            if (routes.length === 0) return null;
            return (
              <Disclosure key={id} summary={label} aside={routes.length}>
                <ul className="divide-y divide-slate-100">
                  {routes.map((route) => (
                    <li key={route.pattern} className="space-y-1 py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <code className="min-w-0 flex-1 break-all font-mono text-xs text-slate-800">
                          {route.pattern}
                        </code>
                        <span className="text-xs text-slate-500">Phase {route.phase}</span>
                      </div>
                      <p className={`${muted} break-words`}>{route.data}</p>
                      {route.issues.length > 0 && (
                        <ul className="list-disc space-y-0.5 pl-5 text-sm text-slate-600 marker:text-slate-300">
                          {route.issues.map((issue) => (
                            <li key={issue} className="break-words">
                              {issue}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </Disclosure>
            );
          })}
        </div>
      </Section>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold text-slate-900 tabular-nums">
        {value}
        {typeof value === "string" && hint && <span className="ml-1 text-sm font-normal text-slate-500">{hint}</span>}
      </dd>
      {typeof value === "number" && hint && <dd className="mt-0.5 text-xs text-slate-500">{hint}</dd>}
    </div>
  );
}

function Tree({ tree, topicId }: { tree: CourseTree; topicId: string }) {
  return (
    <div className="space-y-6">
      {tree.stages.map((stage) => (
        <div key={stage.id} className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">
            {stage.label}
            <span className="ml-2 font-normal text-slate-500">
              {stage.papers.length === 1 ? "Paper" : "Papers"} {stage.papers.join(", ")}
            </span>
          </h3>
          <ol className="space-y-2">
            {stage.chapters.map((chapter) => {
              const lessons = chapter.topics.filter((t) => t.lesson === "available").length;
              return (
                <li key={chapter.id}>
                  <Disclosure
                    open={chapter.topics.some((topic) => topic.id === topicId)}
                    summary={
                      <>
                        <span className="mr-2 text-slate-500 tabular-nums">{chapter.id.padStart(2, "0")}</span>
                        {chapter.title}
                      </>
                    }
                    aside={
                      <span className="text-xs">
                        {plural(chapter.topics.length, "topic")} · {plural(lessons, "lesson")}
                      </span>
                    }
                  >
                    <ul className="divide-y divide-slate-100">
                      {chapter.topics.map((topic) => (
                        <li
                          key={topic.id}
                          className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2 text-sm first:pt-0 last:pb-0"
                        >
                          <span className="min-w-0 flex-1 basis-48 break-words text-slate-900">
                            <span className="mr-2 text-slate-500 tabular-nums">{topic.id}</span>
                            {topic.title}
                          </span>
                          <span className="text-slate-500 tabular-nums">
                            {topic.points > 0
                              ? `${plural(topic.points, "point")} · ${POINTS_STATUS[topic.pointsReview]}`
                              : "Points not transcribed"}
                          </span>
                          {topic.url ? (
                            <Link href={topic.url} className={linkClass}>
                              Open lesson
                            </Link>
                          ) : (
                            <span className="text-slate-500">No lesson</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </Disclosure>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}

function LessonMap({ lesson }: { lesson: CourseReport["lessons"][number] }) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="min-w-0 break-words text-sm font-semibold text-slate-900">
          <span className="mr-2 text-slate-500 tabular-nums">{lesson.topicId}</span>
          {lesson.title}
        </h3>
        <StatusPill status={lesson.planReview} />
        {lesson.url ? (
          <Link href={lesson.url} className={`text-sm ${linkClass}`}>
            Open lesson
          </Link>
        ) : (
          <span className="text-sm text-slate-500">No published lesson</span>
        )}
      </div>

      <ol className="divide-y divide-slate-100">
        {lesson.sections.map((section) => (
          <li key={section.id} className="space-y-2 py-3 first:pt-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <code className="break-all font-mono text-xs text-cyan-800">#{section.id}</code>
              <span className="min-w-0 break-words text-sm font-medium text-slate-900">{section.title}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-slate-500">Points</p>
                {section.points.length === 0 ? (
                  <p className={muted}>None</p>
                ) : (
                  <ul className="mt-1 space-y-1 text-sm text-slate-700">
                    {section.points.map((point) => (
                      <li key={point.id} className="break-words">
                        <span className="mr-2 font-mono text-xs text-slate-500">{point.id}</span>
                        {point.summary}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Legacy headings</p>
                {section.legacyHeadings.length === 0 ? (
                  <p className={muted}>None mapped</p>
                ) : (
                  <ul className="mt-1 space-y-1 text-sm text-slate-700">
                    {section.legacyHeadings.map((heading) => (
                      <li key={heading} className="break-words">
                        {heading}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
        <div>
          <h4 className="text-xs font-medium text-slate-500">Unmapped headings</h4>
          {lesson.unmappedHeadings.length === 0 ? (
            <p className={muted}>None</p>
          ) : (
            <ul className="mt-1 space-y-1 text-sm text-slate-700">
              {lesson.unmappedHeadings.map((heading) => (
                <li key={heading} className="break-words">
                  {heading}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h4 className="text-xs font-medium text-slate-500">Uncovered points</h4>
          {lesson.uncoveredPoints.length === 0 ? (
            <p className={muted}>None</p>
          ) : (
            <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs text-slate-700">
              {lesson.uncoveredPoints.map((id) => (
                <li key={id}>{id}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Issues({ report }: { report: CourseReport }) {
  // The report already sorts issues in review order, so first appearance is the order.
  const kinds = [...new Set(report.issues.map((i) => i.kind))];
  const groups = kinds.map((kind) => ({ kind, issues: report.issues.filter((i) => i.kind === kind) }));

  if (groups.length === 0) return <p className={muted}>No issues.</p>;
  return (
    <div className="space-y-3">
      {groups.map(({ kind, issues }) => (
        <Disclosure
          key={kind}
          open={!CLOSED_KINDS.has(kind)}
          summary={ISSUE_LABEL[kind]}
          aside={issues.length}
        >
          <ul className="space-y-2">
            {issues.map((issue, i) => (
              <li key={`${issue.ref}-${i}`} className="break-words text-sm text-slate-700">
                <span className="font-mono text-xs text-slate-900">{issue.ref}</span>
                <span className="text-slate-400"> · </span>
                {issue.detail}
              </li>
            ))}
          </ul>
        </Disclosure>
      ))}
    </div>
  );
}
