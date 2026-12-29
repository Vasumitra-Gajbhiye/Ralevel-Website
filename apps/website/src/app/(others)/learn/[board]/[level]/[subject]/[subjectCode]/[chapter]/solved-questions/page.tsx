import ChapterUnavailable, { chapterUnavailableMetadata } from "../components/ChapterUnavailable";
import type { ChapterParams } from "../components/ChapterUnavailable";

export const revalidate = 86400;

// Built on the first visit and then kept. Without this, Next builds the page again for every visit.
export const generateStaticParams = () => [];

type Props = { params: Promise<ChapterParams> };

export const generateMetadata = ({ params }: Props) =>
  chapterUnavailableMetadata("Worked questions", params);

export default function Page({ params }: Props) {
  return (
    <ChapterUnavailable
      params={params}
      heading="No worked questions for this chapter yet"
      body="We haven’t published any. The notes for each lesson cover the same ideas."
    />
  );
}
