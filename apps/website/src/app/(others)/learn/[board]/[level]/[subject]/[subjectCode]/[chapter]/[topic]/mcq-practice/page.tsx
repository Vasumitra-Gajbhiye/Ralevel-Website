import TopicSubPageUnavailable, {
  topicSubPageMetadata,
} from "@/components/curriculum/TopicSubPageUnavailable";
import { practiceHrefFor } from "@/lib/course/practice/bank";
import { loadTopicSubPage, type TopicRouteParams } from "@/lib/topic-sub-page";
import { redirect } from "next/navigation";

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
