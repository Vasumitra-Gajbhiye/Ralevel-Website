import { FullSection, QuickSectionBody } from "@/components/course/lesson/LessonBlocks";
import PreviewQuestion from "@/components/course/staff/PreviewQuestion";
import { guardSection } from "@/lib/admin-access/page-guard";
import { bodySchema } from "@/lib/course/content/schema";
import { courseGlossary, staffCourse } from "@/lib/course/content/staff";
import { getItem, listItems, plannedCourse } from "@/lib/course/content/store";
import { revisionOf, type QuestionBody, type SectionBody } from "@/lib/course/content/types";
import { planSection } from "@/lib/course/content/views";
import type { CourseKey } from "@/lib/course/ids";
import { toPublic } from "@/lib/course/practice/bank";
import type { Question } from "@/lib/course/questions/types";
import { notFound } from "next/navigation";
import "katex/dist/katex.min.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Student view", robots: { index: false, follow: false } };

const KEY: CourseKey = "cambridge/physics/9702/2025-2027";

type Props = {
  params: Promise<{ kind: string; topicId: string; ref: string; revision: string }>;
  searchParams: Promise<{ view?: string }>;
};

/** One version as a student would get it, for the phone preview. Outside the admin menu so it can fill a frame. */
export default async function PreviewPage({ params, searchParams }: Props) {
  const denied = await guardSection("courses");
  if (denied) return denied;
  const entry = staffCourse(KEY);
  const { kind, topicId, ref, revision: raw } = await params;
  if (!entry || (kind !== "section" && kind !== "question") || !/^\d{1,4}$/.test(raw)) notFound();
  const revision = Number(raw);
  const item = await getItem({ course: KEY, kind, topicId, ref });
  if (item && item.topicId !== topicId) notFound();
  const planned = plannedCourse(entry, await listItems(KEY));
  const body = revision === 0 ? bodySchema(kind).safeParse(item?.draft?.body).data : item && revisionOf(item, revision)?.body;
  if (!body) {
    return <p className="p-6 text-base tracking-normal text-slate-600">{revision === 0 ? "Finish the draft to see it here." : "This version doesn’t exist."}</p>;
  }
  if (kind === "question") {
    const bank = planned.banks.find((b) => b.topicId === topicId);
    if (!bank) notFound();
    const question = { ...(body as QuestionBody), id: ref, revision, course: KEY, topicId, review: { status: "unverified" } } as Question;
    return (
      <main className="mx-auto max-w-[42rem] p-5 tracking-normal">
        <PreviewQuestion course={KEY} revision={revision} question={toPublic(bank, question)} />
      </main>
    );
  }
  const { view } = await searchParams;
  const { blocks, quick, opening } = body as SectionBody;
  const glossary = (await courseGlossary(entry, topicId)) ?? { href: "", terms: {} };
  return (
    <main className="mx-auto max-w-[46rem] p-5 text-[17px] leading-[1.7] tracking-normal text-slate-700 [&_.katex-display>.katex]:text-left [&_.katex-display]:my-3">
      {opening && view !== "quick" && (
        <p className="mb-6">
          <strong className="font-semibold text-slate-900">By the end you can answer this.</strong> {opening}
        </p>
      )}
      <h1 className="study-section mb-5">{planSection(planned, topicId, ref)?.title}</h1>
      {view === "quick" ? <QuickSectionBody quick={quick} glossary={glossary} /> : <FullSection id={ref} blocks={blocks} glossary={glossary} />}
    </main>
  );
}
