import ChapterUnavailable, { chapterUnavailableMetadata } from "../components/ChapterUnavailable";
import type { ChapterParams } from "../components/ChapterUnavailable";

type Props = { params: Promise<ChapterParams> };

export const generateMetadata = ({ params }: Props) =>
  chapterUnavailableMetadata("Diagrams", params);

export default function Page({ params }: Props) {
  return (
    <ChapterUnavailable
      params={params}
      heading="No diagram walkthroughs for this chapter yet"
      body="We haven’t published any. The notes for each lesson cover the same ideas."
    />
  );
}
