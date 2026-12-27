import { courseSettings } from "@/lib/course/settings";
import { COURSE_KEY, editorContext, plain } from "@/components/course/staff/editor-data";
import { blankQuestion, blankSection } from "@/components/course/staff/editor-model";
import Editor from "@/components/course/staff/Editor";
import { onDay, quiet } from "@/components/course/staff/ui";
import { guardSection } from "@/lib/admin-access/page-guard";
import { staffCourse } from "@/lib/course/content/staff";
import { itemHref } from "@/lib/course/content/staff-urls";
import { getItem } from "@/lib/course/content/store";
import { REASONS, isHidden, latestRevision, revisionOf, shownRevision, type Body, type ActiveItemKind, type QuestionBody } from "@/lib/course/content/types";
import { getAuthSession } from "@/lib/getAuthSession";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: `Edit | ${courseSettings.name} | Admin` };

type Params = { kind: string; topicId: string; ref: string };

export default async function EditCourseItemPage({ params }: { params: Promise<Params> }) {
  const denied = await guardSection("courses");
  if (denied) return denied;

  const entry = staffCourse(COURSE_KEY);
  if (!entry) notFound();

  const { kind: rawKind, topicId, ref } = await params;
  if (rawKind !== "section" && rawKind !== "question") notFound();
  if (!/^\d+(\.\d+)+$/.test(topicId) || !/^[a-z][a-z0-9-]{0,47}$/.test(ref)) notFound();
  const kind: ActiveItemKind = rawKind;

  const item = await getItem({ course: COURSE_KEY, kind, topicId, ref });
  if (!item || item.topicId !== topicId) notFound();
  const [context, session] = await Promise.all([editorContext(entry, topicId, ref), getAuthSession()]);
  if (!context) notFound();

  const here = { kind, topicId, ref };
  const section = context.plan.find((s) => s.id === ref);

  // The draft, else the newest revision. A planned section may have neither.
  const latest = revisionOf(item, latestRevision(item));
  const blank: Body = kind === "section" ? blankSection({ opening: context.plan[0]?.id === ref, parts: context.parts }) : blankQuestion("", []);
  const initial = item.draft?.body ?? latest?.body ?? blank;

  // What the writer's text is compared with.
  const liveNumber = isHidden(item) ? null : shownRevision(item);
  const live = liveNumber ? revisionOf(item, liveNumber) : null;
  const compare = live
    ? { label: "what students have now", body: plain(live.body) }
    : latest
      ? { label: "the latest version", body: plain(latest.body) }
      : null;

  const me = session?.userData?.id;
  const others = item.draft && item.draft.by.userId !== me ? item.draft : null;
  const sentBack = item.review?.status === "sent_back" ? [...item.history].reverse().find((e) => e.type === "changes_requested") : undefined;

  const skill = context.skills.find((s) => s.id === (initial as Partial<QuestionBody>).skill)?.title;
  const title = kind === "section" ? (section?.title ?? "lesson section") : skill ? `a question on ${skill}` : "a question";
  const covered = section?.points ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 tracking-normal">
      <header className="space-y-1">
        <Link href={itemHref(here)} className={quiet}>
          <ChevronLeft aria-hidden size={16} />
          Back
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">Edit {title}</h1>
        <p className="text-sm text-slate-500">
          {kind === "section" ? "Lesson section" : "Practice question"} · {context.topic.id} {context.topic.title}
        </p>
      </header>

      {sentBack && (
        <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-950">
          <h2 className="text-sm font-semibold">
            {sentBack.by.name} sent this back on {onDay(sentBack.at)}
          </h2>
          {!!sentBack.reasons?.length && (
            <ul className="flex flex-wrap gap-2">
              {sentBack.reasons.map((r) => (
                <li key={r} className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-medium">
                  {REASONS[r as keyof typeof REASONS] ?? r}
                </li>
              ))}
            </ul>
          )}
          {sentBack.note && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{sentBack.note}</p>}
          <p className="text-sm">Fix this, then send it for review again.</p>
        </div>
      )}

      {others && (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
          {others.by.name} started this draft on {onDay(others.at)}. You are carrying on from it, and saving makes it yours.
        </p>
      )}

      {item.review?.status === "waiting" && (
        <p className="text-sm text-slate-500">This is waiting for review. Saving takes it out of review until you send it again.</p>
      )}

      <Editor
        course={COURSE_KEY}
        kind={kind}
        topicId={topicId}
        itemRef={ref}
        version={item.version}
        hasDraft={!!item.draft}
        isNew={false}
        initial={plain(initial)}
        compare={compare}
        syllabusUrl={context.syllabusUrl}
        points={context.points}
        sectionPoints={[...covered]}
        skills={context.skills}
        misconceptions={context.misconceptions}
        sections={context.sections}
        linked={context.linked}
        anchors={context.anchors}
      />
    </div>
  );
}
