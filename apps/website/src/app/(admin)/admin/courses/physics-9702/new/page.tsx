import { courseSettings } from "@/lib/course/settings";
import { COURSE_KEY, editorContext } from "@/components/course/staff/editor-data";
import { blankQuestion, newRef, questionPrefix } from "@/components/course/staff/editor-model";
import Editor from "@/components/course/staff/Editor";
import { quiet } from "@/components/course/staff/ui";
import { guardSection } from "@/lib/admin-access/page-guard";
import { staffCourse } from "@/lib/course/content/staff";
import { STAFF_BASE } from "@/lib/course/content/staff-urls";
import { randomInt } from "node:crypto";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: `New question | ${courseSettings.name} | Admin` };

export default async function NewQuestionPage({ searchParams }: { searchParams: Promise<{ topic?: string; skill?: string; ref?: string }> }) {
  const denied = await guardSection("courses");
  if (denied) return denied;

  const entry = staffCourse(COURSE_KEY);
  if (!entry) notFound();

  const { topic, skill = "", ref: requested } = await searchParams;
  if (!topic || !/^\d+(\.\d+)+$/.test(topic)) notFound();
  // Ordinary practice gets a random ID. Checks and reserves must use the approved plan.
  const ref = requested ?? newRef(questionPrefix(topic), (n) => randomInt(n));
  const context = await editorContext(entry, topic, ref);
  if (!context) notFound();
  const slot = context.slots.find((s) => s.ref === ref);
  if (requested !== undefined && !slot) notFound();
  const initial = blankQuestion(slot?.skill || (context.skills.some((s) => s.id === skill) ? skill : ""), []);
  if (slot) initial.explain.section = slot.section;

  return (
    <div className="mx-auto max-w-6xl space-y-6 tracking-normal">
      <header className="space-y-1">
        <Link href={`${STAFF_BASE}?topic=${topic}`} className={quiet}>
          <ChevronLeft aria-hidden size={16} />
          Review
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">New question</h1>
        <p className="text-sm text-slate-500">
          {slot?.title ?? "Practice question"} · {context.topic.id} {context.topic.title}
        </p>
      </header>

      {context.canAddQuestions ? (
        <Editor
          key={requested ?? topic}
          course={COURSE_KEY}
          kind="question"
          topicId={topic}
          itemRef={ref}
          version={0}
          hasDraft={false}
          isNew
          initial={initial}
          compare={null}
          syllabusUrl={context.syllabusUrl}
          points={context.points}
          sectionPoints={[]}
          skills={context.skills}
          misconceptions={context.misconceptions}
          sections={context.sections}
          linked={{}}
        />
      ) : (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Approve a plan with skills for this topic before adding questions.
        </p>
      )}
    </div>
  );
}
