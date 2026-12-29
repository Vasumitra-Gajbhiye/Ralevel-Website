import TopicSubPageUnavailable, {
  topicSubPageMetadata,
} from "@/components/curriculum/TopicSubPageUnavailable";
import { practiceHrefFor } from "@/lib/course/practice/bank";
import { loadTopicSubPage, type TopicRouteParams } from "@/lib/topic-sub-page";
import { redirect } from "next/navigation";

export const revalidate = 86400;

// Built on the first visit and then kept. Without this, Next builds the page again for every visit.
export const generateStaticParams = () => [];

type Props = { params: Promise<TopicRouteParams> };

export const generateMetadata = ({ params }: Props) =>
  topicSubPageMetadata("Multiple choice questions", params);

export default async function Page({ params }: Props) {
  const { topicDoc, board, subject, subjectCode: code } = await loadTopicSubPage(params);
  const practice = topicDoc && (await practiceHrefFor({ board, subject, code }, [topicDoc.topicId]));
  if (practice) redirect(practice);
  return (
    <TopicSubPageUnavailable
      params={params}
      heading={(id) => `No multiple choice questions for ${id} yet`}
      body="We haven’t published any for this lesson. The notes cover the same ideas."
    />
  );
}
