import LessonPageView from "@/components/course/lesson/LessonPageView";
import TrackLesson from "@/components/course/TrackLesson";
import UnknownEdition from "@/components/course/UnknownEdition";
import ActiveTime from "@/components/study/ActiveTime";
import type { AddressOptions } from "@/lib/course/address-options";
import { formatSubjectLabel } from "@/lib/curriculum-labels";
import { topicPath } from "@/lib/curriculum-routes";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { readTopic, type TopicParams } from "../read";

export const revalidate = 86400;

/** Every page is made on its first visit, then kept. Without this it would be made for every visit. */
export const generateStaticParams = () => [];

/** `options` comes from the page's twin under /learn/with. */
type Props = { params: Promise<TopicParams & { page: string }>; options?: AddressOptions };

export async function generateMetadata({ params, options }: Props): Promise<Metadata> {
  const { page: id, ...route } = await params;
  const read = await readTopic(route, options, id);
  const page = read.unknown ? undefined : read.written?.pages.find((p) => p.id === id);
  if (read.unknown || !page) return { title: "Lesson not found | r/alevel", robots: { index: false } };
  const { board, level, subject, subjectCode, chapter, topic } = route;
  const course = `${formatSubjectLabel(subject)} ${subjectCode}`;
  return {
    title: `${page.title} · ${read.topicId} ${read.topicDoc.title} · ${course} notes | r/alevel`,
    description: `${page.title}, from ${read.topicId} ${read.topicDoc.title}: ${course} revision notes.`,
    alternates: { canonical: `${topicPath(board, level, subject, subjectCode, chapter, topic)}/${id}` },
  };
}

/** One page of a lesson written for its course. Older notes have none. */
export default async function LessonPagePage({ params, options }: Props) {
  const { page: id, ...route } = await params;
  const read = await readTopic(route, options, id);
  if (read.unknown) return <UnknownEdition {...read.unknown} />;
  const { written, courseId, topicId, breadcrumb } = read;
  if (!written) notFound();
  const { pages, href } = written;
  const at = pages.findIndex((p) => p.id === id);
  // A page a later revision took out, or a mistyped one. The lesson still has the rest.
  if (at < 0) redirect(href());
  const page = pages[at];
  const link = (p?: (typeof pages)[number]) => p && { title: p.title, href: href(p) };
  return (
    <>
      <TrackLesson course={courseId} topic={topicId} view="full" paged />
      <ActiveTime place="lesson" course={courseId} topic={topicId} />
      <LessonPageView
        key={id}
        lesson={written.lesson}
        revision={written.revision}
        page={page}
        pages={pages}
        checks={written.checks.filter((c) => c.page === id)}
        hrefs={written.hrefs}
        rail={written.rail}
        glossary={await written.glossary()}
        breadcrumb={breadcrumb(page.title)}
        practiceHref={written.practiceHref}
        previous={link(pages[at - 1])}
        next={link(pages[at + 1]) ?? { title: written.lesson.title, href: href(), last: true }}
        explicitEdition={written.explicitEdition || undefined}
      />
    </>
  );
}
