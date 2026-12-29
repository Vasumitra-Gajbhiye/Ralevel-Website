import TopicSubPageUnavailable, {
  topicSubPageMetadata,
} from "@/components/curriculum/TopicSubPageUnavailable";
import type { TopicRouteParams } from "@/lib/topic-sub-page";

export const revalidate = 86400;

// Built on the first visit and then kept. Without this, Next builds the page again for every visit.
export const generateStaticParams = () => [];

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
