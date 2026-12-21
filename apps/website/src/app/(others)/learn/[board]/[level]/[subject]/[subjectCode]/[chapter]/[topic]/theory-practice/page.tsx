import TopicSubPageUnavailable, {
  topicSubPageMetadata,
} from "@/components/curriculum/TopicSubPageUnavailable";
import type { TopicRouteParams } from "@/lib/topic-sub-page";

type Props = { params: Promise<TopicRouteParams> };

export const generateMetadata = ({ params }: Props) =>
  topicSubPageMetadata("Theory questions", params);

export default function Page({ params }: Props) {
  return (
    <TopicSubPageUnavailable
      params={params}
      heading={(id) => `No theory questions for ${id} yet`}
      body="We haven’t published any for this lesson. The notes cover the same ideas."
    />
  );
}
